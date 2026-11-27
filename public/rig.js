// Pati Savaşı hayvanları için kemiksiz iskelet.
// Hazır modellerde kemik yok; bu dosya her köşeyi bir "kemiğe" (sol/sağ bacak, sol/sağ kol, kafa, kuyruk) bağlar:
//  - ayrı parçalar (kafa, kuyruk, eldeki fırça/palet/şemsiye, ayak/el uçları) bütünüyle o kemiğe gider,
//  - gövdeyle tek parça olan kol ve bacaklar, omuzdan ele / kalçadan ayağa uzanan bir kapsülün içinde kalan
//    köşelerdir; eklem yerinde ağırlık yumuşakça azalır ki kırılma görünmesin.
// Sonra her kare kemiklere küçük dönüşler verilir ve gölgelendirici köşeleri buna göre büker.
import * as THREE from 'three';

export const BONES = ['body', 'legL', 'legR', 'armL', 'armR', 'head', 'tail'];
const B = Object.fromEntries(BONES.map((b, i) => [b, i]));

// Ölçüler modelin boyuna göre (0 = en alt / en sol / en arka, 1 = model boyu kadar).
// hip/foot = kalça ve ayak noktası, sh/hand = omuz ve el; r = kapsül kalınlığı; headY: bu yükseklikten başlayan
// ayrı parçalar kafadır; isl: parça adına göre elle atama (mX = X. parça, mX.k = o parçanın k. adası).
export const RIGCFG = {
  tilki: { headY: .44, neck: [.3, .47, .26], tailPivot: [.5, .3, .15],
    legL: { hip: [.22, .2, .2], foot: [.21, .03, .18], r: .085 }, legR: { hip: [.37, .2, .24], foot: [.37, .03, .24], r: .085 },
    armL: { sh: [.15, .43, .18], hand: [.085, .3, .14], r: .065 }, armR: { sh: [.44, .43, .26], hand: [.49, .3, .27], r: .065 },
    isl: { m10: 'tail', m8: 'tail' } },
  at: { headY: .45, neck: [.28, .5, .26], tailPivot: [.4, .25, .1],
    legL: { hip: [.2, .2, .23], foot: [.2, .03, .23], r: .085 }, legR: { hip: [.365, .2, .27], foot: [.365, .03, .275], r: .085 },
    armL: { sh: [.13, .43, .22], hand: [.06, .26, .2], r: .065 }, armR: { sh: [.44, .43, .27], hand: [.5, .255, .3], r: .065 },
    isl: { m7: 'tail', 'm6.3': 'tail' } },
  boga: { headY: .44, neck: [.33, .48, .3], tailPivot: [.42, .25, .08],
    legL: { hip: [.25, .2, .27], foot: [.25, .03, .27], r: .09 }, legR: { hip: [.42, .2, .31], foot: [.42, .03, .31], r: .09 },
    armL: { sh: [.2, .43, .26], hand: [.125, .25, .22], r: .07 }, armR: { sh: [.47, .43, .33], hand: [.54, .25, .35], r: .07 },
    isl: { m2: 'tail', m3: 'tail' } },
  inek: { headY: .46, neck: [.45, .5, .26], tailPivot: [.5, .25, .1],
    legL: { hip: [.31, .2, .2], foot: [.31, .04, .2], r: .09 }, legR: { hip: [.54, .2, .23], foot: [.545, .06, .23], r: .09 },
    armL: { sh: [.2, .45, .25], hand: [.11, .55, .285], r: .07 }, armR: { sh: [.6, .46, .3], hand: [.625, .33, .385], r: .07 },
    isl: { m20: 'tail', m21: 'tail', m18: 'armL', m19: 'armL', m17: 'armR', m4: 'armR', m5: 'armR', m6: 'armR', m7: 'armR', 'm0.3': 'armL', 'm0.1': 'armR' } },
  fil: { headY: .47, neck: [.43, .52, .33], tailPivot: [.36, .25, .05],
    legL: { hip: [.26, .2, .25], foot: [.26, .03, .25], r: .1 }, legR: { hip: [.47, .2, .28], foot: [.47, .03, .28], r: .1 },
    armL: { sh: [.2, .5, .3], hand: [.12, .45, .36], r: .08 }, armR: { sh: [.55, .48, .35], hand: [.6, .33, .48], r: .08 },
    isl: { m11: 'armL', m12: 'armL', m13: 'armR', m2: 'armR', m3: 'armR', m4: 'armR', m5: 'armR' } },
  tavsan: { headY: .45, neck: [.52, .46, .25], tailPivot: [.5, .2, .1],
    legL: { hip: [.47, .17, .2], foot: [.47, .03, .2], r: .07 }, legR: { hip: [.57, .17, .22], foot: [.57, .03, .22], r: .07 },
    armL: { sh: [.43, .42, .22], hand: [.375, .37, .23], r: .07 }, armR: { sh: [.6, .42, .25], hand: [.65, .33, .26], r: .065 },
    isl: { m0: 'armL', 'm2.1': 'armL', m8: 'armL', 'm3.6': 'armL' } },
};

function toFloat(geo){
  for (const k of ['position', 'normal']){
    const a = geo.attributes[k]; if (!a || (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute && !a.normalized)) continue;
    const n = a.count, f = new Float32Array(n * 3);
    for (let i = 0; i < n; i++){ f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); }
    geo.setAttribute(k, new THREE.BufferAttribute(f, 3));
  }
  return geo;
}
// tüm parça dönüşümlerini geometriye işle: iskelet tek koordinat sisteminde çalışsın
export function flatten(root){
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), g = new THREE.Group();
  root.traverse(o => {
    if (!o.isMesh) return;
    const geo = toFloat(o.geometry.clone()), m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    geo.applyMatrix4(m); geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight');
    const mesh = new THREE.Mesh(geo, o.material); mesh.frustumCulled = false; g.add(mesh);
  });
  return g;
}
function islands(geo){
  const pos = geo.attributes.position, idx = geo.index, n = pos.count, par = new Int32Array(n);
  for (let i = 0; i < n; i++) par[i] = i;
  const find = a => { while (par[a] !== a){ par[a] = par[par[a]]; a = par[a]; } return a; };
  const key = new Map();
  for (let i = 0; i < n; i++){ const k = pos.getX(i).toFixed(4) + ',' + pos.getY(i).toFixed(4) + ',' + pos.getZ(i).toFixed(4); if (key.has(k)) par[find(i)] = find(key.get(k)); else key.set(k, i); }
  if (idx) for (let t = 0; t < idx.count; t += 3){ const a = find(idx.getX(t)), b = find(idx.getX(t + 1)), c = find(idx.getX(t + 2)); par[a] = b; par[find(b)] = find(c); }
  const map = new Map(), list = [], of = new Int32Array(n);
  for (let i = 0; i < n; i++){
    const r = find(i); let e = map.get(r);
    if (!e){ e = { verts: [], n: 0, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }; map.set(r, e); list.push(e); }
    e.verts.push(i); e.n++; of[i] = list.indexOf(e);
    const v = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    for (let k = 0; k < 3; k++){ if (v[k] < e.min[k]) e.min[k] = v[k]; if (v[k] > e.max[k]) e.max[k] = v[k]; }
  }
  return list;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function capsuleW(p, a, b, r){
  const ab = sub(b, a), t = dot(sub(p, a), ab) / dot(ab, ab), tc = Math.min(1, Math.max(0, t));
  const c = [a[0] + ab[0] * tc, a[1] + ab[1] * tc, a[2] + ab[2] * tc], d = Math.sqrt(dot(sub(p, c), sub(p, c)));
  return (1 - smooth(r * .9, r * 1.35, d)) * smooth(-.08, .22, t) * (t > 1.35 ? 0 : 1);
}
// her köşeye kemik ve ağırlık yaz (aBone, aW). Ölçüler modelin kutusuna göre gerçek koordinata çevrilir.
export function buildRig(group, sp){
  const cfg = RIGCFG[sp]; if (!cfg) return null;
  const box = new THREE.Box3().setFromObject(group), mn = box.min, H = box.max.y - box.min.y;
  const W = v => [mn.x + v[0] * H, mn.y + v[1] * H, mn.z + v[2] * H];
  const limbs = ['legL', 'legR', 'armL', 'armR'].map(name => { const L = cfg[name]; return { name, a: W(L.hip || L.sh), b: W(L.foot || L.hand), r: L.r * H }; });
  group.children.forEach((mesh, mi) => {
    const geo = mesh.geometry, pos = geo.attributes.position, n = pos.count;
    const bone = new Float32Array(n), wt = new Float32Array(n);
    const isl = islands(geo), big = Math.max(...isl.map(e => e.n));
    isl.forEach((e, k) => {
      const ov = cfg.isl[`m${mi}.${k}`] || cfg.isl[`m${mi}`];
      const cen = [(e.min[0] + e.max[0]) / 2, (e.min[1] + e.max[1]) / 2, (e.min[2] + e.max[2]) / 2];
      let rigid = ov || null;
      if (!rigid && (e.min[1] - mn.y) / H >= cfg.headY) rigid = 'head';
      if (!rigid && e.n < big * .5){
        // küçük uç parçalar (ayak, el, el eşyası): en yakın uzvun ucuna yakınsa ona bağlanır
        for (const L of limbs){ const d = Math.sqrt(dot(sub(cen, L.b), sub(cen, L.b))); if (d < L.r * 1.6){ rigid = L.name; break; } }
      }
      for (const i of e.verts){
        if (rigid){ bone[i] = B[rigid]; wt[i] = 1; continue; }
        const p = [pos.getX(i), pos.getY(i), pos.getZ(i)];
        let bw = 0, bb = 0;
        for (const L of limbs){ const w = capsuleW(p, L.a, L.b, L.r); if (w > bw){ bw = w; bb = B[L.name]; } }
        bone[i] = bb; wt[i] = bw;
      }
    });
    geo.setAttribute('aBone', new THREE.BufferAttribute(bone, 1));
    geo.setAttribute('aW', new THREE.BufferAttribute(wt, 1));
  });
  const piv = {
    legL: W(cfg.legL.hip), legR: W(cfg.legR.hip), armL: W(cfg.armL.sh), armR: W(cfg.armR.sh),
    head: W(cfg.neck), tail: W(cfg.tailPivot),
  };
  // kolun dinlenme yönü (omuzdan ele): kaldırma açıları buna göre hesaplanır
  const restArm = s => { const L = cfg[s], d = sub(L.hand, L.sh); return Math.atan2(d[2], -d[1]); };
  return { piv, H, restL: restArm('armL'), restR: restArm('armR') };
}

const HEAD = `
attribute float aBone; attribute float aW;
uniform mat4 rB[7];
uniform float rDbg;
varying vec3 vRigC;
`;
export function rigUniforms(){ return { rB: { value: BONES.map(() => new THREE.Matrix4()) }, rDbg: { value: 0 } }; }
export function rigMaterial(mat, U){
  mat.onBeforeCompile = sh => {
    sh.uniforms.rB = U.rB; sh.uniforms.rDbg = U.rDbg;
    sh.vertexShader = HEAD + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `mat4 rigM = rB[int(aBone + .5)];
vec3 objectNormal = normalize(mix(normal, mat3(rigM) * normal, aW));
vec3 rigP = mix(position, (rigM * vec4(position, 1.)).xyz, aW);
int rbi = int(aBone + .5); vRigC = aW * (rbi == 1 || rbi == 2 ? vec3(1.,.2,.2) : rbi == 3 || rbi == 4 ? vec3(.2,1.,.2) : rbi == 5 ? vec3(.3,.4,1.) : vec3(1.,1.,.2));
#ifdef USE_TANGENT
vec3 objectTangent = vec3( tangent.xyz );
#endif`)
      .replace('#include <begin_vertex>', 'vec3 transformed = rigP;\n#ifdef USE_ALPHAHASH\nvPosition = vec3( position );\n#endif');
    sh.fragmentShader = 'uniform float rDbg;\nvarying vec3 vRigC;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\nif (rDbg > .5) gl_FragColor.rgb = mix(gl_FragColor.rgb, vRigC, .7 * step(.01, vRigC.x + vRigC.y + vRigC.z));');
  };
  mat.customProgramCacheKey = () => 'pofrig';
  mat.needsUpdate = true;
}

// Poz: açılar radyan. leg = bacak ileri(+)/geri(-); armF = kolu öne kaldır, armO = yana aç; head = öne eğ, headZ = yana; tail = salla
const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _t = new THREE.Matrix4(), _e = new THREE.Euler();
function about(out, p, rx, ry, rz, order = 'XYZ'){
  _r.makeRotationFromEuler(_e.set(rx, ry, rz, order));
  out.makeTranslation(p[0], p[1], p[2]).multiply(_r).multiply(_t.makeTranslation(-p[0], -p[1], -p[2]));
}
export function setPose(U, R, P){
  const M = U.rB.value, s = P;
  M[0].identity();
  about(M[1], R.piv.legL, -(s.legL || 0), 0, 0);
  about(M[2], R.piv.legR, -(s.legR || 0), 0, 0);
  // kol: önce öne kaldır (X), sonra yana aç (Z)
  about(M[3], R.piv.armL, -(s.armLF || 0), 0, -(s.armLO || 0), 'ZYX');
  about(M[4], R.piv.armR, -(s.armRF || 0), 0, (s.armRO || 0), 'ZYX');
  about(M[5], R.piv.head, s.head || 0, s.headY || 0, s.headZ || 0);
  about(M[6], R.piv.tail, 0, s.tail || 0, s.tailZ || 0);
}
