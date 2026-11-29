// רץ על המחשב. מושך פריטים ממתינים ושומר אותם בתיקיית inbox בלבד. לא מריץ שום דבר.
// המנהל קורא את התיקייה ופועל לפי נוהל האישורים. הנחיה מהאפליקציה אינה אישור לפריסה, שליחה, תשלום או מחיקה.
// סימון "הועבר למנהל" נשלח לשרת רק אחרי שכל הפריט נשמר בהצלחה.
const fs=require('fs'),path=require('path');
const SERVER=(process.env.SERVER_URL||'http://localhost:3000').replace(/\/+$/,'');
const T=process.env.BRIDGE_TOKEN;
const INBOX=process.env.INBOX||path.join(__dirname,'inbox');
const H={'x-token':T};
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function call(url,opts){
 const r=await fetch(SERVER+url,{...opts,headers:H,redirect:'error',signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw new Error(url+' החזיר '+r.status);
 return r;
}
// שם קובץ בטוח: בלי נתיב, בלי תווי בקרה, בלי נקודה בתחילה, ועם מספר רץ כדי שלא יידרס קובץ אחר
function safeName(name,i){
 const base=String(name).split(/[\\/]/).pop().replace(/[\x00-\x1f\x7f]/g,'').replace(/^\.+/,'').slice(-80);
 return `${i+1}-${base||'file'}`;
}
async function save(it){
 if(!ID.test(it.id))throw new Error('מזהה פריט לא תקין');
 const dir=path.join(INBOX,it.id),files=path.join(dir,'files');
 fs.mkdirSync(files,{recursive:true,mode:0o700});
 const saved=[];
 for(const [i,f] of (it.files||[]).entries()){
  if(!ID.test(f.id))throw new Error('מזהה קובץ לא תקין');
  const buf=Buffer.from(await (await call('/api/bridge/file/'+f.id)).arrayBuffer());
  const name=safeName(f.name,i);
  fs.writeFileSync(path.join(files,name),buf,{mode:0o600});
  saved.push({name:'files/'+name,size:buf.length});
 }
 const T3=['computer','cloud','both'],c=it.calendar&&typeof it.calendar==='object'?it.calendar:null;
  const calendar=c?{title:String(c.title||'').slice(0,200),date:String(c.date||'').slice(0,10),time:String(c.time||'').slice(0,5),mins:Math.min(+c.mins||60,1440)}:null;
  const record={id:it.id,kind:it.kind,target:T3.includes(it.target)?it.target:'computer',calendar,text:it.text,created:it.created,files:saved,savedAt:Date.now()};
 const tmp=path.join(dir,'item.json.tmp');
 fs.writeFileSync(tmp,JSON.stringify(record,null,2),{mode:0o600});
 fs.renameSync(tmp,path.join(dir,'item.json')); // item.json קיים רק כשהפריט שלם
}
async function once(){
 const list=await (await call('/api/bridge/pending')).json();
 if(!Array.isArray(list))throw new Error('תשובה לא צפויה מהשרת');
 let failed=0;
 for(const it of list){
  try{
   await save(it);
   await call('/api/bridge/ack/'+it.id,{method:'POST'});
   console.log('נשמר:',it.id);
  }catch(e){failed++;console.log('נכשל, יישאר ממתין:',String(it&&it.id),e.message)}
 }
 console.log(`סה"כ ${list.length}, נכשלו ${failed}`);
 return failed;
}
if(!T){console.error('חסר BRIDGE_TOKEN');process.exit(1)}
if(!/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(SERVER)){console.error('SERVER_URL חייב להיות https');process.exit(1)}
// --once: ריצה אחת ויציאה (לתזמון פעמיים ביום). בלי הדגל: בדיקה כל POLL_MIN דקות (ברירת מחדל 720 = 12 שעות).
const run=()=>once().catch(e=>{console.log('שגיאה:',e.message);return 1});
if(process.argv.includes('--once'))run().then(failed=>process.exit(failed?1:0));
else{run();setInterval(run,(+process.env.POLL_MIN||720)*60000)}
