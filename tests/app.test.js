import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('la page contient tous les panneaux principaux', async()=>{const html=await readFile('index.html','utf8');for(const id of ['phone','inventory','jobs','vehicle','map','admin'])assert.match(html,new RegExp(`data-panel="${id}"`));});
test('le moteur contient les systèmes essentiels', async()=>{const js=await readFile('app.js','utf8');for(const feature of ['save','npcs','buildings','jobs','phoneApp','recruit','renderPanel','interact','syncServer','buyProperty'])assert.ok(js.includes(feature),`fonction manquante: ${feature}`);});
test('les fichiers UI sont présents', async()=>{const [css,server]=await Promise.all([readFile('style.css','utf8'),readFile('server.js','utf8')]);assert.ok(css.length>1000);assert.match(server,/listen/);assert.match(server,/\/api\/transfer/);assert.match(server,/\/api\/player\/save/);});
