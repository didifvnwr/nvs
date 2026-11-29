import {getStore} from '@netlify/blobs';
const J=(o,c=200)=>new Response(JSON.stringify(o),{status:c,headers:{'content-type':'application/json; charset=utf-8'}});
const clean=n=>{let b=String(n||'').replace(/\\/g,'/').split('/').pop().replace(/[\x00-\x1f]/g,'_').trim();return(!b||b==='.'||b==='..')?'file':b.slice(0,120)};
const meta=b=>{const K=['ביצוע','תיאום','סנכרון ביומן'],T=['computer','cloud','both'];const c=b.calendar||{};const s=(v,n)=>String(v||'').slice(0,n);return{kind:K.includes(b.kind)?b.kind:'ביצוע',target:T.includes(b.target)?b.target:'computer',calendar:(c.title||c.date)?{title:s(c.title,200),date:s(c.date,10),time:s(c.time,5),mins:Math.min(+c.mins||60,1440)}:null}};
const pub=i=>({...i,files:i.files.map(f=>({id:f.id,name:f.name,size:f.size}))});
export default async(req)=>{
 const APP=Netlify.env.get('APP_TOKEN'),BR=Netlify.env.get('BRIDGE_TOKEN');
 if(!APP||!BR)return J({error:'tokens not configured'},500);
 const tok=req.headers.get('x-token'),app=tok===APP,br=tok===BR;
 if(!app&&!br)return J({error:'unauthorized'},401);
 const p=new URL(req.url).pathname.replace(/^\/api\//,'');
 const db=getStore('db'),fs=getStore('files');
 const items=async()=>(await db.get('items',{type:'json'}))||[];
 if(p==='items'&&req.method==='GET'&&app)return J((await items()).map(pub));
 if(p==='items'&&req.method==='POST'&&app){
  const b=await req.json();const files=[];
  for(const f of b.files||[]){const id=crypto.randomUUID();const buf=Buffer.from(f.b64,'base64');await fs.set(id,buf);files.push({id,name:clean(f.name),size:buf.length})}
  const text=String(b.text||'').slice(0,20000);
  if(!text&&!files.length)return J({error:'empty'},400);
  const it={id:crypto.randomUUID(),text,...meta(b),files,created:Date.now(),status:'saved',deliveredAt:null};
  const a=await items();a.unshift(it);await db.setJSON('items',a);return J(pub(it));
 }
 if(p==='bridge/pending'&&br)return J((await items()).filter(i=>i.status==='saved').reverse().map(pub));
 let m;
 if((m=p.match(/^bridge\/file\/(.+)$/))&&br){const d=await fs.get(m[1],{type:'arrayBuffer'});return d?new Response(d):J({},404)}
 if((m=p.match(/^bridge\/ack\/(.+)$/))&&req.method==='POST'&&br){const a=await items();const it=a.find(i=>i.id===m[1]);if(!it)return J({},404);it.status='delivered';it.deliveredAt=Date.now();await db.setJSON('items',a);return J({ok:true})}
 return J({},404);
};
export const config={path:'/api/*'};
