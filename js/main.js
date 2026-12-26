// REAL LIFE RP — Nova-Vie : boucle principale, contrôles, HUD, téléphone, intérieurs, missions, dialogues
import {
  WORLD, BUILDINGS, BUILDING_BY_ID, JOBS, JOB_BY_ID, JOB_CATEGORIES, CERTS, CERT_BY_ID,
  PROPERTIES, PROPERTY_BY_ID, BUSINESS_TYPES, STOCKS, TRAVEL, LOAN_OFFERS, VEHICLE_MODELS,
  MENU_ITEMS, SHOP_ITEMS, DIALOGUE_LINES, HAIR_COLORS, SKIN_TONES, SHIRT_COLORS, PANTS_COLORS,
  OUTDOOR_SPOTS,
} from './data.js';
import {
  OBJECTIVES, pick, clamp, fmtMoney, gameDate, weatherInfo, notify, getJob, jobSalary, addXp,
  completeObjective, currentObjective, getNpcById, npcFullName, getRelationship, relationshipLabel,
  getNpcEmotion, newGame, updateNpcSimulation, advanceTime, sleepAtHome, updateAmbientVehicles,
  addSocialPost, likePost, sendMessage, processPendingReplies, saveGame, loadGame, hasSave, resetSave,
  businessType,
} from './sim.js';
import {
  initWorld, findPath, resolveMove, isBlockedAt, isOnRoadAt, getDistrictAt, renderWorld, drawMinimap,
} from './world.js';
import { drawAvatar, drawInterior } from './art.js';

/* ================= HELPERS ================= */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const MIN_PER_SEC = 0.9;
const WALK_SPEED = 172, RUN_SPEED = 262;
const CONSUMABLES = {
  sandwich: { name: 'Sandwich', icon: '🥪', hunger: 32, thirst: 4 },
  eau: { name: 'Bouteille d’eau', icon: '💧', thirst: 28 },
  cafe: { name: 'Café', icon: '☕', thirst: 16, energy: 8 },
  fruits: { name: 'Fruits', icon: '🍎', hunger: 22, thirst: 10, mood: 3 },
};
const HAIR_STYLES = ['short', 'long', 'bun', 'cap'];
const SKILL_NAMES = { charisme: 'Charisme', forme: 'Forme', cuisine: 'Cuisine', mecanique: 'Mécanique', finance: 'Finance', informatique: 'Informatique', conduite: 'Conduite', sante: 'Santé' };
const WEEKDAY_SHORT = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const PHONE_APPS = [
  { id: 'bank', name: 'Banque', icon: '🏦', bg: 'linear-gradient(135deg,#10b981,#0f766e)' },
  { id: 'jobs', name: 'Emplois', icon: '💼', bg: 'linear-gradient(135deg,#f59e0b,#d97706)' },
  { id: 'immo', name: 'Immobilier', icon: '🏠', bg: 'linear-gradient(135deg,#3b82f6,#1d4ed8)' },
  { id: 'vehicles', name: 'Véhicules', icon: '🚗', bg: 'linear-gradient(135deg,#ef4444,#b91c1c)' },
  { id: 'business', name: 'Business', icon: '🏪', bg: 'linear-gradient(135deg,#8b5cf6,#6d28d9)' },
  { id: 'stocks', name: 'Bourse', icon: '📈', bg: 'linear-gradient(135deg,#14b8a6,#0f766e)' },
  { id: 'messages', name: 'Messages', icon: '💬', bg: 'linear-gradient(135deg,#22c55e,#15803d)', badge: 'messages' },
  { id: 'contacts', name: 'Contacts', icon: '👥', bg: 'linear-gradient(135deg,#ec4899,#be185d)' },
  { id: 'social', name: 'NovaBook', icon: '🌐', bg: 'linear-gradient(135deg,#0ea5e9,#2563eb)' },
  { id: 'map', name: 'Carte', icon: '🗺️', bg: 'linear-gradient(135deg,#64748b,#334155)' },
  { id: 'calendar', name: 'Agenda', icon: '📅', bg: 'linear-gradient(135deg,#f97316,#c2410c)' },
  { id: 'profile', name: 'Profil', icon: '👤', bg: 'linear-gradient(135deg,#06b6d4,#0e7490)' },
  { id: 'settings', name: 'Réglages', icon: '⚙️', bg: 'linear-gradient(135deg,#475569,#1e293b)' },
];
const DOCK_APPS = ['messages', 'map', 'bank', 'jobs'];
const APP_BY_ID = Object.fromEntries(PHONE_APPS.map(a => [a.id, a]));

function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); }
function initials(name) { return String(name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0] ? w[0].toUpperCase() : '').join('') || '?'; }
function avatarColor(seed) { const h = hashStr(String(seed)) % 360; return `linear-gradient(135deg,hsl(${h},62%,48%),hsl(${(h + 40) % 360},64%,34%))`; }
function shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
function fmtTimer(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
function freeSpot(x, y, radius = 16) {
  const offsets = [[0, 0], [34, 0], [-34, 0], [0, 34], [0, -34], [30, 30], [-30, 30], [30, -30], [-30, -30], [60, 0], [-60, 0], [0, 60], [0, -60], [90, 40], [-90, -40]];
  for (const [ox, oy] of offsets) {
    const nx = clampN(x + ox, 40, WORLD.w - 40), ny = clampN(y + oy, 40, WORLD.h - 40);
    if (!isBlockedAt(nx, ny, radius)) return { x: nx, y: ny };
  }
  return { x: clampN(x, 40, WORLD.w - 40), y: clampN(y, 40, WORLD.h - 40) };
}

/* ================= ÉTAT GLOBAL / VUE ================= */
let state = null;
const view = { w: 0, h: 0, dpr: 1, zoom: 0.9, camX: 1180, camY: 985 };
const input = { jx: 0, jy: 0, run: false };
const keys = new Set();
const phoneView = { app: 'home', params: {} };
const selectedSwatches = { skin: SKIN_TONES[1], hair: HAIR_COLORS[0], shirt: SHIRT_COLORS[0], pants: PANTS_COLORS[0] };
let confirmCb = null, currentCtx = null, missionInterval = null, missionTickAt = 0;
let lastFrame = performance.now(), lastHudAt = 0, lastMapAt = 0, lastSaveAt = 0, lastContextAt = 0;
let joystickPointer = null, pinchState = null, saveFlashTimer = null;
let overlayPreviewInterior = false;

const canvas = $('game');
const ctx = canvas.getContext('2d');
const interiorCanvas = $('interiorCanvas');
const interiorCtx = interiorCanvas.getContext('2d');

function defaultZoom() { return view.w < 640 ? 0.78 : view.w < 1000 ? 0.88 : 1.0; }
function resizeCanvas() {
  const q = state?.settings?.quality || 'auto';
  const dpr = q === 'eco' ? 1 : Math.min(window.devicePixelRatio || 1, q === 'high' ? 3 : 2);
  const w = window.innerWidth, h = window.innerHeight;
  if (view.w === w && view.h === h && view.dpr === dpr) return;
  const first = !view.w;
  view.w = w; view.h = h; view.dpr = dpr;
  canvas.width = Math.max(1, Math.round(w * dpr)); canvas.height = Math.max(1, Math.round(h * dpr));
  if (first) view.zoom = defaultZoom();
  $('rotateHint').classList.toggle('hidden', !(w > h && h < 520 && state?.started));
}

/* ================= TOASTS / NOTICES ================= */
function showToast({ icon = 'ℹ️', title = '', text = '', type = 'info' }) {
  playTone(type);
  const box = $('toasts'); if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast ' + (type || 'info');
  el.innerHTML = `<span class="t-icon">${esc(icon)}</span><div><b>${esc(title)}</b>${text ? `<small>${esc(text)}</small>` : ''}</div>`;
  box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 340); }, 3900);
}
function processNotices() {
  if (!state?.notices?.length) return;
  const list = state.notices.splice(0, state.notices.length);
  for (const n of list) showToast(n);
}

/* ================= CONFIRMATION ================= */
function showConfirm(icon, title, text, onOk, okLabel = 'Confirmer') {
  $('confirmIcon').textContent = icon; $('confirmTitle').textContent = title; $('confirmText').textContent = text;
  $('confirmOk').textContent = okLabel; confirmCb = onOk;
  $('confirmOverlay').classList.remove('hidden');
}
function hideConfirm() { $('confirmOverlay').classList.add('hidden'); confirmCb = null; }

/* ================= SAUVEGARDE ================= */
function flashSave() {
  const el = $('saveIndicator'); if (!el) return;
  el.classList.add('saving'); $('saveText').textContent = 'Sauvegarde…';
  clearTimeout(saveFlashTimer);
  saveFlashTimer = setTimeout(() => { el.classList.remove('saving'); $('saveText').textContent = 'Sauvegarde auto'; }, 700);
}
function persist(show = false) {
  if (!state || !state.started) return;
  const ok = saveGame(state); lastSaveAt = performance.now();
  if (show) { if (ok) flashSave(); else showToast({ icon: '⚠️', title: 'Sauvegarde impossible', text: 'Stockage local indisponible.', type: 'warn' }); }
}
function payAmount(amount, label = 'Paiement', preferCash = false) {
  const p = state.player; amount = Math.round(amount * 100) / 100; if (amount <= 0) return true;
  if (p.bank + p.cash < amount - 0.001) return false;
  if (preferCash && p.cash >= amount) p.cash -= amount;
  else if (p.bank >= amount) p.bank -= amount;
  else { const rest = amount - p.bank; p.bank = 0; p.cash = Math.max(0, Math.round((p.cash - rest) * 100) / 100); }
  p.transactions.unshift({ label, amount: -amount, day: gameDate(state.clock).day, clock: state.clock });
  if (p.transactions.length > 70) p.transactions.length = 70;
  return true;
}
function receiveAmount(amount, label = 'Crédit') {
  const p = state.player; amount = Math.round(amount * 100) / 100; p.bank = Math.round((p.bank + amount) * 100) / 100;
  p.transactions.unshift({ label, amount, day: gameDate(state.clock).day, clock: state.clock });
  if (p.transactions.length > 70) p.transactions.length = 70;
}
function applyNeeds(o) {
  const n = state.player.needs;
  for (const k of ['hunger', 'thirst', 'energy', 'hygiene', 'mood', 'health']) if (o[k]) n[k] = clamp(n[k] + o[k]);
}

/* ================= AVATAR / DÉMARRAGE ================= */
function refreshAvatar() {
  if (!state) return;
  const c = $('avatarCanvas'); if (c) drawAvatar(c.getContext('2d'), state.player.appearance, 96);
}
function updateStartLabels() {
  const saved = hasSave();
  $('btnPlayLabel').textContent = saved ? 'Continuer' : 'Jouer';
  $('btnPlaySub').textContent = saved ? 'Reprendre votre vie à Nova-Vie' : 'Commencer votre vie à Nova-Vie';
}
function showStartScreen() {
  $('hud').classList.add('hidden'); $('startScreen').classList.remove('hidden', 'closing');
  updateStartLabels();
}
function hideAllOverlays() {
  for (const id of ['phoneOverlay', 'interiorOverlay', 'dialogueOverlay', 'menuOverlay', 'createOverlay', 'confirmOverlay']) $(id).classList.add('hidden');
  hideMissionOverlay(); clearInterval(missionInterval); missionInterval = null;
}
function beginGame(s) {
  state = s; state.started = true; initWorld(); clearInterval(missionInterval); missionInterval = null;
  hideAllOverlays();
  state.phone = { open: false, app: 'home' }; phoneView.app = 'home'; phoneView.params = {};
  keys.clear(); input.jx = 0; input.jy = 0; input.run = false;
  $('runBtn')?.classList.remove('active'); const jk = $('joystickKnob'); if (jk) jk.style.transform = 'translate(0,0)';
  view.camX = state.player.x; view.camY = state.player.y; view.zoom = defaultZoom();
  lastFrame = performance.now();
  $('startScreen').classList.add('closing');
  setTimeout(() => { if (state?.started) $('startScreen').classList.add('hidden'); }, 460);
  $('hud').classList.remove('hidden');
  $('rotateHint').classList.toggle('hidden', !(window.innerWidth > window.innerHeight && window.innerHeight < 520));
  resizeCanvas();
  refreshAvatar(); updateHud(true); persist(); renderPhone();
}
function returnToTitle() {
  if (!state) return;
  persist(); clearInterval(missionInterval); missionInterval = null;
  hideAllOverlays(); state.started = false; state.phone.open = false;
  showStartScreen();
}
function resetToNewPreview() {
  clearInterval(missionInterval); missionInterval = null; hideAllOverlays(); resetSave();
  state = newGame({}); state.started = false; state.phone.open = false;
  view.camX = state.player.x; view.camY = state.player.y; view.zoom = defaultZoom();
  showStartScreen(); refreshAvatar();
}
function buildSwatches() {
  const groups = [['swatchSkin', 'skin', SKIN_TONES], ['swatchHair', 'hair', HAIR_COLORS], ['swatchShirt', 'shirt', SHIRT_COLORS], ['swatchPants', 'pants', PANTS_COLORS]];
  for (const [elId, key, colors] of groups) {
    const box = $(elId); if (!box) continue;
    box.innerHTML = colors.map(c => `<button class="swatch${selectedSwatches[key] === c ? ' active' : ''}" data-skey="${key}" data-color="${c}" style="background:${c}" aria-label="${key}"></button>`).join('');
  }
}
function updateCreatePreview() {
  const first = $('createFirst').value.trim() || 'Alex', last = $('createLast').value.trim() || 'Moreau';
  $('createPreviewName').textContent = `${first} ${last}`;
  const c = $('createAvatar'); if (!c) return;
  drawAvatar(c.getContext('2d'), { skin: selectedSwatches.skin, hair: selectedSwatches.hair, hairStyle: 'short', shirt: selectedSwatches.shirt, pants: selectedSwatches.pants }, 240);
  $('createStart').querySelector('small').textContent = `${first} ${last} · Livreur · 2 100 €`;
}
function openCreate() {
  buildSwatches(); updateCreatePreview(); $('createOverlay').classList.remove('hidden');
}

/* ================= HUD / CONTEXTE ================= */
function updateHud(force = false) {
  if (!state) return;
  const p = state.player, d = gameDate(state.clock), w = weatherInfo(state.weather.type), job = getJob(state);
  const distName = getDistrictAt(p.x, p.y).name;
  $('hudName').textContent = `${p.firstName} ${p.lastName}`;
  $('hudLevel').textContent = `Niv. ${p.level}`;
  $('hudJob').textContent = job ? `${job.title} · ${BUILDING_BY_ID[job.employer].name}` : 'Sans emploi';
  $('hudMoney').textContent = fmtMoney(p.bank + p.cash);
  $('hudCash').textContent = `dont ${fmtMoney(p.cash)} espèces`;
  for (const [id, key] of [['needEnergy', 'energy'], ['needHunger', 'hunger'], ['needThirst', 'thirst'], ['needHygiene', 'hygiene'], ['needMood', 'mood']]) {
    const v = clamp(p.needs[key]); const el = $(id); el.style.width = v + '%';
    el.parentElement.parentElement.classList.toggle('low', v < 25);
  }
  const cur = currentObjective(state), total = OBJECTIVES.length, done = OBJECTIVES.filter(o => p.objectives?.[o.key]).length;
  $('objectiveCount').textContent = `${done}/${total}`;
  $('objectiveText').textContent = cur ? cur.label : 'Tous les objectifs sont terminés !';
  const dots = $('objectiveDots');
  if (force || dots.children.length !== total) dots.innerHTML = OBJECTIVES.map(o => `<i class="${p.objectives?.[o.key] ? 'done' : ''}"></i>`).join('');
  [...dots.children].forEach((el, i) => { el.classList.toggle('done', !!p.objectives?.[OBJECTIVES[i].key]); el.classList.toggle('current', !p.objectives?.[OBJECTIVES[i].key] && OBJECTIVES[i].key === cur?.key); });
  const h = d.hour;
  $('timeIcon').textContent = h >= 6 && h < 20 ? (state.weather.type === 'pluie' || state.weather.type === 'orage' ? '🌧️' : '☀️') : '🌙';
  $('clockText').textContent = `${d.dateLabel} · ${d.time}`;
  $('weatherText').textContent = `${w.icon} ${w.label} · ${Math.round(state.weather.temp)}°C · ${distName}`;
  $('districtLabel').textContent = distName;
  $('minimapCoords').textContent = `${Math.round(p.x)} · ${Math.round(p.y)}`;
  const unread = p.unreadMessages || 0;
  $('phoneBadge').textContent = unread > 9 ? '9+' : unread; $('phoneBadge').classList.toggle('hidden', unread <= 0);
  $('phoneClock').textContent = d.time;
  const phClock = $('phClock'), phDate = $('phDate');
  if (phClock) phClock.textContent = d.time;
  if (phDate) phDate.textContent = `${d.dateLabel} · ${distName}`;
  // Mission tracker
  const m = state.mission, tracker = $('missionTracker');
  if (m && m.phase === 'active') {
    tracker.classList.remove('hidden');
    $('missionTitle').textContent = m.title;
    let desc = '', prog = 0, deadline = m.deadline || m.roundDeadline || 0;
    if (m.type === 'nav') { desc = `${m.kind === 'delivery' ? 'Livraison' : 'Patrouille'} ${Math.min(m.index + 1, m.targets.length)}/${m.targets.length} · ${m.targets[m.index]?.label || ''}`; prog = m.index / m.targets.length; deadline = m.deadline; }
    else if (m.type === 'quiz') { desc = `Question ${m.round + 1}/${m.questions.length}`; prog = m.round / m.questions.length; deadline = m.roundDeadline; }
    else if (m.type === 'timing') { desc = `Manche ${m.round + 1}/${m.rounds}`; prog = m.round / m.rounds; deadline = m.roundDeadline; }
    $('missionDesc').textContent = desc;
    $('missionProgress').style.width = Math.round(prog * 100) + '%';
    $('missionTimer').textContent = deadline ? fmtTimer(deadline - Date.now()) : '--:--';
  } else tracker.classList.add('hidden');
  // Vitesse
  const speedo = $('speedo');
  if (state.driving) {
    const v = state.vehicles.find(x => x.id === state.driving.vehicleId);
    speedo.classList.remove('hidden');
    if (v) { $('speedValue').textContent = Math.round(Math.abs(v.speed) * 0.42); $('fuelFill').style.width = clampN(v.fuel, 0, 100) + '%'; }
  } else speedo.classList.add('hidden');
  updateContextPrompt();
}
function computeContext() {
  if (!state?.started) return null;
  const p = state.player;
  if (state.driving) return { kind: 'exit', label: 'Sortir du véhicule', short: 'Sortir', icon: '🚪' };
  let bestNpc = null, bestNpcD = 58;
  for (const n of state.npcs) {
    if (n.inside || n.activity === 'sleep') continue;
    const dd = Math.hypot(n.x - p.x, n.y - p.y);
    if (dd < bestNpcD) { bestNpcD = dd; bestNpc = n; }
  }
  if (bestNpc) return { kind: 'npc', npcId: bestNpc.id, label: `Parler à ${bestNpc.firstName}`, short: 'Parler', icon: '💬' };
  let bestB = null, bestBD = 74;
  for (const b of BUILDINGS) {
    const dd = Math.hypot(b.entrance.x - p.x, b.entrance.y - p.y);
    if (dd < bestBD) { bestBD = dd; bestB = b; }
  }
  if (bestB) return { kind: 'building', buildingId: bestB.id, label: `Entrer — ${bestB.name}`, short: 'Entrer', icon: bestB.icon || '🚪' };
  let bestV = null, bestVD = 82;
  for (const v of state.vehicles) {
    if (!v.owned || v.ambient || (state.driving && state.driving.vehicleId === v.id)) continue;
    const dd = Math.hypot(v.x - p.x, v.y - p.y);
    if (dd < bestVD) { bestVD = dd; bestV = v; }
  }
  if (bestV) return { kind: 'vehicle', vehicleId: bestV.id, label: `Conduire — ${bestV.name}`, short: 'Conduire', icon: '🚗' };
  for (const spot of OUTDOOR_SPOTS) {
    const dd = Math.hypot(spot.x - p.x, spot.y - p.y);
    if (dd < spot.r) return { kind: 'spot', spotId: spot.id, label: describeSpot(spot).label, short: describeSpot(spot).short, icon: describeSpot(spot).icon };
  }
  return null;
}
function updateContextPrompt() {
  currentCtx = computeContext();
  const prompt = $('contextPrompt'), label = $('interactLabel'), icon = $('interactIcon'), btn = $('interactBtn');
  if (currentCtx) {
    prompt.classList.remove('hidden'); $('contextPromptText').textContent = currentCtx.label;
    label.textContent = currentCtx.short; icon.textContent = currentCtx.icon;
    btn.classList.remove('disabled');
  } else {
    prompt.classList.add('hidden'); label.textContent = 'Interagir'; icon.textContent = '✋';
    btn.classList.toggle('disabled', !state?.driving);
  }
}

/* ================= BOUCLE DE JEU ================= */
function overlayOpen(id) { return !$(id).classList.contains('hidden'); }
function isPaused() {
  return !state?.started || overlayOpen('phoneOverlay') || overlayOpen('interiorOverlay') || overlayOpen('dialogueOverlay') || overlayOpen('missionOverlay') || overlayOpen('menuOverlay') || overlayOpen('confirmOverlay');
}
function updateGame(dt, now) {
  const p = state.player;
  if (state.driving) updateDriving(dt); else updatePlayerOnFoot(dt);
  updateNpcSimulation(state, dt);
  updateAmbientVehicles(state, dt);
  advanceTime(state, dt * MIN_PER_SEC);
  updateNavMission(now);
  if (!state.mission && state.waypoint && Math.hypot(p.x - state.waypoint.x, p.y - state.waypoint.y) < 56) {
    const label = state.waypoint.label || 'Destination'; state.waypoint = null;
    notify(state, '📍', 'Destination atteinte', label + '.', 'success');
  }
  for (const [key, v] of Object.entries(p.needs)) if (v < 12 && Math.random() < dt * 0.02) { /* alerte douce */ }
  if (now - lastSaveAt > 15000) persist();
}
function updatePlayerOnFoot(dt) {
  const p = state.player;
  let kx = 0, ky = 0;
  if (keys.has('KeyA') || keys.has('KeyQ') || keys.has('ArrowLeft')) kx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
  if (keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp')) ky -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) ky += 1;
  let dx = input.jx + kx, dy = input.jy + ky;
  const mag = Math.hypot(dx, dy);
  if (mag > 1) { dx /= mag; dy /= mag; }
  if (mag > 0.08) {
    const running = input.run || keys.has('ShiftLeft') || keys.has('ShiftRight');
    const speed = running ? RUN_SPEED : WALK_SPEED;
    const res = resolveMove(p.x, p.y, dx * speed * dt, dy * speed * dt, 11);
    p.x = res.x; p.y = res.y; p.dir = Math.atan2(dy, dx); p.moving = true;
    p.phase = (p.phase || 0) + dt * (running ? 15 : 10.5);
  } else p.moving = false;
}
function nearestOwnedVehicle(radius = 82) {
  const p = state.player; let best = null, bestD = radius;
  for (const v of state.vehicles) {
    if (!v.owned || v.ambient || (state.driving && state.driving.vehicleId === v.id)) continue;
    const dd = Math.hypot(v.x - p.x, v.y - p.y);
    if (dd < bestD) { bestD = dd; best = v; }
  }
  return best;
}
function enterVehicle(v) {
  if (!v) return;
  state.driving = { vehicleId: v.id }; v.speed = 0; input.jx = 0; input.jy = 0;
  completeObjective(state, 'drive');
  showToast({ icon: '🚗', title: v.name, text: 'Joystick ou ZQSD pour conduire · F pour sortir.', type: 'info' });
  persist();
}
function exitVehicle() {
  if (!state.driving) return;
  const v = state.vehicles.find(x => x.id === state.driving.vehicleId);
  if (v) {
    const pos = freeSpot(v.x + Math.cos(v.angle + Math.PI / 2) * 38, v.y + Math.sin(v.angle + Math.PI / 2) * 38, 12);
    state.player.x = pos.x; state.player.y = pos.y; state.player.dir = v.angle; v.speed = 0;
  }
  state.driving = null; input.jx = 0; input.jy = 0;
  persist();
}
function toggleVehicle() {
  if (!state?.started) return;
  if (state.driving) { exitVehicle(); return; }
  const v = nearestOwnedVehicle(110);
  if (v) { enterVehicle(v); return; }
  const owned = state.vehicles.filter(x => x.owned);
  notify(state, '🚗', 'Aucun véhicule à proximité', owned.length ? 'Ouvrez l’app Véhicules pour rapatrier votre voiture.' : 'Achetez un véhicule dans l’app Véhicules.', 'info');
}
function updateDriving(dt) {
  const p = state.player;
  const v = state.vehicles.find(x => x.id === state.driving?.vehicleId);
  if (!v) { state.driving = null; return; }
  const model = VEHICLE_MODELS.find(m => m.id === v.modelId) || VEHICLE_MODELS[0];
  let kx = 0, ky = 0;
  if (keys.has('KeyA') || keys.has('KeyQ') || keys.has('ArrowLeft')) kx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
  if (keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp')) ky -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) ky += 1;
  const throttle = clampN(-input.jy + (-ky), -1, 1);
  const steer = clampN(input.jx + kx, -1, 1);
  const onRoad = isOnRoadAt(v.x, v.y);
  const hasFuel = v.fuel > 0;
  const maxSpeed = 235 * model.speed * (hasFuel ? 1 : 0.32) * (onRoad ? 1 : 0.58);
  if (throttle > 0.05) v.speed += (onRoad ? 205 : 130) * throttle * dt;
  else if (throttle < -0.05) v.speed += (onRoad ? 260 : 160) * throttle * dt;
  else v.speed -= v.speed * 1.6 * dt;
  if (!onRoad && Math.abs(v.speed) > 60) v.speed -= v.speed * 1.1 * dt;
  v.speed = clampN(v.speed, -maxSpeed * 0.38, maxSpeed);
  const turnRate = 1.5 + Math.min(1.2, Math.abs(v.speed) / 110);
  if (Math.abs(v.speed) > 4) v.angle += steer * turnRate * dt * 2.1 * Math.sign(v.speed);
  const dx = Math.cos(v.angle) * v.speed * dt, dy = Math.sin(v.angle) * v.speed * dt;
  const res = resolveMove(v.x, v.y, dx, dy, 17);
  const moved = Math.hypot(res.x - v.x, res.y - v.y);
  if (moved < Math.abs(v.speed * dt) * 0.45 && Math.abs(v.speed) > 20) { v.speed *= -0.18; v.brake = true; } else v.brake = throttle < -0.05;
  v.x = res.x; v.y = res.y;
  v.fuel = Math.max(0, v.fuel - Math.abs(v.speed) * dt * 0.00075);
  p.x = v.x; p.y = v.y; p.dir = v.angle; p.moving = Math.abs(v.speed) > 2;
  const dist = moved; p.stats.drives = (p.stats.drives || 0) + dist / 100;
  if (dist > 0) { p.needs.energy = clamp(p.needs.energy - dt * 0.05); }
  if (v.fuel <= 0 && !v.fuelWarned) { v.fuelWarned = true; notify(state, '⛽', 'Réservoir vide !', 'Le véhicule roule au ralenti. Passez au garage AutoPro.', 'warn'); }
  if (v.fuel > 5) v.fuelWarned = false;
}
function describeSpot(spot) {
  if (spot.kind === 'park') return { label: `Se détendre — ${spot.name}`, short: 'Détente', icon: '🌳' };
  if (spot.kind === 'beach') return { label: `Se baigner — ${spot.name}`, short: 'Baignade', icon: '🏖️' };
  if (spot.kind === 'village') return { label: `Flâner — ${spot.name}`, short: 'Flâner', icon: '⛪' };
  return { label: `Se promener — ${spot.name}`, short: 'Promenade', icon: '🌾' };
}
function exploreSpot(spot) {
  const p = state.player, d = describeSpot(spot);
  if (spot.kind === 'park') { applyNeeds({ mood: 9, energy: 6 }); advanceTime(state, 30); }
  else if (spot.kind === 'beach') { applyNeeds({ mood: 13, hygiene: 8 }); advanceTime(state, 45); }
  else { applyNeeds({ mood: 7, energy: -2 }); advanceTime(state, 25); }
  notify(state, d.icon, spot.name, 'Un bon moment pour souffler.', 'success'); persist();
}
function doInteract() {
  if (!state?.started) return;
  if (overlayOpen('confirmOverlay')) return;
  if (state.driving) { exitVehicle(); return; }
  const c = computeContext();
  if (!c) { toggleVehicle(); return; }
  if (c.kind === 'npc') { openDialogue(c.npcId); return; }
  if (c.kind === 'building') { openInterior(c.buildingId); return; }
  if (c.kind === 'vehicle') { enterVehicle(state.vehicles.find(v => v.id === c.vehicleId)); return; }
  if (c.kind === 'spot') { const spot = OUTDOOR_SPOTS.find(s => s.id === c.spotId); if (spot) exploreSpot(spot); return; }
}

/* ================= LOGEMENTS (partagé téléphone / intérieurs) ================= */
function propertyForBuilding(buildingId) { return PROPERTIES.find(pr => pr.buildingId === buildingId); }
function buyProperty(id) {
  const p = state.player, prop = PROPERTY_BY_ID[id]; if (!prop) return false;
  if (p.ownedProperties.includes(id)) return false;
  if (p.bank + p.cash < prop.price) { notify(state, '💰', 'Fonds insuffisants', `Il manque ${fmtMoney(prop.price - p.bank - p.cash)} pour acheter ${prop.name}.`, 'warn'); return false; }
  payAmount(prop.price, `Achat immobilier — ${prop.name}`);
  p.ownedProperties.push(id); p.homeId = prop.buildingId; p.rentedPropertyId = null; p.rentAmount = 0;
  if (p.rentedOut && p.rentedOut[id]) delete p.rentedOut[id];
  p.stats.properties = (p.stats.properties || 0) + 1; addXp(state, 40);
  notify(state, '🏠', 'Nouveau logement !', `${prop.name} est à vous. Vous y habitez désormais.`, 'success');
  persist(); return true;
}
function rentProperty(id) {
  const p = state.player, prop = PROPERTY_BY_ID[id]; if (!prop) return false;
  if (p.ownedProperties.includes(id)) return false;
  p.rentedPropertyId = id; p.homeId = prop.buildingId; p.rentAmount = prop.rent;
  p.nextRentDay = gameDate(state.clock).day + 7;
  notify(state, '🔑', 'Location signée', `${prop.name} · loyer de ${fmtMoney(prop.rent)} par semaine.`, 'success');
  persist(); return true;
}
function liveProperty(id) {
  const p = state.player, prop = PROPERTY_BY_ID[id]; if (!prop || !p.ownedProperties.includes(id)) return false;
  p.rentedPropertyId = null; p.rentAmount = 0; p.homeId = prop.buildingId;
  notify(state, '📦', 'Déménagement', `Vous vivez maintenant à ${prop.name}.`, 'success'); persist(); return true;
}
function toggleRentOut(id) {
  const p = state.player, prop = PROPERTY_BY_ID[id]; if (!prop || !p.ownedProperties.includes(id)) return false;
  if (!p.rentedOut) p.rentedOut = {};
  if (p.rentedOut[id]) { delete p.rentedOut[id]; notify(state, '🏠', 'Bien retiré de la location', prop.name, 'info'); }
  else { p.rentedOut[id] = true; notify(state, '🔑', 'Bien mis en location', `${prop.name} vous rapportera ${fmtMoney(Math.round(prop.rent * 0.8))} par semaine.`, 'success'); }
  persist(); return true;
}

/* ================= INTÉRIEURS ================= */
function currentInteriorBuilding() { return state?.interior ? BUILDING_BY_ID[state.interior.buildingId] : null; }
function openInterior(id) {
  const b = BUILDING_BY_ID[id]; if (!b) return;
  closePhone(); state.interior = { buildingId: id }; state.player.moving = false;
  $('interiorIcon').textContent = b.icon || '🏠'; $('interiorName').textContent = b.name;
  $('interiorSub').textContent = `${getDistrictAt(b.entrance.x, b.entrance.y).name} · ${b.desc || ''}`;
  $('interiorOverlay').classList.remove('hidden');
  refreshInteriorSide(); persist();
}
function closeInterior() {
  state.interior = null; $('interiorOverlay').classList.add('hidden'); persist();
}
function interiorPeopleList(buildingId) {
  const b = BUILDING_BY_ID[buildingId]; if (!b) return [];
  let people = state.npcs.filter(n => (n.inside && n.insideBuilding === buildingId) || (!n.inside && n.targetBuilding === buildingId && n.activity !== 'sleep'));
  if (!people.length) people = state.npcs.filter(n => n.jobId && JOB_BY_ID[n.jobId]?.employer === buildingId && n.activity === 'work').slice(0, 2);
  if (!people.length) people = state.npcs.filter(n => n.jobId && JOB_BY_ID[n.jobId]?.employer === buildingId).slice(0, 1);
  return people.slice(0, 14);
}
function refreshInteriorSide() {
  const b = currentInteriorBuilding(); if (!b) return;
  const people = interiorPeopleList(b.id);
  $('interiorPeople').innerHTML = people.length
    ? people.map(n => `<span class="person-chip"><i style="background:${avatarColor(npcFullName(n))}">${esc(initials(npcFullName(n)))}</i>${esc(n.firstName)}</span>`).join('')
    : '<span class="person-chip"><i style="background:#475569">–</i>Personne pour l’instant</span>';
  $('interiorActions').innerHTML = buildInteriorActions(b).map(a =>
    `<button class="ia-btn ${a.cls || ''}" data-act="${a.act}" data-id="${esc(a.id || '')}" ${a.disabled ? 'disabled' : ''}><span class="ia-icon">${a.icon}</span><div class="ia-text"><b>${esc(a.title)}</b><small>${esc(a.sub || '')}</small></div>${a.price ? `<span class="ia-price">${esc(a.price)}</span>` : ''}</button>`
  ).join('');
}
function buildInteriorActions(b) {
  const p = state.player, acts = [], day = gameDate(state.clock).day, hour = gameDate(state.clock).hour;
  const add = (act, id, icon, title, sub, price = '', cls = '', disabled = false) => acts.push({ act, id, icon, title, sub, price, cls, disabled });
  const job = getJob(state), prop = propertyForBuilding(b.id);
  const isHome = p.homeId === b.id;
  if (job && job.employer === b.id) add('start-shift', job.id, job.icon, 'Prendre mon service', `${job.title} · ${job.start}h–${job.end}h${hour < job.start || hour >= job.end ? ' (heures supplémentaires)' : ''}`, `${fmtMoney(jobSalary(state))} / service`, 'primary');

  if (MENU_ITEMS[b.id]) {
    for (const it of MENU_ITEMS[b.id]) add('buy-food', it.id, it.icon, it.name, [it.hunger ? `Faim +${it.hunger}` : '', it.thirst ? `Soif +${it.thirst}` : '', it.mood ? `Humeur +${it.mood}` : ''].filter(Boolean).join(' · '), fmtMoney(it.price));
  }
  if (b.type === 'supermarket' || b.type === 'shop' && ['centre_commercial', 'marche_village', 'marche_poissons'].includes(b.id)) {
    for (const it of SHOP_ITEMS) add('buy-shop', it.id, it.icon, it.name, [it.gives ? 'Panier garni à emporter' : (it.hunger ? `Faim +${it.hunger}` : ''), it.thirst ? `Soif +${it.thirst}` : ''].filter(Boolean).join(' · '), fmtMoney(it.price));
  }
  if (isHome) {
    add('home-sleep', '', '🛏️', 'Dormir 8 heures', 'Recharge complète de l’énergie', '', 'primary');
    add('home-shower', '', '🚿', 'Prendre une douche', 'Hygiène +45 · 15 min', '');
    add('home-tv', '', '📺', 'Regarder la télé', 'Humeur +8 · 1 h', '');
  }
  if (b.type === 'bank') { add('open-app', 'bank', '📱', 'Ouvrir l’app Banque', 'Comptes, crédits, épargne', '', 'primary'); add('bank-info', '', '💳', 'Consulter mon solde', `Compte : ${fmtMoney(p.bank)} · Espèces : ${fmtMoney(p.cash)}`); }
  if (b.type === 'mairie') {
    const partnerRel = p.partnerId ? getRelationship(state, p.partnerId) : null;
    if (p.partnerId && !p.spouseId && partnerRel?.status === 'fiancé') { const partner = getNpcById(state, p.partnerId); add('civic-marry', '', '💍', 'Se marier à la mairie', `Épouser ${partner ? npcFullName(partner) : 'votre partenaire'} · 150 €`, fmtMoney(150), 'primary'); }
    else if (p.spouseId) { const sp = getNpcById(state, p.spouseId); add('civic-info', '', '💍', `Marié(e) à ${sp ? npcFullName(sp) : 'votre époux(se)'}`, 'Votre union est enregistrée à l’état civil'); }
    else if (p.partnerId) add('civic-info', '', '💍', 'Fiançailles à célébrer', 'Demandez d’abord la main de votre partenaire (bague 300 €)');
    else add('civic-info', '', '📜', 'État civil', 'Pacs et mariage : trouvez d’abord un(e) partenaire');
    add('open-app', 'business', '🏪', 'Créer / gérer mon entreprise', 'Guichet des entreprises');
    add('mairie-tax', '', '🧾', 'Point impôts & taxes', `Prochain prélèvement le jour ${p.nextTaxDay} · ${fmtMoney(120)}`);
  }
  if (b.type === 'school' || b.type === 'university') {
    const certs = CERTS.filter(c => c.building === b.id);
    for (const cert of certs) {
      const owned = p.certs.includes(cert.id);
      add('cert-take', cert.id, cert.icon, owned ? `${cert.name} — obtenu` : `S’inscrire : ${cert.name}`, `${cert.desc} · ${cert.duration} min · ${SKILL_NAMES[cert.skill] || cert.skill} +10`, owned ? 'OK' : fmtMoney(cert.cost), owned ? '' : 'primary', owned);
    }
  }
  if (b.type === 'gym') { add('gym-workout', '', '🏋️', 'Séance de musculation', 'Forme +1 · Humeur +8 · 1 h', fmtMoney(15), 'primary'); add('gym-cardio', '', '🏃', 'Cours de cardio collectif', 'Forme +1 · Humeur +10 · 45 min', fmtMoney(12)); }
  if (b.type === 'hospital' || b.type === 'clinic') { add('clinic-consult', '', '🩺', 'Consultation médicale', 'Santé restaurée · 30 min', fmtMoney(30), 'primary'); }
  if (b.type === 'pharmacy') { add('pharmacy-meds', '', '💊', 'Acheter des médicaments', 'Santé +20', fmtMoney(12)); add('clinic-consult', '', '🩺', 'Entretien avec le pharmacien', 'Conseils santé · 15 min', 'Gratuit'); }
  if (b.type === 'garage') {
    const cars = state.vehicles.filter(v => v.owned);
    const worstCondition = cars.length ? Math.min(...cars.map(v => v.condition)) : 100;
    const worstFuel = cars.length ? Math.min(...cars.map(v => v.fuel)) : 100;
    add('garage-repair', '', '🔧', 'Réparer mon véhicule', `État actuel : ${Math.round(worstCondition)} % · 1 h`, fmtMoney(80), worstCondition >= 100 ? '' : 'primary', !cars.length || worstCondition >= 100);
    add('garage-fuel', '', '⛽', 'Faire le plein d’essence', `Carburant : ${Math.round(worstFuel)} %`, fmtMoney(40), '', !cars.length || worstFuel >= 100);
    add('open-app', 'vehicles', '🚗', 'Acheter un véhicule', 'Showroom AutoPro');
  }
  if (b.type === 'hotel') { add('hotel-sleep', '', '🛏️', 'Louer une chambre pour la nuit', 'Énergie au maximum · Humeur +10', fmtMoney(65), isHome ? '' : 'primary'); }
  if (b.type === 'station') { for (const t of TRAVEL) add('travel-go', t.id, t.icon, `Aller à ${t.name}`, `${t.minutes} min · ${t.desc}`, t.cost ? fmtMoney(t.cost) : 'Gratuit'); }
  if (b.type === 'cinema') { add('cinema-movie', '', '🎬', 'Séance de cinéma', 'Humeur +18 · 2 h', fmtMoney(12), 'primary'); }
  if (b.type === 'leisure') { add('bowling-game', '', '🎳', 'Partie de bowling', 'Humeur +15 · 1 h', fmtMoney(15), 'primary'); }
  if (b.type === 'agency') { add('open-app', 'immo', '🏠', 'Ouvrir l’app Immobilier', 'Biens à vendre et à louer', '', 'primary'); }
  if (b.id === 'salon_coiffure') add('salon-cut', '', '💇', 'Nouvelle coupe & couleur', 'Style rafraîchi · Humeur +8', fmtMoney(20), 'primary');
  if (b.type === 'police') { add('police-report', '', '🚓', 'Déposer une plainte', 'Un agent enregistre votre déclaration', 'Gratuit'); add('police-info', '', 'ℹ️', 'Demander un avis de recherche', 'Consulter les personnes disparues'); }
  if (b.type === 'church') add('church-pray', '', '🕯️', 'Se recueillir', 'Humeur +6 · 15 min', 'Gratuit');
  if (b.type === 'office' || b.type === 'factory' || b.type === 'warehouse') add('look-around', '', '👀', 'Visiter les locaux', 'Découvrir l’entreprise · 15 min', 'Gratuit');
  if (b.type === 'restaurant' || b.type === 'cafe' || b.type === 'bakery') add('look-around', '', '👀', 'Observer l’ambiance', 'Prendre un peu de bon temps · 15 min', 'Gratuit');
  if (prop) {
    const owned = p.ownedProperties.includes(prop.id), renting = p.rentedPropertyId === prop.id;
    if (owned) {
      if (isHome) add('prop-rentout', prop.id, '🔑', p.rentedOut?.[prop.id] ? 'Retirer de la location' : 'Mettre en location', p.rentedOut?.[prop.id] ? 'Vous ne percevrez plus de loyer' : `Revenu hebdomadaire : ${fmtMoney(Math.round(prop.rent * 0.8))}`, '');
      else add('prop-live', prop.id, '🏠', `Habiter ici — ${prop.name}`, 'Déménager dans votre bien', '', 'primary');
    } else if (renting) {
      add('prop-info', prop.id, '🔑', `Location en cours — ${prop.name}`, `Loyer de ${fmtMoney(prop.rent)} par semaine`);
    } else {
      add('prop-buy', prop.id, '🏷️', `Acheter — ${prop.name}`, `${prop.surface} m² · ${prop.beds} ch. · ${prop.district}`, fmtMoney(prop.price), p.bank + p.cash >= prop.price ? 'primary' : '', p.bank + p.cash < prop.price);
      add('prop-rent', prop.id, '🔑', `Louer — ${prop.name}`, `Loyer hebdomadaire · ${prop.surface} m²`, fmtMoney(prop.rent));
    }
  }
  for (const [id, info] of Object.entries(CONSUMABLES)) {
    if ((p.inventory[id] || 0) > 0) add('consume', id, info.icon, `Consommer : ${info.name}`, [info.hunger ? `Faim +${info.hunger}` : '', info.thirst ? `Soif +${info.thirst}` : ''].filter(Boolean).join(' · '), `×${p.inventory[id]}`);
  }
  for (const n of interiorPeopleList(b.id).slice(0, 3)) add('talk-npc', n.id, '💬', `Discuter avec ${n.firstName}`, `${n.jobTitle} · ${n.personality}`, '');
  add('leave', '', '🚪', 'Sortir du bâtiment', 'Retourner dans la rue');
  return acts;
}
function consumeItem(id) {
  const p = state.player, info = CONSUMABLES[id]; if (!info || !(p.inventory[id] > 0)) return;
  p.inventory[id]--; if (p.inventory[id] <= 0) delete p.inventory[id];
  applyNeeds(info); advanceTime(state, 10); p.stats.meals = (p.stats.meals || 0) + 1; completeObjective(state, 'eat');
  notify(state, info.icon, 'Bon appétit !', `${info.name} consommé.`, 'success'); persist();
}
function handleInteriorAction(act, id) {
  const b = currentInteriorBuilding(); if (!b) return; const p = state.player;
  switch (act) {
    case 'leave': closeInterior(); return;
    case 'start-shift': { const job = getJob(state); if (!job) return; closeInterior(); startJobMission(job.id); return; }
    case 'open-app': closeInterior(); openPhone(id); return;
    case 'talk-npc': { closeInterior(); openDialogue(id); return; }
    case 'buy-food': {
      const it = (MENU_ITEMS[b.id] || []).find(x => x.id === id); if (!it) return;
      if (!payAmount(it.price, `${b.name} — ${it.name}`, true)) { notify(state, '💳', 'Paiement refusé', 'Fonds insuffisants.', 'warn'); break; }
      applyNeeds(it); advanceTime(state, 15); p.stats.meals = (p.stats.meals || 0) + 1; completeObjective(state, 'eat');
      notify(state, it.icon, it.name, `Servi chez ${b.name}.`, 'success'); break;
    }
    case 'buy-shop': {
      const it = SHOP_ITEMS.find(x => x.id === id); if (!it) return;
      if (!payAmount(it.price, `${b.name} — ${it.name}`, true)) { notify(state, '💳', 'Paiement refusé', 'Fonds insuffisants.', 'warn'); break; }
      applyNeeds(it); if (it.gives) for (const [k, q] of Object.entries(it.gives)) p.inventory[k] = (p.inventory[k] || 0) + q;
      advanceTime(state, 10); if (it.hunger || it.thirst) { p.stats.meals = (p.stats.meals || 0) + 1; completeObjective(state, 'eat'); }
      notify(state, it.icon, it.name, it.gives ? 'Ajouté à votre sac.' : 'Acheté et consommé.', 'success'); break;
    }
    case 'consume': consumeItem(id); break;
    case 'home-sleep': sleepAtHome(state, 8); closeInterior(); persist(); return;
    case 'home-shower': applyNeeds({ hygiene: 45, mood: 3 }); advanceTime(state, 15); notify(state, '🚿', 'Fraîcheur retrouvée', 'Hygiène +45.', 'success'); break;
    case 'home-tv': applyNeeds({ mood: 8, energy: 3 }); advanceTime(state, 60); notify(state, '📺', 'Détente', 'Humeur +8.', 'info'); break;
    case 'bank-info': notify(state, '🏦', 'Banque Nova', `Compte : ${fmtMoney(p.bank)} · Espèces : ${fmtMoney(p.cash)} · Épargne : ${fmtMoney(p.savings)}`, 'info'); break;
    case 'civic-marry': {
      if (!p.partnerId || p.spouseId) break;
      const rel = getRelationship(state, p.partnerId); if (rel.status !== 'fiancé') break;
      if (!payAmount(150, 'Frais de mariage à la mairie')) { notify(state, '💳', 'Fonds insuffisants', 'Le mariage coûte 150 €.', 'warn'); break; }
      const partner = getNpcById(state, p.partnerId);
      if (partner) {
        partner.playerPartner = true; partner.partnerId = 'player'; partner.spouseId = 'player';
        p.spouseId = partner.id; rel.status = 'marié'; rel.romance = 100; rel.friendship = clamp(rel.friendship + 15);
        partner.memory.unshift(`S'est marié(e) avec ${p.firstName} ${p.lastName} à la mairie de Nova-Vie.`);
        state.worldEvents.unshift({ day: gameDate(state.clock).day, text: `Mariage de ${p.firstName} ${p.lastName} et ${npcFullName(partner)} à Nova-Vie !` });
        advanceTime(state, 60); addXp(state, 60);
        notify(state, '💍', 'Mariage célébré !', `${npcFullName(partner)} et vous êtes désormais mariés.`, 'success');
      }
      break;
    }
    case 'civic-info': notify(state, '🏛️', 'Hôtel de Ville', 'Trouvez un(e) partenaire (romance ≥ 75, puis demande en mariage) pour vous marier ici.', 'info'); break;
    case 'mairie-tax': notify(state, '🧾', 'Service des impôts', `Les impôts municipaux de ${fmtMoney(120)} sont prélevés tous les 30 jours (prochain : jour ${p.nextTaxDay}).`, 'info'); break;
    case 'cert-take': {
      const cert = CERT_BY_ID[id]; if (!cert || p.certs.includes(cert.id)) break;
      if (!payAmount(cert.cost, `Formation — ${cert.name}`)) { notify(state, '💳', 'Fonds insuffisants', `Formation à ${fmtMoney(cert.cost)}.`, 'warn'); break; }
      advanceTime(state, cert.duration); p.certs.push(cert.id); p.skills[cert.skill] = (p.skills[cert.skill] || 0) + 10; addXp(state, 35);
      notify(state, cert.icon, 'Formation terminée !', `${cert.name} obtenu · ${SKILL_NAMES[cert.skill] || cert.skill} +10.`, 'success'); break;
    }
    case 'gym-workout': case 'gym-cardio': {
      const price = act === 'gym-cardio' ? 12 : 15;
      if (!payAmount(price, `FitZone — ${act === 'gym-cardio' ? 'Cardio' : 'Musculation'}`)) { notify(state, '💳', 'Fonds insuffisants', 'Entrée à ' + fmtMoney(price) + '.', 'warn'); break; }
      advanceTime(state, act === 'gym-cardio' ? 45 : 60); applyNeeds({ energy: -10, hygiene: -14, mood: act === 'gym-cardio' ? 10 : 8 }); p.skills.forme = (p.skills.forme || 0) + 1; addXp(state, 8);
      notify(state, '💪', 'Séance terminée', `Forme +1 · Humeur +${act === 'gym-cardio' ? 10 : 8}.`, 'success'); break;
    }
    case 'clinic-consult': {
      if (payAmount(30, 'Consultation médicale')) { advanceTime(state, 30); p.needs.health = 100; applyNeeds({ mood: 4 }); notify(state, '🩺', 'Consultation terminée', 'Votre santé est au maximum.', 'success'); }
      else { advanceTime(state, 20); applyNeeds({ health: 15, mood: 2 }); notify(state, '🩺', 'Soins solidaires', 'Santé +15 (consultation offerte).', 'success'); }
      break;
    }
    case 'pharmacy-meds': if (payAmount(12, 'Pharmacie — médicaments')) { applyNeeds({ health: 20 }); advanceTime(state, 10); notify(state, '💊', 'Médicaments', 'Santé +20.', 'success'); } else notify(state, '💳', 'Fonds insuffisants', '', 'warn'); break;
    case 'garage-repair': if (payAmount(80, 'Garage AutoPro — réparation')) { for (const v of state.vehicles) if (v.owned) v.condition = 100; advanceTime(state, 60); notify(state, '🔧', 'Véhicule réparé', 'Vos véhicules sont comme neufs.', 'success'); } else notify(state, '💳', 'Fonds insuffisants', '', 'warn'); break;
    case 'garage-fuel': if (payAmount(40, 'Garage AutoPro — carburant')) { for (const v of state.vehicles) if (v.owned) { v.fuel = 100; v.fuelWarned = false; } advanceTime(state, 10); notify(state, '⛽', 'Plein effectué', 'Réservoirs remplis à 100 %.', 'success'); } else notify(state, '💳', 'Fonds insuffisants', '', 'warn'); break;
    case 'hotel-sleep': if (payAmount(65, `Nuit d’hôtel — ${b.name}`)) { advanceTime(state, 480, { sleeping: true }); p.needs.energy = 100; p.needs.health = clamp(p.needs.health + 10); applyNeeds({ mood: 10 }); notify(state, '🛏️', 'Nuit à l’hôtel', 'Vous êtes frais et dispos.', 'success'); } else notify(state, '💳', 'Fonds insuffisants', 'La chambre coûte 65 €.', 'warn'); break;
    case 'cinema-movie': if (payAmount(12, 'Cinéma Lumière — séance')) { advanceTime(state, 120); applyNeeds({ mood: 18, energy: -4 }); notify(state, '🎬', 'Belle séance !', 'Humeur +18.', 'success'); } else notify(state, '💳', 'Fonds insuffisants', '', 'warn'); break;
    case 'bowling-game': if (payAmount(15, 'Bowling Nova — partie')) { advanceTime(state, 60); applyNeeds({ mood: 15, energy: -5 }); notify(state, '🎳', 'Strike !', 'Humeur +15.', 'success'); } else notify(state, '💳', 'Fonds insuffisants', '', 'warn'); break;
    case 'salon-cut': if (payAmount(20, 'Salon Coiffure & Style')) { advanceTime(state, 45); const app = p.appearance; app.hair = pick(HAIR_COLORS.filter(c => c !== app.hair)); app.hairStyle = pick(HAIR_STYLES); applyNeeds({ mood: 8, hygiene: 10 }); refreshAvatar(); notify(state, '💇', 'Nouveau look !', 'Votre style a changé.', 'success'); } else notify(state, '💳', 'Fonds insuffisants', '', 'warn'); break;
    case 'police-report': advanceTime(state, 30); notify(state, '🚓', 'Plainte enregistrée', 'Les agents de Nova-Vie veillent sur vous.', 'info'); break;
    case 'police-info': notify(state, 'ℹ️', 'Commissariat Central', 'Aucune personne disparue signalée à Nova-Vie. Bonne journée !', 'info'); break;
    case 'church-pray': advanceTime(state, 15); applyNeeds({ mood: 6 }); notify(state, '🕯️', 'Moment de recueillement', 'Humeur +6.', 'info'); break;
    case 'look-around': advanceTime(state, 15); applyNeeds({ mood: 3 }); notify(state, '👀', b.name, b.desc || 'Une visite agréable.', 'info'); break;
    case 'travel-go': {
      const t = TRAVEL.find(x => x.id === id); if (!t) return;
      if (t.cost > 0 && !payAmount(t.cost, `Trajet — ${t.name}`)) { notify(state, '💳', 'Fonds insuffisants', `Le trajet coûte ${fmtMoney(t.cost)}.`, 'warn'); break; }
      advanceTime(state, t.minutes); if (state.driving) { state.driving = null; } closeInterior();
      const spot = freeSpot(t.x, t.y, 14); p.x = spot.x; p.y = spot.y; p.moving = false; state.waypoint = null;
      notify(state, t.icon, `Bienvenue à ${t.name}`, `Trajet de ${t.minutes} minutes.`, 'success'); persist(); return;
    }
    case 'prop-buy': if (buyProperty(id)) break; else break;
    case 'prop-rent': rentProperty(id); break;
    case 'prop-live': liveProperty(id); break;
    case 'prop-rentout': toggleRentOut(id); break;
    case 'prop-info': break;
    default: break;
  }
  persist(); refreshInteriorSide();
}
function drawInteriorNow() {
  const b = currentInteriorBuilding(); if (!b) return;
  const people = interiorPeopleList(b.id).slice(0, 4).map(n => ({ appearance: n.appearance, name: n.firstName }));
  drawInterior(interiorCtx, state, b, people, performance.now() / 1000);
}

/* ================= MISSIONS DE TRAVAIL ================= */
const QUIZ_BANK = {
  restauration: [
    { prompt: '2 cafés à 3,50 € et 1 croissant à 2,50 € : quel est le total ?', sub: 'Addition de la table 4', options: ['8,50 €', '9,50 €', '10,50 €', '9,00 €'], answer: 1 },
    { prompt: 'À quelle température idéale servir un café crème ?', sub: 'Savoir-faire barista', options: ['Environ 65 °C', '100 °C bouillant', '10 °C', '−5 °C'], answer: 0 },
    { prompt: 'Un client est allergique aux fruits à coque. Que faites-vous ?', sub: 'Sécurité alimentaire', options: ['Je vérifie les ingrédients auprès de la cuisine', 'Je sers quand même', 'Je retire juste la décoration', 'Je lui conseille le dessert'], answer: 0 },
    { prompt: 'Combien de temps laisse-t-on reposer une pâte à pizza ?', sub: 'Pizzeria Bella', options: ['Au moins 1 heure', '5 secondes', '3 jours sans protection', 'Aucun repos'], answer: 0 },
    { prompt: 'Un plat est servi froid alors qu’il doit être chaud. Quelle réaction ?', sub: 'Relation client', options: ['S’excuser et le réchauffer immédiatement', 'Dire que c’est normal', 'L’ignorer', 'Facturer un supplément'], answer: 0 },
  ],
  commerce: [
    { prompt: 'Un client hésite entre deux articles. Quelle est la meilleure approche ?', sub: 'Conseil client', options: ['Le conseiller sans le presser', 'Le forcer à acheter', 'L’ignorer', 'Lui dire que tout est nul'], answer: 0 },
    { prompt: 'Un client paie 20 € pour 12,40 € d’achats. Combien lui rendez-vous ?', sub: 'Gestion de caisse', options: ['7,60 €', '8,60 €', '7,40 €', '6,60 €'], answer: 0 },
    { prompt: 'Que faire si un article est en rupture de stock ?', sub: 'Service en magasin', options: ['Proposer une alternative ou un réassort', 'Dire non et tourner le dos', 'Cacher le rayon', 'Augmenter le prix'], answer: 0 },
    { prompt: 'Avant d’encaisser un chèque, il faut vérifier…', sub: 'Procédure de paiement', options: ['La date, le montant et la signature', 'La couleur du chèque', 'Le poids du papier', 'Rien du tout'], answer: 0 },
  ],
  sante: [
    { prompt: 'Un patient présente une douleur thoracique intense. Que faites-vous ?', sub: 'Urgence médicale', options: ['Alerter immédiatement l’équipe médicale', 'Lui donner un café', 'Le renvoyer chez lui', 'Attendre deux heures'], answer: 0 },
    { prompt: 'Avant de délivrer un médicament, il faut vérifier…', sub: 'Pharmacie', options: ['L’ordonnance et les allergies', 'La couleur de la boîte', 'Le prix uniquement', 'Rien du tout'], answer: 0 },
    { prompt: 'Quel geste réaliser en premier face à une plaie qui saigne ?', sub: 'Premiers secours', options: ['Comprimer la plaie', 'Mettre de la terre', 'Souffler dessus', 'Secouer le membre'], answer: 0 },
    { prompt: 'Un patient est inconscient mais respire. Que faites-vous ?', sub: 'Premiers secours', options: ['Le placer en position latérale de sécurité et alerter', 'Le mettre debout', 'Lui faire boire de l’eau', 'Le laisser seul'], answer: 0 },
  ],
  securite: [
    { prompt: 'Lors d’une patrouille, vous apercevez un véhicule accidenté. Priorité ?', sub: 'Intervention', options: ['Sécuriser la zone et appeler les secours', 'Prendre une photo', 'Continuer la patrouille', 'Éteindre les feux'], answer: 0 },
    { prompt: 'Que vérifiez-vous d’abord avant de conduire un bus ?', sub: 'Sécurité routière', options: ['Les freins, les pneus et les rétroviseurs', 'La couleur du siège', 'La radio', 'Le parfum'], answer: 0 },
    { prompt: 'Un usager vous demande une information que vous ignorez. Que faites-vous ?', sub: 'Service public', options: ['Vous l’orientez vers le bon service', 'Vous inventez une réponse', 'Vous l’ignorez', 'Vous le grondez'], answer: 0 },
    { prompt: 'Un colis suspect est abandonné dans le hall. Que faites-vous ?', sub: 'Vigilance', options: ['Baliser la zone et alerter', 'L’ouvrir', 'Le déplacer soi-même', 'Ne rien signaler'], answer: 0 },
  ],
  technique: [
    { prompt: 'Avant d’intervenir sur une machine, il faut…', sub: 'Sécurité industrielle', options: ['La consigner et couper l’alimentation', 'La laisser tourner', 'Retirer ses gants', 'Appeler un client'], answer: 0 },
    { prompt: 'Que signifie un voyant moteur allumé en rouge ?', sub: 'Diagnostic auto', options: ['Une anomalie à vérifier immédiatement', 'Tout va bien', 'Le plein est fait', 'La radio est allumée'], answer: 0 },
    { prompt: 'Pour souder en sécurité, il faut porter…', sub: 'Équipement de protection', options: ['Un masque, des gants et une tenue adaptée', 'Des lunettes de soleil', 'Un short', 'Rien de spécial'], answer: 0 },
    { prompt: 'Une palette doit être stockée…', sub: 'Logistique', options: ['Au bon emplacement, stable et étiquetée', 'Au milieu de l’allée', 'Sur les issues de secours', 'N’importe où'], answer: 0 },
  ],
  bureau: [
    { prompt: 'Un client demande un conseil en investissement. Vous devez…', sub: 'Conseil financier', options: ['Évaluer son profil et ses besoins', 'Lui promettre un rendement garanti', 'Vendre le produit le plus cher', 'Refuser de l’écouter'], answer: 0 },
    { prompt: 'Avant d’envoyer un e-mail professionnel, il faut…', sub: 'Communication', options: ['Relire le destinataire et le contenu', 'Mettre dix pièces jointes', 'Écrire en majuscules', 'Oublier l’objet'], answer: 0 },
    { prompt: 'En développement, que fait-on avant de publier une mise à jour ?', sub: 'Qualité logicielle', options: ['On teste les fonctionnalités', 'On supprime les sauvegardes', 'On ignore les erreurs', 'On arrête le serveur'], answer: 0 },
    { prompt: 'Un document confidentiel doit être…', sub: 'Bureau & confidentialité', options: ['Protégé et partagé uniquement aux personnes concernées', 'Affiché au mur', 'Envoyé à toute la ville', 'Laissé dans le couloir'], answer: 0 },
  ],
};
function createQuizQuestions(job) {
  const bank = QUIZ_BANK[job.category] || QUIZ_BANK.bureau;
  const pool = bank.map(q => {
    const idx = shuffle(q.options.map((_, i) => i));
    return { kicker: job.missionType === 'service' ? 'COMMANDE À TRAITER' : 'QUESTION PROFESSIONNELLE', prompt: q.prompt, sub: q.sub || '', options: idx.map(i => q.options[i]), answer: idx.indexOf(q.answer) };
  });
  return shuffle(pool).slice(0, 3);
}
function makeNavTargets(count, employerId) {
  const pool = shuffle(BUILDINGS.filter(b => b.id !== employerId && !['farm', 'house', 'apartment', 'church', 'office', 'factory', 'warehouse'].includes(b.type)).map(b => b.id));
  const targets = [];
  for (const id of pool) {
    const b = BUILDING_BY_ID[id]; const t = { x: b.entrance.x, y: b.entrance.y + 14, label: b.name, buildingId: b.id };
    if (targets.some(o => Math.hypot(o.x - t.x, o.y - t.y) < 320)) continue;
    if (targets.length === 0 && Math.hypot(t.x - state.player.x, t.y - state.player.y) < 260) continue;
    targets.push(t); if (targets.length >= count) break;
  }
  while (targets.length < count) {
    const b = pick(BUILDINGS); const t = { x: b.entrance.x, y: b.entrance.y + 14, label: b.name, buildingId: b.id };
    if (!targets.some(o => o.label === t.label)) targets.push(t);
  }
  return targets;
}
function setupQuizRound(m) { m.roundResolved = false; m.roundDeadline = Date.now() + 20000; }
function setupTimingRound(m) {
  m.roundResolved = false; m.zoneStart = 16 + Math.random() * 44; m.zoneSize = Math.max(12, 22 - m.round * 2);
  m.speed = 58 + m.round * 11; m.cursor = 0; m.dir = 1; m.roundDeadline = Date.now() + 9000;
}
function startJobMission(jobId) {
  const job = JOB_BY_ID[jobId]; if (!job || !state?.started) return;
  if (state.player.jobId !== jobId) { notify(state, '💼', 'Ce n’est pas votre poste', 'Postulez d’abord via l’app Emplois.', 'warn'); return; }
  const p = state.player;
  const base = { jobId, jobTitle: job.title, employerId: job.employer, createdAt: Date.now(), result: null };
  let m;
  if (job.missionType === 'delivery' || job.missionType === 'patrol') {
    const count = job.missionType === 'delivery' ? 4 : 5;
    m = { ...base, type: 'nav', kind: job.missionType, phase: 'briefing', title: `${job.title} · ${job.missionType === 'delivery' ? 'Tournée' : 'Patrouille'}`, targets: makeNavTargets(count, job.employer), index: 0, duration: (job.missionType === 'delivery' ? 115000 : 140000) + count * 12000, deadline: 0 };
  } else if (job.missionType === 'timing') {
    m = { ...base, type: 'timing', phase: 'active', title: `${job.title} · Atelier chronométré`, rounds: 3, round: 0, hits: 0, results: [], roundResolved: false };
    setupTimingRound(m);
  } else {
    m = { ...base, type: 'quiz', phase: 'active', title: `${job.title} · ${job.missionType === 'service' ? 'Prise de service' : 'Épreuve professionnelle'}`, questions: createQuizQuestions(job), round: 0, correct: 0, roundResolved: false };
    setupQuizRound(m);
  }
  state.mission = m; state.waypoint = null;
  openMissionOverlay(); persist();
}
function openMissionOverlay() {
  $('missionOverlay').classList.remove('hidden');
  renderMissionOverlay(); startMissionTicker();
}
function hideMissionOverlay() { clearInterval(missionInterval); missionInterval = null; $('missionOverlay').classList.add('hidden'); }
function startMissionTicker() {
  clearInterval(missionInterval); missionInterval = null;
  const m = state?.mission; if (!m || m.phase !== 'active' || !['quiz', 'timing'].includes(m.type)) return;
  missionInterval = setInterval(missionOverlayTick, 50);
}
function missionOverlayTick() {
  const m = state?.mission; if (!m || !overlayOpen('missionOverlay') || m.phase !== 'active') return;
  const now = Date.now();
  let deadline = 0;
  if (m.type === 'quiz') deadline = m.roundDeadline;
  else if (m.type === 'timing') {
    deadline = m.roundDeadline;
    if (!m.roundResolved) {
      m.cursor += m.dir * m.speed * 0.05;
      if (m.cursor >= 100) { m.cursor = 100; m.dir = -1; }
      if (m.cursor <= 0) { m.cursor = 0; m.dir = 1; }
      const cur = $('msCursor'); if (cur) cur.style.left = m.cursor + '%';
    }
  }
  const timer = $('msTimer');
  if (timer && deadline) { const left = Math.max(0, deadline - now); timer.textContent = fmtTimer(left); timer.classList.toggle('danger', left < 6000); }
  if (!deadline) return;
  if (now >= deadline && !m.roundResolved) {
    if (m.type === 'quiz') resolveQuizAnswer(-1); else if (m.type === 'timing') resolveTimingStop();
  }
}
function resolveQuizAnswer(choice) {
  const m = state?.mission; if (!m || m.type !== 'quiz' || m.phase !== 'active' || m.roundResolved) return;
  m.roundResolved = true; const q = m.questions[m.round]; const correct = choice === q.answer; if (correct) m.correct++;
  document.querySelectorAll('#missionOverlayBody .ms-option').forEach((b, i) => {
    b.disabled = true; if (i === q.answer) b.classList.add('correct'); else if (i === choice) b.classList.add('wrong');
  });
  const fb = $('msFeedback');
  if (fb) { fb.className = 'ms-feedback ' + (correct ? 'good' : 'bad'); fb.textContent = correct ? 'Bonne réponse ! ✓' : (choice < 0 ? 'Temps écoulé ! La bonne réponse : ' : 'Mauvaise réponse… La bonne réponse : ') + q.options[q.answer]; }
  setTimeout(() => {
    if (state.mission !== m || m.phase !== 'active') return;
    m.round++;
    if (m.round >= m.questions.length) { endOverlayMission(m.correct >= 2, m.correct / m.questions.length); }
    else { setupQuizRound(m); renderMissionOverlay(); startMissionTicker(); }
  }, 1050);
}
function resolveTimingStop() {
  const m = state?.mission; if (!m || m.type !== 'timing' || m.phase !== 'active' || m.roundResolved) return;
  m.roundResolved = true;
  const inZone = m.cursor >= m.zoneStart && m.cursor <= m.zoneStart + m.zoneSize;
  if (inZone) m.hits++; m.results.push(inZone);
  const fb = $('msFeedback');
  if (fb) { fb.className = 'ms-feedback ' + (inZone ? 'good' : 'bad'); fb.textContent = inZone ? 'Parfait, dans la zone ! ✓' : (m.roundDeadline <= Date.now() ? 'Trop tard !' : 'Raté… hors de la zone.'); }
  const cursor = $('msCursor'); if (cursor) cursor.style.background = inZone ? '#34d399' : '#f87171';
  setTimeout(() => {
    if (state.mission !== m || m.phase !== 'active') return;
    m.round++;
    if (m.round >= m.rounds) { endOverlayMission(m.hits >= 2, m.hits / m.rounds); }
    else { setupTimingRound(m); renderMissionOverlay(); startMissionTicker(); }
  }, 1050);
}
function finishJobShift(m, success, ratio) {
  const job = JOB_BY_ID[m.jobId]; if (!job) return;
  const p = state.player, base = jobSalary(state), r = clampN(ratio || 0, 0, 1);
  const pay = Math.round(base * (success ? 0.85 + 0.35 * r : 0.3));
  const xp = Math.round(success ? 18 + 18 * r : 6);
  receiveAmount(pay, `Salaire — ${job.title}`); addXp(state, xp);
  let promo = null, perf = 0, text = '';
  if (m.type === 'quiz') text = `${m.correct}/${m.questions.length} bonnes réponses.`;
  else if (m.type === 'timing') text = `${m.hits}/${m.rounds} manches réussies.`;
  else text = success ? (m.kind === 'delivery' ? 'Toutes les livraisons ont été effectuées dans les temps.' : 'Toutes les étapes de la patrouille ont été couvertes.') : 'Le temps est écoulé avant la fin de la mission.';
  if (success) {
    p.stats.shifts = (p.stats.shifts || 0) + 1; p.stats.missions = (p.stats.missions || 0) + 1; p.jobPerf = (p.jobPerf || 0) + 1; perf = 1;
    completeObjective(state, 'work');
    if (p.jobPerf >= 3 && p.jobLevel < 2) { p.jobLevel = 2; promo = 2; notify(state, '📈', 'Promotion !', `Vous êtes désormais ${job.title} niveau 2 (+25 % de salaire).`, 'success'); }
    else if (p.jobPerf >= 8 && p.jobLevel < 3) { p.jobLevel = 3; promo = 3; notify(state, '📈', 'Promotion !', `Vous êtes désormais ${job.title} niveau 3 (+55 % de salaire).`, 'success'); }
    applyNeeds({ energy: -12, mood: 6 });
  } else { applyNeeds({ energy: -8, mood: -5 }); }
  m.result = { success, pay, xp, ratio: r, promo, perf, text };
  m.phase = 'done';
  notify(state, success ? '🎉' : '😅', success ? 'Mission réussie !' : 'Mission terminée', `${fmtMoney(pay)} · +${xp} XP${promo ? ' · Promotion niveau ' + promo : ''}`, success ? 'success' : 'info');
  persist();
}
function endOverlayMission(success, ratio) { const m = state.mission; if (!m) return; finishJobShift(m, success, ratio); renderMissionOverlay(); }
function abandonMission() {
  const had = !!state.mission; clearInterval(missionInterval); missionInterval = null; hideMissionOverlay();
  if (had) { state.mission = null; notify(state, '🚪', 'Mission abandonnée', 'Aucune récompense versée.', 'warn'); persist(); }
  updateHud(true);
}
function updateNavMission(now) {
  const m = state.mission; if (!m || m.type !== 'nav' || m.phase !== 'active') return;
  const p = state.player;
  if (now >= m.deadline) { finishJobShift(m, false, 0); openMissionOverlay(); return; }
  const t = m.targets[m.index]; if (!t) return;
  const reach = state.driving ? 86 : 64;
  if (Math.hypot(p.x - t.x, p.y - t.y) <= reach) {
    m.index++; addXp(state, 4);
    if (m.index >= m.targets.length) { finishJobShift(m, true, 1); openMissionOverlay(); }
    else { notify(state, m.kind === 'delivery' ? '📦' : '🚓', m.kind === 'delivery' ? 'Livraison effectuée' : 'Point contrôlé', `${t.label} · ${m.index}/${m.targets.length}`, 'success'); persist(); }
  }
}
function missionBriefingHTML(m) {
  const job = JOB_BY_ID[m.jobId], paying = fmtMoney(jobSalary(state));
  const active = m.phase === 'active';
  const steps = m.type === 'nav'
    ? (m.kind === 'delivery'
      ? ['Rendez-vous aux points de livraison indiqués sur la carte.', 'Vous pouvez y aller à pied ou en véhicule.', 'Chaque colis livré rapporte de l’XP.']
      : ['Courez ou roulez jusqu’aux points de contrôle.', 'Restez vigilant(e) et couvrez toute la zone.', 'Chaque point contrôlé rapporte de l’XP.'])
    : [];
  return `<div class="ms-order"><small>${active ? 'MISSION EN COURS' : 'BRIEFING'}</small><b>${esc(m.title)}</b><span>${m.type === 'nav' ? `${m.targets.length} ${m.kind === 'delivery' ? 'livraisons' : 'points de contrôle'} · ${Math.round(m.duration / 1000)} s` : 'Prise de poste'}</span></div>
    ${!active ? `<div class="ph-card" style="background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:12px;margin-bottom:10px"><div style="font-size:11.5px;line-height:1.6;color:#cbd5e1">${steps.map(s => '• ' + esc(s)).join('<br>')}</div></div>` : ''}
    ${active && m.type === 'nav' ? `<div class="ms-order" style="margin-top:0"><small>PROCHAINE ÉTAPE</small><b>${esc(m.targets[m.index]?.label || '')}</b><span>Étape ${Math.min(m.index + 1, m.targets.length)}/${m.targets.length} · ${fmtTimer(m.deadline - Date.now())} restantes</span></div>` : ''}
    <div class="ms-reward"><span class="gold">≈ ${paying}</span><span class="green">+XP</span><span>Durée ${Math.round((m.duration || 0) / 1000)} s</span></div>
    <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
      ${active ? `<button class="btn btn-primary btn-compact" data-mact="resume">Reprendre la mission</button>` : `<button class="btn btn-primary btn-compact" data-mact="begin">Commencer la mission</button>`}
      <button class="btn btn-ghost btn-compact" data-mact="abandon">Abandonner</button>
    </div>`;
}
function renderMissionOverlay() {
  const m = state?.mission; if (!m) { hideMissionOverlay(); return; }
  $('missionOverlay').classList.remove('hidden');
  const job = JOB_BY_ID[m.jobId];
  $('missionOverlayTitle').textContent = m.title || job?.title || 'Mission';
  const body = $('missionOverlayBody');
  if (m.phase === 'done' && m.result) {
    clearInterval(missionInterval); missionInterval = null;
    $('missionOverlayKicker').textContent = m.result.success ? 'MISSION ACCOMPLIE' : 'FIN DE MISSION';
    const r = m.result;
    body.innerHTML = `<div class="ms-result"><div class="ms-result-icon">${r.success ? '🎉' : '😅'}</div><h3>${r.success ? 'Mission réussie !' : 'Mission terminée'}</h3><p>${esc(r.text)}</p><div class="ms-reward"><span class="gold">${fmtMoney(r.pay)}</span><span class="green">+${r.xp} XP</span>${r.perf ? '<span>Performance +1</span>' : ''}${r.promo ? `<span class="gold">Promotion : niveau ${r.promo}</span>` : ''}</div><button class="btn btn-primary btn-compact" data-mact="close-result">Terminer</button></div>`;
    return;
  }
  if (m.type === 'nav') {
    $('missionOverlayKicker').textContent = 'MISSION DE TRAVAIL';
    body.innerHTML = missionBriefingHTML(m); return;
  }
  if (m.type === 'quiz') {
    $('missionOverlayKicker').textContent = job.missionType === 'service' ? 'SERVICE EN COURS' : 'ÉPREUVE PROFESSIONNELLE';
    const q = m.questions[m.round]; const left = Math.max(0, m.roundDeadline - Date.now());
    body.innerHTML = `<div class="ms-top"><div class="ms-progress">${m.questions.map((_, i) => `<i class="${i < m.round ? 'done' : ''}"></i>`).join('')}</div><div class="ms-timer" id="msTimer">${fmtTimer(left)}</div></div>
      <div class="ms-order"><small>${esc(q.kicker)}</small><b>${esc(q.prompt)}</b><span>${esc(q.sub)}</span></div>
      <div class="ms-options">${q.options.map((o, i) => `<button class="ms-option" data-opt="${i}"><span style="font-size:13px;font-weight:900;width:24px;height:24px;border-radius:50%;background:rgba(255,255,255,.12);display:grid;place-items:center;flex:none">${'ABCD'[i]}</span>${esc(o)}</button>`).join('')}</div>
      <div class="ms-feedback" id="msFeedback"></div>`;
    return;
  }
  if (m.type === 'timing') {
    $('missionOverlayKicker').textContent = 'ATELIER CHRONOMÉTRÉ';
    const left = Math.max(0, m.roundDeadline - Date.now());
    body.innerHTML = `<div class="ms-top"><div class="ms-progress">${Array.from({ length: m.rounds }, (_, i) => `<i class="${i < m.round ? 'done' : ''}"></i>`).join('')}</div><div class="ms-timer" id="msTimer">${fmtTimer(left)}</div></div>
      <div class="ms-order"><small>MANCHE ${m.round + 1} / ${m.rounds}</small><b>Arrêtez le curseur dans la zone verte</b><span>Précision requise pour réussir le service</span></div>
      <div class="ms-timing-wrap"><div class="ms-timing-track"><div class="ms-timing-zone" style="left:${m.zoneStart}%;width:${m.zoneSize}%"></div><div class="ms-timing-cursor" id="msCursor" style="left:${m.cursor}%"></div></div><button class="ms-stop-btn" id="msStopBtn">STOP !</button></div>
      <div class="ms-feedback" id="msFeedback">Manches réussies : ${m.hits}</div>`;
    return;
  }
}

/* ================= DIALOGUE PNJ ================= */
function bumpFriendship(npcId, amount) {
  const rel = getRelationship(state, npcId); rel.friendship = clamp(rel.friendship + amount);
  if (rel.friendship >= 40) { if (['inconnu', 'connaissance'].includes(rel.status)) rel.status = 'ami'; completeObjective(state, 'friend'); }
  return rel;
}
function openDialogue(npcId) {
  const npc = getNpcById(state, npcId); if (!npc) return;
  closePhone(); state.dialogueNpcId = npcId; npc.emotion = getNpcEmotion(npc);
  state._dlgLine = pick(DIALOGUE_LINES.greet);
  $('dialogueOverlay').classList.remove('hidden');
  renderDialogue(); persist();
}
function closeDialogue() { state.dialogueNpcId = null; $('dialogueOverlay').classList.add('hidden'); }
function renderDialogue(keepLine = false) {
  const npc = getNpcById(state, state.dialogueNpcId); if (!npc) return;
  const p = state.player, rel = getRelationship(state, npc.id), emo = getNpcEmotion(npc);
  const employer = npc.employer ? BUILDING_BY_ID[npc.employer] : null;
  $('dialogueName').textContent = npcFullName(npc);
  $('dialogueMeta').textContent = `${npc.age} ans · ${npc.jobTitle}${employer ? ' · ' + employer.name : ''}`;
  $('dialogueEmotion').textContent = `${emo.icon} ${emo.label}`;
  $('dialogueRelLabel').textContent = relationshipLabel(rel);
  const barVal = ['marié', 'fiancé', 'petit ami'].includes(rel.status) ? Math.max(rel.friendship, rel.romance) : rel.friendship;
  $('dialogueRelBar').style.width = clamp(barVal) + '%';
  $('dialogueRelValue').textContent = Math.round(barVal) + '%';
  drawAvatar($('dialogueAvatar').getContext('2d'), npc.appearance, 112);
  if (!keepLine) $('dialogueText').textContent = state._dlgLine || pick(DIALOGUE_LINES.greet);
  const home = BUILDING_BY_ID[npc.homeId];
  const mem = (npc.memory || []).slice(0, 2).map(m => esc(m)).join(' · ');
  $('dialogueProfile').innerHTML = `
    <div class="dp-cell"><small>Personnalité</small><b>${esc(npc.personality)}</b></div>
    <div class="dp-cell"><small>Caractère</small><b>${esc(npc.character)}</b></div>
    <div class="dp-cell"><small>Humeur</small><b>${emo.icon} ${esc(emo.label)}</b></div>
    <div class="dp-cell"><small>Emploi</small><b>${esc(npc.jobTitle)}</b></div>
    <div class="dp-cell"><small>Employeur</small><b>${esc(employer ? employer.name : '—')}</b></div>
    <div class="dp-cell"><small>Domicile</small><b>${esc(home ? home.name : 'Nova-Vie')}</b></div>
    <div class="dp-cell wide"><small>Souvenirs</small><b title="${esc((npc.memory || []).join(' · '))}">${mem || 'Aucun souvenir particulier.'}</b></div>`;
  const day = gameDate(state.clock).day;
  const acts = [];
  const add = (dact, icon, title, sub, cls = '', disabled = false) => acts.push(`<button class="dlg-btn ${cls}" data-dact="${dact}" ${disabled ? 'disabled' : ''}><span>${icon}</span><div>${esc(title)}<small>${esc(sub)}</small></div></button>`);
  add('chat', '💬', 'Discuter', 'Amitié + · 8 min');
  add('compliment', '🌟', 'Faire un compliment', 'Amitié + · Romance +');
  add('coffee', '☕', 'Offrir un café', `${fmtMoney(6)} · Amitié ++`, '', p.bank + p.cash < 6);
  add('flirt', '💘', 'Draguer', npc.spouseId && npc.spouseId !== 'player' ? 'Déjà marié(e)' : 'Romance + si assez proche', 'romance', !!(p.spouseId && p.spouseId !== npc.id));
  add('help', '🤝', 'Rendre service', npc.lastHelpDay === day ? 'Déjà aidé(e) aujourd’hui' : 'Amitié + · Pourboire éventuel', '', npc.lastHelpDay === day);
  if (rel.friendship >= 40 && ['inconnu', 'voisin', 'collègue', 'connaissance'].includes(rel.status)) add('friend', '🫂', 'Devenir ami(e)', 'Officialiser votre amitié', 'gold');
  if (rel.status === 'ami' && rel.romance >= 45 && !p.partnerId && !npc.spouseId && !npc.playerPartner) add('partner', '💞', 'Se mettre en couple', 'Romance ≥ 45 · Cœur libre', 'romance');
  if (rel.status === 'petit ami' && !p.spouseId) add('propose', '💍', 'Demander en mariage', `Bague : ${fmtMoney(300)}`, 'gold', p.bank + p.cash < 300);
  if (p.spouseId === npc.id && rel.status === 'marié' && (p.children || []).length < 3 && rel.friendship >= 60) add('baby', '👶', 'Fonder une famille', 'Agrandir votre foyer', 'gold');
  $('dialogueActions').innerHTML = acts.join('');
}
function handleDialogueAction(dact) {
  const npc = getNpcById(state, state.dialogueNpcId); if (!npc) return;
  const p = state.player, rel = getRelationship(state, npc.id), day = gameDate(state.clock).day;
  let line = '';
  const remember = text => { npc.memory = npc.memory || []; npc.memory.unshift(text); if (npc.memory.length > 8) npc.memory.length = 8; };
  switch (dact) {
    case 'chat': {
      bumpFriendship(npc.id, 4 + Math.floor(Math.random() * 4)); line = pick(DIALOGUE_LINES.chat);
      remember(`A discuté avec ${p.firstName} ${p.lastName}.`); advanceTime(state, 8); break;
    }
    case 'compliment': {
      bumpFriendship(npc.id, 6); rel.romance = clamp(rel.romance + 2); line = pick(DIALOGUE_LINES.compliment); advanceTime(state, 5); break;
    }
    case 'coffee': {
      if (!payAmount(6, `Café offert à ${npc.firstName}`, true)) { showToast({ icon: '💳', title: 'Fonds insuffisants', type: 'warn' }); return; }
      bumpFriendship(npc.id, 9); rel.romance = clamp(rel.romance + 4); applyNeeds({ mood: 4, thirst: 8 }); advanceTime(state, 20);
      line = pick(DIALOGUE_LINES.coffee); remember(`A pris un café avec ${p.firstName} ${p.lastName}.`); break;
    }
    case 'flirt': {
      if ((npc.spouseId && npc.spouseId !== 'player') || (p.spouseId && p.spouseId !== npc.id)) { line = pick(DIALOGUE_LINES.married); bumpFriendship(npc.id, -1); }
      else if (rel.friendship < 18 && rel.romance < 20) { line = pick(DIALOGUE_LINES.flirtFail); }
      else { rel.romance = clamp(rel.romance + 6 + Math.floor(Math.random() * 4)); bumpFriendship(npc.id, 2); line = pick(DIALOGUE_LINES.flirt); advanceTime(state, 8); remember(`A flirté avec ${p.firstName} ${p.lastName}.`); }
      break;
    }
    case 'help': {
      if (npc.lastHelpDay === day) { line = 'Tu m’as déjà bien aidé(e) aujourd’hui, merci encore !'; break; }
      npc.lastHelpDay = day; bumpFriendship(npc.id, 8); line = pick(DIALOGUE_LINES.help); advanceTime(state, 15);
      const tip = 10 + Math.floor(Math.random() * 21);
      if (npc.money >= tip) { npc.money -= tip; p.cash = Math.round((p.cash + tip) * 100) / 100; p.transactions.unshift({ label: `Pourboire de ${npc.firstName}`, amount: tip, day, clock: state.clock }); showToast({ icon: '💶', title: `Pourboire de ${npc.firstName}`, text: `+${fmtMoney(tip)} en espèces.`, type: 'success' }); }
      remember(`A été aidé(e) par ${p.firstName} ${p.lastName}.`); break;
    }
    case 'friend': {
      if (rel.friendship >= 40) { rel.status = 'ami'; line = pick(DIALOGUE_LINES.friend); p.stats.friends = (p.stats.friends || 0) + 1; completeObjective(state, 'friend'); if (!npc.friendsIds.includes('player')) npc.friendsIds.push('player'); remember(`Est ami(e) avec ${p.firstName} ${p.lastName}.`); addXp(state, 15); }
      else line = 'On apprend encore à se connaître, tu ne crois pas ?';
      break;
    }
    case 'partner': {
      if (rel.status === 'ami' && rel.romance >= 45 && !p.partnerId && !npc.spouseId && !npc.playerPartner) {
        p.partnerId = npc.id; npc.partnerId = 'player'; npc.playerPartner = true; rel.status = 'petit ami'; rel.romance = clamp(rel.romance + 10);
        line = pick(DIALOGUE_LINES.date); addXp(state, 35); notify(state, '💞', 'En couple !', `${npcFullName(npc)} et vous êtes désormais en couple.`, 'success');
        state.worldEvents.unshift({ day, text: `${p.firstName} ${p.lastName} et ${npcFullName(npc)} sont en couple.` });
        remember(`Est en couple avec ${p.firstName} ${p.lastName}.`);
      } else line = 'Doucement… laisse-moi encore un peu de temps.';
      break;
    }
    case 'propose': {
      if (rel.status === 'petit ami' && !p.spouseId) {
        if (!payAmount(300, 'Bague de fiançailles')) { showToast({ icon: '💳', title: 'Fonds insuffisants', text: 'La bague coûte 300 €.', type: 'warn' }); return; }
        p.partnerId = npc.id; npc.partnerId = 'player'; npc.playerPartner = true; rel.status = 'fiancé'; rel.romance = 100; rel.friendship = clamp(rel.friendship + 10);
        line = pick(DIALOGUE_LINES.proposal); addXp(state, 80); notify(state, '💍', 'Fiançailles acceptées !', `Passez à la mairie pour célébrer votre mariage.`, 'success');
        state.worldEvents.unshift({ day, text: `Fiançailles de ${p.firstName} ${p.lastName} et ${npcFullName(npc)} !` });
        remember(`S'est fiancé(e) avec ${p.firstName} ${p.lastName}.`);
      } else line = 'Pas comme ça…';
      break;
    }
    case 'baby': {
      if (p.spouseId === npc.id && rel.status === 'marié' && (p.children || []).length < 3) {
        const name = pick(['Léa', 'Noah', 'Emma', 'Lucas', 'Mila', 'Hugo', 'Zoé', 'Adam', 'Inès', 'Tom']);
        p.children.push({ name, age: 0, otherParentId: npc.id, day }); addXp(state, 60); line = pick(DIALOGUE_LINES.baby);
        applyNeeds({ mood: 12 }); notify(state, '👶', 'Bienvenue bébé !', `${name} agrandit la famille.`, 'success');
        state.worldEvents.unshift({ day, text: `${p.firstName} et ${npc.firstName} accueillent ${name} !` });
      } else line = 'Pas maintenant…';
      break;
    }
    default: line = '…';
  }
  state._dlgLine = line; renderDialogue(true); persist(); updateHud(true);
}

/* ================= TÉLÉPHONE ================= */
function phoneHeader(title, sub = '', icon = '', back = 'home') {
  return `<div class="ph-header"><button class="ph-back" data-act="open-app" data-app="${back}" aria-label="Retour">‹</button><div class="ph-title">${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ''}</div><span class="ph-head-icon">${icon}</span></div>`;
}
function openPhone(app = 'home') {
  if (!state?.started) return;
  state.phone.open = true; state.phone.app = app; phoneView.app = app; phoneView.params = {};
  $('phoneOverlay').classList.remove('hidden'); state.player.moving = false;
  if (completeObjective(state, 'phone')) persist();
  if (app === 'messages') { state.player.unreadMessages = 0; }
  renderPhone(); updateHud(true);
}
function closePhone() {
  if (!state) return;
  state.phone.open = false; $('phoneOverlay').classList.add('hidden'); updateHud(true);
}
function showPhoneView(app, params = {}) {
  phoneView.app = app; phoneView.params = params; state.phone.app = app;
  if (app === 'messages') state.player.unreadMessages = 0;
  renderPhone(); $('phoneScreen').scrollTop = 0;
  if (app === 'messages' && params.thread) renderPhone(true);
  updateHud(true);
}
function renderPhone(scrollBottom = false) {
  if (!state) return;
  const screen = $('phoneScreen'); const prevScroll = screen.scrollTop; const app = phoneView.app;
  let html = '';
  switch (app) {
    case 'home': html = phHome(); break;
    case 'bank': html = phBank(); break;
    case 'jobs': html = phJobs(); break;
    case 'immo': html = phImmo(); break;
    case 'vehicles': html = phVehicles(); break;
    case 'business': html = phBusiness(); break;
    case 'stocks': html = phStocks(); break;
    case 'messages': html = phMessages(); break;
    case 'contacts': html = phContacts(); break;
    case 'social': html = phSocial(); break;
    case 'map': html = phMap(); break;
    case 'calendar': html = phCalendar(); break;
    case 'profile': html = phProfile(); break;
    case 'settings': html = phSettings(); break;
    default: html = phHome();
  }
  screen.innerHTML = html;
  if (app === 'map') { const c = $('phoneMap'); if (c) drawMinimap(c, state, null); }
  if (app === 'profile') { const c = $('profileAvatar'); if (c) drawAvatar(c.getContext('2d'), state.player.appearance, 200); }
  if (scrollBottom) screen.scrollTop = screen.scrollHeight; else screen.scrollTop = prevScroll;
}
function phHome() {
  const p = state.player, d = gameDate(state.clock), w = weatherInfo(state.weather.type), dist = getDistrictAt(p.x, p.y).name;
  const appBtn = (a, small = false) => `<button class="ph-app" data-act="open-app" data-app="${a.id}"><div class="ph-app-icon" style="${small ? '' : ''}background:${a.bg}">${a.icon}${a.badge === 'messages' && (p.unreadMessages || 0) > 0 ? '<span class="dot"></span>' : ''}</div><span>${a.name}</span></button>`;
  return `<div class="ph-home">
    <div class="ph-clock" id="phClock">${d.time}</div>
    <div class="ph-date" id="phDate">${d.dateLabel} · ${esc(dist)}</div>
    <div class="ph-widget"><div><b>${w.icon} ${w.label} · ${Math.round(state.weather.temp)}°C</b><small>${esc(dist)} · ${esc(p.firstName)} ${esc(p.lastName)}</small></div><div class="ph-w-icon">${w.icon}</div></div>
    <div class="ph-apps">${PHONE_APPS.map(a => appBtn(a)).join('')}</div>
    <div class="ph-dock">${DOCK_APPS.map(id => APP_BY_ID[id]).map(a => appBtn(a, true)).join('')}</div>
  </div>`;
}
function phStat(cls, value, label) { return `<div class="ph-stat ${cls}"><b>${value}</b><small>${label}</small></div>`; }
function phTransactionList(limit = 10) {
  const p = state.player; if (!p.transactions?.length) return '<div class="ph-empty"><span>🧾</span>Aucune transaction pour le moment.</div>';
  return `<div class="ph-card">${p.transactions.slice(0, limit).map(t => `<div class="ph-row between" style="padding:7px 0;border-bottom:1px solid rgba(255,255,255,.05)"><div class="ph-grow"><div class="ph-name" style="font-size:11.5px">${esc(t.label)}</div><div class="ph-sub">Jour ${t.day}${t.clock != null ? ' · ' + gameDate(t.clock).time : ''}</div></div><b style="font-size:11.5px;white-space:nowrap;color:${t.amount >= 0 ? '#5eead4' : '#fca5a5'}">${t.amount >= 0 ? '+' : ''}${fmtMoney(t.amount, Math.abs(t.amount) % 1 ? 2 : 0)}</b></div>`).join('')}</div>`;
}
function phBank() {
  const p = state.player, day = gameDate(state.clock).day;
  const loans = (p.loans || []).map(l => {
    const total = l.principal || l.amount || l.remaining; const paid = clampN((1 - l.remaining / total) * 100, 0, 100);
    return `<div class="ph-card"><div class="ph-row between"><div><div class="ph-name">${esc(l.name)}</div><div class="ph-sub">Reste ${fmtMoney(l.remaining)} · ${l.weeksLeft} sem. · ${fmtMoney(l.weeklyPayment)}/sem.</div></div><span class="ph-tag amber">Jour ${l.nextDay}</span></div><div class="ph-progress amber"><i style="width:${paid}%"></i></div></div>`;
  }).join('');
  const offers = LOAN_OFFERS.map(o => {
    const active = (p.loans || []).some(l => l.offerId === o.id);
    const weekly = Math.round(o.amount * (1 + o.rate) / o.weeks * 100) / 100;
    return `<div class="ph-card"><div class="ph-row between"><div class="ph-grow"><div class="ph-name">${esc(o.name)} · ${fmtMoney(o.amount)}</div><div class="ph-sub">${esc(o.desc)}</div><div class="ph-sub">${o.weeks} semaines · ${fmtMoney(weekly)}/sem. · taux ${Math.round(o.rate * 100)} %</div></div><button class="ph-btn primary sm" data-act="take-loan" data-id="${o.id}" ${active ? 'disabled' : ''}>${active ? 'En cours' : 'Emprunter'}</button></div></div>`;
  }).join('');
  return `<div class="ph-view">${phoneHeader('Banque Nova', `${p.firstName} ${p.lastName} · Client fidèle`, '🏦')}
    <div class="ph-card highlight"><div class="ph-sub">Compte courant</div><div class="ph-money">${fmtMoney(p.bank)} <small>· ${fmtMoney(p.cash)} en espèces</small></div>
      <div class="ph-grid3" style="margin-top:10px">${phStat('blue', fmtMoney(p.savings), 'Épargne')}${phStat('green', fmtMoney(p.bank + p.cash), 'Patrimoine liquide')}${phStat('amber', (p.ownedProperties || []).length, 'Biens immobiliers')}</div>
      <div class="ph-btn-row" style="margin-top:10px"><button class="ph-btn sm" data-act="bank-deposit">Déposer 100 €</button><button class="ph-btn sm" data-act="bank-withdraw">Retirer 100 €</button><button class="ph-btn sm" data-act="bank-save">Épargner 100 €</button><button class="ph-btn sm" data-act="bank-unsave">Retirer épargne</button></div>
    </div>
    <div class="ph-section-title">Crédits en cours</div>${loans || '<div class="ph-empty" style="padding:14px"><span>✅</span>Aucun crédit en cours.</div>'}
    <div class="ph-section-title">Nos offres de prêt</div>${offers}
    <div class="ph-section-title">Dernières opérations</div>${phTransactionList(10)}
  </div>`;
}
function phJobs() {
  const p = state.player, job = getJob(state), cat = phoneView.params.jobCat || 'all';
  const cats = [['all', 'Tous'], ...Object.entries(JOB_CATEGORIES).map(([id, c]) => [id, c.name])];
  const current = job ? `<div class="ph-card highlight"><div class="ph-row"><div class="ph-avatar lg" style="background:linear-gradient(135deg,#f59e0b,#d97706);font-size:24px">${job.icon}</div><div class="ph-grow"><div class="ph-name">${esc(job.title)}</div><div class="ph-sub">${esc(BUILDING_BY_ID[job.employer].name)} · Niveau ${p.jobLevel}</div><div class="ph-sub">${job.start}h–${job.end}h · ${fmtMoney(jobSalary(state))} / service · ${SKILL_NAMES[job.skill] || job.skill}</div></div></div>
    <div class="ph-progress"><i style="width:${p.jobLevel >= 3 ? 100 : Math.round((p.jobPerf || 0) / (p.jobLevel === 1 ? 3 : 8) * 100)}%"></i></div>
    <div class="ph-sub" style="margin-top:4px">${p.jobLevel >= 3 ? 'Niveau maximal atteint' : `Prochaine promotion : ${p.jobLevel === 1 ? 3 : 8} services réussis`} · Performance ${p.jobPerf || 0}</div>
    <div class="ph-btn-row" style="margin-top:9px"><button class="ph-btn primary" data-act="job-work">Prendre mon service</button><button class="ph-btn danger" data-act="job-quit">Démissionner</button></div></div>` : `<div class="ph-card"><div class="ph-sub">Vous n’avez pas d’emploi. Choisissez un métier ci-dessous et postulez !</div></div>`;
  const list = JOBS.filter(j => cat === 'all' || j.category === cat).map(j => {
    const cert = j.cert ? CERT_BY_ID[j.cert] : null; const hasCert = !cert || p.certs.includes(cert.id);
    const isCurrent = p.jobId === j.id; const c = JOB_CATEGORIES[j.category];
    return `<div class="ph-card"><div class="ph-row top"><div class="ph-avatar" style="background:${avatarColor(j.id)};font-size:19px">${j.icon}</div><div class="ph-grow"><div class="ph-name">${esc(j.title)}</div><div class="ph-sub">${esc(BUILDING_BY_ID[j.employer].name)} · ${esc(c.name)}</div><div class="ph-sub">${j.start}h–${j.end}h · ${fmtMoney(j.salary * 20)}/mois · ${SKILL_NAMES[j.skill] || j.skill}</div><div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:5px">${cert ? `<span class="ph-tag ${hasCert ? 'green' : 'amber'}">${cert.icon} ${esc(cert.name)}</span>` : '<span class="ph-tag green">Sans diplôme</span>'}<span class="ph-tag blue">${j.missionType === 'delivery' ? 'Livraisons' : j.missionType === 'patrol' ? 'Patrouille' : j.missionType === 'timing' ? 'Précision' : j.missionType === 'service' ? 'Service' : 'Quiz'}</span></div></div><button class="ph-btn ${isCurrent ? '' : 'primary'} sm" data-act="job-apply" data-id="${j.id}" ${isCurrent || !hasCert ? 'disabled' : ''}>${isCurrent ? 'Actuel' : hasCert ? 'Postuler' : 'Diplôme requis'}</button></div></div>`;
  }).join('');
  return `<div class="ph-view">${phoneHeader('Emplois', 'France Travail · Nova-Vie', '💼')}
    <div class="ph-section-title">Mon emploi</div>${current}
    <div class="ph-section-title">Offres disponibles (${JOBS.length})</div>
    <div class="ph-tabs">${cats.map(([id, name]) => `<button class="ph-tab ${cat === id ? 'active' : ''}" data-act="job-cat" data-cat="${id}">${esc(name)}</button>`).join('')}</div>
    ${list}
  </div>`;
}
function phImmo() {
  const p = state.player;
  let current = '';
  if (p.rentedPropertyId && PROPERTY_BY_ID[p.rentedPropertyId]) {
    const pr = PROPERTY_BY_ID[p.rentedPropertyId];
    current = `<div class="ph-card highlight"><div class="ph-row"><div class="ph-avatar lg" style="background:${pr.gradient};font-size:22px">${pr.icon}</div><div class="ph-grow"><div class="ph-name">${esc(pr.name)}</div><div class="ph-sub">Location · ${esc(pr.district)}</div><div class="ph-sub">Loyer ${fmtMoney(pr.rent)}/sem. · prochain prélèvement jour ${p.nextRentDay}</div></div></div></div>`;
  } else {
    const owned = PROPERTIES.find(pr => p.ownedProperties.includes(pr.id) && pr.buildingId === p.homeId);
    current = owned ? `<div class="ph-card highlight"><div class="ph-row"><div class="ph-avatar lg" style="background:${owned.gradient};font-size:22px">${owned.icon}</div><div class="ph-grow"><div class="ph-name">${esc(owned.name)}</div><div class="ph-sub">Propriétaire · ${esc(owned.district)}</div><div class="ph-sub">${owned.surface} m² · ${owned.beds} chambres · aucune charge de loyer</div></div></div></div>` : '';
  }
  const ownedCount = (p.ownedProperties || []).length;
  const cards = PROPERTIES.map(pr => {
    const owned = p.ownedProperties.includes(pr.id), renting = p.rentedPropertyId === pr.id, isHome = p.homeId === pr.buildingId && !renting;
    let btns = '';
    if (owned) {
      if (!isHome) btns += `<button class="ph-btn ${renting ? '' : 'primary'} sm" data-act="prop-live" data-id="${pr.id}">Habiter</button>`;
      btns += `<button class="ph-btn sm" data-act="prop-rentout" data-id="${pr.id}">${p.rentedOut?.[pr.id] ? 'Retirer de la location' : 'Mettre en location'}</button>`;
    } else {
      btns += `<button class="ph-btn primary sm" data-act="prop-buy" data-id="${pr.id}" ${p.bank + p.cash < pr.price ? 'disabled' : ''}>Acheter · ${fmtMoney(pr.price)}</button>`;
      btns += furn(pr, renting, p);
    }
    return `<div class="ph-card"><div class="ph-prop-art" style="background:${pr.gradient}"><b>${pr.icon}</b><span>${pr.surface} m² · ${pr.beds} ch.</span></div><div class="ph-row between"><div><div class="ph-name">${esc(pr.name)}</div><div class="ph-sub">${esc(pr.district)}${isHome ? ' · Votre résidence' : renting ? ' · Loué par vous' : owned ? ' · Votre bien' : ''}</div></div><b style="font-size:12px;color:#5eead4">${fmtMoney(pr.price)}</b></div><div class="ph-sub" style="margin-top:4px">${esc(pr.desc)}</div><div class="ph-sub">Loyer estimé : ${fmtMoney(pr.rent)}/sem.${p.rentedOut?.[pr.id] ? ` · Revenu net : ${fmtMoney(Math.round(pr.rent * 0.8))}/sem.` : ''}</div><div class="ph-btn-row" style="margin-top:8px">${btns}</div></div>`;
  }).join('');
  return `<div class="ph-view">${phoneHeader('Immobilier Horizon', `${ownedCount} bien${ownedCount > 1 ? 's' : ''} · ${fmtMoney(p.bank + p.cash)} disponibles`, '🏠')}
    <div class="ph-section-title">Mon logement</div>${current || '<div class="ph-card"><div class="ph-sub">Aucun logement actif.</div></div>'}
    <div class="ph-grid2" style="margin-bottom:10px">${phStat('green', ownedCount, 'Biens possédés')}${phStat('blue', p.rentAmount ? fmtMoney(p.rentAmount) + '/sem.' : '0 €', 'Loyer actuel')}</div>
    <div class="ph-section-title">Annonces</div>${cards}
  </div>`;
}
function furn(pr, renting, p) {
  return `<button class="ph-btn ${renting ? '' : ''} sm" data-act="prop-rent" data-id="${pr.id}" ${renting ? 'disabled' : ''}>${renting ? 'Location en cours' : `Louer · ${fmtMoney(pr.rent)}/sem.`}</button>`;
}
function phVehicles() {
  const p = state.player, owned = state.vehicles.filter(v => v.owned && !v.ambient);
  const ownedHTML = owned.map(v => {
    const model = VEHICLE_MODELS.find(m => m.id === v.modelId) || VEHICLE_MODELS[0];
    const driving = state.driving?.vehicleId === v.id;
    return `<div class="ph-card"><div class="ph-row"><div class="ph-avatar lg" style="background:${avatarColor(v.id)};font-size:24px">${model.icon}</div><div class="ph-grow"><div class="ph-name">${esc(v.name)}</div><div class="ph-sub">${esc(model.name)} · ${driving ? 'En cours de conduite' : 'Garé à Nova-Vie'}</div><div class="ph-sub">Carburant ${Math.round(v.fuel)} % · État ${Math.round(v.condition)} %</div></div></div>
      <div class="ph-progress" style="margin-top:8px"><i style="width:${Math.round(v.fuel)}%"></i></div>
      <div class="ph-progress amber" style="margin-top:4px"><i style="width:${Math.round(v.condition)}%"></i></div>
      <div class="ph-btn-row" style="margin-top:8px"><button class="ph-btn sm" data-act="veh-call" data-id="${v.id}" ${driving ? 'disabled' : ''}>Rapatrier · ${fmtMoney(15)}</button></div></div>`;
  }).join('');
  const dealer = VEHICLE_MODELS.map(m => {
    const count = owned.filter(v => v.modelId === m.id).length;
    return `<div class="ph-card"><div class="ph-row"><div class="ph-avatar lg" style="background:linear-gradient(135deg,${m.color},#0f172a);font-size:24px">${m.icon}</div><div class="ph-grow"><div class="ph-name">${esc(m.name)}${count ? ` <span class="ph-tag green">×${count}</span>` : ''}</div><div class="ph-sub">${esc(m.desc)}</div><div class="ph-sub">Vitesse ×${m.speed} · ${m.price ? fmtMoney(m.price) : 'Offerte à l’embauche'}</div></div><button class="ph-btn primary sm" data-act="veh-buy" data-id="${m.id}" ${m.id === 'compacte' && count > 0 ? 'disabled' : ''}>${m.id === 'compacte' && count > 0 ? 'Possédée' : 'Acheter'}</button></div></div>`;
  }).join('');
  return `<div class="ph-view">${phoneHeader('AutoPro', 'Showroom & rapatriement', '🚗')}
    <div class="ph-section-title">Mes véhicules (${owned.length})</div>${ownedHTML || '<div class="ph-empty"><span>🚗</span>Aucun véhicule.</div>'}
    <div class="ph-section-title">Showroom</div>${dealer}
  </div>`;
}
function phBusiness() {
  const p = state.player, day = gameDate(state.clock).day;
  const b = p.business;
  if (!b) {
    const list = BUSINESS_TYPES.map(t => `<div class="ph-card"><div class="ph-row top"><div class="ph-avatar lg" style="background:${avatarColor(t.id)};font-size:24px">${t.icon}</div><div class="ph-grow"><div class="ph-name">${esc(t.name)}</div><div class="ph-sub">${esc(t.desc)}</div><div class="ph-sub">Revenu de base : ${fmtMoney(t.base)}/jour · Réassort : ${fmtMoney(t.stockCost)}</div></div><button class="ph-btn primary sm" data-act="biz-create" data-id="${t.id}" ${p.bank + p.cash < t.cost ? 'disabled' : ''}>Créer · ${fmtMoney(t.cost)}</button></div></div>`).join('');
    return `<div class="ph-view">${phoneHeader('Nova Business', 'Créez votre entreprise', '🏪')}
      <div class="ph-card highlight"><div class="ph-name">Lancez votre activité</div><div class="ph-sub">Investissez votre capital, réapprovisionnez le stock chaque semaine et récupérez vos recettes. Plus votre réputation monte, plus vous gagnez.</div></div>
      ${list}</div>`;
  }
  const bt = businessType(b.typeId); const upCost = Math.round(bt.cost * 0.6 * b.level);
  const logs = (b.log || []).map(l => `<div class="ph-event"><span class="ev-time">J${l.day}</span><div><b>${esc(l.text)}</b></div></div>`).join('');
  return `<div class="ph-view">${phoneHeader(b.name, `${bt.icon} ${bt.name} · Niveau ${b.level}`, '🏪')}
    <div class="ph-card highlight"><div class="ph-row"><div class="ph-avatar lg" style="background:${avatarColor(bt.id)};font-size:24px">${bt.icon}</div><div class="ph-grow"><div class="ph-name">${esc(b.name)}</div><div class="ph-sub">Réputation ${Math.round(b.rep)} % · Stock ${b.stock} unités</div><div class="ph-sub">Recettes en attente : <b style="color:#5eead4">${fmtMoney(b.pending)}</b></div></div></div>
      <div class="ph-progress" style="margin-top:8px"><i style="width:${clamp(b.rep)}%"></i></div>
      <div class="ph-btn-row" style="margin-top:10px"><button class="ph-btn primary" data-act="biz-collect" ${b.pending <= 0 ? 'disabled' : ''}>Récupérer les recettes</button><button class="ph-btn" data-act="biz-restock">Réapprovisionner · ${fmtMoney(bt.stockCost)}</button><button class="ph-btn" data-act="biz-upgrade" ${b.level >= 5 ? 'disabled' : ''}>Améliorer · ${fmtMoney(upCost)}</button><button class="ph-btn danger" data-act="biz-sell">Vendre</button></div></div>
    <div class="ph-grid3" style="margin-bottom:10px">${phStat('green', fmtMoney(bt.base * b.level), 'Potentiel/jour')}${phStat('amber', b.stock, 'Stock')}${phStat('blue', b.level + '/5', 'Niveau')}</div>
    <div class="ph-section-title">Journal de bord</div>${logs || '<div class="ph-empty"><span>📒</span>Les recettes sont calculées chaque matin à 6 h.</div>'}
  </div>`;
}

function truncate(s, n = 62) { s = String(s ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function getInvest(id) {
  const inv = state.player.investments?.[id];
  if (inv == null) return { shares: 0, avg: 0 };
  if (typeof inv === 'number') return { shares: inv, avg: state.stocks.find(s => s.id === id)?.price || 0 };
  return { shares: inv.shares || 0, avg: inv.avg || 0 };
}
function phStocks() {
  const p = state.player;
  let total = 0, invested = 0, count = 0;
  const rows = state.stocks.map(s => {
    const inv = getInvest(s.id); const value = inv.shares * s.price; total += value; invested += inv.shares * inv.avg; count += inv.shares;
    const chg = s.change || 0, up = chg >= 0;
    const hist = (s.history && s.history.length) ? s.history : [s.price];
    const min = Math.min(...hist), max = Math.max(...hist), span = Math.max(0.01, max - min);
    const bars = hist.slice(-12).map(v => `<i style="flex:1;height:${Math.max(14, Math.round((v - min) / span * 100))}%;background:${up ? '#34d399' : '#f87171'};border-radius:2px 2px 0 0;opacity:.85"></i>`).join('');
    return `<div class="ph-stock-row">
        <div class="ph-stock-logo" style="background:${s.color}">${esc(s.id)}</div>
        <div class="ph-grow"><div class="ph-name" style="font-size:12px">${esc(s.name)}</div><div class="ph-sub">${esc(s.sector)} · ${inv.shares ? `${inv.shares} action${inv.shares > 1 ? 's' : ''} · ${fmtMoney(value)}` : 'Aucune action'}</div></div>
        <div style="text-align:right;flex:none"><b style="font-size:12px">${fmtMoney(s.price, 2)}</b><div class="${up ? 'ph-up' : 'ph-down'}" style="font-size:10px;font-weight:800">${up ? '▲' : '▼'} ${Math.abs(chg).toFixed(2)} %</div></div>
      </div>
      <div class="ph-row" style="gap:6px;margin:-2px 0 9px 42px">
        <div style="display:flex;align-items:flex-end;gap:2px;height:24px;width:62px;flex:none">${bars}</div>
        <button class="ph-btn sm primary" data-act="stock-buy" data-id="${s.id}" ${p.bank + p.cash < s.price ? 'disabled' : ''}>Acheter 1</button>
        <button class="ph-btn sm" data-act="stock-sell" data-id="${s.id}" ${inv.shares <= 0 ? 'disabled' : ''}>Vendre 1</button>
      </div>`;
  }).join('');
  const gain = total - invested;
  return `<div class="ph-view">${phoneHeader('Bourse de Nova-Vie', 'Cours mis à jour chaque matin à 6 h', '📈')}
    <div class="ph-card highlight"><div class="ph-sub">Valeur du portefeuille</div><div class="ph-money">${fmtMoney(total, 2)}</div>
      <div class="ph-grid3" style="margin-top:10px">${phStat(gain >= 0 ? 'green' : 'red', `${gain >= 0 ? '+' : ''}${fmtMoney(gain, 2)}`, 'Plus-value latente')}${phStat('blue', fmtMoney(p.bank + p.cash), 'Liquidités')}${phStat('amber', count, 'Titres détenus')}</div>
    </div>
    <div class="ph-section-title">Actions cotées</div>${rows}
    <div class="ph-sub" style="text-align:center;margin-top:8px">Les marchés évoluent chaque matin. Investissez avec discernement.</div>
  </div>`;
}

function phMessages() {
  const threadId = phoneView.params.thread;
  if (threadId) {
    const npc = getNpcById(state, threadId);
    if (!npc) { phoneView.params = {}; return phMessages(); }
    const msgs = state.messages[threadId] || [];
    const rel = getRelationship(state, threadId);
    return `<div class="ph-view">
      <div class="ph-header"><button class="ph-back" data-act="msg-list" aria-label="Retour">‹</button><div class="ph-title">${esc(npcFullName(npc))}<small>${esc(npc.jobTitle)} · ${esc(relationshipLabel(rel))}</small></div><span class="ph-head-icon">💬</span></div>
      <div class="ph-thread">${msgs.length
        ? msgs.map(m => `<div class="ph-bubble ${m.from === 'me' ? 'me' : 'them'}">${esc(m.text)}<small>${esc(m.time)}</small></div>`).join('')
        : '<div class="ph-empty"><span>💬</span>Écrivez votre premier message à ' + esc(npc.firstName) + '.</div>'}</div>
      <div class="ph-compose"><input id="msgInput" class="ph-input" placeholder="Votre message…" maxlength="180" autocomplete="off" enterkeyhint="send"><button class="ph-send" data-act="msg-send" data-id="${npc.id}" aria-label="Envoyer">➤</button></div>
    </div>`;
  }
  const ids = [];
  const push = id => { if (id && !ids.includes(id) && getNpcById(state, id)) ids.push(id); };
  Object.keys(state.messages || {}).forEach(push);
  state.npcs.filter(n => getRelationship(state, n.id).friendship >= 20).forEach(n => push(n.id));
  const rows = ids.map(id => {
    const npc = getNpcById(state, id); const msgs = state.messages[id] || []; const rel = getRelationship(state, id);
    const last = msgs[msgs.length - 1];
    const preview = last ? (last.from === 'me' ? 'Vous : ' : '') + last.text : 'Nouvelle conversation';
    return `<button class="ph-item" data-act="msg-open" data-id="${npc.id}">
      <div class="ph-avatar" style="background:${avatarColor(npcFullName(npc))}">${esc(initials(npcFullName(npc)))}</div>
      <div class="ph-grow"><div class="ph-row between"><div class="ph-name">${esc(npcFullName(npc))}</div><span class="ph-tag ${msgs.length ? 'blue' : ''}">${esc(relationshipLabel(rel))}</span></div>
      <div class="ph-sub">${esc(truncate(preview, 52))}</div></div>
    </button>`;
  }).join('');
  return `<div class="ph-view">${phoneHeader('Messages', `${ids.length} conversation${ids.length > 1 ? 's' : ''}`, '💬')}
    <div class="ph-list">${rows || '<div class="ph-empty"><span>💬</span>Aucune conversation pour le moment. Rendez-vous dans vos contacts.</div>'}</div>
    <div class="ph-btn-row" style="margin-top:10px"><button class="ph-btn primary block" data-act="open-app" data-app="contacts">👥 Ouvrir mes contacts</button></div>
  </div>`;
}
function sendChatMessage(npcId) {
  const npc = getNpcById(state, npcId); if (!npc) return;
  const input = $('msgInput'); const text = input ? input.value.trim() : '';
  if (!text) return;
  sendMessage(state, npcId, text);
  if (input) input.value = '';
  persist(); updateHud(true); renderPhone(true);
}

function phContacts() {
  const p = state.player, job = getJob(state);
  const tab = phoneView.params.tab || 'all';
  const tabs = [['all', 'Tous'], ['amis', 'Amis'], ['travail', 'Travail'], ['famille', 'Famille'], ['couple', 'Couple']];
  const match = n => {
    const rel = getRelationship(state, n.id);
    if (tab === 'amis') return rel.friendship >= 35 || ['ami', 'ami proche', 'ami(e)'].includes(rel.status) || n.id === p.friendId;
    if (tab === 'travail') return rel.status === 'collègue' || n.id === p.colleagueId || (!!job && n.employer === job.employer);
    if (tab === 'famille') return n.id === p.spouseId || n.id === p.partnerId || (n.familyIds || []).includes('player');
    if (tab === 'couple') return rel.romance >= 30 || n.id === p.partnerId || n.id === p.spouseId;
    return true;
  };
  const list = state.npcs.filter(match).map(n => ({ n, rel: getRelationship(state, n.id) }))
    .sort((a, b) => (b.rel.friendship + b.rel.romance) - (a.rel.friendship + a.rel.romance));
  const rows = list.map(({ n, rel }) => `<div class="ph-item">
      <div class="ph-avatar" style="background:${avatarColor(npcFullName(n))}">${esc(initials(npcFullName(n)))}</div>
      <div class="ph-grow"><div class="ph-name">${esc(npcFullName(n))}</div>
      <div class="ph-sub">${n.age} ans · ${esc(n.jobTitle)}${n.employer && BUILDING_BY_ID[n.employer] ? ' · ' + esc(BUILDING_BY_ID[n.employer].name) : ''}</div>
      <div class="ph-sub">${esc(relationshipLabel(rel))}${rel.friendship ? ` · 🤝 ${Math.round(rel.friendship)} %` : ''}${rel.romance ? ` · 💕 ${Math.round(rel.romance)} %` : ''}</div></div>
      <div style="display:flex;flex-direction:column;gap:5px;flex:none"><button class="ph-btn primary sm" data-act="msg-open" data-id="${n.id}" aria-label="Message">💬</button><button class="ph-btn sm" data-act="contact-call" data-id="${n.id}" aria-label="Appeler">📞</button></div>
    </div>`).join('');
  return `<div class="ph-view">${phoneHeader('Contacts', `${state.npcs.length} habitants · ${p.stats.friends || 0} ami(s)`, '👥')}
    <input id="contactSearch" class="ph-input" placeholder="Rechercher un habitant…" autocomplete="off">
    <div class="ph-tabs" style="margin-top:10px">${tabs.map(([id, name]) => `<button class="ph-tab ${tab === id ? 'active' : ''}" data-act="contact-tab" data-id="${id}">${name}</button>`).join('')}</div>
    <div class="ph-list">${rows || '<div class="ph-empty"><span>👥</span>Aucun contact dans cette catégorie pour l’instant.</div>'}</div>
  </div>`;
}

function phSocial() {
  const p = state.player, posts = state.social?.posts || [], events = (state.worldEvents || []).slice(0, 3);
  const feed = posts.map(post => `<div class="ph-post">
      <div class="ph-row"><div class="ph-avatar sm" style="background:${avatarColor(post.authorName)}">${esc(initials(post.authorName))}</div>
        <div class="ph-grow"><div class="ph-name" style="font-size:12px">${esc(post.authorName)}</div><div class="ph-sub">${esc(post.handle)} · ${esc(post.time)}</div></div>
        <span class="ph-tag blue">Nova-Vie</span></div>
      <div class="ph-post-text">${esc(post.text)}</div>
      <div class="ph-post-tags">${esc(post.tags)}</div>
      <div class="ph-post-actions">
        <button class="${post.liked ? 'liked' : ''}" data-act="social-like" data-id="${post.id}">${post.liked ? '❤️' : '🤍'} ${post.likes}</button>
        <button data-act="social-comment" data-id="${post.id}">💬 ${post.comments || 0}</button>
      </div>
    </div>`).join('');
  return `<div class="ph-view">${phoneHeader('NovaBook', `${p.followers} abonnés · Le réseau de Nova-Vie`, '🌐')}
    <div class="ph-card highlight">
      <div class="ph-row"><div class="ph-avatar" style="background:${avatarColor(p.firstName + p.lastName)}">${esc(initials(p.firstName + ' ' + p.lastName))}</div>
        <div class="ph-grow"><div class="ph-name">${esc(p.firstName)} ${esc(p.lastName)}</div><div class="ph-sub">Partagez un moment avec vos abonnés</div></div></div>
      <textarea id="postInput" class="ph-input ph-textarea" style="margin-top:9px" maxlength="240" placeholder="Quoi de neuf à Nova-Vie ?"></textarea>
      <div class="ph-row between" style="margin-top:8px"><small class="ph-sub">#NovaVie #MaVie</small><button class="ph-btn primary sm" data-act="social-post">Publier</button></div>
    </div>
    ${events.length ? `<div class="ph-section-title">À la une</div>${events.map(e => `<div class="ph-event"><span class="ev-time">J${e.day}</span><div><b>${esc(e.text)}</b></div></div>`).join('')}` : ''}
    <div class="ph-section-title">Fil d’actualité</div>${feed || '<div class="ph-empty"><span>🌐</span>Aucune publication pour le moment.</div>'}
  </div>`;
}
function publishPost() {
  const input = $('postInput'); const text = input ? input.value.trim() : '';
  if (!text) { showToast({ icon: '✍️', title: 'Message vide', text: 'Écrivez quelque chose avant de publier.', type: 'warn' }); return; }
  if (input) input.value = '';
  addSocialPost(state, text); persist(); updateHud(true); renderPhone();
}

function phMap() {
  const p = state.player, job = getJob(state);
  const dist = getDistrictAt(p.x, p.y), wp = state.waypoint;
  const ids = [];
  const addId = id => { if (id && BUILDING_BY_ID[id] && !ids.includes(id)) ids.push(id); };
  addId(p.homeId); if (job) addId(job.employer);
  ['banque', 'mairie', 'supermarche', 'garage', 'gare', 'hopital', 'cafe_lumiere', 'centre_commercial', 'pizzeria_bella', 'commissariat'].forEach(addId);
  return `<div class="ph-view">${phoneHeader('GPS Nova-Vie', `${dist.name} · ${Math.round(p.x)} · ${Math.round(p.y)}`, '🗺️')}
    <div class="ph-card"><canvas id="phoneMap" class="ph-map" width="480" height="360"></canvas><div class="ph-sub" style="text-align:center;margin-top:6px">Touchez la carte pour définir un point de passage.</div></div>
    ${wp ? `<div class="ph-card highlight"><div class="ph-row between"><div class="ph-grow"><div class="ph-name">📍 ${esc(wp.label || 'Point de passage')}</div><div class="ph-sub">${Math.round(Math.hypot(wp.x - p.x, wp.y - p.y))} m · ${esc(getDistrictAt(wp.x, wp.y).name)}</div></div><button class="ph-btn danger sm" data-act="map-clear">Effacer</button></div></div>` : ''}
    <div class="ph-section-title">Destinations rapides</div>
    <div class="ph-grid2">${ids.map(id => { const b = BUILDING_BY_ID[id]; return `<button class="ph-btn sm" style="justify-content:flex-start;padding:9px 10px" data-act="map-go" data-id="${id}"><span>${b.icon || '📍'}</span><span style="overflow:hidden;text-overflow:ellipsis">${esc(b.name)}</span></button>`; }).join('')}</div>
  </div>`;
}

function phCalendar() {
  const p = state.player, job = getJob(state), d = gameDate(state.clock);
  const today = Math.floor(state.clock / 1440) + 1;
  const days = Array.from({ length: 7 }, (_, off) => {
    const info = gameDate((today + off - 1) * 1440 + 600);
    return `<div class="ph-cal-day ${off === 0 ? 'today' : ''}">${info.weekdayName.replace('.', '')}<b>${today + off}</b></div>`;
  }).join('');
  const relDay = n => n <= today ? 'Aujourd’hui' : n === today + 1 ? 'Demain' : `J${n}`;
  const events = [];
  if (job) events.push({ day: today, time: '9h', icon: '💼', title: `Service — ${job.title}`, sub: `${BUILDING_BY_ID[job.employer].name} · ${job.start}h–${job.end}h · ${fmtMoney(jobSalary(state))} / service` });
  if (p.rentAmount > 0) events.push({ day: p.nextRentDay, time: '8h', icon: '🏠', title: 'Loyer hebdomadaire', sub: `${fmtMoney(p.rentAmount)}${p.rentedPropertyId && PROPERTY_BY_ID[p.rentedPropertyId] ? ' · ' + PROPERTY_BY_ID[p.rentedPropertyId].name : ''}` });
  events.push({ day: p.nextPhoneDay, time: '8h', icon: '📱', title: 'Forfait mobile', sub: `${fmtMoney(20)} · prélèvement automatique` });
  events.push({ day: p.nextElecDay, time: '8h', icon: '⚡', title: 'Électricité & eau', sub: `${fmtMoney(45)} · prélèvement automatique` });
  events.push({ day: p.nextTaxDay, time: '8h', icon: '🧾', title: 'Impôts municipaux', sub: `${fmtMoney(120)} · Hôtel de Ville` });
  for (const l of (p.loans || [])) events.push({ day: l.nextDay, time: '8h', icon: '🏦', title: `Crédit — ${l.name}`, sub: `${fmtMoney(l.weeklyPayment)} · reste ${fmtMoney(l.remaining)}` });
  if (p.business) { const bt = businessType(p.business.typeId); events.push({ day: d.hour < 6 ? today : today + 1, time: '6h', icon: bt.icon, title: `Recettes — ${p.business.name}`, sub: `Stock actuel : ${p.business.stock} unités` }); }
  const upcoming = events.filter(e => e.day <= today + 20).sort((a, b) => a.day - b.day || String(a.time).localeCompare(String(b.time)));
  const eventsHTML = upcoming.map(e => `<div class="ph-event"><span class="ev-time">${relDay(e.day)} · ${esc(e.time)}</span><div class="ph-grow"><b>${e.icon} ${esc(e.title)}</b><small>${esc(e.sub)}</small></div></div>`).join('');
  const news = (state.worldEvents || []).slice(0, 5).map(e => `<div class="ph-event"><span class="ev-time">J${e.day}</span><div class="ph-grow"><b>${esc(e.text)}</b></div></div>`).join('');
  return `<div class="ph-view">${phoneHeader('Agenda', `${d.dateLabel} · ${d.time}`, '📅')}
    <div class="ph-card highlight"><div class="ph-sub">Nous sommes</div><div class="ph-money" style="font-size:20px;color:#f8fafc">${esc(d.dateLabel)} · ${d.time}</div><div class="ph-sub" style="margin-top:3px">Jour ${d.day} à Nova-Vie · ${d.isWeekend ? 'Week-end' : 'Semaine'}</div></div>
    <div class="ph-cal">${days}</div>
    <div class="ph-section-title">Échéances & rendez-vous</div>${eventsHTML || '<div class="ph-empty"><span>📅</span>Rien de prévu pour les prochains jours.</div>'}
    ${news ? `<div class="ph-section-title">Actualités de Nova-Vie</div>${news}` : ''}
  </div>`;
}

function phProfile() {
  const p = state.player, job = getJob(state), d = gameDate(state.clock);
  const xpNeed = p.level * 100, xpPct = clampN(p.xp / xpNeed * 100, 0, 100);
  const spouse = p.spouseId ? getNpcById(state, p.spouseId) : null;
  const partner = p.partnerId ? getNpcById(state, p.partnerId) : null;
  const family = spouse ? `Marié(e) à ${npcFullName(spouse)}` : partner ? `En couple avec ${npcFullName(partner)}` : 'Célibataire';
  const objectives = OBJECTIVES.map(o => `<div class="ph-event" style="padding:7px 9px"><span class="ev-time" style="min-width:24px">${p.objectives?.[o.key] ? '✅' : o.icon}</span><div class="ph-grow"><b style="font-size:11px">${esc(o.label)}</b><small>+${o.xp} XP · +${fmtMoney(o.reward)}</small></div></div>`).join('');
  const skills = Object.entries(SKILL_NAMES).map(([id, name]) => {
    const v = p.skills[id] || 0;
    return `<div class="ph-skill"><div class="ph-skill-head"><span>${esc(name)}</span><span>${Math.round(v)} / 100</span></div><div class="ph-progress"><i style="width:${clampN(v, 0, 100)}%"></i></div></div>`;
  }).join('');
  const certs = p.certs.map(id => CERT_BY_ID[id]).filter(Boolean).map(c => `<span class="ph-tag green">${c.icon} ${esc(c.name)}</span>`).join('');
  const ownedVeh = state.vehicles.filter(v => v.owned && !v.ambient).length;
  const children = (p.children || []).map(c => `<span class="ph-tag pink">👶 ${esc(c.name)}</span>`).join('');
  return `<div class="ph-view">${phoneHeader('Profil', `${d.dateLabel} · Jour ${d.day}`, '👤')}
    <div class="ph-card highlight">
      <div class="ph-row"><canvas id="profileAvatar" width="200" height="200" style="width:84px;height:84px;border-radius:20px;flex:none;border:1px solid rgba(255,255,255,.15)"></canvas>
        <div class="ph-grow"><div class="ph-name" style="font-size:16px">${esc(p.firstName)} ${esc(p.lastName)}</div>
        <div class="ph-sub">${p.age} ans · ${job ? esc(job.title) + ' · ' + esc(BUILDING_BY_ID[job.employer].name) : 'Sans emploi'}</div>
        <div class="ph-sub">${esc(family)} · ${esc(getDistrictAt(p.x, p.y).name)}</div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px"><span class="ph-tag green">Niveau ${p.level}</span><span class="ph-tag blue">${p.followers} abonnés</span>${p.certs.length ? `<span class="ph-tag amber">${p.certs.length} diplôme(s)</span>` : ''}</div></div></div>
      <div class="ph-sub" style="margin-top:10px">Expérience · ${Math.round(p.xp)} / ${xpNeed} XP</div>
      <div class="ph-progress"><i style="width:${xpPct}%"></i></div>
    </div>
    <div class="ph-grid3" style="margin-bottom:10px">${phStat('green', fmtMoney(p.bank + p.cash), 'Patrimoine liquide')}${phStat('blue', (p.ownedProperties || []).length, 'Biens immobiliers')}${phStat('amber', ownedVeh, 'Véhicules')}${phStat('green', p.stats.shifts || 0, 'Services travaillés')}${phStat('blue', p.stats.missions || 0, 'Missions réussies')}${phStat('amber', p.stats.friends || 0, 'Amis officiels')}</div>
    <div class="ph-section-title">Compétences</div><div class="ph-card">${skills}</div>
    <div class="ph-section-title">Diplômes & permis</div><div class="ph-card"><div style="display:flex;gap:5px;flex-wrap:wrap">${certs || '<span class="ph-sub">Aucun diplôme obtenu. Rendez-vous à l’école, au lycée ou à l’université.</span>'}</div></div>
    ${children ? `<div class="ph-section-title">Famille</div><div class="ph-card"><div style="display:flex;gap:5px;flex-wrap:wrap">${children}</div></div>` : ''}
    <div class="ph-section-title">Objectifs de départ</div>${objectives}
    <button class="ph-btn block" data-act="open-app" data-app="settings" style="margin-top:8px">⚙️ Ouvrir les réglages</button>
  </div>`;
}

function phSettings() {
  const s = state.settings || {};
  const q = s.quality || 'auto';
  return `<div class="ph-view">${phoneHeader('Réglages', 'Real Life RP · v1.0', '⚙️')}
    <div class="ph-section-title">Préférences</div>
    <div class="ph-card">
      <div class="ph-toggle"><span>🔊 Effets sonores</span><button class="ph-switch ${s.sound !== false ? 'on' : ''}" data-act="set-toggle" data-key="sound" aria-label="Effets sonores"></button></div>
      <div class="ph-toggle" style="display:block"><span>🖥️ Qualité graphique</span><div class="ph-btn-row" style="margin-top:8px">
        <button class="ph-btn sm ${q === 'eco' ? 'primary' : ''}" data-act="set-quality" data-id="eco">Économe</button>
        <button class="ph-btn sm ${q === 'auto' ? 'primary' : ''}" data-act="set-quality" data-id="auto">Auto</button>
        <button class="ph-btn sm ${q === 'high' ? 'primary' : ''}" data-act="set-quality" data-id="high">Haute</button>
      </div></div>
    </div>
    <div class="ph-section-title">Sauvegarde & appareil</div>
    <div class="ph-card"><div class="ph-row"><span style="font-size:20px">💾</span><div class="ph-grow"><div class="ph-name" style="font-size:12px">Sauvegarde automatique</div><div class="ph-sub">Tous les 15 secondes et à chaque action importante · hors ligne</div></div></div></div>
    <div class="ph-card"><div class="ph-row"><span style="font-size:20px">📶</span><div class="ph-grow"><div class="ph-name" style="font-size:12px">Application installable</div><div class="ph-sub">Ajoutez Real Life RP à votre écran d’accueil pour jouer plein écran, sans connexion.</div></div></div></div>
    <div class="ph-btn-row" style="margin-top:6px">
      <button class="ph-btn primary block" data-act="save-now">💾 Sauvegarder maintenant</button>
      <button class="ph-btn block" data-act="new-game">✨ Recommencer une nouvelle vie</button>
      <button class="ph-btn danger block" data-act="title">🏠 Retour à l’écran d’accueil</button>
    </div>
    <div class="ph-sub" style="text-align:center;margin-top:14px">Real Life RP · Nova-Vie · v1.0<br>Jeu 100 % hors ligne · Sauvegarde locale</div>
  </div>`;
}

/* ================= ACTIONS TÉLÉPHONE ================= */
function handlePhoneAction(act, id) {
  const p = state.player, day = gameDate(state.clock).day;
  switch (act) {
    case 'open-app': { showPhoneView(id || 'home', {}); return; }
    case 'msg-list': { showPhoneView('messages', {}); return; }
    case 'msg-open': { showPhoneView('messages', { thread: id }); return; }
    case 'msg-send': { sendChatMessage(id); return; }
    case 'contact-tab': { phoneView.params.tab = id; renderPhone(); return; }
    case 'contact-call': {
      const npc = getNpcById(state, id); if (!npc) return;
      const rel = getRelationship(state, npc.id); rel.friendship = clamp(rel.friendship + 2); if (npc.spouseId === 'player' || npc.partnerId === 'player') rel.romance = clamp(rel.romance + 1);
      advanceTime(state, 5);
      notify(state, '📞', `Appel avec ${npc.firstName}`, `Vous avez discuté 5 minutes · Amitié +2.`, 'info');
      break;
    }
    case 'bank-deposit': {
      const amt = Math.min(100, Math.round(p.cash * 100) / 100);
      if (amt <= 0) { showToast({ icon: '💶', title: 'Aucune espèce', text: 'Vous n’avez pas de liquidités sur vous.', type: 'warn' }); return; }
      p.cash = Math.round((p.cash - amt) * 100) / 100; p.bank = Math.round((p.bank + amt) * 100) / 100;
      p.transactions.unshift({ label: 'Dépôt d’espèces', amount: amt, day, clock: state.clock });
      notify(state, '🏦', 'Dépôt effectué', `${fmtMoney(amt)} déposés sur votre compte.`, 'success'); break;
    }
    case 'bank-withdraw': {
      const amt = Math.min(100, Math.round(p.bank * 100) / 100);
      if (amt <= 0) { showToast({ icon: '🏦', title: 'Solde insuffisant', type: 'warn' }); return; }
      p.bank = Math.round((p.bank - amt) * 100) / 100; p.cash = Math.round((p.cash + amt) * 100) / 100;
      p.transactions.unshift({ label: 'Retrait d’espèces', amount: -amt, day, clock: state.clock });
      notify(state, '💶', 'Retrait effectué', `${fmtMoney(amt)} retirés en espèces.`, 'success'); break;
    }
    case 'bank-save': {
      const amt = Math.min(100, Math.round(p.bank * 100) / 100);
      if (amt <= 0) { showToast({ icon: '🏦', title: 'Solde insuffisant', type: 'warn' }); return; }
      p.bank = Math.round((p.bank - amt) * 100) / 100; p.savings = Math.round((p.savings + amt) * 100) / 100;
      p.transactions.unshift({ label: 'Virement vers l’épargne', amount: -amt, day, clock: state.clock });
      notify(state, '🐖', 'Épargne renforcée', `${fmtMoney(amt)} placés sur votre livret.`, 'success'); break;
    }
    case 'bank-unsave': {
      const amt = Math.min(100, Math.round(p.savings * 100) / 100);
      if (amt <= 0) { showToast({ icon: '🐖', title: 'Épargne vide', type: 'warn' }); return; }
      p.savings = Math.round((p.savings - amt) * 100) / 100; p.bank = Math.round((p.bank + amt) * 100) / 100;
      p.transactions.unshift({ label: 'Retrait de l’épargne', amount: amt, day, clock: state.clock });
      notify(state, '🏦', 'Épargne retirée', `${fmtMoney(amt)} disponibles sur votre compte.`, 'success'); break;
    }
    case 'take-loan': {
      const o = LOAN_OFFERS.find(x => x.id === id); if (!o) return;
      p.loans = p.loans || [];
      if (p.loans.some(l => l.offerId === o.id)) return;
      const total = Math.round(o.amount * (1 + o.rate) * 100) / 100;
      const weekly = Math.round(total / o.weeks * 100) / 100;
      p.bank = Math.round((p.bank + o.amount) * 100) / 100;
      p.transactions.unshift({ label: `Crédit — ${o.name}`, amount: o.amount, day, clock: state.clock });
      p.loans.push({ id: 'loan_' + Date.now(), offerId: o.id, name: o.name, principal: total, remaining: total, weeklyPayment: weekly, weeksLeft: o.weeks, nextDay: day + 7 });
      notify(state, '🏦', 'Crédit accordé', `${fmtMoney(o.amount)} versés · ${fmtMoney(weekly)} / semaine.`, 'success'); break;
    }
    case 'job-cat': { phoneView.params.jobCat = id; renderPhone(); return; }
    case 'job-apply': {
      const job = JOB_BY_ID[id]; if (!job) return;
      const cert = job.cert ? CERT_BY_ID[job.cert] : null;
      if (cert && !p.certs.includes(cert.id)) { showToast({ icon: '🎓', title: 'Diplôme requis', text: `${cert.name} est nécessaire pour ce poste.`, type: 'warn' }); return; }
      p.jobId = job.id; p.jobLevel = 1; p.jobPerf = 0;
      notify(state, '💼', 'Nouveau poste !', `${job.title} chez ${BUILDING_BY_ID[job.employer].name}.`, 'success'); addXp(state, 10); break;
    }
    case 'job-quit': {
      const job = getJob(state); if (!job) return;
      p.jobId = null; p.jobLevel = 1; p.jobPerf = 0;
      notify(state, '🚪', 'Démission', `Vous avez quitté votre poste de ${job.title}.`, 'info'); break;
    }
    case 'job-work': {
      const job = getJob(state); if (!job) return;
      closePhone(); startJobMission(job.id); return;
    }
    case 'prop-buy': buyProperty(id); break;
    case 'prop-rent': rentProperty(id); break;
    case 'prop-live': liveProperty(id); break;
    case 'prop-rentout': toggleRentOut(id); break;
    case 'veh-buy': {
      const model = VEHICLE_MODELS.find(m => m.id === id); if (!model) return;
      const owned = state.vehicles.filter(v => v.owned);
      if (model.id === 'compacte' && owned.some(v => v.modelId === 'compacte')) return;
      if (model.price > 0 && !payAmount(model.price, `Achat véhicule — ${model.name}`)) { showToast({ icon: '💳', title: 'Fonds insuffisants', text: `Il manque ${fmtMoney(Math.max(0, model.price - p.bank - p.cash))}.`, type: 'warn' }); return; }
      const g = BUILDING_BY_ID.garage; const spot = freeSpot(g.entrance.x + 60, g.entrance.y + 20, 18);
      state.vehicles.push({ id: 'car_' + Date.now(), modelId: model.id, name: model.name, color: model.color, x: spot.x, y: spot.y, angle: 0, speed: 0, fuel: 100, condition: 100, owned: true, scale: 1 });
      notify(state, model.icon, 'Nouveau véhicule !', `${model.name} vous attend au Garage AutoPro.`, 'success'); addXp(state, 25); break;
    }
    case 'veh-call': {
      const v = state.vehicles.find(x => x.id === id && x.owned); if (!v) return;
      if (state.driving?.vehicleId === v.id) return;
      if (!payAmount(15, `Rapatriement — ${v.name}`)) { showToast({ icon: '💳', title: 'Fonds insuffisants', text: 'Le rapatriement coûte 15 €.', type: 'warn' }); return; }
      const spot = freeSpot(p.x + 46, p.y + 18, 18); v.x = spot.x; v.y = spot.y; v.speed = 0; v.angle = p.dir || 0;
      notify(state, '🚗', 'Véhicule rapatrié', `${v.name} est garé à proximité.`, 'success'); break;
    }
    case 'biz-create': {
      const t = BUSINESS_TYPES.find(x => x.id === id); if (!t) return;
      if (p.business) return;
      if (!payAmount(t.cost, `Création entreprise — ${t.name}`)) { showToast({ icon: '💳', title: 'Fonds insuffisants', text: `Il faut ${fmtMoney(t.cost)} pour lancer ce commerce.`, type: 'warn' }); return; }
      p.business = { typeId: t.id, name: `${t.name} de ${p.firstName}`, level: 1, rep: 55, stock: 30, pending: 0, log: [{ day, text: 'Entreprise créée. Bonne chance !' }] };
      notify(state, t.icon, 'Entreprise créée !', `${p.business.name} est prête à fonctionner.`, 'success'); addXp(state, 50); break;
    }
    case 'biz-collect': {
      const b = p.business; if (!b || b.pending <= 0) return;
      const amount = Math.round(b.pending); b.pending = 0;
      receiveAmount(amount, `Recettes — ${b.name}`);
      notify(state, '💶', 'Recettes encaissées', `${fmtMoney(amount)} versés sur votre compte.`, 'success'); break;
    }
    case 'biz-restock': {
      const b = p.business; if (!b) return; const bt = businessType(b.typeId);
      if (!payAmount(bt.stockCost, `Réassort — ${b.name}`)) { showToast({ icon: '💳', title: 'Fonds insuffisants', text: `Le réassort coûte ${fmtMoney(bt.stockCost)}.`, type: 'warn' }); return; }
      b.stock += 30; b.log.unshift({ day, text: 'Réassort de 30 unités effectué.' }); if (b.log.length > 8) b.log.pop();
      notify(state, '📦', 'Stock réapprovisionné', `${b.name} · ${b.stock} unités en stock.`, 'success'); break;
    }
    case 'biz-upgrade': {
      const b = p.business; if (!b) return; const bt = businessType(b.typeId);
      if (b.level >= 5) return; const cost = Math.round(bt.cost * 0.6 * b.level);
      if (!payAmount(cost, `Amélioration — ${b.name}`)) { showToast({ icon: '💳', title: 'Fonds insuffisants', text: `L’amélioration coûte ${fmtMoney(cost)}.`, type: 'warn' }); return; }
      b.level++; b.rep = clamp(b.rep + 5); b.log.unshift({ day, text: `Niveau ${b.level} atteint : capacité et réputation en hausse.` }); if (b.log.length > 8) b.log.pop();
      notify(state, '⭐', 'Entreprise améliorée', `${b.name} passe au niveau ${b.level}.`, 'success'); addXp(state, 25); break;
    }
    case 'biz-sell': {
      const b = p.business; if (!b) return; const bt = businessType(b.typeId);
      const value = Math.round(bt.cost * 0.75 * (0.7 + b.level * 0.15) + b.pending);
      showConfirm(bt.icon, 'Vendre votre entreprise ?', `${b.name} sera vendue pour ${fmtMoney(value)}. Cette action est définitive.`, () => {
        if (!state.player.business) return;
        receiveAmount(value, `Vente entreprise — ${b.name}`); state.player.business = null;
        notify(state, '🏪', 'Entreprise vendue', `${fmtMoney(value)} versés sur votre compte.`, 'success');
        persist(); updateHud(true); if (overlayOpen('phoneOverlay')) renderPhone();
      }, 'Vendre');
      return;
    }
    case 'stock-buy': {
      const s = state.stocks.find(x => x.id === id); if (!s) return;
      if (!payAmount(s.price, `Achat action ${s.id}`, false)) { showToast({ icon: '💳', title: 'Fonds insuffisants', text: `Une action ${s.id} coûte ${fmtMoney(s.price, 2)}.`, type: 'warn' }); return; }
      p.investments = p.investments || {}; const inv = getInvest(s.id); const shares = inv.shares + 1;
      const avg = ((inv.avg * inv.shares) + s.price) / shares;
      p.investments[s.id] = { shares, avg: Math.round(avg * 100) / 100 };
      notify(state, '📈', 'Action achetée', `${s.id} · 1 action à ${fmtMoney(s.price, 2)}.`, 'success'); break;
    }
    case 'stock-sell': {
      const s = state.stocks.find(x => x.id === id); if (!s) return;
      const inv = getInvest(s.id); if (inv.shares <= 0) return;
      const shares = inv.shares - 1;
      if (shares <= 0) delete p.investments[s.id]; else p.investments[s.id] = { shares, avg: inv.avg };
      receiveAmount(s.price, `Vente action ${s.id}`);
      notify(state, '💶', 'Action vendue', `${s.id} · 1 action à ${fmtMoney(s.price, 2)}.`, 'success'); break;
    }
    case 'social-like': { likePost(state, id); break; }
    case 'social-comment': {
      const post = state.social.posts.find(x => x.id === id); if (!post) return;
      post.comments = (post.comments || 0) + 1;
      notify(state, '💬', 'Commentaire publié', 'Votre réaction a été partagée sur NovaBook.', 'info'); break;
    }
    case 'social-post': { publishPost(); return; }
    case 'map-go': {
      const b = BUILDING_BY_ID[id]; if (!b) return;
      state.waypoint = { x: b.entrance.x, y: b.entrance.y + 18, label: b.name };
      notify(state, '📍', 'Itinéraire défini', `${b.name} · ${Math.round(Math.hypot(b.entrance.x - p.x, b.entrance.y - p.y))} m.`, 'info');
      closePhone(); persist(); return;
    }
    case 'map-clear': { state.waypoint = null; notify(state, '📍', 'Point de passage effacé', '', 'info'); break; }
    case 'set-toggle': {
      state.settings = state.settings || {}; const key = id || 'sound';
      state.settings[key] = !(state.settings[key] !== false);
      if (key === 'sound' && state.settings[key]) playTone('info');
      break;
    }
    case 'set-quality': {
      state.settings = state.settings || {}; state.settings.quality = id || 'auto';
      view.w = 0; view.h = 0; resizeCanvas();
      break;
    }
    case 'save-now': { persist(true); notify(state, '💾', 'Partie sauvegardée', 'Votre progression est enregistrée sur cet appareil.', 'success'); break; }
    case 'new-game': {
      showConfirm('✨', 'Recommencer une nouvelle vie ?', 'Votre sauvegarde actuelle sera définitivement effacée.', () => {
        closePhone(); resetToNewPreview(); openCreate();
      }, 'Recommencer');
      return;
    }
    case 'title': {
      showConfirm('🏠', 'Retour à l’accueil ?', 'Votre progression est sauvegardée. Vous pourrez reprendre votre vie à tout moment.', () => {
        closePhone(); returnToTitle();
      }, 'Retour');
      return;
    }
    default: break;
  }
  updateHud(true); persist(); renderPhone();
}

/* ================= MENU PAUSE ================= */
function renderMenu() {
  const p = state.player, d = gameDate(state.clock), job = getJob(state);
  const ownedVeh = state.vehicles.filter(v => v.owned && !v.ambient).length;
  const friendCount = state.npcs.filter(n => getRelationship(state, n.id).friendship >= 40).length;
  const family = [];
  if (p.spouseId) { const sp = getNpcById(state, p.spouseId); if (sp) family.push(`💍 Marié(e) à ${npcFullName(sp)}`); }
  else if (p.partnerId) { const pa = getNpcById(state, p.partnerId); if (pa) family.push(`💕 En couple avec ${npcFullName(pa)}`); }
  for (const c of (p.children || [])) family.push(`👶 ${c.name}`);
  const stats = [
    ['⭐', `Niv. ${p.level}`, `${Math.round(p.xp)} / ${p.level * 100} XP`],
    ['💰', fmtMoney(p.bank + p.cash), `${fmtMoney(p.savings)} épargne`],
    ['💼', job ? job.title : 'Sans emploi', job ? `Niv. ${p.jobLevel} · ${p.jobPerf || 0} perf.` : 'App Emplois'],
    ['📅', `Jour ${d.day}`, `${d.dateLabel} · ${d.time}`],
    ['🏠', `${(p.ownedProperties || []).length} bien${(p.ownedProperties || []).length > 1 ? 's' : ''}`, p.rentAmount ? `Loyer ${fmtMoney(p.rentAmount)}/sem.` : 'Propriétaire'],
    ['🚗', `${ownedVeh} véhicule${ownedVeh > 1 ? 's' : ''}`, 'Garage AutoPro'],
    ['🤝', `${p.stats.friends || 0} ami(s)`, `${friendCount} proches`],
    ['📱', `${p.followers} abonnés`, 'NovaBook'],
  ].map(([icon, value, label]) => `<div class="menu-stat"><b>${icon} ${esc(value)}</b><small>${esc(label)}</small></div>`).join('');
  const skills = Object.entries(SKILL_NAMES).map(([id, name]) => {
    const v = p.skills[id] || 0;
    return `<div><div class="menu-skill-head"><span>${esc(name)}</span><span>${Math.round(v)}</span></div><div class="ph-progress" style="margin-top:4px"><i style="width:${clampN(v, 0, 100)}%"></i></div></div>`;
  }).join('');
  const invHTML = Object.entries(p.inventory || {}).filter(([, q]) => q > 0).map(([id, q]) => `<span>${CONSUMABLES[id]?.icon || '🎒'} ${esc(CONSUMABLES[id]?.name || id)} ×${q}</span>`).join('') || '<span>🎒 Inventaire vide</span>';
  const certs = p.certs.map(id => CERT_BY_ID[id]).filter(Boolean).map(c => `<span>${c.icon} ${esc(c.name)}</span>`).join('') || '<span>Aucun diplôme</span>';
  const events = (state.worldEvents || []).slice(0, 4).map(e => `<div class="ph-event"><span class="ev-time">J${e.day}</span><div><b>${esc(e.text)}</b></div></div>`).join('');
  $('menuBody').innerHTML = `
    <div class="menu-hero"><canvas id="menuAvatar" width="128" height="128"></canvas>
      <div class="ph-grow"><b>${esc(p.firstName)} ${esc(p.lastName)}</b><small>${p.age} ans · ${job ? esc(job.title) + ' · ' + esc(BUILDING_BY_ID[job.employer].name) : 'Sans emploi'}</small><small>${family.length ? esc(family.join(' · ')) : 'Célibataire'} · ${esc(getDistrictAt(p.x, p.y).name)}</small></div></div>
    <div class="menu-grid">${stats}</div>
    <div class="menu-section">Compétences</div><div class="menu-skills">${skills}</div>
    <div class="menu-section">Inventaire</div><div class="menu-inv">${invHTML}</div>
    <div class="menu-section">Diplômes & permis</div><div class="menu-inv">${certs}</div>
    ${events ? `<div class="menu-section">Actualités de Nova-Vie</div>${events}` : ''}
    <div class="menu-actions">
      <button class="btn btn-primary btn-compact" data-mact="resume">▶ Reprendre</button>
      <button class="btn btn-ghost btn-compact" data-mact="phone">📱 Téléphone</button>
      <button class="btn btn-ghost btn-compact" data-mact="save">💾 Sauvegarder</button>
      ${state.mission ? '<button class="btn btn-ghost btn-compact" data-mact="abandon">🚪 Abandonner la mission</button>' : ''}
      <button class="btn btn-ghost btn-compact" data-mact="title">🏠 Accueil</button>
    </div>`;
  const c = $('menuAvatar'); if (c) drawAvatar(c.getContext('2d'), p.appearance, 128);
}
function openMenu() {
  if (!state?.started) return;
  closePhone();
  renderMenu(); $('menuOverlay').classList.remove('hidden');
}
function closeMenu() { $('menuOverlay').classList.add('hidden'); }

/* ================= AUDIO ================= */
let audioCtx = null;
function playTone(type) {
  if (!state || state.settings?.sound === false) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = 'sine';
    o.frequency.value = type === 'success' ? 880 : type === 'warn' ? 340 : type === 'error' ? 220 : 560;
    g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.04, audioCtx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.18);
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.2);
  } catch (e) { /* audio indisponible */ }
}

/* ================= MISSION : DÉMARRAGE / FERMETURE ================= */
function beginNavMission() {
  const m = state.mission; if (!m || m.type !== 'nav') return;
  m.phase = 'active'; m.deadline = Date.now() + m.duration;
  hideMissionOverlay();
  notify(state, '💼', m.title, `${m.targets.length} étapes à couvrir · ${Math.round(m.duration / 1000)} s.`, 'info');
  updateHud(true); persist();
}
function closeMissionPanel() {
  const m = state.mission;
  if (!m) { hideMissionOverlay(); return; }
  if (m.type === 'nav' && m.phase === 'active') { hideMissionOverlay(); updateHud(true); return; }
  if (m.phase === 'done') { state.mission = null; hideMissionOverlay(); updateHud(true); persist(); return; }
  showConfirm('🚪', 'Quitter la mission ?', 'Vous abandonnerez la mission en cours sans recevoir de récompense.', () => abandonMission(), 'Abandonner');
}

/* ================= INITIALISATION / ÉVÉNEMENTS ================= */
function bindEvents() {
  // Écran titre
  $('btnPlay').addEventListener('click', () => {
    if (hasSave()) {
      const loaded = loadGame();
      if (loaded) { beginGame(loaded); return; }
    }
    const first = $('createFirst').value.trim() || 'Alex';
    const last = $('createLast').value.trim() || 'Moreau';
    beginGame(newGame({ firstName: first, lastName: last, skin: selectedSwatches.skin, hair: selectedSwatches.hair, shirt: selectedSwatches.shirt, pants: selectedSwatches.pants }));
  });
  $('btnNew').addEventListener('click', openCreate);
  $('createClose').addEventListener('click', () => $('createOverlay').classList.add('hidden'));
  $('createFirst').addEventListener('input', updateCreatePreview);
  $('createLast').addEventListener('input', updateCreatePreview);
  document.querySelector('.create-form').addEventListener('click', e => {
    const sw = e.target.closest('.swatch'); if (!sw) return;
    selectedSwatches[sw.dataset.skey] = sw.dataset.color;
    buildSwatches(); updateCreatePreview(); playTone('info');
  });
  $('createStart').addEventListener('click', () => {
    const first = $('createFirst').value.trim() || 'Alex';
    const last = $('createLast').value.trim() || 'Moreau';
    const s = newGame({ firstName: first, lastName: last, skin: selectedSwatches.skin, hair: selectedSwatches.hair, shirt: selectedSwatches.shirt, pants: selectedSwatches.pants });
    beginGame(s);
  });

  // Confirmation
  $('confirmCancel').addEventListener('click', hideConfirm);
  $('confirmOk').addEventListener('click', () => { const cb = confirmCb; hideConfirm(); if (cb) cb(); });

  // HUD
  $('menuBtn').addEventListener('click', openMenu);
  $('profileCard').addEventListener('click', openMenu);
  $('menuClose').addEventListener('click', closeMenu);
  $('phoneBtn').addEventListener('click', () => { if (overlayOpen('phoneOverlay')) closePhone(); else openPhone('home'); });
  $('phoneClose').addEventListener('click', closePhone);
  $('minimapWrap').addEventListener('click', () => openPhone('map'));
  $('zoomIn').addEventListener('click', () => { view.zoom = clampN(view.zoom + 0.12, 0.55, 1.6); });
  $('zoomOut').addEventListener('click', () => { view.zoom = clampN(view.zoom - 0.12, 0.55, 1.6); });
  $('runBtn').addEventListener('click', () => { input.run = !input.run; $('runBtn').classList.toggle('active', input.run); });
  $('vehicleBtn').addEventListener('click', toggleVehicle);
  $('interactBtn').addEventListener('click', doInteract);

  // Joystick tactile
  const joy = $('joystick'), knob = $('joystickKnob');
  let joyPointer = null;
  const setJoy = e => {
    const r = joy.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const max = r.width * 0.34; let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy);
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    input.jx = dx / max; input.jy = dy / max;
    knob.style.transform = `translate(${dx}px,${dy}px)`;
  };
  const endJoy = e => {
    if (joyPointer === null || (e && e.pointerId !== undefined && e.pointerId !== joyPointer)) return;
    joyPointer = null; input.jx = 0; input.jy = 0; knob.style.transform = 'translate(0,0)';
  };
  joy.addEventListener('pointerdown', e => { e.preventDefault(); joyPointer = e.pointerId; try { joy.setPointerCapture(e.pointerId); } catch (err) {} setJoy(e); });
  joy.addEventListener('pointermove', e => { if (e.pointerId === joyPointer) { e.preventDefault(); setJoy(e); } });
  joy.addEventListener('pointerup', endJoy);
  joy.addEventListener('pointercancel', endJoy);
  joy.addEventListener('lostpointercapture', endJoy);

  // Téléphone
  const phoneScreen = $('phoneScreen');
  phoneScreen.addEventListener('click', e => {
    const map = e.target.closest('#phoneMap');
    if (map) {
      const r = map.getBoundingClientRect();
      const x = clampN((e.clientX - r.left) / r.width * WORLD.w, 20, WORLD.w - 20);
      const y = clampN((e.clientY - r.top) / r.height * WORLD.h, 20, WORLD.h - 20);
      state.waypoint = { x, y, label: getDistrictAt(x, y).name };
      notify(state, '📍', 'Point de passage défini', `${getDistrictAt(x, y).name} · ${Math.round(Math.hypot(x - state.player.x, y - state.player.y))} m.`, 'info');
      persist(); renderPhone(); return;
    }
    const btn = e.target.closest('[data-act]'); if (!btn || btn.disabled) return;
    handlePhoneAction(btn.dataset.act, btn.dataset.id || btn.dataset.app || '');
  });
  phoneScreen.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      if (e.target.id === 'msgInput') { e.preventDefault(); sendChatMessage(phoneView.params.thread); }
      else if (e.target.id === 'postInput' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); publishPost(); }
    }
  });
  phoneScreen.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'contactSearch') {
      const q = t.value.trim().toLowerCase();
      phoneScreen.querySelectorAll('.ph-list .ph-item').forEach(item => {
        item.style.display = !q || item.textContent.toLowerCase().includes(q) ? '' : 'none';
      });
    }
  });

  // Intérieurs / dialogues / missions / menu
  $('interiorClose').addEventListener('click', closeInterior);
  $('interiorActions').addEventListener('click', e => {
    const btn = e.target.closest('[data-act]'); if (!btn || btn.disabled) return;
    handleInteriorAction(btn.dataset.act, btn.dataset.id || '');
  });
  $('dialogueClose').addEventListener('click', closeDialogue);
  $('dialogueActions').addEventListener('click', e => {
    const btn = e.target.closest('[data-dact]'); if (!btn || btn.disabled) return;
    handleDialogueAction(btn.dataset.dact);
  });
  $('missionQuit').addEventListener('click', closeMissionPanel);
  $('missionOverlayBody').addEventListener('click', e => {
    const opt = e.target.closest('.ms-option');
    if (opt) { resolveQuizAnswer(Number(opt.dataset.opt)); return; }
    if (e.target.closest('#msStopBtn')) { resolveTimingStop(); return; }
    const btn = e.target.closest('[data-mact]'); if (!btn) return;
    const m = state.mission; if (!m) return;
    const act = btn.dataset.mact;
    if (act === 'begin') { if (m.type === 'nav') beginNavMission(); }
    else if (act === 'resume') { hideMissionOverlay(); updateHud(true); }
    else if (act === 'abandon') { abandonMission(); }
    else if (act === 'close-result') { state.mission = null; hideMissionOverlay(); updateHud(true); persist(); }
  });
  $('menuBody').addEventListener('click', e => {
    const btn = e.target.closest('[data-mact]'); if (!btn) return;
    const act = btn.dataset.mact;
    if (act === 'resume') closeMenu();
    else if (act === 'phone') { closeMenu(); openPhone('home'); }
    else if (act === 'save') { persist(true); notify(state, '💾', 'Partie sauvegardée', 'Votre progression est enregistrée.', 'success'); }
    else if (act === 'abandon') { closeMenu(); abandonMission(); }
    else if (act === 'title') {
      showConfirm('🏠', 'Retour à l’accueil ?', 'Votre progression est sauvegardée. Vous pourrez reprendre votre vie à tout moment.', () => { closeMenu(); returnToTitle(); }, 'Retour');
    }
  });

  // Clavier
  document.addEventListener('keydown', e => {
    const t = e.target;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    if (typing) { if (e.key === 'Escape') t.blur(); return; }
    if (!state || !state.started) return;
    if (e.code === 'Escape') {
      if (overlayOpen('confirmOverlay')) { hideConfirm(); return; }
      if (overlayOpen('createOverlay')) { $('createOverlay').classList.add('hidden'); return; }
      if (overlayOpen('dialogueOverlay')) { closeDialogue(); return; }
      if (overlayOpen('interiorOverlay')) { closeInterior(); return; }
      if (overlayOpen('menuOverlay')) { closeMenu(); return; }
      if (overlayOpen('phoneOverlay')) { closePhone(); return; }
      if (overlayOpen('missionOverlay')) { closeMissionPanel(); return; }
      return;
    }
    if (e.code === 'KeyP') {
      if (overlayOpen('phoneOverlay')) closePhone();
      else if (!overlayOpen('menuOverlay') && !overlayOpen('dialogueOverlay') && !overlayOpen('interiorOverlay') && !overlayOpen('missionOverlay') && !overlayOpen('confirmOverlay')) openPhone('home');
      e.preventDefault(); return;
    }
    if (isPaused()) return;
    if (e.code === 'KeyE' || e.code === 'Enter') { doInteract(); e.preventDefault(); return; }
    if (e.code === 'KeyF') { toggleVehicle(); e.preventDefault(); return; }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
  });
  document.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  // Redimensionnement / cycle de vie
  window.addEventListener('resize', () => { resizeCanvas(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
  window.addEventListener('pagehide', () => persist());
  canvas.addEventListener('contextmenu', e => e.preventDefault());
}

/* ================= BOUCLE ================= */
function frame(now) {
  requestAnimationFrame(frame);
  if (!state) return;
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000)); lastFrame = now;
  if (state.started && !isPaused()) updateGame(dt, now);
  const beforeReplies = state.pendingReplies?.length || 0;
  processPendingReplies(state);
  if ((state.pendingReplies?.length || 0) !== beforeReplies) {
    if (state.started && overlayOpen('phoneOverlay') && phoneView.app === 'messages') {
      state.player.unreadMessages = 0;
      renderPhone(!!phoneView.params.thread);
    }
    updateHud(true);
  }
  processNotices();
  let tx = state.player.x, ty = state.player.y;
  if (state.driving) {
    const v = state.vehicles.find(x => x.id === state.driving.vehicleId);
    if (v) { const lead = Math.min(70, Math.abs(v.speed) * 0.28); tx = v.x + Math.cos(v.angle) * lead; ty = v.y + Math.sin(v.angle) * lead; }
  }
  if (state.started) {
    const k = 1 - Math.pow(0.0015, dt);
    view.camX += (tx - view.camX) * k; view.camY += (ty - view.camY) * k;
  } else { view.camX = tx; view.camY = ty; }
  view.camX = clampN(view.camX, 60, WORLD.w - 60); view.camY = clampN(view.camY, 60, WORLD.h - 60);
  renderWorld(ctx, state, view, now);
  if (overlayOpen('interiorOverlay')) drawInteriorNow();
  if (state.started && now - lastHudAt > 200) { lastHudAt = now; updateHud(); }
  if (state.started && now - lastMapAt > 250) { lastMapAt = now; drawMinimap($('minimap'), state, view); }
}

function boot() {
  state = loadGame() || newGame({});
  state.started = false; state.phone = { open: false, app: 'home' };
  phoneView.app = 'home'; phoneView.params = {};
  resizeCanvas();
  view.camX = state.player.x; view.camY = state.player.y; view.zoom = defaultZoom();
  bindEvents();
  buildSwatches(); updateCreatePreview();
  showStartScreen();
  refreshAvatar();
  lastFrame = performance.now();
  requestAnimationFrame(frame);
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
  }
}
boot();

