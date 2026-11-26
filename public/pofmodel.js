// Pof karakterinin 3D modeli (Ada Savaşı sayfası bunu kullanır)
import * as THREE from 'three';
const PI = Math.PI, TAU = PI * 2;
const COLORS = ['#ff6b8b', '#ffb347', '#ffe066', '#7bdc8c', '#5ec8f2', '#8d7bff', '#ff8ad8', '#f4f1ea'];
const HATS = ['none', 'cap', 'crown', 'propeller', 'flower', 'horns'];
const EYES = ['round', 'sleepy', 'angry'];
const G = {
  body: new THREE.SphereGeometry(1, 40, 28), eye: new THREE.SphereGeometry(.26, 20, 14), pupil: new THREE.SphereGeometry(.13, 14, 10),
  shine: new THREE.SphereGeometry(.045, 8, 6), cheek: new THREE.CircleGeometry(.13, 16), foot: new THREE.SphereGeometry(.28, 16, 10),
  lid: new THREE.SphereGeometry(.28, 20, 10, 0, TAU, 0, PI / 2), brow: new THREE.BoxGeometry(.3, .07, .08),
};
const M = {
  white: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .25 }), black: new THREE.MeshStandardMaterial({ color: '#1d1530', roughness: .3 }),
  shine: new THREE.MeshBasicMaterial({ color: '#ffffff' }), cheek: new THREE.MeshBasicMaterial({ color: '#ff7aa2', transparent: true, opacity: .55, depthWrite: false }),
  gold: new THREE.MeshStandardMaterial({ color: '#ffc53d', metalness: .7, roughness: .3 }), red: new THREE.MeshStandardMaterial({ color: '#ff4d5e', roughness: .5 }),
  blue: new THREE.MeshStandardMaterial({ color: '#3f7bff', roughness: .5 }), petal: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .6 }),
  yellow: new THREE.MeshStandardMaterial({ color: '#ffd23f', roughness: .5 }), horn: new THREE.MeshStandardMaterial({ color: '#fff2d6', roughness: .5 }),
  green: new THREE.MeshStandardMaterial({ color: '#4cc97a', roughness: .5 }),
};
function makeHat(kind){
  const g = new THREE.Group(); g.position.y = .86;
  if (kind === 'cap'){
    const c = new THREE.Mesh(new THREE.SphereGeometry(.62, 24, 12, 0, TAU, 0, PI / 2), M.red); c.scale.y = .75; c.position.y = -.04; g.add(c);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .05, 24, 1, false, -PI / 2, PI), M.red); b.position.set(.32, -.04, 0); b.scale.set(1.1, 1, .9); g.add(b);
    const k = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), M.white); k.position.y = .42; g.add(k);
  } else if (kind === 'crown'){
    const r = new THREE.Mesh(new THREE.CylinderGeometry(.42, .44, .26, 20, 1, true), M.gold); r.position.y = .1; r.material.side = THREE.DoubleSide; g.add(r);
    for (let i = 0; i < 6; i++){ const a = i / 6 * TAU, s = new THREE.Mesh(new THREE.ConeGeometry(.09, .22, 6), M.gold); s.position.set(Math.cos(a) * .42, .33, Math.sin(a) * .42); g.add(s);
      const j = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), i % 2 ? M.red : M.blue); j.position.set(Math.cos(a) * .44, .12, Math.sin(a) * .44); g.add(j); }
  } else if (kind === 'propeller'){
    const c = new THREE.Mesh(new THREE.SphereGeometry(.5, 24, 12, 0, TAU, 0, PI / 2), M.blue); c.scale.y = .7; c.position.y = -.05; g.add(c);
    for (let i = 0; i < 4; i++){ const s = new THREE.Mesh(new THREE.SphereGeometry(.505, 8, 6, i * PI / 2, PI / 4, 0, PI / 2), [M.red, M.yellow, M.green, M.red][i]); s.scale.y = .7; s.position.y = -.049; g.add(s); }
    const st = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .22), M.black); st.position.y = .38; g.add(st);
    const pr = new THREE.Group(); pr.position.y = .5; pr.name = 'prop';
    for (let i = 0; i < 2; i++){ const bl = new THREE.Mesh(new THREE.BoxGeometry(.7, .02, .14), i ? M.red : M.yellow); bl.rotation.y = i * PI / 2; pr.add(bl); }
    g.add(pr);
  } else if (kind === 'flower'){
    g.position.set(-.2, .78, .35); g.rotation.set(.5, 0, .35);
    for (let i = 0; i < 6; i++){ const a = i / 6 * TAU, p = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), M.petal); p.scale.set(1, .5, 1); p.position.set(Math.cos(a) * .17, 0, Math.sin(a) * .17); g.add(p); }
    const c = new THREE.Mesh(new THREE.SphereGeometry(.1, 10, 8), M.yellow); c.position.y = .04; g.add(c);
  } else if (kind === 'horns'){
    for (const s of [-1, 1]){ const h = new THREE.Mesh(new THREE.ConeGeometry(.12, .42, 12), M.horn); h.position.set(.05, .02, s * .34); h.rotation.x = s * .45; g.add(h); }
  }
  return g;
}
// Pof modeli: +x yönüne bakar
const STAGES = [1, 1.6, 2.6, 3.8];
const stageOf = m => m >= STAGES[3] ? 4 : m >= STAGES[2] ? 3 : m >= STAGES[1] ? 2 : 1;
function setStage(root, st){
  const u = root.userData, P = u.parts;
  P.ring.visible = st >= 2; P.spikes.visible = st >= 3; P.bands.visible = st >= 3; P.orbit.visible = st >= 4;
  P.spikes.scale.setScalar(st >= 4 ? 1.45 : 1);
  u.stage = st; u.baseEmissive = st >= 2 ? .1 + (st - 2) * .06 : 0;
  u.bodyMat.emissive.copy(u.col); u.bodyMat.emissiveIntensity = u.baseEmissive;
}
function makePof(o){
  const root = new THREE.Group();
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: '#2b1a45', transparent: true, opacity: .28, depthWrite: false }));
  shadow.rotation.x = -PI / 2; shadow.position.y = .02; root.add(shadow);
  const hop = new THREE.Group(); root.add(hop);           // zıplama
  const sq = new THREE.Group(); hop.add(sq);              // basılma / uzama
  const col = new THREE.Color(o.color);
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: col, roughness: .42, sheen: 1, sheenRoughness: .5, sheenColor: col.clone().lerp(new THREE.Color('#fff'), .6), clearcoat: .35, clearcoatRoughness: .4 });
  const body = new THREE.Mesh(G.body, bodyMat); body.position.y = 1; body.castShadow = true; sq.add(body);
  const face = new THREE.Group(); face.position.y = 1; sq.add(face);
  const pupils = [];
  for (const s of [-1, 1]){
    const e = new THREE.Mesh(G.eye, M.white); e.position.set(.82, .2, s * .3); e.scale.set(.6, 1.15, 1); face.add(e);
    const p = new THREE.Mesh(G.pupil, M.black); p.position.set(.98, .2, s * .3); p.scale.set(.5, 1.2, 1); face.add(p); pupils.push(p);
    const sh = new THREE.Mesh(G.shine, M.shine); sh.position.set(1.07, .3, s * .3 - .04); face.add(sh);
    const ch = new THREE.Mesh(G.cheek, M.cheek); ch.position.set(.86, -.12, s * .52); ch.lookAt(ch.position.clone().multiplyScalar(3)); face.add(ch);
    if (o.eyes === 'sleepy'){ const l = new THREE.Mesh(G.lid, bodyMat); l.position.set(.83, .2, s * .3); l.scale.set(.66, 1.0, 1.1); l.rotation.z = -.35; face.add(l); }
    if (o.eyes === 'angry'){ const b = new THREE.Mesh(G.brow, M.black); b.position.set(.95, .52, s * .3); b.rotation.x = s * -.45; b.rotation.y = -.2; face.add(b); }
  }
  // ağız: küçük gülümseme
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(.09, .025, 6, 16, PI), M.black); mouth.position.set(.95, -.12, 0); mouth.rotation.set(0, PI / 2, PI); face.add(mouth);
  const hat = makeHat(o.hat); sq.add(hat); hat.position.y += 1;
  const feet = [];
  for (const s of [-1, 1]){ const f = new THREE.Mesh(G.foot, new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(.72), roughness: .6 })); f.scale.set(1.3, .6, 1); f.position.set(.15, .12, s * .42); f.castShadow = true; root.add(f); feet.push(f); }
  // --- Evrim parçaları (aşamaya göre görünür) ---
  const neonCol = col.clone().lerp(new THREE.Color('#ffffff'), .35);
  const neonMat = new THREE.MeshBasicMaterial({ color: neonCol, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.05, .07, 8, 40), neonMat); ring.rotation.x = PI / 2; ring.position.y = .1; root.add(ring);
  const spikes = new THREE.Group(); spikes.position.y = 1; sq.add(spikes);
  const spikeMat = new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color('#ffffff'), .45), roughness: .4, emissive: neonCol, emissiveIntensity: .35 });
  const spikeGeo = new THREE.ConeGeometry(.17, .46, 10); spikeGeo.translate(0, .23, 0);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 11; i++){
    const a = (i / 11) * TAU * 1.0, el = i % 2 ? .55 : 1.05;          // sırt ve tepe
    const n = new THREE.Vector3(Math.cos(a) * Math.sin(el), Math.cos(el), Math.sin(a) * Math.sin(el));
    if (n.x > .35) continue;                                        // yüzün önüne diken koyma
    const sp = new THREE.Mesh(spikeGeo, spikeMat); sp.position.copy(n).multiplyScalar(.9); sp.quaternion.setFromUnitVectors(up, n); sp.castShadow = true; spikes.add(sp);
  }
  const bands = new THREE.Group(); bands.position.y = 1; sq.add(bands);
  for (const r of [-.35, .35]){ const b = new THREE.Mesh(new THREE.TorusGeometry(1.005, .03, 6, 48), neonMat); b.rotation.set(PI / 2 + r, 0, r * .6); bands.add(b); }
  const orbit = new THREE.Group(); orbit.position.y = 1; root.add(orbit);
  for (let i = 0; i < 6; i++){ const o = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), neonMat); const a = i / 6 * TAU; o.position.set(Math.cos(a) * 1.65, Math.sin(a * 2) * .3, Math.sin(a) * 1.65); orbit.add(o); }
  const parts = { ring, spikes, bands, orbit };
  root.userData = { hop, sq, face, pupils, feet, shadow, hat, prop: hat.getObjectByName('prop'), bodyMat, parts, col };
  setStage(root, 1);
  return root;
}


export { COLORS, HATS, EYES, STAGES, stageOf, setStage, makePof, makeHat };
