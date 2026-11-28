// רץ על המחשב. מושך פריטים ממתינים, שומר קבצים בתיקיית inbox, ומעביר למנהל (Claude Code).
// סימון "הועבר למנהל" נשלח לשרת רק אחרי שההעברה הצליחה (קוד יציאה 0).
const {spawn}=require('child_process'),fs=require('fs'),path=require('path');
const SERVER=process.env.SERVER_URL||'http://localhost:3000';
const T=process.env.BRIDGE_TOKEN||'change-me-bridge';
const INBOX=process.env.INBOX||path.join(__dirname,'inbox');
const CMD=process.env.MANAGER_CMD||'claude';           // הפקודה שמפעילה את המנהל
const ARGS=(process.env.MANAGER_ARGS||'-p').split(' '); // הפרומפט מתווסף כארגומנט אחרון
const H={'x-token':T};
async function once(){
 const list=await (await fetch(SERVER+'/api/bridge/pending',{headers:H})).json();
 for(const it of list){
  const dir=path.join(INBOX,it.id);fs.mkdirSync(dir,{recursive:true});
  const paths=[];
  for(const f of it.files){const r=await fetch(SERVER+'/api/bridge/file/'+f.id,{headers:H});const fp=path.join(dir,f.name);fs.writeFileSync(fp,Buffer.from(await r.arrayBuffer()));paths.push(fp)}
  const prompt=`הנחיה חדשה מהאפליקציה (סוג: ${it.kind}):\n${it.text}\n`+(paths.length?`\nקבצים מצורפים:\n${paths.join('\n')}\n`:'')+`\nבצע, תאם וסנכרן ביומן לפי הצורך.`;
  const code=await new Promise(ok=>{const c=spawn(CMD,[...ARGS,prompt],{stdio:'inherit'});c.on('error',()=>ok(1));c.on('close',ok)});
  if(code===0){await fetch(SERVER+'/api/bridge/ack/'+it.id,{method:'POST',headers:H});console.log('הועבר:',it.id)}
  else console.log('נכשל, יישאר ממתין:',it.id);
 }
}
// --once: ריצה אחת ויציאה (לתזמון פעמיים ביום). בלי הדגל: בדיקה כל POLL_MIN דקות (ברירת מחדל 720 = 12 שעות).
const run=()=>once().catch(e=>console.log('שגיאה:',e.message));
if(process.argv.includes('--once'))run().then(()=>process.exit(0));
else{run();setInterval(run,(+process.env.POLL_MIN||720)*60000)}
