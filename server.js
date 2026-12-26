import http from 'node:http';
import { readFile, writeFile, stat, mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const port = Number(process.env.PORT || 3002);
const dataDir = path.join(root, 'data');
const dbFile = path.join(dataDir, 'server.json');
const mime = { '.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg' };
await mkdir(dataDir,{recursive:true});
let db={players:{},transactions:[],sanctions:[],logs:[],announcements:[]};
try{db=JSON.parse(await readFile(dbFile,'utf8'))}catch{}
async function saveDb(){await writeFile(dbFile,JSON.stringify(db,null,2))}
const uid=()=>Math.random().toString(36).slice(2,10);
function log(type,text){db.logs.unshift({id:uid(),type,text,time:new Date().toISOString()});db.logs=db.logs.slice(0,200)}
async function json(req,res,status,data){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
async function body(req){let s='';for await(const c of req)s+=c;if(!s)return {};try{return JSON.parse(s)}catch{return null}}

const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,`http://${req.headers.host}`);
 if(url.pathname.startsWith('/api/')){
  try{
   if(req.method==='GET'&&url.pathname===' /api/status'.trim())return json(req,res,200,{ok:true,players:Object.keys(db.players).length,logs:db.logs.slice(0,20),announcements:db.announcements});
   if(req.method==='POST'&&url.pathname===' /api/player'.trim()){
    const b=await body(req);if(!b||typeof b.name!=='string'||b.name.trim().length<2)return json(req,res,400,{error:'Nom invalide'});
    const id=(b.id||uid()).replace(/[^a-z0-9_-]/gi,'').slice(0,40)||uid();db.players[id]={id,name:b.name.trim(),job:b.job||'Sans emploi',bank:typeof b.bank==='number'?b.bank:24500,cash:typeof b.cash==='number'?b.cash:850,level:1,health:100,inventory:b.inventory||['Carte','Téléphone','Clés'],vehicle:b.vehicle||null,properties:b.properties||[],x:Number(b.x)||0,y:Number(b.y)||0,updatedAt:Date.now()};log('connexion',`${db.players[id].name} a rejoint Nova City`);await saveDb();return json(req,res,200,db.players[id]);
   }
   if(req.method==='POST'&&url.pathname===' /api/player/save'.trim()){
    const b=await body(req);if(!b||!db.players[b.id])return json(req,res,404,{error:'Joueur introuvable'});const p=db.players[b.id];for(const k of ['name','job','bank','cash','level','health','inventory','vehicle','properties','x','y'])if(k in b&&typeof b[k]===typeof p[k])p[k]=b[k];p.updatedAt=Date.now();await saveDb();return json(req,res,200,{ok:true});
   }
   if(req.method==='POST'&&url.pathname===' /api/transfer'.trim()){
    const b=await body(req);const from=b&&db.players[b.from];const to=b&&db.players[b.to];const amount=Number(b&&b.amount);if(!from||!to||!Number.isFinite(amount)||amount<=0||amount>50000)return json(req,res,400,{error:'Virement invalide'});if(from.bank<amount)return json(req,res,409,{error:'Solde insuffisant'});from.bank-=amount;to.bank+=amount;db.transactions.push({id:uid(),from:b.from,to:b.to,amount,time:Date.now()});log('transaction',`${from.name} a envoyé ${amount} € à ${to.name}`);await saveDb();return json(req,res,200,{ok:true,bank:from.bank});
   }
   if(req.method==='POST'&&url.pathname===' /api/admin'.trim()){
    const b=await body(req);if(!b||b.key!=='NOVA-ADMIN-4')return json(req,res,403,{error:'Accès refusé'});if(b.action==='grant'&&db.players[b.id]){db.players[b.id].bank+=Number(b.amount)||0;log('administration',`${b.id}: crédit de ${Number(b.amount)||0} €`)}if(b.action==='ban'&&db.players[b.id]){db.sanctions.push({id:b.id,type:'ban',reason:b.reason||'Sanction administrative',time:Date.now()});log('sanction',`${b.id} a été sanctionné`)}if(b.action==='announce'&&b.text){db.announcements.unshift({id:uid(),text:b.text,time:Date.now()});db.announcements=db.announcements.slice(0,20);log('annonce',b.text)}await saveDb();return json(req,res,200,{ok:true,players:db.players,logs:db.logs,sanctions:db.sanctions,announcements:db.announcements});
   }
   return json(req,res,404,{error:'Endpoint introuvable'});
  }catch(e){return json(req,res,500,{error:'Erreur serveur'})}
 }
 try{let file=path.join(root,url.pathname==='/'?'index.html':url.pathname.slice(1));if(!file.startsWith(root))throw new Error('Forbidden');const info=await stat(file);if(info.isDirectory())file=path.join(file,'index.html');const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data)}catch(e){res.writeHead(e.message==='Forbidden'?403:404,{'Content-Type':'text/plain'});res.end(e.message==='Forbidden'?'Forbidden':'Not found')}
});
server.listen(port,'0.0.0.0',()=>console.log(`Nova RP démarré sur http://0.0.0.0:${port}`));
