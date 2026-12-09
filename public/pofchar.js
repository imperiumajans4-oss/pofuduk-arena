// Pofuduk karakterleri (Pof, Robo, Dino, Hayalet, Mantar): ana menü, Ada oyunları ve Pati Savaşı aynı modeli kullanır
import * as THREE from 'three';
const PI = Math.PI, TAU = PI * 2;
const COLORS = ['#ff6b8b', '#ffb347', '#ffe066', '#7bdc8c', '#5ec8f2', '#8d7bff', '#ff8ad8', '#f4f1ea', '#2fd3c0', '#e8395a', '#b5835a', '#3a3a48'];
const HATS = ['none', 'cap', 'crown', 'propeller', 'flower', 'horns', 'mohawk', 'headphones', 'helmet', 'tophat', 'beanie', 'cat', 'bunny', 'bow', 'party', 'chef', 'cowboy', 'pirate', 'wizard', 'halo'];
const EYES = ['round', 'sleepy', 'angry', 'mad', 'cool', 'star', 'cheeky', 'heart', 'glasses', 'sparkle', 'dizzy'];
const SKINS = ['fur', 'slime', 'rock', 'gold', 'candy', 'chrome', 'neon', 'galaxy'];
const RIDES = ['none', 'skate', 'kart', 'ufo'];
const CHARS = ['pof', 'robo', 'dino', 'ghost', 'shroom'];
const G = {
  body: new THREE.SphereGeometry(1, 40, 28), eye: new THREE.SphereGeometry(.26, 20, 14), pupil: new THREE.SphereGeometry(.13, 14, 10),
  shine: new THREE.SphereGeometry(.045, 8, 6), cheek: new THREE.CircleGeometry(.13, 16), foot: new THREE.SphereGeometry(.28, 16, 10),
  lid: new THREE.SphereGeometry(.28, 20, 10, 0, TAU, 0, PI / 2), brow: new THREE.BoxGeometry(.3, .07, .08),
  rock: (() => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3();   // yontulmuş taş
    for (let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i); const k = 1 + Math.sin(v.x * 5.1 + v.y * 2.3) * .05 + Math.sin(v.z * 4.7 - v.y * 3.1) * .05; v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g; })(),
  cube: (() => { const g = new THREE.BoxGeometry(1.7, 1.7, 1.7, 6, 6, 6), p = g.attributes.position, v = new THREE.Vector3(), s = new THREE.Vector3();   // yumuşak köşeli kutu
    for (let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i); s.copy(v).normalize().multiplyScalar(1.12); v.lerp(s, .32); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g; })(),
  heart: (() => { const sh = new THREE.Shape(); sh.moveTo(0, -.5); sh.bezierCurveTo(-.15, -.3, -.55, -.12, -.5, .18); sh.bezierCurveTo(-.45, .48, -.08, .5, 0, .24); sh.bezierCurveTo(.08, .5, .45, .48, .5, .18); sh.bezierCurveTo(.55, -.12, .15, -.3, 0, -.5);
    const g = new THREE.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: true, bevelThickness: .04, bevelSize: .04, bevelSegments: 2, curveSegments: 10 }); g.center(); return g; })(),
  skirt: (() => { const pts = []; for (let i = 0; i <= 10; i++){ const t = i / 10; pts.push(new THREE.Vector2(1 - t * t * .08, -t * .95)); }   // hayalet eteği
    const g = new THREE.LatheGeometry(pts, 40), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i); if (v.y < -.6){ const a = Math.atan2(v.z, v.x); v.y += (Math.sin(a * 7) * .5 + .5) * .22 * ((-.6 - v.y) / .35); } p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g; })(),
  cap: new THREE.SphereGeometry(1.3, 36, 16, 0, TAU, 0, PI / 2),
  star: (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++){ const a = i / 10 * TAU - PI / 2, r = i % 2 ? .07 : .16; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, -Math.sin(a) * r); } return new THREE.ShapeGeometry(s); })(),
};
// parlak yüzeyler (altın, gözlük) için küçük bir gökyüzü yansıması
const SHINY_ENV = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#fff8ec'); g.addColorStop(.45, '#ffd9f0'); g.addColorStop(.55, '#8f7bbd'); g.addColorStop(1, '#3b2a5c');
  x.fillStyle = g; x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#ffffff'; for (const [a, b, r] of [[40, 30, 14], [150, 22, 20], [210, 40, 9]]){ x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const M = {
  white: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .25 }), black: new THREE.MeshStandardMaterial({ color: '#1d1530', roughness: .3 }),
  shine: new THREE.MeshBasicMaterial({ color: '#ffffff' }), cheek: new THREE.MeshBasicMaterial({ color: '#ff7aa2', transparent: true, opacity: .55, depthWrite: false }),
  gold: new THREE.MeshStandardMaterial({ color: '#ffc53d', metalness: .7, roughness: .3 }), red: new THREE.MeshStandardMaterial({ color: '#ff4d5e', roughness: .5 }),
  blue: new THREE.MeshStandardMaterial({ color: '#3f7bff', roughness: .5 }), petal: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .6 }),
  yellow: new THREE.MeshStandardMaterial({ color: '#ffd23f', roughness: .5 }), horn: new THREE.MeshStandardMaterial({ color: '#fff2d6', roughness: .5 }),
  green: new THREE.MeshStandardMaterial({ color: '#4cc97a', roughness: .5 }),
  pink: new THREE.MeshStandardMaterial({ color: '#ff3fa4', roughness: .45 }), dark: new THREE.MeshStandardMaterial({ color: '#2a2238', roughness: .35 }),
  cream: new THREE.MeshStandardMaterial({ color: '#fff4e2', roughness: .4 }), tongue: new THREE.MeshStandardMaterial({ color: '#ff6f91', roughness: .5 }),
  lens: new THREE.MeshStandardMaterial({ color: '#16121f', metalness: .6, roughness: .08, envMap: SHINY_ENV }),
  chrome: new THREE.MeshStandardMaterial({ color: '#d9dbe8', metalness: .85, roughness: .2, envMap: SHINY_ENV }),
  tire: new THREE.MeshStandardMaterial({ color: '#2b2433', roughness: .8 }),
  glow: new THREE.MeshBasicMaterial({ color: '#fff3a8', toneMapped: false }),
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
  } else if (kind === 'mohawk'){
    // havalı ibik: önden arkaya uzayan sivri tutamlar
    for (let i = 0; i < 6; i++){ const x = .45 - i * .2, hh = .5 - Math.abs(i - 1.6) * .07, c = new THREE.Mesh(new THREE.ConeGeometry(.12, hh, 8), i % 2 ? M.pink : new THREE.MeshStandardMaterial({ color: '#ff7ac4', roughness: .45 }));
      c.position.set(x, -.08 + hh / 2 + .12 - (x * x) * .55, 0); c.rotation.z = -x * .9 + .25; g.add(c); }
  } else if (kind === 'headphones'){
    const b = new THREE.Mesh(new THREE.TorusGeometry(.86, .065, 10, 32, PI), M.dark); b.rotation.y = PI / 2; b.position.y = -.42; g.add(b);
    for (const s of [-1, 1]){ const cup = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, .2, 20), M.dark); cup.rotation.x = PI / 2; cup.position.set(0, -.5, s * .92); g.add(cup);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .04, 20), M.pink); pad.rotation.x = PI / 2; pad.position.set(0, -.5, s * 1.03); g.add(pad); }
  } else if (kind === 'helmet'){
    // yarış kaskı: beyaz kabuk, renkli şerit, koyu vizör
    const sh = new THREE.Mesh(new THREE.SphereGeometry(.72, 28, 14, 0, TAU, 0, PI * .42), M.cream); sh.position.y = -.28; g.add(sh);
    const st = new THREE.Mesh(new THREE.SphereGeometry(.725, 28, 14, -.16, .32, 0, PI * .42), M.red); st.position.y = -.28; st.rotation.y = PI / 2; g.add(st);
    const vz = new THREE.Mesh(new THREE.TorusGeometry(.7, .06, 6, 20, 1.6), M.lens); vz.rotation.set(PI / 2, 0, -.8); vz.position.y = -.12; g.add(vz);
  } else if (kind === 'tophat'){
    const br = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, .05, 28), M.dark); br.position.y = -.02; g.add(br);
    const tp = new THREE.Mesh(new THREE.CylinderGeometry(.38, .4, .62, 28), M.dark); tp.position.y = .3; g.add(tp);
    const bd = new THREE.Mesh(new THREE.CylinderGeometry(.405, .405, .12, 28), M.red); bd.position.y = .08; g.add(bd);
    g.rotation.z = -.12;
  } else if (kind === 'beanie'){
    // örgü bere: kıvrık kenar, ponpon
    const knit = new THREE.MeshStandardMaterial({ color: '#3fa7ff', roughness: .95 });
    const c = new THREE.Mesh(new THREE.SphereGeometry(.66, 28, 14, 0, TAU, 0, PI / 2), knit); c.scale.y = .85; c.position.y = -.12; g.add(c);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(.64, .1, 10, 32), new THREE.MeshStandardMaterial({ color: '#2b7fd6', roughness: .95 })); cuff.rotation.x = PI / 2; cuff.position.y = -.1; g.add(cuff);
    for (let i = 0; i < 12; i++){ const a = i / 12 * TAU, r = new THREE.Mesh(new THREE.BoxGeometry(.03, .38, .05), M.white); r.position.set(Math.cos(a) * .55, .1, Math.sin(a) * .55); r.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); r.material = cuff.material; g.add(r); }
    const pom = new THREE.Mesh(new THREE.IcosahedronGeometry(.2, 2), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true })); pom.position.y = .5; g.add(pom);
  } else if (kind === 'cat' || kind === 'bunny'){
    // kedi kulağı / tavşan kulağı (taç bandıyla)
    const band = new THREE.Mesh(new THREE.TorusGeometry(.78, .04, 8, 32, PI), M.dark); band.rotation.y = PI / 2; band.position.y = -.36; g.add(band);
    const outer = kind === 'cat' ? M.dark : M.white, inner = M.tongue;
    for (const sd of [-1, 1]){
      const e = new THREE.Group(); e.position.set(-.02, kind === 'cat' ? .3 : .08, sd * .4); e.rotation.x = sd * (kind === 'cat' ? .3 : .18); g.add(e);
      if (kind === 'cat'){ const o = new THREE.Mesh(new THREE.ConeGeometry(.3, .55, 4), outer); o.rotation.y = PI / 4; o.scale.x = .5; e.add(o); const i_ = new THREE.Mesh(new THREE.ConeGeometry(.19, .36, 4), inner); i_.rotation.y = PI / 4; i_.scale.x = .32; i_.position.set(.07, -.04, 0); e.add(i_); }
      else { const o = new THREE.Mesh(G.body, outer); o.scale.set(.1, .5, .17); o.position.y = .42; e.add(o); const i_ = new THREE.Mesh(G.body, inner); i_.scale.set(.06, .38, .1); i_.position.set(.06, .42, 0); e.add(i_); e.rotation.z = sd > 0 ? .15 : -.05; }
    }
  } else if (kind === 'bow'){
    const rib = new THREE.MeshStandardMaterial({ color: '#ff4f8b', roughness: .35 });
    g.position.set(-.05, .78, .42); g.rotation.set(.55, 0, 0);
    for (const sd of [-1, 1]){ const l = new THREE.Mesh(new THREE.ConeGeometry(.22, .4, 16), rib); l.rotation.x = sd * PI / 2; l.position.z = sd * .2; l.scale.x = .55; g.add(l); }
    const k = new THREE.Mesh(new THREE.SphereGeometry(.1, 12, 8), rib); k.scale.x = .8; g.add(k);
  } else if (kind === 'party'){
    // parti külahı: şeritli, uçta ponpon
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const cx = cv.getContext('2d');
    for (let i = 0; i < 8; i++){ cx.fillStyle = ['#ffd23f', '#ff4f8b', '#3fa7ff', '#4cc97a'][i % 4]; cx.fillRect(0, i * 8, 64, 8); }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const c = new THREE.Mesh(new THREE.ConeGeometry(.34, .8, 24), new THREE.MeshStandardMaterial({ map: tx, roughness: .5 })); c.position.y = .3; g.add(c);
    const pom = new THREE.Mesh(new THREE.IcosahedronGeometry(.11, 1), M.white); pom.position.y = .74; g.add(pom); g.rotation.z = .18;
  } else if (kind === 'chef'){
    const band = new THREE.Mesh(new THREE.CylinderGeometry(.44, .46, .26, 24), M.cream); band.position.y = .06; g.add(band);
    for (const [x, y, z, r] of [[0, .4, 0, .34], [.22, .34, .18, .24], [-.22, .34, .16, .24], [.18, .34, -.2, .24], [-.2, .34, -.2, .24]]){ const b = new THREE.Mesh(G.body, M.cream); b.scale.setScalar(r); b.position.set(x, y, z); g.add(b); }
  } else if (kind === 'cowboy'){
    const lea = new THREE.MeshStandardMaterial({ color: '#9a5f33', roughness: .8 });
    const br = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, .05, 32), lea); br.scale.z = .82; g.add(br);
    const cr = new THREE.Mesh(new THREE.CylinderGeometry(.36, .46, .46, 24), lea); cr.position.y = .25; cr.scale.z = .85; g.add(cr);
    const dent = new THREE.Mesh(new THREE.BoxGeometry(.5, .08, .1), new THREE.MeshStandardMaterial({ color: '#7a4724', roughness: .8 })); dent.position.y = .48; g.add(dent);
    const bd = new THREE.Mesh(new THREE.CylinderGeometry(.47, .47, .08, 24), M.dark); bd.position.y = .06; bd.scale.z = .85; g.add(bd);
    g.rotation.z = -.08;
  } else if (kind === 'pirate'){
    const hm = M.dark;
    const c = new THREE.Mesh(new THREE.SphereGeometry(.6, 24, 10, 0, TAU, 0, PI / 2), hm); c.scale.set(1, .6, .9); c.position.y = -.06; g.add(c);
    for (let i = 0; i < 3; i++){ const a = i / 3 * TAU + PI / 6, w = new THREE.Mesh(new THREE.BoxGeometry(.75, .36, .05), hm); w.position.set(Math.cos(a) * .48, .12, Math.sin(a) * .48); w.rotation.y = -a + PI / 2; w.rotation.x = -.25; g.add(w); }
    const sk = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 8), M.white); sk.position.set(.66, .22, 0); g.add(sk);
    for (const sd of [-1, 1]){ const bn = new THREE.Mesh(new THREE.BoxGeometry(.03, .03, .26), M.white); bn.position.set(.67, .11, 0); bn.rotation.x = sd * .7; g.add(bn); }
  } else if (kind === 'wizard'){
    const cl = new THREE.MeshStandardMaterial({ color: '#5b3fd1', roughness: .6 });
    const br = new THREE.Mesh(new THREE.CylinderGeometry(.82, .82, .04, 32), cl); g.add(br);
    const pts = []; for (let i = 0; i <= 12; i++){ const t = i / 12; pts.push(new THREE.Vector2(.46 * (1 - t), t * 1.1)); }
    const cone = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), cl); cone.position.y = .02; cone.rotation.z = .0; g.add(cone);
    const tip = new THREE.Group(); tip.position.set(-.18, 1.0, 0); tip.rotation.z = .9; g.add(tip);
    const bend = new THREE.Mesh(new THREE.ConeGeometry(.1, .35, 12), cl); bend.position.y = .12; tip.add(bend);
    for (let i = 0; i < 5; i++){ const a = i / 5 * TAU, st = new THREE.Mesh(G.star, M.glow); st.scale.setScalar(.55); st.position.set(Math.cos(a) * .36, .3 + (i % 2) * .22, Math.sin(a) * .36); st.lookAt(Math.cos(a) * 3, .4, Math.sin(a) * 3); g.add(st); }
  } else if (kind === 'halo'){
    const h = new THREE.Mesh(new THREE.TorusGeometry(.46, .06, 12, 40), new THREE.MeshBasicMaterial({ color: '#fff1a8', toneMapped: false })); h.rotation.x = PI / 2; h.position.y = .42; h.name = 'halo'; g.add(h);
    const gl = new THREE.Mesh(new THREE.TorusGeometry(.46, .14, 8, 40), new THREE.MeshBasicMaterial({ color: '#ffe680', transparent: true, opacity: .22, depthWrite: false })); gl.rotation.x = PI / 2; gl.position.y = .42; g.add(gl);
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
  const glow = u.skin === 'neon' ? .85 : u.skin === 'galaxy' ? .35 : 0;
  u.stage = st; u.baseEmissive = glow + (st >= 2 ? .1 + (st - 2) * .06 : 0);
  if (u.skin !== 'galaxy' && u.skin !== 'neon') u.bodyMat.emissive.copy(u.col); u.bodyMat.emissiveIntensity = u.baseEmissive;
}

// ---- Tüy (kabuk tekniği): gövdenin etrafına üst üste ince kabuklar; her kabukta kılların sadece bir kısmı görünür ----
const FUR_N = matchMedia('(pointer:coarse)').matches ? 12 : 16;
const FUR_U = { value: FUR_N }, furs = new Set(); let furCount = FUR_N;
function setFurCount(n){ furCount = n; FUR_U.value = n; for (const f of furs){ if (!f.parent) furs.delete(f); else f.count = n; } }
const furVS = `
  uniform float len; uniform float fn; varying vec2 vUv; varying float vH; varying vec3 vN; varying vec3 vP; varying vec3 vW;
  void main(){
    float h = (float(gl_InstanceID) + 1.0) / fn; vH = h;
    vec3 n = normalize(normal); vP = position; vUv = uv;
    float face = smoothstep(.45, .85, n.x) * smoothstep(-.75, -.2, n.y);   // yüzde kısa tüy
    float L = len * (1.0 - face * .8);
    vec3 p = position + n * h * L;
    p.y -= h * h * L * .35;                                               // hafif sarkma
    vec4 wp = modelMatrix * vec4(p, 1.0); vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * n);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const furFS = `
  uniform vec3 col; uniform vec3 emi; uniform float emiI; uniform float dens; varying vec2 vUv; varying float vH; varying vec3 vN; varying vec3 vP; varying vec3 vW;
  float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  void main(){
    float sx = max(.25, sin(vUv.y * 3.14159));
    vec2 q = vec2(vUv.x * dens * 2.0 * sx, vUv.y * dens); q.x += floor(q.y) * .5;
    vec2 c = floor(q); vec2 f = fract(q) - .5;
    float r = hash(vec3(c, 7.0));                       // bu kılın boyu
    float d = length(f);
    if (r < vH * .92 || d > (1.0 - vH) * .62 + .1) discard;
    vec3 n = normalize(vN);
    vec3 L = normalize(vec3(.4, .9, .5));
    float dif = max(dot(n, L), 0.0) * .5 + .62;
    vec3 V = normalize(cameraPosition - vW);
    float rim = pow(1.0 - max(dot(n, V), 0.0), 2.5) * .45 * vH;
    vec3 base = col * (.86 + .28 * vH);                   // dipte koyu, uçta açık (yumuşak gölge)
    vec3 o = base * dif + rim * mix(col, vec3(1.0), .6) + emi * emiI;
    gl_FragColor = vec4(o, 1.0);
    #include <colorspace_fragment>
  }`;
function addFur(body, col, bodyMat, len = .15, dens = 95){
  const u = { fn: FUR_U, col: { value: col.clone() }, emi: { value: new THREE.Color() }, emiI: { value: 0 }, len: { value: len }, dens: { value: dens } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: furVS, fragmentShader: furFS });
  const fur = new THREE.InstancedMesh(body.geometry, mat, FUR_N);
  fur.frustumCulled = false;
  fur.onBeforeRender = () => { u.emi.value.copy(bodyMat.emissive); u.emiI.value = bodyMat.emissiveIntensity; };
  body.add(fur); furs.add(fur); fur.count = furCount;
  bodyMat.color.copy(col).multiplyScalar(.78); bodyMat.sheen = 0; bodyMat.clearcoat = 0; bodyMat.roughness = .9;  // alttaki "deri" koyu kalsın
  return fur;
}
// desenli kaplamalar: şeker şeritleri, galaksi (renge göre, önbellekli)
const SKIN_TEX = new Map();
function skinTex(kind, color){
  const k = kind + color; if (SKIN_TEX.has(k)) return SKIN_TEX.get(k);
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  if (kind === 'candy'){
    x.fillStyle = '#fff8f0'; x.fillRect(0, 0, 256, 128); x.fillStyle = color;
    for (let i = -4; i < 12; i++){ x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 16, 0); x.lineTo(i * 32 + 16 + 64, 128); x.lineTo(i * 32 + 64, 128); x.closePath(); x.fill(); }
  } else {
    const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#0b0820'); g.addColorStop(.5, '#24124a'); g.addColorStop(1, '#0b0820'); x.fillStyle = g; x.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 6; i++){ const cx = (i * 47 + 20) % 256, cy = 30 + (i * 37) % 70, r = 30 + (i % 3) * 14, rg = x.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, color + '88'); rg.addColorStop(1, color + '00'); x.fillStyle = rg; x.fillRect(0, 0, 256, 128); }
    for (let i = 0; i < 140; i++){ const a = (i * 97) % 256, b = (i * 53 + i * i) % 128, r = i % 9 === 0 ? 1.6 : .7; x.fillStyle = i % 7 === 0 ? '#ffe9a8' : '#ffffff'; x.globalAlpha = .5 + (i % 5) * .1; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); }
    x.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; SKIN_TEX.set(k, t); return t;
}
function makePof(o){
  const root = new THREE.Group();
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: '#2b1a45', transparent: true, opacity: .28, depthWrite: false }));
  shadow.rotation.x = -PI / 2; shadow.position.y = .02; root.add(shadow);
  const hop = new THREE.Group(); root.add(hop);           // zıplama
  const sq = new THREE.Group(); hop.add(sq);              // basılma / uzama
  const skin = SKINS.includes(o.skin) ? o.skin : 'fur', ride = RIDES.includes(o.ride) ? o.ride : 'none';
  const col = new THREE.Color(skin === 'gold' ? '#ffc53d' : o.color);
  let bodyMat;
  if (skin === 'gold') bodyMat = new THREE.MeshStandardMaterial({ color: col, metalness: .9, roughness: .16, envMap: SHINY_ENV, envMapIntensity: 1.4 });
  else if (skin === 'slime') bodyMat = new THREE.MeshPhysicalMaterial({ color: col.clone().offsetHSL(0, .15, -.05), roughness: .05, clearcoat: 1, clearcoatRoughness: .03, transparent: true, opacity: .72, envMap: SHINY_ENV, envMapIntensity: .6 });
  else if (skin === 'candy') bodyMat = new THREE.MeshPhysicalMaterial({ map: skinTex('candy', o.color), roughness: .25, clearcoat: 1, clearcoatRoughness: .08 });
  else if (skin === 'chrome') bodyMat = new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color('#e8ecf5'), .3), metalness: 1, roughness: .08, envMap: SHINY_ENV, envMapIntensity: 1.6 });
  else if (skin === 'neon'){ const nc = col.getHSL({}).l < .4 ? col.clone().offsetHSL(0, .2, .35) : col; bodyMat = new THREE.MeshStandardMaterial({ color: nc.clone().multiplyScalar(.35), roughness: .35, emissive: nc, emissiveIntensity: .85 }); }
  else if (skin === 'galaxy') bodyMat = new THREE.MeshStandardMaterial({ map: skinTex('galaxy', o.color), roughness: .3, metalness: .2, emissiveMap: skinTex('galaxy', o.color), emissive: '#ffffff', emissiveIntensity: .35 });
  else if (skin === 'rock') bodyMat = new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color('#8d8799'), .6), roughness: 1, flatShading: true });
  else bodyMat = new THREE.MeshPhysicalMaterial({ color: col, roughness: .42, sheen: 1, sheenRoughness: .5, sheenColor: col.clone().lerp(new THREE.Color('#fff'), .6), clearcoat: .35, clearcoatRoughness: .4 });
  const ch = CHARS.includes(o.char) ? o.char : 'pof';
  if (ch !== 'pof' && skin === 'fur'){   // diğer karakterlerin kendi yüzeyi
    if (ch === 'robo') bodyMat = new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color('#dfe3f0'), .35), metalness: .45, roughness: .3, envMap: SHINY_ENV, envMapIntensity: .8 });
    else if (ch === 'ghost') bodyMat = new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color('#ffffff'), .72), roughness: .55, transparent: true, opacity: .9, emissive: col.clone().lerp(new THREE.Color('#ffffff'), .5), emissiveIntensity: .12 });
    else if (ch === 'shroom') bodyMat = new THREE.MeshStandardMaterial({ color: '#fff1dc', roughness: .7 });
    else bodyMat = new THREE.MeshStandardMaterial({ color: col, roughness: .5 });
  }
  const geo = skin === 'rock' ? G.rock : ch === 'robo' ? G.cube : G.body;
  const body = new THREE.Mesh(geo, bodyMat); body.position.y = 1; body.castShadow = true; sq.add(body);
  if (ch === 'shroom') body.scale.set(.86, .88, .86);
  if (ch === 'dino') body.scale.set(1.04, 1, .94);
  if (skin === 'fur' && ch === 'pof') addFur(body, col, bodyMat);
  else if (skin === 'slime'){   // jölenin içinde süzülen kabarcıklar
    const bm = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .55, depthWrite: false });
    for (const [x, y, z, r] of [[-.3, .3, .35, .13], [.1, -.35, -.4, .09], [-.45, -.2, -.1, .07], [.2, .5, -.3, .06]]){ const b = new THREE.Mesh(G.shine, bm); b.scale.setScalar(r / .045); b.position.set(x, y, z); body.add(b); }
  } else if (skin === 'rock'){  // taşın üstünde küçük yosun lekeleri
    const mm = new THREE.MeshStandardMaterial({ color: '#7fbf6a', roughness: 1, flatShading: true });
    for (const [x, y, z, r] of [[-.4, .8, .3, .22], [-.7, .5, -.4, .18], [.1, .95, -.2, .16]]){ const m = new THREE.Mesh(G.rock, mm); m.scale.set(r, r * .45, r); m.position.set(x, y, z); m.lookAt(x * 3, y * 3, z * 3); body.add(m); }
  } else if (skin === 'gold'){  // altında küçük parıltılar
    for (const [x, y, z] of [[-.35, .85, .45], [.3, .6, -.75], [-.8, .25, -.45]]){ const s = new THREE.Mesh(G.star, M.glow); s.position.set(x, y, z).multiplyScalar(1.03); s.lookAt(x * 3, y * 3, z * 3); s.scale.setScalar(.9); body.add(s); }
  }
  let hatLift = 0, floatY = 0;
  if (ch === 'robo'){
    const scr = new THREE.Mesh(new THREE.BoxGeometry(.06, .95, 1.25), M.lens); scr.position.set(.985, 1.06, 0); sq.add(scr);
    const an = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .45), M.dark); an.position.set(-.1, 2.2, .25); an.rotation.x = .2; sq.add(an);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.11, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff5d7a', toneMapped: false })); bulb.position.set(-.1, 2.43, .3); bulb.name = 'bulb'; sq.add(bulb);
    for (const s of [-1, 1]){ const b = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .1, 16), M.chrome); b.rotation.x = PI / 2; b.position.set(0, 1, s * 1.02); sq.add(b); }
    hatLift = .12;
  } else if (ch === 'dino'){
    const pm = new THREE.MeshStandardMaterial({ color: skin === 'fur' ? col.clone().offsetHSL(.1, .1, .18) : bodyMat.color, roughness: .5, metalness: bodyMat.metalness || 0, envMap: bodyMat.envMap || null });
    for (let i = 0; i < 5; i++){ const a = -.15 + i * .36, pl = new THREE.Mesh(new THREE.ConeGeometry(.22 - i * .02, .55 - i * .05, 4), pm); pl.position.set(-Math.sin(a) * .96, 1 + Math.cos(a) * .96, 0); pl.rotation.z = a; pl.scale.z = .4; pl.castShadow = true; sq.add(pl); }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(.38, 1.2, 14), bodyMat); tail.position.set(-1.25, .55, 0); tail.rotation.z = PI / 2 + .45; tail.castShadow = true; sq.add(tail);
    const belly = new THREE.Mesh(G.body, new THREE.MeshStandardMaterial({ color: '#fff0c9', roughness: .6 })); belly.scale.set(.4, .42, .6); belly.position.set(.66, .48, 0); sq.add(belly);
  } else if (ch === 'ghost'){
    const sk = new THREE.Mesh(G.skirt, bodyMat); sk.position.y = 1; sq.add(sk); floatY = .35;
    body.scale.set(1, 1, 1);
  } else if (ch === 'shroom'){
    const cm = skin === 'fur' ? new THREE.MeshStandardMaterial({ color: col, roughness: .45 }) : bodyMat;
    const cap = new THREE.Mesh(G.cap, cm); cap.scale.y = .72; cap.position.y = 1.5; cap.castShadow = true; sq.add(cap);
    const rim = new THREE.Mesh(new THREE.CircleGeometry(1.3, 36), new THREE.MeshStandardMaterial({ color: '#f6dfc4', roughness: .8, side: THREE.DoubleSide })); rim.rotation.x = PI / 2; rim.position.y = 1.5; sq.add(rim);
    for (const [a, e, r] of [[0, .55, .2], [1.3, .75, .16], [2.5, .5, .22], [3.6, .8, .15], [4.7, .55, .18], [5.6, .9, .13], [0, 1.4, .17]]){
      const d = new THREE.Mesh(G.body, M.white); d.scale.set(r, r * .35, r); const n = new THREE.Vector3(Math.cos(a) * Math.sin(e), Math.cos(e) * .72, Math.sin(a) * Math.sin(e)).normalize();
      d.position.set(Math.cos(a) * Math.sin(e) * 1.26, 1.5 + Math.cos(e) * 1.26 * .72, Math.sin(a) * Math.sin(e) * 1.26); d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); sq.add(d); }
    hatLift = .55;
  }
  const face = new THREE.Group(); face.position.y = 1; sq.add(face);
  if (ch === 'shroom'){ face.scale.x = .86; face.position.y = .92; }
  if (ch === 'robo') face.position.x = .11;
  const pupils = [];
  const ey = o.eyes;
  for (const s of [-1, 1]){
    const chk = new THREE.Mesh(G.cheek, ey === 'mad' ? M.red : M.cheek); chk.position.set(.86, -.12, s * .52); chk.lookAt(chk.position.clone().multiplyScalar(3)); chk.visible = o.char !== 'robo'; face.add(chk);
    if (ey === 'cool') continue;                                   // gözlük takıyor
    if (ey === 'cheeky' && s === 1){                               // göz kırpıyor
      const w = new THREE.Mesh(new THREE.TorusGeometry(.13, .035, 6, 14, PI), M.black); w.position.set(.97, .2, .3); w.rotation.set(0, PI / 2, 0); face.add(w); continue;
    }
    const e = new THREE.Mesh(G.eye, M.white); e.position.set(.82, .2, s * .3); e.scale.set(.6, 1.15, 1); face.add(e);
    if (ey === 'heart'){ const h = new THREE.Mesh(G.heart, M.red); h.position.set(.99, .2, s * .3); h.rotation.y = PI / 2; h.scale.setScalar(.36); face.add(h); pupils.push(h); continue; }
    if (ey === 'dizzy'){ for (let k = 0; k < 2; k++){ const r = new THREE.Mesh(new THREE.TorusGeometry(.07 + k * .055, .016, 6, 20, PI * 1.6), M.black); r.position.set(.99 + k * .005, .2, s * .3); r.rotation.set(0, PI / 2, k * 1.3 + s); face.add(r); } continue; }
    if (ey === 'sparkle'){ e.scale.set(.66, 1.3, 1.12); const p = new THREE.Mesh(G.pupil, M.black); p.position.set(.98, .18, s * .3); p.scale.set(.55, 1.55, 1.35); face.add(p); pupils.push(p);
      for (const [dy, dz, r] of [[.12, -.05, 1.3], [-.02, .05, .7]]){ const sh = new THREE.Mesh(G.shine, M.shine); sh.position.set(1.08, .2 + dy, s * .3 + dz); sh.scale.setScalar(r); face.add(sh); } continue; }
    if (ey === 'star'){ const st = new THREE.Mesh(G.star, M.gold); st.position.set(1.0, .2, s * .3); st.rotation.y = PI / 2; st.scale.setScalar(1.15); face.add(st); pupils.push(st); continue; }
    const p = new THREE.Mesh(G.pupil, M.black); p.position.set(.98, .2, s * .3); p.scale.set(.5, 1.2, 1); if (ey === 'mad') p.scale.multiplyScalar(.75); face.add(p); pupils.push(p);
    const sh = new THREE.Mesh(G.shine, M.shine); sh.position.set(1.07, .3, s * .3 - .04); face.add(sh);
    if (ey === 'mad'){ const b = new THREE.Mesh(G.brow, M.black); b.position.set(.93, .5, s * .27); b.scale.set(1.25, 1.9, 1.3); b.rotation.x = s * -.6; b.rotation.y = -.25; face.add(b); }
    if (o.eyes === 'sleepy'){ const l = new THREE.Mesh(G.lid, new THREE.MeshStandardMaterial({ color: col, roughness: .8 })); l.position.set(.83, .2, s * .3); l.scale.set(.66, 1.0, 1.1); l.rotation.z = -.35; face.add(l); }
    if (o.eyes === 'angry'){ const b = new THREE.Mesh(G.brow, M.black); b.position.set(.95, .52, s * .3); b.rotation.x = s * -.45; b.rotation.y = -.2; face.add(b); }
  }
  if (ey === 'glasses'){   // yuvarlak çerçeveli gözlük
    const fr = new THREE.MeshStandardMaterial({ color: '#3a2a1e', roughness: .4 });
    for (const sd of [-1, 1]){ const r = new THREE.Mesh(new THREE.TorusGeometry(.2, .03, 8, 24), fr); r.position.set(1.0, .2, sd * .3); r.rotation.y = PI / 2; face.add(r);
      const gl = new THREE.Mesh(new THREE.CircleGeometry(.19, 20), new THREE.MeshBasicMaterial({ color: '#cfe9ff', transparent: true, opacity: .18, depthWrite: false })); gl.position.set(1.01, .2, sd * .3); gl.rotation.y = PI / 2; face.add(gl);
      const a_ = new THREE.Mesh(new THREE.BoxGeometry(.55, .03, .03), fr); a_.position.set(.7, .24, sd * .55); a_.rotation.y = sd * .5; face.add(a_); }
    const br = new THREE.Mesh(new THREE.TorusGeometry(.06, .025, 6, 12, PI), fr); br.position.set(1.03, .22, 0); br.rotation.y = PI / 2; face.add(br);
  }
  // ağız: yüz tipine göre
  if (ey === 'cool'){
    for (const s of [-1, 1]){ const l = new THREE.Mesh(G.eye, M.lens); l.position.set(.93, .22, s * .29); l.scale.set(.35, .78, 1.08); face.add(l); }
    const br = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .2), M.lens); br.position.set(1.02, .27, 0); face.add(br);
    for (const s of [-1, 1]){ const a = new THREE.Mesh(new THREE.BoxGeometry(.6, .04, .04), M.lens); a.position.set(.62, .3, s * .6); a.rotation.y = s * .55; face.add(a); }
    const sm = new THREE.Mesh(new THREE.TorusGeometry(.1, .025, 6, 16, PI * .7), M.black); sm.position.set(1.01, -.13, .05); sm.rotation.set(0, PI / 2, PI * 1.15); face.add(sm);
  } else if (ey === 'mad'){
    const tb = new THREE.Mesh(new THREE.BoxGeometry(.05, .13, .3), M.black); tb.position.set(1.0, -.14, 0); face.add(tb);
    const te = new THREE.Mesh(new THREE.BoxGeometry(.03, .09, .26), M.white); te.position.set(1.02, -.14, 0); face.add(te);
    for (const z of [-.065, 0, .065]){ const ln = new THREE.Mesh(new THREE.BoxGeometry(.035, .09, .012), M.black); ln.position.set(1.025, -.14, z); face.add(ln); }
  } else if (ey === 'cheeky'){
    const gr = new THREE.Mesh(new THREE.SphereGeometry(.14, 14, 10, 0, TAU, PI / 2, PI / 2), M.black); gr.position.set(.98, -.08, 0); gr.rotation.z = PI / 2; gr.scale.set(1, .55, 1.2); face.add(gr);
    const tg = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 8), M.tongue); tg.position.set(1.02, -.2, .04); tg.scale.set(.6, 1.1, 1); face.add(tg);
  } else {
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(.09, .025, 6, 16, PI), M.black); mouth.position.set(1.02, -.12, 0); mouth.rotation.set(0, PI / 2, PI); face.add(mouth);
  }
  const hat = makeHat(o.hat); sq.add(hat); hat.position.y += 1 + hatLift;
  const feet = [];
  for (const s of [-1, 1]){ const f = new THREE.Mesh(G.foot, skin === 'fur' ? new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(.72), roughness: .6 }) : bodyMat); f.scale.set(1.3, .6, 1); f.position.set(.15, .12, s * .42); f.castShadow = true; f.visible = ride === 'none' && ch !== 'ghost'; if (ch === 'robo' && skin === 'fur') f.material = M.dark; if (ch === 'shroom' && skin === 'fur') f.material = new THREE.MeshStandardMaterial({ color: '#e9d2b4', roughness: .7 }); root.add(f); feet.push(f); }
  const wheels = []; let spin = null;
  if (ride !== 'none'){
    const R = new THREE.Group(); hop.add(R);
    const wheel = (x, y, z, r, w, hub) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.x = PI / 2;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 18), M.tire); g.add(t); const h = new THREE.Mesh(new THREE.CylinderGeometry(r * .5, r * .5, w + .02, 12), hub); g.add(h);
      R.add(g); wheels.push(g); };
    if (ride === 'skate'){
      sq.position.y = .26;
      const dk = new THREE.Mesh(new THREE.CapsuleGeometry(.42, 1.3, 6, 16), new THREE.MeshStandardMaterial({ color: '#3a2a5c', roughness: .5 })); dk.rotation.z = PI / 2; dk.scale.set(.18, 1, 1); dk.position.y = .22; dk.castShadow = true; R.add(dk);
      const gp = new THREE.Mesh(new THREE.CapsuleGeometry(.4, 1.26, 6, 16), new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color('#fff'), .3), roughness: .8 })); gp.rotation.z = PI / 2; gp.scale.set(.05, 1, 1); gp.position.y = .29; R.add(gp);
      for (const x of [-.6, .6]) for (const z of [-.28, .28]) wheel(x, .09, z, .09, .1, M.yellow);
    } else if (ride === 'kart'){
      sq.position.y = .2;
      const km = new THREE.MeshStandardMaterial({ color: '#fff4e2', roughness: .35 }), stripe = new THREE.MeshStandardMaterial({ color: col, roughness: .4 });
      const tub = new THREE.Mesh(new THREE.CapsuleGeometry(.4, 1.5, 8, 20), km); tub.rotation.z = PI / 2; tub.scale.set(1.3, 1, 2.4); tub.position.y = .5; tub.castShadow = true; R.add(tub);
      const sp = new THREE.Mesh(new THREE.CapsuleGeometry(.405, 1.5, 8, 20), stripe); sp.rotation.z = PI / 2; sp.scale.set(1.31, 1, .45); sp.position.y = .51; R.add(sp);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(.22, .06, 1.5), stripe); wing.position.set(-1.25, 1.05, 0); R.add(wing);
      for (const z of [-.45, .45]){ const st = new THREE.Mesh(new THREE.BoxGeometry(.08, .45, .06), M.dark); st.position.set(-1.2, .8, z); R.add(st); }
      for (const z of [-.5, .5]){ const l = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), M.glow); l.position.set(1.32, .55, z); R.add(l); }
      for (const x of [-.85, .85]) for (const z of [-1.0, 1.0]) wheel(x, .32, z, .32, .26, stripe);
    } else if (ride === 'ufo'){
      sq.position.y = .2;
      const sc = new THREE.Mesh(new THREE.SphereGeometry(1.55, 36, 14), M.chrome); sc.scale.set(1, .2, 1); sc.position.y = .42; sc.castShadow = true; R.add(sc);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.5, .07, 8, 48), new THREE.MeshStandardMaterial({ color: col, roughness: .35 })); rim.rotation.x = PI / 2; rim.position.y = .42; R.add(rim);
      spin = new THREE.Group(); spin.position.y = .42; R.add(spin);
      const lc = ['#7cf7ff', '#ffe066', '#ff8ad8'];
      for (let i = 0; i < 9; i++){ const a = i / 9 * TAU, l = new THREE.Mesh(new THREE.SphereGeometry(.08, 8, 6), new THREE.MeshBasicMaterial({ color: lc[i % 3], toneMapped: false })); l.position.set(Math.cos(a) * 1.28, -.18, Math.sin(a) * 1.28); spin.add(l); }
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(.55, 1.0, .4, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#9ff3ff', transparent: true, opacity: .25, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); beam.position.y = .14; R.add(beam);
    }
  }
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
  root.userData = { hop, sq, face, pupils, feet, shadow, hat, prop: hat.getObjectByName('prop'), bodyMat, parts, col, wheels, spin, skin, floatY, sqY: sq.position.y + floatY, bulb: sq.getObjectByName('bulb') };
  sq.position.y += floatY;
  setStage(root, 1);
  return root;
}

export { COLORS, HATS, EYES, SKINS, RIDES, CHARS, G, M, SHINY_ENV, makeHat, STAGES, stageOf, setStage, FUR_N, setFurCount, addFur, makePof };
