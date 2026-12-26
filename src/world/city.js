import * as THREE from 'three';

export function buildCity(scene) {
  const world = new THREE.Group();
  scene.add(world);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshStandardMaterial({ color: 0x3d5e45, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  world.add(ground);

  const roadMat = new THREE.MeshStandardMaterial({ color: 0x25282d, roughness: .9 });
  [-28, 28].forEach(x => {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 260), roadMat);
    road.rotation.x = -Math.PI / 2; road.position.set(x, .012, 0); world.add(road);
  });
  [-48, 0, 48].forEach(z => {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(260, 14), roadMat);
    road.rotation.x = -Math.PI / 2; road.position.set(0, .014, z); world.add(road);
  });

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf2d26b });
  [-28, 28].forEach(x => {
    for (let z = -120; z <= 120; z += 12) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(.18, 5), lineMat);
      line.rotation.x = -Math.PI / 2; line.position.set(x, .025, z); world.add(line);
    }
  });

  const buildingColors = [0x8d98a2, 0xb5a48d, 0x6f7d76, 0xa7abb0, 0x9a7d65];
  const buildings = [];
  const positions = [];
  for (let x = -105; x <= 105; x += 24) for (let z = -105; z <= 105; z += 24) {
    if (Math.abs(x) < 38 || Math.abs(z) < 38) continue;
    if (Math.abs((x % 56)) < 8 && Math.abs((z % 56)) < 8) continue;
    positions.push([x, z]);
  }
  positions.forEach(([x, z], i) => {
    const w = 11 + (i % 4) * 2, d = 10 + (i % 3) * 2, h = 8 + (i * 7 % 22);
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: buildingColors[i % buildingColors.length], roughness: .82 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    box.position.y = h / 2; box.castShadow = true; box.receiveShadow = true; group.add(box);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + .4, .35, d + .4), new THREE.MeshStandardMaterial({ color: 0x4b4f55 }));
    roof.position.y = h + .18; group.add(roof);
    group.position.set(x, 0, z); world.add(group); buildings.push(group);
  });

  addLandmark(world, -72, -72, 'HÔPITAL', 0xbebdb5, 18, 10, 14);
  addLandmark(world, 72, -72, 'COMMISSARIAT', 0x697b91, 18, 10, 14);
  addLandmark(world, -72, 72, 'COMMERCE', 0xd4b88a, 18, 7, 12);
  addLandmark(world, 72, 72, 'POMPIERS', 0xb85b4a, 18, 8, 13);

  const streetLights = [];
  [-28,28].forEach(x => { for (let z=-96; z<=96; z+=24) streetLights.push([x+4,z]); });
  [-48,0,48].forEach(z => { for (let x=-96; x<=96; x+=24) streetLights.push([x,z+4]); });
  streetLights.forEach(([x,z]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.12,.16,5,8), new THREE.MeshStandardMaterial({color:0x30343a})); pole.position.set(x,2.5,z); world.add(pole);
  });

  return world;
}

function addLandmark(world, x, z, label, color, w, h, d) {
  const group = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshStandardMaterial({color,roughness:.78})); box.position.y=h/2; box.castShadow=true; group.add(box);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(w*.65,.8,.12), new THREE.MeshBasicMaterial({color:0x18212d})); sign.position.set(0,h*.55,d/2+.07); group.add(sign);
  group.position.set(x,0,z); world.add(group);
}
