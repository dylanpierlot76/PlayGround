// Belle-Rive — moteur Canvas complet

const $ = (s) => document.querySelector(s);
const canvas = $('#world');
const ctx = canvas.getContext('2d');

const clamp = (v, min = 0, max = 100) => Math.max(min, Math.min(max, v));
const money = (n) => `${Math.round(n).toLocaleString('fr-FR')} €`;

const world = { w: 2400, h: 1500 };
const player = { x: 1160, y: 850, vx: 0, vy: 0, dir: 0, walk: 0 };
const held = new Set();
let joystick = { x: 0, y: 0, active: false };
let elapsed = 0;
let lastFrame = performance.now();
let toastTimer = 0;
let nearby = null;
let activeModal = false;
let modalTab = 'main';

const DEFAULT_STATE = {
  name: 'Maya Laurent', age: 28, pronouns: 'elle / elle', level: 1, exp: 0,
  cash: 450, bank: 2400, health: 100, energy: 82, hunger: 76, thirst: 68,
  hygiene: 88, mood: 82, crime: 0, license: false, day: 1, minutes: 504,
  weather: 'Ensoleillé', weatherTimer: 180, playTime: 0, job: null, mission: null,
  business: null, vehicle: null,
  inventory: [
    { id: 'keys', name: 'Clés', qty: 1, weight: 0.1, icon: '⚿' },
    { id: 'phone', name: 'Téléphone', qty: 1, weight: 0.2, icon: '▣' },
    { id: 'water', name: 'Bouteille d’eau', qty: 2, weight: 1, icon: '◉' }
  ]
};

let state = structuredClone(DEFAULT_STATE);
try {
  const saved = JSON.parse(localStorage.getItem('bellerive-save'));
  if (saved) state = { ...structuredClone(DEFAULT_STATE), ...saved };
  if (saved?.player) Object.assign(player, saved.player);
} catch (_) {}

const buildingData = [
  { id: 'home', name: 'Appartement des Tilleuls', label: 'DOM', x: 760, y: 650, w: 260, h: 220, kind: 'home', color: '#bfa98b' },
  { id: 'agency', name: 'Agence pour l’emploi', label: 'EMP', x: 1330, y: 480, w: 280, h: 210, kind: 'jobs', color: '#c9d1bc' },
  { id: 'bank', name: 'Banque du Centre', label: 'BKI', x: 1720, y: 760, w: 300, h: 220, kind: 'bank', color: '#d2c8ad' },
  { id: 'shop', name: 'Marché des Halles', label: 'MRC', x: 430, y: 980, w: 300, h: 210, kind: 'shop', color: '#d1ad82' },
  { id: 'clinic', name: 'Centre médical', label: 'MED', x: 1110, y: 1120, w: 270, h: 210, kind: 'clinic', color: '#b7cbd1' },
  { id: 'town', name: 'Maison des Métiers', label: 'ADM', x: 1800, y: 1080, w: 260, h: 190, kind: 'town', color: '#b4bca0' },
  { id: 'police', name: 'Commissariat', label: 'POL', x: 360, y: 360, w: 260, h: 190, kind: 'police', color: '#9eaeb2' },
  { id: 'garage', name: 'Garage Martin', label: 'GAR', x: 1980, y: 360, w: 250, h: 200, kind: 'garage', color: '#b89d7c' }
];

const jobs = [
  { id: 'commis', title: 'Commis·e de cuisine', place: 'Marché des Halles', pay: 125, icon: '♨' },
  { id: 'employe', title: 'Employé·e de commerce', place: 'Marché des Halles', pay: 140, icon: '▦' },
  { id: 'ouvrier', title: 'Employé·e des ateliers', place: 'Ateliers du Port', pay: 125, icon: '✳' },
  { id: 'eboueur', title: 'Agent·e municipal·e', place: 'Dépôt municipal', pay: 115, icon: '✳' },
  { id: 'agriculteur', title: 'Aide agricole', place: 'Ferme des Prés', pay: 105, icon: '♣' },
  { id: 'mecanicien', title: 'Aide-mécanicien·ne', place: 'Garage Martin', pay: 145, icon: '⚙' },
  { id: 'soignant', title: 'Aide-soignant·e', place: 'Centre médical', pay: 155, icon: '＋' },
  { id: 'policier', title: 'Cadet·te de police', place: 'Commissariat', pay: 170, icon: '⬡' }
];

const npcs = [
  { name: 'Julien Martin', work: 'Garagiste', x: 2040, y: 620, color: '#9d7049' },
  { name: 'Nora Diallo', work: 'Marchande', x: 610, y: 900, color: '#755d46' },
  { name: 'Louis Bernard', work: 'Agent bancaire', x: 1700, y: 700, color: '#5f6f78' },
  { name: 'Inès Robert', work: 'Médecin', x: 1220, y: 1050, color: '#7c5b62' },
  { name: 'Camille Roy', work: 'Conseillère emploi', x: 1490, y: 760, color: '#6d7952' },
  { name: 'Thomas Moreau', work: 'Policier', x: 520, y: 610, color: '#546980' },
  { name: 'Léa Petit', work: 'Conseillère commerciale', x: 1800, y: 850, color: '#8a6675' }
];

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(canvas.clientWidth * dpr);
  canvas.height = Math.floor(canvas.clientHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function inventoryCount() { return state.inventory.reduce((n, i) => n + i.qty, 0); }
function addItem(id, name, qty = 1, weight = 0.5, icon = '◉') {
  const found = state.inventory.find(i => i.id === id);
  if (found) found.qty += qty;
  else state.inventory.push({ id, name, qty, weight, icon });
}
function removeItem(id) {
  const found = state.inventory.find(i => i.id === id);
  if (!found) return;
  found.qty--;
  if (found.qty <= 0) state.inventory = state.inventory.filter(i => i.id !== id);
}

function saveGame(showToast = false) {
  try {
    localStorage.setItem('bellerive-save', JSON.stringify({ ...state, player: { x: player.x, y: player.y } }));
    if (showToast) toast('Partie sauvegardée sur cet appareil.');
  } catch (_) { if (showToast) toast('Impossible de sauvegarder.'); }
}

function toast(message) {
  const el = $('#toast'); el.textContent = message; el.classList.add('show'); toastTimer = 3.5;
}

function modalOpen(html, wide = false) {
  $('#modal-content').innerHTML = html;
  $('#modal').classList.toggle('modal-wide', wide);
  $('#modal-backdrop').hidden = false;
  activeModal = true;
}
function modalClose() { $('#modal-backdrop').hidden = true; activeModal = false; }
function modalHead(title, subtitle, lead) {
  return `<header class="modal-header"><small>${title}</small><h2>${subtitle}</h2><p>${lead}</p></header>`;
}
function modalEnd() { return ''; }
function row(title, subtitle, value, action = 'none', disabled = false) {
  return `<div class="option-row"><div><strong>${title}</strong><small>${subtitle}</small></div><button class="secondary-btn" ${action !== 'none' ? `data-action="${action}"` : ''} ${disabled ? 'disabled' : ''}>${value}</button></div>`;
}

function updateHud() {
  $('#cash-value').textContent = money(state.cash);
  $('#bank-value').textContent = money(state.bank);
  $('#health-val').textContent = Math.round(state.health);
  $('#energy-val').textContent = Math.round(state.energy);
  $('#hunger-val').textContent = Math.round(state.hunger);
  $('#thirst-val').textContent = Math.round(state.thirst);
  $('#health-meter').style.width = `${state.health}%`;
  $('#energy-meter').style.width = `${state.energy}%`;
  $('#hunger-meter').style.width = `${state.hunger}%`;
  $('#thirst-meter').style.width = `${state.thirst}%`;
  $('#avatar-name').textContent = state.name;
  $('#avatar-initials').textContent = state.name.split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpper;
  const h = Math.floor(state.minutes / 60) % 24;
  const m = Math.floor(state.minutes % 60);
  const days = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  $('#day-label').textContent = `${days[(state.day - 1) % 7]} · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  $('#weather').textContent = state.weather;
  $('.weather-icon').textContent = state.weather === 'Pluie' || state.weather === 'Orage' ? '☂' : state.weather === 'Nuageux' ? '☁' : '☀';
  $('#mood-label').textContent = state.mood > 70 ? 'De bonne humeur' : state.mood > 35 ? 'Calme' : 'Fatigué·e';
  if (state.job) $('#quest-title').textContent = 'Prenez votre poste';
  else if (state.exp > 0) $('#quest-title').textContent = 'Continuez votre parcours';
  else $('#quest-title').textContent = 'Prenez vos marques';
  $('#quest-copy').textContent = state.job ? `Travaillez comme ${state.job.title}.` : "Rendez-vous à l'agence pour trouver un emploi.";
}

function bankModal() {
  modalOpen(`${modalHead('BANQUE','Vos comptes','Gérez votre portefeuille et votre épargne.')}<div class="tabs"><button class="tab-btn ${modalTab === 'main' ? 'active' : ''}" data-action="bank-tab:main">Comptes</button></div><div class="modal-grid"><div class="info-tile"><small>LIQUIDITÉS</small><strong>${money(state.cash)}</strong></div><div class="info-tile"><small>COMPTE COURANT</small><strong>${money(state.bank)}</strong></div></div><label class="section-label">MONTANT DU VIREMENT</label><div class="form-row"><input id="bank-amount" class="form-input" type="number" min="1" value="100"><button class="secondary-btn" data-action="bank-transfer:deposit">Déposer</button><button class="primary-btn" data-action="bank-transfer:withdraw">Retirer</button></div>${modalEnd()}`);
}
function jobsModal() {
  const list = jobs.map(j => `<div class="option-row"><div><strong>${j.icon} ${j.title}</strong><small>${j.place} · ${money(j.pay)} / mission</small></div><button class="primary-btn" data-action="apply:${j.id}">Postuler</button></div>`).join('');
  modalOpen(`${modalHead('EMPLOIS','L’agence de l’emploi','Choisissez un métier pour commencer à gagner votre vie.')}<div class="option-list">${list}</div>${modalEnd()}`);
}
function shopModal() {
  const items = [['cafe','Café crème',4],['toast','Tartine',9],['lunch','Déjeuner',16],['water','Bouteille d’eau',2],['apple','Pomme',3],['sandwich','Sandwich',8],['meal','Plat du marché',12],['veg','Cagette de légumes',7]];
  modalOpen(`${modalHead('MARCHÉ DES HALLES','À emporter','Produits frais et repas préparés.')}<div class="option-list">${items.map(i => row(i[1], 'À consommer immédiatement', `${money(i[2])}`, `buy:${i[0]}`)).join('')}</div>${modalEnd()}`);
}
function clinicModal() {
  modalOpen(`${modalHead('CENTRE MÉDICAL','Les soins du jour','Votre santé avant tout.')}<div class="modal-grid"><div class="info-tile"><small>SANTÉ</small><strong>${Math.round(state.health)} / 100</strong></div><div class="info-tile"><small>ÉNERGIE</small><strong>${Math.round(state.energy)} / 100</strong></div></div><div class="option-list">${row('Consultation complète','Rétablit la santé','45 €','heal')}${row('Repos médical','Récupération rapide','Gratuit','rest')}</div>${modalEnd()}`);
}
function policeModal() {
  modalOpen(`${modalHead('COMMISSARIAT','Justice locale','Solde des affaires municipales.')}<div class="info-tile"><small>AMENDE EN ATTENTE</small><strong>${state.crime ? money(state.crime) : 'Aucune'}</strong></div><div class="option-list">${row('Régler une amende','Apure le dossier municipal','120 €','payfine',state.crime <= 0)}</div>${modalEnd()}`);
}
function garageModal() {
  const has = !!state.vehicle;
  modalOpen(`${modalHead('GARAGE MARTIN','Votre garage','Achetez, entretenez ou revendiez un véhicule.')}${has ? `<div class="vehicle-card"><strong>${state.vehicle.name}</strong><small>${state.vehicle.plate} · Carburant ${state.vehicle.fuel}% · État ${state.vehicle.condition}%</small></div><div class="option-list">${row('Faire le plein','Réservoir complet','Faire le plein','fuel')}${row('Révision','Restaure l’état','85 €','repair')}${row('Reprendre le véhicule','Vente au garage','1 680 €','sellcar')}</div>` : `<div class="option-list">${row('Vélo de ville','Transport économique','180 €','buybike')}${row('Citadine urbaine','Voiture compacte','2 400 €','buycar')}</div>`}${modalEnd()}`);
}
function homeModal() {
  modalOpen(`${modalHead('APPARTEMENT','Votre intérieur','Un lieu calme pour dormir, cuisiner et récupérer.')}<div class="modal-grid"><div class="info-tile"><small>ÉNERGIE</small><strong>${Math.round(state.energy)} / 100</strong></div><div class="info-tile"><small>HYGIÈNE</small><strong>${Math.round(state.hygiene)} / 100</strong></div></div><div class="option-list">${row('Dormir','Avancez jusqu’au lendemain','8 h','home:sleep')}${row('Prendre une douche','Récupérez votre propreté','35 min','home:shower')}${row('Cuisiner','Utilise un ingrédient du sac','25 min','home:cook')}</div>${modalEnd()}`);
}
function townModal() {
  modalOpen(`${modalHead('MAISON DES MÉTIERS','Services municipaux','Permis, entreprise et formalités.')}<div class="option-list">${row('Permis de conduire','Autorisation de conduire','180 €','license',state.license)}</div><label class="section-label">CRÉER UNE ENTREPRISE</label><div class="form-row"><input id="business-name" class="form-input" placeholder="Nom de l’entreprise"><button class="primary-btn" data-action="business:create">Créer · 1 200 €</button></div>${state.business ? `<div class="option-list">${row(state.business.name,'Entreprise locale',`${state.business.funds} €`)}${row('Acheter du stock','Ajouter 20 unités','80 €','business:stock')}${row('Vendre le stock','Encaissement immédiat','Vendre','business:sell')}${row('Recruter','Engage une personne','40 €','business:hire')}</div>` : ''}${modalEnd()}`);
}

function blocked(x, y) {
  if (x < 35 || y < 35 || x > world.w - 35 || y > world.h - 35) return true;
  for (const b of buildingData) {
    if (x > b.x - 22 && x < b.x + b.w + 22 && y > b.y - 22 && y < b.y + b.h + 22) return true;
  }
  return false;
}
function findNearby() {
  for (const b of buildingData) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    if (Math.hypot(player.x - cx, player.y - cy) < 190) return { type: 'building', value: b };
  }
  for (const npc of npcs) {
    if (Math.hypot(player.x - npc.x, player.y - npc.y) < 80) return { type: 'npc', value: npc };
  }
  return null;
}
function interact() {
  if (!nearby) { toast('Approchez-vous d’un lieu ou d’une personne.'); return; }
  if (nearby.type === 'npc') {
    modalOpen(`${modalHead('RENCONTRE',nearby.value.name,nearby.value.work)}<div class="npc-dialogue">« Bonjour. Belle-Rive est une ville tranquille, mais chaque quartier a ses histoires. »</div><div class="form-row"><button class="primary-btn" data-action="npc-ask">Échanger</button></div>${modalEnd()}`);
    return;
  }
  const b = nearby.value;
  if (b.kind === 'home') homeModal();
  else if (b.kind === 'jobs') jobsModal();
  else if (b.kind === 'bank') bankModal();
  else if (b.kind === 'shop') shopModal();
  else if (b.kind === 'clinic') clinicModal();
  else if (b.kind === 'town') townModal();
  else if (b.kind === 'police') policeModal();
  else if (b.kind === 'garage') garageModal();
}

function camera() {
  const vw = canvas.clientWidth, vh = canvas.clientHeight;
  return { x: clamp(player.x - vw / 2, 0, Math.max(0, world.w - vw)), y: clamp(player.y - vh / 2, 0, Math.max(0, world.h - vh)) };
}

function drawBuilding(b, cam) {
  const x = b.x - cam.x, y = b.y - cam.y;
  ctx.fillStyle = 'rgba(31,48,40,.25)'; ctx.fillRect(x + 18, y + 20, b.w, b.h);
  ctx.fillStyle = b.color; ctx.fillRect(x, y, b.w, b.h);
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x, y, b.w, 18);
  ctx.fillStyle = '#4e5548'; ctx.fillRect(x + 20, y + 52, b.w - 40, 8);
  ctx.fillStyle = '#23342e';
  for (let wx = x + 28; wx < x + b.w - 24; wx += 68) ctx.fillRect(wx, y + 86, 38, 42);
  ctx.fillStyle = '#eee8d3'; ctx.fillRect(x + b.w/2 - 28, y + b.h - 58, 56, 58);
  ctx.fillStyle = '#415148'; ctx.fillRect(x + b.w/2 - 18, y + b.h - 48, 36, 48);
  ctx.font = '800 11px DM Sans'; ctx.textAlign = 'center'; ctx.fillStyle = '#26372f'; ctx.fillText(b.label, x + b.w/2, y + 42);
}

function drawNpc(n, cam) {
  const x = n.x - cam.x, y = n.y - cam.y;
  ctx.fillStyle = 'rgba(24,35,29,.28)'; ctx.beginPath(); ctx.ellipse(x, y + 18, 14, 6, 0, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = n.color; ctx.beginPath(); ctx.arc(x, y - 8, 9, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#34251d'; ctx.beginPath(); ctx.arc(x, y - 12, 8, Math.PI, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#d5c6b1'; ctx.fillRect(x - 8, y + 2, 16, 23);
}

function drawScene() {
  const vw = canvas.clientWidth, vh = canvas.clientHeight;
  const cam = camera();
  ctx.clearRect(0, 0, vw, vh);
  ctx.fillStyle = state.weather === 'Orage' ? '#52645a' : state.weather === 'Nuageux' ? '#81957e' : state.weather === 'Pluie' ? '#6f8179' : '#7e9c74';
  ctx.fillRect(0, 0, vw, vh);
  ctx.fillStyle = '#728d67';
  for (let y = -cam.y % 80; y < vh; y += 80) for (let x = -cam.x % 80; x < vw; x += 80) { ctx.fillRect(x + 28, y + 25, 3, 18); ctx.fillRect(x + 34, y + 31, 17, 3); }
  ctx.fillStyle = '#aaa58f';
  ctx.fillRect(300 - cam.x, 0, 150, world.h - cam.y); ctx.fillRect(0, 720 - cam.y, world.w - cam.x, 150);
  ctx.fillRect(1200 - cam.x, 0, 150, world.h - cam.y); ctx.fillRect(0, 1050 - cam.y, world.w - cam.x, 150);
  ctx.fillStyle = '#c2bda7';
  ctx.fillRect(326 - cam.x, 0, 98, world.h - cam.y); ctx.fillRect(1226 - cam.x, 0, 98, world.h - cam.y); ctx.fillRect(0, 746 - cam.y, world.w - cam.x, 98);
  ctx.fillRect(0, 1076 - cam.y, world.w - cam.x, 98);
  // Parc central
  ctx.fillStyle = '#5f835d'; ctx.fillRect(880-cam.x, 180-cam.y, 260, 260);
  ctx.fillStyle = '#88a878'; ctx.fillRect(900-cam.x, 200-cam.y, 220, 220);
  ctx.fillStyle = '#5d4532'; for (let i=0;i<5;i++){const tx=920+i*42-cam.x,ty=230+(i%2)*75-cam.y;ctx.beginPath();ctx.arc(tx,ty,20,0,Math.PI*2);ctx.fill();}
  buildingData.forEach(b => drawBuilding(b, cam));
  npcs.forEach(n => drawNpc(n, cam));

  const px = player.x - cam.x, py = player.y - cam.y;
  ctx.fillStyle = 'rgba(18,28,23,.3)'; ctx.beginPath(); ctx.ellipse(px, py + 16, 16, 7, 0, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#d7b4a0'; ctx.beginPath(); ctx.arc(px, py - 9, 10, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#30271f'; ctx.beginPath(); ctx.arc(px, py - 13, 9, Math.PI, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#7a9d66'; ctx.fillRect(px - 10, py + 1, 20, 25);
  ctx.fillStyle = '#3a4741'; ctx.fillRect(px - 9, py + 24, 7, 10); ctx.fillRect(px + 2, py + 24, 7, 10);

  if (state.vehicle) { ctx.strokeStyle = '#dfe2c9'; ctx.lineWidth = 4; ctx.strokeRect(px - 19, py - 13, 38, 38); }
  if (nearby) {
    $('#interaction').hidden = false;
    $('#interaction-label').textContent = nearby.type === 'npc' ? nearby.value.name : nearby.value.name;
  } else $('#interaction').hidden = true;

  if (state.weather === 'Pluie' || state.weather === 'Orage') {
    ctx.strokeStyle = 'rgba(210,225,228,.35)'; ctx.lineWidth = 1;
    for (let i=0;i<70;i++){const rx=(i*137+elapsed*180)%vw,ry=(i*83+elapsed*260)%vh;ctx.beginPath();ctx.moveTo(rx,ry);ctx.lineTo(rx-5,ry+12);ctx.stroke();}
  }
}

// --- MODALES ET BOUCLE DE JEU ---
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
  let job=jobs.find(j=>j.id===id);if(!job)return;state.job=job;state.exp+=15;state.mission='job';updateHud();saveGame();modalOpen(`${modalHead('POSTULATION ACCEPTÉE','Bienvenue dans l’équipe',`${job.title} · ${job.place}`)}<div class="info-tile"><small>RÉMUNÉRATION</small><strong>${money(job.pay)} / mission</strong></div><div class="npc-dialogue">« Vous avez le poste. Présentez-vous à vos collègues et commencez votre première mission. »</div><div class="form-row"><button class="primary-btn" data-action="close">Commencer</button></div>${modalEnd()}`);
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
  else if(a.startsWith('bank-tab:')){modalTab=a.split(':')[1];renderBank?.();}
  else if(a.startsWith('bank-transfer:')){const type=a.split(':')[1];const input=$('#bank-amount');const amount=Math.floor(Number(input?.value||0));if(amount<1)return toast('Saisissez un montant valide.');if(type==='deposit'){if(amount>state.cash)return toast('Fond insuffisant.');state.cash-=amount;state.bank+=amount;}else{if(amount>state.bank)return toast('Solde bancaire insuffisant.');state.bank-=amount;state.cash+=amount;}updateHud();saveGame();bankModal();toast('Virement effectué.');}
  else if(a.startsWith('apply:'))applyJob(a.split(':')[1]);
  else if(a.startsWith('buy:')){const id=a.split(':')[1];const products={cafe:['cafe','Café crème',4,0,3,5,.3,'☕'],toast:['toast','Tartine du matin',9,0,22,4,.35,'♧'],lunch:['lunch','Déjeuner du jour',16,0,38,8,.8,'◫'],water:['water','Bouteille d’eau',2,35,0,2,.5,'◉'],apple:['apple','Pomme du verger',3,0,18,3,.2,'●'],sandwich:['sandwich','Sandwich maison',8,0,28,5,.4,'▰'],meal:['meal','Panier du marché',12,5,35,7,.9,'▣'],veg:['veg','Cagette de légumes',7,0,24,5,2,'♣']};const p=products[id];if(p)buyItem(p[0],p[2],p[1],p[3],p[4],p[5],p[6],p[7]);}
  else if(a.startsWith('use:')){const id=a.split(':')[1];const item=state.inventory.find(i=>i.id===id);if(!item)return;const effects={water:[35,0,2],meal:[5,35,7],sandwich:[0,28,5],apple:[0,18,3],lunch:[0,38,8],toast:[0,22,4],veg:[0,24,5]}[id];if(effects){state.thirst=clamp(state.thirst+(effects[0]||0));state.hunger=clamp(state.hunger+(effects[1]||0));state.mood=clamp(state.mood+(effects[2]||0));removeItem(id);updateHud();toast(`${item.name} utilisé·e.`);inventoryModal();saveGame();}}
  else if(a==='home:sleep'){state.energy=100;state.minutes+=480;if(state.minutes>=1440){state.minutes%=1440;state.day++;}state.hunger=clamp(state.hunger-18);state.thirst=clamp(state.thirst-20);updateHud();saveGame();modalClose();toast('Vous avez bien dormi.');}
  else if(a==='home:shower'){state.hygiene=100;state.mood=clamp(state.mood+8);state.minutes+=35;updateHud();saveGame();homeModal();toast('Un peu plus frais, un peu plus détendu.');}
  else if(a==='home:cook'){const item=state.inventory.find(i=>['meal','sandwich','veg','apple'].includes(i.id));if(!item)return toast('Aucun ingrédient disponible.');removeItem(item.id);state.hunger=clamp(state.hunger+32);state.energy=clamp(state.energy+5);state.minutes+=25;updateHud();saveGame();homeModal();toast('Votre repas maison est prêt.');}
  else if(a==='phone-tab:apps'||a==='phone-tab:homes'||a==='phone-tab:contacts')phoneModal(a.split(':')[1]);
  else if(a==='open-map')mapModal();else if(a==='open-journal')journalModal();else if(a==='open-bank')bankModal();else if(a==='open-jobs')jobsModal();
  else if(a.startsWith('map-go:'))openMapAndTrack(a.split(':')[1]);
  else if(a==='npc-ask')toast('« Regardez autour de vous : chaque quartier a ses habitudes. »');
  else if(a==='save-manual'){saveGame(true);modalClose();}else if(a==='reset-game'){localStorage.removeItem('bellerive-save');location.reload();}
  else if(a==='profile-save'){const input=$('#profile-name');if(input?.value.trim()){state.name=input.value.trim();updateHud();saveGame();characterModal();toast('Profil mis à jour.');}}
  else if(a==='license'){if(state.license)return;const cost=180;if(state.bank<cost&&state.cash<cost)return toast('Fonds insuffisants.');if(state.cash>=cost)state.cash-=cost;else{state.cash=0;state.bank-=cost-state.cash;}state.license=true;updateHud();saveGame();townModal();toast('Permis obtenu !');}
  else if(a==='business:create'){const input=$('#business-name');if(!input?.value.trim())return toast('Nommez votre entreprise.');if(state.bank<1200)return toast('Il faut 1 200 € sur votre compte.');state.bank-=1200;state.business={name:input.value.trim(),funds:300,staff:0,stock:10};updateHud();saveGame();townModal();toast('Votre entreprise est créée.');}
  else if(a==='business:stock'){if(state.cash<80)return toast('Fond insuffisant.');state.cash-=80;state.business.stock+=20;saveGame();townModal();}
  else if(a==='business:sell'){const gain=state.business.stock*3;state.business.funds+=gain;state.business.stock=0;saveGame();townModal();toast(`${money(gain)} ajoutés à la trésorerie.`);}
  else if(a==='business:hire'){if(state.cash<40)return toast('Fond insuffisant.');state.cash-=40;state.business.staff++;state.business.funds-=40;saveGame();townModal();}
  else if(a==='heal'){if(state.cash<45)return toast('Fond insuffisant.');state.cash-=45;state.health=100;state.mood=clamp(state.mood+10);state.minutes+=30;updateHud();saveGame();clinicModal();toast('Consultation terminée.');}
  else if(a==='rest'){state.energy=clamp(state.energy+25);state.health=clamp(state.health+10);state.minutes+=45;updateHud();clinicModal();}
  else if(a==='payfine'){if(state.cash+state.bank<120)return toast('Fond insuffisant.');if(state.cash>=120)state.cash-=120;else{state.bank-=120-state.cash;state.cash=0;}state.crime=0;updateHud();saveGame();policeModal();toast('Amende réglée.');}
  else if(a==='buybike'){if(state.cash<180)return toast('Fond insuffisant.');state.cash-=180;state.vehicle={name:'Vélo de ville',plate:'VÉLO',fuel:100,condition:100};saveGame();garageModal();toast('Vélo ajouté.');}
  else if(a==='buycar'){if(state.cash+state.bank<2400)return toast('Fond insuffisant.');if(state.cash>=2400)state.cash-=2400;else{state.bank-=2400-state.cash;state.cash=0;}state.vehicle={name:'Citadine urbaine',plate:'BR-'+Math.floor(100+Math.random()*899),fuel:100,condition:100};saveGame();garageModal();toast('Votre véhicule est au garage.');}
  else if(a==='fuel'&&state.vehicle){const need=Math.max(0,100-state.vehicle.fuel),cost=Math.ceil(need);if(state.cash<cost)return toast('Fond insuffisant.');state.cash-=cost;state.vehicle.fuel=100;saveGame();garageModal();}
  else if(a==='repair'&&state.vehicle){if(state.cash<85)return toast('Fond insuffisant.');state.cash-=85;state.vehicle.condition=clamp(state.vehicle.condition+35);saveGame();garageModal();}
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
  state.minutes+=dt*.9;state.playTime+=dt;if(state.minutes>=1440){state.minutes-=1440;state.day++;state.weatherTimer=0;}state.weatherTimer-=dt;if(state.weatherTimer<=0){const rolls=['Ensoleillé','Nuageux','Pluie','Ensoleillé','Orage'];state.weather=rolls[Math.floor(Math.random()*rolls.length)];state.weatherTimer=180+Math.random()*180;}if((state.playTime%30)<dt){state.hunger=clamp(state.hunger-.18);state.thirst=clamp(state.thirst-.28);state.energy=clamp(state.energy-.06);const low=state.hunger<15||state.thirst<15||state.health<20;state.mood=clamp(state.mood+(low?-0.3:.02));}
}
let lastSave=0;
function loop(now){const dt=Math.min((now-lastFrame)/1000,.05);lastFrame=now;elapsed+=dt;updateGame(dt);drawScene();if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('#toast').classList.remove('show');}if(now-lastSave>30000){lastSave=now;saveGame(false);}requestAnimationFrame(loop);}
updateHud();saveGame(false);requestAnimationFrame(loop);
