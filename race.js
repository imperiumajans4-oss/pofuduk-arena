'use strict';
/* =====================================================================
   POF PARKUR: engelli parkurda yarış (2026-11-30, ibrahim istedi)
   Sunucu her şeyi hesaplar. Fizik "parkur uzayında" çalışır:
     s = parkur boyunca ilerleme, u = sağ/sol, y = yükseklik.
   Virajlar sadece görünüştür: istemci s,u değerini virajlı yola yerleştirir.
   Engeller: çit (atla), boşluk (atla), dönen kol (atla ya da kaç),
   iten bloklar (kaç), mantar tamponlar (seker), dar köprü, ters bant.
   ===================================================================== */
const TICK = 1 / 30, SEND_EVERY = 2;
const MAX = 20, FILL = 10;
const W = 11;                         // parkur genişliği
const G = 22, JUMP = 8.2, SPEED = 7, PR = 0.55;
const WAIT = +process.env.RACE_WAIT || 6, INTRO = 3, TIME = +process.env.RACE_TIME || 150, BREAK = 30;
const BOT_NAMES = ['Lokum', 'Fıstık', 'Pamuk', 'Boncuk', 'Mochi', 'Bubbles', 'Zıpzıp', 'Puffy', 'Köpük', 'Jelly', 'Nova', 'Kiwi', 'Mango', 'Pixel', 'Tofu', 'Zeytin', 'Biber', 'Comet', 'Luna', 'Ozzy'];
const COLORS = ['#ff6b8b', '#ffb347', '#ffe066', '#7bdc8c', '#5ec8f2', '#8d7bff', '#ff8ad8', '#f4f1ea', '#2fd3c0', '#e8395a', '#b5835a', '#3a3a48'];
const HATS = ['none', 'cap', 'crown', 'propeller', 'flower', 'horns', 'mohawk', 'headphones', 'helmet', 'tophat', 'beanie', 'cat', 'bunny', 'bow', 'party', 'chef', 'cowboy', 'pirate', 'wizard', 'halo'];
const EYES = ['round', 'sleepy', 'angry', 'mad', 'cool', 'star', 'cheeky', 'heart', 'glasses', 'sparkle', 'dizzy'];
const SKINS = ['fur', 'slime', 'rock', 'gold', 'candy', 'chrome', 'neon', 'galaxy'];
const CHARS = ['pof', 'robo', 'dino', 'ghost', 'shroom'];
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const r2 = v => Math.round(v * 100) / 100;

/* ---------------- parkur üretimi ---------------- */
// Bölümler sırayla dizilir; her biri kendi engellerini üretir. Her bölüm başı bir kontrol noktası.
const SECTIONS = ['hurdles', 'gaps', 'sweeper', 'pushers', 'bumpers', 'narrow', 'belt', 'sweeper2', 'steps'];
function makeTrack() {
  const kinds = [...SECTIONS].sort(() => Math.random() - 0.5).slice(0, 6);
  const obs = [], gaps = [], narrows = [], belts = [], cps = [0];
  let s = 14;
  const id = () => obs.length;
  for (const k of kinds) {
    cps.push(s - 3);
    if (k === 'hurdles') { for (let i = 0; i < 4; i++) { obs.push({ id: id(), k: 'hurdle', s: s + 3 + i * 6, h: i % 2 ? 0.75 : 0.95 }); } s += 28; }
    else if (k === 'gaps') { for (let i = 0; i < 3; i++) { const L = 2.6 + i * 0.35; gaps.push([s + 3 + i * 8, s + 3 + i * 8 + L]); } s += 28; }
    else if (k === 'sweeper') { obs.push({ id: id(), k: 'sweep', s: s + 7, w: pick([-1, 1]) * rnd(1.5, 1.9), ph: rnd(0, 6.28), L: W / 2 + 0.3 }); s += 16; }
    else if (k === 'sweeper2') { obs.push({ id: id(), k: 'sweep', s: s + 6, w: rnd(1.3, 1.6), ph: 0, L: W / 2 + 0.3 }); obs.push({ id: id(), k: 'sweep', s: s + 16, w: -rnd(1.3, 1.6), ph: 1.57, L: W / 2 + 0.3 }); s += 24; }
    else if (k === 'pushers') { for (let i = 0; i < 4; i++) obs.push({ id: id(), k: 'push', s: s + 4 + i * 5.5, A: W / 2 - 1.6, w: rnd(1.6, 2.4), ph: rnd(0, 6.28), bs: 1.6, bu: 2.8, h: 1.7 }); s += 27; }
    else if (k === 'bumpers') { for (let i = 0; i < 9; i++) { const row = (i / 3) | 0, col = i % 3; obs.push({ id: id(), k: 'bump', s: s + 4 + row * 6 + (col === 1 ? 3 : 0), u: (col - 1) * 3.4 + rnd(-0.5, 0.5), r: 0.9 }); } s += 24; }
    else if (k === 'narrow') { narrows.push([s + 2, s + 20, 1.6]); s += 24; }
    else if (k === 'belt') { belts.push([s + 2, s + 20, -3.2]); for (let i = 0; i < 2; i++) obs.push({ id: id(), k: 'hurdle', s: s + 8 + i * 7, h: 0.7 }); s += 24; }
    else if (k === 'steps') { for (let i = 0; i < 4; i++) obs.push({ id: id(), k: 'block', s: s + 4 + i * 5, u: (i % 2 ? 1 : -1) * 2.8, ws: 2.2, wu: 5.4, h: 0.9 + i * 0.25 }); s += 26; }
  }
  const L = s + 6;
  // görünüş: düz ve virajlı parçalar (toplam uzunluk L). Fizik etkilenmez.
  const path = []; let left = L;
  const straight = rnd(0, 1) < 0.35;
  while (left > 0) { const len = Math.min(left, rnd(14, 26)); path.push([r2(len), straight ? 0 : r2(rnd(-0.9, 0.9) * (len / 20))]); left -= len; }
  return { L: r2(L), W, obs, gaps, narrows, belts, cps, path, kinds };
}
const halfW = (T, s) => { for (const n of T.narrows) if (s >= n[0] && s <= n[1]) return n[2]; return T.W / 2; };
const inGap = (T, s) => T.gaps.some(g => s > g[0] && s < g[1]);
const floorAt = (T, s, u) => s > -6 && s < T.L + 8 && Math.abs(u) <= halfW(T, s) + 0.05 && !inGap(T, s);
// basamak bloklarının üstü de zemindir
function groundH(T, s, u) {
  let h = floorAt(T, s, u) ? 0 : -Infinity;
  for (const o of T.obs) if (o.k === 'block' && Math.abs(s - o.s) < o.ws / 2 && Math.abs(u - o.u) < o.wu / 2) h = Math.max(h, o.h);
  return h;
}
function obsPos(o, t) {
  if (o.k === 'sweep') return { a: o.ph + o.w * t };
  if (o.k === 'push') return { u: Math.sin(o.ph + o.w * t) * o.A };
  return null;
}

/* ---------------- oda ---------------- */
const rooms = new Map();
let nextId = 1;
function makeCode() { const A = 'ABCDEFGHJKLMNPRSTUVYZ'; let c; do { c = Array.from({ length: 4 }, () => pick(A)).join(''); } while (rooms.has(c)); return c; }
const cleanName = n => String(n || '').replace(/[<>]/g, '').trim().slice(0, 14) || 'Pof' + ((Math.random() * 900 + 100) | 0);

class RaceRoom {
  constructor(code, isPublic) {
    this.code = code; this.isPublic = isPublic; this.players = new Map(); this.tick = 0;
    this.newRace();
  }
  newRace() {
    this.T = makeTrack(); this.phase = 'wait'; this.t = WAIT; this.clock = 0; this.fin = 0; this.order = [];
    for (const p of this.players.values()) this.place(p, true);
    this.broadcast({ t: 'track', T: this.T, phase: this.phase, time: this.t });
  }
  humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  place(p, reset) {
    const list = [...this.players.values()], i = list.indexOf(p) < 0 ? list.length : list.indexOf(p);
    const row = (i / 5) | 0, col = i % 5;
    Object.assign(p, { s: -2 - row * 1.6, u: (col - 2) * 1.9, y: 0, vs: 0, vu: 0, vy: 0, gr: true, cp: 0, fall: 0, stun: 0, jb: false });
    if (reset) { p.fin = 0; p.rank = 0; p.best = 0; }
  }
  addPlayer(p) { this.players.set(p.id, p); this.place(p, true); this.sendRoster(); }
  removePlayer(id) { this.players.delete(id); this.sendRoster(); }
  balanceBots() {
    const h = this.humans(), bots = [...this.players.values()].filter(p => p.bot);
    const want = h === 0 || this.phase === 'play' ? bots.length : Math.max(0, FILL - h);
    if (h === 0) { bots.forEach(b => this.players.delete(b.id)); return; }
    if (bots.length < want) for (let i = bots.length; i < want; i++) {
      const used = new Set([...this.players.values()].map(p => p.name)), free = BOT_NAMES.filter(n => !used.has(n));
      this.addPlayer({ id: nextId++, bot: true, name: free.length ? pick(free) : 'Pof' + ((Math.random() * 90 + 10) | 0), color: pick(COLORS), hat: pick(HATS), eyes: pick(EYES), skin: Math.random() < .25 ? pick(SKINS) : 'fur', ride: 'none', char: Math.random() < .5 ? 'pof' : pick(CHARS), in: { x: 0, z: 0, j: false }, skill: rnd(0.78, 1), jit: rnd(-2, 2) });
    } else if (bots.length > want) bots.slice(want).forEach(b => this.players.delete(b.id));
    this.sendRoster();
  }
  sendRoster() { this.broadcast({ t: 'roster', list: [...this.players.values()].map(p => ({ id: p.id, name: p.name, color: p.color, hat: p.hat, eyes: p.eyes, skin: p.skin, ride: 'none', char: p.char, bot: p.bot })) }); }
  broadcast(m) { const s = JSON.stringify(m); for (const p of this.players.values()) if (p.ws && p.ws.readyState === 1) p.ws.send(s); }

  step(dt) {
    this.tick++;
    const ev = [];
    if (this.phase === 'wait') {
      this.t -= dt;
      if (this.t <= 0) { this.phase = 'intro'; this.t = INTRO; this.broadcast({ t: 'ph', phase: 'intro', time: INTRO }); }
    } else if (this.phase === 'intro') {
      this.t -= dt;
      if (this.t <= 0) { this.phase = 'play'; this.t = TIME; this.clock = 0; ev.push({ k: 'go' }); }
    } else if (this.phase === 'play') {
      this.t -= dt; this.clock += dt;
      const list = [...this.players.values()];
      const humansLeft = list.filter(p => !p.bot && !p.fin).length, finished = list.filter(p => p.fin).length;
      if (this.t <= 0) return this.endRace();
      // bütün gerçek oyuncular bitirdiyse 2 sn sonra; çoğunluk bitirdiyse 15 sn sonra biter
      if (this.endT == null && this.humans() > 0 && humansLeft === 0) this.endT = 2;
      else if (this.endT == null && finished >= Math.ceil(list.length * 0.6)) { this.endT = 15; ev.push({ k: 'hurry', n: 15 }); }
      if (this.endT != null) { this.endT -= dt; if (this.endT <= 0) return this.endRace(); }
    } else if (this.phase === 'end') {
      this.t -= dt;
      if (this.t <= 0) { this.endT = null; this.newRace(); return; }
    }
    const moving = this.phase === 'play', T = this.T, list = [...this.players.values()];
    for (const p of list) if (p.bot) this.botThink(p, dt);
    for (const p of list) this.move(p, dt, moving, ev);
    // oyuncular birbirini iter
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j]; if (Math.abs(a.y - b.y) > 1) continue;
      const ds = b.s - a.s, du = b.u - a.u, d = Math.hypot(ds, du); if (d >= PR * 2 || d < 1e-4) continue;
      const o = (PR * 2 - d) / 2, ns = ds / d, nu = du / d;
      a.s -= ns * o; a.u -= nu * o; b.s += ns * o; b.u += nu * o;
    }
    if (this.tick % SEND_EVERY === 0 || ev.length) this.send(ev);
  }
  move(p, dt, moving, ev) {
    const T = this.T;
    if (p.fall > 0) {   // düştü: kısa süre sonra son kontrol noktasında doğar
      p.fall -= dt; p.vy -= G * dt; p.y += p.vy * dt;
      if (p.fall <= 0) { const cp = T.cps[p.cp] || 0; Object.assign(p, { s: cp, u: rnd(-2, 2), y: 0.6, vs: 0, vu: 0, vy: 0, gr: false, stun: 0, inv: 1.2 }); ev.push({ k: 'rsp', id: p.id }); }
      return;
    }
    if (p.inv > 0) p.inv -= dt;
    const I = p.in || { x: 0, z: 0, j: false };
    let ts = 0, tu = 0;
    if (moving && !p.fin) { const l = Math.hypot(I.x, I.z) || 1, k = Math.min(1, Math.hypot(I.x, I.z)); ts = I.z / l * k * SPEED * (p.bot ? p.skill : 1); tu = I.x / l * k * SPEED; }
    if (p.fin) { ts = 2; tu = 0; }
    if (p.stun > 0) { p.stun -= dt; ts = tu = 0; }
    const acc = (p.gr ? 28 : 9) * dt;
    p.vs += clamp(ts - p.vs, -acc, acc); p.vu += clamp(tu - p.vu, -acc, acc);
    // ters bant
    if (p.gr) for (const b of T.belts) if (p.s > b[0] && p.s < b[1]) p.s += b[2] * dt;
    // zıplama (tuşa her basışta bir kez)
    // basış hafızası (0.2 sn) ve kenardan düşerken kısa tolerans: gecikmeli bağlantıda da zıplama tutar
    if (p.gr) p.coy = 0.12; else if (p.coy > 0) p.coy -= dt;
    if (I.j && !p.jb) p.jq = Math.max(p.jq || 0, 0.2);
    if (moving && p.jq > 0 && (p.gr || p.coy > 0) && p.vy <= 0.5 && p.stun <= 0) { p.vy = JUMP; p.gr = false; p.coy = 0; p.jq = 0; ev.push({ k: 'jmp', id: p.id }); }
    if (p.jq > 0) p.jq -= dt;
    p.jb = !!I.j;
    const s0 = p.s;
    p.s += p.vs * dt; p.u += p.vu * dt;
    if (!moving && this.phase !== 'end') { p.s = Math.min(p.s, -0.5); }
    // engeller
    for (const o of T.obs) {
      if (Math.abs(o.s - p.s) > 7) continue;
      if (o.k === 'hurdle') {
        if (p.y < o.h && Math.abs(p.s - o.s) < 0.25 + PR) {
          const dir = s0 < o.s ? -1 : 1;
          p.s = o.s + dir * (0.25 + PR);
          // Çitin dibinde durup zıplayan oyuncu yükselirken geri itilmez (eskiden burada takılıp kalıyordu).
          // Sadece hızla çarpınca hafifçe sekip kısa sersemler; yavaşça dayanınca sadece durur.
          if (p.vy > 0) { if (p.vs * -dir > 0) p.vs = Math.max(p.vs * -dir, SPEED * 0.8) * -dir; }
          else if (Math.abs(p.vs) > 3) { p.vs = dir * 1.5; p.stun = 0.15; if (Math.random() < .5) ev.push({ k: 'bonk', id: p.id }); }
          else p.vs = 0;
        }
      } else if (o.k === 'block') {
        const inS = Math.abs(p.s - o.s) < o.ws / 2 + PR * 0.7, inU = Math.abs(p.u - o.u) < o.wu / 2 + PR * 0.7;
        if (inS && inU && p.y < o.h - 0.25) {
          // yandan çarptı: en kısa yoldan dışarı it
          const ps = o.ws / 2 + PR * 0.7 - Math.abs(p.s - o.s), pu = o.wu / 2 + PR * 0.7 - Math.abs(p.u - o.u);
          if (ps < pu) { p.s += Math.sign(p.s - o.s || -1) * ps; p.vs = 0; } else { p.u += Math.sign(p.u - o.u || 1) * pu; p.vu = 0; }
        }
      } else if (o.k === 'bump') {
        const ds = p.s - o.s, du = p.u - o.u, d = Math.hypot(ds, du);
        if (d < o.r + PR && p.y < 1.2) { const ns = ds / (d || 1), nu = du / (d || 1); p.s = o.s + ns * (o.r + PR); p.u = o.u + nu * (o.r + PR); p.vs = ns * 9; p.vu = nu * 9; if (p.gr) { p.vy = 3.5; p.gr = false; } ev.push({ k: 'boing', id: p.id, o: o.id }); }
      } else if (o.k === 'push') {
        const u0 = obsPos(o, this.clock).u;
        if (Math.abs(p.s - o.s) < o.bs / 2 + PR && Math.abs(p.u - u0) < o.bu / 2 + PR && p.y < o.h) {
          const side = Math.sign(p.u - u0) || 1, vel = Math.cos(o.ph + o.w * this.clock) * o.A * o.w;
          p.u = u0 + side * (o.bu / 2 + PR); p.vu = side * 7 + vel * 0.6; p.vs *= 0.4; p.vy = Math.max(p.vy, 3); p.gr = false; p.stun = 0.2; ev.push({ k: 'smack', id: p.id });
        }
      } else if (o.k === 'sweep' && (!p.inv || p.inv <= 0)) {
        if (p.y > 0.95) continue;   // üstünden atladı
        const a = obsPos(o, this.clock).a, ca = Math.cos(a), sa = Math.sin(a);
        const ds = p.s - o.s, du = p.u;
        const along = ds * ca + du * sa;
        if (along < 0 || along > o.L) { const d0 = Math.hypot(ds, du); if (d0 < 0.6 + PR) { p.s = o.s + ds / (d0 || 1) * (0.6 + PR); p.u = du / (d0 || 1) * (0.6 + PR); } continue; }
        const perp = -ds * sa + du * ca;
        if (Math.abs(perp) < 0.3 + PR) {
          const side = o.w > 0 ? 1 : -1, nS = -sa * side, nU = ca * side, k = 6 + along * Math.abs(o.w) * 0.9;
          p.s += nS * (0.3 + PR - Math.abs(perp) + 0.05) * (Math.sign(perp) === side ? 1 : 1);
          p.vs = nS * k; p.vu = nU * k; p.vy = 4.5; p.gr = false; p.stun = 0.35; ev.push({ k: 'whack', id: p.id });
        }
      }
    }
    // yerçekimi ve zemin
    const gh = groundH(T, p.s, p.u);
    p.vy -= G * dt; p.y += p.vy * dt;
    if (p.y <= gh && p.y > gh - 0.6 && gh > -Infinity) { p.y = gh; p.vy = 0; p.gr = true; }
    else if (p.y > gh + 0.02 || gh === -Infinity) p.gr = false;
    if (p.y < -1.2) { p.fall = 1.1; ev.push({ k: 'fall', id: p.id }); }
    // kontrol noktası ve bitiş
    while (p.cp + 1 < T.cps.length && p.s > T.cps[p.cp + 1] + 1) { p.cp++; if (!p.bot) ev.push({ k: 'cp', id: p.id, n: p.cp }); }
    p.best = Math.max(p.best || 0, p.s);
    if (!p.fin && this.phase === 'play' && p.s >= T.L) { this.fin++; p.fin = this.fin; p.time = r2(this.clock); ev.push({ k: 'fin', id: p.id, n: p.fin, tm: p.time }); }
  }
  botThink(p, dt) {
    p.think = (p.think || 0) - dt; if (p.think > 0) return; p.think = rnd(0.07, 0.13);
    const T = this.T, I = p.in; let tu = clamp(p.jit, -halfW(T, p.s) + 1, halfW(T, p.s) - 1); I.j = false;
    if (Math.random() < 0.02) p.jit = rnd(-3, 3);
    for (const g of T.gaps) { const d = g[0] - p.s; if (d > 0.2 && d < 1.3) I.j = Math.random() < p.skill + 0.12; }
    for (const o of T.obs) {
      const d = o.s - p.s; if (d < -1 || d > 6) continue;
      if (o.k === 'hurdle' && d > 0.5 && d < 2.8 && (d > 1.1 || p.vs < 3)) I.j = Math.random() < p.skill + 0.08;
      if (o.k === 'bump' && Math.abs(o.u - tu) < 1.8 && d < 4) tu = o.u + (tu > o.u ? 2.2 : -2.2);
      if (o.k === 'push' && d < 3.5 && d > -0.5) { const u0 = obsPos(o, this.clock + 0.3).u; if (Math.abs(u0 - tu) < 2.6) tu = u0 > 0 ? u0 - 3.2 : u0 + 3.2; }
      if (o.k === 'sweep' && d > 0 && d < 2.2) { const a = obsPos(o, this.clock + 0.25).a, rel = Math.abs(Math.atan2(Math.sin(a - Math.atan2(p.u, -d)), Math.cos(a - Math.atan2(p.u, -d)))); if (rel < 0.6) I.j = Math.random() < p.skill; }
      if (o.k === 'block' && d > 0 && d < 3) { if (Math.abs(o.u - tu) < o.wu / 2 + 0.6) { if (o.h < 1.4 && Math.random() < p.skill) I.j = d < 1.6; else tu = o.u > 0 ? o.u - o.wu / 2 - 1 : o.u + o.wu / 2 + 1; } }
    }
    const nw = halfW(T, p.s + 2); if (nw < 2) tu = clamp(tu, -nw * 0.5, nw * 0.5);
    I.z = 1; I.x = clamp((tu - p.u) * 0.6, -1, 1);
  }
  endRace() {
    const list = [...this.players.values()];
    list.sort((a, b) => (a.fin || 999) - (b.fin || 999) || b.best - a.best);
    const res = list.map((p, i) => ({ id: p.id, name: p.name, fin: p.fin || 0, tm: p.time || 0, rank: i + 1, bot: p.bot, stars: p.fin ? Math.max(1, 6 - i) : 1 }));
    this.phase = 'end'; this.t = BREAK; this.endT = null;
    this.broadcast({ t: 'end', res });
  }
  send(ev) {
    const p = [...this.players.values()].map(q => [q.id, r2(q.s), r2(q.u), r2(q.y), q.gr ? 1 : 0, q.fin || 0, q.fall > 0 ? 1 : 0, r2(q.vs), r2(q.vu)]);
    this.broadcast({ t: 's', ph: this.phase, tm: r2(this.t), ck: r2(this.clock), p, ev: ev.length ? ev : undefined });
  }
}

function findPublic() {
  for (const r of rooms.values()) if (r.isPublic && r.phase === 'wait' && r.humans() < MAX - 2) return r;
  const r = new RaceRoom(makeCode(), true); rooms.set(r.code, r); return r;
}
function attach(ws, m) {
  const room = findPublic();
  const me = { id: nextId++, ws, bot: false, name: cleanName(m.name), color: COLORS.includes(m.color) ? m.color : pick(COLORS), hat: HATS.includes(m.hat) ? m.hat : 'none', eyes: EYES.includes(m.eyes) ? m.eyes : 'round', skin: SKINS.includes(m.skin) ? m.skin : 'fur', char: CHARS.includes(m.char) ? m.char : 'pof', in: { x: 0, z: 0, j: false } };
  // yeni gelen bir botun yerini alır (bekleme süresi uzamasın)
  const bot = [...room.players.values()].find(p => p.bot); if (bot) room.players.delete(bot.id);
  ws.send(JSON.stringify({ t: 'welcome', id: me.id, code: room.code, T: room.T, phase: room.phase, time: room.t }));
  room.addPlayer(me); room.balanceBots();
  return {
    onMessage(q) {
      if (q.t === 'in') { me.in.x = clamp(+q.x || 0, -1, 1); me.in.z = clamp(+q.z || 0, -1, 1); me.in.j = !!q.j; if (q.jn != null && q.jn !== me.jn) { if (me.jn != null) me.jq = 0.2; me.jn = q.jn; } }
      else if (q.t === 'ping') ws.send(JSON.stringify({ t: 'pong', c: q.c }));
    },
    onClose() { room.removePlayer(me.id); if (room.humans() === 0) rooms.delete(room.code); else room.balanceBots(); },
  };
}
function stepAll() { for (const r of rooms.values()) r.step(TICK); }
function humanCount() { let n = 0; for (const r of rooms.values()) n += r.humans(); return n; }
function playerCount() { let n = 0; for (const r of rooms.values()) n += r.players.size; return n; }
module.exports = { attach, stepAll, humanCount, playerCount, _test: { makeTrack, RaceRoom, rooms, groundH } };
