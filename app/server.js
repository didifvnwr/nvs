// שרת התור: שומר שיחות/קבצים, והגשר שבמחשב מושך משם ומאשר העברה.
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000;
const APP_TOKEN=process.env.APP_TOKEN||'change-me';
const BRIDGE_TOKEN=process.env.BRIDGE_TOKEN||'change-me-bridge';
const DATA=path.join(__dirname,'data'),UP=path.join(DATA,'uploads'),DB=path.join(DATA,'db.json');
fs.mkdirSync(UP,{recursive:true});
let items=fs.existsSync(DB)?JSON.parse(fs.readFileSync(DB,'utf8')):[];
const save=()=>fs.writeFileSync(DB,JSON.stringify(items,null,1));
const send=(res,code,obj)=>{res.writeHead(code,{'content-type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))};
const body=req=>new Promise((ok,no)=>{let b=[],n=0;req.on('data',c=>{n+=c.length;if(n>60e6){no(new Error('big'));req.destroy()}else b.push(c)});req.on('end',()=>{try{ok(JSON.parse(Buffer.concat(b)||'{}'))}catch(e){no(e)}})});
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
const clean=n=>{let b=String(n||'').replace(/\\/g,'/').split('/').pop().replace(/[\x00-\x1f]/g,'_').trim();return(!b||b==='.'||b==='..')?'file':b.slice(0,120)};
const meta=b=>{const K=['ביצוע','תיאום','סנכרון ביומן'],T=['computer','cloud','both'];const c=b.calendar||{};const s=(v,n)=>String(v||'').slice(0,n);return{kind:K.includes(b.kind)?b.kind:'ביצוע',target:T.includes(b.target)?b.target:'computer',calendar:(c.title||c.date)?{title:s(c.title,200),date:s(c.date,10),time:s(c.time,5),mins:Math.min(+c.mins||60,1440)}:null}};
const pub=i=>({...i,files:i.files.map(f=>({id:f.id,name:f.name,size:f.size}))});
http.createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://x'),p=u.pathname,tok=req.headers['x-token'];
  if(p.startsWith('/api/')){
   const app=tok===APP_TOKEN,br=tok===BRIDGE_TOKEN;
   if(!app&&!br)return send(res,401,{error:'unauthorized'});
   if(p==='/api/items'&&req.method==='GET'&&app)return send(res,200,items.map(pub));
   if(p==='/api/items'&&req.method==='POST'&&app){
    const b=await body(req);const id=crypto.randomUUID();const files=[];
    for(const f of b.files||[]){const fid=crypto.randomUUID();fs.writeFileSync(path.join(UP,fid),Buffer.from(f.b64,'base64'));files.push({id:fid,name:clean(f.name),size:fs.statSync(path.join(UP,fid)).size})}
    const it={id,text:String(b.text||'').slice(0,20000),...meta(b),files,created:Date.now(),status:'saved',deliveredAt:null};
    if(!it.text&&!files.length)return send(res,400,{error:'empty'});
    items.unshift(it);save();return send(res,200,pub(it));
   }
   if(p==='/api/bridge/pending'&&br)return send(res,200,items.filter(i=>i.status==='saved').reverse().map(pub));
   let m;
   if((m=p.match(/^\/api\/bridge\/file\/(.+)$/))&&br){const f=path.join(UP,path.basename(m[1]));if(!fs.existsSync(f))return send(res,404,{});res.writeHead(200);return fs.createReadStream(f).pipe(res)}
   if((m=p.match(/^\/api\/bridge\/ack\/(.+)$/))&&req.method==='POST'&&br){const it=items.find(i=>i.id===m[1]);if(!it)return send(res,404,{});it.status='delivered';it.deliveredAt=Date.now();save();return send(res,200,{ok:true})}
   return send(res,404,{});
  }
  const f=path.join(__dirname,'public',p==='/'?'index.html':path.basename(p));
  if(!fs.existsSync(f))return send(res,404,{});
  res.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
 }catch(e){send(res,500,{error:String(e.message)})}
}).listen(PORT,()=>console.log('http://localhost:'+PORT));
