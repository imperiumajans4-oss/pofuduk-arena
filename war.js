// Ada Savaşı — sıra tabanlı ada topçuluğu (sunucu tarafı)
// Her oyuncunun gökyüzünde kendi adası var. Sırası gelen ya atış yapar ya adasını büyütür.
// Atışlar adaları deler; adası altından kaybolan ya da itilip düşen elenir. Son kalan kazanır.
'use strict';

const TICK = 1 / 30;
const TURN_TIME = 20;            // sıra süresi (sn)
const AFTER_SHOT = 1.6;          // patlamadan sonra sıranın geçmesi için bekleme
const ROUND_LIMIT = +process.env.WAR_TIME || 360; // tur en fazla 6 dk
const BREAK_TIME = 8;
const START_WAIT = 3;            // tur başında tanıtım
const MAX_PLAYERS = 6, MIN_FILL = 4;
const G = 20, ELEV = 55 * Math.PI / 180;   // yerçekimi ve atış açısı
const D_MIN = 3, D_MAX = 42;     // atış menzili
const HEX = 0.95, RING_MAX = 4, RING_START = 3;
const HP_MAX = 100, FALL_DMG = 30, RESPAWN = 1.6;   // can puanı: patlamalar ve düşmek can götürür
const DMG = { water: 22, melon: 34, bee: 12, mini: 9 };
const START_BUB = 3, TURN_BUB = 2;
const PRICE = { water: 0, melon: 3, bee: 4, tp: 3, stone: 3, hut: 4, wall: 2 };
const BLAST = { water: 1.15, melon: 2.0, bee: 0.95, mini: 0.85 };
const PUSH = { water: 7, melon: 11, bee: 5, mini: 4.5 };
const SKY_BUBBLES = 10;
const BOT_NAMES = ['Lokum', 'Fıstık', 'Pamuk', 'Boncuk', 'Mochi', 'Köpük', 'Zıpzıp', 'Puffy'];
const COLORS = ['#ff6b8b', '#ffb347', '#ffe066', '#7bdc8c', '#5ec8f2', '#8d7bff', '#ff8ad8', '#f4f1ea'];
const HATS = ['none', 'cap', 'crown', 'propeller', 'flower', 'horns'];
const EYES = ['round', 'sleepy', 'angry'];

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;

// Bir adanın hücreleri (merkezden halka halka). İstemcide de birebir aynı sırayla üretilir.
const CELLS = [], CELL_KEY = new Map();
for (let q = -RING_MAX; q <= RING_MAX; q++) for (let r = -RING_MAX; r <= RING_MAX; r++) {
  const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(-q - r));
  if (ring > RING_MAX) continue;
  CELL_KEY.set(q + ',' + r, CELLS.length);
  CELLS.push({ x: HEX * 1.5 * q, z: HEX * Math.sqrt(3) * (r + q / 2), ring });
}
function cellAt(dx, dz) {
  const qf = dx / (1.5 * HEX), rf = dz / (Math.sqrt(3) * HEX) - qf / 2, sf = -qf - rf;
  let q = Math.round(qf), r = Math.round(rf); const s = Math.round(sf);
  const dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s - sf);
  if (dq > dr && dq > ds) q = -r - s; else if (dr > ds) r = -q - s;
  const i = CELL_KEY.get(q + ',' + r);
  return i == null ? -1 : i;
}
// İstenen mesafeye düşmesi için gereken hız (rüzgarsız düz zeminde)
const speedFor = d => Math.sqrt(d * G / Math.sin(2 * ELEV));

const rooms = new Map();
let nextId = 100000;
function makeCode() {
  const A = 'ABCDEFGHJKLMNPRSTUVYZ'; let c;
  do { c = 'W' + Array.from({ length: 3 }, () => pick(A)).join(''); } while (rooms.has(c));
  return c;
}
function cleanName(s) { s = String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14); return s || 'Pof'; }
function newPlayer(o, ws, bot) {
  return {
    id: nextId++, ws, bot: !!bot, name: cleanName(o.name),
    color: COLORS.includes(o.color) ? o.color : pick(COLORS),
    hat: HATS.includes(o.hat) ? o.hat : 'none', eyes: EYES.includes(o.eyes) ? o.eyes : 'round',
    in: { x: 0, z: 0 }, aim: { a: 0, p: 0.5 }, x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0,
    alive: false, out: true, isl: -1, bub: 0, ko: 0, score: 0, outAt: 0, huts: 0,
  };
}

class WarRoom {
  constructor(code, isPublic) {
    this.code = code; this.isPublic = isPublic;
    this.players = new Map(); this.order = [];
    this.islands = []; this.huts = []; this.walls = []; this.sky = [];
    this.proj = null; this.pending = []; this.uid = 1; this.tick = 0;
    this.phase = 'wait'; this.t = 1; this.host = null; this.go = false; this.elapsed = 0; this.ev = []; this.tilesDirty = false;
  }
  humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  broadcast(m) { const s = JSON.stringify(m); for (const p of this.players.values()) if (p.ws && p.ws.readyState === 1) p.ws.send(s); }
  sendRoster() {
    this.broadcast({ t: 'roster', host: this.host, list: [...this.players.values()].map(p => ({ id: p.id, name: p.name, color: p.color, hat: p.hat, eyes: p.eyes, bot: p.bot })) });
  }
  balanceBots() {
    const humans = this.humans(), bots = [...this.players.values()].filter(p => p.bot);
    // özel odada kurucu 'Başlat'a basana kadar bot eklenmez, bekleme ekranında sadece arkadaşlar görünür
    const want = humans === 0 || (!this.isPublic && !this.go) ? 0 : Math.max(0, MIN_FILL - humans);
    if (bots.length < want) {
      for (let i = bots.length; i < want; i++) {
        const used = new Set([...this.players.values()].map(p => p.name)), usedC = new Set([...this.players.values()].map(p => p.color));
        const free = COLORS.filter(c => !usedC.has(c));
        const b = newPlayer({ name: BOT_NAMES.find(n => !used.has(n)) || 'Pof', color: pick(free.length ? free : COLORS), hat: pick(HATS), eyes: pick(EYES) }, null, true);
        this.players.set(b.id, b);
      }
      this.sendRoster();
    } else if (bots.length > want) {
      // botlar tur ortasında silinmez (adaları kalır); sadece bekleme/ara sırasında azaltılır
      if (this.phase !== 'play') { bots.slice(want).forEach(b => this.players.delete(b.id)); this.sendRoster(); }
    }
  }
  addPlayer(p) {
    // aynı renkte iki Pof karışıklık yaratır: renk doluysa boştaki bir renge geç
    const used = new Set([...this.players.values()].map(q => q.color));
    if (used.has(p.color)) { const free = COLORS.filter(c => !used.has(c)); if (free.length) p.color = free[0]; }
    this.players.set(p.id, p); if (!this.isPublic && !p.bot && this.host == null) this.host = p.id; this.sendRoster(); }
  removePlayer(id) {
    const p = this.players.get(id); if (!p) return;
    this.players.delete(id);
    if (this.host === id) { const h = [...this.players.values()].find(q => !q.bot); this.host = h ? h.id : null; }
    if (this.phase === 'play' && this.turn && this.turn.id === id && !this.turn.shot) this.nextTurn();
    this.sendRoster();
  }

  /* ---------------- tur ---------------- */
  startRound() {
    const list = [...this.players.values()];
    const n = list.length, R = 11 + n * 1.4;
    this.islands = []; this.huts = []; this.walls = []; this.proj = null; this.pending = [];
    const off = Math.random() * Math.PI * 2;
    list.sort(() => Math.random() - 0.5).forEach((p, i) => {
      const a = off + i / n * Math.PI * 2;
      const isl = { cx: r2(Math.cos(a) * R), cz: r2(Math.sin(a) * R), owner: p.id, color: p.color, cells: CELLS.map(c => c.ring <= RING_START ? 1 : 0) };
      this.islands.push(isl);
      Object.assign(p, { isl: i, x: isl.cx, z: isl.cz, vx: 0, vz: 0, y: 0, vy: 0, alive: true, out: false, hp: HP_MAX, fallT: 0, dealt: 0, bub: START_BUB, ko: 0, score: 0, outAt: 0, huts: 0, aim: { a: Math.atan2(-isl.cz, -isl.cx), p: 0.5 } });
    });
    this.order = this.islands.map(i => i.owner);
    this.sky = []; for (let i = 0; i < SKY_BUBBLES; i++) this.sky.push(this.newSky());
    this.phase = 'intro'; this.t = START_WAIT; this.elapsed = 0; this.turn = null; this.turnIdx = -1;
    this.broadcast({ t: 'wr', islands: this.islands, limit: ROUND_LIMIT });
  }
  newSky() {
    const R = 11 + this.islands.length * 1.4, a = rnd(0, Math.PI * 2), d = rnd(R * 0.25, R * 1.25);
    return { id: this.uid++, x: r2(Math.cos(a) * d), z: r2(Math.sin(a) * d), y: r2(rnd(3, 8)) };
  }
  nextTurn() {
    const alive = this.order.filter(id => { const p = this.players.get(id); return p && !p.out; });
    if (!alive.length) return;
    let idx = this.turnIdx;
    for (let k = 0; k < this.order.length; k++) {
      idx = (idx + 1) % this.order.length;
      const p = this.players.get(this.order[idx]);
      if (p && !p.out) break;
    }
    this.turnIdx = idx;
    const p = this.players.get(this.order[idx]);
    const wa = rnd(0, Math.PI * 2), ws = Math.random() < 0.2 ? 0 : rnd(0.6, 3.6);
    this.wind = { x: r2(Math.cos(wa) * ws), z: r2(Math.sin(wa) * ws) };
    this.turn = { id: p.id, t: TURN_TIME, shot: false, after: 0, bot: p.bot ? rnd(1.2, 2.4) : 0 };
    p.bub += TURN_BUB; p.aim.p = 0;
    this.ev.push({ k: 'turn', id: p.id, wind: this.wind });
  }
  endRound() {
    this.phase = 'break'; this.t = BREAK_TIME;
    const list = [...this.players.values()].filter(p => p.isl >= 0);
    for (const p of list) {
      const tiles = this.islands[p.isl] ? this.islands[p.isl].cells.reduce((a, b) => a + b, 0) : 0;
      p.score = p.ko * 100 + (p.dealt || 0) + (p.out ? 0 : 300 + tiles * 5 + p.hp * 2) + Math.round((p.outAt || this.elapsed) / 4);
    }
    const res = list.sort((a, b) => b.score - a.score).map((p, i) => ({ id: p.id, name: p.name, ko: p.ko, score: p.score, alive: !p.out, stars: [5, 3, 2][i] || 1 }));
    this.broadcast({ t: 'end', res, next: BREAK_TIME });
  }

  /* ---------------- ada / zemin ---------------- */
  // (x,z) noktasının altında hangi adanın hangi taşı var? yoksa null
  ground(x, z) {
    for (let i = 0; i < this.islands.length; i++) {
      const I = this.islands[i], dx = x - I.cx, dz = z - I.cz;
      if (dx * dx + dz * dz > 64) continue;
      const c = cellAt(dx, dz);
      if (c >= 0 && I.cells[c]) return { i, c };
    }
    return null;
  }
  setCell(i, c, v) { if (this.islands[i].cells[c] !== v) { this.islands[i].cells[c] = v; this.ev.push({ k: 'cell', i, c, v }); } }

  /* ---------------- oyuncu eylemleri ---------------- */
  myTurn(p) { return this.phase === 'play' && this.turn && this.turn.id === p.id && !this.turn.shot && !p.out; }
  fire(p, a, pw, item) {
    if (!this.myTurn(p)) return;
    if (!['water', 'melon', 'bee', 'tp'].includes(item)) item = 'water';
    if (p.bub < PRICE[item]) item = 'water';
    p.bub -= PRICE[item];
    a = +a || 0; pw = clamp(+pw || 0, 0.05, 1);
    const d = D_MIN + pw * (D_MAX - D_MIN), v = speedFor(d), dx = Math.cos(a), dz = Math.sin(a);
    const vh = v * Math.cos(ELEV);
    this.proj = { kind: item, owner: p.id, x: p.x + dx * 0.7, z: p.z + dz * 0.7, y: 1.4, vx: dx * vh, vz: dz * vh, vy: v * Math.sin(ELEV), age: 0 };
    p.aim = { a, p: pw };
    this.turn.shot = true;
    this.ev.push({ k: 'fire', id: p.id, item });
  }
  build(p, item) {
    if (!this.myTurn(p) || !['stone', 'hut', 'wall'].includes(item) || p.bub < PRICE[item]) return;
    const I = this.islands[p.isl];
    if (item === 'stone') {
      // en içteki eksik halkayı bul, o halkaya kadar her eksiği doldur (delikleri de onarır)
      let target = -1;
      for (let r = 0; r <= RING_MAX && target < 0; r++) if (CELLS.some((c, k) => c.ring === r && !I.cells[k])) target = r;
      if (target < 0) return;
      CELLS.forEach((c, k) => { if (c.ring <= target && !I.cells[k]) this.setCell(p.isl, k, 1); });
    } else if (item === 'hut') {
      if (p.huts >= 2 || !this.ground(p.x, p.z)) return;
      this.huts.push({ id: this.uid++, x: r2(p.x), z: r2(p.z), hp: 2, owner: p.id }); p.huts++;
    } else {
      const a = p.aim.a, x = p.x + Math.cos(a) * 1.8, z = p.z + Math.sin(a) * 1.8;
      this.walls.push({ id: this.uid++, x: r2(x), z: r2(z), a: r2(a + Math.PI / 2), hp: 1, owner: p.id });
    }
    p.bub -= PRICE[item];
    this.turn.shot = true; this.turn.after = 1.1;
    this.ev.push({ k: 'build', id: p.id, item });
  }

  /* ---------------- patlama ---------------- */
  explode(kind, x, z, owner) {
    const r = BLAST[kind] || 1.5;
    this.ev.push({ k: 'boom', x: r2(x), z: r2(z), r, kind });
    // kulübeler ve duvarlar hasar alır
    const hutShield = [];
    for (const h of this.huts) if (Math.hypot(h.x - x, h.z - z) < r + 0.8) { h.hp--; hutShield.push(h); this.ev.push({ k: 'hut', id: h.id, hp: h.hp }); }
    for (const w of this.walls) if (Math.hypot(w.x - x, w.z - z) < r + 1.2) { w.hp--; this.ev.push({ k: 'wallhit', id: w.id }); }
    this.huts = this.huts.filter(h => { if (h.hp <= 0) { const o = this.players.get(h.owner); if (o) o.huts--; return false; } return true; });
    this.walls = this.walls.filter(w => w.hp > 0);
    // taşları kır (ayakta kalan bir kulübenin altı korunur)
    for (let i = 0; i < this.islands.length; i++) {
      const I = this.islands[i];
      if (Math.hypot(I.cx - x, I.cz - z) > r + 8) continue;
      CELLS.forEach((c, k) => {
        if (!I.cells[k]) return;
        const cx = I.cx + c.x, cz = I.cz + c.z;
        if (Math.hypot(cx - x, cz - z) > r) return;
        if (hutShield.some(h => h.hp > 0 && Math.hypot(h.x - cx, h.z - cz) < 1.0)) return;
        this.setCell(i, k, 0);
      });
    }
    // Pof'ları savur (kulübede saklanan korunur)
    for (const p of this.players.values()) {
      if (!p.alive || p.out || this.hidden(p)) continue;
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), R = r + 1.6;
      if (d > R) continue;
      const k = (1 - d / R) * 0.7 + 0.3, a = d < 0.05 ? rnd(0, Math.PI * 2) : Math.atan2(dz, dx);
      p.vx += Math.cos(a) * PUSH[kind] * k; p.vz += Math.sin(a) * PUSH[kind] * k;
      // hasar: merkeze ne kadar yakınsa o kadar çok
      const n = Math.round((DMG[kind] || 20) * (0.35 + 0.65 * (1 - d / R)));
      this.hurt(p, n, owner);
      if (owner !== p.id) p.lastHit = owner;
    }
  }
  // düşen Pof, kendi adasının en içteki sağlam taşında yeniden doğar; ada kalmadıysa elenir
  respawn(p) {
    const I = this.islands[p.isl];
    let best = -1;
    if (I) CELLS.forEach((c, k) => { if (I.cells[k] && (best < 0 || c.ring < CELLS[best].ring)) best = k; });
    if (best < 0) { p.out = true; p.outAt = this.elapsed; this.ev.push({ k: 'fall', id: p.id, by: null, hp: 0, out: true }); return; }
    Object.assign(p, { x: I.cx + CELLS[best].x, z: I.cz + CELLS[best].z, y: 0, vy: 0, vx: 0, vz: 0, alive: true, fallT: 0 });
    this.ev.push({ k: 'back', id: p.id });
  }
  hurt(p, n, by) {
    if (p.out || n <= 0) return;
    p.hp = Math.max(0, p.hp - n);
    const o = by != null && by !== p.id ? this.players.get(by) : null;
    if (o) o.dealt = (o.dealt || 0) + n;
    this.ev.push({ k: 'dmg', id: p.id, n });
    if (p.hp <= 0 && p.alive) {
      // canı biten Pof "pof!" diye söner ve elenir
      p.out = true; p.alive = false; p.vy = 6; p.outAt = this.elapsed;
      if (o) o.ko++;
      this.ev.push({ k: 'fall', id: p.id, by: o ? o.id : null, hp: 0, out: true, pop: true });
    }
  }
  hidden(p) { return this.huts.some(h => Math.hypot(h.x - p.x, h.z - p.z) < 0.9); }

  /* ---------------- tek adım ---------------- */
  step(dt) {
    this.tick++;
    this.ev = [];
    if (this.phase === 'wait') {
      this.t -= dt;
      if (this.t <= 0 && this.humans() > 0 && (this.isPublic || this.go)) { this.balanceBots(); this.startRound(); }
    } else if (this.phase === 'intro') {
      this.t -= dt;
      if (this.t <= 0) { this.phase = 'play'; this.nextTurn(); }
    } else if (this.phase === 'break') {
      this.t -= dt;
      if (this.t <= 0) { this.balanceBots(); this.startRound(); }
    } else if (this.phase === 'play') {
      this.elapsed += dt;
      const T = this.turn;
      if (T) {
        const cur = this.players.get(T.id);
        if (!cur || cur.out) { if (!T.shot) { T.shot = true; T.after = 0.5; } }
        if (cur && cur.bot && !T.shot) { T.bot -= dt; botWalk(this, cur); if (T.bot <= 0) { cur.in.x = cur.in.z = 0; botAct(this, cur); } }
        if (!T.shot) { T.t -= dt; if (T.t <= 0) { T.shot = true; T.after = 0.3; this.ev.push({ k: 'timeout', id: T.id }); } }
        else if (!this.proj && !this.pending.length) { T.after -= dt; if (T.after <= 0) this.nextTurn(); }
      }
    }
    this.simulate(dt);
    if (this.phase === 'play') {
      const left = [...this.players.values()].filter(p => p.isl >= 0 && !p.out);
      const humansLeft = left.filter(p => !p.bot).length, humansIn = [...this.players.values()].filter(p => !p.bot && p.isl >= 0).length;
      if (left.length <= 1 || this.elapsed >= ROUND_LIMIT || (humansIn > 0 && humansLeft === 0 && !this.proj)) { this.sendState(); this.endRound(); return; }
    }
    this.sendState();
  }
  simulate(dt) {
    const list = [...this.players.values()];
    // hareket: sadece sırası gelen yürüyebilir; diğerleri sadece itilince kayar
    for (const p of list) {
      if (p.out || !p.alive) {
        if (p.y > -60) { p.vy -= 22 * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.z += p.vz * dt; }
        if (!p.out && !p.alive) { p.fallT += dt; if (p.fallT >= RESPAWN) this.respawn(p); }
        continue;
      }
      const canWalk = this.phase === 'play' && this.turn && this.turn.id === p.id && !this.turn.shot;
      let ix = canWalk ? p.in.x : 0, iz = canWalk ? p.in.z : 0; const il = Math.hypot(ix, iz);
      if (il > 1) { ix /= il; iz /= il; }
      p.vx += ix * 26 * dt; p.vz += iz * 26 * dt;
      const drag = Math.exp(-6 * dt); p.vx *= drag; p.vz *= drag;
      const sp = Math.hypot(p.vx, p.vz); if (sp > 20) { p.vx *= 20 / sp; p.vz *= 20 / sp; }
      const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
      // kendi isteğiyle uçurumdan yürüyemez (sadece itilirse düşer)
      if (il > 0.05 && sp < 7 && !this.ground(nx, nz)) { p.vx *= -0.2; p.vz *= -0.2; }
      else { p.x = nx; p.z = nz; }
      // duvarın içinden geçemez
      for (const w of this.walls) {
        const ca = Math.cos(w.a), sa = Math.sin(w.a), rx = p.x - w.x, rz = p.z - w.z;
        const along = rx * ca + rz * sa, across = -rx * sa + rz * ca;
        if (Math.abs(along) < 1.3 && Math.abs(across) < 0.75) { const push = (0.75 - Math.abs(across)) * Math.sign(across || 1); p.x += -sa * push; p.z += ca * push; }
      }
      if (this.phase === 'play' && !this.ground(p.x, p.z)) {
        p.alive = false; p.vy = 2; p.fallT = 0; p.hp = Math.max(0, p.hp - FALL_DMG);
        const by = p.lastHit != null && p.lastHit !== p.id ? this.players.get(p.lastHit) : null;
        if (by) by.ko++;
        p.lastHit = null;
        if (p.hp <= 0) { p.out = true; p.outAt = this.elapsed; }
        this.ev.push({ k: 'fall', id: p.id, by: by ? by.id : null, hp: p.hp, out: p.out });
      }
    }
    // mermi
    const P = this.proj;
    if (P) {
      P.age += dt;
      const w = this.wind || { x: 0, z: 0 };
      P.vx += w.x * dt; P.vz += w.z * dt; P.vy -= G * dt;
      const steps = 3;   // hızlı giderken içinden geçmesin diye küçük adımlarla kontrol
      let hit = null;
      for (let s = 0; s < steps && !hit; s++) {
        P.x += P.vx * dt / steps; P.y += P.vy * dt / steps; P.z += P.vz * dt / steps;
        for (const b of this.sky) if (Math.hypot(b.x - P.x, b.y - P.y, b.z - P.z) < 1.3) {
          const o = this.players.get(P.owner); if (o) o.bub++;
          this.ev.push({ k: 'pick', id: P.owner, b: b.id });
          Object.assign(b, this.newSky());
        }
        for (const wl of this.walls) {
          if (P.y > 2.0) continue;
          const ca = Math.cos(wl.a), sa = Math.sin(wl.a), rx = P.x - wl.x, rz = P.z - wl.z;
          if (Math.abs(rx * ca + rz * sa) < 1.3 && Math.abs(-rx * sa + rz * ca) < 0.4) { hit = 'wall'; break; }
        }
        if (!hit) for (const h of this.huts) if (P.y < 1.9 && Math.hypot(h.x - P.x, h.z - P.z) < 1.0) { hit = 'hut'; break; }
        if (!hit && P.age > 0.25) for (const p of list) if (p.alive && !p.out && P.y < 1.8 && Math.hypot(p.x - P.x, p.z - P.z) < 0.85) { hit = 'pof'; break; }
        if (!hit && P.y <= 0.05 && P.y > -1.5 && this.ground(P.x, P.z)) hit = 'ground';
        if (!hit && P.y < -25) hit = 'miss';
      }
      if (hit) {
        this.proj = null;
        if (hit === 'miss') this.ev.push({ k: 'miss' });
        else if (P.kind === 'tp') {
          const o = this.players.get(P.owner), g = this.ground(P.x, P.z);
          if (o && g && !o.out) { o.x = P.x; o.z = P.z; o.vx = o.vz = 0; this.ev.push({ k: 'tp', id: o.id, x: r2(P.x), z: r2(P.z) }); }
          else this.ev.push({ k: 'boom', x: r2(P.x), z: r2(P.z), r: 0.6, kind: 'tp' });
        } else {
          this.explode(P.kind, P.x, P.z, P.owner);
          if (P.kind === 'bee') for (let i = 0; i < 5; i++) {
            const a = i / 5 * Math.PI * 2 + rnd(-.4, .4), d = rnd(1.4, 3.2);
            this.pending.push({ t: 0.35 + i * 0.18, x: P.x + Math.cos(a) * d, z: P.z + Math.sin(a) * d, owner: P.owner });
          }
        }
      }
    }
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const q = this.pending[i]; q.t -= dt;
      if (q.t <= 0) { this.pending.splice(i, 1); if (this.ground(q.x, q.z)) this.explode('mini', q.x, q.z, q.owner); else this.ev.push({ k: 'boom', x: r2(q.x), z: r2(q.z), r: 0.5, kind: 'mini' }); }
    }
    // havadaki baloncuklar yavaşça süzülür
    for (const b of this.sky) b.y = r2(b.y + Math.sin((this.tick + b.id * 7) / 40) * 0.01);
  }
  sendState() {
    const T = this.turn;
    const msg = {
      t: 's', ph: this.phase, tm: r2(this.t), el: r2(this.elapsed), lim: ROUND_LIMIT,
      p: [...this.players.values()].map(q => [q.id, r2(q.x), r2(q.z), r2(Math.max(-60, q.y)), r2(q.vx), r2(q.vz), q.out ? 0 : q.alive ? 1 : 2, this.hidden(q) ? 1 : 0, q.bub, r2(q.aim.a), r2(q.aim.p), q.isl, q.ko, q.hp || 0]),
      turn: T ? [T.id, r2(T.t), T.shot ? 1 : 0] : null, wind: this.wind ? [this.wind.x, this.wind.z] : [0, 0],
      pr: this.proj ? [r2(this.proj.x), r2(this.proj.y), r2(this.proj.z), this.proj.kind] : null,
      hu: this.huts.map(h => [h.id, h.x, h.z, h.hp, h.owner]), wa: this.walls.map(w => [w.id, w.x, w.z, w.a]),
      sk: this.sky.map(b => [b.id, b.x, b.y, b.z]),
    };
    if (this.ev.length) msg.ev = this.ev;
    if (this.tick % 45 === 0 && this.islands.length) msg.cells = this.islands.map(I => I.cells.join(''));
    this.broadcast(msg);
  }
}

/* ---------------- botlar ---------------- */
// Atışın nereye düşeceğini sunucudaki fizikle aynı şekilde hesapla (zemini düz kabul eder)
function landing(sx, sz, a, pw, w) {
  const d = D_MIN + pw * (D_MAX - D_MIN), v = speedFor(d), vh = v * Math.cos(ELEV);
  let x = sx + Math.cos(a) * 0.7, z = sz + Math.sin(a) * 0.7, y = 1.4, vx = Math.cos(a) * vh, vz = Math.sin(a) * vh, vy = v * Math.sin(ELEV);
  for (let i = 0; i < 400; i++) {
    vx += w.x * TICK; vz += w.z * TICK; vy -= G * TICK;
    x += vx * TICK; y += vy * TICK; z += vz * TICK;
    if (y <= 0 && vy < 0) break;
  }
  return { x, z };
}
// Hedef noktaya düşecek açı ve gücü bul (birkaç denemede düzelterek)
function solveAim(sx, sz, tx, tz, w) {
  let ax = tx, az = tz, a = 0, pw = 0.5;
  for (let k = 0; k < 8; k++) {
    a = Math.atan2(az - sz, ax - sx);
    pw = clamp((Math.hypot(ax - sx, az - sz) - D_MIN) / (D_MAX - D_MIN), 0.02, 1);
    const L = landing(sx, sz, a, pw, w);
    const ex = tx - L.x, ez = tz - L.z;
    if (Math.hypot(ex, ez) < 0.2) break;
    ax += ex; az += ez;
  }
  return { a, pw };
}
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2.6;   // botlar da bazen ıskalasın
// Bot sırası gelince önce adasının güvenli ortasına yürür
function botWalk(room, p) {
  const I = room.islands[p.isl]; if (!I) return;
  let best = -1;
  CELLS.forEach((c, k) => { if (I.cells[k] && (best < 0 || c.ring < CELLS[best].ring)) best = k; });
  if (best < 0) return;
  const tx = I.cx + CELLS[best].x, tz = I.cz + CELLS[best].z, d = Math.hypot(tx - p.x, tz - p.z);
  if (d > 0.8) { p.in.x = (tx - p.x) / d; p.in.z = (tz - p.z) / d; } else p.in.x = p.in.z = 0;
}
function botAct(room, p) {
  const I = room.islands[p.isl], tiles = I.cells.reduce((a, b) => a + b, 0);
  const holes = CELLS.some((c, k) => !I.cells[k] && c.ring <= 2);
  if (p.bub >= PRICE.stone && (holes || tiles < 20) && Math.random() < 0.7) return room.build(p, 'stone');
  if (p.bub >= PRICE.hut && p.huts < 1 && tiles >= 25 && Math.random() < 0.12) return room.build(p, 'hut');
  const foes = [...room.players.values()].filter(o => o !== p && !o.out && o.alive && o.isl >= 0);
  if (!foes.length) return room.fire(p, 0, 0.3, 'water');
  // en zayıf (az canlı) ya da en yakın rakibi seç
  foes.sort((a, b) => (a.hp - b.hp) * 0.04 + (Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)) * 0.05 + (Math.random() - 0.5) * 1.5);
  const f = foes[0];
  // saklanan rakip görünmez: o zaman adasının ortasına at
  let tx = f.x, tz = f.z;
  if (room.hidden(f)) { const FI = room.islands[f.isl]; tx = FI.cx; tz = FI.cz; }
  // rakibi dışarı itmek için biraz içeriden (ada merkezi tarafından) vur
  const FI = room.islands[f.isl], dc = Math.hypot(tx - FI.cx, tz - FI.cz) || 1;
  tx -= (tx - FI.cx) / dc * 0.5; tz -= (tz - FI.cz) / dc * 0.5;
  tx += gauss(); tz += gauss();
  const { a, pw } = solveAim(p.x, p.z, tx, tz, room.wind || { x: 0, z: 0 });
  const item = p.bub >= PRICE.bee && Math.random() < 0.22 ? 'bee' : p.bub >= PRICE.melon && Math.random() < 0.45 ? 'melon' : 'water';
  p.aim = { a, p: pw };
  room.fire(p, a, pw, item);
}

/* ---------------- bağlantı ---------------- */
function findPublic() {
  for (const r of rooms.values()) if (r.isPublic && r.humans() < MAX_PLAYERS - 1) return r;
  const r = new WarRoom(makeCode(), true); rooms.set(r.code, r); return r;
}
// server.js ilk 'join' mesajında game:'war' görürse bağlantıyı buraya devreder
function attach(ws, m) {
  let room;
  const code = String(m.room || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  if (m.create) { room = new WarRoom(makeCode(), false); rooms.set(room.code, room); }
  else if (code) {
    room = rooms.get(code);
    if (!room) { ws.send(JSON.stringify({ t: 'err', e: 'noroom' })); return null; }
    if (room.humans() >= MAX_PLAYERS) { ws.send(JSON.stringify({ t: 'err', e: 'full' })); return null; }
  } else room = findPublic();
  const me = newPlayer(m, ws, false);
  ws.send(JSON.stringify({ t: 'welcome', id: me.id, code: room.code, pub: room.isPublic, phase: room.phase, islands: room.islands }));
  room.addPlayer(me); room.balanceBots();
  return {
    onMessage(q) {
      if (q.t === 'in') { me.in.x = clamp(+q.x || 0, -1, 1); me.in.z = clamp(+q.z || 0, -1, 1); }
      else if (q.t === 'aim') { if (room.myTurn(me)) me.aim = { a: +q.a || 0, p: clamp(+q.p || 0, 0, 1) }; }
      else if (q.t === 'fire') room.fire(me, q.a, q.p, q.item);
      else if (q.t === 'build') room.build(me, q.item);
      else if (q.t === 'go') { if (me.id === room.host && room.phase === 'wait' && !room.go) { room.go = true; room.t = 0; } }
      else if (q.t === 'ping') ws.send(JSON.stringify({ t: 'pong', c: q.c }));
    },
    onClose() {
      room.removePlayer(me.id); room.balanceBots();
      if (room.humans() === 0) rooms.delete(room.code);
    },
  };
}
function stepAll() { for (const r of rooms.values()) r.step(TICK); }

module.exports = { attach, stepAll, TICK, _test: { WarRoom, newPlayer, rooms } };
