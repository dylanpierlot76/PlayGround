
// --- BOUCLE DE JEU, COMMANDES ET MODALES ---
function mapModal(){
  const markers=buildingData.map(b=>`<button class="map-marker" data-action="map-go:${b.id}" style="left:${b.x/world.w*100}%;top:${b.y/world.h*100}%" title="${b.name}"><span>${b.label}</span></button>`).join('');
  modalOpen(`${modalHead('BELLE-RIVE · CARTE','Les lieux de la ville','Sélectionnez un lieu pour afficher son itinéraire.')}<div class="map-canvas"><div class="map-road horizontal"></div><div class="map-road vertical"></div>${markers}<div class="map-you" style="left:${player.x/world.w*100}%;top:${player.y/world.h*100}%"></div></div>${modalEnd()}`,true);
}
function phoneModal(tab='apps'){
  const tabs=`<div class="tabs"><button class="tab-btn ${tab==='apps'?'active':''}" data-action="phone-tab:apps">Applications</button><button class="tab-btn ${tab==='homes'?'active':''}" data-action="phone-tab:homes">Immobilier</button><button class="tab-btn ${tab==='contacts'?'active':''}" data-action="phone-tab:contacts">Contacts</button></div>`;
  let body='';
  if(tab==='apps') body=`<div class="phone-grid"><button class="phone-app" data-action="open-map"><span>⌖</span><small>Carte</small></button><button class="phone-app" data-action="open-journal"><span>✧</span><small>Journal</small></button><button class="phone-app" data-action="open-bank"><span>€</span><small>Banque</small></button><button class="phone-app" data-action="open-jobs"><span>▤</span><small>Emplois</small></button></div><div class="info-tile"><small>VOTRE JOURNÉE</small><strong>${state.health>70?'En pleine forme':state.health>35?'Quelques douleurs':'Besoin de soins'}</strong></div>`;
  if(tab==='homes') body=`<div class="option-list">${row('Studio des Tilleuls','Appartement meublé · quartier calme','1 050 €/mois','none',true)}${row('Loft du Port','Deux pièces · proche des ateliers','1 480 €/mois','none',true)}${row('Maison des Prés','Grand terrain · à la campagne','2 200 €/mois','none',true)}</div>`;
  if(tab==='contacts') body=`<div class="option-list">${npcs.slice(0,6).map(n=>row(n.name,n.work,n.name.split(' ')[0],'none',true)).join('')}</div>`;
  modalOpen(`${modalHead('TÉLÉPHONE',`Bonjour, ${state.name.split(' ')[0]}`,'Les services essentiels sont à portée de main.')}${tabs}${body}${modalEnd()}`);
}
function inventoryModal(){
  const items=state.inventory.map(i=>`<div class="inventory-item"><span>${i.icon}</span><div><strong>${i.name}</strong><small>Quantité : ${i.qty} · ${i.weight} kg</small></div><button class="secondary-btn" data-action="use:${i.id}" ${i.id==='keys'||i.id==='phone'?'disabled':''}>Utiliser</button></div>`).join('')||'<p class="modal-lead">Votre sac est vide.</p>';
  modalOpen(`${modalHead('SAC & INVENTAIRE','Vos affaires',`Capacité pratique : ${inventoryCount()} objets.`)}<div class="inventory-list">${items}</div>${modalEnd()}`);
}
function characterModal(){
  modalOpen(`${modalHead('PROFIL PERSONNEL','Vous êtes ${state.name}',`${state.age} ans · ${state.pronouns}`)}<div class="modal-grid"><div class="info-tile"><small>NIVEAU</small><strong>${state.level}</strong></div><div class="info-tile"><small>EXPÉRIENCE</small><strong>${state.exp} XP</strong></div></div><label class="section-label" for="profile-name">NOM DU PERSONNAGE</label><div class="form-row"><input id="profile-name" class="form-input" value="${state.name}" maxlength="30"><button class="primary-btn" data-action="profile-save">Enregistrer</button></div><div class="option-list">${row('Santé','Votre état physique',`${Math.round(state.health)} / 100`)}${row('Hygiène','Restez propre et présentable',`${Math.round(state.hygiene)} / 100`)}${row('Expérience','Progression du personnage',`${state.exp} XP`)}</div>${modalEnd()}`);
}
function journalModal(){
  const business=state.business?`<div class="journal-entry"><b>Entreprise</b><p>${state.business.name} emploie ${state.business.staff} personne(s).</p></div>`:'';
  modalOpen(`${modalHead('JOURNAL','Votre parcours à Belle-Rive','Les derniers moments importants de votre nouvelle vie.')}<div class="journal-entry"><b>${['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'][(state.day-1)%7]}</b><p>${state.job?`Vous travaillez actuellement comme ${state.job.title}.`:'Vous n’avez pas encore trouvé d’emploi stable.'}</p></div>${business}<div class="journal-entry"><b>Objectif en cours</b><p>${$('#quest-copy').textContent}</p></div>${modalEnd()}`);
}
function settingsModal(){
  modalOpen(`${modalHead('PARAMÈTRES','Préférences','Paramètres locaux de cette partie.')}<div class="option-list">${row('Sauvegarde automatique','Les progrès sont conservés sur cet appareil','Toutes les 30 s')}${row('Sauvegarde manuelle','Créer une sauvegarde maintenant','Sauver','save-manual')}${row('Nouvelle partie','Efface les données enregistrées','Réinitialiser','reset-game')}</div>${modalEnd()}`);
}
function openMapAndTrack(id){
  const b=buildingData.find(x=>x.id===id); if(!b)return;
  const dx=b.x+b.w/2-player.x,dy=b.y+b.h/2-player.y; const label=Math.abs(dx)>Math.abs(dy)?(dx>0?'à l’est':'à l’ouest'):(dy>0?'au sud':'au nord');
  modalClose(); toast(`${b.name} se trouve ${label}.`);
}

function buyItem(id,price,name,thirst=0,hunger=0,mood=0,weight=.5,icon='◉'){
  if(state.cash<price){toast('Solde insuffisant dans votre portefeuille.');return false;}state.cash-=price;addItem(id,name,1,weight,icon);state.thirst=clamp(state.thirst+thirst,0,100);state.hunger=clamp(state.hunger+hunger,0,100);state.mood=clamp(state.mood+mood,0,100);updateHud();toast(`${name} acheté pour ${money(price)}.`);saveGame();return true;
}
function applyJob(id){
  let job=jobs.find(j=>j.id===id);if(!job){const extra={ouvrier:['ouvrier','Employé·e des ateliers','Ateliers du Port',125,'✳'],eboueur:['eboueur','Agent·e municipal·e','Dépôt municipal',115,'✳'],agriculteur:['agriculteur','Aide agricole','Ferme des Prés',105,'♣'],mecanicien:['mecanicien','Aide-mécanicien·ne','Garage Martin',145,'⚙'],soignant:['soignant','Aide-soignant·e','Centre médical',155,'＋'],policier:['policier','Cadet·te de police','Commissariat',170,'⬡']}[id];if(extra)job={id:extra[0],title:extra[1],place:extra[2],pay:extra[3],icon:extra[4]};}
  if(!job)return;state.job=job;state.exp+=15;state.mission='job';updateHud();saveGame();modalOpen(`${modalHead('POSTULATION ACCEPTÉE','Bienvenue dans l’équipe',`${job.title} · ${job.place}`)}<div class="info-tile"><small>RÉMUNÉRATION</small><strong>${money(job.pay)} / mission</strong></div><div class="npc-dialogue">« Vous avez le poste. Présentez-vous à vos collègues et commencez votre première mission. »</div><div class="form-row"><button class="primary-btn" data-action="close">Commencer</button></div>${modalEnd()}`);
}

$('#modal-backdrop').addEventListener('click',e=>{if(e.target.id==='modal-backdrop')modalClose();});
$('#modal-close').addEventListener('click',modalClose);
$('#interact-btn').addEventListener('click',interact);
$('#mobile-interact').addEventListener('click',interact);
$('#map-btn').addEventListener('click',()=>mapModal());
$('#phone-btn').addEventListener('click',()=>phoneModal());
$('#profile-btn').addEventListener('click',characterModal);
$('#save-btn').addEventListener('click',()=>saveGame(true));
$('#settings-btn').addEventListener('click',settingsModal);
$('#quest-track').addEventListener('click',()=>mapModal());

document.querySelectorAll('.nav-item[data-screen]').forEach(btn=>btn.addEventListener('click',()=>{const s=btn.dataset.screen;if(s==='character')characterModal();if(s==='jobs')jobsModal();if(s==='inventory')inventoryModal();if(s==='journal')journalModal();}))

$('#modal-content').addEventListener('click',e=>{
  const btn=e.target.closest('[data-action]');if(!btn||btn.disabled)return;const a=btn.dataset.action;
  if(a==='close')modalClose();
  else if(a.startsWith('bank-tab:')){modalTab=a.split(':')[1];renderBank();}
  else if(a.startsWith('bank-transfer:')){const type=a.split(':')[1];const input=$('#bank-amount');const amount=Math.floor(Number(input?.value||0));if(amount<1)return toast('Saisissez un montant valide.');if(type==='deposit'){if(amount>state.cash)return toast('Fond insuffisant.');state.cash-=amount;state.bank+=amount;}else{if(amount>state.bank)return toast('Solde bancaire insuffisant.');state.bank-=amount;state.cash+=amount;}updateHud();saveGame();renderBank();toast('Virement effectué.');}
  else if(a.startsWith('apply:'))applyJob(a.split(':')[1]);
  else if(a.startsWith('buy:')){const id=a.split(':')[1];const products={cafe:['cafe','Café crème',4,0,3,5,.3,'☕'],toast:['toast','Tartine du matin',9,0,22,4,.35,'♧'],lunch:['lunch','Déjeuner du jour',16,0,38,8,.8,'◫'],water:['water','Bouteille d’eau',2,35,0,2,.5,'◉'],apple:['apple','Pomme du verger',3,0,18,3,.2,'●'],sandwich:['sandwich','Sandwich maison',8,0,28,5,.4,'▰'],meal:['meal','Panier du marché',12,5,35,7,.9,'▣'],veg:['veg','Cagette de légumes',7,0,24,5,2,'♣']};const p=products[id];if(p)buyItem(p[0],p[2],p[1],p[3],p[4],p[5],p[6],p[7]);}
  else if(a.startsWith('use:')){const id=a.split(':')[1];const item=state.inventory.find(i=>i.id===id);if(!item)return;if(id==='water'||id==='meal'||id==='sandwich'||id==='apple'||id==='lunch'||id==='toast'||id==='veg'){const effects={water:[35,0,2],meal:[5,35,7],sandwich:[0,28,5],apple:[0,18,3],lunch:[0,38,8],toast:[0,22,4],veg:[0,24,5]}[id];state.thirst=clamp(state.thirst+(effects?.[0]||0),0,100);state.hunger=clamp(state.hunger+(effects?.[1]||0),0,100);state.mood=clamp(state.mood+(effects?.[2]||0),0,100);removeItem(id);updateHud();toast(`${item.name} utilisé·e.`);inventoryModal();saveGame();}}
  else if(a==='home:sleep'){state.energy=100;state.minutes+=480;if(state.minutes>=1440){state.minutes%=1440;state.day++;}state.hunger=clamp(state.hunger-18,0,100);state.thirst=clamp(state.thirst-20,0,100);updateHud();saveGame();modalClose();toast('Vous avez bien dormi.');}
  else if(a==='home:shower'){state.hygiene=100;state.mood=clamp(state.mood+8,0,100);state.minutes+=35;updateHud();saveGame();homeModal();toast('Un peu plus frais, un peu plus détendu.');}
  else if(a==='home:cook'){const item=state.inventory.find(i=>['meal','sandwich','veg','apple'].includes(i.id));if(!item)return;removeItem(item.id);state.hunger=clamp(state.hunger+32,0,100);state.energy=clamp(state.energy+5,0,100);state.minutes+=25;updateHud();saveGame();homeModal();toast('Votre repas maison est prêt.');}
  else if(a==='bank-tab:main'||a.startsWith('phone-tab:')){if(a.startsWith('phone-tab:'))phoneModal(a.split(':')[1]);}
  else if(a==='open-map')mapModal();else if(a==='open-journal')journalModal();else if(a==='open-bank')bankModal();else if(a==='open-jobs')jobsModal();
  else if(a.startsWith('map-go:'))openMapAndTrack(a.split(':')[1]);
  else if(a==='phone:homes')phoneModal('homes');else if(a==='npc-ask')toast('« Regardez autour de vous : chaque quartier a ses habitudes. »');
  else if(a==='save-manual'){saveGame(true);modalClose();}else if(a==='reset-game'){localStorage.removeItem('bellerive-save');location.reload();}
  else if(a==='profile-save'){const input=$('#profile-name');if(input?.value.trim()){state.name=input.value.trim();updateHud();saveGame();characterModal();toast('Profil mis à jour.');}}
  else if(a==='license'){if(state.license)return;const cost=180;if(state.bank<cost&&state.cash<cost)return toast('Fonds insuffisants.');if(state.cash>=cost)state.cash-=cost;else{state.cash-=state.cash;state.bank-=cost-state.cash;}state.license=true;updateHud();saveGame();townModal();toast('Permis obtenu !');}
  else if(a==='business:create'){const input=$('#business-name');if(!input?.value.trim())return toast('Nommez votre entreprise.');if(state.bank<1200)return toast('Il faut 1 200 € sur votre compte.');state.bank-=1200;state.business={name:input.value.trim(),funds:300,staff:0,stock:10};updateHud();saveGame();townModal();toast('Votre entreprise est créée.');}
  else if(a==='business:stock'){if(state.cash<80)return toast('Fond insuffisant.');state.cash-=80;state.business.stock+=20;saveGame();townModal();}
  else if(a==='business:sell'){const gain=state.business.stock*3;state.business.funds+=gain;state.business.stock=0;saveGame();townModal();toast(`${money(gain)} ajoutés à la trésorerie.`);}
  else if(a==='business:hire'){if(state.cash<40)return toast('Fond insuffisant.');state.cash-=40;state.business.staff++;state.business.funds-=40;saveGame();townModal();}
  else if(a==='heal'){if(state.cash<45)return toast('Fond insuffisant.');state.cash-=45;state.health=100;state.mood=clamp(state.mood+10,0,100);state.minutes+=30;updateHud();saveGame();clinicModal();toast('Consultation terminée.');}
  else if(a==='rest'){state.energy=clamp(state.energy+25,0,100);state.health=clamp(state.health+10,0,100);state.minutes+=45;updateHud();clinicModal();}
  else if(a==='payfine'){if(state.cash+state.bank<120)return toast('Fond insuffisant.');if(state.cash>=120)state.cash-=120;else{state.bank-=120-state.cash;state.cash=0;}state.crime=0;updateHud();saveGame();policeModal();toast('Amende réglée.');}
  else if(a==='buybike'){if(state.cash<180)return toast('Fond insuffisant.');state.cash-=180;state.vehicle={name:'Vélo de ville',plate:'VÉLO',fuel:100,condition:100};saveGame();garageModal();toast('Vélo ajouté.');}
  else if(a==='buycar'){if(state.cash+state.bank<2400)return toast('Fond insuffisant.');if(state.cash>=2400)state.cash-=2400;else{state.bank-=2400-state.cash;state.cash=0;}state.vehicle={name:'Citadine urbaine',plate:'BR-'+Math.floor(100+Math.random()*899),fuel:100,condition:100};saveGame();garageModal();toast('Votre véhicule est au garage.');}
  else if(a==='fuel'&&state.vehicle){const need=Math.max(0,100-state.vehicle.fuel),cost=Math.ceil(need);if(state.cash<cost)return toast('Fond insuffisant.');state.cash-=cost;state.vehicle.fuel=100;saveGame();garageModal();}
  else if(a==='repair'&&state.vehicle){if(state.cash<85)return toast('Fond insuffisant.');state.cash-=85;state.vehicle.condition=clamp(state.vehicle.condition+35,0,100);saveGame();garageModal();}
  else if(a==='sellcar'&&state.vehicle){state.cash+=1680;state.vehicle=null;saveGame();garageModal();toast('Véhicule vendu.');}
});

window.addEventListener('keydown',e=>{if(activeModal&&e.key==='Escape'){modalClose();return;}if(['INPUT','TEXTAREA'].includes(document.activeElement?.tagName))return;const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright'].includes(k))held.add(k);if(k==='e'||k==='enter')interact();if(k==='m')mapModal();if(k==='j')journalModal();if(k==='i')inventoryModal();});
window.addEventListener('keyup',e=>held.delete(e.key.toLowerCase()));

const joy=$('#joystick'),knob=$('#joy-knob');
function setJoy(e){const r=joy.getBoundingClientRect(),t=e.touches?.[0];if(!t)return;let x=t.clientX-(r.left+r.width/2),y=t.clientY-(r.top+r.height/2);const m=r.width*.38,d=Math.hypot(x,y);if(d>m){x=x/d*m;y=y/d*m;}joystick={x:x/m,y:y/m,active:true};knob.style.transform=`translate(${x}px,${y}px)`;}
joy.addEventListener('pointerdown',e=>{joystick.active=true;joy.setPointerCapture(e.pointerId);setJoy({touches:[{clientX:e.clientX,clientY:e.clientY}]});});joy.addEventListener('pointermove',e=>{if(joystick.active)setJoy({touches:[{clientX:e.clientX,clientY:e.clientY}]});});function stopJoy(){joystick={x:0,y:0,active:false};knob.style.transform='translate(0,0)';}joy.addEventListener('pointerup',stopJoy);joy.addEventListener('pointercancel',stopJoy);

function updateGame(dt){if(activeModal)return;
  let ax=(held.has('d')||held.has('arrowright')?1:0)-(held.has('a')||held.has('arrowleft')?1:0)+joystick.x;let ay=(held.has('s')||held.has('arrowdown')?1:0)-(held.has('w')||held.has('arrowup')?1:0)+joystick.y;
  const l=Math.hypot(ax,ay);if(l>1){ax/=l;ay/=l;}if(l>.05){const speed=state.vehicle?.name==='Vélo de ville'?142:168,nx=player.x+ax*speed*dt,ny=player.y+ay*speed*dt;if(!blocked(nx,player.y))player.x=nx;if(!blocked(player.x,ny))player.y=ny;player.vx=ax;player.vy=ay;player.walk+=dt;player.dir=Math.abs(ax)>Math.abs(ay)?(ax>0?1:3):(ay>0?0:2);}else{player.vx=0;player.vy=0;}
  nearby=findNearby();updateHud();
  state.minutes+=dt*.9;state.playTime+=dt;if(state.minutes>=1440){state.minutes-=1440;state.day++;state.weatherTimer=0;}state.weatherTimer-=dt;if(state.weatherTimer<=0){const rolls=['Ensoleillé','Nuageux','Pluie','Ensoleillé','Orage'];state.weather=rolls[Math.floor(Math.random()*rolls.length)];state.weatherTimer=180+Math.random()*180;}if((state.playTime%30)<dt){state.hunger=clamp(state.hunger-.18,0,100);state.thirst=clamp(state.thirst-.28,0,100);state.energy=clamp(state.energy-.06,0,100);const low=state.hunger<15||state.thirst<15||state.health<20;state.mood=clamp(state.mood+(low?-0.3:.02),0,100);}
}
let lastSave=0;
function loop(now){const dt=Math.min((now-lastFrame)/1000,.05);lastFrame=now;elapsed+=dt;updateGame(dt);drawScene();if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('#toast').classList.remove('show');}if(now-lastSave>30000){lastSave=now;saveGame(false);}requestAnimationFrame(loop);}
updateHud();saveGame(false);requestAnimationFrame(loop);
