// Pati Savaşı — sıra tabanlı 2D topçu savaşı (sunucu tarafı, yetkili simülasyon)
// Takımlar sırayla oynar. Sıradaki hayvan yürür, zıplar, nişan alır ve ateş eder.
// Patlamalar araziyi oyar, hayvanları savurur. Suya düşen batar. Son ayakta kalan takım kazanır.
'use strict';
const Terrain = require('./public/terrain.js');
const { W, H } = Terrain;

const TICK = 1 / 30;
const TURN_TIME = +process.env.TURN_TIME || 30;
const RETREAT = 3;
const TEAM_SIZE = 3, MAX_TEAMS = 4, MIN_TEAMS = 3;
const SD_TIME = +process.env.SD_TIME || 300;     // 5 dk sonra su yükselmeye başlar
const BREAK_TIME = 10, INTRO = 3;
const G = 500, WALK = 58, HP_MAX = 100;
const SPECIES = ['tavsan', 'tilki', 'at', 'fil', 'boga', 'inek'];
// ana oyundaki karakterler: 'pof' seçilirse takım, oyuncunun dolaptaki görünüşüyle savaşır
const CHARS = ['pof', 'robo', 'dino', 'ghost', 'shroom'];
const HATS = ['none', 'cap', 'crown', 'propeller', 'flower', 'horns', 'mohawk', 'headphones', 'helmet', 'tophat', 'beanie', 'cat', 'bunny', 'bow', 'party', 'chef', 'cowboy', 'pirate', 'wizard', 'halo'];
const EYES = ['round', 'sleepy', 'angry', 'mad', 'cool', 'star', 'cheeky', 'heart', 'glasses', 'sparkle', 'dizzy'];
const SKINS = ['fur', 'slime', 'rock', 'gold', 'candy', 'chrome', 'neon', 'galaxy'];
const LOOK_COLS = ['#ff6b8b', '#ffb347', '#ffe066', '#7bdc8c', '#5ec8f2', '#8d7bff', '#ff8ad8', '#f4f1ea', '#2fd3c0', '#e8395a', '#b5835a', '#3a3a48'];
function cleanLook(o) {
  o = o && typeof o === 'object' ? o : {};
  return {
    ch: CHARS.includes(o.ch) ? o.ch : 'pof',
    col: /^#[0-9a-f]{6}$/i.test(o.col) ? o.col : '#ff6b8b',
    hat: HATS.includes(o.hat) ? o.hat : 'none',
    eyes: EYES.includes(o.eyes) ? o.eyes : 'round',
    skin: SKINS.includes(o.skin) ? o.skin : 'fur',
  };
}
function botLook() { return { ch: pick(CHARS), col: pick(LOOK_COLS), hat: pick(['none', 'none', 'cap', 'helmet', 'horns', 'headphones', 'tophat']), eyes: pick(['round', 'angry', 'mad', 'cool']), skin: 'fur' }; }
const TEAM_COLORS = ['#ff5d7a', '#3fb6ff', '#ffc531', '#7ad35a'];
const NAMES = ['Fıstık', 'Lokum', 'Pamuk', 'Boncuk', 'Mochi', 'Köpük', 'Zıpzıp', 'Tarçın', 'Leblebi', 'Bulut', 'Kurabiye', 'Misket', 'Pofuduk', 'Badem', 'Fındık', 'Şeker'];
const BOT_TEAMS = ['Çılgın Patiler', 'Minik Yumruk', 'Kocaman Kulak', 'Tüylü Fırtına', 'Hoplayanlar'];

// silahlar: hasar, patlama yarıçapı, itme, cephane (-1 sınırsız)
const WEAPONS = {
  roket:   { r: 46, dmg: 48, push: 540, ammo: -1, speed: 880, wind: 1 },
  bomba:   { r: 46, dmg: 46, push: 520, ammo: -1, speed: 600, bounce: 1, fuse: 1 },
  parcali: { r: 38, dmg: 30, push: 420, ammo: 3, speed: 600, bounce: 1, fuse: 1 },
  cift:    { r: 14, dmg: 22, push: 300, ammo: -1, shots: 2, range: 760 },
  sopa:    { r: 0, dmg: 24, push: 640, ammo: 2, melee: 36 },
  mayin:   { r: 44, dmg: 44, push: 500, ammo: 2 },
  hava:    { r: 32, dmg: 26, push: 380, ammo: 1, target: 1, wind: 1, delay: 2 },
  isinla:  { ammo: 2, target: 1 },
  kanca:   { ammo: 5, range: 340, free: 1 },
  jet:     { ammo: 2, free: 1, fuel: 4.5 },
  gudum:   { r: 42, dmg: 44, push: 500, ammo: 1, speed: 520, target: 1, delay: 1 },
};
const START_AMMO = () => Object.fromEntries(Object.entries(WEAPONS).map(([k, w]) => [k, w.ammo]));
// savaş çantası: roket ve bomba her zaman var, oyuncu 4 özel eşya seçer
const BASIC = ['roket', 'bomba'], SPECIAL = ['parcali', 'cift', 'sopa', 'mayin', 'hava', 'isinla', 'kanca', 'jet', 'gudum'], PICKS = 4;
function cleanLoadout(lo) {
  const out = [];
  if (Array.isArray(lo)) for (const k of lo) if (SPECIAL.includes(k) && !out.includes(k) && out.length < PICKS) out.push(k);
  while (out.length < PICKS) { const k = pick(SPECIAL.filter(q => !out.includes(q))); out.push(k); }
  return out;
}
function ammoFor(lo) {
  const a = START_AMMO();
  for (const k of SPECIAL) if (!lo.includes(k)) a[k] = 0;
  if (a.cift < 0 && lo.includes('cift')) a.cift = 3;
  return a;
}
// eğitim haritası: düz ve boşluksuz bir bölgesi olan çayır haritası
let TUT = null;
function tutorialMap() {
  if (TUT) return TUT;
  for (let seed = 4; seed < 4000; seed += 4) {
    const T = Terrain.generate(seed), m = T.mask;
    const surf = x => { for (let y = 120; y < Terrain.WATER - 60; y++) if (m[y * W + x]) return y; return -1; };
    for (let a = 300; a < W - 700; a += 40) {
      let ok = true, ys = [];
      for (let x = a; x <= a + 380; x += 4) { const y = surf(x); if (y < 0) { ok = false; break; } ys.push(y); }
      if (!ok) continue;
      if (Math.max(...ys) - Math.min(...ys) > 70) continue;
      TUT = { seed, ax: a + 40, bx: a + 360 };
      return TUT;
    }
  }
  return TUT = { seed: 4, ax: 700, bx: 1000 };
}

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = v => Math.round(v * 10) / 10;
let nextId = 1, uid = 1;
const rooms = new Map();
function makeCode() { const L = 'ABCDEFGHJKLMNPRSTUVYZ'; let c; do { c = 'W'; for (let i = 0; i < 3; i++) c += L[(Math.random() * L.length) | 0]; } while (rooms.has(c)); return c; }
function cleanName(n) { n = String(n || '').replace(/[<>&"'`]/g, '').trim().slice(0, 14); return n || 'Oyuncu'; }

class WarRoom {
  constructor(code, isPublic) {
    this.code = code; this.isPublic = isPublic;
    this.players = new Map();
    this.phase = 'wait'; this.t = 1; this.host = null; this.go = false;
    this.teams = []; this.worms = new Map(); this.reset();
  }
  reset() {
    this.proj = []; this.pend = []; this.mines = []; this.barrels = []; this.crates = [];
    this.craters = []; this.ev = []; this.tick = 0; this.elapsed = 0; this.wind = 0; this.water = Terrain.WATER;
    this.turn = null; this.teamIdx = -1; this.hook = null;
  }
  humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  broadcast(m) { const s = JSON.stringify(m); for (const p of this.players.values()) if (p.ws && p.ws.readyState === 1) p.ws.send(s); }
  sendRoster() { this.broadcast({ t: 'roster', host: this.host, list: [...this.players.values()].map(p => ({ id: p.id, name: p.name, sp: p.sp, lk: p.lk, bot: p.bot })) }); }
  addPlayer(p) {
    const used = new Set([...this.players.values()].map(q => q.sp));
    if (p.sp !== 'pof' && used.has(p.sp)) { const f = SPECIES.filter(s => !used.has(s)); if (f.length) p.sp = f[0]; }
    this.players.set(p.id, p);
    if (!this.isPublic && !p.bot && this.host == null) this.host = p.id;
    this.sendRoster();
    if (this.phase !== 'wait' && this.phase !== 'break' && p.ws) this.sendRound(p.ws);
  }
  removePlayer(id) {
    const p = this.players.get(id); if (!p) return;
    this.players.delete(id);
    if (this.host === id) { const h = [...this.players.values()].find(q => !q.bot); this.host = h ? h.id : null; }
    // oyundan çıkan oyuncunun takımını bot devralır, savaş yarım kalmaz
    const T = this.teams.find(t => t.pid === id);
    if (T) { T.bot = true; T.pid = null; }
    this.sendRoster();
  }
  balanceBots() {
    const humans = this.humans(), bots = [...this.players.values()].filter(p => p.bot);
    const want = humans === 0 || (!this.isPublic && !this.go) ? 0 : this.tut ? 1 : Math.max(0, MIN_TEAMS - humans);
    for (let i = bots.length; i < want; i++) {
      const used = new Set([...this.players.values()].map(p => p.sp)), usedN = new Set([...this.players.values()].map(p => p.name));
      const b = newPlayer(this.tut ? { name: 'Kukla', sp: 'at' } : { name: BOT_TEAMS.find(n => !usedN.has(n)) || 'Bot', sp: Math.random() < 0.6 ? 'pof' : pick(SPECIES.filter(s => !used.has(s))), lk: botLook() }, null, true);
      this.addPlayer(b);
    }
    for (let i = want; i < bots.length; i++) this.players.delete(bots[i].id);
    if (bots.length > want) this.sendRoster();
  }

  /* ---------- tur başlangıcı ---------- */
  startRound() {
    this.reset();
    this.seed = (Math.random() * 1e9) | 0;
    if (this.tut) { const M = tutorialMap(); this.seed = M.seed; this.tutA = M.ax; this.tutB = M.bx; }
    const T = Terrain.generate(this.seed); this.mask = T.mask; this.theme = T.theme;
    const list = [...this.players.values()].slice(0, MAX_TEAMS);
    this.worms = new Map(); this.teams = [];
    const spots = this.spawnSpots(list.length * TEAM_SIZE + 10);
    const names = NAMES.slice().sort(() => Math.random() - 0.5);
    list.forEach((p, i) => {
      const lo = p.bot ? cleanLoadout([]) : cleanLoadout(p.lo);
      const team = { idx: i, pid: p.id, bot: p.bot, name: p.name, sp: p.sp, lk: p.lk, color: TEAM_COLORS[i], worms: [], next: 0, ammo: ammoFor(lo), lo, dealt: 0, kills: 0, turns: 0, x2: false };
      const size = this.tut ? 1 : TEAM_SIZE;
      for (let k = 0; k < size; k++) {
        const s = this.tut ? { x: p.bot ? this.tutB : this.tutA, y: this.surfaceY(p.bot ? this.tutB : this.tutA) } : (spots.shift() || { x: rnd(300, W - 300), y: 100 });
        const w = { id: uid++, team: i, name: names[(i * TEAM_SIZE + k) % names.length], x: s.x, y: s.y, vx: 0, vy: 0, hp: HP_MAX, face: s.x < W / 2 ? 1 : -1, st: 'a', dead: false };
        this.worms.set(w.id, w); team.worms.push(w.id);
      }
      this.teams.push(team);
    });
    // tehlikeler: patlayıcı variller ve mayınlar
    if (!this.tut) for (let i = 0; i < 4; i++) { const s = spots.shift(); if (s) this.barrels.push({ id: uid++, x: s.x, y: s.y, hp: 1 }); }
    if (!this.tut) for (let i = 0; i < 4; i++) { const s = spots.shift(); if (s) this.mines.push({ id: uid++, x: s.x, y: s.y, arm: 0, trig: -1, owner: -1 }); }
    this.teamIdx = this.tut ? 1 : (Math.random() * this.teams.length) | 0;
    this.phase = 'intro'; this.t = INTRO;
    for (const p of this.players.values()) if (p.ws) this.sendRound(p.ws);
  }
  sendRound(ws) {
    if (ws.readyState !== 1) return;
    ws.send(JSON.stringify({ t: 'wr', seed: this.seed, cr: this.craters, water: this.water,
      teams: this.teams.map(T => ({ idx: T.idx, pid: T.pid, name: T.name, sp: T.sp, lk: T.lk, color: T.color, worms: T.worms.map(id => { const w = this.worms.get(id); return { id, name: w.name }; }) })) }));
  }
  spawnSpots(n) {
    const out = [];
    for (let tries = 0; tries < 4000 && out.length < n; tries++) {
      const x = rnd(170, W - 170) | 0;
      // yukarıdan aşağı ilk zemini bul (platformlar dahil); rastgele bir katmanı seç
      const surf = [];
      for (let y = 30; y < this.water - 40; y++) if (this.solid(x, y) && !this.solid(x, y - 1)) surf.push(y);
      if (!surf.length) continue;
      const y = pick(surf);
      if (this.solid(x, y - 26) || this.solid(x - 8, y - 14) || this.solid(x + 8, y - 14)) continue;
      if (out.some(o => Math.hypot(o.x - x, o.y - y) < 80)) continue;
      out.push({ x, y: y - 1 });
    }
    return out.sort(() => Math.random() - 0.5);
  }
  surfaceY(x) { for (let y = 60; y < this.water; y++) if (this.solid(x, y)) return y - 1; return 200; }
  solid(x, y) { x |= 0; y |= 0; if (x < 0 || x >= W || y < 0 || y >= H) return false; return this.mask[y * W + x] === 1; }
  carve(x, y, r) { Terrain.carve(this.mask, x, y, r); this.craters.push([r1(x), r1(y), r1(r)]); }

  /* ---------- sıra ---------- */
  aliveTeams() { return this.teams.filter(T => T.worms.some(id => !this.worms.get(id).dead)); }
  nextTurn() {
    const alive = this.aliveTeams();
    if (alive.length <= 1) return this.endRound();
    let idx = this.teamIdx;
    for (let k = 0; k < this.teams.length; k++) { idx = (idx + 1) % this.teams.length; if (alive.includes(this.teams[idx])) break; }
    // önceki sıranın özeti: aynı sırada 2+ rakip düştüyse anons
    if (this.turn && this.turn.kos >= 2) this.ev.push({ k: 'combo', team: this.turn.team, n: this.turn.kos });
    this.teamIdx = idx;
    const T = this.teams[idx]; T.turns++;
    let wid = null;
    for (let k = 0; k < T.worms.length; k++) { const id = T.worms[(T.next + k) % T.worms.length]; if (!this.worms.get(id).dead) { wid = id; T.next = (T.next + k + 1) % T.worms.length; break; } }
    this.wind = this.tut ? 0 : Math.random() < 0.15 ? 0 : r1(rnd(-1, 1));
    if (this.elapsed > SD_TIME && !this.tut) { this.water -= 22; this.ev.push({ k: 'sd', wl: this.water }); }
    this.turn = { team: idx, wid, t: this.tut ? 999 : TURN_TIME, sub: 'move', weapon: 'roket', aim: -0.7, shots: 0, resolveT: 0, bot: T.bot ? { think: rnd(1.4, 2.2) } : null, in: { l: 0, r: 0, u: 0 }, moved: false, kos: 0, x2: false };
    const w = this.worms.get(wid); this.turn.aim = w.face > 0 ? -0.6 : -Math.PI + 0.6;
    // ara sıra gökten paraşütlü kutu iner
    if (this.tut) { if (T.bot) { this.turn.sub = 'resolve'; this.turn.bot = null; } }
    else if (Math.random() < 0.4) this.dropCrate();
    this.ev.push({ k: 'turn', team: idx, wid, wind: this.wind });
  }
  dropCrate() {
    const kinds = ['hp', 'hp', 'w', 'w', 'w', 'x2'];
    this.crates.push({ id: uid++, x: rnd(200, W - 200), y: -20, kind: pick(kinds), land: false });
  }
  curWorm() { return this.turn ? this.worms.get(this.turn.wid) : null; }
  canAct(pid) { const T = this.turn && this.teams[this.turn.team]; return this.phase === 'play' && T && T.pid === pid && !T.bot; }

  fire(w, weapon, a, p, fuse, tx, ty) {
    const T = this.teams[w.team], W_ = WEAPONS[weapon];
    if (!W_ || !this.turn || this.turn.sub !== 'move' || w.dead) return;
    if (T.ammo[weapon] === 0) return;
    if (W_.delay && T.turns <= W_.delay && !this.tut) return;          // güçlü silahlar birkaç tur sonra açılır
    if (w.st !== 'g' && weapon !== 'kanca' && !w.jet) return;
    this.turn.moved = true;
    if (T.x2 && weapon !== 'jet' && weapon !== 'isinla' && weapon !== 'kanca') { T.x2 = false; this.turn.x2 = true; this.ev.push({ k: 'x2go', team: w.team }); }
    a = +a || 0; p = clamp(+p || 0, 0.05, 1); fuse = clamp((+fuse || 3) | 0, 1, 5);
    const cx = w.x, cy = w.y - 13, dx = Math.cos(a), dy = Math.sin(a);
    w.face = dx >= 0 ? 1 : -1;
    let ends = true;
    if (weapon === 'roket' || weapon === 'bomba' || weapon === 'parcali') {
      const sp = W_.speed * p;
      this.proj.push({ id: uid++, kind: weapon, x: cx + dx * 16, y: cy + dy * 16, vx: dx * sp, vy: dy * sp, fuse: W_.fuse ? fuse : 99, owner: w.team, t: 0 });
    } else if (weapon === 'cift') {
      this.hitscan(w, cx, cy, dx, dy);
      this.turn.shots++; ends = this.turn.shots >= W_.shots;
    } else if (weapon === 'sopa') {
      let hit = false;
      for (const o of this.worms.values()) {
        if (o === w || o.dead) continue;
        const ox = o.x - (cx + w.face * 18), oy = (o.y - 13) - cy;
        if (Math.hypot(ox, oy) < W_.melee) {
          const sp = W_.push; o.vx = dx * sp; o.vy = Math.min(dy, -0.35) * sp; o.st = 'a';
          this.hurt(o, W_.dmg, w.team); hit = true;
        }
      }
      this.ev.push({ k: 'bat', id: w.id, hit });
    } else if (weapon === 'mayin') {
      this.mines.push({ id: uid++, x: w.x + w.face * 14, y: w.y - 4, arm: 2.5, trig: -1, owner: w.team, vy: 0 });
    } else if (weapon === 'hava') {
      tx = clamp(+tx || 0, 0, W);
      const dir = tx > w.x ? 1 : -1;
      for (let i = 0; i < 5; i++) this.proj.push({ id: uid++, kind: 'fuze', x: tx - dir * 260 + (i - 2) * 34, y: -60 - i * 12, vx: dir * 210, vy: 120, fuse: 99, owner: w.team, t: 0 });
      this.ev.push({ k: 'air', x: tx });
    } else if (weapon === 'isinla') {
      tx = +tx; ty = +ty;
      if (!(tx > 10 && tx < W - 10 && ty > 20 && ty < this.water - 10) || this.solid(tx, ty) || this.solid(tx, ty - 22)) return;
      this.ev.push({ k: 'tp', id: w.id, x0: w.x, y0: w.y, x: tx, y: ty });
      w.x = tx; w.y = ty; w.vx = w.vy = 0; w.st = 'a';
    } else if (weapon === 'jet') {
      // jet çanta: birkaç saniye yakıt, yukarı ve yana uçar; sıra bitmez
      if (w.jet) return;
      w.jet = { fuel: W_.fuel, t: 0 }; w.st = 'a'; w.vy = Math.min(w.vy, -80);
      ends = false;
    } else if (weapon === 'gudum') {
      tx = clamp(+tx || 0, 0, W); ty = clamp(+ty || 0, 0, H);
      const sp = W_.speed * Math.max(0.5, p);
      this.proj.push({ id: uid++, kind: 'gudum', x: cx + dx * 16, y: cy + dy * 16, vx: dx * sp, vy: dy * sp, fuse: 99, owner: w.team, t: 0, tx, ty });
      this.ev.push({ k: 'lock', x: r1(tx), y: r1(ty) });
    } else if (weapon === 'kanca') {
      // halat/kanca: nişan yönünde ilk zemine takılır ve hayvanı oraya çeker
      let hx = null, hy = null;
      for (let d = 18; d < W_.range; d += 3) { const x = cx + dx * d, y = cy + dy * d; if (this.solid(x, y)) { hx = x; hy = y; break; } }
      if (hx == null) { this.ev.push({ k: 'hookmiss', id: w.id, x: cx + dx * W_.range, y: cy + dy * W_.range }); ends = false; if (T.ammo.kanca > 0) T.ammo.kanca--; return; }
      this.hook = { wid: w.id, x: hx, y: hy, t: 0 };
      w.st = 'a'; const d = Math.hypot(hx - cx, hy - cy), sp = 520;
      w.vx = (hx - cx) / d * sp; w.vy = (hy - cy) / d * sp - 60;
      this.ev.push({ k: 'hook', id: w.id, x: hx, y: hy });
      ends = false;
    }
    if (T.ammo[weapon] > 0) T.ammo[weapon]--;
    this.ev.push({ k: 'fire', id: w.id, w: weapon });
    if (ends && !WEAPONS[weapon].free) { this.turn.sub = 'retreat'; this.turn.t = RETREAT; }
  }
  hitscan(w, cx, cy, dx, dy) {
    const R = WEAPONS.cift;
    for (let d = 14; d < R.range; d += 3) {
      const x = cx + dx * d, y = cy + dy * d;
      for (const o of this.worms.values()) {
        if (o === w || o.dead) continue;
        if (Math.hypot(o.x - x, o.y - 13 - y) < 12) {
          this.ev.push({ k: 'shot', x0: cx, y0: cy, x, y });
          o.vx = dx * R.push; o.vy = Math.min(-0.3, dy) * R.push; o.st = 'a';
          this.hurt(o, R.dmg, w.team); this.explode(x, y, 8, 0, 0, w.team, true); return;
        }
      }
      for (const b of this.barrels) if (Math.hypot(b.x - x, b.y - 12 - y) < 12) { this.ev.push({ k: 'shot', x0: cx, y0: cy, x, y }); this.blowBarrel(b); return; }
      if (this.solid(x, y)) { this.ev.push({ k: 'shot', x0: cx, y0: cy, x, y }); this.explode(x, y, R.r, R.dmg, R.push, w.team); return; }
    }
    this.ev.push({ k: 'shot', x0: cx, y0: cy, x: cx + dx * R.range, y: cy + dy * R.range });
  }
  hurt(o, n, byTeam) {
    if (o.dead || n <= 0) return;
    if (this.turn && this.turn.x2 && byTeam === this.turn.team) n *= 2;
    n = Math.round(n); o.hp -= n;
    const T = this.teams[byTeam];
    if (T && byTeam !== o.team) T.dealt += n;
    this.ev.push({ k: 'dmg', id: o.id, n });
  }
  explode(x, y, r, dmg, push, owner, small) {
    if (r > 0) this.carve(x, y, r);
    if (!small) this.ev.push({ k: 'boom', x: r1(x), y: r1(y), r });
    else this.ev.push({ k: 'puff', x: r1(x), y: r1(y), r });
    if (dmg <= 0) return;
    const R = r * 1.35;
    for (const o of this.worms.values()) {
      if (o.dead) continue;
      const ox = o.x - x, oy = o.y - 12 - y, d = Math.hypot(ox, oy);
      if (d > R) continue;
      const f = 1 - d / R;
      this.hurt(o, dmg * (0.35 + 0.65 * f), owner);
      const nx = d > 0.1 ? ox / d : 0, ny = d > 0.1 ? oy / d : -1;
      const sp = push * (0.4 + 0.6 * f);
      o.vx += nx * sp; o.vy += Math.min(ny, 0) * sp - sp * 0.45; o.st = 'a';
    }
    for (const b of this.barrels.slice()) if (Math.hypot(b.x - x, b.y - 12 - y) < R) this.blowBarrel(b);
    for (const m of this.mines) if (m.trig < 0 && Math.hypot(m.x - x, m.y - y) < R) m.trig = 0.15;
    for (const c of this.crates.slice()) if (Math.hypot(c.x - x, c.y - 10 - y) < R) { this.crates.splice(this.crates.indexOf(c), 1); this.ev.push({ k: 'cratepop', x: c.x, y: c.y }); }
  }
  blowBarrel(b) {
    const i = this.barrels.indexOf(b); if (i < 0) return;
    this.barrels.splice(i, 1);
    this.pend.push({ t: 0.18, x: b.x, y: b.y - 12, r: 52, dmg: 42, push: 520, owner: -1 });
  }

  /* ---------- tek adım ---------- */
  step(dt) {
    this.tick++; // olaylar (ev) burada silinmez: oyuncu mesajlarından gelen zıplama/atış olayları da gönderilsin
    if (this.phase === 'wait') {
      this.t -= dt;
      if (this.t <= 0 && this.humans() > 0 && (this.isPublic || this.go)) { this.balanceBots(); this.startRound(); }
    } else if (this.phase === 'intro') {
      this.t -= dt; this.simulate(dt);
      if (this.t <= 0) { this.phase = 'play'; this.nextTurn(); }
    } else if (this.phase === 'break') {
      this.t -= dt;
      if (this.t <= 0) { if (this.humans() > 0) { this.balanceBots(); this.startRound(); } else this.phase = 'wait'; }
    } else if (this.phase === 'play') {
      this.elapsed += dt;
      this.playStep(dt);
    }
    if (this.phase !== 'wait' && this.phase !== 'break' && (this.phase === 'play' || this.tick % 2 === 0 || this.ev.length)) this.sendState();
    this.ev = [];
  }
  playStep(dt) {
    const U = this.turn; if (!U) return;
    const w = this.worms.get(U.wid);
    const T = this.teams[U.team];
    if (U.sub === 'move' || U.sub === 'retreat') {
      U.t -= dt;
      if (w && !w.dead) {
        if (T.bot && U.sub === 'move') botThink(this, w, U, dt);
        if (w.jet) this.jetStep(w, U, dt);
        else if (w.st === 'g') this.walk(w, (U.in.r ? 1 : 0) - (U.in.l ? 1 : 0), dt);
      }
      if (U.t <= 0 || !w || w.dead) {
        if (U.sub === 'move' && U.t <= 0) this.ev.push({ k: 'timeout', team: U.team });
        U.sub = 'resolve'; U.resolveT = 0; U.in.l = U.in.r = 0;
      }
    }
    this.simulate(dt);
    if (U.sub === 'retreat' && this.hookActive()) U.t = Math.max(U.t, 0.5);
    if (U.sub === 'resolve') {
      U.resolveT += dt;
      if (this.settled() || U.resolveT > 9) {
        // canı biten hayvanlar sıra sonunda "pof" diye patlar
        const dying = [...this.worms.values()].filter(o => !o.dead && o.hp <= 0);
        if (dying.length && U.resolveT < 14) {
          for (const o of dying) { o.dead = true; o.hp = 0; this.ev.push({ k: 'die', id: o.id }); this.pend.push({ t: 0.25, x: o.x, y: o.y - 8, r: 22, dmg: 12, push: 260, owner: -1 }); this.creditKill(o); }
          U.resolveT = Math.min(U.resolveT, 6);
          return;
        }
        this.nextTurn();
      }
    }
  }
  creditKill(o) {
    // son vuran takım değil; basitçe sıra kimdeyse o takıma yazılır (kendini vurmadıysa)
    const U = this.turn; if (!U) return;
    if (U.team !== o.team) { this.teams[U.team].kills++; U.kos++; }
  }
  jetStep(w, U, dt) {
    const J = w.jet; J.t += dt;
    const dir = (U.in.r ? 1 : 0) - (U.in.l ? 1 : 0), up = U.in.u || J.t < 0.45;
    if (dir) w.face = dir;
    if (up || dir) J.fuel -= dt;
    if (w.st === 'g' && up) { w.st = 'a'; w.vy = -90; }
    if (w.st === 'a') {
      if (up) w.vy -= 820 * dt;
      w.vx += dir * 420 * dt;
      w.vx *= 1 - Math.min(1, dt * 1.6); w.vy = Math.max(-260, w.vy);
      w.vx = clamp(w.vx, -190, 190);
    }
    if (J.fuel <= 0 || (w.st === 'g' && J.t > 1.6 && !up && !dir) || U.sub !== 'move') { w.jet = null; this.ev.push({ k: 'jetoff', id: w.id }); }
  }
  select(pid, id) {
    // sıranın başında, hiç hareket etmeden takımdaki başka bir karaktere geç
    const U = this.turn; if (!U || U.sub !== 'move' || U.moved || !this.canAct(pid)) return;
    const o = this.worms.get(+id); if (!o || o.dead || o.team !== U.team || o.id === U.wid) return;
    const prev = this.worms.get(U.wid); if (prev) prev.jet = null;
    U.wid = o.id; U.aim = o.face > 0 ? -0.6 : -Math.PI + 0.6;
    this.ev.push({ k: 'sel', team: U.team, wid: o.id });
  }
  hookActive() { return this.hook && this.hook.t < 1.2; }
  settled() {
    if (this.proj.length || this.pend.length) return false;
    for (const o of this.worms.values()) if (!o.dead && o.st !== 'g') return false;
    for (const m of this.mines) if (m.trig >= 0) return false;
    for (const c of this.crates) if (!c.land) return false;
    return true;
  }
  walk(w, dir, dt) {
    if (!dir) { w.walkAcc = 0; return; }
    if (this.turn) this.turn.moved = true;
    w.face = dir;
    w.walkAcc = (w.walkAcc || 0) + WALK * dt;
    while (w.walkAcc >= 1) {
      w.walkAcc -= 1;
      const nx = w.x + dir;
      if (nx < 2 || nx > W - 2) return;
      if (this.solid(nx, w.y - 20)) return;               // kafa çarpar
      if (this.solid(nx, w.y)) {                          // yokuş yukarı
        let up = 0; while (up <= 7 && this.solid(nx, w.y - up)) up++;
        if (up > 7 || this.solid(nx, w.y - up - 20)) return;
        w.x = nx; w.y -= up;
      } else {                                            // düz ya da yokuş aşağı
        let dn = 0; while (dn <= 7 && !this.solid(nx, w.y + dn + 1)) dn++;
        w.x = nx;
        if (dn > 7) { w.st = 'a'; w.vx = dir * WALK * 0.8; w.vy = 0; return; }
        w.y += dn;
      }
    }
  }
  jump(w, back) {
    if (w.st !== 'g') return;
    if (this.turn) this.turn.moved = true;
    w.st = 'a';
    if (back) { w.vx = -w.face * 70; w.vy = -390; } else { w.vx = w.face * 140; w.vy = -260; }
    this.ev.push({ k: 'jump', id: w.id, b: back ? 1 : 0 });
  }

  simulate(dt) {
    // hayvanlar
    for (const o of this.worms.values()) {
      if (o.dead) continue;
      if (o.st === 'g') {
        if (!this.solid(o.x, o.y + 1)) { let dn = 0; while (dn < 3 && !this.solid(o.x, o.y + dn + 1)) dn++; if (dn >= 3) { o.st = 'a'; o.vx = 0; o.vy = 0; } else o.y += dn; }
        while (this.solid(o.x, o.y) && o.y > 0) o.y--;
      } else this.airMove(o, dt);
      if (o.y > this.water) this.drown(o);
      else if (o.x < -40 || o.x > W + 40) this.drown(o);
      // kutu toplama
      for (const c of this.crates.slice()) if (c.land && Math.hypot(c.x - o.x, c.y - o.y) < 22) this.pickCrate(o, c);
    }
    if (this.hook) this.hook.t += dt;
    // mermiler
    for (const p of this.proj.slice()) this.projStep(p, dt);
    // gecikmeli patlamalar (varil, ölüm)
    for (const e of this.pend.slice()) { e.t -= dt; if (e.t <= 0) { this.pend.splice(this.pend.indexOf(e), 1); this.explode(e.x, e.y, e.r, e.dmg, e.push, e.owner); } }
    // mayınlar
    for (const m of this.mines.slice()) {
      if (!this.solid(m.x, m.y + 1)) { m.vy = (m.vy || 0) + G * dt; m.y += m.vy * dt; if (this.solid(m.x, m.y)) { while (this.solid(m.x, m.y) && m.y > 0) m.y--; m.vy = 0; } }
      if (m.y > this.water) { this.mines.splice(this.mines.indexOf(m), 1); continue; }
      if (m.arm > 0) { m.arm -= dt; continue; }
      if (m.trig < 0) { for (const o of this.worms.values()) if (!o.dead && Math.hypot(o.x - m.x, o.y - 6 - m.y) < 34) { m.trig = 1.2; this.ev.push({ k: 'beep', id: m.id }); break; } }
      else { m.trig -= dt; if (m.trig <= 0) { this.mines.splice(this.mines.indexOf(m), 1); this.explode(m.x, m.y, WEAPONS.mayin.r, WEAPONS.mayin.dmg, WEAPONS.mayin.push, m.owner); } }
    }
    // variller ve kutular düşer
    for (const b of this.barrels.slice()) { if (!this.solid(b.x, b.y + 1)) { b.y += 160 * dt; if (b.y > this.water) this.barrels.splice(this.barrels.indexOf(b), 1); } }
    for (const c of this.crates.slice()) {
      if (!this.solid(c.x, c.y + 1)) { c.land = false; c.y += (c.y < 0 ? 140 : 90) * dt; if (this.solid(c.x, c.y)) { while (this.solid(c.x, c.y)) c.y--; c.land = true; } if (c.y > this.water) this.crates.splice(this.crates.indexOf(c), 1); }
      else c.land = true;
    }
  }
  airMove(o, dt) {
    o.vy += G * dt;
    const steps = Math.ceil(Math.max(Math.abs(o.vx), Math.abs(o.vy)) * dt / 2) || 1;
    const sx = o.vx * dt / steps, sy = o.vy * dt / steps;
    for (let i = 0; i < steps; i++) {
      const nx = o.x + sx;
      if (this.solid(nx, o.y - 6) || this.solid(nx, o.y - 18)) { o.vx *= -0.25; }
      else o.x = nx;
      const ny = o.y + sy;
      if (sy > 0 && this.solid(o.x, ny)) {
        const impact = o.vy;
        o.y = Math.floor(ny); while (this.solid(o.x, o.y) && o.y > 0) o.y--;
        // sert yere iniş: biraz sekip durur, yüksekten düşmek can götürür
        if (Math.abs(o.vx) > 160 && impact > 200 && !o.jet) { o.vy = -impact * 0.25; o.vx *= 0.55; return; }
        o.st = 'g'; o.vx = 0; o.vy = 0;
        if (impact > 430 && !o.jet) { const n = Math.min(40, (impact - 430) / 7); this.hurt(o, n, -1); this.ev.push({ k: 'thud', id: o.id }); }
        if (this.hook && this.hook.wid === o.id) this.hook = null;
        return;
      }
      if (sy < 0 && this.solid(o.x, ny - 22)) { o.vy = 0; break; }
      o.y = ny;
    }
  }
  drown(o) {
    if (o.dead) return;
    o.dead = true; o.hp = 0; o.st = 'a'; o.jet = null;
    this.ev.push({ k: 'drown', id: o.id, x: r1(o.x) });
    this.creditKill(o);
  }
  pickCrate(o, c) {
    this.crates.splice(this.crates.indexOf(c), 1);
    if (c.kind === 'hp') { o.hp += 25; this.ev.push({ k: 'pick', id: o.id, what: 'hp', n: 25 }); }
    else if (c.kind === 'x2') { this.teams[o.team].x2 = true; this.ev.push({ k: 'pick', id: o.id, what: 'x2' }); }
    else {
      const T = this.teams[o.team];
      const what = pick(['parcali', 'mayin', 'hava', 'isinla', 'sopa', 'kanca', 'parcali', 'hava', 'jet', 'gudum']);
      if (T.ammo[what] >= 0) T.ammo[what] += what === 'kanca' ? 3 : 1;
      this.ev.push({ k: 'pick', id: o.id, what });
    }
  }
  projStep(p, dt) {
    const K = p.kind === 'bomblet' ? { r: 24, dmg: 18, push: 300 } : WEAPONS[p.kind === 'fuze' ? 'hava' : p.kind];
    p.t += dt; p.fuse -= dt;
    if (p.kind === 'gudum' && p.t > 0.45) {
      // güdümlü füze: hedefe doğru döner ve hızlanır
      const sp = Math.min(640, Math.hypot(p.vx, p.vy) + 380 * dt), cur = Math.atan2(p.vy, p.vx), want = Math.atan2(p.ty - p.y, p.tx - p.x);
      let d = want - cur; d = Math.atan2(Math.sin(d), Math.cos(d));
      const a = cur + clamp(d, -4.2 * dt, 4.2 * dt); p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
    } else {
      const wind = (p.kind === 'roket' || p.kind === 'fuze') ? this.wind * 190 : 0;
      p.vx += wind * dt; p.vy += G * dt;
    }
    const steps = Math.ceil(Math.max(Math.abs(p.vx), Math.abs(p.vy)) * dt / 2) || 1;
    const bounce = p.kind === 'bomba' || p.kind === 'parcali';
    for (let i = 0; i < steps; i++) {
      const px = p.x, py = p.y;
      p.x += p.vx * dt / steps; p.y += p.vy * dt / steps;
      // hayvana doğrudan isabet (bombalar sekiyor, roket patlar)
      let hitWorm = false;
      if (!bounce && p.t > 0.06) for (const o of this.worms.values()) if (!o.dead && Math.hypot(o.x - p.x, o.y - 12 - p.y) < 13) { hitWorm = true; break; }
      if (!bounce && p.t > 0.06) for (const b of this.barrels) if (Math.hypot(b.x - p.x, b.y - 12 - p.y) < 13) { hitWorm = true; break; }
      if (this.solid(p.x, p.y) || hitWorm) {
        if (bounce && !hitWorm) {
          // yüzey normalini kaba şekilde bul ve sek
          let nx = 0, ny = 0;
          for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, ax = Math.cos(a), ay = Math.sin(a); if (this.solid(p.x + ax * 6, p.y + ay * 6)) { nx -= ax; ny -= ay; } }
          const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
          const dot = p.vx * nx + p.vy * ny;
          p.vx = (p.vx - 2 * dot * nx) * 0.45; p.vy = (p.vy - 2 * dot * ny) * 0.45;
          p.x = px; p.y = py;
          if (Math.abs(dot) > 90) this.ev.push({ k: 'bounce', x: r1(p.x), y: r1(p.y) });
          if (Math.hypot(p.vx, p.vy) < 30) { p.vx = 0; p.vy = 0; }
          break;
        }
        this.proj.splice(this.proj.indexOf(p), 1);
        this.explode(p.x, p.y, K.r, K.dmg, K.push, p.owner);
        return;
      }
    }
    if (p.kind === 'parcali' && p.fuse <= 0) {
      this.proj.splice(this.proj.indexOf(p), 1);
      this.explode(p.x, p.y, K.r, K.dmg, K.push, p.owner);
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.42; this.proj.push({ id: uid++, kind: 'bomblet', x: p.x, y: p.y - 6, vx: Math.cos(a) * rnd(160, 260), vy: Math.sin(a) * rnd(200, 300), fuse: 99, owner: p.owner, t: 0.1 }); }
      return;
    }
    if (p.kind === 'bomba' && p.fuse <= 0) { this.proj.splice(this.proj.indexOf(p), 1); this.explode(p.x, p.y, K.r, K.dmg, K.push, p.owner); return; }
    if (p.kind === 'gudum' && p.t > 7) { this.proj.splice(this.proj.indexOf(p), 1); this.explode(p.x, p.y, K.r, K.dmg, K.push, p.owner); return; }
    if (p.y > this.water || p.x < -300 || p.x > W + 300 || p.t > 14) { this.proj.splice(this.proj.indexOf(p), 1); this.ev.push({ k: 'splash', x: r1(p.x), y: r1(Math.min(p.y, this.water)) }); }
  }

  endRound() {
    this.phase = 'break'; this.t = this.tut ? 1e9 : BREAK_TIME; this.turn = null;
    const alive = this.aliveTeams();
    const res = this.teams.map(T => {
      const left = T.worms.filter(id => !this.worms.get(id).dead).length;
      const win = alive.length === 1 && alive[0] === T;
      return { team: T.idx, pid: T.pid, name: T.name, sp: T.sp, color: T.color, win, left, kills: T.kills, dealt: T.dealt, score: T.dealt + T.kills * 50 + (win ? 250 : 0) + left * 40 };
    }).sort((a, b) => b.win - a.win || b.score - a.score);
    res.forEach((r, i) => { r.stars = r.win ? 5 : i === 1 ? 3 : 2; });
    this.broadcast({ t: 'end', res, next: BREAK_TIME });
  }
  sendState() {
    const U = this.turn;
    const msg = {
      t: 's', ph: this.phase, el: Math.round(this.elapsed), wind: this.wind, wl: r1(this.water),
      wo: [...this.worms.values()].map(o => [o.id, r1(o.x), r1(o.y), Math.max(0, o.hp | 0), o.face, o.dead ? 0 : o.st === 'g' ? 1 : 2, o.jet ? Math.max(0, Math.round(o.jet.fuel / WEAPONS.jet.fuel * 100)) : -1]),
      pr: this.proj.map(p => [p.id, p.kind, r1(p.x), r1(p.y)]),
      mi: this.mines.map(m => [m.id, r1(m.x), r1(m.y), m.arm > 0 ? 0 : m.trig >= 0 ? 2 : 1]),
      ba: this.barrels.map(b => [b.id, r1(b.x), r1(b.y)]),
      cr: this.crates.map(c => [c.id, r1(c.x), r1(c.y), c.kind, c.land ? 1 : 0]),
      hk: this.hook && this.hook.t < 1.2 ? [this.hook.wid, r1(this.hook.x), r1(this.hook.y)] : null,
    };
    if (U) {
      const T = this.teams[U.team];
      msg.tu = [U.team, U.wid, Math.max(0, Math.ceil(U.t)), U.sub === 'move' ? 0 : U.sub === 'retreat' ? 1 : 2, U.weapon, Math.round(U.aim * 100) / 100, U.charge || 0];
      msg.am = T.ammo; msg.tt = T.turns; msg.x2 = T.x2 || U.x2 ? 1 : 0; msg.mv = U.moved ? 1 : 0;
    }
    if (this.phase === 'intro') msg.it = Math.ceil(this.t);
    if (this.ev.length) msg.ev = this.ev;
    this.broadcast(msg);
  }
}

/* ---------------- botlar ---------------- */
// Atışı sunucunun fiziğiyle aynı şekilde deneyip en iyi açıyı/gücü bulur
function simShot(room, w, kind, a, p, fuse) {
  const K = WEAPONS[kind], sp = K.speed * p;
  let x = w.x + Math.cos(a) * 16, y = w.y - 13 + Math.sin(a) * 16, vx = Math.cos(a) * sp, vy = Math.sin(a) * sp, t = 0;
  const dt = 1 / 60, wind = kind === 'roket' ? room.wind * 190 : 0;
  while (t < 7) {
    t += dt; vx += wind * dt; vy += G * dt;
    const px = x, py = y; x += vx * dt; y += vy * dt;
    if (kind === 'roket') {
      for (const o of room.worms.values()) if (!o.dead && o !== w && Math.hypot(o.x - x, o.y - 12 - y) < 13) return { x, y };
      if (room.solid(x, y)) return { x, y };
    } else {
      if (room.solid(x, y)) {
        let nx = 0, ny = 0;
        for (let k = 0; k < 8; k++) { const q = k / 8 * Math.PI * 2; if (room.solid(x + Math.cos(q) * 6, y + Math.sin(q) * 6)) { nx -= Math.cos(q); ny -= Math.sin(q); } }
        const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const d = vx * nx + vy * ny;
        vx = (vx - 2 * d * nx) * 0.45; vy = (vy - 2 * d * ny) * 0.45; x = px; y = py;
      }
      if (t >= fuse) return { x, y };
    }
    if (y > room.water || x < -300 || x > W + 300) return { x, y: room.water + 50, water: true };
  }
  return { x, y };
}
function botPlan(room, w) {
  const T = room.teams[w.team];
  const enemies = [...room.worms.values()].filter(o => !o.dead && o.team !== w.team);
  const mates = [...room.worms.values()].filter(o => !o.dead && o.team === w.team && o !== w);
  if (!enemies.length) return null;
  let best = null;
  const evalHit = (hit, wpn) => {
    if (hit.water) return -1;
    let s = 0;
    for (const o of enemies) { const d = Math.hypot(o.x - hit.x, o.y - 12 - hit.y); if (d < 60) s += (60 - d) * (o.hp < 40 ? 1.6 : 1) * (o.y > room.water - 80 ? 1.3 : 1); }
    for (const o of [w, ...mates]) { const d = Math.hypot(o.x - hit.x, o.y - 12 - hit.y); if (d < 70) s -= (70 - d) * 2.2; }
    return s;
  };
  // sopa: dibindeki rakibi uçur
  for (const o of enemies) if (T.ammo.sopa !== 0 && Math.hypot(o.x - w.x, o.y - w.y) < 30) return { w: 'sopa', a: o.x > w.x ? -0.5 : -Math.PI + 0.5, p: 1 };
  for (let ai = 0; ai < 36; ai++) {
    const a = -Math.PI + (ai + 0.5) * (Math.PI / 36) * 1.0 - 0.0;   // yukarı yarım daire
    const aa = a + (ai % 2 ? 0 : 0);
    for (let pi = 2; pi <= 10; pi++) {
      const p = pi / 10;
      const h1 = simShot(room, w, 'roket', aa, p), s1 = evalHit(h1);
      if (!best || s1 > best.s) best = { s: s1, w: 'roket', a: aa, p };
      if (pi % 2 === 0) { const h2 = simShot(room, w, 'bomba', aa, p, 3), s2 = evalHit(h2) * 0.95; if (s2 > best.s) best = { s: s2, w: 'bomba', a: aa, p, f: 3 }; }
    }
  }
  // doğrudan görüş varsa çift atış
  for (const o of enemies) {
    const dx = o.x - w.x, dy = (o.y - 12) - (w.y - 13), d = Math.hypot(dx, dy);
    if (d > 600) continue;
    let clear = true; for (let s = 16; s < d - 10; s += 4) if (room.solid(w.x + dx / d * s, w.y - 13 + dy / d * s)) { clear = false; break; }
    if (clear && (!best || best.s < 40)) return { w: 'cift', a: Math.atan2(dy, dx), p: 1 };
  }
  // güdümlü füze varsa ve atış zayıfsa: en zayıf rakibe kilitlen
  if ((!best || best.s < 25) && T.ammo.gudum > 0 && T.turns > WEAPONS.gudum.delay) { const o = enemies.slice().sort((a, b) => a.hp - b.hp)[0]; return { w: 'gudum', a: -Math.PI / 2 + (o.x > w.x ? 0.5 : -0.5), p: 1, tx: o.x, ty: o.y - 10 }; }
  // hiçbir şey iyi değilse hava saldırısı
  if ((!best || best.s < 15) && T.ammo.hava !== 0 && T.turns > WEAPONS.hava.delay) { const o = pick(enemies); return { w: 'hava', a: -1.2, p: 1, tx: o.x }; }
  if (best && T.ammo.parcali > 0 && best.w === 'bomba' && Math.random() < 0.3) best.w = 'parcali';
  return best;
}
function botThink(room, w, U, dt) {
  const B = U.bot; if (!B) return;
  if (!B.plan && w.st === 'g') {
    B.plan = botPlan(room, w) || { w: 'roket', a: -1.2, p: 0.6 };
    // insan gibi biraz hata payı (bot seviyesi)
    if (B.plan.w === 'roket' || B.plan.w === 'bomba' || B.plan.w === 'parcali') { B.plan.a += (Math.random() - 0.5) * 0.11; B.plan.p = clamp(B.plan.p + (Math.random() - 0.5) * 0.09, 0.1, 1); }
    U.weapon = B.plan.w;
  }
  if (!B.plan) return;
  B.think -= dt;
  // nişanı yavaşça hedefe çevir (izleyenler görsün)
  let d = B.plan.a - U.aim; d = Math.atan2(Math.sin(d), Math.cos(d)); U.aim += d * Math.min(1, dt * 4);
  if (B.think < 0.6) U.charge = clamp(1 - B.think / 0.6, 0, 1) * B.plan.p;
  if (B.think <= 0) {
    const P = B.plan; U.bot = null; U.charge = 0;
    room.fire(w, P.w, P.a, P.p, P.f || 3, P.tx, P.ty);
    if (P.w === 'cift' && room.turn && room.turn.sub === 'move') { U.bot = { think: 0.9, plan: P }; }
  }
}

/* ---------------- bağlantı ---------------- */
function newPlayer(o, ws, bot) {
  return { id: nextId++, ws, bot: !!bot, name: cleanName(o.name), sp: o.sp === 'pof' || SPECIES.includes(o.sp) ? o.sp : pick(SPECIES), lk: cleanLook(o.lk), lo: cleanLoadout(o.lo) };
}
function findPublic() {
  for (const r of rooms.values()) if (r.isPublic && r.humans() < MAX_TEAMS && (r.phase === 'wait' || r.phase === 'break' || r.phase === 'intro' || r.humans() < 2)) return r;
  const r = new WarRoom(makeCode(), true); rooms.set(r.code, r); return r;
}
function attach(ws, m) {
  let room;
  const code = String(m.room || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  if (m.tut) { room = new WarRoom(makeCode(), false); room.tut = true; room.go = true; rooms.set(room.code, room); }
  else if (m.create) { room = new WarRoom(makeCode(), false); rooms.set(room.code, room); }
  else if (code) {
    room = rooms.get(code);
    if (!room) { ws.send(JSON.stringify({ t: 'err', e: 'noroom' })); return null; }
    if (room.humans() >= MAX_TEAMS) { ws.send(JSON.stringify({ t: 'err', e: 'full' })); return null; }
  } else room = findPublic();
  const me = newPlayer(m, ws, false);
  // bağlantısı kopan oyuncu aynı odaya dönerse kendi takımını geri alır
  if (code && room.phase === 'play') {
    const T = room.teams.find(t => t.bot && t.pid == null && t.name === me.name);
    if (T) { T.pid = me.id; T.bot = false; me.sp = T.sp; me.lk = T.lk; }
  }
  ws.send(JSON.stringify({ t: 'welcome', id: me.id, code: room.code, pub: room.isPublic, phase: room.phase }));
  // açık odada oyun sürüyorsa bir bot takımını devralabilir
  if (room.isPublic && room.phase === 'play') {
    const T = room.teams.find(t => t.bot && room.players.get(t.pid)?.bot);
    if (T) { room.players.delete(T.pid); T.pid = me.id; T.bot = false; me.sp = T.sp; me.lk = T.lk; T.name = me.name; }
  }
  room.addPlayer(me); room.balanceBots();
  if (room.isPublic && room.phase === 'wait') room.t = Math.min(room.t, 1);
  const mine = () => { const U = room.turn; if (!U || !room.canAct(me.id)) return null; return room.worms.get(U.wid); };
  return {
    onMessage(q) {
      const U = room.turn;
      if (q.t === 'in') { const w = mine(); if (w && U && U.sub !== 'resolve') { U.in.l = q.l ? 1 : 0; U.in.r = q.r ? 1 : 0; U.in.u = q.u ? 1 : 0; } }
      else if (q.t === 'sel') room.select(me.id, q.id);
      else if (q.t === 'jump') { const w = mine(); if (w && U.sub !== 'resolve') room.jump(w, !!q.b); }
      else if (q.t === 'aim') { if (mine()) { U.aim = +q.a || 0; if (WEAPONS[q.w]) U.weapon = q.w; U.charge = clamp(+q.c || 0, 0, 1); } }
      else if (q.t === 'fire') { const w = mine(); if (w) { U.charge = 0; room.fire(w, q.w, q.a, q.p, q.f, q.tx, q.ty); } }
      else if (q.t === 'skip') { if (mine() && U.sub === 'move') { U.sub = 'resolve'; U.resolveT = 0; } }
      else if (q.t === 'go') { if (me.id === room.host && room.phase === 'wait' && !room.go) { room.go = true; room.t = 0; } }
      else if (q.t === 'ping') ws.send(JSON.stringify({ t: 'pong', c: q.c }));
    },
    onClose() {
      room.removePlayer(me.id);
      if (room.humans() === 0) rooms.delete(room.code);
    },
  };
}
function stepAll() { for (const r of rooms.values()) r.step(TICK); }

function humanCount() { let n = 0; for (const r of rooms.values()) n += r.humans(); return n; }
function createPrivate() { const r = new WarRoom(makeCode(), false); rooms.set(r.code, r); r.made = Date.now(); return r.code; }
module.exports = { createPrivate, attach, stepAll, TICK, humanCount, _test: { WarRoom, newPlayer, rooms, botPlan, simShot } };
