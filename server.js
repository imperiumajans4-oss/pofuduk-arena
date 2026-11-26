// Pofuduk Arena — oyun sunucusu
// Ne yapar: oyuncuları odalara toplar, tüm fiziği (itme, düşme, balon yeme, Pof!) burada hesaplar
// ve saniyede 20 kez herkese "şu an dünya böyle" mesajı gönderir. Hile yapılamasın diye
// karar her zaman sunucuda verilir; telefon sadece "şu yöne gitmek istiyorum" der.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;
const PUBLIC = path.join(__dirname, 'public');
const VENDOR = path.join(__dirname, 'node_modules', 'three');

/* ------------------------------------------------------------------ */
/* Ayarlar: oyunun "hissini" değiştiren sayılar                        */
/* ------------------------------------------------------------------ */
const TICK = 1 / 30;            // fizik adımı (saniye)
const SEND_EVERY = 2;           // her 2 adımda bir gönder => 15 mesaj/sn
const ROUND_TIME = +process.env.ROUND_TIME || 90; // tur süresi
const BREAK_TIME = 7;           // turlar arası sonuç ekranı
const R_START = 15, R_END = 6;  // platform yarıçapı (başta / sonda)
const SHRINK_FROM = Math.min(20, ROUND_TIME * .2);         // platform kaçıncı saniyeden itibaren küçülsün
const MAX_PLAYERS = 10;         // oda başına oyuncu
const MIN_FILL = 4;             // odada en az bu kadar oyuncu olsun (eksikse bot)
const BUBBLES = 22;
const M_START = 1, M_MAX = 5, M_BUBBLE = 0.12;
// Evrim aşamaları: kütle bu sınırları geçince Pof'un görünüşü değişir (1 yavru, 2 parlak, 3 dikenli, 4 dev)
const STAGES = [1, 1.6, 2.6, 3.8];
const stageOf = m => m >= STAGES[3] ? 4 : m >= STAGES[2] ? 3 : m >= STAGES[1] ? 2 : 1;
const POF_MIN = STAGES[1];      // Pof! için en az 2. aşama gerekir
const FINAL_TIME = 20;          // son 20 saniye: puanlar 2 kat
const PTS = { bubble: 1, big: 5, ko: 100, crownKo: 300 };
const POF_COOLDOWN = 1.2;
const RESPAWN = 3;
const radiusOf = m => 0.55 * Math.sqrt(m) + 0.15;

const BOT_NAMES = ['Lokum', 'Fıstık', 'Pamuk', 'Boncuk', 'Mochi', 'Bubbles', 'Zıpzıp', 'Puffy', 'Köpük', 'Jelly'];
const COLORS = ['#ff6b8b', '#ffb347', '#ffe066', '#7bdc8c', '#5ec8f2', '#8d7bff', '#ff8ad8', '#f4f1ea'];
const HATS = ['none', 'cap', 'crown', 'propeller', 'flower', 'horns'];
const EYES = ['round', 'sleepy', 'angry'];

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;

/* ------------------------------------------------------------------ */
/* Oda                                                                  */
/* ------------------------------------------------------------------ */
const rooms = new Map();
let nextId = 1;

function makeCode() {
  const A = 'ABCDEFGHJKLMNPRSTUVYZ';
  let c;
  do { c = Array.from({ length: 4 }, () => pick(A)).join(''); } while (rooms.has(c));
  return c;
}

class Room {
  constructor(code, isPublic) {
    this.code = code; this.isPublic = isPublic;
    this.players = new Map();
    this.bubbles = []; this.bubbleId = 1;
    this.tick = 0;
    this.startRound();
  }
  humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }

  startRound() {
    this.phase = 'play'; this.t = ROUND_TIME; this.R = R_START;
    this.bubbles = [];
    for (let i = 0; i < BUBBLES; i++) this.spawnBubble();
    for (const p of this.players.values()) { p.ko = 0; p.falls = 0; p.score = 0; this.respawn(p); }
    this.crown = null;
    this.broadcast({ t: 'round', time: ROUND_TIME });
  }
  spawnBubble() {
    const a = rnd(0, Math.PI * 2), d = Math.sqrt(Math.random()) * (this.R - 1.2);
    this.bubbles.push({ id: this.bubbleId++, x: Math.cos(a) * d, z: Math.sin(a) * d, big: Math.random() < 0.12 });
  }
  award(p, n) {
    if (this.phase !== 'play') return 0;
    if (this.t <= FINAL_TIME) n *= 2;
    p.score += n; return n;
  }
  respawn(p) {
    // boş bir yer bul
    let best = null, bestD = -1;
    for (let k = 0; k < 12; k++) {
      const a = rnd(0, Math.PI * 2), d = Math.sqrt(Math.random()) * (this.R * 0.7);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      let near = 99;
      for (const o of this.players.values()) if (o !== p && o.alive) near = Math.min(near, Math.hypot(o.x - x, o.z - z));
      if (near > bestD) { bestD = near; best = { x, z }; }
    }
    Object.assign(p, { x: best.x, z: best.z, vx: 0, vz: 0, m: M_START, alive: true, y: 0, fallT: 0, lastHit: null, lastHitT: 0, cd: 0, spawnT: 1.2 });
  }
  addPlayer(p) { this.players.set(p.id, p); this.respawn(p); this.sendRoster(); }
  removePlayer(id) { this.players.delete(id); this.sendRoster(); }

  balanceBots() {
    const humans = this.humans();
    const bots = [...this.players.values()].filter(p => p.bot);
    const want = humans === 0 ? 0 : Math.max(0, MIN_FILL - humans);
    if (bots.length < want) {
      for (let i = bots.length; i < want; i++) {
        const used = new Set([...this.players.values()].map(p => p.name));
        const name = BOT_NAMES.find(n => !used.has(n)) || 'Pof';
        this.addPlayer(newPlayer({ name, color: pick(COLORS), hat: pick(HATS), eyes: pick(EYES) }, null, true));
      }
    } else if (bots.length > want) {
      bots.slice(want).forEach(b => this.removePlayer(b.id));
    }
  }

  sendRoster() {
    const list = [...this.players.values()].map(p => ({ id: p.id, name: p.name, color: p.color, hat: p.hat, eyes: p.eyes, bot: p.bot }));
    this.broadcast({ t: 'roster', list });
  }
  broadcast(msg) {
    const s = JSON.stringify(msg);
    for (const p of this.players.values()) if (p.ws && p.ws.readyState === 1) p.ws.send(s);
  }

  /* ---------------- tek fizik adımı ---------------- */
  step(dt) {
    this.tick++;
    const events = [];
    if (this.phase === 'play') {
      this.t -= dt;
      const el = ROUND_TIME - this.t;
      const k = clamp((el - SHRINK_FROM) / (ROUND_TIME - SHRINK_FROM - 8), 0, 1);
      this.R = R_START + (R_END - R_START) * (k * k * (3 - 2 * k));
      if (this.t <= 0) { this.endRound(); return; }
    } else {
      this.t -= dt;
      if (this.t <= 0) this.startRound();
      // sonuç ekranında da karakterler hafifçe yüzsün diye fizik devam eder
    }
    const list = [...this.players.values()];
    for (const p of list) if (p.bot) botThink(this, p, dt);

    // hareket
    for (const p of list) {
      if (!p.alive) {
        p.fallT += dt; p.vy -= 22 * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.z += p.vz * dt;
        if (p.fallT >= RESPAWN) this.respawn(p);
        continue;
      }
      p.cd = Math.max(0, p.cd - dt); p.spawnT = Math.max(0, p.spawnT - dt);
      let ix = p.in.x, iz = p.in.z; const il = Math.hypot(ix, iz);
      if (il > 1) { ix /= il; iz /= il; }
      const acc = 26 / Math.pow(p.m, 0.35);
      p.vx += ix * acc * dt; p.vz += iz * acc * dt;
      const drag = Math.exp(-3.2 * dt);
      p.vx *= drag; p.vz *= drag;
      const sp = Math.hypot(p.vx, p.vz), maxSp = 8.5 / Math.pow(p.m, 0.18);
      if (sp > maxSp * 2.6) { p.vx *= maxSp * 2.6 / sp; p.vz *= maxSp * 2.6 / sp; }
      p.x += p.vx * dt; p.z += p.vz * dt;

      // Pof!
      if (p.in.pof && p.cd <= 0 && p.m >= POF_MIN && this.phase === 'play') {
        p.in.pof = false; p.cd = POF_COOLDOWN;
        const power = p.m;
        const reach = radiusOf(p.m) + 2.2 + p.m * 0.5;
        for (const o of list) {
          if (o === p || !o.alive || o.spawnT > 0) continue;
          const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 0.01;
          if (d > reach + radiusOf(o.m)) continue;
          const f = (1 - d / (reach + radiusOf(o.m))) * 0.6 + 0.4;
          const imp = 13 * f * Math.sqrt(power) / Math.sqrt(o.m);
          o.vx += dx / d * imp; o.vz += dz / d * imp;
          o.lastHit = p.id; o.lastHitT = 3;
        }
        p.m = Math.max(M_START, STAGES[stageOf(p.m) - 2] + 0.05);   // bir önceki aşamaya geri döner
        events.push({ k: 'pof', id: p.id, reach: r2(reach) });
      }
      p.in.pof = false;
      if (p.lastHitT > 0) { p.lastHitT -= dt; if (p.lastHitT <= 0) p.lastHit = null; }
    }

    // çarpışma (iki Pof birbirine değince seker)
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (!a.alive || !b.alive) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.001;
      const rr = radiusOf(a.m) + radiusOf(b.m);
      if (d >= rr) continue;
      const nx = dx / d, nz = dz / d, over = rr - d, tot = a.m + b.m;
      a.x -= nx * over * (b.m / tot); a.z -= nz * over * (b.m / tot);
      b.x += nx * over * (a.m / tot); b.z += nz * over * (a.m / tot);
      const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      if (rv < 0) {
        const e = 1.55; // 1'den büyük: daha zıplak, daha eğlenceli
        const jimp = -(1 + e) * rv / (1 / a.m + 1 / b.m);
        // dikenli (3+) Pof'lar çarptıklarını daha uzağa savurur
        const spikeA = 1 + Math.max(0, stageOf(a.m) - 2) * 0.3, spikeB = 1 + Math.max(0, stageOf(b.m) - 2) * 0.3;
        a.vx -= jimp * nx / a.m * spikeB; a.vz -= jimp * nz / a.m * spikeB;
        b.vx += jimp * nx / b.m * spikeA; b.vz += jimp * nz / b.m * spikeA;
        if (a.spawnT <= 0) { b.lastHit = a.id; b.lastHitT = 3; }
        if (b.spawnT <= 0) { a.lastHit = b.id; a.lastHitT = 3; }
        if (-rv > 4) events.push({ k: 'bump', x: r2((a.x + b.x) / 2), z: r2((a.z + b.z) / 2), s: r2(Math.min(1, -rv / 14)) });
      }
    }

    // balon yeme ve platformdan düşme
    for (const p of list) {
      if (!p.alive) continue;
      const pr = radiusOf(p.m);
      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        if (Math.hypot(b.x - p.x, b.z - p.z) < pr + 0.35) {
          const st0 = stageOf(p.m);
          p.m = Math.min(M_MAX, p.m + (b.big ? M_BUBBLE * 4 : M_BUBBLE));
          this.bubbles.splice(i, 1);
          const n = this.award(p, b.big ? PTS.big : PTS.bubble);
          events.push({ k: 'eat', id: p.id, big: b.big, n });
          if (stageOf(p.m) > st0) events.push({ k: 'stage', id: p.id, s: stageOf(p.m) });
        }
      }
      if (Math.hypot(p.x, p.z) > this.R + pr * 0.15) {
        p.alive = false; p.fallT = 0; p.vy = 1.5; p.falls++;
        const killer = p.lastHit != null ? this.players.get(p.lastHit) : null;
        let n = 0; const wasKing = this.crown === p.id;
        if (killer && killer !== p && this.phase === 'play') { killer.ko++; n = this.award(killer, wasKing ? PTS.crownKo : PTS.ko); }
        events.push({ k: 'ko', who: p.id, by: killer ? killer.id : null, n, king: wasKing });
      }
    }
    // platform küçüldükçe dışarıda kalan balonlar söner, yenileri gelir
    this.bubbles = this.bubbles.filter(b => Math.hypot(b.x, b.z) < this.R - 0.6);
    while (this.bubbles.length < BUBBLES) this.spawnBubble();

    // taç: o an en çok puanı olan Pof'ta
    let best = null;
    for (const p of list) if (p.score > 0 && (!best || p.score > best.score)) best = p;
    if (best && (this.crown == null || !this.players.has(this.crown) || best.score > this.players.get(this.crown).score)) {
      if (this.crown !== best.id) events.push({ k: 'crown', id: best.id });
      this.crown = best.id;
    }
    if (this.tick % SEND_EVERY === 0 || events.length) this.sendState(events);
  }

  sendState(events) {
    const p = [];
    for (const q of this.players.values()) p.push([q.id, r2(q.x), r2(q.z), r2(q.alive ? 0 : q.y), r2(q.m), r2(q.vx), r2(q.vz), q.ko, q.alive ? (q.spawnT > 0 ? 2 : 1) : 0, r2(q.cd), q.score]);
    const b = this.bubbles.map(x => [x.id, r2(x.x), r2(x.z), x.big ? 1 : 0]);
    this.broadcast({ t: 's', ph: this.phase, tm: r2(this.t), R: r2(this.R), cr: this.crown, p, b, ev: events.length ? events : undefined });
  }

  endRound() {
    this.phase = 'break'; this.t = BREAK_TIME;
    const res = [...this.players.values()]
      .sort((a, b) => b.score - a.score || b.ko - a.ko || a.falls - b.falls)
      .map((p, i) => ({ id: p.id, name: p.name, ko: p.ko, falls: p.falls, score: p.score, stars: [5, 3, 2][i] || 1 }));
    this.broadcast({ t: 'end', res, next: BREAK_TIME });
  }
}

/* ------------------------------------------------------------------ */
/* Botlar: oda boş kalmasın diye basit yapay oyuncular                  */
/* ------------------------------------------------------------------ */
function botThink(room, p, dt) {
  if (!p.alive) return;
  p.think = (p.think || 0) - dt;
  if (p.think > 0) return;
  p.think = rnd(0.15, 0.35);
  const d0 = Math.hypot(p.x, p.z);
  let tx = 0, tz = 0;
  // 1) kenara çok yakınsa merkeze dön
  if (d0 > room.R - 2.2) { tx = -p.x; tz = -p.z; }
  else {
    // 2) kendinden küçük ve kenara yakın birini it, yoksa en yakın balona git
    let target = null, best = 1e9;
    for (const o of room.players.values()) {
      if (o === p || !o.alive || o.spawnT > 0) continue;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      const edge = room.R - Math.hypot(o.x, o.z);
      const score = d + edge * 1.5 - (p.m - o.m) * 2 - (o.id === room.crown ? 4 : 0);
      if (p.m > o.m * 0.9 && d < 7 && score < best) { best = score; target = o; }
    }
    if (target && Math.random() < 0.75) {
      // rakibin arkasına değil, rakibi dışarı doğru itecek açıdan yaklaş
      const ox = target.x / (Math.hypot(target.x, target.z) || 1), oz = target.z / (Math.hypot(target.x, target.z) || 1);
      tx = target.x - ox * 0.6 - p.x; tz = target.z - oz * 0.6 - p.z;
      const d = Math.hypot(target.x - p.x, target.z - p.z);
      if (p.m >= POF_MIN + 0.4 && d < radiusOf(p.m) + 2.5 && Math.random() < 0.35) p.in.pof = true;
    } else {
      let bb = null, bd = 1e9;
      for (const b of room.bubbles) { const d = Math.hypot(b.x - p.x, b.z - p.z) - (b.big ? 3 : 0); if (d < bd) { bd = d; bb = b; } }
      if (bb) { tx = bb.x - p.x; tz = bb.z - p.z; }
    }
  }
  const l = Math.hypot(tx, tz) || 1;
  const wob = rnd(-0.35, 0.35);
  p.in.x = tx / l + wob; p.in.z = tz / l - wob;
}

/* ------------------------------------------------------------------ */
/* Oyuncu ve bağlantı                                                   */
/* ------------------------------------------------------------------ */
function cleanName(s) {
  s = String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14);
  return s || 'Pof';
}
function newPlayer(o, ws, bot = false) {
  return {
    id: nextId++, ws, bot,
    name: cleanName(o.name),
    color: COLORS.includes(o.color) ? o.color : pick(COLORS),
    hat: HATS.includes(o.hat) ? o.hat : 'none',
    eyes: EYES.includes(o.eyes) ? o.eyes : 'round',
    in: { x: 0, z: 0, pof: false }, ko: 0, falls: 0, score: 0,
  };
}
function findPublicRoom() {
  for (const r of rooms.values()) if (r.isPublic && r.humans() < MAX_PLAYERS - 2) return r;
  const r = new Room(makeCode(), true); rooms.set(r.code, r); return r;
}

/* ------------------------------------------------------------------ */
/* Web sunucusu: oyunun dosyalarını telefona gönderir                   */
/* ------------------------------------------------------------------ */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
function serveFile(res, file) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(file);
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600' });
    fs.createReadStream(file).pipe(res);
  });
}
const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/health') { res.writeHead(200); return res.end('ok'); }
  if (url.startsWith('/vendor/three/')) {
    const f = path.normalize(path.join(VENDOR, url.slice('/vendor/three/'.length)));
    if (!f.startsWith(VENDOR)) { res.writeHead(403); return res.end(); }
    return serveFile(res, f);
  }
  const f = path.normalize(path.join(PUBLIC, url === '/' ? 'index.html' : url));
  if (!f.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  serveFile(res, f);
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });
wss.on('connection', ws => {
  let me = null, room = null, msgs = 0;
  const rate = setInterval(() => { msgs = 0; }, 1000);
  ws.on('message', raw => {
    if (++msgs > 80) return; // saniyede 80'den fazla mesajı yok say
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'join' && !me) {
      let code = String(m.room || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
      if (m.create) { room = new Room(makeCode(), false); rooms.set(room.code, room); }
      else if (code) {
        room = rooms.get(code);
        if (!room) { ws.send(JSON.stringify({ t: 'err', e: 'noroom' })); return; }
        if (room.humans() >= MAX_PLAYERS) { ws.send(JSON.stringify({ t: 'err', e: 'full' })); return; }
      } else room = findPublicRoom();
      me = newPlayer(m, ws);
      ws.send(JSON.stringify({ t: 'welcome', id: me.id, code: room.code, pub: room.isPublic, phase: room.phase, time: room.t }));
      room.addPlayer(me); room.balanceBots();
    } else if (m.t === 'in' && me) {
      me.in.x = clamp(+m.x || 0, -1, 1); me.in.z = clamp(+m.z || 0, -1, 1);
      if (m.p) me.in.pof = true;
    } else if (m.t === 'ping') ws.send(JSON.stringify({ t: 'pong', c: m.c }));
  });
  ws.on('close', () => {
    clearInterval(rate);
    if (me && room) {
      room.removePlayer(me.id); room.balanceBots();
      if (room.humans() === 0) rooms.delete(room.code);
    }
  });
});

// oyun döngüsü
let last = Date.now(), acc = 0;
setInterval(() => {
  const now = Date.now(); acc += (now - last) / 1000; last = now;
  if (acc > 0.25) acc = 0.25;
  while (acc >= TICK) { for (const r of rooms.values()) r.step(TICK); acc -= TICK; }
}, 1000 * TICK / 2);

server.listen(PORT, () => console.log('Pofuduk Arena çalışıyor: http://localhost:' + PORT));
