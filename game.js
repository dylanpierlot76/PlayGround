// Real Life RP — Rivière-sur-Mer. Entire simulation runs locally.
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const canvas = $('world');
  const ctx = canvas.getContext('2d');
  const state = {
    player: { x: 990, y: 760, name: 'Alex Martin', cash: 1250, bank: 4800, job: '', home: '', energy: 86, hunger: 82, mood: 91, hygiene: 88, run: false, inCar: false },
    day: 1, minutes: 8 * 60, weather: 'Ensoleillé', zoom: 1, camera: { x: 0, y: 0 },
    npcs: [], cars: [], toastTimer: null, lastSave: 0, elapsed: 0, currentApp: 'home'
  };
  const WORLD = { w: 2200, h: 1600 };
  const roads = [ {x:0,y:350,w:2200,h:126}, {x:0,y:900,w:2200,h:126}, {x:430,y:0,w:126,h:1600}, {x:1050,y:0,w:126,h:1600}, {x:1660,y:0,w:126,h:1600} ];
  const buildings = [];
  const jobs = [
    {name:'Serveur·se au Café Mistral', place:'Café Mistral', pay:145, icon:'☕'},
    {name:'Épicier·ère — Marché Central', place:'Marché Central', pay:125, icon:'🥖'},
    {name:'Chauffeur·se de taxi', place:'Station de taxi', pay:175, icon:'🚕'},
    {name:'Agent·e municipal·e', place:'Hôtel de ville', pay:165, icon:'🏛'},
    {name:'Bibliothécaire', place:'Bibliothèque', pay:135, icon:'📚'},
    {name:'Mécanicien·ne', place:'Garage du Port', pay:190, icon:'🔧'},
    {name:'Infirmier·ère', place:'Clinique', pay:205, icon:'✚'},
    {name:'Jardinier·ère', place:'Parc des Tilleuls', pay:130, icon:'🌿'},
    {name:'Livreur·se à vélo', place:'Poste', pay:155, icon:'📦'},
    {name:'Agent·e immobilier·ère', place:'Agence Rivage', pay:185, icon:'🏠'}
  ];
  const npcNames = ['Camille','Léo','Inès','Gabriel','Mia','Noah','Lou','Jules','Emma','Adam','Zoé','Louis','Alice','Hugo','Lina','Ethan','Rose','Sacha','Manon','Paul','Nina','Arthur','Jade','Raphaël','Aya','Tom','Éva','Malo','Sarah','Nolan'];
  const npcColors = ['#c77c55','#426d8b','#9d6c91','#d2a94f','#5d8a69','#b56576','#607cba','#8e7055'];
  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function addBuilding(name, kind, x, y, w, h, color, detail) { buildings.push({name,kind,x,y,w,h,color,detail}); }
  function seedCity() {
    const blocks = [
      [30,50],[590,50],[1210,50],[1820,50], [30,520],[590,520],[1210,520],[1820,520],
      [30,1080],[590,1080],[1210,1080],[1820,1080]
    ];
    const preset = [
      ['Hôtel de ville','civic','#c6a879','🏛'],['Café Mistral','cafe','#d58d69','☕'],['Bibliothèque','civic','#c9b999','▤'],['Clinique','clinic','#e4e5dc','✚'],
      ['Marché Central','shop','#d59b5f','▧'],['Agence Rivage','office','#c5a987','⌂'],['Résidence des Pins','home','#d6bd94','⌂'],['Garage du Port','garage','#929b91','⚙'],
      ['Poste','civic','#d8c5a4','✉'],['Boulangerie','shop','#d5a16b','♨'],['Fleuriste','shop','#b7c28e','❀'],['Commissariat','civic','#a7b8b4','★'],
      ['Résidence du Phare','home','#d7c29c','⌂'],['Cinéma Lumière','leisure','#c08e80','▣'],['Salle de sport','leisure','#92aa92','♧'],['Restaurant Le Marin','cafe','#d29670','♨'],
      ['École des Dunes','civic','#d1c19d','✎'],['Boutique Rivage','shop','#c3a789','◇'],['Station de taxi','garage','#a9b0a1','T'],['Hôtel des Voyageurs','home','#d1ad8b','✦'],
      ['Banque Rivière','bank','#b9c8b6','€'],['Supérette','shop','#d4b46f','▧'],['Résidence du Parc','home','#cdbb91','⌂'],['Laverie','shop','#a9c1b8','◌']
    ];
    blocks.forEach((b, i) => {
      const [x,y] = b; const [name,kind,color,detail] = preset[i % preset.length];
      addBuilding(name,kind,x,y, i%3===0?300:270, i%4===0?218:245,color,detail);
      if (i % 2 === 0) addBuilding(['Maison des Pêcheurs','Atelier des Arts','Maison de quartier','Villa des Ajoncs'][i%4],'home',x+330,y+27,210,185,['#d4b891','#c5a786','#d0c39a','#c6b48f'][i%4],'⌂');
    });
    // The central green is the city's gathering place.
    addBuilding('Parc des Tilleuls','park',620,680,350,190,'#548258','🌳');
  }
  function initPeople() {
    state.npcs = npcNames.map((name,i) => ({name,x:rand(120,WORLD.w-120),y:rand(120,WORLD.h-120),tx:rand(120,WORLD.w-120),ty:rand(120,WORLD.h-120),speed:rand(17,30),color:npcColors[i%npcColors.length],phase:rand(0,6.28),talk:rand(0,10)}));
    state.cars = Array.from({length:12},(_,i)=>({x:rand(40,WORLD.w-40),y:i%2?390:940,dir:i%2?1:-1,speed:rand(28,58),color:['#e9d5a0','#8298a0','#bd725b','#4f705f','#e5e4d8'][i%5],phase:rand(0,6)}));
  }
  seedCity();
  const saved = loadGame();
  initPeople();
  if (saved) applySave(saved);

  function loadGame() { try { return JSON.parse(localStorage.getItem('riviere-rp-save') || 'null'); } catch (_) { return null; } }
  function applySave(s) {
    if (!s || s.version !== 1 || !s.player) return;
    Object.assign(state.player, s.player);
    state.day = s.day || 1; state.minutes = s.minutes ?? 480; state.weather = s.weather || 'Ensoleillé';
  }
  function saveGame(silent=false) {
    try { localStorage.setItem('riviere-rp-save', JSON.stringify({version:1,player:state.player,day:state.day,minutes:state.minutes,weather:state.weather})); state.lastSave=Date.now(); if(!silent) toast('Progression sauvegardée ✓'); }
    catch (_) { if(!silent) toast('Sauvegarde indisponible sur cet appareil'); }
  }
  function toast(message) { const el=$('toast'); el.textContent=message; el.classList.add('show'); clearTimeout(state.toastTimer); state.toastTimer=setTimeout(()=>el.classList.remove('show'),2300); }

  // Draw a layered, hand-painted top-down town with streets, gardens, buildings and life.
  let viewW=0, viewH=0, dpr=1;
  function resize() {
    const rect=canvas.getBoundingClientRect(); dpr=Math.min(window.devicePixelRatio||1,2);
    viewW=rect.width; viewH=rect.height; canvas.width=Math.round(viewW*dpr); canvas.height=Math.round(viewH*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  function worldToScreen(x,y) { return {x:x-state.camera.x+viewW/2,y:y-state.camera.y+viewH/2}; }
  function drawWorld() {
    ctx.clearRect(0,0,viewW,viewH);
    const cam=state.camera;
    ctx.save(); ctx.translate(viewW/2,viewH/2); ctx.scale(state.zoom,state.zoom); ctx.translate(-cam.x,-cam.y);
    ctx.fillStyle='#7f9b70'; ctx.fillRect(0,0,WORLD.w,WORLD.h);
    // Grass texture, park lawns and planted roundabouts.
    for(let x=0;x<WORLD.w;x+=74) for(let y=0;y<WORLD.h;y+=69) {
      const n=Math.sin(x*12.9898+y*78.233)*43758.5453; const f=n-Math.floor(n);
      ctx.fillStyle=f>.5?'rgba(205,207,147,.09)':'rgba(42,88,58,.08)';
      ctx.beginPath();ctx.arc(x+(f*28),y+((f*47)%35),1.4+f*1.7,0,Math.PI*2);ctx.fill();
    }
    // Streets with curb, tarmac and dashed markings.
    roads.forEach(r=>{
      ctx.fillStyle='#c7c2a7';ctx.fillRect(r.x-7,r.y-7,r.w+14,r.h+14);
      ctx.fillStyle='#58615c';ctx.fillRect(r.x,r.y,r.w,r.h);
      ctx.fillStyle='#68716a';ctx.fillRect(r.x,r.y+5,r.w,r.h-10);
      ctx.strokeStyle='#e6dba6';ctx.lineWidth=3;ctx.setLineDash([20,18]);ctx.beginPath();
      if(r.w>r.h){ctx.moveTo(r.x,r.y+r.h/2);ctx.lineTo(r.x+r.w,r.y+r.h/2)}else{ctx.moveTo(r.x+r.w/2,r.y);ctx.lineTo(r.x+r.w/2,r.y+r.h)}ctx.stroke();ctx.setLineDash([]);
    });
    // Park is a walkable destination, not a building.
    const park=buildings.find(b=>b.kind==='park');
    if(park){ctx.fillStyle='#689565';roundRect(ctx,park.x,park.y,park.w,park.h,20,true);ctx.strokeStyle='#d9d6a7';ctx.lineWidth=5;ctx.strokeRect(park.x+16,park.y+16,park.w-32,park.h-32);
      for(let i=0;i<13;i++){const x=park.x+28+(i*67)%290,y=park.y+35+(i*43)%130;drawTree(x,y,1.05)}
      ctx.fillStyle='#e4e1c1';ctx.font='bold 15px sans-serif';ctx.fillText('PARC DES TILLEULS',park.x+90,park.y+park.h-15);
    }
    buildings.filter(b=>b.kind!=='park').forEach(drawBuilding);
    state.cars.forEach(drawCar);
    state.npcs.forEach(drawNpc);
    drawPlayer();
    ctx.restore();
    drawLighting();
  }
  function roundRect(c,x,y,w,h,r,fill) { c.beginPath();c.roundRect(x,y,w,h,r);if(fill)c.fill(); }
  function drawTree(x,y,s=1) {
    ctx.fillStyle='#493f2e';ctx.fillRect(x-3*s,y,6*s,12*s);
    ctx.fillStyle='#3f704b';ctx.beginPath();ctx.arc(x,y-3*s,14*s,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#6f9b5a';ctx.beginPath();ctx.arc(x-4*s,y-7*s,8*s,0,Math.PI*2);ctx.fill();
  }
  function drawBuilding(b) {
    const x=b.x,y=b.y,w=b.w,h=b.h;
    ctx.fillStyle='#31443744';roundRect(ctx,x+6,y+10,w,h,9,true);
    ctx.fillStyle='#d4cfb7';ctx.fillRect(x-5,y+h-13,w+10,16);
    ctx.fillStyle=b.color;roundRect(ctx,x,y,w,h-17,8,true);
    // roof highlights and subtle tile divisions
    ctx.fillStyle='rgba(255,255,255,.17)';ctx.fillRect(x+9,y+9,w-18,8);
    ctx.strokeStyle='rgba(77,65,48,.13)';ctx.lineWidth=1;
    for(let i=1;i<5;i++){const tx=x+i*w/5;ctx.beginPath();ctx.moveTo(tx,y+19);ctx.lineTo(tx,y+h-25);ctx.stroke()}
    // Roof features / skylight
    ctx.fillStyle='rgba(77,70,54,.17)';roundRect(ctx,x+w*.18,y+h*.23,w*.32,h*.26,5,true);
    ctx.fillStyle='rgba(255,247,216,.4)';ctx.fillRect(x+w*.2,y+h*.25,w*.28,4);
    ctx.fillStyle='#75634c';ctx.fillRect(x+w*.62,y+h*.24,w*.22,4);
    // Entrance and awning
    ctx.fillStyle='#614c3b';ctx.fillRect(x+w*.43,y+h-37,28,24);
    ctx.fillStyle='#e9dec2';ctx.fillRect(x+w*.40,y+h-39,35,5);
    ctx.fillStyle='#f2e9cf';ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.fillText(b.detail,x+w/2,y+h*.48);
    ctx.fillStyle='rgba(32,48,34,.86)';ctx.font='bold 10px sans-serif';ctx.fillText(b.name.toUpperCase(),x+w/2,y+h+16);ctx.textAlign='left';
    // Small shrubs along the front of buildings.
    for(let i=0;i<Math.floor(w/74);i++){ctx.fillStyle='#467651';ctx.beginPath();ctx.arc(x+22+i*64,y+h-4,5,0,Math.PI*2);ctx.fill()}
  }
  function drawCar(car) {
    ctx.save();ctx.translate(car.x,car.y);ctx.scale(car.dir,1);
    ctx.fillStyle='#25332b55';ctx.beginPath();ctx.ellipse(0,2,22,10,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=car.color;roundRect(ctx,-24,-9,48,18,6,true);
    ctx.fillStyle='#b9d3cc';roundRect(ctx,-11,-7,18,14,4,true);
    ctx.fillStyle='#27352d';ctx.fillRect(-19,-11,7,4);ctx.fillRect(13,-11,7,4);ctx.fillRect(-19,7,7,4);ctx.fillRect(13,7,7,4);
    ctx.fillStyle='#fff1be';ctx.fillRect(21,-6,3,4);ctx.fillRect(21,3,3,4);ctx.restore();
  }
  function drawNpc(n) {
    ctx.save();ctx.translate(n.x,n.y+Math.sin(n.phase)*1.5);
    ctx.fillStyle='#23352c45';ctx.beginPath();ctx.ellipse(0,8,8,4,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=n.color;roundRect(ctx,-6,-3,12,15,4,true);
    ctx.fillStyle='#f0c8a4';ctx.beginPath();ctx.arc(0,-8,5.4,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#493b34';ctx.fillRect(-5,-12,10,3);
    ctx.strokeStyle='#343d35';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-3,11);ctx.lineTo(-4,15);ctx.moveTo(3,11);ctx.lineTo(4,15);ctx.stroke();ctx.restore();
  }
  function drawPlayer() {
    const p=state.player;ctx.save();ctx.translate(p.x,p.y);
    ctx.fillStyle='#18271e66';ctx.beginPath();ctx.ellipse(0,9,11,5,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#b6f08c';roundRect(ctx,-8,-5,16,19,5,true);
    ctx.fillStyle='#ecc6a3';ctx.beginPath();ctx.arc(0,-11,7,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#44392e';ctx.beginPath();ctx.arc(0,-13,7,Math.PI,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,-24,3,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function drawLighting() {
    const hour=state.minutes/60;let darkness=hour<6?0.55:hour<8?(8-hour)*.17:hour>19?Math.min(.58,(hour-19)*.13):0;
    if(darkness>0){ctx.fillStyle=`rgba(14,25,39,${darkness})`;ctx.fillRect(0,0,viewW,viewH)}
    if(state.weather==='Pluie'){ctx.strokeStyle='rgba(220,239,255,.26)';ctx.lineWidth=1;for(let i=0;i<70;i++){const x=(i*71+state.elapsed*110)%viewW,y=(i*113+state.elapsed*260)%viewH;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-4,y+10);ctx.stroke()}}
  }
  function screenToWorld(x,y) { return {x:(x-viewW/2+state.camera.x)/state.zoom,y:(y-viewH/2+state.camera.y)/state.zoom}; }

  let nearby=null;
  const needDefs=[['energy','Énergie'],['hunger','Faim'],['mood','Moral'],['hygiene','Hygiène']];
  function updateHud() {
    $('cash').textContent=`${Math.floor(state.player.cash).toLocaleString('fr-FR')} €`;
    $('current-job').textContent=state.player.job||'Sans emploi';
    $('player-name').textContent=state.player.name;
    $('needs').innerHTML=needDefs.map(([key,label])=>`<div class="need ${state.player[key]<28?'warn':''}" title="${label} : ${Math.floor(state.player[key])}%"><i style="width:${clamp(state.player[key],0,100)}%"></i></div>`).join('');
    const h=Math.floor(state.minutes/60)%24,m=Math.floor(state.minutes%60);
    $('time').textContent=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
    const date=new Date(2026,5,1+state.day-1);
    $('date').textContent=`${['DIM.','LUN.','MAR.','MER.','JEU.','VEN.','SAM.'][date.getDay()]} ${String(date.getDate()).padStart(2,'0')} JUIN`;
    $('weather').textContent=state.weather==='Pluie'?'☂  Pluie légère · 18°':'☀  Ensoleillé · 21°';
    const p=state.player;
    const b=buildings.filter(x=>x.kind!=='park').map(x=>({type:'building',obj:x,d:Math.hypot(p.x-(x.x+x.w/2),p.y-(x.y+x.h/2))})).sort((a,b)=>a.d-b.d)[0];
    const n=state.npcs.map(x=>({type:'npc',obj:x,d:dist(p,x)})).sort((a,b)=>a.d-b.d)[0];
    const park=buildings.find(x=>x.kind==='park');const pd=Math.hypot(p.x-(park.x+park.w/2),p.y-(park.y+park.h/2));
    nearby=[b,n,{type:'building',obj:park,d:pd}].filter(Boolean).sort((a,b)=>a.d-b.d)[0];
    if(nearby&&nearby.d<112){$('nearby-label').textContent=nearby.type==='npc'?`Parler avec ${nearby.obj.name}`:`${nearby.obj.name} · ${nearby.d<52?'Entrer':'À proximité'}`;$('interaction').style.opacity='1'}
    else{$('nearby-label').textContent='Explorer la ville';$('interaction').style.opacity='.78'}
    $('vehicle-btn').classList.toggle('active',p.inCar);$('vehicle-btn').querySelector('small').textContent=p.inCar?'DESCENDRE':'MONTER';
  }
  function movePlayer(dx,dy,dt) {
    const p=state.player;const len=Math.hypot(dx,dy);if(!len)return;
    const speed=(p.run?190:124)*(p.inCar?2.4:1);
    p.x=clamp(p.x+dx/len*speed*dt,24,WORLD.w-24);p.y=clamp(p.y+dy/len*speed*dt,24,WORLD.h-24);
    p.energy=clamp(p.energy-(p.run?.04:.012)*dt*10,0,100);
  }
  function update(dt) {
    state.elapsed+=dt;state.minutes+=dt*2.2; // a full game day lasts about eleven real hours
    if(state.minutes>=1440){state.minutes-=1440;state.day++;if(Math.random()<.2)state.weather=state.weather==='Pluie'?'Ensoleillé':'Pluie'}
    const p=state.player; p.hunger=clamp(p.hunger-dt*.055,0,100);p.hygiene=clamp(p.hygiene-dt*.018,0,100);p.mood=clamp(p.mood-dt*.008,0,100);
    if(p.hunger<8||p.energy<5)p.mood=clamp(p.mood-dt*.06,0,100);
    state.npcs.forEach(n=>{n.phase+=dt*5;n.talk-=dt;const d=Math.hypot(n.tx-n.x,n.ty-n.y);if(d<12||d>500){n.tx=rand(40,WORLD.w-40);n.ty=rand(40,WORLD.h-40)}else{n.x+=(n.tx-n.x)/d*n.speed*dt;n.y+=(n.ty-n.y)/d*n.speed*dt}});
    state.cars.forEach(c=>{c.x+=c.dir*c.speed*dt;if(c.x<-40)c.x=WORLD.w+30;if(c.x>WORLD.w+40)c.x=-30;c.phase+=dt*4});
    const k=input.keys;let dx=(k.ArrowRight||k.KeyD?1:0)-(k.ArrowLeft||k.KeyA?1:0),dy=(k.ArrowDown||k.KeyS?1:0)-(k.ArrowUp||k.KeyW?1:0);
    dx+=input.joy.x;dy+=input.joy.y;if(input.target){const d=Math.hypot(input.target.x-p.x,input.target.y-p.y);if(d>18){dx+=(input.target.x-p.x)/d;dy+=(input.target.y-p.y)/d}else input.target=null}
    movePlayer(dx,dy,dt);
    state.camera.x=clamp(p.x,viewW/(2*state.zoom),WORLD.w-viewW/(2*state.zoom));state.camera.y=clamp(p.y,viewH/(2*state.zoom),WORLD.h-viewH/(2*state.zoom));
    if(state.elapsed%1<dt)updateHud();
    if(Date.now()-state.lastSave>30000)saveGame(true);
  }
  function frame(now) {
    const dt=Math.min(.05,(now-(frame.last||now))/1000);frame.last=now;
    update(dt);drawWorld();requestAnimationFrame(frame);
  }

  function openDialog(title,html) {
    $('dialog-content').innerHTML=`<h2>${title}</h2>${html}`;$('dialog-shade').classList.add('open');
  }
  function closeDialog() {$('dialog-shade').classList.remove('open')}
  function interact() {
    if(!nearby||nearby.d>125){toast('Approchez-vous d’un lieu ou d’un habitant');return}
    if(nearby.type==='npc'){
      const n=nearby.obj;openDialog(`Rencontrer ${n.name}`,`<p>${n.name} profite de la vie à Rivière-sur-Mer. Une petite conversation fait du bien !</p><div class="job-option"><div><b>Discuter avec ${n.name}</b><small>Un moment convivial · +8 moral</small></div><button class="primary" data-action="chat">SALUER</button></div>`);return;
    }
    const b=nearby.obj;
    if(b.kind==='park'){openDialog('Parc des Tilleuls',`<p>Un coin de verdure au cœur de la ville. Prenez le temps de souffler.</p><div class="job-option"><div><b>Se détendre</b><small>Repos au grand air · +18 moral, +10 énergie</small></div><button class="primary" data-action="relax">SE POSER</button></div>`);return}
    if(b.name==='Hôtel de ville'){showJobs();return}
    if(b.kind==='bank'){showBank();return}
    if(b.kind==='home'){showHousing(b);return}
    if(b.kind==='cafe'||b.kind==='shop'){
      openDialog(b.name,`<p>Bienvenue ! Faites une pause et prenez soin de vous.</p><div class="job-option"><div><b>Repas du jour</b><small>Un plat local · 18 € · +35 faim, +8 moral</small></div><button class="primary" data-action="meal">ACHETER</button></div><div class="job-option"><div><b>Café ou boisson</b><small>Énergie retrouvée · 8 € · +18 énergie</small></div><button class="primary" data-action="coffee">COMMANDER</button></div>`);return;
    }
    if(b.kind==='clinic'){openDialog('Clinique des Dunes',`<p>Les soins sont accessibles à tous les habitants.</p><div class="job-option"><div><b>Consultation</b><small>Récupérez vos forces · 35 €</small></div><button class="primary" data-action="heal">CONSULTER</button></div>`);return}
    if(b.kind==='garage'){openDialog(b.name,`<p>Les rues sont plus rapides en voiture. Vous pouvez emprunter un véhicule à proximité.</p><div class="job-option"><div><b>${state.player.inCar?'Rendre le véhicule':'Louer un vélo'}</b><small>${state.player.inCar?'Votre véhicule vous attend dehors.':'Mobilité pratique · 12 €'}</small></div><button class="primary" data-action="ride">${state.player.inCar?'DESCENDRE':'LOUER'}</button></div>`);return}
    openDialog(b.name,`<p>Bienvenue à ${b.name}. Prenez le temps de découvrir le quartier.</p><div class="job-option"><div><b>Explorer les environs</b><small>Une ville pleine de petites histoires.</small></div><button class="primary" data-action="explore">EXPLORER</button></div>`);
  }
  function showJobs() {
    const list=jobs.map((j,i)=>`<div class="job-option"><div><b>${j.icon} ${j.name}</b><small>${j.pay} € / service · ${j.place}</small></div><button class="primary" data-action="job" data-index="${i}">${state.player.job===j.name?'CHOISI':'POSTULER'}</button></div>`).join('');
    openDialog('Emploi & carrière',`<p>Choisissez un métier pour gagner votre vie. Travaillez depuis le téléphone quand vous êtes prêt·e.</p>${list}`);
  }
  function showBank() {
    openDialog('Banque Rivière',`<p>Votre argent est en sécurité. Solde bancaire : <b>${state.player.bank.toLocaleString('fr-FR')} €</b></p><div class="form-row"><input id="bank-amount" type="number" min="1" value="100" aria-label="Montant en euros"></div><div class="job-option"><div><b>Déposer</b><small>Transférer du portefeuille vers le compte.</small></div><button class="primary" data-action="deposit">DÉPOSER</button></div><div class="job-option"><div><b>Retirer</b><small>Retirer depuis votre compte bancaire.</small></div><button class="primary" data-action="withdraw">RETIRER</button></div>`);
  }
  function showHousing(building) {
    const owned=state.player.home===building.name;
    openDialog(building.name,`<p>${owned?'Votre chez-vous vous attend. Rentrez vous reposer.':'Un logement confortable dans un quartier agréable.'}</p><div class="job-option"><div><b>${owned?'Se reposer':'Louer ce logement'}</b><small>${owned?'Dormir restaure énergie, moral et hygiène.':'Loyer : 220 € / jour · première nuit offerte'}</small></div><button class="primary" data-action="housing" data-name="${building.name}">${owned?'SE REPOSER':'LOUER · 220 €'}</button></div>`);
  }
  function performWork() {
    const p=state.player;if(!p.job){toast('Choisissez d’abord un emploi dans la mairie ou le téléphone');return}
    if(p.energy<10||p.hunger<8){toast('Vous êtes épuisé·e. Mangez ou reposez-vous avant de travailler.');return}
    const j=jobs.find(x=>x.name===p.job),bonus=Math.round(j.pay*(p.mood>75?1.1:1));
    p.cash+=bonus;p.energy=clamp(p.energy-20,0,100);p.hunger=clamp(p.hunger-11,0,100);p.mood=clamp(p.mood+3,0,100);state.minutes+=90;toast(`Service terminé : +${bonus} € · énergie −20`);saveGame(true);renderApp();updateHud();
  }
  function handleAction(action,el) {
    const p=state.player;
    if(action==='job'){const j=jobs[Number(el.dataset.index)];p.job=j.name;toast(`Nouveau poste : ${j.name}`);closeDialog();updateHud();renderApp();saveGame(true)}
    if(action==='chat'){p.mood=clamp(p.mood+8,0,100);toast('La conversation vous a fait du bien !');closeDialog()}
    if(action==='relax'){p.mood=clamp(p.mood+18,0,100);p.energy=clamp(p.energy+10,0,100);toast('Une pause bien méritée 🌿');closeDialog()}
    if(action==='meal'||action==='coffee'||action==='heal'){
      const cost=action==='meal'?18:action==='coffee'?8:35;
      if(p.cash<cost){toast('Fonds insuffisants');return}
      p.cash-=cost;if(action==='meal'){p.hunger=clamp(p.hunger+35,0,100);p.mood=clamp(p.mood+8,0,100)}if(action==='coffee')p.energy=clamp(p.energy+18,0,100);if(action==='heal'){p.energy=clamp(p.energy+35,0,100);p.hunger=clamp(p.hunger+18,0,100);p.mood=clamp(p.mood+8,0,100)}
      toast(action==='meal'?'Bon appétit !':action==='coffee'?'Ça réveille !':'Vous vous sentez mieux.');closeDialog();updateHud();saveGame(true);
    }
    if(action==='deposit'||action==='withdraw'){
      const amount=Math.max(1,Math.floor(Number($('bank-amount')?.value)||0));if(action==='deposit'){if(amount>p.cash){toast('Vous n’avez pas assez d’argent liquide');return}p.cash-=amount;p.bank+=amount}else{if(amount>p.bank){toast('Solde bancaire insuffisant');return}p.bank-=amount;p.cash+=amount}toast(action==='deposit'?`Dépôt de ${amount} € effectué`:`Retrait de ${amount} € effectué`);showBank();updateHud();saveGame(true);
    }
    if(action==='housing'){
      const name=el.dataset.name;
      if(p.home===name){p.energy=clamp(p.energy+45,0,100);p.mood=clamp(p.mood+12,0,100);p.hygiene=clamp(p.hygiene+25,0,100);p.hunger=clamp(p.hunger-8,0,100);state.day++;state.minutes=7*60;toast('Bonne nuit ! Une nouvelle journée commence.');closeDialog()}
      else if(p.cash<220){toast('Il vous faut 220 € pour le premier loyer');return}
      else{p.cash-=220;p.home=name;toast(`Bienvenue chez vous : ${name}`);showHousing({name});}
      updateHud();saveGame(true);
    }
    if(action==='ride'){
      if(p.inCar){p.inCar=false;toast('Vous êtes descendu·e du véhicule.')}
      else if(p.cash<12){toast('Il vous faut 12 € pour louer un vélo.');return}
      else{p.cash-=12;p.inCar=true;toast('Vélo loué : déplacement accéléré !')}
      closeDialog();updateHud();saveGame(true);
    }
    if(action==='explore'){p.mood=clamp(p.mood+3,0,100);toast('Vous découvrez un joli coin de la ville.');closeDialog()}
  }

  function renderApp(app=state.currentApp) {
    state.currentApp=app;
    const p=state.player,content=$('phone-content');
    const headings={home:`Bonjour, ${p.name.split(' ')[0]}`,housing:'Logement',map:'Plan de la ville',work:'Emploi & revenus',bank:'Votre banque',social:'Vie sociale'};
    $('phone-title').textContent=headings[app]||'Rivière Mobile';
    if(app==='home'){
      content.innerHTML=`<div class="phone-card" style="background:#dce9d7"><h3>Une belle journée à Rivière-sur-Mer</h3><p>Votre aventure continue. Prenez soin de vous, découvrez la ville et rencontrez ses habitants.</p><div class="row"><span>Solde disponible</span><b>${p.cash.toLocaleString('fr-FR')} €</b></div></div><div class="apps-grid"><button class="app-tile" data-app="map"><span>🗺</span>Carte & GPS</button><button class="app-tile" data-app="work"><span>💼</span>Emploi</button><button class="app-tile" data-app="bank"><span>💳</span>Banque</button><button class="app-tile" data-app="housing"><span>🏠</span>Logement</button><button class="app-tile" data-app="social"><span>👋</span>Habitants</button><button class="app-tile" data-app="work"><span>＋</span>Travailler</button></div><div class="phone-card"><h3>Votre bien-être</h3><p>Énergie ${Math.floor(p.energy)}% · Faim ${Math.floor(p.hunger)}% · Moral ${Math.floor(p.mood)}% · Hygiène ${Math.floor(p.hygiene)}%</p></div>`;
    } else if(app==='housing'){
      const options=buildings.filter(b=>b.kind==='home').map(b=>`<div class="job-option"><div><b>${b.name}</b><small>${p.home===b.name?'Votre logement · loyer payé':'Logement disponible · 220 € / jour'}</small></div><button class="primary" data-action="housing" data-name="${b.name}">${p.home===b.name?'CHEZ VOUS':'VISITER'}</button></div>`).join('');
      content.innerHTML=`<div class="phone-card" style="background:#dce9d7"><h3>${p.home||'Trouvez votre chez-vous'}</h3><p>${p.home?'Votre logement vous appartient pour toute la partie. Rentrez-y pour dormir et récupérer.':'Louez un logement pour récupérer vos forces et commencer une nouvelle journée.'}</p></div>${options}`;
    } else if(app==='map'){
      const pins=buildings.map(b=>`<span style="position:absolute;left:${6+b.x/WORLD.w*88}%;top:${6+b.y/WORLD.h*81}%;font-size:8px;color:#31553b;font-weight:bold">•</span>`).join('');
      content.innerHTML=`<div class="phone-card map-card"><div class="map-road" style="left:0;top:39%;width:100%;height:9px"></div><div class="map-road" style="left:0;top:73%;width:100%;height:9px"></div><div class="map-road" style="left:23%;top:0;width:9px;height:100%"></div><div class="map-road" style="left:52%;top:0;width:9px;height:100%"></div><div class="map-road" style="left:80%;top:0;width:9px;height:100%"></div>${pins}<div class="map-you" style="left:${clamp(state.player.x/WORLD.w*100,3,97)}%;top:${clamp(state.player.y/WORLD.h*100,4,96)}%"></div></div><div class="phone-card"><h3>Rivière-sur-Mer</h3><p>Place des Tilleuls · ${buildings.length} lieux à découvrir · GPS actualisé en direct.</p><div class="row"><span>Votre position</span><b>${Math.round(state.player.x)}, ${Math.round(state.player.y)}</b></div></div><button class="primary" data-action="gps">REJOINDRE LA PLACE CENTRALE</button>`;
    } else if(app==='work'){
      const j=jobs.find(x=>x.name===p.job);
      content.innerHTML=`<div class="phone-card" style="background:#dce9d7"><h3>${p.job||'À la recherche d’un métier ?'}</h3><p>${j?`Chaque service vous rapporte environ ${j.pay} €. Votre moral peut augmenter votre salaire.`:'La mairie propose dix métiers locaux pour débuter votre carrière.'}</p>${j?`<div class="row"><span>Salaire par service</span><b>${j.pay} €</b></div>`:''}</div>${j?`<div class="phone-card"><h3>Prêt·e pour votre service ?</h3><p>Un service prend environ 90 minutes dans le jeu et consomme de l’énergie.</p><div class="row"><span>Énergie requise</span><b>10%</b></div><button data-action="work">COMMENCER UN SERVICE</button></div>`:''}<div class="phone-card"><h3>Offres d’emploi</h3><p>Rendez-vous à l’hôtel de ville pour consulter les dix offres.</p><button data-action="open-jobs">PARCOURIR LES OFFRES</button></div>`;
    } else if(app==='bank'){
      content.innerHTML=`<div class="phone-card" style="background:#dce9d7"><h3>Compte courant</h3><p>Votre épargne reste disponible quand vous en avez besoin.</p><div class="big">${p.bank.toLocaleString('fr-FR')} €</div></div><div class="phone-card"><h3>Argent liquide</h3><div class="row"><span>Dans votre portefeuille</span><b>${p.cash.toLocaleString('fr-FR')} €</b></div><p>Rendez-vous à la Banque Rivière pour déposer ou retirer de l’argent.</p><button data-action="find-bank">LOCALISER LA BANQUE</button></div>`;
    } else {
      const people=state.npcs.slice(0,12).map((n,i)=>`<div class="job-option"><div><b>${n.name}</b><small>${Math.hypot(n.x-p.x,n.y-p.y)<300?'Dans votre quartier':'Habitant·e de Rivière'}</small></div><button class="secondary" data-action="find-npc" data-index="${i}">SALUER</button></div>`).join('');
      content.innerHTML=`<div class="phone-card"><h3>Une ville vivante</h3><p>30 habitantes et habitants se promènent librement. Approchez-vous pour discuter.</p></div>${people}`;
    }
  }
  function openPhone(app='home') {renderApp(app);$('phone-shade').classList.add('open')}
  function closePhone() {$('phone-shade').classList.remove('open')}
  function findPlace(name) {
    const b=buildings.find(x=>x.name===name);if(!b)return;
    state.player.x=b.x+b.w/2;state.player.y=b.y+b.h+35;state.camera.x=state.player.x;state.camera.y=state.player.y;closePhone();toast(`GPS : ${name}`);updateHud();
  }
  function bindEvents() {
    $('interact-btn').addEventListener('click',interact);
    $('save-btn').addEventListener('click',()=>saveGame());
    $('phone-btn').addEventListener('click',()=>openPhone());$('close-phone').addEventListener('click',closePhone);
    $('dialog-close').addEventListener('click',closeDialog);
    $('dialog-shade').addEventListener('click',e=>{if(e.target===$('dialog-shade'))closeDialog()});
    $('phone-shade').addEventListener('click',e=>{if(e.target===$('phone-shade'))closePhone()});
    $('zoom-in').addEventListener('click',()=>state.zoom=clamp(state.zoom+.15,.7,1.65));$('zoom-out').addEventListener('click',()=>state.zoom=clamp(state.zoom-.15,.7,1.65));
    $('run-btn').addEventListener('click',e=>{state.player.run=!state.player.run;e.currentTarget.classList.toggle('active',state.player.run);toast(state.player.run?'Course activée':'Marche activée')});
    $('vehicle-btn').addEventListener('click',()=>{if(state.player.inCar){state.player.inCar=false;toast('Vous êtes descendu·e du véhicule.')}else{state.player.inCar=true;toast('Déplacement rapide activé 🚲')}updateHud()});
    document.querySelectorAll('.quick-nav button,.phone-tabs button').forEach(btn=>btn.addEventListener('click',()=>openPhone(btn.dataset.app)));
    $('phone-content').addEventListener('click',e=>{const app=e.target.closest('[data-app]');if(app){renderApp(app.dataset.app);return}const action=e.target.closest('[data-action]');if(action)handlePhoneAction(action.dataset.action,action)});
    $('dialog-content').addEventListener('click',e=>{const button=e.target.closest('[data-action]');if(button)handleAction(button.dataset.action,button)});
    canvas.addEventListener('pointerdown',e=>{if(e.target!==canvas)return;const r=canvas.getBoundingClientRect();input.target=screenToWorld(e.clientX-r.left,e.clientY-r.top);input.joy.x=0;input.joy.y=0});
    const joy=$('joystick'),knob=$('joy-knob');let activePointer=null;
    joy.addEventListener('pointerdown',e=>{activePointer=e.pointerId;joy.setPointerCapture(e.pointerId);joyMove(e)});
    joy.addEventListener('pointermove',e=>{if(activePointer===e.pointerId)joyMove(e)});
    joy.addEventListener('pointerup',joyEnd);joy.addEventListener('pointercancel',joyEnd);
    function joyMove(e){const r=joy.querySelector('.joy-ring').getBoundingClientRect();let x=e.clientX-(r.left+r.width/2),y=e.clientY-(r.top+r.height/2);const m=Math.hypot(x,y),max=28;if(m>max){x=x/m*max;y=y/m*max}knob.style.transform=`translate(${x}px,${y}px)`;input.joy.x=x/max;input.joy.y=y/max;input.target=null}
    function joyEnd(e){if(activePointer!==e.pointerId)return;activePointer=null;input.joy.x=0;input.joy.y=0;knob.style.transform='translate(0,0)'}
    window.addEventListener('keydown',e=>{input.keys[e.code]=true;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();if(e.code==='KeyE')interact();if(e.code==='Escape'){closePhone();closeDialog()}});
    window.addEventListener('keyup',e=>input.keys[e.code]=false);
    window.addEventListener('resize',resize);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)saveGame(true)});
    window.addEventListener('beforeunload',()=>saveGame(true));
  }
  function handlePhoneAction(action,el) {
    if(action==='work')performWork();
    if(action==='open-jobs'){closePhone();showJobs()}
    if(action==='gps')findPlace('Parc des Tilleuls');
    if(action==='find-bank')findPlace('Banque Rivière');
    if(action==='find-npc'){const n=state.npcs[Number(el.dataset.index)];state.player.x=n.x+22;state.player.y=n.y+20;state.camera.x=state.player.x;state.camera.y=state.player.y;closePhone();toast(`${n.name} n’est pas loin !`)}
    if(action==='home'){
      if(state.player.home){findPlace(state.player.home)}else{const home=buildings.find(b=>b.kind==='home');findPlace(home.name);toast('Découvrez une résidence pour louer votre premier logement.')}
    }
    if(action==='housing'){
      const name=el.dataset.name;
      if(state.player.home===name){findPlace(name);toast('Approchez de l’entrée pour rentrer chez vous.')}
      else{findPlace(name);toast(`Visitez ${name}, puis approchez-vous de l’entrée pour louer.`)}
    }
    updateHud();renderApp(state.currentApp);saveGame(true);
  }
  const input={keys:Object.create(null),joy:{x:0,y:0},target:null};
  bindEvents();resize();updateHud();
  setTimeout(()=>$('help').classList.add('gone'),6500);
  if('serviceWorker' in navigator && /^https?:$/.test(location.protocol))navigator.serviceWorker.register('./sw.js').catch(()=>{});
  requestAnimationFrame(frame);
})();
