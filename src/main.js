import * as THREE from 'three';
import './style.css';
import { buildCity } from './world/city.js';
import { createDefaultState, saveGame, loadGame } from './core/gameState.js';

const app = document.querySelector('#app');
app.innerHTML = `
  <div id="game"><canvas id="canvas"></canvas>
    <div class="hud top"><div class="brand"><b>LIFE RP</b><span>ULTIMATE SOLO</span></div><div class="clock"><span id="time">08:24</span><small>DIMANCHE</small></div></div>
    <div class="hud needs"><div><i>🍴</i><span id="hunger"></span></div><div><i>💧</i><span id="thirst"></span></div><div><i>⚡</i><span id="energy"></span></div></div>
    <div class="hud money"><small>COMPTES</small><b>€ <span id="cash">2 450</span></b></div>
    <div class="hud minimap"><div class="map"><div class="road h"></div><div class="road v"></div><div class="player-dot"></div></div><small>Centre-ville</small></div>
    <button id="interact" class="interact">ACTION</button>
    <div class="joystick" id="joystick"><div id="stick"></div></div>
    <div class="actions"><button id="phone">☎</button><button id="menu">☰</button><button id="save">▣</button></div>
    <div id="toast" class="toast"></div>
  </div>
  <div id="menuPanel" class="panel"><h2>Menu principal</h2><button id="resume">Reprendre</button><button id="autosave">Sauvegarder</button><button id="character">Personnage</button><button id="close">Fermer</button></div>`;

const canvas = document.querySelector('#canvas');
const renderer = new THREE.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8)); renderer.setSize(innerWidth, innerHeight); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x91b7d1); scene.fog = new THREE.Fog(0x91b7d1,85,210);
const camera = new THREE.PerspectiveCamera(62, innerWidth/innerHeight,.1,260); camera.position.set(0,8,12);
const ambient = new THREE.HemisphereLight(0xddeeff,0x506846,2.0); scene.add(ambient);
const sun = new THREE.DirectionalLight(0xfff1d2,2.4); sun.position.set(-40,70,30); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); sun.shadow.camera.left=-80; sun.shadow.camera.right=80; sun.shadow.camera.top=80; sun.shadow.camera.bottom=-80; scene.add(sun);
buildCity(scene);

const player = new THREE.Group();
const body = new THREE.Mesh(new THREE.CapsuleGeometry(.55,1.25,6,10),new THREE.MeshStandardMaterial({color:0x1d3f72,roughness:.7})); body.position.y=1.18; body.castShadow=true; player.add(body);
const head = new THREE.Mesh(new THREE.SphereGeometry(.48,16,12),new THREE.MeshStandardMaterial({color:0xc99470,roughness:.8})); head.position.y=2.55; head.castShadow=true; player.add(head);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(.75,24),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.22})); shadow.rotation.x=-Math.PI/2; shadow.position.y=.025; player.add(shadow);
scene.add(player);

let state = loadGame(0) || createDefaultState();
let savedGame = state;
const keys={}; addEventListener('keydown',e=>keys[e.key.toLowerCase()]=true); addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
let joystick={x:0,y:0};
const joystickEl=document.querySelector('#joystick'),stick=document.querySelector('#stick');
joystickEl.addEventListener('pointerdown',e=>joystickEl.setPointerCapture(e.pointerId));
joystickEl.addEventListener('pointermove',e=>{ if(!joystickEl.hasPointerCapture(e.pointerId))return; const r=joystickEl.getBoundingClientRect(); const dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2); const l=Math.min(38,Math.hypot(dx,dy)); const a=Math.atan2(dy,dx); joystick.x=Math.cos(a)*l/38; joystick.y=Math.sin(a)*l/38; stick.style.transform=`translate(${Math.cos(a)*l}px,${Math.sin(a)*l}px)`; });
joystickEl.addEventListener('pointerup',()=>{joystick={x:0,y:0};stick.style.transform='translate(0,0)'});

let yaw=0, last=performance.now(), autoSave=0;
function animate(now){
  requestAnimationFrame(animate); const dt=Math.min((now-last)/1000,.05); last=now;
  const x=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+joystick.x;
  const y=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0)-joystick.y;
  if(Math.abs(x)+Math.abs(y)>.1){ const len=Math.hypot(x,y)||1; player.position.x+=x/len*5*dt; player.position.z-=y/len*5*dt; player.position.x=Math.max(-125,Math.min(125,player.position.x)); player.position.z=Math.max(-125,Math.min(125,player.position.z)); yaw=Math.atan2(x,-y); player.rotation.y=yaw; body.rotation.z=Math.sin(now*.012)*.035; }
  const target=new THREE.Vector3(player.position.x+Math.sin(yaw)*10,player.position.y+7,player.position.z+Math.cos(yaw)*10); camera.position.lerp(target,1-Math.pow(.001,dt)); camera.lookAt(player.position.x,1.7,player.position.z);
  state.hour=(state.hour+dt*.012)%24; const hh=Math.floor(state.hour), mm=Math.floor((state.hour-hh)*60); document.querySelector('#time').textContent=`${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}`;
  if(now-autoSave>30000){ saveGame(0,{...state,position:{x:player.position.x,y:player.position.y,z:player.position.z}}); autoSave=now; }
  renderer.render(scene,camera);
}
requestAnimationFrame(animate);

function toast(text){const el=document.querySelector('#toast');el.textContent=text;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),2200)}
document.querySelector('#save').onclick=()=>{saveGame(0,{...state,position:{x:player.position.x,y:player.position.y,z:player.position.z}});toast('Progression sauvegardée')};
document.querySelector('#interact').onclick=()=>toast('Pressez les bâtiments pour interagir');
document.querySelector('#menu').onclick=()=>document.querySelector('#menuPanel').classList.add('open');
document.querySelector('#resume').onclick=()=>document.querySelector('#menuPanel').classList.remove('open');
document.querySelector('#close').onclick=()=>document.querySelector('#menuPanel').classList.remove('open');
document.querySelector('#autosave').onclick=()=>{saveGame(0,{...state,position:{x:player.position.x,y:player.position.y,z:player.position.z}});toast('Sauvegarde terminée')};
document.querySelector('#phone').onclick=()=>toast('Téléphone — prochain module');
document.querySelector('#character').onclick=()=>toast(`${state.profile.prenom} ${state.profile.nom}`);
document.querySelector('#hunger').style.width=state.needs.faim+'%';document.querySelector('#thirst').style.width=state.needs.soif+'%';document.querySelector('#energy').style.width=state.needs.fatigue+'%';
if(state.position) player.position.set(state.position.x||0,state.position.y||0,state.position.z||0);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
