// REAL LIFE RP — rendu procédural (bâtiments, personnages, véhicules, intérieurs, avatars)
export function rr(ctx,x,y,w,h,r){
  r = Math.min(r, Math.abs(w)/2, Math.abs(h)/2);
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y); ctx.closePath();
}
export function fillRR(ctx,x,y,w,h,r,fill,stroke,lw=1){
  rr(ctx,x,y,w,h,r); if(fill){ctx.fillStyle=fill;ctx.fill();} if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke();}
}
export function circle(ctx,x,y,r,fill,stroke,lw=1){
  ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); if(fill){ctx.fillStyle=fill;ctx.fill();} if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke();}
}
function hash(str){ let h=2166136261; for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);} return Math.abs(h); }
function shade(hex,amt){
  const n=parseInt(hex.slice(1),16); let r=(n>>16)+amt,g=((n>>8)&255)+amt,b=(n&255)+amt;
  r=Math.max(0,Math.min(255,r));g=Math.max(0,Math.min(255,g));b=Math.max(0,Math.min(255,b));
  return '#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);
}

export const PALETTES = {
  mairie:{roof:'#3f6f8f',roof2:'#2c536e',wall:'#e9e2d0',accent:'#e6c36a',style:'classic'},
  bank:{roof:'#2f5d62',roof2:'#23474b',wall:'#e8e2d4',accent:'#e6c36a',style:'classic'},
  hospital:{roof:'#e8eef2',roof2:'#cfd9e2',wall:'#f4f7f9',accent:'#d64545',style:'modern'},
  clinic:{roof:'#dcece8',roof2:'#b9d8d1',wall:'#f2f8f6',accent:'#2a9d8f',style:'modern'},
  police:{roof:'#2e4057',roof2:'#1f2d40',wall:'#d9dee6',accent:'#4f83cc',style:'modern'},
  restaurant:{roof:'#b5523b',roof2:'#8f3d2c',wall:'#f1e3cf',accent:'#f2c14e',style:'shop'},
  cafe:{roof:'#8a5a44',roof2:'#6a4231',wall:'#f3e6d3',accent:'#f4d35e',style:'shop'},
  bakery:{roof:'#c98474',roof2:'#a36254',wall:'#f7e8dc',accent:'#ffe8d6',style:'shop'},
  shop:{roof:'#c47a4a',roof2:'#9c5a32',wall:'#f2e4d0',accent:'#f7e1b5',style:'shop'},
  supermarket:{roof:'#d9d2c4',roof2:'#bdb5a5',wall:'#ece7dc',accent:'#e05a47',style:'modern'},
  gym:{roof:'#3d5a80',roof2:'#2b4260',wall:'#dfe6ee',accent:'#ee6c4d',style:'modern'},
  school:{roof:'#b5654a',roof2:'#8e4a35',wall:'#f0e2d0',accent:'#f2c14e',style:'classic'},
  university:{roof:'#7a5c8e',roof2:'#5c426e',wall:'#ece2f0',accent:'#e9c46a',style:'classic'},
  garage:{roof:'#5b6770',roof2:'#434d55',wall:'#d8dde0',accent:'#f4a261',style:'industrial'},
  factory:{roof:'#6c757d',roof2:'#4f585f',wall:'#d5d8da',accent:'#e76f51',style:'industrial'},
  warehouse:{roof:'#7f8c8d',roof2:'#5f6b6c',wall:'#dfe3e3',accent:'#f2cc8f',style:'industrial'},
  office:{roof:'#3a506b',roof2:'#263850',wall:'#dbe4ee',accent:'#5bc0be',style:'glass'},
  hotel:{roof:'#8d6e63',roof2:'#6b5047',wall:'#f1e6dc',accent:'#ffd166',style:'classic'},
  cinema:{roof:'#4a4e69',roof2:'#33364d',wall:'#e1e2ec',accent:'#f72585',style:'modern'},
  leisure:{roof:'#3f3d56',roof2:'#2b2a3d',wall:'#e3e1ee',accent:'#7c3aed',style:'modern'},
  agency:{roof:'#6d597a',roof2:'#51405c',wall:'#ece4ef',accent:'#e9c46a',style:'shop'},
  pharmacy:{roof:'#e8f1f2',roof2:'#c8dde0',wall:'#f4f9f9',accent:'#2a9d8f',style:'shop'},
  station:{roof:'#457b9d',roof2:'#2f5c78',wall:'#e2ebf0',accent:'#f1faee',style:'modern'},
  house:{roof:'#b5523b',roof2:'#8c3b2a',wall:'#f0e2cf',accent:'#f2e8cf',style:'house'},
  apartment:{roof:'#8d99ae',roof2:'#6b778c',wall:'#e6e9ef',accent:'#edf2f4',style:'apartment'},
  farm:{roof:'#a44a3f',roof2:'#7c342c',wall:'#f1e3cf',accent:'#f6bd60',style:'house'},
  church:{roof:'#7f5539',roof2:'#5e3d28',wall:'#e9dccb',accent:'#e6ccb2',style:'church'},
};
const HOUSE_ROOFS = ['#b5523b','#a44a3f','#c26a4a','#8f5b4a','#b06a52','#9c4f3d'];
export function paletteFor(type,id=''){
  const base = PALETTES[type] || PALETTES.shop;
  if(type==='house' && id){ const h=hash(id); return {...base, roof:HOUSE_ROOFS[h%HOUSE_ROOFS.length], roof2:shade(HOUSE_ROOFS[h%HOUSE_ROOFS.length],-28)}; }
  return base;
}

/* ================= BÂTIMENTS ================= */
export function drawBuilding(ctx,b){
  const p = paletteFor(b.type,b.id), {x,y,w,h} = b, r = Math.min(12,w/8);
  // ombre
  fillRR(ctx,x+9,y+11,w,h,r,'rgba(8,15,28,.24)');
  // mur / terrasse
  fillRR(ctx,x,y,w,h,r,p.wall,'rgba(20,25,35,.35)',2);
  const g = ctx.createLinearGradient(x,y,x+w,y+h); g.addColorStop(0,shade(p.roof,18)); g.addColorStop(1,p.roof2);
  fillRR(ctx,x+5,y+5,w-10,h-10,Math.max(5,r-3),g,'rgba(0,0,0,.22)',1.5);
  const ix=x+5, iy=y+5, iw=w-10, ih=h-10;
  ctx.save(); rr(ctx,ix,iy,iw,ih,Math.max(5,r-3)); ctx.clip();
  const style=p.style;
  if(style==='house'){
    // toit à deux pans
    ctx.fillStyle=shade(p.roof,22); ctx.fillRect(ix,iy,iw,ih/2);
    ctx.fillStyle=shade(p.roof2,-6); ctx.fillRect(ix,iy+ih/2,iw,ih/2);
    ctx.strokeStyle='rgba(0,0,0,.22)'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(ix,iy+ih/2); ctx.lineTo(ix+iw,iy+ih/2); ctx.stroke();
    for(let k=1;k<5;k++){ ctx.strokeStyle='rgba(255,255,255,.07)'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(ix+iw*k/5,iy); ctx.lineTo(ix+iw*k/5,iy+ih); ctx.stroke(); }
    // cheminée
    fillRR(ctx,ix+iw*.72,iy+ih*.18,14,12,3,'#8d99ae','rgba(0,0,0,.3)',1);
    fillRR(ctx,ix+iw*.72+3,iy+ih*.18+3,8,6,2,'#4b5563');
    // lucarne
    fillRR(ctx,ix+iw*.22,iy+ih*.28,22,16,4,'rgba(180,220,240,.75)','rgba(255,255,255,.5)',1.5);
    ctx.strokeStyle='rgba(255,255,255,.55)'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(ix+iw*.22+11,iy+ih*.28); ctx.lineTo(ix+iw*.22+11,iy+ih*.28+16); ctx.stroke();
  } else if(style==='classic'){
    ctx.strokeStyle='rgba(255,255,255,.16)'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(ix,iy); ctx.lineTo(ix+iw*.22,iy+ih*.22); ctx.lineTo(ix+iw*.78,iy+ih*.22); ctx.lineTo(ix+iw,iy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ix,iy+ih); ctx.lineTo(ix+iw*.22,iy+ih*.78); ctx.lineTo(ix+iw*.78,iy+ih*.78); ctx.lineTo(ix+iw,iy+ih); ctx.stroke();
    fillRR(ctx,ix+iw*.22,iy+ih*.22,iw*.56,ih*.56,6,shade(p.roof,12),'rgba(255,255,255,.16)',1.5);
    // dôme / horloge
    circle(ctx,ix+iw/2,iy+ih/2,Math.min(iw,ih)*.16,p.accent,'rgba(0,0,0,.25)',2);
    circle(ctx,ix+iw/2,iy+ih/2,Math.min(iw,ih)*.1,shade(p.accent,-25));
    ctx.strokeStyle='#fff'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(ix+iw/2,iy+ih/2); ctx.lineTo(ix+iw/2,iy+ih/2-Math.min(iw,ih)*.06); ctx.moveTo(ix+iw/2,iy+ih/2); ctx.lineTo(ix+iw/2+Math.min(iw,ih)*.045,iy+ih/2+2); ctx.stroke();
    // colonnade
    for(let k=0;k<5;k++){ fillRR(ctx,ix+iw*.24+k*iw*.13,iy+ih*.8,8,ih*.12,2,'rgba(255,255,255,.35)'); }
  } else if(style==='glass'){
    for(let gy=0;gy<4;gy++) for(let gx=0;gx<6;gx++){
      const c = (gx+gy)%3===0 ? 'rgba(125,211,252,.55)' : (gx+gy)%3===1 ? 'rgba(56,189,248,.35)' : 'rgba(14,116,144,.45)';
      fillRR(ctx,ix+6+gx*(iw-12)/6,iy+6+gy*(ih-12)/4,(iw-12)/6-3,(ih-12)/4-3,2,c);
    }
    circle(ctx,ix+iw*.82,iy+ih*.22,Math.min(iw,ih)*.1,'rgba(255,255,255,.18)','rgba(255,255,255,.4)',2);
    ctx.fillStyle='rgba(255,255,255,.7)'; ctx.font='700 11px Inter,sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('NOVA',ix+iw*.82,iy+ih*.22);
  } else if(style==='industrial'){
    // toiture en dents de scie
    const n=Math.max(3,Math.round(iw/46));
    for(let k=0;k<n;k++){
      ctx.fillStyle = k%2 ? shade(p.roof,16) : shade(p.roof2,-4);
      ctx.beginPath(); ctx.moveTo(ix+k*iw/n,iy+ih); ctx.lineTo(ix+k*iw/n,iy+ih*.28); ctx.lineTo(ix+(k+1)*iw/n,iy+ih*.5); ctx.lineTo(ix+(k+1)*iw/n,iy+ih); ctx.closePath(); ctx.fill();
      ctx.strokeStyle='rgba(0,0,0,.16)'; ctx.lineWidth=1; ctx.stroke();
    }
    fillRR(ctx,ix+iw*.08,iy+ih*.08,iw*.22,ih*.16,3,'rgba(180,220,240,.6)','rgba(255,255,255,.3)',1);
    fillRR(ctx,ix+iw*.72,iy+ih*.08,iw*.2,ih*.16,3,'rgba(180,220,240,.6)','rgba(255,255,255,.3)',1);
    circle(ctx,ix+iw*.9,iy+ih*.85,Math.min(iw,ih)*.09,shade(p.accent,-10),'rgba(0,0,0,.25)',1.5);
    circle(ctx,ix+iw*.9,iy+ih*.85,Math.min(iw,ih)*.05,'rgba(0,0,0,.35)');
  } else if(style==='apartment'){
    ctx.strokeStyle='rgba(255,255,255,.18)'; ctx.lineWidth=2; ctx.strokeRect(ix+8,iy+8,iw-16,ih-16);
    // terrasse végétalisée
    fillRR(ctx,ix+iw*.12,iy+ih*.16,iw*.3,ih*.28,5,'rgba(74,222,128,.45)','rgba(255,255,255,.15)',1);
    for(let k=0;k<4;k++) circle(ctx,ix+iw*.17+k*iw*.06,iy+ih*.28,4,'#22c55e');
    // panneaux solaires
    for(let k=0;k<3;k++) fillRR(ctx,ix+iw*.55+k*iw*.12,iy+ih*.18,iw*.09,ih*.22,2,'rgba(30,64,175,.75)','rgba(255,255,255,.3)',1);
    // réservoir d'eau
    circle(ctx,ix+iw*.82,iy+ih*.72,Math.min(iw,ih)*.1,shade(p.roof,25),'rgba(0,0,0,.25)',2);
    circle(ctx,ix+iw*.82,iy+ih*.72,Math.min(iw,ih)*.055,shade(p.roof,40));
  } else if(style==='church'){
    ctx.strokeStyle='rgba(255,255,255,.18)'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(ix,iy+ih/2); ctx.lineTo(ix+iw,iy+ih/2); ctx.stroke();
    fillRR(ctx,ix+iw*.38,iy+ih*.08,iw*.24,ih*.84,4,shade(p.roof,12),'rgba(255,255,255,.18)',1.5);
    ctx.strokeStyle=p.accent; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(ix+iw*.5,iy+ih*.2); ctx.lineTo(ix+iw*.5,iy+ih*.48); ctx.moveTo(ix+iw*.5-10,iy+ih*.3); ctx.lineTo(ix+iw*.5+10,iy+ih*.3); ctx.stroke();
    for(let k=0;k<3;k++) fillRR(ctx,ix+iw*.1+k*iw*.1,iy+ih*.2,iw*.06,ih*.2,3,'rgba(253,224,71,.55)','rgba(255,255,255,.3)',1);
  } else {
    // modern / shop : toit-terrasse détaillé
    ctx.strokeStyle='rgba(255,255,255,.14)'; ctx.lineWidth=2; ctx.strokeRect(ix+7,iy+7,iw-14,ih-14);
    // unités de climatisation
    const acN = Math.max(2,Math.floor(iw/110));
    for(let k=0;k<acN;k++){
      const ax=ix+iw*.12+k*iw*.2, ay=iy+ih*.16;
      fillRR(ctx,ax,ay,26,18,4,'rgba(226,232,240,.78)','rgba(0,0,0,.2)',1);
      circle(ctx,ax+13,ay+9,5,'rgba(100,116,139,.7)');
    }
    // verrières
    fillRR(ctx,ix+iw*.14,iy+ih*.52,iw*.34,ih*.24,4,'rgba(125,211,252,.55)','rgba(255,255,255,.35)',1.5);
    ctx.strokeStyle='rgba(255,255,255,.4)'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(ix+iw*.31,iy+ih*.52); ctx.lineTo(ix+iw*.31,iy+ih*.76); ctx.stroke();
    // bande accent
    fillRR(ctx,ix+iw*.56,iy+ih*.56,iw*.28,ih*.14,4,p.accent,'rgba(0,0,0,.15)',1);
    if(b.type==='hospital'||b.type==='clinic'){
      ctx.fillStyle=b.type==='hospital'?'#dc2626':'#0d9488'; ctx.fillRect(ix+iw*.68,iy+ih*.25,10,30); ctx.fillRect(ix+iw*.68-10,iy+ih*.25+10,30,10);
    }
    if(b.type==='police'){
      ctx.fillStyle='rgba(255,255,255,.75)'; ctx.font='700 12px Inter,sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('★ POLICE',ix+iw*.7,iy+ih*.72);
    }
    if(b.type==='hotel' && b.id==='hotel_nova'){
      fillRR(ctx,ix+iw*.56,iy+ih*.18,iw*.3,ih*.26,8,'rgba(56,189,248,.65)','rgba(255,255,255,.45)',2);
      ctx.strokeStyle='rgba(255,255,255,.35)'; ctx.lineWidth=1; for(let k=1;k<4;k++){ctx.beginPath();ctx.moveTo(ix+iw*.56+k*iw*.075,iy+ih*.18);ctx.lineTo(ix+iw*.56+k*iw*.075,iy+ih*.44);ctx.stroke();}
    }
    if(b.type==='cinema'){
      for(let k=0;k<6;k++) fillRR(ctx,ix+iw*.1+k*iw*.13,iy+ih*.2,iw*.07,ih*.16,2,'rgba(255,255,255,.25)');
      ctx.fillStyle=p.accent; ctx.font='800 13px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('CINÉMA',ix+iw*.5,iy+ih*.72);
    }
    if(b.type==='gym'){
      ctx.fillStyle=p.accent; ctx.font='800 13px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('FITZONE',ix+iw*.5,iy+ih*.72);
    }
    if(b.type==='supermarket'){
      ctx.fillStyle=p.accent; ctx.fillRect(ix+iw*.1,iy+ih*.82,iw*.8,7);
    }
  }
  ctx.restore();
  // bordure de toit
  rr(ctx,ix,iy,iw,ih,Math.max(5,r-3)); ctx.strokeStyle='rgba(255,255,255,.18)'; ctx.lineWidth=1.5; ctx.stroke();
  // entrée / auvent
  const e=b.entrance, side=e.side;
  if(side==='bottom'){
    fillRR(ctx,e.x-30,e.y-22,60,13,4,p.accent,'rgba(0,0,0,.25)',1.5);
    for(let k=0;k<6;k++){ if(k%2===0){ ctx.fillStyle='rgba(255,255,255,.35)'; ctx.fillRect(e.x-28+k*9.5,e.y-21,9.5,11); } }
    fillRR(ctx,e.x-11,e.y-15,22,17,3,'#1f2937','rgba(255,255,255,.25)',1.5);
    fillRR(ctx,e.x-3,e.y-9,6,10,2,'rgba(253,224,71,.7)');
    fillRR(ctx,e.x-18,e.y+2,36,5,2,'rgba(255,255,255,.35)');
  } else if(side==='right'){
    fillRR(ctx,e.x-22,e.y-30,13,60,4,p.accent,'rgba(0,0,0,.25)',1.5);
    for(let k=0;k<6;k++){ if(k%2===0){ ctx.fillStyle='rgba(255,255,255,.35)'; ctx.fillRect(e.x-21,e.y-28+k*9.5,11,9.5); } }
    fillRR(ctx,e.x-15,e.y-11,17,22,3,'#1f2937','rgba(255,255,255,.25)',1.5);
    fillRR(ctx,e.x-9,e.y-3,10,6,2,'rgba(253,224,71,.7)');
    fillRR(ctx,e.x+2,e.y-18,5,36,2,'rgba(255,255,255,.35)');
  } else if(side==='left'){
    fillRR(ctx,e.x+9,e.y-30,13,60,4,p.accent,'rgba(0,0,0,.25)',1.5);
    fillRR(ctx,e.x-2,e.y-11,17,22,3,'#1f2937','rgba(255,255,255,.25)',1.5);
  } else {
    fillRR(ctx,e.x-30,e.y+9,60,13,4,p.accent,'rgba(0,0,0,.25)',1.5);
    fillRR(ctx,e.x-11,e.y-2,22,17,3,'#1f2937','rgba(255,255,255,.25)',1.5);
  }
  // déco spécifique
  if(b.type==='farm'){
    circle(ctx,x+w-24,y+24,16,'#cbd5e1','rgba(0,0,0,.25)',2); circle(ctx,x+w-24,y+24,9,'#94a3b8');
    ctx.strokeStyle='#64748b'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(x+w-24,y+24); ctx.lineTo(x+w-16,y+16); ctx.stroke();
  }
  if(b.type==='garage'){
    fillRR(ctx,x+w*.18,y+h-22,x+w*.28,16,3,'#334155','rgba(255,255,255,.2)',1);
    for(let k=0;k<4;k++){ctx.strokeStyle='rgba(255,255,255,.15)';ctx.beginPath();ctx.moveTo(x+w*.18,y+h-18+k*3);ctx.lineTo(x+w*.46,y+h-18+k*3);ctx.stroke();}
  }
}

/* ================= ARBRES ================= */
export function drawTree(ctx,t){
  const {x,y,r=16,kind='round',color='#3f8f4f'} = t;
  ctx.fillStyle='rgba(8,15,28,.2)'; ctx.beginPath(); ctx.ellipse(x+5,y+7,r*1.05,r*.72,0,0,Math.PI*2); ctx.fill();
  if(kind==='palm'){
    ctx.strokeStyle='#8b5e3c'; ctx.lineWidth=4; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(x,y+4); ctx.quadraticCurveTo(x+4,y-8,x+2,y-18); ctx.stroke();
    for(let k=0;k<6;k++){ const a=k*Math.PI/3+0.3; ctx.strokeStyle=k%2?'#2f9e44':'#40c057'; ctx.lineWidth=5; ctx.beginPath(); ctx.moveTo(x+2,y-18); ctx.quadraticCurveTo(x+2+Math.cos(a)*r*.8,y-18+Math.sin(a)*r*.5-4,x+2+Math.cos(a)*r*1.25,y-18+Math.sin(a)*r*.8+3); ctx.stroke(); }
    ctx.lineCap='butt'; return;
  }
  if(kind==='pine'){
    ctx.fillStyle='#6b4f3a'; ctx.fillRect(x-2.5,y-2,5,12);
    for(let k=0;k<3;k++){ const rr2=r*(1-k*.22); ctx.fillStyle=k%2?shade(color,10):color; ctx.beginPath(); ctx.moveTo(x,y-r*1.35+k*r*.45); ctx.lineTo(x-rr2,y+k*r*.45); ctx.lineTo(x+rr2,y+k*r*.45); ctx.closePath(); ctx.fill(); }
    return;
  }
  ctx.fillStyle='#6b4f3a'; ctx.fillRect(x-2.5,y-2,5,12);
  circle(ctx,x-r*.38,y-r*.1,r*.72,shade(color,-12));
  circle(ctx,x+r*.4,y-r*.05,r*.68,shade(color,-6));
  circle(ctx,x,y-r*.42,r*.78,color);
  circle(ctx,x-r*.18,y-r*.55,r*.42,shade(color,22));
  circle(ctx,x+r*.25,y-r*.3,r*.3,shade(color,14));
}

/* ================= PERSONNAGES ================= */
export function drawCharacter(ctx,x,y,dir,app,opts={}){
  const {scale=1,walking=false,phase=0,isPlayer=false,opacity=1} = opts;
  const skin=app.skin||'#e8b48c', hair=app.hair||'#3b2a20', shirt=app.shirt||'#2a9d8f', pants=app.pants||'#264653';
  ctx.save(); ctx.globalAlpha=opacity;
  // ombre + anneau joueur
  ctx.fillStyle='rgba(5,10,20,.28)'; ctx.beginPath(); ctx.ellipse(x,y+8*scale,14*scale,7*scale,0,0,Math.PI*2); ctx.fill();
  if(isPlayer){
    ctx.strokeStyle='rgba(45,212,191,.85)'; ctx.lineWidth=2.5; ctx.beginPath(); ctx.ellipse(x,y+8*scale,17*scale,9*scale,0,0,Math.PI*2); ctx.stroke();
    ctx.fillStyle='rgba(45,212,191,.14)'; ctx.fill();
  }
  ctx.translate(x,y); ctx.rotate(dir+Math.PI/2); ctx.scale(scale,scale);
  const swing = walking ? Math.sin(phase)*3.2 : 0;
  // jambes
  fillRR(ctx,-7,3+swing,6,13,3,pants,'rgba(0,0,0,.25)',1);
  fillRR(ctx,1,3-swing,6,13,3,pants,'rgba(0,0,0,.25)',1);
  // chaussures
  fillRR(ctx,-7.5,13+swing,7,4,2,'#1f2937'); fillRR(ctx,0.5,13-swing,7,4,2,'#1f2937');
  // bras
  fillRR(ctx,-13,-5-swing,5,13,2.5,shade(shirt,-12),'rgba(0,0,0,.2)',1);
  fillRR(ctx,8,-5+swing,5,13,2.5,shade(shirt,-12),'rgba(0,0,0,.2)',1);
  // torse
  fillRR(ctx,-9,-6,18,15,6,shirt,'rgba(0,0,0,.28)',1.2);
  fillRR(ctx,-4,-5,8,9,3,'rgba(255,255,255,.18)');
  // tête
  if(app.hairStyle==='long'){ fillRR(ctx,-9,-17,18,15,7,hair); }
  circle(ctx,0,-10,8,skin,'rgba(0,0,0,.28)',1.2);
  // cheveux
  ctx.fillStyle=hair; ctx.beginPath(); ctx.arc(0,-11,8.2,Math.PI*1.02,Math.PI*1.98); ctx.quadraticCurveTo(4,-9,0,-10); ctx.quadraticCurveTo(-4,-9,-8.2,-11); ctx.fill();
  if(app.hairStyle==='bun') circle(ctx,0,-18,3.6,hair);
  if(app.hairStyle==='cap'){ fillRR(ctx,-8,-17,16,6,3,shade(shirt,25)); fillRR(ctx,-7,-12,14,3,1.5,shade(shirt,10)); }
  // petit reflet
  ctx.fillStyle='rgba(255,255,255,.16)'; ctx.beginPath(); ctx.ellipse(-2.5,-13,3,2,0,0,Math.PI*2); ctx.fill();
  ctx.restore();
}

/* ================= VÉHICULES ================= */
export function drawCar(ctx,x,y,angle,color,opts={}){
  const {player=false, headlights=false, scale=1, brake=false} = opts;
  ctx.save(); ctx.translate(x,y);
  // ombre
  ctx.save(); ctx.rotate(angle); ctx.fillStyle='rgba(5,10,20,.3)'; rr(ctx,-25*scale,-11*scale+4,50*scale,24*scale,10*scale); ctx.fill(); ctx.restore();
  ctx.rotate(angle); ctx.scale(scale,scale);
  if(player){ ctx.shadowColor='rgba(45,212,191,.75)'; ctx.shadowBlur=16; }
  // roues
  ctx.fillStyle='#111827';
  fillRR(ctx,-17,-15,10,5,2,'#111827'); fillRR(ctx,8,-15,10,5,2,'#111827'); fillRR(ctx,-17,10,10,5,2,'#111827'); fillRR(ctx,8,10,10,5,2,'#111827');
  // carrosserie
  const g=ctx.createLinearGradient(0,-13,0,13); g.addColorStop(0,shade(color,35)); g.addColorStop(.45,color); g.addColorStop(1,shade(color,-28));
  fillRR(ctx,-25,-12,50,24,9,g,'rgba(0,0,0,.45)',1.5);
  ctx.shadowBlur=0;
  // capot / toit
  fillRR(ctx,-9,-9.5,22,19,6,'rgba(15,23,42,.9)','rgba(255,255,255,.18)',1);
  fillRR(ctx,-5,-7.5,13,15,4,shade(color,12));
  // pare-brise
  ctx.fillStyle='rgba(125,211,252,.55)'; ctx.beginPath(); ctx.moveTo(11,-8); ctx.lineTo(16,-6); ctx.lineTo(16,6); ctx.lineTo(11,8); ctx.closePath(); ctx.fill();
  ctx.fillStyle='rgba(125,211,252,.35)'; ctx.beginPath(); ctx.moveTo(-10,-8); ctx.lineTo(-14,-6); ctx.lineTo(-14,6); ctx.lineTo(-10,8); ctx.closePath(); ctx.fill();
  // phares
  fillRR(ctx,22,-9,4,5,2,headlights?'#fff7cc':'#fde68a'); fillRR(ctx,22,4,4,5,2,headlights?'#fff7cc':'#fde68a');
  fillRR(ctx,-26,-9,3,5,1.5,brake?'#ff2d2d':'#b91c1c'); fillRR(ctx,-26,4,3,5,1.5,brake?'#ff2d2d':'#b91c1c');
  // reflet
  fillRR(ctx,-20,-10,30,3,1.5,'rgba(255,255,255,.18)');
  ctx.restore();
}

/* ================= AVATARS ================= */
export function drawAvatar(ctx,app,size=96){
  const s=size/100; ctx.save(); ctx.clearRect(0,0,size,size); ctx.scale(s,s);
  const g=ctx.createLinearGradient(0,0,100,100); g.addColorStop(0,'#12304f'); g.addColorStop(1,'#0f766e');
  fillRR(ctx,0,0,100,100,0,g);
  circle(ctx,78,20,26,'rgba(255,255,255,.08)'); circle(ctx,16,84,30,'rgba(255,255,255,.05)');
  const skin=app.skin||'#e8b48c', hair=app.hair||'#3b2a20', shirt=app.shirt||'#2a9d8f';
  // épaules
  fillRR(ctx,16,78,68,34,20,shirt,'rgba(0,0,0,.25)',1.5);
  fillRR(ctx,42,74,16,14,6,shade(skin,-18));
  // tête
  if(app.hairStyle==='long'){ fillRR(ctx,26,24,48,48,22,hair); }
  circle(ctx,50,47,22,skin,'rgba(0,0,0,.25)',1.5);
  // oreilles
  circle(ctx,28,50,4,shade(skin,-8)); circle(ctx,72,50,4,shade(skin,-8));
  // cheveux
  ctx.fillStyle=hair; ctx.beginPath(); ctx.arc(50,45,23,Math.PI*1.02,Math.PI*1.98); ctx.quadraticCurveTo(62,36,50,39); ctx.quadraticCurveTo(38,36,27,45); ctx.fill();
  if(app.hairStyle==='bun') circle(ctx,50,22,9,hair);
  if(app.hairStyle==='cap'){ fillRR(ctx,27,24,46,15,8,shade(shirt,25)); fillRR(ctx,24,36,52,6,3,shade(shirt,8)); }
  // visage
  ctx.fillStyle='#1f2937'; ctx.beginPath(); ctx.ellipse(41,49,2.6,3.2,0,0,Math.PI*2); ctx.ellipse(59,49,2.6,3.2,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.85)'; circle(ctx,41.8,48,1,'#fff'); circle(ctx,59.8,48,1,'#fff');
  ctx.strokeStyle=shade(hair,-10); ctx.lineWidth=2; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(36,43); ctx.quadraticCurveTo(41,41,45,43); ctx.moveTo(55,43); ctx.quadraticCurveTo(59,41,64,43); ctx.stroke();
  ctx.strokeStyle=shade(skin,-35); ctx.lineWidth=1.6; ctx.beginPath(); ctx.moveTo(50,51); ctx.quadraticCurveTo(48,56,51,57); ctx.stroke();
  ctx.strokeStyle='#9f4a4a'; ctx.lineWidth=2.2; ctx.beginPath(); ctx.arc(50,59,7,0.15*Math.PI,0.85*Math.PI); ctx.stroke();
  ctx.fillStyle='rgba(251,113,133,.22)'; circle(ctx,36,57,5,'rgba(251,113,133,.22)'); circle(ctx,64,57,5,'rgba(251,113,133,.22)');
  ctx.restore();
}

/* ================= INTÉRIEURS ================= */
function plant(ctx,x,y,s=1){
  circle(ctx,x,y+8*s,11*s,'rgba(0,0,0,.18)');
  fillRR(ctx,x-8*s,y+2*s,16*s,13*s,4*s,'#b45309','rgba(0,0,0,.25)',1);
  for(let k=0;k<5;k++){ const a=-Math.PI/2+(k-2)*.5; ctx.fillStyle=k%2?'#22c55e':'#16a34a'; ctx.beginPath(); ctx.ellipse(x+Math.cos(a)*11*s,y+Math.sin(a)*13*s,6*s,13*s,a+Math.PI/2,0,Math.PI*2); ctx.fill(); }
}
function chair(ctx,x,y,c='#475569',s=1){ fillRR(ctx,x-9*s,y-9*s,18*s,18*s,5*s,c,'rgba(0,0,0,.25)',1); fillRR(ctx,x-7*s,y-11*s,14*s,5*s,2*s,shade(c,25)); }
function table(ctx,x,y,w,h,c='#8b5e3c'){ fillRR(ctx,x+3,y+4,w,h,8,'rgba(0,0,0,.2)'); fillRR(ctx,x,y,w,h,8,c,'rgba(0,0,0,.3)',1.5); fillRR(ctx,x+4,y+4,w-8,h-8,5,shade(c,18)); }
function desk(ctx,x,y,w,h,c='#64748b'){ fillRR(ctx,x+3,y+4,w,h,6,'rgba(0,0,0,.2)'); fillRR(ctx,x,y,w,h,6,c,'rgba(0,0,0,.3)',1.5); fillRR(ctx,x+4,y+4,w-8,h-8,4,shade(c,16)); }
function monitor(ctx,x,y,w=26,h=18){ fillRR(ctx,x,y,w,h,3,'#0f172a','rgba(255,255,255,.25)',1); fillRR(ctx,x+3,y+3,w-6,h-6,2,'#38bdf8'); fillRR(ctx,x+w/2-4,y+h,8,5,1,'#334155'); }
function shelf(ctx,x,y,w,h,cols=['#f87171','#fbbf24','#34d399','#60a5fa','#c084fc']){
  fillRR(ctx,x+3,y+4,w,h,4,'rgba(0,0,0,.2)'); fillRR(ctx,x,y,w,h,4,'#cbd5e1','rgba(0,0,0,.3)',1.5);
  const rows=Math.max(2,Math.round(h/34)), colsN=Math.max(2,Math.round(w/26));
  for(let r=0;r<rows;r++) for(let c=0;c<colsN;c++){ ctx.fillStyle=cols[(r*3+c)%cols.length]; fillRR(ctx,x+5+c*(w-10)/colsN,y+5+r*(h-10)/rows,(w-10)/colsN-4,(h-10)/rows-5,2,cols[(r*3+c)%cols.length]); }
}
function bed(ctx,x,y,w=110,h=64){
  fillRR(ctx,x+3,y+4,w,h,8,'rgba(0,0,0,.2)'); fillRR(ctx,x,y,w,h,8,'#e2e8f0','rgba(0,0,0,.3)',1.5);
  fillRR(ctx,x+5,y+5,w-10,h*.32,5,'#f8fafc'); fillRR(ctx,x+8,y+8,w*.3,h*.22,4,'#fff'); fillRR(ctx,x+w*.62,y+8,w*.3,h*.22,4,'#fff');
  fillRR(ctx,x+5,y+h*.42,w-10,h*.52,5,'#3b82f6'); fillRR(ctx,x+5,y+h*.42,w-10,8,3,'#60a5fa');
}
function counter(ctx,x,y,w,h,c='#475569'){ fillRR(ctx,x+3,y+4,w,h,6,'rgba(0,0,0,.2)'); fillRR(ctx,x,y,w,h,6,c,'rgba(0,0,0,.35)',1.5); fillRR(ctx,x+4,y+4,w-8,h-8,4,shade(c,20)); }
function screenBoard(ctx,x,y,w,h,title,lines,color='#0f172a'){
  fillRR(ctx,x,y,w,h,6,'#1e293b','rgba(255,255,255,.2)',2); fillRR(ctx,x+5,y+5,w-10,h-10,3,color);
  ctx.fillStyle='#f8fafc'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.font='800 13px Inter,sans-serif'; ctx.fillText(title,x+w/2,y+18);
  ctx.font='600 10px Inter,sans-serif'; ctx.fillStyle='rgba(226,232,240,.75)'; lines.forEach((l,i)=>ctx.fillText(l,x+w/2,y+38+i*15));
}
function windowSky(ctx,x,y,w,h,hour){
  const g=ctx.createLinearGradient(0,y,0,y+h);
  if(hour>=7&&hour<18){g.addColorStop(0,'#7dd3fc');g.addColorStop(1,'#e0f2fe');}
  else if(hour>=18&&hour<21){g.addColorStop(0,'#f97316');g.addColorStop(1,'#fde68a');}
  else {g.addColorStop(0,'#0f172a');g.addColorStop(1,'#1e3a8a');}
  fillRR(ctx,x,y,w,h,3,g,'rgba(255,255,255,.35)',2);
  ctx.strokeStyle='rgba(255,255,255,.4)'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(x+w/2,y); ctx.lineTo(x+w/2,y+h); ctx.stroke();
  if(hour<7||hour>=21){ ctx.fillStyle='rgba(255,255,255,.8)'; for(let k=0;k<5;k++) circle(ctx,x+10+k*w/6,y+5+(k%2)*4,1.2,'rgba(255,255,255,.8)'); }
}
function person(ctx,x,y,app,name,scale=.95){
  drawCharacter(ctx,x,y,Math.PI/2,app,{scale});
  ctx.font='700 10px Inter,sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
  const tw=ctx.measureText(name).width+14; fillRR(ctx,x-tw/2,y-42,tw,17,8,'rgba(8,15,30,.82)','rgba(255,255,255,.15)',1);
  ctx.fillStyle='#f1f5f9'; ctx.fillText(name,x,y-33);
}
export function drawInterior(ctx,state,building,people,t=0){
  const W=900,H=560, hour=(state.clock/60)%24;
  ctx.clearRect(0,0,W,H); ctx.fillStyle='#0a1220'; ctx.fillRect(0,0,W,H);
  // sol
  const floors={bank:'#e7e0d2',mairie:'#e9e3d6',hospital:'#dbeafe',clinic:'#d9f0ea',police:'#cbd5e1',restaurant:'#7c4a2d',cafe:'#8a5a3c',bakery:'#d9b38c',shop:'#c9a77c',supermarket:'#eef2f6',gym:'#2f3b4a',school:'#c9a77c',university:'#b99a76',garage:'#8b9299',factory:'#9aa1a8',warehouse:'#a3a9ae',office:'#334155',hotel:'#d8cbb8',cinema:'#1f2433',leisure:'#242238',agency:'#d6cfc4',pharmacy:'#eef7f5',station:'#d5dce2',house:'#b98a5e',apartment:'#c69c72',farm:'#9c6b43',church:'#d8cbb8'};
  const floor=floors[building.type]||'#b98a5e';
  fillRR(ctx,40,40,820,480,10,floor,'rgba(0,0,0,.4)',3);
  // motif sol
  ctx.save(); rr(ctx,40,40,820,480,10); ctx.clip();
  if(['bank','mairie','hospital','clinic','supermarket','pharmacy','station','hotel','agency'].includes(building.type)){
    ctx.strokeStyle='rgba(0,0,0,.07)'; ctx.lineWidth=1;
    for(let x=40;x<=860;x+=52){ctx.beginPath();ctx.moveTo(x,40);ctx.lineTo(x,520);ctx.stroke();}
    for(let y=40;y<=520;y+=52){ctx.beginPath();ctx.moveTo(40,y);ctx.lineTo(860,y);ctx.stroke();}
  } else if(['restaurant','cafe','bakery','shop','school','university','house','apartment','farm'].includes(building.type)){
    ctx.strokeStyle='rgba(0,0,0,.12)'; ctx.lineWidth=1;
    for(let y=40;y<=520;y+=28){ctx.beginPath();ctx.moveTo(40,y);ctx.lineTo(860,y);ctx.stroke();}
  } else if(['gym','garage','factory','warehouse'].includes(building.type)){
    ctx.fillStyle='rgba(255,255,255,.05)'; for(let i=0;i<70;i++){const x=50+(i*137)%800,y=50+(i*89)%450;ctx.fillRect(x,y,3,3);}
  }
  ctx.restore();
  // murs
  ctx.strokeStyle='#1e293b'; ctx.lineWidth=18; rr(ctx,40,40,820,480,10); ctx.stroke();
  ctx.strokeStyle='rgba(255,255,255,.12)'; ctx.lineWidth=2; rr(ctx,49,49,802,462,6); ctx.stroke();
  // fenêtres
  windowSky(ctx,170,32,130,22,hour); windowSky(ctx,385,32,130,22,hour); windowSky(ctx,600,32,130,22,hour);
  // porte de sortie
  ctx.fillStyle='#0b1220'; ctx.fillRect(418,512,64,26);
  fillRR(ctx,420,512,60,8,3,'#34d399'); ctx.fillStyle='#052e16'; ctx.font='800 9px Inter,sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('SORTIE ▼',450,516);
  // tapis
  fillRR(ctx,410,470,80,34,8,'rgba(45,212,191,.22)','rgba(45,212,191,.5)',1.5);
  // décor selon le lieu
  const type=building.type;
  if(type==='bank'){
    fillRR(ctx,300,60,300,440,8,'rgba(185,28,28,.18)');
    for(let k=0;k<3;k++){ counter(ctx,190+k*170,120,150,54,'#3f5f63'); fillRR(ctx,190+k*170+10,112,130,10,3,'rgba(191,219,254,.55)','rgba(255,255,255,.4)',1); ctx.fillStyle='#fcd34d'; ctx.font='800 11px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('GUICHET '+(k+1),265+k*170,150); monitor(ctx,225+k*170,134,22,16); }
    circle(ctx,110,180,34,'#334155','#fcd34d',4); circle(ctx,110,180,20,'#64748b','#1e293b',2); ctx.strokeStyle='#fcd34d'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(110,180,26,0,Math.PI*1.5); ctx.stroke();
    ctx.fillStyle='#e2e8f0'; ctx.font='800 10px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('COFFRE',110,232);
    for(let k=0;k<2;k++){ fillRR(ctx,740,120+k*100,70,64,8,'#1e293b','#fcd34d',2); fillRR(ctx,750,130+k*100,50,18,3,'#38bdf8'); fillRR(ctx,750,154+k*100,50,8,2,'#475569'); ctx.fillStyle='#fcd34d'; ctx.font='800 9px Inter,sans-serif'; ctx.fillText('ATM',775,178+k*100); }
    desk(ctx,150,340,180,60,'#7c5c3e'); monitor(ctx,180,352,30,20); monitor(ctx,240,352,30,20); chair(ctx,200,420); chair(ctx,280,420); plant(ctx,800,440,1.1); plant(ctx,90,430,1);
    screenBoard(ctx,560,330,180,100,'BANQUE NOVA',['Comptes · Crédits','Épargne · Investissements'],'#0f3d3e');
  } else if(type==='mairie'){
    fillRR(ctx,300,60,300,440,8,'rgba(185,28,28,.2)');
    desk(ctx,300,110,300,70,'#8b6b45'); monitor(ctx,330,124,30,20); fillRR(ctx,390,120,120,12,3,'#f8fafc'); circle(ctx,560,140,16,'#fcd34d','#b45309',2);
    fillRR(ctx,150,90,6,90,2,'#64748b'); ctx.fillStyle='#2563eb'; ctx.beginPath(); ctx.moveTo(156,92); ctx.lineTo(206,102); ctx.lineTo(156,112); ctx.closePath(); ctx.fill();
    fillRR(ctx,744,90,6,90,2,'#64748b'); ctx.fillStyle='#dc2626'; ctx.beginPath(); ctx.moveTo(744,92); ctx.lineTo(694,102); ctx.lineTo(744,112); ctx.closePath(); ctx.fill();
    for(let k=0;k<3;k++){ fillRR(ctx,120+k*220,320,160,34,8,'#7c5c3e','rgba(0,0,0,.25)',1); fillRR(ctx,120+k*220,312,160,14,6,'#9a7650'); }
    plant(ctx,95,440,1.1); plant(ctx,805,440,1.1); screenBoard(ctx,360,300,180,80,'HÔTEL DE VILLE',['Mariages · Entreprises','Impôts · État civil'],'#1e3a5f');
  } else if(type==='hospital'||type==='clinic'){
    counter(ctx,330,100,240,58,'#e2e8f0'); fillRR(ctx,350,112,200,10,3,'#94a3b8'); ctx.fillStyle='#dc2626'; ctx.fillRect(440,84,20,8); ctx.fillRect(446,78,8,20);
    ctx.fillStyle='#0f172a'; ctx.font='800 11px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('ACCUEIL',450,146);
    for(let k=0;k<2;k++){ bed(ctx,90,210+k*140,130,74); fillRR(ctx,232,200+k*140,8,96,3,'rgba(125,211,252,.55)','rgba(255,255,255,.4)',1); }
    for(let k=0;k<2;k++){ bed(ctx,680,210+k*140,130,74); fillRR(ctx,660,200+k*140,8,96,3,'rgba(125,211,252,.55)','rgba(255,255,255,.4)',1); }
    shelf(ctx,300,260,70,150,['#f87171','#fbbf24','#60a5fa','#34d399']); shelf(ctx,530,260,70,150,['#f87171','#fbbf24','#60a5fa','#34d399']);
    plant(ctx,90,450,1); plant(ctx,810,450,1);
  } else if(type==='police'){
    for(let k=0;k<2;k++){ desk(ctx,120+k*230,150,190,64,'#475569'); monitor(ctx,150+k*230,162,30,20); monitor(ctx,210+k*230,162,30,20); chair(ctx,180+k*230,236); chair(ctx,260+k*230,236); }
    screenBoard(ctx,610,120,190,110,'COMMISSARIAT',['Appels · Patrouilles','Permis · Signalements'],'#1e3a5f');
    for(let k=0;k<3;k++){ fillRR(ctx,120+k*200,360,160,34,8,'#64748b','rgba(0,0,0,.25)',1); fillRR(ctx,120+k*200,352,160,14,6,'#94a3b8'); }
    ctx.fillStyle='#fcd34d'; ctx.font='900 26px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('★',450,300);
    plant(ctx,90,450,1); plant(ctx,810,450,1);
  } else if(['restaurant','cafe','pizzeria','brasserie','bakery','auberge'].includes(type)||['restaurant','cafe','bakery'].includes(type)){
    counter(ctx,110,100,680,58,'#5b3a29'); fillRR(ctx,130,90,640,12,4,'#d6b48a');
    for(let k=0;k<5;k++){ circle(ctx,180+k*130,86,10,'#e2e8f0','rgba(0,0,0,.25)',1); circle(ctx,180+k*130,86,6,k%2?'#fbbf24':'#f87171'); }
    screenBoard(ctx,360,62,180,30,'MENU DU JOUR',[],'#3b2416');
    const tables=[[180,280],[400,280],[620,280],[180,420],[620,420]];
    tables.forEach(([tx,ty],i)=>{ table(ctx,tx-42,ty-30,84,60,'#8b5e3c'); circle(ctx,tx,ty,13,'#f8fafc','rgba(0,0,0,.2)',1); circle(ctx,tx,ty,8,i%2?'#fbbf24':'#fb7185'); chair(ctx,tx-58,ty,'#475569',.85); chair(ctx,tx+58,ty,'#475569',.85); chair(ctx,tx,ty-46,'#475569',.85); chair(ctx,tx,ty+46,'#475569',.85); });
    if(type==='bakery'){ shelf(ctx,650,180,160,70,['#d97706','#f59e0b','#fcd34d','#b45309']); }
    plant(ctx,90,450,1); plant(ctx,810,450,1);
  } else if(type==='supermarket'){
    for(let r=0;r<3;r++) for(let c=0;c<3;c++) shelf(ctx,130+c*230,140+r*105,170,54,['#f87171','#fbbf24','#34d399','#60a5fa','#c084fc','#fb7185']);
    for(let k=0;k<3;k++){ counter(ctx,130+k*220,420,170,46,'#64748b'); monitor(ctx,190+k*220,430,26,18); ctx.fillStyle='#f8fafc'; ctx.font='800 10px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('CAISSE '+(k+1),215+k*220,458); }
    plant(ctx,810,90,.9);
  } else if(type==='gym'){
    for(let k=0;k<4;k++){ fillRR(ctx,90+k*150,100,120,54,10,'#1e293b','rgba(255,255,255,.15)',1.5); fillRR(ctx,100+k*150,108,100,20,6,'#475569'); circle(ctx,150+k*150,140,8,'#f97316'); }
    fillRR(ctx,90,200,300,120,10,'rgba(45,212,191,.25)','rgba(45,212,191,.5)',2);
    for(let k=0;k<4;k++){ fillRR(ctx,430+k*95,200,70,110,8,'#334155','rgba(255,255,255,.15)',1.5); circle(ctx,465+k*95,240,18,'#0f172a','#94a3b8',4); circle(ctx,465+k*95,240,8,'#f97316'); }
    for(let k=0;k<5;k++){ fillRR(ctx,110+k*90,400,64,16,8,'#111827'); circle(ctx,110+k*90,408,12,'#374151'); circle(ctx,174+k*90,408,12,'#374151'); }
    ctx.fillStyle='#f97316'; ctx.font='900 22px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('FITZONE',450,340);
  } else if(type==='school'||type==='university'){
    screenBoard(ctx,300,62,300,80,'TABLEAU',type==='university'?'Cours du jour · Amphithéâtre':'Leçon du jour · Géographie','#14532d');
    for(let r=0;r<3;r++) for(let c=0;c<3;c++){ desk(ctx,150+c*220,190+r*90,140,44,'#a16207'); chair(ctx,180+c*220,248+r*90,'#475569',.8); chair(ctx,260+c*220,248+r*90,'#475569',.8); }
    shelf(ctx,760,160,70,170,['#f87171','#fbbf24','#34d399','#60a5fa','#c084fc']); plant(ctx,90,450,1);
  } else if(type==='garage'){
    fillRR(ctx,300,200,300,160,12,'rgba(148,163,184,.35)','rgba(255,255,255,.2)',2);
    drawCar(ctx,450,280,0,'#e76f51',{scale:2.1});
    for(let k=0;k<4;k++){ fillRR(ctx,90+k*34,120,26,26,13,'#111827','#475569',4); fillRR(ctx,90+k*34,160,26,26,13,'#111827','#475569',4); }
    counter(ctx,650,120,170,50,'#475569'); for(let k=0;k<4;k++) fillRR(ctx,665+k*36,100,10,22,3,'#f97316');
    fillRR(ctx,100,380,200,60,8,'#475569','rgba(0,0,0,.3)',1.5); fillRR(ctx,120,392,60,10,3,'#94a3b8'); fillRR(ctx,120,410,90,10,3,'#94a3b8');
    ctx.fillStyle='#f97316'; ctx.font='900 20px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('AUTOPRO',450,450);
  } else if(type==='factory'||type==='warehouse'){
    fillRR(ctx,100,150,700,50,10,'#334155','rgba(255,255,255,.15)',2);
    for(let k=0;k<12;k++) fillRR(ctx,120+k*56,162,34,26,4,k%2?'#f59e0b':'#94a3b8');
    for(let k=0;k<3;k++){ fillRR(ctx,120+k*250,260,150,110,10,'#475569','rgba(255,255,255,.15)',2); circle(ctx,195+k*250,315,26,'#1e293b','#94a3b8',4); circle(ctx,195+k*250,315,10,'#f97316'); }
    for(let k=0;k<4;k++){ fillRR(ctx,110+k*70,420,54,54,5,'#b45309','rgba(0,0,0,.3)',1.5); ctx.strokeStyle='rgba(255,255,255,.25)'; ctx.beginPath(); ctx.moveTo(110+k*70,447); ctx.lineTo(164+k*70,447); ctx.moveTo(137+k*70,420); ctx.lineTo(137+k*70,474); ctx.stroke(); }
    fillRR(ctx,620,400,180,70,8,'#f59e0b','rgba(0,0,0,.3)',1.5); fillRR(ctx,640,380,60,30,6,'#334155'); circle(ctx,660,478,14,'#111827'); circle(ctx,760,478,14,'#111827');
    ctx.fillStyle='#fbbf24'; ctx.font='900 18px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('PRODUCTION',450,110);
  } else if(type==='office'){
    for(let r=0;r<2;r++) for(let c=0;c<2;c++){ desk(ctx,120+c*260,150+r*150,190,60,'#475569'); monitor(ctx,150+c*260,162,32,22); monitor(ctx,220+c*260,162,32,22); chair(ctx,200+c*260,236+r*150,'#1e293b'); }
    table(ctx,650,300,150,110,'#334155'); for(let k=0;k<4;k++) chair(ctx,675+(k%2)*80,290+Math.floor(k/2)*130,'#1e293b',.8);
    plant(ctx,90,450,1); plant(ctx,810,120,1); screenBoard(ctx,640,110,170,100,'NOVACORP',['Réunions · Projets','Innovation · Équipe'],'#0f3d3e');
  } else if(type==='hotel'){
    fillRR(ctx,300,60,300,440,8,'rgba(185,28,28,.16)');
    counter(ctx,300,110,300,62,'#7c5c3e'); ctx.fillStyle='#fcd34d'; ctx.font='800 13px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('RÉCEPTION',450,146);
    for(let k=0;k<2;k++){ fillRR(ctx,110+k*220,300,180,70,14,'#475569','rgba(0,0,0,.25)',1.5); fillRR(ctx,120+k*220,288,160,28,10,'#64748b'); }
    fillRR(ctx,700,140,90,170,8,'#334155','#fcd34d',2); ctx.fillStyle='#fcd34d'; ctx.font='800 10px Inter,sans-serif'; ctx.fillText('ASCENSEUR',745,225);
    plant(ctx,90,440,1.1); plant(ctx,810,440,1.1); table(ctx,600,320,100,60,'#8b5e3c');
  } else if(type==='cinema'){
    fillRR(ctx,150,62,600,110,8,'#e2e8f0','#0f172a',6); fillRR(ctx,165,75,570,84,4,'#38bdf8'); ctx.fillStyle='#0f172a'; ctx.font='900 22px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('ÉCRAN GÉANT',450,122);
    for(let r=0;r<4;r++) for(let c=0;c<8;c++){ fillRR(ctx,150+c*78,220+r*58,54,34,8,'#b91c1c','rgba(0,0,0,.3)',1); fillRR(ctx,150+c*78,214+r*58,54,14,6,'#ef4444'); }
    counter(ctx,690,90,140,50,'#7c2d12'); ctx.fillStyle='#fde68a'; ctx.font='800 11px Inter,sans-serif'; ctx.fillText('POP-CORN',760,120);
  } else if(type==='leisure'){
    for(let k=0;k<3;k++){ fillRR(ctx,100+k*150,110,120,300,10,'#3b2f63','rgba(255,255,255,.15)',2); for(let p=0;p<5;p++){ circle(ctx,130+k*150+p*17,140,5,'#f8fafc'); circle(ctx,130+k*150+p*17,160,5,'#f8fafc'); } circle(ctx,160+k*150,380,14,'#f72585','rgba(255,255,255,.3)',2); }
    for(let k=0;k<3;k++){ fillRR(ctx,600+k*80,120,64,100,10,'#1e1b4b','#7c3aed',2); fillRR(ctx,610+k*80,132,44,34,4,'#38bdf8'); circle(ctx,632+k*80,190,8,'#fbbf24'); }
    ctx.fillStyle='#f72585'; ctx.font='900 22px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('BOWLING NOVA',450,470);
  } else if(type==='agency'){
    desk(ctx,120,160,190,60,'#64748b'); monitor(ctx,150,172,32,22); monitor(ctx,220,172,32,22); chair(ctx,200,246);
    screenBoard(ctx,560,120,220,150,'ANNONCES',['Maison Bellevue · 145 000 €','Appartement Marina · 120 000 €','Villa des Dunes · 290 000 €'],'#3b2f5c');
    fillRR(ctx,120,320,180,80,14,'#475569','rgba(0,0,0,.25)',1.5); fillRR(ctx,130,308,160,28,10,'#64748b'); table(ctx,380,340,110,60,'#8b5e3c'); plant(ctx,90,450,1); plant(ctx,810,440,1.1);
  } else if(type==='pharmacy'){
    for(let k=0;k<3;k++) shelf(ctx,110+k*130,130,100,170,['#34d399','#60a5fa','#f87171','#fbbf24','#c084fc']);
    counter(ctx,560,150,200,60,'#e2e8f0'); ctx.fillStyle='#0d9488'; ctx.fillRect(650,110,20,40); ctx.fillRect(640,120,40,20);
    ctx.fillStyle='#0f172a'; ctx.font='800 12px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('PHARMACIE',660,186);
    for(let k=0;k<3;k++) chair(ctx,560+k*70,360,'#0d9488',.9); plant(ctx,90,450,1);
  } else if(type==='shop'){
    for(let k=0;k<3;k++){ fillRR(ctx,110+k*160,130,120,12,6,'#64748b'); for(let c=0;c<5;c++){ fillRR(ctx,118+k*160+c*22,140,16,70,5,['#f87171','#fbbf24','#34d399','#60a5fa','#c084fc','#fb7185'][(k+c)%6],'rgba(0,0,0,.2)',1); } }
    table(ctx,150,300,160,80,'#8b5e3c'); fillRR(ctx,170,312,50,30,4,'#f8fafc'); fillRR(ctx,240,312,50,30,4,'#fcd34d');
    counter(ctx,620,140,180,56,'#475569'); monitor(ctx,690,152,28,18); ctx.fillStyle='#f8fafc'; ctx.font='800 11px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('CAISSE',710,186);
    plant(ctx,810,440,1.1); plant(ctx,90,450,1);
  } else if(type==='station'){
    counter(ctx,120,120,220,60,'#457b9d'); ctx.fillStyle='#fff'; ctx.font='800 12px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('BILLETS & TAXIS',230,156);
    screenBoard(ctx,560,110,220,120,'DÉPARTS',['Centre-ville · 5 min','Village · 30 min','Plage · 20 min'],'#0f3d5c');
    for(let k=0;k<3;k++){ fillRR(ctx,130+k*200,340,160,34,8,'#64748b','rgba(0,0,0,.25)',1); fillRR(ctx,130+k*200,332,160,14,6,'#94a3b8'); }
    plant(ctx,90,450,1); plant(ctx,810,450,1);
  } else if(type==='church'){
    for(let r=0;r<4;r++) for(let c=0;c<2;c++){ fillRR(ctx,220+c*230,250+r*60,190,26,6,'#7c5c3e','rgba(0,0,0,.25)',1); fillRR(ctx,220+c*230,242+r*60,190,12,5,'#9a7650'); }
    counter(ctx,330,100,240,64,'#e7d7b8'); circle(ctx,450,90,14,'#fcd34d','#b45309',2); ctx.fillStyle='#fcd34d'; ctx.fillRect(446,60,8,34); ctx.fillRect(432,68,36,8);
    for(let k=0;k<2;k++){ fillRR(ctx,120+k*660,90,40,140,8,'rgba(253,224,71,.45)','rgba(255,255,255,.3)',2); }
  } else {
    // logement / ferme
    bed(ctx,90,100,150,86); fillRR(ctx,250,100,36,36,6,'#8b5e3c'); circle(ctx,268,118,10,'#fde68a');
    counter(ctx,560,90,240,54,'#64748b'); fillRR(ctx,590,78,40,14,4,'#94a3b8'); fillRR(ctx,680,78,40,14,4,'#94a3b8'); circle(ctx,740,100,12,'#f8fafc');
    fillRR(ctx,560,180,180,100,12,'#1e293b','rgba(255,255,255,.15)',2); fillRR(ctx,570,190,160,80,6,'#38bdf8'); ctx.fillStyle='#f8fafc'; ctx.font='800 11px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('TV',650,234);
    table(ctx,360,300,140,80,'#8b5e3c'); chair(ctx,340,340,'#475569',.85); chair(ctx,520,340,'#475569',.85); chair(ctx,430,282,'#475569',.85); chair(ctx,430,398,'#475569',.85);
    fillRR(ctx,100,300,130,110,12,'#dbeafe','rgba(0,0,0,.25)',2); fillRR(ctx,110,310,110,90,8,'#93c5fd'); circle(ctx,165,355,10,'#f8fafc');
    plant(ctx,800,420,1); plant(ctx,90,450,1);
    if(state.player.children && state.player.children.length){ fillRR(ctx,650,330,100,70,10,'#fef3c7','#b45309',2); ctx.strokeStyle='#b45309'; ctx.lineWidth=3; for(let k=0;k<5;k++){ctx.beginPath();ctx.moveTo(660+k*18,330);ctx.lineTo(660+k*18,400);ctx.stroke();} ctx.fillStyle='#92400e'; ctx.font='800 10px Inter,sans-serif'; ctx.textAlign='center'; ctx.fillText('BÉBÉ',700,420); }
  }
  // personnages présents
  const spots=[[260,300],[640,300],[520,220],[330,420],[700,420]];
  (people||[]).slice(0,4).forEach((p,i)=>{ const [px,py]=spots[i]; person(ctx,px,py,p.appearance,p.name); });
  // joueur près de la sortie
  drawCharacter(ctx,450,468,Math.PI,state.player.appearance,{isPlayer:true,scale:1.05});
  // ambiance lumineuse
  const vg=ctx.createRadialGradient(450,280,120,450,280,520); vg.addColorStop(0,'rgba(255,255,255,.05)'); vg.addColorStop(1,'rgba(0,0,0,.35)'); ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);
  if(hour<7||hour>=20){ ctx.fillStyle='rgba(8,15,45,.22)'; ctx.fillRect(0,0,W,H); for(let k=0;k<4;k++){ const lx=150+k*200,ly=90; const lg=ctx.createRadialGradient(lx,ly,4,lx,ly,150); lg.addColorStop(0,'rgba(255,214,140,.28)'); lg.addColorStop(1,'rgba(255,214,140,0)'); ctx.fillStyle=lg; ctx.fillRect(lx-150,ly-150,300,300); } }
}
