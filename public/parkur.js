'use strict';
/* =====================================================================
   POF PARKUR (istemci): engelli parkurda yarış
   Sunucu fiziği "parkur uzayında" (s ileri, u sağ/sol, y yukarı) hesaplar.
   Burada o koordinatlar virajlı yola yerleştirilip çizilir.
   ===================================================================== */
import * as THREE from 'three';
import { makePof } from './pofchar.js';

const $ = s => document.querySelector(s);
const PI = Math.PI, TAU = PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
const pofGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem('pof-' + k)); return v == null ? d : v; } catch { return d; } };
const pofSet = (k, v) => { try { localStorage.setItem('pof-' + k, JSON.stringify(v)); } catch {} };
const lang = pofGet('lang', 'tr') === 'en' ? 'en' : 'tr';
document.documentElement.lang = lang;
const OPT = Object.assign({ sfx: 100, vib: true }, pofGet('opt', {}) || {});

const TX = {
  tr: { title: 'Pof Parkur', kick: 'Engelli yarış', wait: 'Oyuncular toplanıyor', waitS: 'Yarış birazdan başlıyor', players: '{n} oyuncu', ready: 'Hazır ol!', go: 'Koş!', jump: 'ZIPLA',
    hintK: 'WASD / oklar: koş · Boşluk: zıpla', hintT: 'Sol: koş · Sağ tuş: zıpla',
    lHurdle: 'Çitlerin üstünden atla', lGap: 'Boşlukları zıplayarak geç', lSweep: 'Dönen kola dikkat', lPush: 'İten bloklardan kaç', lBump: 'Mantarlar seni fırlatır', lBelt: 'Ters bant geri iter',
    fell: 'Düştün!', fellS: 'Son kontrol noktasından devam', cp: 'Kontrol noktası ✓', fin: 'Bitirdin! {n}.', finS: 'Süren: {t}', hurry: '{n} sn kaldı!', hurryS: 'Çoğu oyuncu bitirdi, acele et!',
    endK: 'Yarış bitti', endT: 'Sonuçlar', dnf: 'bitiremedi', you: 'Sen', earn: '+{n} ⭐ kazandın', home: 'Ana menü ({n})', homeNow: 'Ana menü', finF: '{a} bitirdi 🏁', lost: 'Bağlantı koptu' },
  en: { title: 'Pof Parkour', kick: 'Obstacle race', wait: 'Gathering players', waitS: 'The race starts soon', players: '{n} players', ready: 'Get ready!', go: 'Run!', jump: 'JUMP',
    hintK: 'WASD / arrows: run · Space: jump', hintT: 'Left: run · Right button: jump',
    lHurdle: 'Jump over the hurdles', lGap: 'Jump across the gaps', lSweep: 'Watch the spinning arm', lPush: 'Dodge the pushers', lBump: 'Mushrooms bounce you', lBelt: 'Reverse belts push back',
    fell: 'You fell!', fellS: 'Back to the last checkpoint', cp: 'Checkpoint ✓', fin: 'Finished! #{n}', finS: 'Time: {t}', hurry: '{n} s left!', hurryS: 'Most players finished, hurry!',
    endK: 'Race over', endT: 'Results', dnf: 'did not finish', you: 'You', earn: '+{n} ⭐ earned', home: 'Main menu ({n})', homeNow: 'Main menu', finF: '{a} finished 🏁', lost: 'Connection lost' },
}[lang];
const t = (k, o) => String(TX[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => o && o[x] != null ? o[x] : '');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = s => { s = Math.max(0, s); return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); };
const touch = matchMedia('(pointer:coarse)').matches;
$('#jumpL').textContent = t('jump'); $('#hint').textContent = touch ? t('hintT') : t('hintK');
$('#wk').textContent = t('kick'); $('#wt').textContent = t('title'); $('#ws').textContent = t('waitS');
$('#leg').innerHTML = [['🚧', 'lHurdle'], ['🕳️', 'lGap'], ['🌀', 'lSweep'], ['🧱', 'lPush'], ['🍄', 'lBump'], ['⏪', 'lBelt']].map(([i, k]) => `<span><i>${i}</i>${t(k)}</span>`).join('');

/* ---------------- sahne ---------------- */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = touch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 400);
// her yarışta farklı gökyüzü / parkur rengi
const PALS = [
  { sky: ['#3d6b9a', '#c9d8e2', '#f3e7d3'], fog: '#c9d8e2', a: '#f2efe8', b: '#e0dacd', side: '#5a6c84', trim: '#e8b04a', water: '#3a6d8f' },
  { sky: ['#5a4a6a', '#e0a87a', '#f6dcc0'], fog: '#e7b996', a: '#f5ead8', b: '#e9d4b8', side: '#7a4a3a', trim: '#d9733a', water: '#6a4a5a' },
  { sky: ['#0e1426', '#2a3556', '#6b5a78'], fog: '#2a3556', a: '#b8c2d8', b: '#9aa6c0', side: '#2a3046', trim: '#7fd0ff', water: '#141c34' },
  { sky: ['#2f6a5a', '#bfe0cf', '#f1f0dc'], fog: '#bfe0cf', a: '#f0f2e6', b: '#d9e4cf', side: '#3f5e4c', trim: '#ff8a5c', water: '#2d6a62' },
];
let P = PALS[0];
const skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0. ? mix(mid, top, smoothstep(0., .6, h)) : mix(mid, low, smoothstep(0., -.4, h)); gl_FragColor = vec4(c, 1.); }' }));
scene.add(sky);
scene.fog = new THREE.Fog('#c9d8e2', 60, 190);
const hemi = new THREE.HemisphereLight('#eef3ff', '#5a4a40', 1.15); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff1dc', 2.2); sun.castShadow = true; sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 }); sun.shadow.bias = -0.0006; scene.add(sun, sun.target);
const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: '#3a6d8f', roughness: .35, metalness: .1 }));
water.rotation.x = -PI / 2; water.position.y = -14; scene.add(water);
function resize(){ const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 68 : 56; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
// OTOMATİK KALİTE: oyun akıcı değilse (saniyede ~40 kareden az) önce çözünürlük, sonra gölgeler düşer.
// Ayarlardaki grafik kalitesi seçildiyse (Düşük/Orta/Yüksek) ona uyulur.
const QL = { lvl: -1, n: 0, t: 0, warm: 0 }, gfxOpt = OPT.gfx == null ? 'auto' : OPT.gfx;
function setQ(l){
  QL.lvl = l; QL.n = QL.t = 0; QL.warm = 0;
  renderer.setPixelRatio(Math.min(devicePixelRatio, [1, 1.25, 2][l]));
  sun.castShadow = l >= 1; const ms = l >= 2 && !touch ? 2048 : 1024;
  if (sun.shadow.mapSize.x !== ms){ sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map = null; } }
  resize();
}
setQ(gfxOpt === 'auto' ? (touch ? 1 : 2) : clamp(+gfxOpt || 0, 0, 2));
function watchQ(raw){
  if (gfxOpt !== 'auto' || document.hidden || raw > .5 || QL.lvl <= 0) return;
  if ((QL.warm += raw) < 2) return;           // ilk saniyeler ölçülmez (yükleme)
  QL.n++; QL.t += raw;
  if (QL.t >= 2.5){ const fps = QL.n / QL.t; QL.n = QL.t = 0; if (fps < 40) setQ(QL.lvl - 1); }
}

/* ---------------- parkur ---------------- */
let T = null, trackG = null, obsM = new Map(), beltTex = [], C = null;
const DS = 0.5, S0 = -10;
function buildCenter(T){
  // yol parçaları: [uzunluk, toplam dönüş]. Başta ve sonda düz uzantı.
  const n = Math.ceil((T.L + 26 - S0) / DS) + 2, X = new Float32Array(n), Z = new Float32Array(n), H = new Float32Array(n);
  const turnAt = s => { if (s < 0) return 0; let a = 0; for (const [len, tr] of T.path){ if (s < a + len) return tr / len; a += len; } return 0; };
  let x = 0, z = 0, h = 0;
  for (let i = 0; i < n; i++){ const s = S0 + i * DS; X[i] = x; Z[i] = z; H[i] = h; h += turnAt(s) * DS; x += Math.cos(h) * DS; z += Math.sin(h) * DS; }
  return { X, Z, H, n };
}
const _p = new THREE.Vector3();
function frame(s){ const f = clamp((s - S0) / DS, 0, C.n - 1.001), i = f | 0, k = f - i; return { x: lerp(C.X[i], C.X[i + 1], k), z: lerp(C.Z[i], C.Z[i + 1], k), h: lerp(C.H[i], C.H[i + 1], k) }; }
function world(s, u, y, out = _p){ const F = frame(s), c = Math.cos(F.h), sn = Math.sin(F.h); return out.set(F.x - sn * u, y, F.z + c * u); }
const halfW = s => { for (const n of T.narrows) if (s >= n[0] && s <= n[1]) return n[2]; return T.W / 2; };
const inGap = s => T.gaps.some(g => s > g[0] && s < g[1]);
const inBelt = s => T.belts.find(b => s > b[0] && s < b[1]);

function chevronTex(){
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#2b2f3a'; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#ffcf3d'; x.lineWidth = 9; x.lineCap = 'round';
  x.beginPath(); x.moveTo(12, 40); x.lineTo(32, 20); x.lineTo(52, 40); x.stroke();
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
function stripeTex(a, b){
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = a; x.fillRect(0, 0, 64, 64); x.fillStyle = b; for (let i = -64; i < 128; i += 32){ x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 16, 0); x.lineTo(i + 80, 64); x.lineTo(i + 64, 64); x.fill(); }
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
// zemin şeridi: s0..s1 arası, kenar kalınlığıyla
function ribbon(s0, s1, mat, sideMat, y = 0, th = 0.7, wfn = halfW){
  const pos = [], col = [], idx = [], side = [], sidx = [];
  const ca = new THREE.Color(P.a), cb = new THREE.Color(P.b);
  let n = 0;
  for (let s = s0; ; s = Math.min(s1, s + DS)){
    const w = wfn(s), L = world(s, -w, y).clone(), R = world(s, w, y).clone(), cc = Math.floor(s / 4) % 2 ? ca : cb;
    pos.push(L.x, L.y, L.z, R.x, R.y, R.z); col.push(cc.r, cc.g, cc.b, cc.r, cc.g, cc.b);
    const Lb = world(s, -w, y - th).clone(), Rb = world(s, w, y - th).clone();
    side.push(L.x, L.y, L.z, Lb.x, Lb.y, Lb.z, R.x, R.y, R.z, Rb.x, Rb.y, Rb.z);
    if (n > 0){ const a = (n - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); const b = (n - 1) * 4; sidx.push(b, b + 1, b + 4, b + 4, b + 1, b + 5, b + 2, b + 6, b + 3, b + 3, b + 6, b + 7); }
    n++; if (s >= s1) break;
  }
  // ön ve arka kapak
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const top = new THREE.Mesh(g, mat); top.receiveShadow = true;
  const fb = side.length / 3, sp = side.slice(); const b0 = 0, b1 = fb - 4;
  sidx.push(b0, b0 + 2, b0 + 1, b0 + 1, b0 + 2, b0 + 3, b1, b1 + 1, b1 + 2, b1 + 1, b1 + 3, b1 + 2);
  const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); g2.setIndex(sidx); g2.computeVertexNormals();
  const sd = new THREE.Mesh(g2, sideMat); sd.castShadow = true;
  const grp = new THREE.Group(); grp.add(top, sd); return grp;
}
function place(obj, s, u, y, yawAdd = 0){ world(s, u, y, obj.position); obj.rotation.y = -(frame(s).h + yawAdd); }
const M_ = {};
function mats(){
  M_.floor = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
  M_.side = new THREE.MeshStandardMaterial({ color: P.side, roughness: .9, side: THREE.DoubleSide });
  M_.trim = new THREE.MeshStandardMaterial({ color: P.trim, roughness: .5 });
  M_.red = new THREE.MeshStandardMaterial({ map: stripeTex('#e8443a', '#f6efe6'), roughness: .5 });
  M_.dark = new THREE.MeshStandardMaterial({ color: '#2b2f3a', roughness: .6, metalness: .2 });
  M_.metal = new THREE.MeshStandardMaterial({ color: '#c9cfd8', roughness: .3, metalness: .7 });
  M_.push = new THREE.MeshStandardMaterial({ color: '#4cc3ff', roughness: .45 });
  M_.pushF = new THREE.MeshStandardMaterial({ map: stripeTex('#1f2833', '#ffcf3d'), roughness: .5 });
  M_.stem = new THREE.MeshStandardMaterial({ color: '#f3eadb', roughness: .7 });
  M_.cap = new THREE.MeshStandardMaterial({ color: '#ff5d73', roughness: .4 });
  M_.dots = new THREE.MeshStandardMaterial({ color: '#fff6ea', roughness: .6 });
  M_.block = new THREE.MeshStandardMaterial({ color: P.side, roughness: .8 });
  M_.blockTop = new THREE.MeshStandardMaterial({ color: P.trim, roughness: .6 });
  M_.glow = new THREE.MeshBasicMaterial({ color: '#7cf7ff', transparent: true, opacity: .4, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
}
function buildTrack(T_){
  T = T_; C = buildCenter(T); { const q = new URLSearchParams(location.search).get('pal'); P = PALS[q != null ? +q : (Math.random() * PALS.length) | 0] || PALS[0]; }
  skyU.top.value.set(P.sky[0]); skyU.mid.value.set(P.sky[1]); skyU.low.value.set(P.sky[2]); scene.fog.color.set(P.fog); water.material.color.set(P.water);
  if (trackG){ scene.remove(trackG); trackG.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  trackG = new THREE.Group(); scene.add(trackG); obsM.clear(); beltTex = [];
  mats();
  // zemin: boşluklarla bölünmüş parçalar
  const cuts = [S0, ...T.gaps.flat(), T.L + 22].sort((a, b) => a - b);
  for (let i = 0; i < cuts.length; i += 2) trackG.add(ribbon(cuts[i], cuts[i + 1], M_.floor, M_.side));
  // kenar şeritleri (ince renkli kenar)
  for (let i = 0; i < cuts.length; i += 2) for (const sg of [-1, 1]){
    // ince kenar: iki kenarda 0.28 genişlik
    const edge = new THREE.Group(); const pos = [], idx = []; let n = 0;
    for (let s = cuts[i]; ; s = Math.min(cuts[i + 1], s + DS)){ const w = halfW(s), A = world(s, sg * w, .04).clone(), B = world(s, sg * (w - .28), .04).clone(); pos.push(A.x, A.y, A.z, B.x, B.y, B.z);
      if (n){ const a = (n - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } n++; if (s >= cuts[i + 1]) break; }
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); eg.setIndex(idx); eg.computeVertexNormals();
    const em = new THREE.Mesh(eg, new THREE.MeshStandardMaterial({ color: P.trim, roughness: .5, side: THREE.DoubleSide })); edge.add(em); trackG.add(edge);
  }
  // boşluk kenarlarında uyarı şeridi
  for (const g of T.gaps) for (const s of [g[0] - .35, g[1] + .35]){ const m = new THREE.Mesh(new THREE.BoxGeometry(.5, .06, T.W), M_.red); place(m, s, 0, .03); trackG.add(m); }
  // ters bant
  for (const b of T.belts){
    const tx = chevronTex(); tx.repeat.set(T.W / 2.2, 1); beltTex.push(tx);
    const pos = [], uv = [], idx = []; let n = 0;
    for (let s = b[0]; ; s = Math.min(b[1], s + DS)){ const w = halfW(s) - .3, A = world(s, -w, .05).clone(), B = world(s, w, .05).clone(); pos.push(A.x, A.y, A.z, B.x, B.y, B.z); uv.push(0, -s / 2.2, w * 2 / 2.2 / (T.W / 2.2), -s / 2.2);
      if (n){ const a = (n - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } n++; if (s >= b[1]) break; }
    for (let i = 0; i < uv.length; i += 4){ uv[i] = 0; uv[i + 2] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    tx.repeat.set(4, 1); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tx, roughness: .6 })); m.receiveShadow = true; trackG.add(m);
  }
  // engeller
  for (const o of T.obs){
    const g = new THREE.Group();
    if (o.k === 'hurdle'){
      const bar = new THREE.Mesh(new THREE.BoxGeometry(.24, .26, T.W - .2), M_.red); bar.position.y = o.h - .13; bar.castShadow = true; g.add(bar);
      for (const sgn of [-1, 1]){ const post = new THREE.Mesh(new THREE.CylinderGeometry(.1, .12, o.h, 10), M_.dark); post.position.set(0, o.h / 2, sgn * (T.W / 2 - .3)); post.castShadow = true; g.add(post); }
      place(g, o.s, 0, 0);
    } else if (o.k === 'block'){
      const b = new THREE.Mesh(new THREE.BoxGeometry(o.ws, o.h, o.wu), M_.block); b.position.y = o.h / 2; b.castShadow = b.receiveShadow = true; g.add(b);
      const tp = new THREE.Mesh(new THREE.BoxGeometry(o.ws + .04, .08, o.wu + .04), M_.blockTop); tp.position.y = o.h; tp.receiveShadow = true; g.add(tp);
      place(g, o.s, o.u, 0);
    } else if (o.k === 'bump'){
      const st = new THREE.Mesh(new THREE.CylinderGeometry(o.r * .55, o.r * .7, .9, 16), M_.stem); st.position.y = .45; st.castShadow = true; g.add(st);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(o.r * 1.05, 24, 12, 0, TAU, 0, PI / 2), M_.cap); cap.position.y = .82; cap.scale.y = .8; cap.castShadow = true; g.add(cap);
      for (let i = 0; i < 6; i++){ const a = i / 6 * TAU, d = new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 6), M_.dots); d.position.set(Math.cos(a) * o.r * .62, 1.25, Math.sin(a) * o.r * .62); d.scale.y = .5; g.add(d); }
      g.userData.cap = cap; place(g, o.s, o.u, 0);
    } else if (o.k === 'push'){
      const rail = new THREE.Mesh(new THREE.BoxGeometry(.5, .04, T.W - .4), M_.dark); place(rail, o.s, 0, .02); trackG.add(rail);
      const b = new THREE.Mesh(new THREE.BoxGeometry(o.bs, o.h, o.bu), M_.push); b.position.y = o.h / 2; b.castShadow = true; g.add(b);
      for (const sg of [-1, 1]){ const f = new THREE.Mesh(new THREE.BoxGeometry(o.bs + .02, o.h * .5, .05), M_.pushF); f.position.set(0, o.h * .5, sg * (o.bu / 2 + .01)); g.add(f); }
    } else if (o.k === 'sweep'){
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.55, .7, 1.5, 18), M_.dark); post.position.y = .75; post.castShadow = true; g.add(post);
      const top = new THREE.Mesh(new THREE.SphereGeometry(.45, 16, 10), M_.trim); top.position.y = 1.55; g.add(top);
      const arm = new THREE.Group(); arm.position.y = .55; g.add(arm);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(o.L, .42, .42), M_.red); bar.position.x = o.L / 2; bar.castShadow = true; arm.add(bar);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(.32, 12, 8), M_.metal); tip.position.x = o.L; arm.add(tip);
      g.userData.arm = arm; place(g, o.s, 0, 0);
    }
    trackG.add(g); obsM.set(o.id, { o, g });
  }
  // kontrol noktası kemerleri, başlangıç ve bitiş
  const arch = (s, mat, h = 3.6, flag = false) => {
    const g = new THREE.Group(), w = halfW(s) + .3;
    for (const sg of [-1, 1]){ const p = new THREE.Mesh(new THREE.CylinderGeometry(.16, .18, h, 10), M_.dark); p.position.set(0, h / 2, sg * w); p.castShadow = true; g.add(p); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(.22, flag ? .5 : .2, w * 2 + .4), mat); top.position.y = h; g.add(top);
    if (flag){ const c = document.createElement('canvas'); c.width = 128; c.height = 16; const x = c.getContext('2d'); for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++){ x.fillStyle = (i + j) % 2 ? '#111' : '#fff'; x.fillRect(i * 8, j * 8, 8, 8); }
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const b = new THREE.Mesh(new THREE.BoxGeometry(.32, .9, w * 2 + .4), new THREE.MeshStandardMaterial({ map: tx })); b.position.y = h + .2; g.add(b);
      const line = new THREE.Mesh(new THREE.BoxGeometry(.6, .03, w * 2), new THREE.MeshStandardMaterial({ map: tx })); line.position.y = .02; g.add(line); }
    place(g, s, 0, 0); trackG.add(g); return g;
  };
  for (let i = 1; i < T.cps.length; i++) arch(T.cps[i], M_.glow, 4.4);
  arch(0.2, M_.trim, 3.6); arch(T.L, M_.trim, 4.2, true);
  // uzakta süs adacıkları
  const rk = new THREE.MeshStandardMaterial({ color: P.side, roughness: 1, flatShading: true }), gr = new THREE.MeshStandardMaterial({ color: P.b, roughness: 1, flatShading: true });
  for (let i = 0; i < 26; i++){
    const s = Math.random() * T.L, side = Math.random() < .5 ? -1 : 1, d = 18 + Math.random() * 50, r = 2 + Math.random() * 5;
    const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.ConeGeometry(r, r * 2.2, 7), rk); c.rotation.x = PI; c.position.y = -r * 1.1; g.add(c);
    const tp = new THREE.Mesh(new THREE.CylinderGeometry(r, r * .95, .5, 7), gr); g.add(tp);
    world(s, side * d, -4 - Math.random() * 6, g.position); trackG.add(g);
  }
}

/* ---------------- oyuncular ---------------- */
const players = new Map();
let myId = null, phase = 'wait', timeLeft = 0, clockK = 0, clockAt = 0, snaps = [], myFin = 0;
function addPlayer(info){
  const obj = makePof(info); obj.scale.setScalar(.56); scene.add(obj); obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const tag = document.createElement('div'); tag.className = 'tag' + (info.id === myId ? ' me' : ''); tag.textContent = info.name; $('#names').appendChild(tag);
  const dot = document.createElement('i'); dot.className = 'dot' + (info.id === myId ? ' me' : ''); dot.style.background = info.color; $('#prog').appendChild(dot);
  players.set(info.id, { info, obj, tag, dot, s: 0, u: 0, y: 0, gr: 1, fin: 0, fall: 0, vs: 0, vu: 0, yaw: 0, hopT: Math.random() * 5, sq: 0 });
}
function removePlayer(id){ const p = players.get(id); if (!p) return; scene.remove(p.obj); p.tag.remove(); p.dot.remove(); players.delete(id); }

/* ---------------- ses ---------------- */
let actx = null;
function audio(){ if (!actx) try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch {} if (actx && actx.state === 'suspended') actx.resume(); }
function tone(f0, f1, d, type = 'sine', v = .12, delay = 0){
  if (!actx || !OPT.sfx) return; const t0 = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + d);
  g.gain.setValueAtTime(v * OPT.sfx / 100, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + d); o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + d + .02);
}
const sfx = { jump: () => tone(380, 760, .14, 'triangle', .1), bonk: () => tone(220, 90, .18, 'square', .07), boing: () => { tone(200, 620, .22, 'sine', .14); }, whack: () => { tone(160, 60, .25, 'sawtooth', .12); },
  fall: () => tone(600, 110, .6, 'sine', .12), cp: () => { tone(660, 660, .08, 'triangle', .08); tone(990, 990, .12, 'triangle', .08, .08); },
  fin: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, .18, 'triangle', .1, i * .08)), go: () => tone(700, 1400, .3, 'square', .07), tick: () => tone(900, 900, .06, 'square', .05) };
const vib = p => { if (OPT.vib && navigator.vibrate) try { navigator.vibrate(p); } catch {} };

/* ---------------- arayüz ---------------- */
let flashT = 0;
function flash(big, sm = '', ms = 1600){ $('#flash b').textContent = big; $('#flash span').textContent = sm; $('#flash').style.opacity = 1; flashT = performance.now() + ms; }
function feed(s){ const d = document.createElement('div'); d.textContent = s; $('#feed').prepend(d); setTimeout(() => d.remove(), 3000); while ($('#feed').children.length > 3) $('#feed').lastChild.remove(); }
function setProgMarks(){ $('#prog').querySelectorAll('.cp').forEach(e => e.remove()); for (const c of T.cps.slice(1)){ const e = document.createElement('span'); e.className = 'cp'; e.style.left = (c / T.L * 100) + '%'; $('#prog').appendChild(e); } }
$('#quit').onclick = () => (window.PofQuit ? PofQuit.ask(goMenu) : goMenu());
function goMenu(){ try { if (ws) { ws.onclose = null; ws.close(); } } catch {} location.href = './index.html'; }

/* ---------------- kontroller ---------------- */
const inp = { x: 0, z: 0, j: false }, keys = new Set();
// Zıplama her basışta sayılır ve hemen gönderilir: kısa dokunuşlar ve ekran takılsa bile zıplama kaybolmaz
let jumpN = 0;
function jumpPress(){ jumpN = (jumpN + 1) % 1000; sendInput(true); }
addEventListener('keydown', e => { audio(); if (e.code === 'Space'){ e.preventDefault(); if (!e.repeat) jumpPress(); } keys.add(e.code); });
addEventListener('keyup', e => keys.delete(e.code));
let stickId = null, sx = 0, sy = 0, tx = 0, ty = 0;
$('#stick').addEventListener('pointerdown', e => { audio(); stickId = e.pointerId; sx = tx = e.clientX; sy = ty = e.clientY; const k = $('#knob'); k.style.display = 'block'; k.style.left = sx + 'px'; k.style.top = sy + 'px'; $('#stick').setPointerCapture(e.pointerId); });
$('#stick').addEventListener('pointermove', e => { if (e.pointerId !== stickId) return; tx = e.clientX; ty = e.clientY; const dx = tx - sx, dy = ty - sy, l = Math.hypot(dx, dy), m = Math.min(l, 50); $('#knob i').style.transform = `translate(${dx / (l || 1) * m}px,${dy / (l || 1) * m}px)`; });
const stickEnd = e => { if (e.pointerId !== stickId) return; stickId = null; $('#knob').style.display = 'none'; $('#knob i').style.transform = ''; };
$('#stick').addEventListener('pointerup', stickEnd); $('#stick').addEventListener('pointercancel', stickEnd);
let jumpHeld = false;
$('#jump').addEventListener('pointerdown', e => { e.preventDefault(); audio(); jumpHeld = true; $('#jump').classList.add('on'); jumpPress(); });
const jEnd = () => { jumpHeld = false; $('#jump').classList.remove('on'); };
$('#jump').addEventListener('pointerup', jEnd); $('#jump').addEventListener('pointercancel', jEnd); $('#jump').addEventListener('pointerleave', jEnd);
function readInput(){
  let x = 0, z = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) z += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) z -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1; if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (stickId != null){ const dx = tx - sx, dy = ty - sy, l = Math.hypot(dx, dy); if (l > 8){ const m = Math.min(1, l / 50); x = dx / l * m; z = -dy / l * m; } }
  inp.x = x; inp.z = z; inp.j = jumpHeld || keys.has('Space');
}
let lastSent = '';
function sendInput(force){ readInput(); if (!ws || ws.readyState !== 1) return; const m = JSON.stringify({ t: 'in', x: +inp.x.toFixed(2), z: +inp.z.toFixed(2), j: inp.j ? 1 : 0, jn: jumpN }); if (force || m !== lastSent || Math.random() < .1){ ws.send(m); lastSent = m; } }
setInterval(sendInput, 50);

/* ---------------- ağ ---------------- */
let ws = null;
function connect(){
  const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
  ws = new WebSocket(POF_WS);
  ws.onopen = () => ws.send(JSON.stringify({ t: 'join', game: 'race', name: pofGet('name', '') || 'Pof', color: pofGet('color', '#ff6b8b'), hat: pofGet('hat', 'none'), eyes: pofGet('eyes', 'round'), skin: pofGet('skin', 'fur'), char: pofGet('char', 'pof') }));
  ws.onmessage = e => onMsg(JSON.parse(e.data));
  ws.onclose = () => { flash(t('lost'), '', 99999); setTimeout(goMenu, 2500); };
}
function onMsg(m){
  if (m.t === 'welcome'){ if (!myId && window.Track){ Track.ev('ms', { k: 'race' }); Track.where = () => $('#end').classList.contains('hidden') ? 'parkur' : 'end'; } myId = m.id; buildTrack(m.T); setProgMarks(); setPhase(m.phase, m.time); return; }
  if (m.t === 'track'){ buildTrack(m.T); setProgMarks(); return; }
  if (m.t === 'roster'){
    const ids = new Set(m.list.map(p => p.id));
    for (const id of [...players.keys()]) if (!ids.has(id)) removePlayer(id);
    for (const info of m.list) if (!players.has(info.id)) addPlayer(info);
    $('#wp').textContent = t('players', { n: m.list.length }); return;
  }
  if (m.t === 'ph'){ setPhase(m.phase, m.time); return; }
  if (m.t === 'end'){ showEnd(m.res); return; }
  if (m.t === 's'){
    if (m.ph !== phase) setPhase(m.ph, m.tm);
    timeLeft = m.tm; clockK = m.ck; clockAt = performance.now();
    snaps.push({ at: performance.now(), p: m.p }); if (snaps.length > 30) snaps.shift();
    for (const r of m.p){ const q = players.get(r[0]); if (q){ q.fin = r[5]; q.last = r; } }
    if (m.ev) for (const e of m.ev) onEv(e);
  }
}
function setPhase(ph, tm){
  phase = ph; timeLeft = tm;
  $('#wait').classList.toggle('hidden', ph !== 'wait' && ph !== 'intro');
  if (ph === 'intro'){ $('#wt').textContent = t('ready'); }
}
function onEv(e){
  const p = players.get(e.id), me = e.id === myId;
  if (e.k === 'go'){ flash(t('go'), '', 900); sfx.go(); vib(40); }
  else if (e.k === 'jmp' && p){ p.sq = .35; if (me) sfx.jump(); }
  else if (e.k === 'bonk' && me){ sfx.bonk(); vib(20); }
  else if (e.k === 'boing'){ const o = obsM.get(e.o); if (o) o.g.userData.boing = 1; if (me){ sfx.boing(); vib(15); } }
  else if (e.k === 'whack' || e.k === 'smack'){ if (p) p.sq = -.4; if (me){ sfx.whack(); vib([20, 20, 30]); shake = .45; } }
  else if (e.k === 'fall' && me){ sfx.fall(); flash(t('fell'), t('fellS')); vib([40, 40, 80]); }
  else if (e.k === 'cp' && me){ sfx.cp(); feed(t('cp')); }
  else if (e.k === 'fin'){ if (me){ myFin = e.n; sfx.fin(); flash(t('fin', { n: e.n }), t('finS', { t: e.tm.toFixed(1) + ' sn' }), 2600); vib([30, 30, 60]); } else if (p && !p.info.bot) feed(t('finF', { a: p.info.name })); }
  else if (e.k === 'hurry' && !myFin){ flash(t('hurry', { n: e.n }), t('hurryS')); }
}
let homeI = null;
function showEnd(res){
  $('#wait').classList.add('hidden');
  $('#ek').textContent = t('endK'); $('#et').textContent = t('endT');
  $('#res').innerHTML = res.slice(0, 12).map(r => { const pl = players.get(r.id); return `<div class="${r.id === myId ? 'me' : ''}"><b>${r.rank}</b><span class="d" style="background:${pl ? pl.info.color : '#888'}"></span>${esc(r.id === myId ? t('you') : r.name)}<em>${r.fin ? r.tm.toFixed(1) + ' sn' : t('dnf')}</em></div>`; }).join('');
  const mine = res.find(r => r.id === myId);
  if (window.Track){ Track.ev('me', { k: 'race', r: mine ? mine.rank : 0, n: res.length }); Track.flush(); }
  if (mine){ const n = mine.stars || 1; pofSet('stars', (pofGet('stars', 0) | 0) + n); $('#earn').textContent = t('earn', { n }); }
  $('#end').classList.remove('hidden');
  const until = performance.now() + 12000;
  const upd = () => { const s = Math.max(0, Math.ceil((until - performance.now()) / 1000)); $('#home').textContent = t('home', { n: s }); if (!s){ clearInterval(homeI); goMenu(); } };
  upd(); clearInterval(homeI); homeI = setInterval(upd, 250);
}
$('#home').onclick = goMenu;

/* ---------------- döngü ---------------- */
let shake = 0, prev = performance.now(), camInit = false;
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), v3 = new THREE.Vector3();
function sampleAt(rt){
  // rt anındaki konumlar: iki anlık görüntü arasında ara değer
  let a = null, b = null;
  for (let i = snaps.length - 1; i >= 0; i--){ if (snaps[i].at <= rt){ a = snaps[i]; b = snaps[i + 1] || null; break; } }
  if (!a) a = snaps[0]; const map = new Map();
  if (!a) return map;
  const k = b ? clamp((rt - a.at) / (b.at - a.at), 0, 1) : 0;
  const bm = b ? new Map(b.p.map(r => [r[0], r])) : null;
  for (const r of a.p){ const r2 = bm && bm.get(r[0]); map.set(r[0], r2 && !r2[6] === !r[6] && Math.abs(r2[1] - r[1]) < 4 ? [r[1] + (r2[1] - r[1]) * k, r[2] + (r2[2] - r[2]) * k, r[3] + (r2[3] - r[3]) * k, r2[4], r2[7], r2[8], r2[6]] : [r[1], r[2], r[3], r[4], r[7], r[8], r[6]]); }
  return map;
}
function loop(now){
  requestAnimationFrame(loop);
  const raw = (now - prev) / 1000, dt = Math.min(.05, raw); prev = now; watchQ(raw);
  if (!T){ renderer.render(scene, camera); return; }
  const ck = phase === 'play' ? clockK + (now - clockAt) / 1000 : clockK;
  // engel animasyonları
  for (const { o, g } of obsM.values()){
    if (o.k === 'sweep') g.userData.arm.rotation.y = -(o.ph + o.w * ck);
    else if (o.k === 'push') place(g, o.s, Math.sin(o.ph + o.w * ck) * o.A, 0);
    else if (o.k === 'bump' && g.userData.boing > 0){ g.userData.boing = Math.max(0, g.userData.boing - dt * 3); const b = g.userData.boing; g.userData.cap.scale.set(1 + Math.sin(b * 20) * .15 * b, .8 - Math.sin(b * 20) * .15 * b, 1 + Math.sin(b * 20) * .15 * b); }
  }
  for (const tx of beltTex) tx.offset.y = (tx.offset.y + dt * 3.2 / 2.2) % 1;
  // oyuncular
  const S = sampleAt(now - 100), last = snaps[snaps.length - 1];
  const myLast = last && last.p.find(r => r[0] === myId);
  for (const [id, p] of players){
    let r = S.get(id);
    if (id === myId && myLast){ const age = Math.min(.08, (now - last.at) / 1000); r = [myLast[1] + myLast[7] * age, myLast[2] + myLast[8] * age, myLast[3], myLast[4], myLast[7], myLast[8], myLast[6]]; }
    if (!r) continue;
    p.s = lerp(p.s, r[0], id === myId ? .55 : 1); p.u = lerp(p.u, r[1], id === myId ? .55 : 1); p.y = r[2]; p.gr = r[3]; p.fall = r[6];
    world(p.s, p.u, p.y, p.obj.position);
    const F = frame(p.s), sp = Math.hypot(r[4], r[5]);
    if (sp > .4){ const want = -(F.h + Math.atan2(r[5], r[4])); let d = want - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); p.yaw += d * Math.min(1, dt * 12); }
    p.obj.rotation.y = p.yaw;
    const u = p.obj.userData; p.hopT += dt * (sp > .5 && p.gr ? 9 : 2);
    if (u.hop) u.hop.position.y = p.gr ? Math.abs(Math.sin(p.hopT)) * (sp > .5 ? .35 : .05) : 0;
    p.sq = lerp(p.sq, 0, dt * 8); if (u.sq) u.sq.scale.set(1 + p.sq * .3, 1 - p.sq * .4, 1 + p.sq * .3);
    if (u.shadow) u.shadow.visible = p.y < 2.5 && !p.fall;
    p.dot.style.left = clamp(p.s / T.L * 100, 0, 100) + '%';
    // isim etiketi
    v3.copy(p.obj.position); v3.y += 1.5; v3.project(camera);
    const vis = v3.z < 1 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1 && (id === myId || camPos.distanceTo(p.obj.position) < 28);
    p.tag.style.display = vis ? '' : 'none';
    if (vis) p.tag.style.transform = `translate(${(v3.x * .5 + .5) * innerWidth}px,${(-v3.y * .5 + .5) * innerHeight}px) translate(-50%,-100%)`;
  }
  // sıralama ve süre
  const me = players.get(myId);
  if (me){
    const list = [...players.values()].sort((a, b) => (a.fin || 999) - (b.fin || 999) || b.s - a.s);
    $('#rank').innerHTML = `${list.indexOf(me) + 1}<small>/${list.length}</small>`;
  }
  $('#timer').textContent = fmt(timeLeft - (phase === 'play' ? (now - clockAt) / 1000 : 0));
  if (phase === 'wait' || phase === 'intro'){ const n = Math.max(0, Math.ceil(timeLeft - (now - clockAt) / 1000)); if ($('#wn').textContent !== String(n)){ $('#wn').textContent = phase === 'intro' ? (n || t('go')) : n; if (phase === 'intro') sfx.tick(); } }
  if (flashT && now > flashT){ flashT = 0; $('#flash').style.opacity = 0; }
  // kamera: arkadan takip
  if (me){
    const ys = Math.max(0, me.y), back = innerWidth < innerHeight ? 8.5 : 7.5;
    const target = world(me.s - back, me.u * .55, ys * .5 + 4.6, new THREE.Vector3());
    const look = world(me.s + 5, me.u * .7, ys * .4 + .8, new THREE.Vector3());
    if (!camInit){ camPos.copy(target); camLook.copy(look); camInit = true; }
    camPos.lerp(target, Math.min(1, dt * 5)); camLook.lerp(look, Math.min(1, dt * 7));
    camera.position.copy(camPos); if (shake > 0){ camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake; shake = Math.max(0, shake - dt * 2); }
    camera.lookAt(camLook);
    sun.position.copy(me.obj.position).add(new THREE.Vector3(12, 22, 8)); sun.target.position.copy(me.obj.position);
    sky.position.copy(camera.position); water.position.x = camera.position.x; water.position.z = camera.position.z;
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);
connect();
window.__race = () => ({ phase, myId, n: players.size, me: players.get(myId) && { s: players.get(myId).s, u: players.get(myId).u }, L: T && T.L });
