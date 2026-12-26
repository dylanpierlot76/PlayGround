// REAL LIFE RP — simulation : état, temps, PNJ autonomes, sauvegarde, messages, réseaux sociaux
import { BUILDINGS, BUILDING_BY_ID, JOBS, JOB_BY_ID, FIRST_NAMES_M, FIRST_NAMES_F, LAST_NAMES, PERSONALITIES, CHARACTERS, HAIR_COLORS, SKIN_TONES, SHIRT_COLORS, PANTS_COLORS, SOCIAL_POSTS, DIALOGUE_LINES, STOCKS, OUTDOOR_SPOTS, LEISURE_BUILDINGS, FOOD_BUILDINGS, PROPERTY_BY_ID, BUSINESS_TYPES } from './data.js';
import { initWorld, findPath, isBlockedAt, resolveMove } from './world.js';

export const SAVE_KEY='realliferp_save_v1';
export const OBJECTIVES=[
  {key:'phone',label:'Ouvrez votre téléphone',icon:'📱',xp:20,reward:10},
  {key:'work',label:'Prenez votre poste à la Pizzeria Bella',icon:'💼',xp:50,reward:30},
  {key:'eat',label:'Mangez et buvez pour reprendre des forces',icon:'🍽️',xp:30,reward:15},
  {key:'drive',label:'Conduisez un véhicule',icon:'🚗',xp:30,reward:20},
  {key:'friend',label:'Faites-vous un ami (amitié ≥ 40)',icon:'🤝',xp:40,reward:25},
  {key:'sleep',label:'Rentrez chez vous et dormez 8 heures',icon:'🛏️',xp:40,reward:30},
];
export const HOME_IDS=['maison_tilleuls','maison_parc','maison_bellevue','maison_roses','maison_chene','maison_oiseaux','maison_champs','maison_soleil','maison_vignes','maison_moulin','res_lilas','res_republique','res_marina','villa_dunes','maison_st_clair','maison_campagne','gite_st_clair','cabane_peche','ferme_valvert'];
const WEEKDAYS=['Dim.','Lun.','Mar.','Mer.','Jeu.','Ven.','Sam.'];
const MONTHS=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
const BASE_DATE=new Date(2026,4,12);

export function mulberry32(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function hashStr(s){ let h=2166136261; for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);} return Math.abs(h); }
export function pick(arr,rnd=Math.random){ return arr[Math.floor(rnd()*arr.length)]; }
export function clamp(v,a=0,b=100){ return Math.max(a,Math.min(b,v)); }
export function fmtMoney(n,dec=0){ return new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',minimumFractionDigits:dec,maximumFractionDigits:dec}).format(n); }
export function gameDate(clock){
  const day=Math.floor(clock/1440)+1, mins=Math.floor(clock%1440), hour=Math.floor(mins/60), minute=mins%60;
  const d=new Date(BASE_DATE.getTime()+(day-1)*86400000);
  return {day,hour,minute,weekday:d.getDay(),weekdayName:WEEKDAYS[d.getDay()],dateLabel:`${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`,time:`${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}`,isWeekend:d.getDay()===0||d.getDay()===6};
}
export function weatherInfo(type){
  return {soleil:{icon:'☀️',label:'Ensoleillé'},nuageux:{icon:'⛅',label:'Nuageux'},pluie:{icon:'🌧️',label:'Pluie'},orage:{icon:'⛈️',label:'Orage'},brouillard:{icon:'🌫️',label:'Brouillard'}}[type]||{icon:'☀️',label:'Ensoleillé'};
}
export function notify(state,icon,title,text='',type='info'){ state.notices.push({icon,title,text,type}); }
export function getJob(state){ return state.player.jobId?JOB_BY_ID[state.player.jobId]:null; }
export function jobSalary(state){ const j=getJob(state); if(!j) return 0; return Math.round(j.salary*[1,1.25,1.55][Math.max(0,Math.min(2,state.player.jobLevel-1))]); }
export function addXp(state,amount){
  const p=state.player; p.xp+=amount;
  while(p.xp>=p.level*100){ p.xp-=p.level*100; p.level++; p.bank+=100; p.transactions.unshift({label:`Niveau ${p.level} atteint`,amount:100,day:gameDate(state.clock).day,clock:state.clock}); notify(state,'⭐',`Niveau ${p.level} !`,'Prime de 100 € versée sur votre compte.','success'); }
}
export function completeObjective(state,key){
  if(!state.player.objectives||state.player.objectives[key]) return false;
  const o=OBJECTIVES.find(o=>o.key===key); if(!o) return false;
  state.player.objectives[key]=true; addXp(state,o.xp); state.player.bank+=o.reward;
  state.player.transactions.unshift({label:`Objectif : ${o.label}`,amount:o.reward,day:gameDate(state.clock).day,clock:state.clock});
  notify(state,'🎯','Objectif terminé !',`${o.label} · +${o.xp} XP · +${o.reward} €`,'success'); return true;
}
export function currentObjective(state){ return OBJECTIVES.find(o=>!state.player.objectives?.[o.key])||null; }
export function getNpcById(state,id){ return state.npcs.find(n=>n.id===id); }
export function npcFullName(n){ return n.firstName+' '+n.lastName; }
export function getRelationship(state,npcId){
  if(!state.relationships[npcId]) state.relationships[npcId]={friendship:0,romance:0,status:'inconnu'};
  return state.relationships[npcId];
}
export function relationshipLabel(rel){
  if(rel.status==='marié') return 'Marié(e) 💍'; if(rel.status==='fiancé') return 'Fiancé(e) 💍'; if(rel.status==='petit ami') return 'En couple 💕';
  if(rel.status==='ami proche') return 'Ami(e) proche'; if(rel.status==='ami') return 'Ami(e)'; if(rel.status==='collègue') return 'Collègue'; if(rel.status==='voisin') return 'Voisin(e)';
  if(rel.friendship>=40) return 'Ami(e)'; if(rel.friendship>=15) return 'Connaissance'; return 'Inconnu(e)';
}
export function getNpcEmotion(npc){
  if(npc.emotionOverride&&npc.emotionOverride.until>Date.now()) return npc.emotionOverride;
  if(npc.needs.energy<25) return {icon:'😴',label:'Fatigué(e)'};
  if(npc.needs.hunger<25) return {icon:'🍽️',label:'Affamé(e)'};
  if(npc.needs.social<25) return {icon:'😔',label:'Seul(e)'};
  if(npc.needs.fun>72&&npc.needs.energy>55) return {icon:'😄',label:'Joyeux(se)'};
  if(npc.needs.hygiene<30) return {icon:'🧼',label:'Mal à l’aise'};
  return {icon:'🙂',label:'Serein(e)'};
}

/* ================= NOUVELLE PARTIE ================= */
export function newGame(opts={}){
  initWorld();
  const app={skin:opts.skin||'#e8b48c',hair:opts.hair||'#3b2a20',hairStyle:opts.hairStyle||'short',shirt:opts.shirt||'#2a9d8f',pants:opts.pants||'#264653'};
  const state={
    version:1, started:false, clock:550, weather:{type:'soleil',temp:22,nextChangeHour:13},
    player:{
      firstName:(opts.firstName||'Alex').trim()||'Alex', lastName:(opts.lastName||'Moreau').trim()||'Moreau', age:27, appearance:app,
      x:1180,y:985,dir:Math.PI/2,moving:false,phase:0,
      cash:250,bank:1850,savings:500,
      needs:{hunger:72,thirst:68,energy:85,hygiene:88,mood:78,health:100},
      skills:{charisme:12,forme:18,cuisine:8,mecanique:5,finance:10,informatique:14,conduite:22,sante:5},
      xp:0,level:1,
      jobId:'livreur',jobLevel:1,jobPerf:0,certs:['permis'],
      homeId:'res_lilas',ownedProperties:[],rentedPropertyId:'studio_lilas',rentAmount:95,nextRentDay:8,nextPhoneDay:14,nextElecDay:14,nextTaxDay:30,
      vehicleId:'car_player',spouseId:null,partnerId:null,children:[],followers:42,
      inventory:{sandwich:1,eau:2,cafe:1},
      stats:{shifts:0,meals:0,friends:0,drives:0,properties:0,missions:0},
      objectives:{phone:false,work:false,eat:false,sleep:false,drive:false,friend:false},
      loans:[],investments:{},transactions:[{label:'Bienvenue à Nova-Vie',amount:250,day:1,clock:550}],
      business:null, unreadMessages:2,
    },
    npcs:[], vehicles:[], relationships:{}, messages:{}, pendingReplies:[], notices:[], events:[], worldEvents:[],
    social:{posts:[],liked:[]}, stocks:STOCKS.map(s=>({...s,change:0,history:[s.price]})),
    mission:null, waypoint:null, driving:null, interior:null, dialogueNpcId:null,
    phone:{open:false,app:'home'}, settings:{sound:true,quality:'auto'},
    flashUntil:0, socialTimer:0, lastSaved:Date.now(), seed:Math.floor(Math.random()*1e9),
  };
  state.vehicles.push({id:'car_player',modelId:'compacte',name:'Ma Compacte',color:'#e76f51',x:1280,y:1024,angle:0,speed:0,fuel:100,condition:100,owned:true,scale:1});
  state.vehicles.push(
    {id:'amb1',ambient:true,x:300,y:1072,angle:0,color:'#3b82f6',speed:112,route:{axis:'h',pos:1072,dir:1,min:80,max:3920},scale:1},
    {id:'amb2',ambient:true,x:3500,y:1028,angle:Math.PI,color:'#f8fafc',speed:104,route:{axis:'h',pos:1028,dir:-1,min:80,max:3920},scale:1},
    {id:'amb3',ambient:true,x:924,y:200,angle:Math.PI/2,color:'#fbbf24',speed:96,route:{axis:'v',pos:924,dir:1,min:80,max:2920},scale:1},
    {id:'amb4',ambient:true,x:876,y:2600,angle:-Math.PI/2,color:'#a78bfa',speed:92,route:{axis:'v',pos:876,dir:-1,min:80,max:2920},scale:1},
    {id:'amb5',ambient:true,x:600,y:544,angle:0,color:'#ef4444',speed:142,route:{axis:'h',pos:544,dir:1,min:80,max:3920},scale:1},
    {id:'amb6',ambient:true,x:3300,y:1730,angle:Math.PI,color:'#10b981',speed:86,route:{axis:'h',pos:1730,dir:-1,min:80,max:3920},scale:1},
    {id:'amb7',ambient:true,x:2024,y:700,angle:Math.PI/2,color:'#f97316',speed:102,route:{axis:'v',pos:2024,dir:1,min:80,max:2920},scale:1},
    {id:'amb8',ambient:true,x:300,y:2370,angle:0,color:'#0ea5e9',speed:82,route:{axis:'h',pos:2370,dir:1,min:80,max:3520},scale:1},
  );
  generateNpcs(state);
  generateInitialSocial(state);
  generateInitialMessages(state);
  return state;
}

/* ================= PNJ ================= */
function addRel(npc,id,type,level){
  if(id===npc.id) return; let r=npc.relationships.find(r=>r.id===id);
  if(r){ if(level>r.level){ r.type=type; r.level=level; } } else npc.relationships.push({id,type,level});
}
function generateNpcs(state){
  const rnd=mulberry32(48271); const used=new Set();
  const specials={42:{jobTitle:'Étudiant',employer:'universite',school:true},43:{jobTitle:'Étudiante',employer:'lycee_lilas',school:true},44:{jobTitle:'Retraité',employer:null},45:{jobTitle:'Retraitée',employer:null},46:{jobTitle:'Sans emploi',employer:null},47:{jobTitle:'Artiste indépendant',employer:null}};
  for(let i=0;i<48;i++){
    const female=i%2===1; let firstName,lastName,full;
    do{ firstName=pick(female?FIRST_NAMES_F:FIRST_NAMES_M,rnd); lastName=pick(LAST_NAMES,rnd); full=firstName+' '+lastName; }while(used.has(full));
    used.add(full);
    const job=JOBS[(i*11+5)%JOBS.length]; const sp=specials[i];
    const jobId=sp?null:job.id; const jobTitle=sp?sp.jobTitle:job.title; const employer=sp?sp.employer:job.employer;
    const homeId=HOME_IDS[(i*5+2)%HOME_IDS.length];
    const age=20+((i*7)%43);
    const npc={
      id:'npc'+i, firstName, lastName, age, gender:female?'F':'H',
      appearance:{skin:SKIN_TONES[i%SKIN_TONES.length],hair:HAIR_COLORS[(i*3)%HAIR_COLORS.length],hairStyle:['short','long','bun','cap'][i%4],shirt:SHIRT_COLORS[(i*5)%SHIRT_COLORS.length],pants:PANTS_COLORS[(i*3)%PANTS_COLORS.length]},
      personality:PERSONALITIES[(i*5+1)%PERSONALITIES.length], character:CHARACTERS[(i*7+3)%CHARACTERS.length],
      jobId, jobTitle, employer, salary:jobId?job.salary*20:(sp?.school?0:900), money:300+((i*137)%4200),
      homeId, needs:{hunger:50+((i*7)%45),energy:55+((i*11)%40),social:50+((i*13)%45),fun:50+((i*17)%45),hygiene:60+((i*5)%38)},
      skills:{charisme:20+((i*13)%65),forme:20+((i*17)%65),cuisine:15+((i*7)%70),mecanique:10+((i*11)%60),finance:15+((i*19)%60),informatique:15+((i*23)%65),conduite:20+((i*29)%65),sante:10+((i*31)%60)},
      memory:[`A grandi à Nova-Vie.`, jobId?`Travaille comme ${jobTitle.toLowerCase()} chez ${BUILDING_BY_ID[employer].name}.`:`${jobTitle} à Nova-Vie.`],
      emotion:{icon:'🙂',label:'Serein(e)'}, spouseId:null, partnerId:null, childrenIds:[], childrenNames:[], parentIds:[], familyIds:[], friendsIds:[], relationships:[],
      workStart:job?job.start:8, workEnd:job?job.end:16, dayOff:(i*3+1)%7,
      x:0,y:0,dir:0,phase:rnd()*6,moving:false,inside:true,insideBuilding:null,targetBuilding:null,targetX:0,targetY:0,path:null,pathIndex:0,scheduleKey:'',schedule:null,
      wander:null, lastChat:0, playerPartner:false,
    };
    state.npcs.push(npc);
  }
  // couples initiaux
  const pairs=[[0,1],[4,5],[8,9],[12,13],[16,17],[20,21],[24,25],[28,29],[32,33],[36,37]];
  for(const [a,b] of pairs){ const A=state.npcs[a],B=state.npcs[b]; A.spouseId=B.id; B.spouseId=A.id; A.partnerId=B.id; B.partnerId=A.id; B.lastName=A.lastName; B.firstName=B.firstName; addRel(A,B.id,'conjoint',88); addRel(B,A.id,'conjoint',88); A.memory.push(`Marié(e) à ${npcFullName(B)}.`); B.memory.push(`Marié(e) à ${npcFullName(A)}.`); }
  // enfants adultes
  const fam=[[42,0,1],[43,4,5],[41,8,9]];
  for(const [c,a,b] of fam){ const C=state.npcs[c],A=state.npcs[a],B=state.npcs[b]; C.parentIds=[A.id,B.id]; C.lastName=A.lastName; A.childrenIds.push(C.id); B.childrenIds.push(C.id); A.familyIds.push(C.id); B.familyIds.push(C.id); C.familyIds.push(A.id,B.id); addRel(A,C.id,'enfant',95); addRel(B,C.id,'enfant',95); addRel(C,A.id,'parent',95); addRel(C,B.id,'parent',95); }
  // amis
  for(let i=0;i<48;i++){ const n=state.npcs[i]; for(const off of [3,7]){ const o=state.npcs[(i+off)%48]; if(o.id===n.id||o.id===n.spouseId) continue; const lvl=45+((i*13+off)%35); addRel(n,o.id,'ami',lvl); addRel(o,n.id,'ami',lvl); if(!n.friendsIds.includes(o.id)) n.friendsIds.push(o.id); if(!o.friendsIds.includes(n.id)) o.friendsIds.push(n.id); } }
  // collègues
  for(let i=0;i<48;i++){ const n=state.npcs[i]; if(!n.employer) continue; let count=0; for(const o of state.npcs){ if(o.id===n.id||o.employer!==n.employer) continue; addRel(n,o.id,'collègue',25+((i+count*7)%25)); addRel(o,n.id,'collègue',25+((i+count*7)%25)); if(++count>=2) break; } }
  // relations initiales avec le joueur
  const colleague=state.npcs[0]; colleague.jobId='pizzaolo'; colleague.jobTitle='Pizzaïolo'; colleague.employer='pizzeria_bella'; colleague.workStart=9; colleague.workEnd=17; colleague.salary=JOB_BY_ID.pizzaolo.salary*20; colleague.memory.unshift('A rencontré Alex Moreau, son nouveau collègue à la Pizzeria Bella.');
  state.relationships[colleague.id]={friendship:28,romance:0,status:'collègue'};
  const neighbor=state.npcs.find(n=>n.homeId==='res_lilas'&&n.id!==colleague.id)||state.npcs[2]; neighbor.homeId='res_lilas'; neighbor.memory.unshift('A croisé Alex Moreau dans l’immeuble des Lilas.');
  state.relationships[neighbor.id]={friendship:18,romance:0,status:'voisin'};
  const friend=state.npcs[5]; friend.memory.unshift('A passé une soirée sympa avec Alex Moreau au Café Lumière.');
  state.relationships[friend.id]={friendship:38,romance:0,status:'ami'};
  state.player.colleagueId=colleague.id; state.player.neighborId=neighbor.id; state.player.friendId=friend.id;
  // positions initiales : certains PNJ marchent près du centre pour rendre la ville vivante
  for(let i=0;i<48;i++){ const n=state.npcs[i]; applyNpcSchedule(n,state,true); }
  for(let i=0;i<16;i++){ const n=state.npcs[i]; if(n.inside&&n.schedule?.type==='sleep') continue; n.x=1000+((i*67)%860); n.y=(i%2===0)?985:1118; n.inside=false; n.insideBuilding=null; n.path=findPath(n.x,n.y,n.targetX,n.targetY); n.pathIndex=1; n.moving=true; }
}
function npcLeisureTarget(n,state,day,hour){
  const h=hashStr(n.id+'-'+day+'-'+hour);
  const outdoor=h%10<6;
  if(outdoor){ const spot=OUTDOOR_SPOTS[h%OUTDOOR_SPOTS.length]; const a=(h%360)*Math.PI/180, rad=spot.r*(0.15+((h>>3)%50)/100); return {type:'leisure',buildingId:null,x:clamp(spot.x+Math.cos(a)*rad,30,3970),y:clamp(spot.y+Math.sin(a)*rad,30,2970),label:spot.name,hidden:false}; }
  const b=BUILDING_BY_ID[LEISURE_BUILDINGS[h%LEISURE_BUILDINGS.length]]; return {type:'leisure',buildingId:b.id,x:b.entrance.x,y:b.entrance.y,label:b.name,hidden:true};
}
export function computeNpcSchedule(n,state){
  const {day,hour,isWeekend}=gameDate(state.clock); const key=`${day}-${hour}`;
  if(n.scheduleKey===key&&n.schedule) return n.schedule;
  let s;
  const home=BUILDING_BY_ID[n.homeId];
  const atHome=()=>({type:'home',buildingId:home.id,x:home.entrance.x,y:home.entrance.y,label:home.name,hidden:true});
  const sleep=()=>({type:'sleep',buildingId:home.id,x:home.entrance.x,y:home.entrance.y,label:'Domicile',hidden:true});
  const eat=()=>{ const b=BUILDING_BY_ID[FOOD_BUILDINGS[hashStr(n.id+'-food-'+day+'-'+hour)%FOOD_BUILDINGS.length]]; return {type:'eat',buildingId:b.id,x:b.entrance.x,y:b.entrance.y,label:b.name,hidden:true}; };
  if(hour<6||hour>=23) s=sleep();
  else if(hour===12) s=eat();
  else if(hour===19||hour===20){ const h=hashStr(n.id+'-dinner-'+day+'-'+hour); s=h%2===0?eat():atHome(); }
  else if(n.jobId&&!isWeekend&&day%7!==n.dayOff&&hour>=n.workStart&&hour<n.workEnd){ const b=BUILDING_BY_ID[n.employer]; s={type:'work',buildingId:b.id,x:b.entrance.x,y:b.entrance.y,label:b.name,hidden:true}; }
  else if(n.schedule?.school&&!isWeekend&&hour>=8&&hour<16){ const b=BUILDING_BY_ID[n.employer]; s={type:'school',buildingId:b.id,x:b.entrance.x,y:b.entrance.y,label:b.name,hidden:true}; }
  else if(isWeekend&&hour>=10&&hour<21) s=npcLeisureTarget(n,state,day,hour);
  else if(hour>=17&&hour<22){ const h=hashStr(n.id+'-eve-'+day+'-'+hour); s=h%10<5?npcLeisureTarget(n,state,day,hour):atHome(); }
  else if(hour>=6&&hour<8) s=atHome();
  else s=atHome();
  n.scheduleKey=key; n.schedule=s; return s;
}
export function applyNpcSchedule(n,state,force=false){
  const s=computeNpcSchedule(n,state);
  if(!force&&n.appliedKey===n.scheduleKey) return;
  n.appliedKey=n.scheduleKey; n.activity=s.type; n.targetBuilding=s.buildingId; n.targetX=s.x; n.targetY=s.y; n.scheduleHidden=s.hidden;
  const player=state.player; const far=Math.hypot(n.x-player.x,n.y-player.y)>1400;
  if(force||far||!n.x){
    n.x=s.x; n.y=s.y; n.inside=s.hidden; n.insideBuilding=s.hidden?s.buildingId:null; n.moving=false; n.path=null; n.pathIndex=0; n.wander=null; return;
  }
  if(n.inside&&n.insideBuilding===s.buildingId&&s.hidden){ n.inside=true; n.moving=false; return; }
  if(n.inside){ const cur=BUILDING_BY_ID[n.insideBuilding]; if(cur){ n.x=cur.entrance.x; n.y=cur.entrance.y+8; } n.inside=false; n.insideBuilding=null; }
  n.path=findPath(n.x,n.y,s.x,s.y); n.pathIndex=1; n.moving=n.path.length>1; n.wander=null;
}
export function updateNpcSimulation(state,dt){
  const player=state.player;
  for(const n of state.npcs){
    applyNpcSchedule(n,state);
    if(n.inside) continue;
    if(n.moving&&n.path&&n.pathIndex<n.path.length){
      const wp=n.path[n.pathIndex]; let dx=wp.x-n.x, dy=wp.y-n.y; const d=Math.hypot(dx,dy);
      const speed=64; const step=speed*dt;
      if(d<=step+1){ n.x=wp.x; n.y=wp.y; n.pathIndex++; if(n.pathIndex>=n.path.length){ n.moving=false; if(n.scheduleHidden){ n.inside=true; n.insideBuilding=n.targetBuilding; n.path=null; } else { n.wander=null; } } }
      else { n.x+=dx/d*step; n.y+=dy/d*step; n.dir=Math.atan2(dy,dx); n.phase=(n.phase||0)+dt*9; }
    } else if(!n.scheduleHidden){
      // flânerie autour du point de loisir
      const now=performance.now();
      if(!n.wander||now>n.wander.until){ const a=Math.random()*Math.PI*2, rad=8+Math.random()*24; n.wander={x:n.targetX+Math.cos(a)*rad,y:n.targetY+Math.sin(a)*rad,until:now+2500+Math.random()*3500}; }
      const dx=n.wander.x-n.x, dy=n.wander.y-n.y, d=Math.hypot(dx,dy);
      if(d>4){ const step=Math.min(d,28*dt); const res=resolveMove(n.x,n.y,dx/d*step,dy/d*step,7); n.x=res.x; n.y=res.y; n.dir=Math.atan2(dy,dx); n.moving=true; n.phase=(n.phase||0)+dt*6; } else { n.moving=false; }
    }
  }
  state.socialTimer=(state.socialTimer||0)+dt;
  if(state.socialTimer>9){ state.socialTimer=0; simulateNpcSocial(state); }
}
export function simulateNpcSocial(state){
  const awake=state.npcs.filter(n=>n.activity!=='sleep');
  if(awake.length<2) return;
  for(let k=0;k<2;k++){
    const a=pick(awake), b=pick(awake); if(a.id===b.id) continue;
    const together=(a.inside&&b.inside&&a.insideBuilding===b.insideBuilding)||(!a.inside&&!b.inside&&Math.hypot(a.x-b.x,a.y-b.y)<90)||(a.targetBuilding&&a.targetBuilding===b.targetBuilding);
    if(!together) continue;
    let rel=a.relationships.find(r=>r.id===b.id); if(!rel){ rel={id:b.id,type:'connaissance',level:10}; a.relationships.push(rel); b.relationships.push({id:a.id,type:'connaissance',level:10}); }
    rel.level=Math.min(100,rel.level+2); const br=b.relationships.find(r=>r.id===a.id); if(br) br.level=Math.min(100,br.level+2);
    a.needs.social=clamp(a.needs.social+7); b.needs.social=clamp(b.needs.social+7); a.needs.fun=clamp(a.needs.fun+3); b.needs.fun=clamp(b.needs.fun+3);
    if(Math.random()<0.35){ const line=`A discuté avec ${npcFullName(b)} à ${BUILDING_BY_ID[a.targetBuilding]?.name||'Nova-Vie'}.`; a.memory.unshift(line); if(a.memory.length>8) a.memory.pop(); }
    // histoire d'amour autonome
    if(!a.spouseId&&!b.spouseId&&!a.playerPartner&&!b.playerPartner&&a.id!==state.player.partnerId&&b.id!==state.player.partnerId&&Math.abs(a.age-b.age)<16&&rel.level>=42&&Math.random()<0.12){
      a.partnerId=b.id; b.partnerId=a.id; rel.type='amoureux'; rel.level=Math.max(rel.level,60); if(br){br.type='amoureux';br.level=Math.max(br.level,60);}
      a.memory.unshift(`Est tombé(e) amoureux(se) de ${npcFullName(b)}.`); b.memory.unshift(`Est tombé(e) amoureux(se) de ${npcFullName(a)}.`);
      state.worldEvents.unshift({day:gameDate(state.clock).day,text:`${npcFullName(a)} et ${npcFullName(b)} se sont mis en couple.`});
    } else if(a.partnerId===b.id&&!a.spouseId&&!b.spouseId&&Math.random()<0.06){
      a.spouseId=b.id; b.spouseId=a.id; rel.type='conjoint'; rel.level=Math.max(rel.level,85); if(br){br.type='conjoint';br.level=Math.max(br.level,85);}
      a.memory.unshift(`S'est marié(e) avec ${npcFullName(b)}.`); b.memory.unshift(`S'est marié(e) avec ${npcFullName(a)}.`);
      state.worldEvents.unshift({day:gameDate(state.clock).day,text:`Mariage de ${npcFullName(a)} et ${npcFullName(b)} à Nova-Vie !`});
    }
  }
}

/* ================= TEMPS & BESOINS ================= */
export function advanceTime(state,minutes,opts={}){
  if(minutes<=0) return; const sleeping=!!opts.sleeping; let remaining=minutes; const p=state.player;
  while(remaining>0){
    const cur=state.clock, nextHour=(Math.floor(cur/60)+1)*60, step=Math.min(remaining,nextHour-cur);
    state.clock+=step; remaining-=step;
    if(sleeping){ p.needs.energy=clamp(p.needs.energy+(100/480)*step*1.25); p.needs.hunger=clamp(p.needs.hunger-0.018*step); p.needs.thirst=clamp(p.needs.thirst-0.024*step); p.needs.hygiene=clamp(p.needs.hygiene-0.01*step); p.needs.mood=clamp(p.needs.mood+0.012*step); }
    else { p.needs.hunger=clamp(p.needs.hunger-0.045*step); p.needs.thirst=clamp(p.needs.thirst-0.06*step); p.needs.energy=clamp(p.needs.energy-0.035*step); p.needs.hygiene=clamp(p.needs.hygiene-0.025*step); p.needs.mood=clamp(p.needs.mood-0.015*step); }
    if(p.needs.hunger<=0||p.needs.thirst<=0||p.needs.energy<=0) p.needs.health=clamp(p.needs.health-0.035*step); else p.needs.health=clamp(p.needs.health+0.008*step);
    const prevH=Math.floor((state.clock-step)/60), nowH=Math.floor(state.clock/60);
    if(nowH>prevH) processHour(state,nowH);
  }
  for(const n of state.npcs) n.emotion=getNpcEmotion(n);
}
export function sleepAtHome(state,hours=8){
  advanceTime(state,hours*60,{sleeping:true});
  const p=state.player; p.needs.energy=100; p.needs.health=clamp(p.needs.health+15); p.needs.mood=clamp(p.needs.mood+8); p.needs.hunger=clamp(p.needs.hunger-10); p.needs.thirst=clamp(p.needs.thirst-12); p.needs.hygiene=clamp(p.needs.hygiene-5);
  completeObjective(state,'sleep'); notify(state,'🛏️','Bien dormi !','Votre énergie est au maximum.','success');
}
function chargeBill(state,amount,label,nextKey,period){
  const p=state.player; let paid=false;
  if(p.bank>=amount){ p.bank-=amount; paid=true; } else if(p.cash>=amount){ p.cash-=amount; paid=true; } else if(p.bank+p.cash>=amount){ const rest=amount-p.bank; p.bank=0; p.cash-=rest; paid=true; }
  if(paid){ p.transactions.unshift({label,amount:-amount,day:gameDate(state.clock).day,clock:state.clock}); notify(state,'🧾',label,`${fmtMoney(amount)} débités.`,'info'); }
  else { p.needs.mood=clamp(p.needs.mood-10); notify(state,'⚠️','Impayé : '+label,`${fmtMoney(amount)} n’ont pas pu être prélevés. Le prélèvement sera retenté.`,'warn'); p[nextKey]+=period; return false; }
  p[nextKey]+=period; return true;
}
export function processHour(state,hourIndex){
  const day=Math.floor(hourIndex/24)+1, hour=hourIndex%24, p=state.player;
  // PNJ : besoins, salaires, dépenses
  for(const n of state.npcs){
    const s=n.schedule||computeNpcSchedule(n,state);
    if(s.type==='sleep'){ n.needs.energy=clamp(n.needs.energy+11); n.needs.hunger=clamp(n.needs.hunger-2); n.needs.hygiene=clamp(n.needs.hygiene-1); }
    else if(s.type==='work'||s.type==='school'){ n.needs.energy=clamp(n.needs.energy-4); n.needs.fun=clamp(n.needs.fun-2); n.needs.hunger=clamp(n.needs.hunger-4); n.needs.hygiene=clamp(n.needs.hygiene-2); }
    else if(s.type==='eat'){ n.needs.hunger=clamp(n.needs.hunger+38); n.needs.fun=clamp(n.needs.fun+5); n.needs.social=clamp(n.needs.social+4); n.money=Math.max(0,n.money-8-((hashStr(n.id+hour)%12))); }
    else if(s.type==='leisure'){ n.needs.fun=clamp(n.needs.fun+10); n.needs.social=clamp(n.needs.social+7); n.needs.energy=clamp(n.needs.energy-2); n.needs.hunger=clamp(n.needs.hunger-3); if(!s.hidden) n.money=Math.max(0,n.money-5-((hashStr(n.id+hour)%10))); }
    else { n.needs.hunger=clamp(n.needs.hunger-3); n.needs.social=clamp(n.needs.social-1); n.needs.fun=clamp(n.needs.fun-1); }
    if(hour===18&&n.jobId&&day%7!==n.dayOff){ n.money+=Math.round(n.salary/30); }
    if(hour===8){ n.money=Math.max(0,n.money-12); }
    n.emotion=getNpcEmotion(n);
    applyNpcSchedule(n,state);
  }
  // naissances autonomes
  if(hour===9){ for(const n of state.npcs){ if(n.spouseId&&n.id<n.spouseId&&!n.playerPartner&&n.childrenNames.length<3&&Math.random()<0.012){ const nm=pick(FIRST_NAMES_M.concat(FIRST_NAMES_F)); n.childrenNames.push(nm); const sp=getNpcById(state,n.spouseId); if(sp) sp.childrenNames.push(nm); n.memory.unshift(`Accueille un nouvel enfant : ${nm}.`); if(sp) sp.memory.unshift(`Accueille un nouvel enfant : ${nm}.`); state.worldEvents.unshift({day,text:`${npcFullName(n)} et ${sp?npcFullName(sp):'son époux/épouse'} accueillent ${nm} !`}); } } }
  // météo
  if(hourIndex>=state.weather.nextChangeHour){ const types=['soleil','soleil','nuageux','nuageux','pluie','pluie','orage','brouillard']; const t=pick(types); state.weather={type:t,temp:Math.round(14+Math.random()*14-(t==='pluie'||t==='orage'?4:0)),nextChangeHour:hourIndex+3+Math.floor(Math.random()*3)}; if(t==='orage') state.flashUntil=performance.now()+500; }
  // actions
  if(hour===6){
    for(const s of state.stocks){ const drift=(Math.random()-0.48)*0.07; const np=Math.max(2,s.price*(1+drift)); s.change=(np-s.price)/s.price*100; s.price=Math.round(np*100)/100; s.history.push(s.price); if(s.history.length>20) s.history.shift(); }
    const b=p.business; if(b){ const bt=businessType(b.typeId); if(b.stock>0){ const rev=Math.round(bt.base*(0.65+b.rep/100*0.7)*b.level*(0.8+Math.random()*0.4)); b.pending+=rev; b.stock=Math.max(0,b.stock-10); b.rep=clamp(b.rep+(Math.random()<0.5?1:-1),10,100); b.log.unshift({day,text:`Recettes du jour : ${fmtMoney(rev)}`}); if(b.log.length>8) b.log.pop(); } else { b.rep=clamp(b.rep-2,10,100); b.log.unshift({day,text:'Rupture de stock : aucune vente aujourd’hui.'}); } }
  }
  if(hour===8){
    if(day>=p.nextRentDay){ if(p.rentAmount>0){ chargeBill(state,p.rentAmount,'Loyer hebdomadaire','nextRentDay',7); } else { p.nextRentDay+=7; } for(const id of p.ownedProperties){ const prop=PROPERTY_BY_ID[id]; if(prop&&p.rentedOut?.[id]){ const inc=Math.round(prop.rent*0.8); p.bank+=inc; p.transactions.unshift({label:`Loyer perçu — ${prop.name}`,amount:inc,day,clock:state.clock}); notify(state,'🏠','Loyer perçu',`${fmtMoney(inc)} pour ${prop.name}.`,'success'); } } }
    if(day>=p.nextPhoneDay) chargeBill(state,20,'Forfait mobile','nextPhoneDay',14);
    if(day>=p.nextElecDay) chargeBill(state,45,'Électricité & eau','nextElecDay',14);
    if(day>=p.nextTaxDay) chargeBill(state,120,'Impôts municipaux','nextTaxDay',30);
    for(const loan of p.loans){ if(day>=loan.nextDay){ const pay=Math.min(loan.remaining,loan.weeklyPayment); if(p.bank+p.cash>=pay){ if(p.bank>=pay) p.bank-=pay; else { const rest=pay-p.bank; p.bank=0; p.cash-=rest; } loan.remaining=Math.round((loan.remaining-pay)*100)/100; loan.weeksLeft--; loan.nextDay+=7; p.transactions.unshift({label:`Échéance crédit — ${loan.name}`,amount:-Math.round(pay),day,clock:state.clock}); notify(state,'🏦','Échéance de crédit',`${fmtMoney(pay)} prélevés (${loan.name}).`,'info'); if(loan.remaining<=0.5){ p.loans=p.loans.filter(l=>l.id!==loan.id); notify(state,'✅','Crédit remboursé',`${loan.name} est intégralement remboursé.`,'success'); } } else { loan.remaining=Math.round((loan.remaining+15)*100)/100; loan.nextDay+=7; p.needs.mood=clamp(p.needs.mood-6); notify(state,'⚠️','Échéance impayée',`${loan.name} : 15 € de pénalités ajoutés.`,'warn'); } } }
  }
  if(hour%3===0) generateNpcPost(state);
}
export function businessType(id){ return BUSINESS_TYPES.find(b=>b.id===id)||BUSINESS_TYPES[0]; }

/* ================= VÉHICULES AMBIANTS ================= */
export function updateAmbientVehicles(state,dt){
  for(const v of state.vehicles){ if(!v.ambient||!v.route) continue; const r=v.route; const step=r.dir*v.speed*dt; if(r.axis==='h'){ v.x+=step; if(r.dir>0&&v.x>r.max) v.x=r.min; if(r.dir<0&&v.x<r.min) v.x=r.max; v.y=r.pos; v.angle=r.dir>0?0:Math.PI; } else { v.y+=step; if(r.dir>0&&v.y>r.max) v.y=r.min; if(r.dir<0&&v.y<r.min) v.y=r.max; v.x=r.pos; v.angle=r.dir>0?Math.PI/2:-Math.PI/2; } }
}

/* ================= RÉSEAUX SOCIAUX ================= */
function makePost(state,author,text,tags,time='À l’instant'){
  return {id:'post'+Date.now()+Math.floor(Math.random()*9999),authorId:author.id,authorName:npcFullName(author),handle:'@'+author.firstName.toLowerCase()+author.lastName.toLowerCase().replace(/[^a-z]/g,''),text,tags,time,likes:Math.floor(Math.random()*35)+2,liked:false,comments:Math.floor(Math.random()*7)};
}
function generateInitialSocial(state){
  const rnd=mulberry32(991); const posts=[];
  for(let i=0;i<7;i++){ const n=state.npcs[Math.floor(rnd()*48)]; const t=SOCIAL_POSTS[(i*3+1)%SOCIAL_POSTS.length]; const p=makePost(state,n,t.text,t.tags,['Il y a 1 h','Il y a 2 h','Il y a 3 h','Hier','Il y a 4 h'][i%5]); p.likes=Math.floor(rnd()*45)+4; posts.push(p); }
  state.social.posts=posts;
}
export function generateNpcPost(state){
  if(!state.social) return; const n=pick(state.npcs); const t=pick(SOCIAL_POSTS); const p=makePost(state,n,t.text,t.tags,'À l’instant'); state.social.posts.unshift(p); if(state.social.posts.length>28) state.social.posts.pop();
}
export function addSocialPost(state,text){
  const p=state.player; const post={id:'post'+Date.now(),authorId:'player',authorName:p.firstName+' '+p.lastName,handle:'@'+p.firstName.toLowerCase()+p.lastName.toLowerCase(),text,tags:'#NovaVie #MaVie',time:'À l’instant',likes:0,liked:false,comments:0};
  state.social.posts.unshift(post); p.followers+=1+Math.floor(Math.random()*4); p.needs.mood=clamp(p.needs.mood+3); addXp(state,5); notify(state,'📱','Publication en ligne','Votre message est visible par vos abonnés.','success');
}
export function likePost(state,postId){
  const post=state.social.posts.find(p=>p.id===postId); if(!post) return; post.liked=!post.liked; post.likes+=post.liked?1:-1; if(post.liked) state.player.needs.mood=clamp(state.player.needs.mood+1);
}

/* ================= MESSAGES ================= */
function generateInitialMessages(state){
  const c=getNpcById(state,state.player.colleagueId), n=getNpcById(state,state.player.neighborId), f=getNpcById(state,state.player.friendId);
  const now=gameDate(state.clock).time;
  state.messages[c.id]=[{from:'npc',text:`Salut ${state.player.firstName} ! Bienvenue chez Bella 🍕 Ton service commence à 9h.`,time:'08:42'},{from:'npc',text:'Passe à la Pizzeria quand tu veux, je te montrerai la cuisine.',time:'08:43'}];
  state.messages[n.id]=[{from:'npc',text:`Bonjour voisin ! Tu viens d’emménager aux Lilas ?`,time:'Hier'}];
  state.messages[f.id]=[{from:'npc',text:'On se voit au Café Lumière ce week-end ? ☕',time:'Hier'}];
  state.player.unreadMessages=2;
}
export function sendMessage(state,npcId,text){
  const npc=getNpcById(state,npcId); if(!npc||!text.trim()) return; const t=gameDate(state.clock).time;
  if(!state.messages[npcId]) state.messages[npcId]=[];
  state.messages[npcId].push({from:'me',text:text.trim(),time:t});
  const rel=getRelationship(state,npcId); rel.friendship=clamp(rel.friendship+1); if(rel.friendship>=40&&rel.status==='inconnu') rel.status='ami';
  const replies=[`Avec plaisir ${state.player.firstName} ! 😊`,`Carrément, on se voit quand ?`,`Haha, j’adore !`,`Je suis un peu occupé(e) là, on se rappelle ?`,`Ça me fait plaisir de discuter avec toi.`,`Bonne idée, je note ça !`];
  let reply=pick(replies); if(/café|resto|manger|soir|week-end|voir/i.test(text)) reply=pick(['Bonne idée ! Retrouvons-nous au Café Lumière ☕','Oui, avec plaisir ! Tu connais le Restaurant Le Gourmet ?','Parfait, je suis libre ce soir !']);
  if(/travail|boulot|service|pizzeria/i.test(text)) reply=pick(['Le service se passe bien, merci ! Tu verras, on forme une bonne équipe.','N’hésite pas à passer, on a toujours besoin d’un coup de main.']);
  state.pendingReplies.push({npcId,text:reply,due:Date.now()+1400+Math.random()*900});
}
export function processPendingReplies(state){
  const now=Date.now(); if(!state.pendingReplies?.length) return;
  const keep=[]; for(const r of state.pendingReplies){ if(r.due<=now){ if(!state.messages[r.npcId]) state.messages[r.npcId]=[]; state.messages[r.npcId].push({from:'npc',text:r.text,time:gameDate(state.clock).time}); state.player.unreadMessages=(state.player.unreadMessages||0)+1; const n=getNpcById(state,r.npcId); notify(state,'💬','Nouveau message',`${n?n.firstName:'Un contact'} vous a répondu.`,'info'); } else keep.push(r); }
  state.pendingReplies=keep;
}

/* ================= SAUVEGARDE ================= */
export function saveGame(state){
  try{
    state.lastSaved=Date.now(); if(state.worldEvents&&state.worldEvents.length>30) state.worldEvents.length=30;
    const copy={...state,notices:[],pendingReplies:state.pendingReplies||[]};
    localStorage.setItem(SAVE_KEY,JSON.stringify(copy)); return true;
  }catch(e){ console.warn('Sauvegarde impossible',e); return false; }
}
export function loadGame(){
  try{
    const raw=localStorage.getItem(SAVE_KEY); if(!raw) return null; const s=JSON.parse(raw); if(!s||s.version!==1||!s.player||!s.npcs) return null;
    s.notices=[]; s.pendingReplies=s.pendingReplies||[]; s.flashUntil=0; s.phone={open:false,app:'home'}; s.interior=null; s.dialogueNpcId=null; s.mission=null; s.driving=null; s.waypoint=s.waypoint||null;
    if(!s.player.rentedOut) s.player.rentedOut={};
    if(!s.player.objectives) s.player.objectives={};
    if(!s.social) s.social={posts:[],liked:[]};
    if(!s.stocks) s.stocks=STOCKS.map(x=>({...x,change:0,history:[x.price]}));
    for(const n of s.npcs){ n.scheduleKey=''; n.appliedKey=''; n.schedule=null; n.path=null; n.moving=false; n.inside=true; n.wander=null; }
    initWorld(); return s;
  }catch(e){ console.warn('Chargement impossible',e); return null; }
}
export function hasSave(){ try{ return !!localStorage.getItem(SAVE_KEY); }catch(e){ return false; } }
export function resetSave(){ try{ localStorage.removeItem(SAVE_KEY); }catch(e){} }
