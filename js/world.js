// REAL LIFE RP — monde de Nova-Vie : routes, tuiles, collisions, A*, rendu dynamique, minimap
import { WORLD, ROADS, BUILDINGS, BUILDING_BY_ID, OUTDOOR_SPOTS, districtAt, JOB_BY_ID } from './data.js';
import { rr, fillRR, circle, drawBuilding, drawTree, drawCharacter, drawCar, paletteFor } from './art.js';

const TILE=WORLD.tile, TS=WORLD.tileScale, CELL=40;
let intersections=[], trees=[], lights=[], fields=[], ponds=[], parks=[], urbanBlocks=[], windowsMap=new Map();
let blockedGrid=null, gridCols=0, gridRows=0, ready=false;
const tileCache=new Map();
const TILE_CACHE_MAX=18;

function mulberry32(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function hashStr(s){ let h=2166136261; for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);} return Math.abs(h); }

function isOnRoad(x,y,margin=0){
  for(const r of ROADS){
    if(r.dir==='h'){ if(x>=r.from-margin&&x<=r.to+margin&&Math.abs(y-r.pos)<r.w/2+margin) return true; }
    else { if(y>=r.from-margin&&y<=r.to+margin&&Math.abs(x-r.pos)<r.w/2+margin) return true; }
  }
  return false;
}
function isInBuilding(x,y,pad=0){
  for(const b of BUILDINGS){ if(x>=b.x-pad&&x<=b.x+b.w+pad&&y>=b.y-pad&&y<=b.y+b.h+pad) return true; }
  return false;
}
function isInPond(x,y,pad=0){
  for(const p of ponds){ const dx=(x-p.x)/(p.rx+pad), dy=(y-p.y)/(p.ry+pad); if(dx*dx+dy*dy<1) return true; }
  return false;
}
function isInSea(x,y,pad=0){ return x>3870-pad && y>1804-pad; }
function isInField(x,y,pad=0){ for(const f of fields){ if(x>=f.x-pad&&x<=f.x+f.w+pad&&y>=f.y-pad&&y<=f.y+f.h+pad) return true; } return false; }
function nearIntersection(x,y,pad=70){ for(const i of intersections){ if(Math.abs(x-i.x)<i.w/2+pad && Math.abs(y-i.y)<i.h/2+pad) return true; } return false; }
function rectHit(x,y,w,h,tx,ty,size){ return x<tx+size && x+w>tx && y<ty+size && y+h>ty; }

export function initWorld(){
  if(ready) return;
  // intersections
  const hs=ROADS.filter(r=>r.dir==='h'), vs=ROADS.filter(r=>r.dir==='v');
  for(const h of hs) for(const v of vs){
    if(v.pos>=h.from&&v.pos<=h.to && h.pos>=v.from&&h.pos<=v.to) intersections.push({x:v.pos,y:h.pos,w:v.w,h:h.w,hr:h,vr:v});
  }
  // champs
  fields=[
    {x:20,y:20,w:360,h:170,type:'wheat'},{x:860,y:20,w:320,h:170,type:'lavender'},{x:1000,y:20,w:380,h:170,type:'wheat'},
    {x:1500,y:20,w:430,h:170,type:'green'},{x:2050,y:20,w:210,h:170,type:'sunflower'},{x:2620,y:20,w:360,h:170,type:'wheat'},
    {x:3120,y:20,w:420,h:170,type:'lavender'},{x:3670,y:20,w:310,h:170,type:'green'},
  ];
  // parcs & plage
  parks=[
    {x:20,y:1830,w:320,h:440,kind:'park',name:'Parc Bellevue',pond:{x:170,y:2010,rx:58,ry:36}},
    {x:2090,y:1490,w:380,h:190,kind:'park',name:'Parc des Sciences',pond:{x:2280,y:1585,rx:22,ry:22,fountain:true}},
    {x:3130,y:1450,w:400,h:230,kind:'park',name:'Parc des Oliviers',pond:{x:3330,y:1575,rx:36,ry:22}},
    {x:3646,y:1804,w:354,h:1196,kind:'beach',name:'Plage des Embruns'},
  ];
  ponds=[{x:1445,y:120,rx:38,ry:30}, ...parks.filter(p=>p.pond).map(p=>p.pond)];
  // blocs urbains
  const cols=[[16,340],[460,824],[976,1390],[1510,1924],[2076,2490],[2610,2978],[3122,3540],[3660,3984]];
  const rows=[[16,204],[316,444],[596,978],[1122,1682],[1818,2282],[2418,2790],[2910,2984]];
  const addBlock=(c,r,color)=>urbanBlocks.push({x:cols[c][0],y:rows[r][0],w:cols[c][1]-cols[c][0],h:rows[r][1]-rows[r][0],color});
  for(const r of [2,3,4,5]){ addBlock(1,r,'#d3ccbe'); addBlock(2,r,'#d0c8b8'); addBlock(3,r,'#d0c8b8'); addBlock(4,r,'#c9c5bd'); addBlock(5,r,'#c9c5bd'); addBlock(6,r,'#c5cac9'); }
  addBlock(7,2,'#d2c6b2'); addBlock(7,3,'#d2c6b2');
  // arbres
  const rnd=mulberry32(20260512);
  const treeColors=['#3f8f4f','#4a9d5a','#357a45','#5aa864','#2f7d4a'];
  const addTree=(x,y,kind='round',r=13+Math.floor(rnd()*6),color=treeColors[Math.floor(rnd()*treeColors.length)])=>{
    if(x<24||y<24||x>WORLD.w-24||y>WORLD.h-24) return;
    if(isOnRoad(x,y,16)||isInBuilding(x,y,14)||isInPond(x,y,10)||isInSea(x,y,10)) return;
    trees.push({x,y,r,kind,color});
  };
  for(const r of ROADS){
    const step=155;
    if(r.dir==='h'){
      for(let x=r.from+70;x<r.to-50;x+=step){ for(const s of [-1,1]){ const y=r.pos+s*(r.w/2+25); if(nearIntersection(x,y,42)) continue; if(r.kind==='highway'&&s===1) continue; addTree(x,y,r.kind==='country'?'pine':'round'); } }
    } else {
      for(let y=r.from+70;y<r.to-50;y+=step){ for(const s of [-1,1]){ const x=r.pos+s*(r.w/2+25); if(nearIntersection(x,y,42)) continue; addTree(x,y,r.kind==='country'?'pine':'round'); } }
    }
  }
  // arbres des parcs
  const scatter=(x,y,w,h,n,kind='round',avoid=()=>false)=>{ let tries=0; while(n>0&&tries<n*30){ tries++; const px=x+rnd()*w, py=y+rnd()*h; if(avoid(px,py)) continue; if(isOnRoad(px,py,18)||isInBuilding(px,py,18)||isInPond(px,py,16)||isInSea(px,py,14)) continue; trees.push({x:px,y:py,r:12+rnd()*8,kind,color:treeColors[Math.floor(rnd()*treeColors.length)]}); n--; } };
  scatter(30,1840,300,420,20,'round',(x,y)=>Math.abs(x-170)<26||Math.abs(y-2050)<24);
  scatter(2100,1500,360,170,10,'round',(x,y)=>Math.hypot(x-2280,y-1585)<46);
  scatter(3140,1460,380,210,12,'round',(x,y)=>Math.hypot(x-3330,y-1575)<42);
  scatter(3660,1850,190,1100,16,'palm',(x,y)=>Math.abs(y-2515)<30);
  scatter(20,20,3960,480,46,'pine',(x,y)=>isInField(x,y,8)||(x>3600&&y>300));
  scatter(20,560,320,1700,14,'round',(x,y)=>isInBuilding(x,y,24));
  scatter(20,2400,320,400,10,'round',(x,y)=>isInBuilding(x,y,24));
  // lampadaires
  for(const r of ROADS){
    const step=230;
    if(r.dir==='h'){ for(let x=r.from+110;x<r.to-60;x+=step){ const y=r.pos-(r.w/2+15); if(!nearIntersection(x,y,40)&&!isInBuilding(x,y,10)) lights.push({x,y}); } }
    else { for(let y=r.from+110;y<r.to-60;y+=step){ const x=r.pos+(r.w/2+15); if(!nearIntersection(x,y,40)&&!isInBuilding(x,y,10)) lights.push({x,y}); } }
  }
  // fenêtres nocturnes
  for(const b of BUILDINGS){
    const arr=[]; const p=paletteFor(b.type,b.id); const house=p.style==='house';
    const step=house?46:34, ww=house?12:10, wh=house?8:6;
    for(let x=b.x+18;x<b.x+b.w-22;x+=step){ arr.push({x,y:b.y+11,w:ww,h:wh}); arr.push({x,y:b.y+b.h-11-wh,w:ww,h:wh}); }
    for(let y=b.y+24;y<b.y+b.h-28;y+=step){ arr.push({x:b.x+11,y,w:wh,h:ww}); arr.push({x:b.x+b.w-11-wh,y,w:wh,h:ww}); }
    windowsMap.set(b.id,arr);
  }
  // grille A*
  gridCols=Math.ceil(WORLD.w/CELL); gridRows=Math.ceil(WORLD.h/CELL); blockedGrid=new Uint8Array(gridCols*gridRows);
  for(let gy=0;gy<gridRows;gy++) for(let gx=0;gx<gridCols;gx++){
    const x=gx*CELL+CELL/2, y=gy*CELL+CELL/2;
    if(x<18||y<18||x>WORLD.w-18||y>WORLD.h-18||isInBuilding(x,y,10)||isInPond(x,y,8)||isInSea(x,y,8)) blockedGrid[gy*gridCols+gx]=1;
  }
  ready=true;
}

/* ================= COLLISIONS ================= */
function circleRectHit(x,y,r,bx,by,bw,bh){ const nx=Math.max(bx,Math.min(x,bx+bw)), ny=Math.max(by,Math.min(y,by+bh)); const dx=x-nx, dy=y-ny; return dx*dx+dy*dy < r*r; }
export function isBlockedAt(x,y,r=10){
  if(x<16+r||y<16+r||x>WORLD.w-16-r||y>WORLD.h-16-r) return true;
  for(const b of BUILDINGS){ if(circleRectHit(x,y,r,b.x,b.y,b.w,b.h)) return true; }
  for(const p of ponds){ const dx=(x-p.x)/(p.rx+r), dy=(y-p.y)/(p.ry+r); if(dx*dx+dy*dy<1) return true; }
  if(isInSea(x,y,r)) return true;
  return false;
}
export function resolveMove(x,y,dx,dy,r=10){
  let nx=x+dx, ny=y+dy;
  if(!isBlockedAt(nx,y,r)) x=nx;
  if(!isBlockedAt(x,ny,r)) y=ny;
  return {x,y};
}
export function isOnRoadAt(x,y){ return isOnRoad(x,y,-4); }
export function getDistrictAt(x,y){ return districtAt(x,y); }

/* ================= A* ================= */
class MinHeap{ constructor(){this.a=[];} push(n){const a=this.a;a.push(n);let i=a.length-1;while(i>0){const p=(i-1)>>1;if(a[p].f<=a[i].f)break;[a[p],a[i]]=[a[i],a[p]];i=p;}} pop(){const a=this.a,top=a[0],last=a.pop();if(a.length){a[0]=last;let i=0;for(;;){let l=i*2+1,r=l+1,m=i;if(l<a.length&&a[l].f<a[m].f)m=l;if(r<a.length&&a[r].f<a[m].f)m=r;if(m===i)break;[a[m],a[i]]=[a[i],a[m]];i=m;}}return top;} get size(){return this.a.length;} }
function cellFree(gx,gy){ return gx>=0&&gy>=0&&gx<gridCols&&gy<gridRows&&!blockedGrid[gy*gridCols+gx]; }
function nearestFree(gx,gy){
  if(cellFree(gx,gy)) return [gx,gy];
  for(let rad=1;rad<=6;rad++) for(let dy=-rad;dy<=rad;dy++) for(let dx=-rad;dx<=rad;dx++){ if(Math.abs(dx)!==rad&&Math.abs(dy)!==rad) continue; if(cellFree(gx+dx,gy+dy)) return [gx+dx,gy+dy]; }
  return null;
}
function lineClear(x1,y1,x2,y2){
  const d=Math.hypot(x2-x1,y2-y1), steps=Math.max(1,Math.ceil(d/14));
  for(let i=1;i<steps;i++){ const t=i/steps; if(isBlockedAt(x1+(x2-x1)*t,y1+(y2-y1)*t,6)) return false; }
  return true;
}
export function findPath(sx,sy,tx,ty){
  if(!ready) initWorld();
  let sg=nearestFree(Math.floor(sx/CELL),Math.floor(sy/CELL)), tg=nearestFree(Math.floor(tx/CELL),Math.floor(ty/CELL));
  if(!sg||!tg) return [{x:tx,y:ty}];
  const start=sg[1]*gridCols+sg[0], goal=tg[1]*gridCols+tg[0];
  if(start===goal) return [{x:tx,y:ty}];
  const N=gridCols*gridRows, g=new Float32Array(N).fill(Infinity), came=new Int32Array(N).fill(-1), closed=new Uint8Array(N);
  const heap=new MinHeap(); g[start]=0; heap.push({i:start,f:0});
  const hx=tg[0], hy=tg[1]; let found=false, iter=0;
  while(heap.size&&iter++<9000){
    const cur=heap.pop(); if(closed[cur.i]) continue; closed[cur.i]=1;
    if(cur.i===goal){found=true;break;}
    const cx=cur.i%gridCols, cy=(cur.i/gridCols)|0;
    for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){
      if(!dx&&!dy) continue; const nx=cx+dx, ny=cy+dy; if(!cellFree(nx,ny)) continue;
      if(dx&&dy&&(!cellFree(cx+dx,cy)||!cellFree(cx,cy+dy))) continue;
      const ni=ny*gridCols+nx; if(closed[ni]) continue;
      const ng=g[cur.i]+(dx&&dy?1.414:1);
      if(ng<g[ni]){ g[ni]=ng; came[ni]=cur.i; const h=Math.hypot(nx-hx,ny-hy); heap.push({i:ni,f:ng+h}); }
    }
  }
  if(!found) return [{x:tx,y:ty}];
  const cells=[]; let c=goal; while(c!==-1){ cells.push(c); c=came[c]; } cells.reverse();
  let pts=cells.map(i=>({x:(i%gridCols)*CELL+CELL/2,y:((i/gridCols)|0)*CELL+CELL/2}));
  pts[0]={x:sx,y:sy}; pts[pts.length-1]={x:tx,y:ty};
  // lissage par ligne de vue
  const out=[pts[0]]; let i=0;
  while(i<pts.length-1){ let j=pts.length-1; while(j>i+1&&!lineClear(pts[i].x,pts[i].y,pts[j].x,pts[j].y)) j--; out.push(pts[j]); i=j; }
  return out;
}

/* ================= RENDU STATIQUE (TUILES) ================= */
function drawField(ctx,f){
  const {x,y,w,h,type}=f;
  const base={wheat:'#d9b44a',lavender:'#9b7ede',green:'#6fae5a',sunflower:'#e3c44a'}[type]||'#d9b44a';
  const row={wheat:'#c39a32',lavender:'#7c5fc4',green:'#5c984a',sunflower:'#c9a52e'}[type];
  fillRR(ctx,x,y,w,h,8,base,'#8a6f3d',3);
  ctx.save(); rr(ctx,x,y,w,h,8); ctx.clip();
  ctx.strokeStyle=row; ctx.lineWidth=type==='lavender'?5:4;
  for(let yy=y+10;yy<y+h;yy+=13){ ctx.beginPath(); ctx.moveTo(x+4,yy); ctx.lineTo(x+w-4,yy); ctx.stroke(); }
  if(type==='lavender'||type==='sunflower'){ ctx.fillStyle=type==='lavender'?'#c4b5fd':'#f59e0b'; for(let yy=y+10;yy<y+h;yy+=13) for(let xx=x+8;xx<x+w;xx+=18) ctx.fillRect(xx+((yy/13)%2)*7,yy-2,4,4); }
  ctx.restore();
}
function drawPark(ctx,p){
  fillRR(ctx,p.x,p.y,p.w,p.h,18,'#7fbf6a','#5c9a50',3);
  ctx.save(); rr(ctx,p.x,p.y,p.w,p.h,18); ctx.clip();
  // pelouse
  for(let i=0;i<40;i++){ const px=p.x+((i*97)%p.w), py=p.y+((i*57)%p.h); circle(ctx,px,py,3+(i%3),'rgba(255,255,255,.06)'); }
  // chemins
  const cx=p.x+p.w/2, cy=p.y+p.h/2;
  ctx.strokeStyle='#e4d7b8'; ctx.lineWidth=20; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(p.x,cy); ctx.lineTo(p.x+p.w,cy); ctx.moveTo(cx,p.y); ctx.lineTo(cx,p.y+p.h); ctx.stroke();
  ctx.strokeStyle='rgba(0,0,0,.08)'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(p.x,cy-9); ctx.lineTo(p.x+p.w,cy-9); ctx.moveTo(p.x,cy+9); ctx.lineTo(p.x+p.w,cy+9); ctx.stroke();
  // bassin / fontaine
  if(p.pond){ const q=p.pond; ctx.fillStyle='#4aa3c7'; ctx.beginPath(); ctx.ellipse(q.x,q.y,q.rx,q.ry,0,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#d6cfc0'; ctx.lineWidth=5; ctx.stroke(); ctx.fillStyle='rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(q.x-q.rx*.25,q.y-q.ry*.25,q.rx*.4,q.ry*.3,0,0,Math.PI*2); ctx.fill(); if(q.fountain){ circle(ctx,q.x,q.y,9,'#dbeafe','#94a3b8',2); circle(ctx,q.x,q.y,4,'#60a5fa'); } }
  // bancs
  for(const [bx,by] of [[p.x+30,cy-34],[p.x+p.w-30,cy+34],[cx-34,p.y+26],[cx+34,p.y+p.h-26]]){ fillRR(ctx,bx-16,by-5,32,10,3,'#8b5e3c','rgba(0,0,0,.25)',1); fillRR(ctx,bx-16,by-9,32,5,2,'#a16f47'); }
  // fleurs
  for(let i=0;i<26;i++){ const fx=p.x+10+((i*131)%(p.w-20)), fy=p.y+10+((i*73)%(p.h-20)); if(Math.abs(fx-cx)<24||Math.abs(fy-cy)<24) continue; circle(ctx,fx,fy,2.5,['#fb7185','#fbbf24','#f8fafc','#c084fc'][i%4]); }
  // aire de jeux Bellevue
  if(p.name==='Parc Bellevue'){
    fillRR(ctx,p.x+30,p.y+p.h-120,120,84,14,'#e9d8a6','rgba(0,0,0,.15)',2);
    fillRR(ctx,p.x+48,p.y+p.h-96,44,10,4,'#ef4444'); fillRR(ctx,p.x+48,p.y+p.h-86,8,34,3,'#64748b'); fillRR(ctx,p.x+84,p.y+p.h-86,8,34,3,'#64748b');
    fillRR(ctx,p.x+108,p.y+p.h-104,26,10,4,'#3b82f6'); fillRR(ctx,p.x+118,p.y+p.h-94,6,42,3,'#64748b');
  }
  ctx.restore();
}
function drawBeach(ctx,p){
  fillRR(ctx,p.x,p.y,p.w,p.h,0,'#e8d29b','#c9b27a',3);
  ctx.save(); rr(ctx,p.x,p.y,p.w,p.h,0); ctx.clip();
  // mer
  const sg=ctx.createLinearGradient(3870,0,4000,0); sg.addColorStop(0,'#4fb3c9'); sg.addColorStop(.5,'#2b8fae'); sg.addColorStop(1,'#176b8a');
  ctx.fillStyle=sg; ctx.fillRect(3870,p.y,140,p.h);
  // vagues
  ctx.strokeStyle='rgba(255,255,255,.55)'; ctx.lineWidth=3;
  for(let yy=p.y+20;yy<p.y+p.h;yy+=42){ ctx.beginPath(); for(let xx=3874;xx<=4000;xx+=12){ const wy=yy+Math.sin(xx*.08+yy*.03)*4; if(xx===3874)ctx.moveTo(xx,wy); else ctx.lineTo(xx,wy); } ctx.stroke(); }
  ctx.strokeStyle='rgba(255,255,255,.8)'; ctx.lineWidth=5; ctx.beginPath(); for(let yy=p.y;yy<=p.y+p.h;yy+=14){ const wx=3870+Math.sin(yy*.05)*7; if(yy===p.y)ctx.moveTo(wx,yy); else ctx.lineTo(wx,yy); } ctx.stroke();
  // sable mouillé
  ctx.fillStyle='rgba(180,150,95,.22)'; ctx.fillRect(3840,p.y,34,p.h);
  // transats & parasols
  const cols=['#fb7185','#fbbf24','#38bdf8','#a78bfa','#34d399'];
  for(let i=0;i<9;i++){ const ux=3690+(i%3)*62, uy=1880+Math.floor(i/3)*300+(i%2)*40; circle(ctx,ux+8,uy+10,24,'rgba(0,0,0,.15)'); circle(ctx,ux,uy,24,cols[i%cols.length],'rgba(255,255,255,.6)',2); circle(ctx,ux,uy,6,'#fff'); ctx.strokeStyle='rgba(255,255,255,.5)'; ctx.lineWidth=2; for(let k=0;k<6;k++){const a=k*Math.PI/3;ctx.beginPath();ctx.moveTo(ux,uy);ctx.lineTo(ux+Math.cos(a)*22,uy+Math.sin(a)*22);ctx.stroke();} fillRR(ctx,ux+28,uy+4,38,16,5,cols[(i+2)%cols.length],'rgba(0,0,0,.2)',1); }
  // ponton
  fillRR(ctx,3790,2492,210,34,4,'#a97b4f','#6b4a2b',3);
  ctx.strokeStyle='rgba(0,0,0,.18)'; ctx.lineWidth=2; for(let x=3800;x<4000;x+=18){ctx.beginPath();ctx.moveTo(x,2494);ctx.lineTo(x,2524);ctx.stroke();}
  ctx.restore();
}
function drawUrbanBlock(ctx,b){
  fillRR(ctx,b.x,b.y,b.w,b.h,10,b.color,'rgba(0,0,0,.08)',2);
  ctx.save(); rr(ctx,b.x,b.y,b.w,b.h,10); ctx.clip();
  ctx.strokeStyle='rgba(0,0,0,.045)'; ctx.lineWidth=1;
  for(let x=b.x;x<=b.x+b.w;x+=44){ctx.beginPath();ctx.moveTo(x,b.y);ctx.lineTo(x,b.y+b.h);ctx.stroke();}
  for(let y=b.y;y<=b.y+b.h;y+=44){ctx.beginPath();ctx.moveTo(b.x,y);ctx.lineTo(b.x+b.w,y);ctx.stroke();}
  ctx.restore();
}
function drawLot(ctx,b){
  const p=paletteFor(b.type,b.id), house=p.style==='house'||b.type==='farm', ind=['factory','warehouse','garage'].includes(b.type);
  const pad=house?20:ind?18:16;
  const lx=b.x-pad, ly=b.y-pad, lw=b.w+pad*2, lh=b.h+pad*2;
  const fill=house?'#8fbf72':ind?'#aeb3b8':b.type==='church'?'#cfc8b8':'#d6cfc0';
  fillRR(ctx,lx,ly,lw,lh,12,fill,'rgba(0,0,0,.12)',2);
  if(house){
    // allée vers l'entrée
    const e=b.entrance;
    if(e.side==='bottom'){ fillRR(ctx,e.x-9,e.y-4,18,Math.max(8,ly+lh-e.y+4),2,'#e2d6b8'); }
    // haie
    ctx.strokeStyle='rgba(47,110,60,.35)'; ctx.lineWidth=4; ctx.setLineDash([10,7]); rr(ctx,lx+6,ly+6,lw-12,lh-12,9); ctx.stroke(); ctx.setLineDash([]);
  } else if(['supermarket','office','factory','warehouse','hotel','station','gym','hospital','cinema','leisure','clinic'].includes(b.type)){
    // places de parking
    ctx.strokeStyle='rgba(255,255,255,.55)'; ctx.lineWidth=2;
    const y=ly+lh-12; for(let x=lx+14;x<lx+lw-14;x+=24){ ctx.beginPath(); ctx.moveTo(x,y-10); ctx.lineTo(x,y+2); ctx.stroke(); }
  }
  if(b.type==='restaurant'||b.type==='cafe'||b.type==='bakery'){
    // terrasse
    const e=b.entrance; if(e.side==='bottom'){ for(const dx of [-46,46]){ circle(ctx,e.x+dx,e.y+12,9,'#f8fafc','rgba(0,0,0,.25)',1.5); circle(ctx,e.x+dx,e.y+12,5,p.accent); } }
  }
}
function drawRoadBase(ctx,r){
  const h=r.dir==='h';
  const sx=h?r.from-14:r.pos-r.w/2-14, sy=h?r.pos-r.w/2-14:r.from-14, sw=h?r.to-r.from+28:r.w+28, sh=h?r.w+28:r.to-r.from+28;
  fillRR(ctx,sx,sy,sw,sh,10,'#d6cfc0','#b8b0a0',2);
  const ax=h?r.from:r.pos-r.w/2, ay=h?r.pos-r.w/2:r.from, aw=h?r.to-r.from:r.w, ah=h?r.w:r.to-r.from;
  ctx.fillStyle=r.kind==='highway'?'#343a43':r.kind==='country'?'#4a4f55':'#3b414a'; ctx.fillRect(ax,ay,aw,ah);
  ctx.strokeStyle='#262b33'; ctx.lineWidth=2; ctx.strokeRect(ax,ay,aw,ah);
}
function drawDashes(ctx,dir,pos,from,to,skips,color,width,dash,gap,offset=0){
  ctx.strokeStyle=color; ctx.lineWidth=width; ctx.lineCap='butt'; ctx.setLineDash([dash,gap]);
  const p=pos+offset;
  for(let a=from;a<to;a+=dash+gap){
    const b=Math.min(to,a+dash); let blocked=false;
    for(const s of skips){ if(b>s[0]&&a<s[1]){ blocked=true; break; } }
    if(blocked) continue;
    ctx.beginPath(); if(dir==='h'){ctx.moveTo(a,p);ctx.lineTo(b,p);} else {ctx.moveTo(p,a);ctx.lineTo(p,b);} ctx.stroke();
  }
  ctx.setLineDash([]);
}
function drawRoadMarkings(ctx){
  for(const r of ROADS){
    const h=r.dir==='h';
    const skips=intersections.filter(i=>h?i.hr===r:i.vr===r).map(i=>h?[i.x-i.w/2-10,i.x+i.w/2+10]:[i.y-i.h/2-10,i.y+i.h/2+10]);
    if(r.kind==='highway'){
      ctx.strokeStyle='#facc15'; ctx.lineWidth=2.5; ctx.beginPath(); if(h){ctx.moveTo(r.from,r.pos-4);ctx.lineTo(r.to,r.pos-4);ctx.moveTo(r.from,r.pos+4);ctx.lineTo(r.to,r.pos+4);}else{ctx.moveTo(r.pos-4,r.from);ctx.lineTo(r.pos-4,r.to);ctx.moveTo(r.pos+4,r.from);ctx.lineTo(r.pos+4,r.to);} ctx.stroke();
      drawDashes(ctx,r.dir,r.pos,r.from,r.to,skips,'rgba(255,255,255,.75)',2.5,20,22,-24);
      drawDashes(ctx,r.dir,r.pos,r.from,r.to,skips,'rgba(255,255,255,.75)',2.5,20,22,24);
    } else if(r.kind==='avenue'){
      drawDashes(ctx,r.dir,r.pos,r.from,r.to,skips,'rgba(255,255,255,.8)',3,22,20,0);
      drawDashes(ctx,r.dir,r.pos,r.from,r.to,skips,'rgba(255,255,255,.35)',2,14,28,-r.w/4);
      drawDashes(ctx,r.dir,r.pos,r.from,r.to,skips,'rgba(255,255,255,.35)',2,14,28,r.w/4);
    } else {
      drawDashes(ctx,r.dir,r.pos,r.from,r.to,skips,r.kind==='country'?'rgba(253,230,138,.75)':'rgba(255,255,255,.7)',2.5,18,22,0);
    }
  }
  // passages piétons
  for(const i of intersections){
    ctx.fillStyle='rgba(255,255,255,.78)';
    for(const side of [-1,1]){
      const bx=i.x+side*(i.w/2+15)-6;
      for(let y=i.y-i.h/2+8;y<i.y+i.h/2-8;y+=13) ctx.fillRect(bx,y,12,7);
      const by=i.y+side*(i.h/2+15)-6;
      for(let x=i.x-i.w/2+8;x<i.x+i.w/2-8;x+=13) ctx.fillRect(x,by,7,12);
    }
  }
  // plaques d'égout
  const rnd=mulberry32(777);
  for(let k=0;k<26;k++){ const r=ROADS[Math.floor(rnd()*ROADS.length)]; const t=r.from+60+rnd()*(r.to-r.from-120); const off=(rnd()-.5)*r.w*.5; const x=r.dir==='h'?t:r.pos+off, y=r.dir==='h'?r.pos+off:t; circle(ctx,x,y,5,'#2b3038','#4b5563',1.5); }
}
function drawStatic(ctx,tx,ty,size){
  // herbe de fond
  ctx.fillStyle='#7fa36b'; ctx.fillRect(tx,ty,size,size);
  const rnd=mulberry32(tx*31+ty*17+9);
  for(let i=0;i<26;i++){ const x=tx+rnd()*size, y=ty+rnd()*size; circle(ctx,x,y,8+rnd()*22,'rgba(255,255,255,.025)'); }
  for(const b of urbanBlocks){ if(rectHit(b.x,b.y,b.w,b.h,tx,ty,size)) drawUrbanBlock(ctx,b); }
  for(const f of fields){ if(rectHit(f.x,f.y,f.w,f.h,tx,ty,size)) drawField(ctx,f); }
  for(const p of parks){ if(rectHit(p.x,p.y,p.w,p.h,tx,ty,size)){ if(p.kind==='park') drawPark(ctx,p); else drawBeach(ctx,p); } }
  // étang de campagne
  for(const q of ponds){ if(q.x===1445){ if(!rectHit(q.x-q.rx,q.y-q.ry,q.rx*2,q.ry*2,tx,ty,size)) continue; ctx.fillStyle='#4aa3c7'; ctx.beginPath(); ctx.ellipse(q.x,q.y,q.rx,q.ry,0,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#d6cfc0'; ctx.lineWidth=5; ctx.stroke(); ctx.fillStyle='rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(q.x-q.rx*.25,q.y-q.ry*.25,q.rx*.4,q.ry*.3,0,0,Math.PI*2); ctx.fill(); } }
  // lots
  for(const b of BUILDINGS){ const pad=24; if(rectHit(b.x-pad,b.y-pad,b.w+pad*2,b.h+pad*2,tx,ty,size)) drawLot(ctx,b); }
  // routes
  for(const r of ROADS){ const h=r.dir==='h'; const x=h?r.from-16:r.pos-r.w/2-16, y=h?r.pos-r.w/2-16:r.from-16, w=h?r.to-r.from+32:r.w+32, hh=h?r.w+32:r.to-r.from+32; if(rectHit(x,y,w,hh,tx,ty,size)) drawRoadBase(ctx,r); }
  // intersections (asphalte propre)
  for(const i of intersections){ if(rectHit(i.x-i.w/2,i.y-i.h/2,i.w,i.h,tx,ty,size)){ ctx.fillStyle='#3b414a'; ctx.fillRect(i.x-i.w/2,i.y-i.h/2,i.w,i.h); } }
  drawRoadMarkings(ctx);
  // arbres & lampadaires
  for(const t of trees){ if(t.x+t.r<tx||t.x-t.r>tx+size||t.y+t.r<ty||t.y-t.r>ty+size) continue; drawTree(ctx,t); }
  for(const l of lights){ if(l.x<tx-10||l.x>tx+size+10||l.y<ty-10||l.y>ty+size+10) continue; ctx.fillStyle='rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(l.x+4,l.y+4,5,3,0,0,Math.PI*2); ctx.fill(); fillRR(ctx,l.x-2,l.y-2,4,4,2,'#334155'); circle(ctx,l.x,l.y,3.5,'#fde68a','#475569',1.5); }
  // bâtiments
  for(const b of BUILDINGS){ if(rectHit(b.x-10,b.y-10,b.w+20,b.h+20,tx,ty,size)) drawBuilding(ctx,b); }
}
function getTile(tx,ty){
  const key=tx+','+ty;
  if(tileCache.has(key)){ const c=tileCache.get(key); tileCache.delete(key); tileCache.set(key,c); return c; }
  const c=document.createElement('canvas'); c.width=Math.ceil(TILE*TS); c.height=Math.ceil(TILE*TS);
  const x=c.getContext('2d'); x.scale(TS,TS); x.beginPath(); x.rect(tx*TILE,ty*TILE,TILE,TILE); x.clip(); x.translate(-tx*TILE,-ty*TILE);
  drawStatic(x,tx*TILE,ty*TILE,TILE);
  tileCache.set(key,c); if(tileCache.size>TILE_CACHE_MAX){ tileCache.delete(tileCache.keys().next().value); }
  return c;
}

/* ================= MÉTÉO / LUMIÈRE ================= */
export function nightFactor(hour){
  if(hour>=7&&hour<18) return 0;
  if(hour>=18&&hour<21){ const t=(hour-18)/3; return t*t*(3-2*t)*0.55; }
  if(hour>=21||hour<5) return 0.55;
  const t=1-(hour-5)/2; return t*t*(3-2*t)*0.55;
}
function duskFactor(hour){
  if(hour>=17.5&&hour<20.5) return Math.sin((hour-17.5)/3*Math.PI);
  if(hour>=5.5&&hour<7.5) return Math.sin((hour-5.5)/2*Math.PI);
  return 0;
}
function drawWeather(ctx,state,view,now){
  const w=state.weather?.type||'soleil';
  if(w==='nuageux'||w==='pluie'||w==='orage'){
    ctx.fillStyle=w==='nuageux'?'rgba(71,85,105,.12)':'rgba(30,41,59,.22)'; ctx.fillRect(0,0,view.w,view.h);
    for(let k=0;k<3;k++){ const cx=((now*0.008*(k+1)+k*view.w*.37)%(view.w+500))-250, cy=view.h*(.18+k*.22); const g=ctx.createRadialGradient(cx,cy,20,cx,cy,260); g.addColorStop(0,'rgba(15,23,42,.13)'); g.addColorStop(1,'rgba(15,23,42,0)'); ctx.fillStyle=g; ctx.beginPath(); ctx.ellipse(cx,cy,280,120,0,0,Math.PI*2); ctx.fill(); }
  }
  if(w==='brouillard'){ const g=ctx.createLinearGradient(0,0,0,view.h); g.addColorStop(0,'rgba(226,232,240,.32)'); g.addColorStop(.5,'rgba(226,232,240,.18)'); g.addColorStop(1,'rgba(226,232,240,.3)'); ctx.fillStyle=g; ctx.fillRect(0,0,view.w,view.h); }
  if(w==='pluie'||w==='orage'){
    ctx.strokeStyle='rgba(191,219,254,.42)'; ctx.lineWidth=1.4; ctx.beginPath();
    const count=view.w<700?70:130;
    for(let i=0;i<count;i++){ const seed=i*97.13; const x=((seed*13.7+now*0.42*(0.7+(i%5)*.08))%(view.w+80))-40; const y=((seed*7.3+now*0.95*(0.8+(i%3)*.1))%(view.h+60))-30; const len=10+(i%4)*4; ctx.moveTo(x,y); ctx.lineTo(x-len*.35,y+len); }
    ctx.stroke();
    if(w==='orage'&&state.flashUntil>now){ ctx.fillStyle=`rgba(255,255,255,${Math.min(.32,(state.flashUntil-now)/220*.32)})`; ctx.fillRect(0,0,view.w,view.h); }
  }
}

/* ================= RENDU DYNAMIQUE ================= */
function drawWindows(ctx,state,night){
  if(night<0.05) return;
  const hour=Math.floor((state.clock/60)%24);
  for(const b of BUILDINGS){
    const arr=windowsMap.get(b.id); if(!arr) continue;
    for(let i=0;i<arr.length;i++){
      const seed=(hashStr(b.id)+i*37)%100;
      if(seed>58) continue;
      const w=arr[i]; ctx.fillStyle=`rgba(255,214,130,${night*(0.55+((seed%5)*0.09))})`; ctx.fillRect(w.x,w.y,w.w,w.h);
    }
  }
}
function drawWorldMarkers(ctx,state,view,now){
  const {camX,camY,zoom,w,h}=view;
  const toS=(x,y)=>({x:(x-camX)*zoom+w/2,y:(y-camY)*zoom+h/2});
  // waypoint
  if(state.waypoint){
    const p=toS(state.waypoint.x,state.waypoint.y); const pulse=1+Math.sin(now/300)*.18;
    ctx.save(); ctx.translate(p.x,p.y); ctx.strokeStyle='rgba(251,113,133,.9)'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(0,0,16*pulse,0,Math.PI*2); ctx.stroke(); ctx.fillStyle='rgba(251,113,133,.22)'; ctx.fill(); ctx.fillStyle='#fb7185'; ctx.beginPath(); ctx.moveTo(0,-28); ctx.quadraticCurveTo(14,-28,14,-14); ctx.quadraticCurveTo(14,-4,0,8); ctx.quadraticCurveTo(-14,-4,-14,-14); ctx.quadraticCurveTo(-14,-28,0,-28); ctx.fill(); circle(ctx,0,-16,4,'#fff'); ctx.restore();
  }
  // cible de mission
  if(state.mission&&state.mission.targets){
    const t=state.mission.targets[state.mission.index];
    if(t){ const p=toS(t.x,t.y); const pulse=1+Math.sin(now/220)*.22; ctx.save(); ctx.translate(p.x,p.y); ctx.strokeStyle='rgba(251,191,36,.95)'; ctx.lineWidth=4; ctx.beginPath(); ctx.arc(0,0,22*pulse,0,Math.PI*2); ctx.stroke(); ctx.strokeStyle='rgba(251,191,36,.45)'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(0,0,34*pulse,0,Math.PI*2); ctx.stroke(); ctx.fillStyle='rgba(251,191,36,.2)'; ctx.fill(); ctx.font='20px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('📍',0,0); ctx.restore(); }
  }
}
function drawLabels(ctx,state,view,now){
  const {camX,camY,zoom,w,h}=view; const player=state.player;
  const toS=(x,y)=>({x:(x-camX)*zoom+w/2,y:(y-camY)*zoom+h/2});
  const homeId=player.homeId;
  const job=player.jobId?JOB_BY_ID[player.jobId]:null;
  const workBuildingId=job?.employer||null;
  const missionTarget=state.mission?.targets?.[state.mission.index];
  const rects=[]; const items=[];
  for(const b of BUILDINGS){
    const sx=(b.x+b.w/2-camX)*zoom+w/2, sy=(b.y-camY)*zoom+h/2;
    if(sx<-200||sx>w+200||sy<-200||sy>h+200) continue;
    const isHouse=paletteFor(b.type,b.id).style==='house';
    const near=Math.hypot(player.x-(b.x+b.w/2),player.y-(b.y+b.h/2))<430;
    const isHome=b.id===homeId, isWork=b.id===workBuildingId;
    const isMission=missionTarget&&Math.hypot(missionTarget.x-b.entrance.x,missionTarget.y-b.entrance.y)<80;
    if(isHouse&&!near&&!isHome&&!isWork&&!isMission) continue;
    let prio=isMission?100:isHome?95:isWork?90:isHouse?10:50;
    if(['mairie','banque','hopital','commissariat','cafe_lumiere','pizzeria_bella','supermarche','garage','gare'].includes(b.id)) prio+=8;
    items.push({b,prio,isHome,isWork,isMission,isHouse});
  }
  items.sort((a,b)=>b.prio-a.prio);
  ctx.textBaseline='middle'; ctx.textAlign='left';
  for(const it of items){
    const b=it.b; const top=toS(b.x+b.w/2,b.y); const bottom=toS(b.x+b.w/2,b.y+b.h);
    const text=b.name; ctx.font='700 11px Inter,Segoe UI,sans-serif'; const tw=ctx.measureText(text).width;
    const lw=tw+30, lh=22; let lx=top.x-lw/2, ly=top.y-lh-8;
    if(ly<6) ly=bottom.y+10;
    const hit=(x,y,ww,hh)=>rects.some(r=>x<r.x+r.w+3&&x+ww>r.x-3&&y<r.y+r.h+3&&y+hh>r.y-3);
    if(hit(lx,ly,lw,lh)){ const ly2=bottom.y+10; if(!hit(lx,ly2,lw,lh)) ly=ly2; else if(it.prio<90) continue; }
    rects.push({x:lx,y:ly,w:lw,h:lh});
    const border=it.isHome?'rgba(52,211,153,.75)':it.isWork?'rgba(251,191,36,.75)':it.isMission?'rgba(251,191,36,.85)':'rgba(255,255,255,.16)';
    fillRR(ctx,lx,ly,lw,lh,9,'rgba(8,15,30,.86)',border,it.isHome||it.isWork||it.isMission?1.8:1);
    ctx.font='13px sans-serif'; ctx.textAlign='center'; ctx.fillStyle='#fff'; ctx.fillText(b.icon,lx+14,ly+lh/2+1);
    ctx.font='700 11px Inter,Segoe UI,sans-serif'; ctx.textAlign='left'; ctx.fillStyle=it.isHome?'#a7f3d0':it.isWork?'#fde68a':'#f1f5f9'; ctx.fillText(text,lx+24,ly+lh/2+1);
    // marqueur d'entrée
    const e=toS(b.entrance.x,b.entrance.y); const pulse=1+Math.sin(now/420+b.x)*.14;
    ctx.save(); ctx.translate(e.x,e.y); ctx.strokeStyle=it.isHome?'rgba(52,211,153,.9)':it.isWork?'rgba(251,191,36,.95)':'rgba(45,212,191,.8)'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(0,0,9*pulse,0,Math.PI*2); ctx.stroke(); ctx.fillStyle=it.isHome?'rgba(52,211,153,.25)':it.isWork?'rgba(251,191,36,.28)':'rgba(45,212,191,.2)'; ctx.fill(); ctx.restore();
  }
  // flèche hors écran vers waypoint / mission
  const target=state.mission?.targets?.[state.mission.index]||state.waypoint;
  if(target){
    const p=toS(target.x,target.y); const margin=54;
    if(p.x<margin||p.x>w-margin||p.y<margin||p.y>h-margin){
      const cx=w/2, cy=h/2, ang=Math.atan2(p.y-cy,p.x-cx); const rx=Math.min(w/2-margin,Math.abs(Math.cos(ang))>0.001?(w/2-margin)/Math.abs(Math.cos(ang)):1e9), ry=Math.min(h/2-margin,Math.abs(Math.sin(ang))>0.001?(h/2-margin)/Math.abs(Math.sin(ang)):1e9); const r=Math.min(rx,ry);
      const ax=cx+Math.cos(ang)*r, ay=cy+Math.sin(ang)*r;
      ctx.save(); ctx.translate(ax,ay); ctx.rotate(ang); ctx.fillStyle=state.mission?'#fbbf24':'#fb7185'; ctx.beginPath(); ctx.moveTo(16,0); ctx.lineTo(-10,-11); ctx.lineTo(-5,0); ctx.lineTo(-10,11); ctx.closePath(); ctx.fill(); ctx.restore();
      const dist=Math.round(Math.hypot(target.x-player.x,target.y-player.y)); ctx.font='800 10px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillStyle='#fff'; ctx.fillText(dist+' m',ax,ay+24);
    }
  }
}

export function renderWorld(ctx,state,view,now){
  if(!ready) initWorld();
  const {w,h,dpr,zoom,camX,camY}=view;
  ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);
  ctx.save(); ctx.translate(w/2,h/2); ctx.scale(zoom,zoom); ctx.translate(-camX,-camY);
  // tuiles visibles
  const left=camX-w/(2*zoom), right=camX+w/(2*zoom), top=camY-h/(2*zoom), bottom=camY+h/(2*zoom);
  const tx0=Math.max(0,Math.floor(left/TILE)), tx1=Math.min(Math.ceil(WORLD.w/TILE)-1,Math.floor(right/TILE));
  const ty0=Math.max(0,Math.floor(top/TILE)), ty1=Math.min(Math.ceil(WORLD.h/TILE)-1,Math.floor(bottom/TILE));
  for(let ty=ty0;ty<=ty1;ty++) for(let tx=tx0;tx<=tx1;tx++){ const tile=getTile(tx,ty); ctx.drawImage(tile,tx*TILE,ty*TILE,TILE,TILE); }
  // entités triées par y
  const ents=[];
  const margin=120;
  const inView=(x,y)=>x>left-margin&&x<right+margin&&y>top-margin&&y<bottom+margin;
  if(state.vehicles){
    for(const v of state.vehicles){
      if(v.ambient&&v.hidden) continue;
      if(!inView(v.x,v.y)) continue;
      const isPlayerCar=state.driving&&v.id===state.driving.vehicleId;
      ents.push({y:v.y,draw:()=>drawCar(ctx,v.x,v.y,v.angle,v.color,{player:isPlayerCar,headlights:isPlayerCar||v.ambient,scale:v.scale||1,brake:v.brake})});
    }
  }
  if(state.npcs){
    for(const n of state.npcs){
      if(n.inside||!inView(n.x,n.y)) continue;
      ents.push({y:n.y,draw:()=>drawCharacter(ctx,n.x,n.y,n.dir,n.appearance,{scale:.92,walking:n.moving,phase:n.phase||0})});
    }
  }
  if(!state.driving&&state.player){
    const p=state.player; ents.push({y:p.y,draw:()=>drawCharacter(ctx,p.x,p.y,p.dir,p.appearance,{isPlayer:true,scale:1.05,walking:p.moving,phase:p.phase||0})});
  }
  ents.sort((a,b)=>a.y-b.y); for(const e of ents) e.draw();
  // fenêtres allumées la nuit
  const hour=(state.clock/60)%24, night=nightFactor(hour), dusk=duskFactor(hour);
  drawWindows(ctx,state,night);
  ctx.restore();
  // teinte jour/nuit
  if(night>0.01){ ctx.fillStyle=`rgba(7,12,38,${night*0.78})`; ctx.fillRect(0,0,w,h); }
  if(dusk>0.01){ ctx.fillStyle=`rgba(255,125,60,${dusk*0.09})`; ctx.fillRect(0,0,w,h); }
  // halos lumineux
  if(night>0.08){
    ctx.save(); ctx.globalCompositeOperation='lighter';
    const toS=(x,y)=>({x:(x-camX)*zoom+w/2,y:(y-camY)*zoom+h/2});
    for(const l of lights){ if(l.x<left-80||l.x>right+80||l.y<top-80||l.y>bottom+80) continue; const p=toS(l.x,l.y); const rad=95*zoom; const g=ctx.createRadialGradient(p.x,p.y,2,p.x,p.y,rad); g.addColorStop(0,`rgba(255,210,130,${.42*night})`); g.addColorStop(1,'rgba(255,210,130,0)'); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(p.x,p.y,rad,0,Math.PI*2); ctx.fill(); }
    for(const b of BUILDINGS){ if(b.x<left-80||b.x>right+80||b.y<top-80||b.y>bottom+80) continue; const p=toS(b.entrance.x,b.entrance.y); const rad=62*zoom; const g=ctx.createRadialGradient(p.x,p.y,2,p.x,p.y,rad); g.addColorStop(0,`rgba(255,225,160,${.34*night})`); g.addColorStop(1,'rgba(255,225,160,0)'); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(p.x,p.y,rad,0,Math.PI*2); ctx.fill(); }
    if(state.driving){ const v=state.vehicles.find(v=>v.id===state.driving.vehicleId); if(v){ const p=toS(v.x+Math.cos(v.angle)*40,v.y+Math.sin(v.angle)*40); const rad=120*zoom; const g=ctx.createRadialGradient(p.x,p.y,4,p.x,p.y,rad); g.addColorStop(0,`rgba(255,245,200,${.4*night})`); g.addColorStop(1,'rgba(255,245,200,0)'); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(p.x,p.y,rad,0,Math.PI*2); ctx.fill(); } }
    ctx.restore();
  }
  // météo
  drawWeather(ctx,state,view,now);
  // marqueurs, étiquettes, PNJ proches
  drawWorldMarkers(ctx,state,view,now);
  if(state.started) drawLabels(ctx,state,view,now);
  // noms des PNJ proches
  if(state.started&&state.npcs){
    const toS=(x,y)=>({x:(x-camX)*zoom+w/2,y:(y-camY)*zoom+h/2});
    for(const n of state.npcs){
      if(n.inside) continue; const d=Math.hypot(n.x-state.player.x,n.y-state.player.y); if(d>230) continue;
      const p=toS(n.x,n.y-34); const rel=state.relationships?.[n.id]; const label=n.firstName+(rel&&rel.romance>=45?' 💕':rel&&rel.friendship>=40?' 🤝':'');
      ctx.font='700 10px Inter,Segoe UI,sans-serif'; const tw=ctx.measureText(label).width+14;
      fillRR(ctx,p.x-tw/2,p.y-9,tw,18,9,'rgba(8,15,30,.82)','rgba(255,255,255,.18)',1);
      ctx.fillStyle='#f1f5f9'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(label,p.x,p.y+1);
    }
  }
}

/* ================= MINIMAP ================= */
export function drawMinimap(canvas,state,view){
  const ctx=canvas.getContext('2d'); const W=canvas.width, H=canvas.height; const sx=W/WORLD.w, sy=H/WORLD.h;
  ctx.clearRect(0,0,W,H); ctx.fillStyle='#17283a'; ctx.fillRect(0,0,W,H);
  for(const f of fields){ ctx.fillStyle=f.type==='lavender'?'#6d5aa8':f.type==='green'?'#4f8a4a':'#a88b3e'; ctx.fillRect(f.x*sx,f.y*sy,f.w*sx,f.h*sy); }
  for(const p of parks){ ctx.fillStyle=p.kind==='beach'?'#d9c184':'#3f7d4d'; ctx.fillRect(p.x*sx,p.y*sy,p.w*sx,p.h*sy); }
  ctx.fillStyle='#2b8fae'; ctx.fillRect(3870*sx,1804*sy,(WORLD.w-3870)*sx,(WORLD.h-1804)*sy);
  for(const r of ROADS){ ctx.strokeStyle='#9aa7b8'; ctx.lineWidth=Math.max(1.4,r.w*sx*.85); ctx.lineCap='butt'; ctx.beginPath(); if(r.dir==='h'){ctx.moveTo(r.from*sx,r.pos*sy);ctx.lineTo(r.to*sx,r.pos*sy);}else{ctx.moveTo(r.pos*sx,r.from*sy);ctx.lineTo(r.pos*sx,r.to*sy);} ctx.stroke(); }
  for(const b of BUILDINGS){ const p=paletteFor(b.type,b.id); ctx.fillStyle=p.roof; ctx.fillRect(b.x*sx,b.y*sy,Math.max(2,b.w*sx),Math.max(2,b.h*sy)); }
  // PNJ
  if(state.npcs){ ctx.fillStyle='#fbbf24'; for(const n of state.npcs){ if(n.inside) continue; ctx.fillRect(n.x*sx-1,n.y*sy-1,2.2,2.2); } }
  // véhicules
  if(state.vehicles){ ctx.fillStyle='#e2e8f0'; for(const v of state.vehicles){ if(v.ambient&&v.hidden) continue; ctx.fillRect(v.x*sx-1.2,v.y*sy-1.2,2.6,2.6); } }
  // waypoint / mission
  if(state.waypoint){ ctx.strokeStyle='#fb7185'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(state.waypoint.x*sx,state.waypoint.y*sy,4,0,Math.PI*2); ctx.stroke(); }
  if(state.mission?.targets){ const t=state.mission.targets[state.mission.index]; if(t){ ctx.fillStyle='#fbbf24'; ctx.beginPath(); ctx.arc(t.x*sx,t.y*sy,4,0,Math.PI*2); ctx.fill(); } }
  // joueur
  if(state.player){ const px=state.player.x*sx, py=state.player.y*sy; ctx.fillStyle='rgba(45,212,191,.25)'; ctx.beginPath(); ctx.arc(px,py,9,0,Math.PI*2); ctx.fill(); ctx.fillStyle='#2dd4bf'; ctx.beginPath(); ctx.arc(px,py,4,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#fff'; ctx.lineWidth=1.5; ctx.stroke(); }
  // cadre de vue
  if(view){ const vw=view.w/view.zoom*sx, vh=view.h/view.zoom*sy; ctx.strokeStyle='rgba(255,255,255,.35)'; ctx.lineWidth=1; ctx.strokeRect(view.camX*sx-vw/2,view.camY*sy-vh/2,vw,vh); }
}
