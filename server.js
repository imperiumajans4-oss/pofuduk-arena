// Pofuduk Arena — oyun sunucusu
// Ne yapar: oyuncuları odalara toplar, tüm fiziği (itme, düşme, balon yeme, Pof!) burada hesaplar
// ve saniyede 20 kez herkese "şu an dünya böyle" mesajı gönderir. Hile yapılamasın diye
// karar her zaman sunucuda verilir; telefon sadece "şu yöne gitmek istiyorum" der.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const war = require('./war'), war_ = war;   // Ada Savaşı (ayrı oyun)
const race = require('./race');   // Pof Parkur (engelli yarış)   // Ada Savaşı (ayrı oyun)
const analytics = require('./analytics');   // oyuncu analitiği (/ev, /panel)

const PORT = process.env.PORT || 8080;
const PUBLIC = path.join(__dirname, 'public');
const VENDOR = path.join(__dirname, 'node_modules', 'three');

/* ------------------------------------------------------------------ */
/* Ayarlar: oyunun "hissini" değiştiren sayılar                        */
/* ------------------------------------------------------------------ */
const TICK = 1 / 30;            // fizik adımı (saniye)
const SEND_EVERY = 1;           // her adımda gönder => 30 mesaj/sn (daha akıcı)
const BREAK_TIME = 7;           // turlar arası sonuç ekranı
const INTRO = 3;                // her turun başında oyun tanıtım kartı (sn)
const R_START = 15, R_END = 6;  // platform yarıçapı (başta / sonda)
const MAX_PLAYERS = 10;         // oda başına oyuncu
const MIN_FILL = 4;             // odada en az bu kadar oyuncu olsun (eksikse bot)
const BUBBLES = 22;
const M_START = 1, M_MAX = 5, M_BUBBLE = 0.12;
// Evrim aşamaları: kütle bu sınırları geçince Pof'un görünüşü değişir (1 yavru, 2 parlak, 3 dikenli, 4 dev)
const STAGES = [1, 1.6, 2.6, 3.8];
const stageOf = m => m >= STAGES[3] ? 4 : m >= STAGES[2] ? 3 : m >= STAGES[1] ? 2 : 1;
const POF_MIN = STAGES[1];      // Pof! için en az 2. aşama gerekir
const FINAL_TIME = 20;          // son 20 saniye: puanlar 2 kat
const PTS = { bubble: 1, big: 5, ko: 100, crownKo: 300, koMini: 30 };
const POF_COOLDOWN = 1.2;
// Karakter yetenekleri (Ada Kapışması): her karakterin kendine özgü bir hamlesi var, bekleme süresi (sn)
const ABIL = { pof: { cd: 16 }, robo: { cd: 16 }, dino: { cd: 15 }, ghost: { cd: 18 }, shroom: { cd: 9 } };
const RESPAWN = 3;
const radiusOf = m => 0.55 * Math.sqrt(m) + 0.15;
// Ada Kapışması (yılan tarzı): Pof hep ileri gider, parmağını takip eder. Yedikçe arkasına tüy yavrular
// dizilir ve tren uzar. Başkasının trenine kafayla çarpan patlar, yeme dönüşür. Turbo hızlandırır ama
// treni kısaltır, arkada yem bırakır. Kafa kafaya çarpışmada en az %50 daha uzun olan (ve saldıran) diğerini yutar.
const SL = { SPEED: 3.8, BOOST: 6.4, TURN: 3.3, START_LEN: 10, BOOST_MIN: 8, DROP_EVERY: 0.11, DROP_COST: 0.6, DROP_VAL: 0.45, BUBBLES: 58, PELLET_MAX: 320 };
// Büyük ada (Ada Kapışması'nın kendi modu): 20 oyuncu, geniş alan.
//  timed   = Süreli: 10 dakika. İlk 5 dakika ada aynı kalır, sonra yavaş yavaş küçülür, 10. dakikada biter.
//  endless = Süresiz: süre yok, ada hiç küçülmez.
const ISL = { R: 56, R_TOP: 105, R_MIN: 10, GAS0: +process.env.ISL_GAS0 || 150, Z_MIN: 17, NORESPAWN: +process.env.ISL_NORESPAWN || 300, SAFE_SPAWN: 30, TIME: +process.env.ISL_TIME || 600, HOLD_FRAC: 0.5, MAX: 100, SOFT: 95, BOT_FILL: 14, BOT_FILL_END: +process.env.BOT_FILL_END || 30, IDLE_BOTS: +process.env.IDLE_BOTS || 10, DENS: 0.058, PELLET_MAX: 760, VIEW: 36 };
const MINI = ['paint', 'egg', 'jelly', 'balloon'];
// Arena (ana oyun): 3 dk. 0:45'te sis başlar, 1:40'ta durur; son 80 sn yeniden doğma yok (2026-11-30 ibrahim: daha erken kapansın).
const ARENA = { TIME: +process.env.AR_TIME || 180, GAS0: +process.env.AR_GAS0 || 45, NORESP: +process.env.AR_NORESP || 100 };
const KINDS = ['arena', 'timed', 'endless', 'online', 'team'];
// Takım Kapışması: 4 dk, iki takım (0 kırmızı, 1 mavi), takım arkadaşının treni öldürmez, toplam puan kazanır
const TEAM = { TIME: +process.env.TEAM_TIME || 240 };
// Arena çeşitliliği: her maç farklı harita (kaya dizilimi), farklı ada görünümü ve maç ortasında 3 sürpriz olay
const AR_LAYOUTS = ['open', 'rocks', 'ring', 'cross', 'rocks', 'ring'];
const AR_EVENTS = ['meteor', 'golden', 'frenzy', 'giant'];
const AR_EV_AT = [0.17, 0.42, 0.67];           // olayların maç süresine oranla zamanı (3 dk'da 0:30, 1:15, 2:00)
const MET = { WARN: 1.6, R: 2.6, N: 12 };       // meteor: uyarı süresi, etki yarıçapı, kaç tane
function makeRocks(lay, R) {
  const out = [], free = (x, z, r) => Math.hypot(x, z) < R - r - 4 && out.every(q => Math.hypot(q[0] - x, q[1] - z) > q[2] + r + 3.2);
  const add = (x, z, r) => { if (free(x, z, r)) out.push([Math.round(x * 100) / 100, Math.round(z * 100) / 100, Math.round(r * 100) / 100]); };
  const a0 = Math.random() * Math.PI * 2;
  if (lay === 'rocks') for (let k = 0; k < 80 && out.length < 11; k++) { const a = Math.random() * Math.PI * 2, d = 7 + Math.random() * (R - 12); add(Math.cos(a) * d, Math.sin(a) * d, 1.3 + Math.random() * 1.9); }
  else if (lay === 'ring') { add(0, 0, 2.8); const n = 8, d = R * 0.42; for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2; add(Math.cos(a) * d, Math.sin(a) * d, 1.7); } }
  else if (lay === 'cross') for (let i = 0; i < 4; i++) { const a = a0 + i * Math.PI / 2; for (const d of [9, 14.5, 20, 25.5]) add(Math.cos(a) * d, Math.sin(a) * d, d > 22 ? 1.5 : 2); }
  return out;
}
// GÜÇLENDİRMELER (dev ada): yerden alınır, süreleri vardır
//  speed  = Enerji içeceği: %35 daha hızlı     shield = Kalkan: bir çarpmada ölmezsin
//  double = 2 kat yem: yem ve puan iki kat      magnet = Mıknatıs: yakındaki yemleri çeker
const PU_TYPES = ['speed', 'shield', 'double', 'magnet'], PU_ALL = [...PU_TYPES, 'life', 'gift', 'gold'];
const PU_DUR = { speed: 25, shield: 25, double: 25, magnet: 25 };
const PU_BIT = { speed: 1, shield: 2, double: 4, magnet: 8 };
// sınırsız büyüme: 150 boya kadar doğrusal, sonra kök ile yavaşlayarak artar (sınır yok, ama kasma da yok)
const tailN = len => len <= 150 ? clamp(Math.floor(len / 2.5), 2, 60) : 60 + Math.floor(Math.sqrt(len - 150) * 3.5);
const lenMass = len => len <= 151 ? 1 + Math.max(0, len - 6) * 0.02 : 3.9 + Math.sqrt(len - 151) * 0.08;
const segR = m => 0.3 + (m - 1) * 0.07;           // tüy yavru yarıçapı
const segGap = m => segR(m) * 1.7;                // yavrular arası mesafe
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

// Mini oyunlar: her tur sıradaki oyuna geçilir
//  island  = Ada Kapışması (ada küçülür, düşür)
//  paint   = Boya Kapışması (en çok taşı boya)
//  egg     = Altın Yumurta (yumurtayı tut, puan topla)
//  jelly   = Jöle Yağmuru (düşen jölelerden kaç, son kalan kazanır)
//  balloon = Sıcak Balon (balonu patlamadan başkasına ver)
const MODES = ['island', 'paint', 'egg', 'jelly', 'balloon'];   // özel odada oda sahibi hepsini seçebilir
const MODE_TIME = { island: 90, paint: 60, egg: 75, jelly: 75, balloon: 75 };
const roundTime = mode => +process.env.ROUND_TIME || MODE_TIME[mode];
const JELLY_WARN = 1.4, JELLY_R = 1.75, JELLY_PUSH = 3;

// Bilgisayar oyuncularının isimleri: gerçek oyuncuların takma adlarına benzer (TR + dünya karışık), bazen sayı ya da küçük harfli
const BOT_NAMES = ['Lokum', 'Fıstık', 'Pamuk', 'Boncuk', 'Mochi', 'Zıpzıp', 'Köpük', 'Nova', 'Kiwi', 'Mango', 'Pixel', 'Tofu', 'Zeytin', 'Biber', 'Comet', 'Luna', 'Ozzy', 'Rüzgar', 'Kaju', 'Yuki', 'Taco',
  'Efe', 'Kaan', 'Mert', 'Elif', 'Zeynep', 'Deniz', 'Arda', 'Ece', 'Emir', 'Yusuf', 'Defne', 'Berk', 'Asel', 'Ömer', 'Selin', 'Baran', 'Ada', 'Kerem', 'Nehir', 'Alp', 'Duru', 'Can', 'Miray', 'Eymen', 'Ayaz',
  'Leo', 'Mia', 'Noah', 'Lucas', 'Emma', 'Liam', 'Sofia', 'Mateo', 'Hugo', 'Nina', 'Max', 'Lena', 'Felix', 'Iris', 'Theo', 'Mila', 'Jonas', 'Chloe', 'Ivan', 'Kenji', 'Aiko', 'Rafa', 'Diego', 'Yara', 'Omar', 'Sami', 'Lia',
  'Shadow', 'Blaze', 'Frosty', 'Ninja', 'Turbo', 'Rocket', 'Ghosty', 'Sparky', 'Storm', 'Viper', 'Zed', 'Ace', 'Kobra', 'Bulut', 'Kartal', 'Şimşek', 'Tilki', 'Panda', 'Kurt', 'Fırtına', 'Kuzgun', 'Pofçu', 'Tüylü', 'Yumak'];
function botName(used) {
  if (Math.random() < 0.12) { const n = 'Pof' + (100 + Math.floor(Math.random() * 900)); if (!used.has(n)) return n; }   // yeni oyuncuların varsayılan adı gibi
  for (let k = 0; k < 12; k++) {
    let n = pick(BOT_NAMES); const r = Math.random();
    if (r < 0.22) n += Math.floor(Math.random() * 99 + 1);            // Efe27
    else if (r < 0.3) n = n.toLocaleLowerCase('tr');                    // luna
    else if (r < 0.36) n += pick(['_tr', 'XD', 'YT', '_07', 'Pro', '34']);
    else if (r < 0.4) n = 'x' + n + 'x';
    n = n.slice(0, 14); if (!used.has(n)) return n;
  }
  return 'Pof' + (100 + Math.floor(Math.random() * 900));
}
// dev ada: 14 Pof'a kadar 56 birim; daha kalabalıksa alan kişi başına aynı kalacak şekilde büyür (en fazla 66)
const islandR = n => Math.min(ISL.R_TOP, Math.round(ISL.R * Math.sqrt(Math.max(1, n / ISL.BOT_FILL))));
const COLORS = ['#ff6b8b', '#ffb347', '#ffe066', '#7bdc8c', '#5ec8f2', '#8d7bff', '#ff8ad8', '#f4f1ea', '#2fd3c0', '#e8395a', '#b5835a', '#3a3a48'];
const HATS = ['none', 'cap', 'crown', 'propeller', 'flower', 'horns', 'mohawk', 'headphones', 'helmet', 'tophat', 'beanie', 'cat', 'bunny', 'bow', 'party', 'chef', 'cowboy', 'pirate', 'wizard', 'halo'];
const EYES = ['round', 'sleepy', 'angry', 'mad', 'cool', 'star', 'cheeky', 'heart', 'glasses', 'sparkle', 'dizzy'];
const SKINS = ['fur', 'slime', 'rock', 'gold', 'candy', 'chrome', 'neon', 'galaxy'];
const RIDES = ['none', 'skate', 'kart', 'ufo'];
const CHARS = ['pof', 'robo', 'dino', 'ghost', 'shroom'];

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;

/* ------------------------------------------------------------------ */
/* Ada taşları: telefondaki altıgen taşlarla birebir aynı sıra         */
/* (boyama ve kırılan taşlar için)                                      */
/* ------------------------------------------------------------------ */
const HEX = 0.95;
const TILES = [], TILE_KEY = new Map();
for (let q = -20; q <= 20; q++) for (let r = -20; r <= 20; r++) {
  const x = HEX * 1.5 * q, z = HEX * Math.sqrt(3) * (r + q / 2), d = Math.hypot(x, z);
  if (d < R_START + 0.6) { TILE_KEY.set(q + ',' + r, TILES.length); TILES.push({ x, z, d }); }
}
function tileAt(x, z) {
  const qf = x / (1.5 * HEX), rf = z / (Math.sqrt(3) * HEX) - qf / 2, sf = -qf - rf;
  let q = Math.round(qf), r = Math.round(rf); const s = Math.round(sf);
  const dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s - sf);
  if (dq > dr && dq > ds) q = -r - s; else if (dr > ds) r = -q - s;
  const i = TILE_KEY.get(q + ',' + r);
  return i == null ? -1 : i;
}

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
  constructor(code, isPublic, kind = 'mini', pool = MINI) {
    // Arena: 3 dakikalık süreli dev ada (ana oyun). Kurallar 'timed' ile aynı, süreler kısa; kupa kazandırır.
    this.arena = kind === 'arena'; if (this.arena) kind = 'timed';
    this.team = kind === 'team';
    this.cfg = this.arena ? ARENA : this.team ? { TIME: TEAM.TIME, GAS0: 1e9, NORESP: 1e9 } : { TIME: ISL.TIME, GAS0: ISL.GAS0, NORESP: ISL.NORESPAWN };
    // kind: 'timed' / 'endless' (büyük ada) ya da 'mini' (mini oyunlar; pool = sırayla dönen oyunlar)
    this.code = code; this.isPublic = isPublic; this.kind = kind; this.pool = pool;
    // online = Süresiz dev ada, gerçek oyuncular öncelikli (botlar 🤖 işaretli)
    this.big = kind === 'timed' || kind === 'endless' || kind === 'online' || kind === 'team'; this.endless = kind === 'endless' || kind === 'online';
    this.players = new Map();
    this.bubbles = []; this.bubbleId = 1;
    this.tick = 0; this.ev = [];
    this.pick = this.big ? 'island' : pool.length === 1 ? pool[0] : 'mix'; this.modeIdx = 0; this.host = null;
    this.nextMode = this.big ? 'island' : pool[0];
    this.startRound();
  }
  humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  // takım seçimi: özel odada (arkadaşlarla) bütün gerçek oyuncular aynı takımda; açık odada az olan takıma
  pickTeam(p) {
    if (!p.bot && !this.isPublic) return 0;
    const c = [0, 0], h = [0, 0]; for (const q of this.players.values()) { if (q.tm == null) continue; c[q.tm]++; if (!q.bot) h[q.tm]++; }
    if (!p.bot) return h[0] !== h[1] ? (h[0] < h[1] ? 0 : 1) : (c[0] <= c[1] ? 0 : 1);
    return c[0] <= c[1] ? 0 : 1;
  }
  teamScores() { const t = [0, 0]; for (const q of this.players.values()) if (q.tm != null) t[q.tm] += q.score || 0; return t; }
  computeNext() {
    if (this.big) return 'island';
    if (this.pick !== 'mix') return this.pick;
    this.modeIdx = (this.modeIdx + 1) % this.pool.length;
    return this.pool[this.modeIdx];
  }
  maxPlayers() { return this.big ? ISL.MAX : MAX_PLAYERS; }
  bubbleWant() { return this.mode !== 'island' ? BUBBLES : this.big ? Math.round(ISL.DENS * this.R * this.R) : SL.BUBBLES; }

  startRound() {
    this.mode = this.nextMode; this.time = this.big ? this.cfg.TIME : roundTime(this.mode);
    this.phase = 'intro'; this.t = INTRO; this.R0 = this.R = this.big ? islandR(this.players.size) : R_START;
    this.rocks = null; this.mets = []; this.metN = 0; this.fzT = 0; this.aev = null;
    if (this.arena) {
      // arena biraz daha sıkı: karşılaşma çok, boş dolaşma az
      this.R0 = this.R = Math.round(this.R0 * 0.8);
      this.lay = pick(AR_LAYOUTS.filter(l => l !== this.lay)); this.rocks = makeRocks(this.lay, this.R0);
      this.wd = process.env.WD_TEST ? +process.env.WD_TEST : (Math.random() * 1000) | 0;   // WD_TEST: sadece yerel denemede ada görünümünü sabitler
      const evs = process.env.AR_EVS ? process.env.AR_EVS.split(',') : [...AR_EVENTS].sort(() => Math.random() - 0.5).slice(0, 3);
      this.aev = { list: evs, at: AR_EV_AT.map(f => f * this.cfg.TIME + rnd(-4, 4)), i: 0 };
    }
    this.tv = new Array(TILES.length).fill(0); this.tc = []; this.paint = new Map();
    this.egg = { x: 0, z: 0, vx: 0, vz: 0, holder: null, acc: 0 };
    this.bl = { holder: null, fuse: 1, fuse0: 1, wait: 1.2, cd: 0 };
    this.jellies = []; this.jellyT = 1.5; this.jid = 1; this.survive = 0;
    this.bubbles = []; this.feast = null; this.feastT = null; this.feastAt = null;
    for (let i = 0, n = this.bubbleWant(); i < n; i++) this.spawnBubble();
    for (const p of this.players.values()) { p.ko = 0; p.falls = 0; p.score = 0; p.out = false; p.revN = 0; p.lost = null; p.eggCd = 0; p.vb = null; this.respawn(p); }
    this.crown = null; this.shrinkSaid = false; this.noRespSaid = false; this.Z = this.R0; this.lifeT = 8; this.giftT = null;
    for (const p of this.players.values()) p.lives = 0;
    this.pus = []; this.puId = 1; this.puT = 2; this.puDirty = true;
    this.broadcast({ t: 'round', mode: this.mode, time: this.endless ? -1 : this.time, intro: INTRO, pick: this.pick, kind: this.kind, ar: this.arena ? ARENA : undefined, R0: this.R0, rk: this.rocks || undefined, wd: this.arena ? this.wd : undefined });
  }
  tileOk(x, z) {
    if (this.big) return Math.hypot(x, z) < this.R - 0.3 && this.rockFree(x, z, 0.7);   // büyük adada taş kırılmaz, sadece kenar (ve arenada kayalar) var
    const i = tileAt(x, z); return i >= 0 && this.tv[i] !== -1;
  }
  rockFree(x, z, m) { if (this.rocks) for (const r of this.rocks) if (Math.hypot(x - r[0], z - r[1]) < r[2] + m) return false; return true; }
  // Süreli dev adada 3. dakikadan sonra yeniden doğma yok: ölen elenir, sona kalan kazanır
  noRespawn() { return this.kind === 'timed' && this.phase === 'play' && this.time - this.t >= this.cfg.NORESP; }
  markOut(p) {
    if (!this.noRespawn() || p.out) return;
    // ❤️ ekstra can: bir kez daha doğar
    if (p.lives > 0) { p.lives--; (this.pendEv = this.pendEv || []).push({ k: 'lifeuse', id: p.id }); return; }
    p.out = true; p.outAt = this.time - this.t;
  }
  spawnPu(ty) {
    const lim = Math.min(this.R, this.Z || this.R) * 0.85;
    for (let k = 0; k < 10; k++) {
      const a = rnd(0, Math.PI * 2), d = Math.sqrt(Math.random()) * lim, x = Math.cos(a) * d, z = Math.sin(a) * d;
      let ok = this.rockFree(x, z, 1.5); for (const q of this.pus) if (Math.hypot(q.x - x, q.z - z) < 8) { ok = false; break; }
      if (ok || k === 9) { this.pus.push({ id: this.puId++, x, z, ty: ty || pick(PU_TYPES) }); this.puDirty = true; return; }
    }
  }
  spawnBubble() {
    let x = 0, z = 0;
    for (let k = 0; k < 12; k++) {
      const a = rnd(0, Math.PI * 2), d = Math.sqrt(Math.random()) * (this.R - 1.2);
      x = Math.cos(a) * d; z = Math.sin(a) * d;
      if (this.tileOk(x, z)) break;
    }
    this.bubbles.push({ id: this.bubbleId++, x, z, big: Math.random() < 0.12 });
  }
  /* ---------------- Ada Kapışması: yılan tarzı ---------------- */
  slMove(p, playing, dt) {
    let ix = p.in.x, iz = p.in.z; const il = Math.hypot(ix, iz);
    if (playing && il > 0.2) p.ta = Math.atan2(iz, ix);
    if (p.h == null) p.h = p.ta = 0;
    const turn = SL.TURN / (1 + (p.m - 1) * 0.22) * (p.boost ? 0.85 : 1);
    p.h = wrapA(p.h + clamp(wrapA(p.ta - p.h), -turn * dt, turn * dt));
    p.boost = playing && !!p.in.b && p.len > SL.BOOST_MIN;
    if (p.boost) {
      p.pelT -= dt;
      if (p.pelT <= 0) {
        p.pelT = SL.DROP_EVERY; p.len -= SL.DROP_COST;
        const tail = p.segs.length ? p.segs[p.segs.length - 1] : [p.x - Math.cos(p.h), p.z - Math.sin(p.h)];
        const pel = { id: this.bubbleId++, x: tail[0] + rnd(-0.25, 0.25), z: tail[1] + rnd(-0.25, 0.25), big: false, pel: true, v: SL.DROP_VAL, own: p.id, ot: 0.8, life: 18 };
        if (Math.hypot(pel.x, pel.z) < this.R - 0.4) this.bubbles.push(pel);
      }
    }
    const B = p.buf || (p.buf = {});
    for (const k in B) if (B[k] > 0) B[k] = Math.max(0, B[k] - dt);
    const sp = playing ? (p.boost ? SL.BOOST : SL.SPEED) * (B.speed > 0 ? 1.35 : 1) * (this.fzT > 0 ? 1.4 : 1) : 0;
    const kd = Math.exp(-6 * dt); p.kx = (p.kx || 0) * kd; p.kz = (p.kz || 0) * kd;
    p.vx = Math.cos(p.h) * sp + p.kx; p.vz = Math.sin(p.h) * sp + p.kz;
    p.x += p.vx * dt; p.z += p.vz * dt;
    p.m = lenMass(p.len); p.en = clamp((p.len - SL.BOOST_MIN) / 8, 0, 1);
    const P = p.path || (p.path = [[p.x, p.z]]), last = P[P.length - 1];
    if (Math.hypot(p.x - last[0], p.z - last[1]) > 0.12) P.push([p.x, p.z]);
    this.slSegs(p);
  }
  slSegs(p) {
    // başın geçtiği iz boyunca yavruları eşit aralıkla diz
    const n = tailN(p.len), sr = segR(p.m), gap = segGap(p.m), P = p.path, segs = [];
    let px = p.x, pz = p.z, need = radiusOf(p.m) * 0.8 + sr * 0.75;
    for (let i = P.length - 1; i >= 0; i--) {
      const qx = P[i][0], qz = P[i][1];
      let dx = qx - px, dz = qz - pz, L = Math.hypot(dx, dz);
      while (L >= need && segs.length < n) {
        const t = need / L; px += dx * t; pz += dz * t; segs.push([px, pz]);
        dx = qx - px; dz = qz - pz; L = Math.hypot(dx, dz); need = gap;
      }
      if (segs.length >= n) { if (i > 1) P.splice(0, i - 1); break; }
      need -= L; px = qx; pz = qz;
    }
    if (P.length > 6000) P.splice(0, P.length - 6000);
    // trenin kapladığı kutu: uzaktaki kafalar için tek tek yavru kontrolü yapılmasın
    let x0 = p.x, x1 = p.x, z0 = p.z, z1 = p.z;
    for (const q of segs) { if (q[0] < x0) x0 = q[0]; else if (q[0] > x1) x1 = q[0]; if (q[1] < z0) z0 = q[1]; else if (q[1] > z1) z1 = q[1]; }
    p.segs = segs; p.sr = sr; p.bb = [x0, x1, z0, z1];
  }
  slCollide(list, events, playing) {
    if (!playing) return;
    // ADİL ÇARPIŞMA: sadece KAFASIYLA başkasının trenine giren patlar; çarpılan tren hiçbir şey kaybetmez.
    //  - Kafa ve yavru için biraz küçük çarpışma alanı (yandan sürtünmek öldürmez)
    //  - Gecikme payı: oyuncular rakipleri ~0.1-0.15 sn geriden görür. Trenin en önündeki, ekranda henüz
    //    görünmemiş olabilecek kısmı (son ~0.14 sn'de oluşan yavrular) çarpışma sayılmaz.
    //  - Kafa kafaya sekmeden sonra kısa bir süre korunursun (itilip bir trene savrulup ölmezsin)
    const LAG = 0.14;
    for (const a of list) {
      if (!a.alive || a.spawnT > 0 || a.safeT > 0) continue;
      const ra = radiusOf(a.m) * 0.55;
      let hit = null;
      for (const b of list) {
        if (b === a || !b.alive || b.spawnT > 0 || !b.segs.length || (this.team && a.tm === b.tm)) continue;
        const lim = ra + b.sr * 0.72, bb = b.bb;
        if (a.x < bb[0] - lim || a.x > bb[1] + lim || a.z < bb[2] - lim || a.z > bb[3] + lim) continue;
        const skip = 1 + Math.ceil(((b.boost ? SL.BOOST : SL.SPEED) * LAG) / segGap(b.m));
        for (let k = skip; k < b.segs.length; k++) { const s = b.segs[k], dx = s[0] - a.x, dz = s[1] - a.z; if (dx * dx + dz * dz < lim * lim) { hit = b; break; } }
        if (hit) break;
      }
      if (hit) { if (!this.useShield(a, events)) this.crash(a, hit, events); }
    }
    // kafa kafaya: kimse kimseyi yutmaz (boy avantajı yok), iki taraf seker. Ölmenin tek yolu kafayla başkasının trenine girmek.
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (!a.alive || !b.alive) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.001, rr = (radiusOf(a.m) + radiusOf(b.m)) * 0.9;
      if (d >= rr) continue;
      const nx = dx / d, nz = dz / d;
      const over = rr - d;
      a.x -= nx * over / 2; a.z -= nz * over / 2; b.x += nx * over / 2; b.z += nz * over / 2;
      a.kx -= nx * 4; a.kz -= nz * 4; b.kx += nx * 4; b.kz += nz * 4;
      a.safeT = b.safeT = 0.45;
      if (a.spawnT <= 0) { b.lastHit = a.id; b.lastHitT = 3; }
      if (b.spawnT <= 0) { a.lastHit = b.id; a.lastHitT = 3; }
      events.push({ k: 'bump', x: r2((a.x + b.x) / 2), z: r2((a.z + b.z) / 2), s: 0.5 });
    }
  }
  // KARAKTER YETENEĞİ: Pof kalkan, Robo mıknatıs, Dino hücum (hız), Hayalet trenlerin içinden geçer, Mantar ileri atılır
  ability(p, events) {
    const c = ABIL[p.char] ? p.char : 'pof', B = p.buf || (p.buf = {});
    p.cd = ABIL[c].cd;
    if (c === 'pof') B.shield = Math.max(B.shield || 0, 6);
    else if (c === 'robo') B.magnet = Math.max(B.magnet || 0, 8);
    else if (c === 'dino') B.speed = Math.max(B.speed || 0, 4);
    else if (c === 'ghost') p.spawnT = Math.max(p.spawnT, 2.5);
    else if (c === 'shroom') { p.kx = (p.kx || 0) + Math.cos(p.h) * 30; p.kz = (p.kz || 0) + Math.sin(p.h) * 30; p.safeT = Math.max(p.safeT || 0, 0.35); }
    events.push({ k: 'abil', id: p.id, a: c, x: r2(p.x), z: r2(p.z), h: r2(p.h || 0) });
  }
  // kalkan: ölümcül bir çarpmayı bir kez affeder; Pof geri döner ve kısa süre korunur
  useShield(p, events) {
    if (!p.buf || !(p.buf.shield > 0)) return false;
    p.buf.shield = 0; p.safeT = 1.2; p.spawnT = Math.max(p.spawnT, 0.6);
    p.h = wrapA(p.h + Math.PI); p.ta = p.h; p.kx = Math.cos(p.h) * 5; p.kz = Math.sin(p.h) * 5;
    events.push({ k: 'shield', id: p.id, x: r2(p.x), z: r2(p.z) });
    return true;
  }
  burst(v, frac) {
    // treni parlak yemlere dönüşür
    const pts = [[v.x, v.z], ...(v.segs || [])].filter(q => Math.hypot(q[0], q[1]) < this.R - 0.4);
    if (!pts.length) return;
    const val = Math.max(0.6, v.len * frac / pts.length);
    for (const q of pts) this.bubbles.push({ id: this.bubbleId++, x: q[0] + rnd(-0.2, 0.2), z: q[1] + rnd(-0.2, 0.2), big: false, pel: true, fe: true, v: val, own: v.id, ot: 0, life: 25 });
  }
  kill(v) { if (this.mode === 'island') v.lost = { len: v.len || 0, at: Date.now() }; Object.assign(v, { alive: false, fallT: 0, vy: 0, y: -80, vx: 0, vz: 0, lastHit: null, segs: [], boost: false, buf: {} }); v.falls++; this.markOut(v); this.died(v); }
  // ölen gerçek oyuncuya: reklamla geri dönebilir mi?
  died(p) { if (p.bot || !p.ws || p.ws.readyState !== 1 || !p.lost) return; try { p.ws.send(JSON.stringify({ t: 'died', ln: p.lost.len, out: !!p.out, can: this.revive(p, true) })); } catch {} }
  crash(v, by, events) {
    const wasKing = this.crown === v.id;
    by.ko++; const n = this.award(by, wasKing ? PTS.crownKo : PTS.ko);
    this.burst(v, 0.7);
    events.push({ k: 'crash', who: v.id, by: by.id, n, king: wasKing, x: r2(v.x), z: r2(v.z) });
    if (by.bot && Math.random() < 0.25) this.emote(by, pick([1, 3]));
    this.kill(v);
  }
  gulp(big, small, events) {
    const st0 = stageOf(big.m), wasKing = this.crown === small.id;
    big.len += small.len * 0.5; big.m = lenMass(big.len);
    big.ko++;
    const n = this.award(big, wasKing ? PTS.crownKo : PTS.ko);
    this.burst(small, 0.3);
    events.push({ k: 'gulp', id: big.id, who: small.id, n, king: wasKing, x: r2(small.x), z: r2(small.z) });
    if (big.bot && Math.random() < 0.3) this.emote(big, pick([1, 3, 5]));
    this.kill(small);
    if (stageOf(big.m) > st0) events.push({ k: 'stage', id: big.id, s: stageOf(big.m) });
  }
  // hızlı tepki (emoji): herkes görür, 1.2 sn'de bir
  emote(p, i) {
    const now = Date.now();
    if (!(i >= 0 && i < 6) || now - (p.emoT || 0) < 1200) return;
    p.emoT = now; (this.pendEv || (this.pendEv = [])).push({ k: 'emo', id: p.id, i: i | 0 });
  }
  award(p, n) {
    if (this.phase !== 'play') return 0;
    if (!this.endless && this.t <= FINAL_TIME) n *= 2;
    p.score += n; return n;
  }
  // Reklam izleyip yeniden doğma: öldüğün andaki trenin boyuyla geri gelirsin.
  // Sınır: süreli turlarda tur başına 1 kez; süresiz odada 4 dakikada 1 kez. Elendiysen son 45 saniyede olmaz.
  revive(p, dry) {
    if (this.mode !== 'island' || this.phase !== 'play' || !p.lost || Date.now() - p.lost.at > 20000) return false;
    const endless = this.endless || this.kind === 'endless' || this.kind === 'online';
    if (endless ? Date.now() - (p.revAt || 0) < 240000 : (p.revN || 0) >= 1) return false;
    if (p.out && (endless || this.t < 45)) return false;
    if (dry) return true;
    const len = p.lost.len; p.lost = null; p.revN = (p.revN || 0) + 1; p.revAt = Date.now();
    if (p.out) { p.out = false; p.outAt = 0; }
    this.respawn(p);
    if (len > p.len) { p.len = len; p.m = lenMass(len); this.slSegs(p); }
    p.spawnT = Math.max(p.spawnT, 3); this.fullB = true;
    return true;
  }
  respawn(p) {
    // boş (ve sağlam taşlı) bir yer bul
    // dev adada: diğer oyuncuların ekranında görünmeyecek kadar uzak (en az ~24 birim) boş bir yer aranır
    let best = { x: 0, z: 0 }, bestD = -1;
    for (let k = 0; k < (this.big ? 48 : 16); k++) {
      if (this.big && bestD >= ISL.SAFE_SPAWN && k > 12) break;
      const a = rnd(0, Math.PI * 2), d = Math.sqrt(Math.random()) * (Math.min(this.R, (this.Z || this.R) - 2) * (this.big ? 0.86 : 0.7));
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!this.tileOk(x, z) || !this.rockFree(x, z, 4.5)) continue;
      let near = 99;
      for (const o of this.players.values()) if (o !== p && o.alive) {
        near = Math.min(near, Math.hypot(o.x - x, o.z - z));
        if (o.segs) for (let k = 0; k < o.segs.length; k += 3) near = Math.min(near, Math.hypot(o.segs[k][0] - x, o.segs[k][1] - z) + 1);
      }
      if (near > bestD) { bestD = near; best = { x, z }; }
    }
    Object.assign(p, { x: best.x, z: best.z, vx: 0, vz: 0, m: M_START, alive: true, y: 0, fallT: 0, lastHit: null, lastHitT: 0, cd: 0, spawnT: this.mode === 'island' ? (this.big ? 3 : 2) : 1.2, safeT: 0, buf: {}, en: 1, boost: false, pelT: 0, kx: 0, kz: 0, segs: [] });
    if (this.mode === 'island') {
      // merkeze doğru bakarak doğar; arkasında kısa bir iz hazır olsun ki tren hemen görünsün
      p.len = +process.env.TEST_LEN || SL.START_LEN; p.m = lenMass(p.len); p.h = p.ta = Math.atan2(-p.z, -p.x) + rnd(-0.6, 0.6);
      p.path = []; for (let k = 12; k >= 0; k--) p.path.push([p.x - Math.cos(p.h) * k * 0.25, p.z - Math.sin(p.h) * k * 0.25]);
      this.slSegs(p);
    } else { p.path = null; p.len = 0; }
  }
  addPlayer(p) {
    // hep açık oda boşken donmuştu: ilk gerçek oyuncu gelince taze bir tur başlar (sisin ortasına düşmesin)
    if (this.keep && !p.bot && this.humans() === 0 && this.phase === 'play') this.startRound();
    if (this.team) p.tm = this.pickTeam(p);
    this.players.set(p.id, p); this.fullB = true; p.vb = null;
    if (this.noRespawn()) { this.respawn(p); Object.assign(p, { out: true, outAt: 0, alive: false, fallT: 0, vy: 0, y: -80, segs: [] }); }
    else if (this.phase === 'play' && this.mode === 'jelly') { p.out = true; p.alive = false; p.fallT = 0; p.vy = 0; p.y = -80; p.x = p.z = p.vx = p.vz = 0; p.m = M_START; p.cd = 0; p.spawnT = 0; }
    else this.respawn(p);
    if (!this.isPublic && !p.bot && this.host == null) this.host = p.id;
    this.sendRoster();
  }
  removePlayer(id) {
    this.players.delete(id);
    if (this.egg.holder === id) this.egg.holder = null;
    if (this.bl.holder === id) this.bl.holder = null;
    if (this.host === id) { this.host = null; for (const p of this.players.values()) if (!p.bot) { this.host = p.id; break; } }
    this.sendRoster();
  }

  balanceBots() {
    const humans = this.humans();
    const bots = [...this.players.values()].filter(p => p.bot);
    // dev ada: botlar odayı 20'ye kadar doldurur, oda 22 kişilik; son 2 yer her zaman yeni gelen gerçek oyunculara açık
    // dev ada 100 kişilik: gerçek oyuncu geldikçe botlar yer açar (bot sayısı = doldurma hedefi - gerçek oyuncu)
    // hep açık odalar (keep): kimse yokken de az sayıda botla oynanmaya devam eder
    const want = humans === 0 ? (this.keep ? ISL.IDLE_BOTS : 0) : Math.max(0, (this.big ? (this.endless ? ISL.BOT_FILL_END : ISL.BOT_FILL) : MIN_FILL) - humans);
    if (bots.length < want) {
      for (let i = bots.length; i < want; i++) {
        const used = new Set([...this.players.values()].map(p => p.name));
        const name = botName(used);
        const usedC = new Set([...this.players.values()].map(p => p.color)), free = COLORS.filter(c => !usedC.has(c));
        this.addPlayer(newPlayer({ name, color: pick(free.length ? free : COLORS), hat: pick(HATS), eyes: pick(EYES), skin: Math.random() < .25 ? pick(SKINS) : 'fur', ride: Math.random() < .2 ? pick(RIDES) : 'none', char: Math.random() < .5 ? 'pof' : pick(CHARS) }, null, true));
      }
    } else if (bots.length > want) {
      bots.slice(want).forEach(b => this.removePlayer(b.id));
    }
  }

  sendRoster() {
    const list = [...this.players.values()].map(p => ({ id: p.id, name: p.name, color: p.color, hat: p.hat, eyes: p.eyes, skin: p.skin, ride: p.ride, char: p.char, bot: p.bot, tm: p.tm }));
    this.broadcast({ t: 'roster', list, host: this.host, kind: this.kind });
  }
  broadcast(msg) {
    const s = JSON.stringify(msg);
    for (const p of this.players.values()) if (p.ws && p.ws.readyState === 1) p.ws.send(s);
  }

  /* ---------------- mini oyun yardımcıları ---------------- */
  paintAround(x, z, rad, p) {
    for (let i = 0; i < TILES.length; i++) {
      const tl = TILES[i];
      if (Math.abs(tl.x - x) > rad + 1 || Math.abs(tl.z - z) > rad + 1) continue;
      if (this.tv[i] === p.id || Math.hypot(tl.x - x, tl.z - z) > rad) continue;
      const old = this.tv[i];
      if (old > 0) this.paint.set(old, (this.paint.get(old) || 1) - 1);
      this.tv[i] = p.id; this.paint.set(p.id, (this.paint.get(p.id) || 0) + 1);
      this.tc.push([i, p.id]);
    }
  }
  dropEgg(h, nx, nz) {
    const E = this.egg; if (E.holder !== h.id) return;
    E.holder = null; E.x = h.x; E.z = h.z; E.vx = nx * 7; E.vz = nz * 7; h.eggCd = 1.2;
    this.ev.push({ k: 'edrop', id: h.id });
  }
  passBalloon(from, to) {
    const B = this.bl; B.holder = to.id; B.cd = 0.7;
    const n = this.award(from, 10);
    this.ev.push({ k: 'bpass', from: from.id, id: to.id, n });
  }

  /* ---------------- tek fizik adımı ---------------- */
  step(dt) {
    this.tick++;
    const events = this.ev = []; this.tc = [];
    if (this.pendEv && this.pendEv.length) { events.push(...this.pendEv); this.pendEv = []; }
    const mode = this.mode;
    if (this.phase === 'intro') {
      this.t -= dt;
      if (this.t <= 0) { this.phase = 'play'; this.t = this.time; events.push({ k: 'go' }); }
    } else if (this.phase === 'play') {
      if (!this.endless) {
        this.t -= dt;
        if (this.t <= 0) { this.endRound(); return; }
        // Süreli büyük ada: ilk yarı aynı kalır, sonra süre bitene kadar yavaşça küçülür
        // Süreli dev ada: ada küçülmez; kalan 7:00'de zehirli sis gelmeye başlar, 4:00'te durur (sonra yeniden doğma yok)
        if (this.big && this.kind === 'timed') {
          const el = this.time - this.t, k = clamp((el - this.cfg.GAS0) / (this.cfg.NORESP - this.cfg.GAS0), 0, 1);
          this.Z = this.R0 - (this.R0 - ISL.Z_MIN) * k;
          if (k > 0 && !this.shrinkSaid) { this.shrinkSaid = true; events.push({ k: 'gas' }); }
        } else if (this.big) {
          const el = this.time - this.t, hold = this.time * ISL.HOLD_FRAC;
          const k = clamp((el - hold) / (this.time - hold), 0, 1);
          this.R = this.R0 - (this.R0 - ISL.R_MIN) * k;
          if (k > 0 && !this.shrinkSaid) { this.shrinkSaid = true; events.push({ k: 'shrink' }); }
        }
      }
    } else {
      this.t -= dt;
      if (this.t <= 0) { this.startRound(); return; }
      // sonuç ekranında da karakterler hafifçe yüzsün diye fizik devam eder
    }
    const playing = this.phase === 'play';
    const list = [...this.players.values()];
    // kalabalıklaştıkça ada yavaşça büyür (kişi başı alan aynı kalsın); arena %80 boyda
    if (this.big) { const want = Math.round(islandR(list.length) * (this.arena ? 0.8 : 1)); if (want > this.R0 && this.R >= this.R0 - 0.01) { this.R0 = Math.min(want, this.R0 + dt * 2.5); this.R = this.R0; if (this.Z >= this.R0 - 3) this.Z = this.R0; } }
    for (const p of list) if (p.bot) botThink(this, p, dt);
    // Oda canlı dursun: arada bir, elenmiş bir bilgisayar oyuncusu ayrılır, birkaç saniye sonra yeni biri katılır (gerçek odalar gibi)
    if (this.big && mode === 'island' && playing && !this.noRespawn() && this.humans() > 0) {
      this.churnT = (this.churnT == null ? rnd(30, 70) : this.churnT) - dt;
      if (this.churnT <= 0) { this.churnT = rnd(30, 80); const dead = list.filter(p => p.bot && !p.alive && !p.out); if (dead.length) { this.removePlayer(pick(dead).id); this.refillT = rnd(2, 9); } }
      if (this.refillT != null && (this.refillT -= dt) <= 0) { this.refillT = null; this.balanceBots(); }
    }
    const E = this.egg, B = this.bl;

    // hareket
    for (const p of list) {
      if (!p.alive) {
        p.boost = false; p.fallT += dt;
        if (p.y > -80) { p.vy -= 22 * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.z += p.vz * dt; }
        if (p.fallT >= (mode === 'island' ? 2 : RESPAWN) && !p.out) this.respawn(p);
        continue;
      }
      p.cd = Math.max(0, p.cd - dt); p.spawnT = Math.max(0, p.spawnT - dt); p.safeT = Math.max(0, (p.safeT || 0) - dt); p.eggCd = Math.max(0, (p.eggCd || 0) - dt);
      if (mode === 'island') {
        if (p.in.pof && playing && p.cd <= 0 && p.spawnT <= 0) this.ability(p, events);
        this.slMove(p, playing, dt);
        p.in.pof = false;
        if (p.lastHitT > 0) { p.lastHitT -= dt; if (p.lastHitT <= 0) p.lastHit = null; }
        continue;
      }
      let ix = playing ? p.in.x : 0, iz = playing ? p.in.z : 0; const il = Math.hypot(ix, iz);
      if (il > 1) { ix /= il; iz /= il; }
      let mul = 1;
      if (mode === 'egg' && E.holder === p.id) mul = 0.72;        // yumurta taşıyan yavaşlar
      if (mode === 'balloon' && B.holder === p.id) mul = 1.12;    // balonu olan biraz hızlanır (yakalasın diye)
      const acc = 44 / Math.pow(p.m, 0.35) * mul;   // telefondaki tahminle aynı formül
      p.vx += ix * acc * dt; p.vz += iz * acc * dt;
      const drag = Math.exp(-5.5 * dt);
      p.vx *= drag; p.vz *= drag;
      const sp = Math.hypot(p.vx, p.vz), cap = 22;
      if (sp > cap) { p.vx *= cap / sp; p.vz *= cap / sp; }
      p.x += p.vx * dt; p.z += p.vz * dt;

      // Pof!
      if (p.in.pof && p.cd <= 0 && p.m >= POF_MIN && playing) {
        p.in.pof = false; p.cd = POF_COOLDOWN;
        const power = Math.min(p.m, M_MAX);
        const reach = radiusOf(p.m) + 2.2 + power * 0.5;
        let passed = false;
        for (const o of list) {
          if (o === p || !o.alive || o.spawnT > 0) continue;
          const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 0.01;
          if (d > reach + radiusOf(o.m)) continue;
          const f = (1 - d / (reach + radiusOf(o.m))) * 0.6 + 0.4;
          const imp = 13 * f * Math.sqrt(power) / Math.sqrt(o.m);
          o.vx += dx / d * imp; o.vz += dz / d * imp;
          o.lastHit = p.id; o.lastHitT = 3;
          if (mode === 'egg' && E.holder === o.id) this.dropEgg(o, dx / d, dz / d);
          if (mode === 'balloon' && B.holder === p.id && !passed) { this.passBalloon(p, o); passed = true; }
        }
        if (mode === 'paint') this.paintAround(p.x, p.z, reach, p);
        // bir önceki aşamaya geri döner (adada çok büyükken kütlenin bir kısmını kaybeder)
        p.m = mode === 'island' && p.m > STAGES[3] ? Math.max(STAGES[2] + 0.05, p.m * 0.72) : Math.max(M_START, STAGES[stageOf(p.m) - 2] + 0.05);
        events.push({ k: 'pof', id: p.id, reach: r2(reach) });
      }
      p.in.pof = false;
      if (p.lastHitT > 0) { p.lastHitT -= dt; if (p.lastHitT <= 0) p.lastHit = null; }
    }

    // çarpışma (iki Pof birbirine değince seker)
    if (mode === 'island') this.slCollide(list, events, playing);
    else for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (!a.alive || !b.alive) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.001;
      const rr = radiusOf(a.m) + radiusOf(b.m);
      if (d >= rr) continue;
      const nx = dx / d, nz = dz / d, over = rr - d, tot = a.m + b.m;
      // Sıcak Balon: dokununca balon geçer
      if (mode === 'balloon' && playing && B.cd <= 0) {
        if (B.holder === a.id && b.spawnT <= 0) this.passBalloon(a, b);
        else if (B.holder === b.id && a.spawnT <= 0) this.passBalloon(b, a);
      }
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
        // Altın Yumurta: sert çarpılan, yumurtayı düşürür
        if (mode === 'egg' && playing && -rv > 3) {
          if (E.holder === a.id) this.dropEgg(a, -nx, -nz);
          else if (E.holder === b.id) this.dropEgg(b, nx, nz);
        }
        if (-rv > 4) events.push({ k: 'bump', x: r2((a.x + b.x) / 2), z: r2((a.z + b.z) / 2), s: r2(Math.min(1, -rv / 14)) });
      }
    }

    // balon yeme ve platformdan düşme
    for (const p of list) {
      if (!p.alive) continue;
      const pr = radiusOf(p.m), PB = p.buf || {}, mag = PB.magnet > 0 ? 3.2 : 0, dbl = PB.double > 0 ? 2 : 1;
      // güçlendirme toplama
      if (this.pus) for (let i = this.pus.length - 1; i >= 0; i--) {
        const q = this.pus[i];
        if (Math.hypot(q.x - p.x, q.z - p.z) < pr + 0.8) {
          this.pus.splice(i, 1); this.puDirty = true; this.puT = Math.max(this.puT, 4);
          if (q.ty === 'gift') {   // 🎁 hediye kutusu: patlar, etrafa bol yem saçar (herkes kapışır)
            const lim = this.R - 0.6;
            for (let k = 0; k < 56; k++) { const a = rnd(0, Math.PI * 2), d = 1.2 + Math.sqrt(Math.random()) * 6.5, x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d;
              if (Math.hypot(x, z) < lim) this.bubbles.push({ id: this.bubbleId++, x, z, big: false, pel: true, fe: true, v: 1.4, own: null, ot: 0, life: 30 }); }
            events.push({ k: 'gift', id: p.id, x: r2(q.x), z: r2(q.z) }); continue;
          }
          if (q.ty === 'gold') {   // ⭐ Altın Pof yakalandı: büyük ödül
            p.len += 30; p.m = lenMass(p.len); const n = this.award(p, 250);
            events.push({ k: 'goldgot', id: p.id, n, x: r2(q.x), z: r2(q.z) }); continue;
          }
          if (q.ty === 'life') p.lives = 1; else { p.buf = PB; PB[q.ty] = PU_DUR[q.ty]; }
          events.push({ k: 'pu', id: p.id, ty: q.ty, x: r2(q.x), z: r2(q.z) });
        }
      }
      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        if (b.pel && b.own === p.id && b.ot > 0) continue;
        if (Math.hypot(b.x - p.x, b.z - p.z) < pr + mag + (b.pel ? 0.28 : 0.4)) {
          const st0 = stageOf(p.m);
          if (mode === 'island') { p.len += (b.pel ? b.v : b.big ? 5 : 1) * dbl; p.m = lenMass(p.len); }
          else p.m = Math.min(M_MAX, p.m + (b.big ? M_BUBBLE * 4 : M_BUBBLE));
          this.bubbles.splice(i, 1);
          const n = mode === 'island' ? (b.pel ? (b.fe ? this.award(p, dbl) : 0) : this.award(p, (b.big ? PTS.big : PTS.bubble) * dbl)) : 0;
          events.push({ k: 'eat', id: p.id, big: b.big, pel: b.pel ? 1 : undefined, n });
          if (stageOf(p.m) > st0) events.push({ k: 'stage', id: p.id, s: stageOf(p.m) });
        }
      }
      if (this.rocks && mode === 'island') {
        let rk = null; for (const r of this.rocks) if (Math.hypot(p.x - r[0], p.z - r[1]) < r[2] + pr * 0.55) { rk = r; break; }
        if (rk) {
          const dx = p.x - rk[0], dz = p.z - rk[1], d = Math.hypot(dx, dz) || 1;
          if (!playing || p.spawnT > 0 || p.safeT > 0 || p.rk || this.useShield(p, events)) {   // rk: ilk 2 maçını oynayan yeni oyuncu kayadan seker, patlamaz
            // korunuyorsa kayadan dışarı itilir, kayayı teğet geçecek yöne döner
            p.x = rk[0] + dx / d * (rk[2] + pr * 0.6 + 0.05); p.z = rk[1] + dz / d * (rk[2] + pr * 0.6 + 0.05);
            if (Math.cos(p.h) * dx + Math.sin(p.h) * dz < 0) { const a = Math.atan2(dz, dx); p.h = p.ta = wrapA(a + (wrapA(p.h - a) > 0 ? Math.PI / 2 : -Math.PI / 2)); }
          } else {
            const wasKing = this.crown === p.id; this.burst(p, 0.6);
            events.push({ k: 'rko', who: p.id, king: wasKing, x: r2(p.x), z: r2(p.z) }); this.kill(p); continue;
          }
        }
      }
      let fell = Math.hypot(p.x, p.z) > this.R + pr * 0.15;
      if (!fell && mode === 'jelly') { const ti = tileAt(p.x, p.z); fell = ti < 0 || this.tv[ti] === -1; }
      if (fell && mode === 'island' && this.useShield(p, events)) {
        // kalkan kenardan düşmeyi de affeder: içeri geri it, merkeze döndür
        const d = Math.hypot(p.x, p.z) || 1, k = (this.R - 1.2) / d; p.x *= k; p.z *= k;
        p.h = p.ta = Math.atan2(-p.z, -p.x); p.kx = Math.cos(p.h) * 5; p.kz = Math.sin(p.h) * 5; fell = false;
      }
      if (fell) {
        p.alive = false; p.fallT = 0; p.vy = 1.5; p.falls++;
        if (mode === 'island') { p.lost = { len: p.len || 0, at: Date.now() }; this.burst(p, 0.5); p.segs = []; }
        const killer = p.lastHit != null ? this.players.get(p.lastHit) : null;
        let n = 0; const wasKing = this.crown === p.id && mode === 'island';
        if (killer && killer !== p && playing) {
          killer.ko++;
          n = this.award(killer, mode === 'island' ? (wasKing ? PTS.crownKo : PTS.ko) : PTS.koMini);
        }
        if (mode === 'jelly' && playing) p.out = true;   // Jöle Yağmuru: düşen elenir
        if (mode === 'island') { p.buf = {}; this.markOut(p); this.died(p); }
        if (E.holder === p.id) { E.holder = null; E.x = 0; E.z = 0; E.vx = E.vz = 0; events.push({ k: 'ereset' }); }
        events.push({ k: 'ko', who: p.id, by: killer ? killer.id : null, n, king: wasKing, out: !!p.out, ln: p.lost ? p.lost.len : 0 });
      }
    }

    /* ---------------- dev ada: güçlendirmeler, yeniden doğma kapanışı, sona kalan ---------------- */
    if (this.big && playing) {
      this.puT -= dt;
      const want = Math.round(this.R * this.R * 0.0035);
      if (this.pus.length < want && this.puT <= 0) { this.spawnPu(); this.puT = rnd(3, 6); }
      if (this.giftT == null) this.giftT = +process.env.ISL_GIFT || rnd(20, 35);
      this.giftT -= dt;
      if (this.giftT <= 0) { this.giftT = rnd(35, 55); if (!this.pus.some(q => q.ty === 'gift')) { this.spawnPu('gift'); events.push({ k: 'giftin' }); } }
      if (this.pus.length) { const n0 = this.pus.length; this.pus = this.pus.filter(q => Math.hypot(q.x, q.z) < Math.min(this.R, this.Z + 2) - 0.8); if (this.pus.length !== n0) this.puDirty = true; }
      // Şeker yağmuru: arada bir adanın bir köşesine bol altın yem yağar, herkes oraya koşar
      if (this.feastT == null) this.feastT = +process.env.ISL_FEAST || rnd(45, 70);
      this.feastT -= dt;
      if (this.feastT <= 0 && !this.feast) {
        const a = rnd(0, Math.PI * 2), d = rnd(0.15, 0.62) * this.R;
        this.feast = { x: Math.cos(a) * d, z: Math.sin(a) * d, t: 5 }; this.feastT = rnd(80, 120);
        events.push({ k: 'feast', x: r2(this.feast.x), z: r2(this.feast.z), in: 5 }); this.feastAt = { x: this.feast.x, z: this.feast.z, t: Date.now() };
      }
      if (this.feast) {
        this.feast.t -= dt;
        if (this.feast.t <= 0) {
          const F = this.feast; this.feast = null;
          for (let i = 0; i < 46; i++) {
            const a = rnd(0, Math.PI * 2), d = Math.sqrt(Math.random()) * 5.5, x = F.x + Math.cos(a) * d, z = F.z + Math.sin(a) * d;
            if (Math.hypot(x, z) < this.R - 0.6) this.bubbles.push({ id: this.bubbleId++, x, z, big: false, pel: true, fe: true, v: 2.5, own: -1, ot: 0, life: 45 });
          }
          events.push({ k: 'feastgo', x: r2(F.x), z: r2(F.z) });
        }
      }
      if (this.arena) this.arStep(list, events, dt);
      // zehirli sis: dışında kalanın treni (canı) yavaş yavaş erir, biterse patlar
      if (this.kind === 'timed' && this.Z < this.R0 - 0.01) {
        for (const p of list) {
          if (!p.alive || p.spawnT > 0) continue;
          const d = Math.hypot(p.x, p.z);
          if (d > this.Z) {
            p.len -= dt * (1.6 + p.len * 0.05); p.m = lenMass(Math.max(1, p.len)); p.gasT = (p.gasT || 0) + dt;
            if (p.len < 3) { this.burst(p, 0.4); events.push({ k: 'gasko', who: p.id, x: r2(p.x), z: r2(p.z) }); this.kill(p); }
          } else p.gasT = 0;
        }
        // bot sisten kaçar (botThink zaten merkeze yönelmeyi bilmez)
        for (const p of list) if (p.bot && p.alive && Math.hypot(p.x, p.z) > this.Z - 3) { p.gasFlee = 1; } else p.gasFlee = 0;
      }
      if (this.noRespawn()) {
        // arada yere ❤️ ekstra can düşer: alan bir kez daha doğabilir
        this.lifeT -= dt;
        if (this.lifeT <= 0) { this.lifeT = rnd(18, 28); if (this.pus.filter(q => q.ty === 'life').length < 2) this.spawnPu('life'); }
        if (!this.noRespSaid) { this.noRespSaid = true; events.push({ k: 'noresp' }); for (const p of list) if (!p.alive) this.markOut(p); }
        const left = list.filter(p => !p.out);
        if (list.length > 1 && left.length <= 1) {
          if (left[0]) { left[0].lastWin = true; events.push({ k: 'last', id: left[0].id, n: this.award(left[0], 300) }); }
          this.sendState(events); this.endRound(); return;
        }
        // bütün gerçek oyuncular elendiyse botların bitirmesini bekletme
        if (this.humans() > 0 && !left.some(p => !p.bot)) { this.sendState(events); this.endRound(); return; }
      }
    }

    /* ---------------- mini oyun kuralları ---------------- */
    if (playing && mode === 'paint') {
      for (const p of list) if (p.alive) this.paintAround(p.x, p.z, radiusOf(p.m) * 0.85 + 0.25, p);
      for (const p of list) p.score = this.paint.get(p.id) || 0;
    }
    if (playing && mode === 'egg') {
      if (E.holder != null) {
        const h = this.players.get(E.holder);
        if (!h || !h.alive) { E.holder = null; E.x = E.z = 0; }
        else {
          E.x = h.x; E.z = h.z; E.acc += dt;
          while (E.acc >= 0.25) { E.acc -= 0.25; this.award(h, 1); }
        }
      } else {
        E.x += E.vx * dt; E.z += E.vz * dt; const dr = Math.exp(-4 * dt); E.vx *= dr; E.vz *= dr;
        const d = Math.hypot(E.x, E.z), lim = this.R - 1.5;
        if (d > lim) { E.x *= lim / d; E.z *= lim / d; E.vx = -E.vx * .5; E.vz = -E.vz * .5; }
        for (const p of list) {
          if (!p.alive || p.eggCd > 0 || p.spawnT > 0) continue;
          if (Math.hypot(p.x - E.x, p.z - E.z) < radiusOf(p.m) + 0.5) { E.holder = p.id; E.acc = 0; events.push({ k: 'egot', id: p.id }); break; }
        }
      }
    }
    if (playing && mode === 'jelly') {
      const el = this.time - this.t;
      this.jellyT -= dt;
      if (this.jellyT <= 0) {
        this.jellyT = 1.5 + (0.6 - 1.5) * clamp(el / this.time, 0, 1);
        const n = el > this.time * 0.55 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          let x = 0, z = 0;
          const alive = list.filter(p => p.alive && !p.out);
          if (alive.length && Math.random() < 0.5) { const p = pick(alive); x = p.x + rnd(-1.5, 1.5); z = p.z + rnd(-1.5, 1.5); }
          else for (let tr = 0; tr < 20; tr++) { const i = (Math.random() * TILES.length) | 0; if (this.tv[i] === 0) { x = TILES[i].x; z = TILES[i].z; break; } }
          this.jellies.push({ id: this.jid++, x, z, t: JELLY_WARN });
        }
      }
      for (let k = this.jellies.length - 1; k >= 0; k--) {
        const J = this.jellies[k]; J.t -= dt;
        if (J.t > 0) continue;
        this.jellies.splice(k, 1);
        for (let i = 0; i < TILES.length; i++) {
          if (this.tv[i] === -1) continue;
          if (Math.hypot(TILES[i].x - J.x, TILES[i].z - J.z) < JELLY_R) { this.tv[i] = -1; this.tc.push([i, -1]); }
        }
        for (const p of list) {
          if (!p.alive) continue;
          const dx = p.x - J.x, dz = p.z - J.z, d = Math.hypot(dx, dz) || 0.01;
          if (d > JELLY_PUSH + radiusOf(p.m)) continue;
          const imp = 6 + 10 * (1 - d / (JELLY_PUSH + radiusOf(p.m)));
          p.vx += dx / d * imp; p.vz += dz / d * imp;
        }
        this.bubbles = this.bubbles.filter(b => Math.hypot(b.x - J.x, b.z - J.z) > JELLY_R);
        events.push({ k: 'jl', x: r2(J.x), z: r2(J.z) });
      }
      // hayatta kalan her saniye +2
      this.survive += dt;
      while (this.survive >= 1) { this.survive -= 1; for (const p of list) if (p.alive && !p.out) this.award(p, 2); }
      const left = list.filter(p => !p.out);
      const humansLeft = left.filter(p => !p.bot).length;
      if (list.length > 1 && left.length <= 1) {
        if (left[0]) events.push({ k: 'last', id: left[0].id, n: this.award(left[0], 50) });
        this.sendState(events); this.endRound(); return;
      }
      if (this.humans() > 0 && humansLeft === 0) { this.sendState(events); this.endRound(); return; }
    }
    if (playing && mode === 'balloon') {
      B.cd = Math.max(0, B.cd - dt);
      if (B.holder == null) {
        B.wait -= dt;
        if (B.wait <= 0) {
          const c = list.filter(p => p.alive && p.spawnT <= 0);
          if (c.length) { const h = pick(c); B.holder = h.id; B.fuse0 = B.fuse = rnd(11, 17); B.cd = 0.8; events.push({ k: 'bgot', id: h.id }); }
        }
      } else {
        let h = this.players.get(B.holder);
        if (!h || !h.alive) {
          const c = list.filter(p => p.alive && p !== h);
          if (c.length) { h = pick(c); B.holder = h.id; B.cd = 0.8; events.push({ k: 'bgot', id: h.id }); } else { B.holder = null; h = null; }
        }
        if (h) {
          B.fuse -= dt;
          if (B.fuse <= 0) {
            const loss = Math.min(h.score, 30); h.score -= loss;
            for (const o of list) {
              if (o === h || !o.alive) continue;
              const dx = o.x - h.x, dz = o.z - h.z, d = Math.hypot(dx, dz) || 0.01;
              if (d < 4.5) { const imp = 14 * (1 - d / 4.5) + 4; o.vx += dx / d * imp; o.vz += dz / d * imp; }
              this.award(o, 20);
            }
            h.vx *= 0.2; h.vz *= 0.2;
            events.push({ k: 'pop', id: h.id, x: r2(h.x), z: r2(h.z), n: -loss });
            B.holder = null; B.wait = 2.2;
          }
        }
      }
    }

    // platform küçüldükçe / taşlar kırıldıkça dışarıda kalan balonlar söner, yenileri gelir
    for (const b of this.bubbles) if (b.pel) { b.ot -= dt; b.life -= dt; }
    this.bubbles = this.bubbles.filter(b => Math.hypot(b.x, b.z) < this.R - (b.pel ? 0.3 : 0.6) && (!b.pel || b.life > 0));
    let pels = 0, normal = 0; for (const b of this.bubbles) b.pel ? pels++ : normal++;
    const pmax = this.big ? ISL.PELLET_MAX : SL.PELLET_MAX;
    if (pels > pmax) { let drop = pels - pmax; this.bubbles = this.bubbles.filter(b => !(b.pel && drop-- > 0)); }
    for (const want = this.bubbleWant(); normal < want; normal++) this.spawnBubble();

    // taç: o an en çok puanı olan Pof'ta
    let best = null;
    for (const p of list) if (p.score > 0 && (!best || p.score > best.score)) best = p;
    if (best && (this.crown == null || !this.players.has(this.crown) || best.score > this.players.get(this.crown).score)) {
      if (this.crown !== best.id) events.push({ k: 'crown', id: best.id });
      this.crown = best.id;
    }
    if (this.tick % SEND_EVERY === 0 || events.length) this.sendState(events);
  }

  /* ---------------- Arena sürpriz olayları ---------------- */
  arStep(list, events, dt) {
    const el = this.time - this.t, A = this.aev, lim = Math.min(this.R, this.Z || this.R);
    if (A && A.i < A.list.length && el >= A.at[A.i]) {
      const e = A.list[A.i++];
      events.push({ k: 'aev', e });
      if (e === 'meteor') { this.metN = MET.N; this.metT = 1.2; }
      else if (e === 'frenzy') this.fzT = 15;
      else if (e === 'giant') {
        for (let k = 0; k < 40; k++) { const a = rnd(0, Math.PI * 2), d = Math.sqrt(Math.random()) * (lim - 3), x = Math.cos(a) * d, z = Math.sin(a) * d; if (this.rockFree(x, z, 0.8)) this.bubbles.push({ id: this.bubbleId++, x, z, big: true }); }
      } else if (e === 'golden') {
        this.spawnPu('gold'); const g = this.pus[this.pus.length - 1]; if (g && g.ty === 'gold') { g.t = 28; g.h = rnd(0, Math.PI * 2); }
      }
    }
    // ☄️ meteorlar: önce yerde kırmızı uyarı halkası, sonra çarpar; altında kalan patlar
    if (this.metN > 0) {
      this.metT -= dt;
      if (this.metT <= 0) {
        this.metN--; this.metT = rnd(0.3, 0.65);
        const alive = list.filter(p => p.alive && !p.out && p.spawnT <= 0);
        let x, z;
        if (alive.length && Math.random() < 0.6) { const p = pick(alive); x = p.x + Math.cos(p.h) * rnd(2, 5) + rnd(-1.5, 1.5); z = p.z + Math.sin(p.h) * rnd(2, 5) + rnd(-1.5, 1.5); }
        else { const a = rnd(0, Math.PI * 2), d = Math.sqrt(Math.random()) * (lim - 3); x = Math.cos(a) * d; z = Math.sin(a) * d; }
        if (Math.hypot(x, z) < lim - 1) { this.mets.push({ x, z, t: MET.WARN }); events.push({ k: 'met', x: r2(x), z: r2(z), w: MET.WARN }); }
      }
    }
    for (let i = this.mets.length - 1; i >= 0; i--) {
      const M = this.mets[i]; M.t -= dt; if (M.t > 0) continue;
      this.mets.splice(i, 1);
      events.push({ k: 'mhit', x: r2(M.x), z: r2(M.z) });
      for (const p of list) {
        if (!p.alive || p.spawnT > 0) continue;
        if (Math.hypot(p.x - M.x, p.z - M.z) < MET.R + radiusOf(p.m) * 0.4) {
          if (this.useShield(p, events)) continue;
          const wasKing = this.crown === p.id; this.burst(p, 0.6);
          events.push({ k: 'mko', who: p.id, king: wasKing, x: r2(p.x), z: r2(p.z) }); this.kill(p);
        }
      }
      for (let k = 0; k < 10; k++) { const a = rnd(0, Math.PI * 2), d = rnd(0.5, MET.R + 1), x = M.x + Math.cos(a) * d, z = M.z + Math.sin(a) * d; if (Math.hypot(x, z) < this.R - 0.6) this.bubbles.push({ id: this.bubbleId++, x, z, big: false, pel: true, fe: true, v: 1.5, own: -1, ot: 0, life: 25 }); }
    }
    // ⚡ hız çılgınlığı
    if (this.fzT > 0) { this.fzT -= dt; if (this.fzT <= 0) events.push({ k: 'aevend', e: 'frenzy' }); }
    // ⭐ Altın Pof: en yakın oyuncudan kaçar, normal hızdan biraz hızlı (turboyla yakalanır)
    const g = this.pus.find(q => q.ty === 'gold');
    if (g) {
      g.t -= dt;
      if (g.t <= 0) { this.pus.splice(this.pus.indexOf(g), 1); this.puDirty = true; events.push({ k: 'goldgone', x: r2(g.x), z: r2(g.z) }); }
      else {
        let near = null, nd = 11;
        for (const p of list) if (p.alive && p.spawnT <= 0) { const d = Math.hypot(p.x - g.x, p.z - g.z); if (d < nd) { nd = d; near = p; } }
        let ta = near ? Math.atan2(g.z - near.z, g.x - near.x) : g.h + Math.sin(el * 1.3) * 0.6;
        const d0 = Math.hypot(g.x, g.z); if (d0 > lim - 6) ta = Math.atan2(-g.z, -g.x) + rnd(-0.5, 0.5);   // kenara sıkışmasın
        g.h = wrapA(g.h + clamp(wrapA(ta - g.h), -3.2 * dt, 3.2 * dt));
        const sp = near ? 4.5 : 2.2; g.x += Math.cos(g.h) * sp * dt; g.z += Math.sin(g.h) * sp * dt;
        if (this.rocks) for (const r of this.rocks) { const dx = g.x - r[0], dz = g.z - r[1], d = Math.hypot(dx, dz) || 1; if (d < r[2] + 0.9) { g.x = r[0] + dx / d * (r[2] + 0.9); g.z = r[1] + dz / d * (r[2] + 0.9); g.h = wrapA(g.h + 0.8); } }
        if (this.tick % 3 === 0) this.puDirty = true;
      }
    }
  }
  sendState(events) {
    const p = [];
    for (const q of this.players.values()) p.push([q.id, r2(q.x), r2(q.z), r2(q.alive ? 0 : Math.max(-80, q.y)), r2(q.m), r2(q.vx), r2(q.vz), q.ko, q.alive ? (q.spawnT > 0 ? 2 : 1) : 0, r2(q.cd), q.score, q.out ? 1 : 0, q.boost ? 1 : 0, r2(q.en ?? 1), q.alive && this.mode === 'island' ? q.segs.length : 0, r2(q.h || 0), this.mode === 'island' ? Math.round(q.len || 0) : 0, q.alive && q.buf ? PU_TYPES.reduce((m, k) => m | (q.buf[k] > 0 ? PU_BIT[k] : 0), 0) : 0]);
    // baloncuklar: her mesajda tam liste yerine sadece eklenen/silinenler (ağ yükü ~%70 azalır);
    // tam liste 2 saniyede bir ve yeni biri katıldığında gider
    const row = x => x.pel ? [x.id, r2(x.x), r2(x.z), 2, x.own, Math.round(x.v * 10)] : [x.id, r2(x.x), r2(x.z), x.big ? 1 : 0];
    const msg = { t: 's', tk: this.tick, ph: this.phase, mo: this.mode, tm: this.endless ? -1 : r2(this.t), R: r2(this.R), R0: r2(this.R0), Z: this.big && this.kind === 'timed' && this.Z < this.R0 ? r2(this.Z) : undefined, cr: this.crown, ts: this.team ? this.teamScores() : undefined, p, ev: events.length ? events : undefined };
    if (this.big && (this.puDirty || this.tick % 30 === 0)) { msg.pu = this.pus.map(q => [q.id, r2(q.x), r2(q.z), PU_ALL.indexOf(q.ty)]); this.puDirty = false; }
    if (this.big) return this.sendNear(msg, row);
    const ids = new Set();
    for (const x of this.bubbles) ids.add(x.id);
    if (this.fullB || !this.prevB || this.tick % 60 === 0) { msg.b = this.bubbles.map(row); this.fullB = false; }
    else {
      const ba = [], br = [];
      for (const x of this.bubbles) if (!this.prevB.has(x.id)) ba.push(row(x));
      for (const id of this.prevB) if (!ids.has(id)) br.push(id);
      if (ba.length) msg.ba = ba; if (br.length) msg.br = br;
    }
    this.prevB = ids;
    if (this.mode === 'egg') msg.eg = [r2(this.egg.x), r2(this.egg.z), this.egg.holder || 0];
    if (this.mode === 'balloon') msg.bl = [this.bl.holder || 0, r2(clamp(1 - this.bl.fuse / this.bl.fuse0, 0, 1))];
    if (this.mode === 'jelly') msg.jl = this.jellies.map(j => [j.id, r2(j.x), r2(j.z), r2(j.t)]);
    if (this.tc.length) msg.tc = this.tc;
    if ((this.mode === 'paint' || this.mode === 'jelly') && this.tick % 30 === 0) msg.tv = this.tv;
    this.broadcast(msg);
  }

  // Büyük ada: herkese bütün adadaki yüzlerce yemi göndermek yerine sadece ekranında görebileceği
  // kadar yakındakileri gönder (her oyuncu için ayrı liste; ağ yükü çok azalır)
  sendNear(msg, row) {
    // uzaktaki Pof'ların satırı 3 adımda bir gider (ekranda değiller; mini harita ve sıralama için yeterli)
    const rows = msg.p.map(r => JSON.stringify(r)), list = [...this.players.values()];
    delete msg.p;
    const head = JSON.stringify(msg).slice(0, -1), every = this.tick % 3 === 0;
    for (const v of list) {
      if (!v.ws || v.ws.readyState !== 1) continue;
      const zoom = 1 + (radiusOf(v.m) - 0.7) * 0.35 + Math.min(0.6, (v.segs ? v.segs.length : 0) * 0.004);
      const VR = ISL.VIEW * zoom, cx = v.x, cz = v.z, ids = new Set(), extra = {};
      const near = [];
      for (let i = 0; i < list.length; i++) { const q = list[i]; if (every || q === v || (Math.abs(q.x - cx) < VR * 1.15 && Math.abs(q.z - cz) < VR * 1.15)) near.push(rows[i]); }
      for (const x of this.bubbles) if (Math.abs(x.x - cx) < VR && Math.abs(x.z - cz) < VR) ids.add(x.id);
      if (!v.vb || (this.tick + v.id * 7) % 90 === 0) extra.b = this.bubbles.filter(x => ids.has(x.id)).map(row);
      else {
        const ba = [], br = [];
        for (const x of this.bubbles) if (ids.has(x.id) && !v.vb.has(x.id)) ba.push(row(x));
        for (const id of v.vb) if (!ids.has(id)) br.push(id);
        if (ba.length) extra.ba = ba; if (br.length) extra.br = br;
      }
      v.vb = ids;
      const ex = JSON.stringify(extra);
      v.ws.send(head + ',"p":[' + near.join(',') + ']' + (ex.length > 2 ? ',' + ex.slice(1) : '}'));
    }
  }

  endRound() {
    this.phase = 'break'; this.t = BREAK_TIME;
    // Süreli dev ada: önce sona kalan, sonra en geç elenen; diğer modlarda puana göre
    const surv = p => this.kind === 'timed' ? (p.out ? p.outAt || 0 : 1e9) : 0;
    const res = [...this.players.values()]
      .sort((a, b) => surv(b) - surv(a) || b.score - a.score || b.ko - a.ko || a.falls - b.falls)
      .map((p, i) => ({ id: p.id, name: p.name, ko: p.ko, falls: p.falls, score: p.score, stars: [5, 3, 2][i] || 1, tm: p.tm }));
    let tw, ts;
    if (this.team) { ts = this.teamScores(); tw = ts[0] === ts[1] ? -1 : ts[0] > ts[1] ? 0 : 1; for (const r of res) r.stars = r.tm === tw ? 4 + (r.stars > 1 ? 1 : 0) : tw === -1 ? 2 : 1; }
    this.nextMode = this.computeNext();
    this.jellies = [];
    this.broadcast({ t: 'end', res, next: BREAK_TIME, mode: this.mode, nm: this.nextMode, tw, ts });
    if (this.arena) {
      // Kupa: sıraya göre. İlk 500 kupada kaybedilmez. Kupalar imzalı bilette (sunucu sırrı ile) tutulur, oyuncu elle değiştiremez.
      const n = res.length;
      res.forEach((r, i) => {
        const p = this.players.get(r.id); if (!p || p.bot || !p.ws || p.ws.readyState !== 1) return;
        const pr = p.prof || newProf();
        let d = i === 0 ? 10 : i === 1 ? 8 : i === 2 ? 6 : i < n / 2 ? 3 : pr.t < 500 ? 1 : -3;
        if (!this.isPublic && this.humans() < 2) d = Math.min(d, 2);   // tek başına özel odada kupa kasılmasın
        pr.t = Math.max(0, pr.t + d); pr.g++; if (i === 0) pr.w++; if (i < 3) pr.c = (pr.c || 0) + 1;
        pr.b = Math.max(pr.b || 0, pr.t);
        p.prof = pr;
        p.ws.send(JSON.stringify({ t: 'tr', d, rank: i + 1, prof: pr, tok: signProf(pr) }));
      });
    }
  }
}

/* ------------------------------------------------------------------ */
/* Botlar: oda boş kalmasın diye basit yapay oyuncular                  */
/* ------------------------------------------------------------------ */
function nearestOther(room, p, filter) {
  let best = null, bd = 1e9;
  for (const o of room.players.values()) {
    if (o === p || !o.alive || (filter && !filter(o))) continue;
    const d = Math.hypot(o.x - p.x, o.z - p.z);
    if (d < bd) { bd = d; best = o; }
  }
  return best ? { o: best, d: bd } : null;
}
// Ada Kapışması botu: önündeki trenlere ve kenara çarpmamak için en açık yönü seçer,
// yeme gider, kendinden kısa olanın önünü keser, uzun olandan kaçar.
function slBot(room, p) {
  const R = room.R, obs = [], rh = radiusOf(p.m);
  let target = null, tv = -1e9, threat = null, prey = null;
  for (const o of room.players.values()) {
    if (o === p || !o.alive || (room.team && o.tm === p.tm)) continue;
    const dh = Math.hypot(o.x - p.x, o.z - p.z);
    if (dh > 9) continue;
    for (const sg of o.segs) obs.push([sg[0], sg[1], o.sr + rh * 0.7 + 0.25]);
    obs.push([o.x, o.z, radiusOf(o.m) + rh + 0.3]);
  }
  if (room.rocks) for (const r of room.rocks) if (Math.hypot(r[0] - p.x, r[1] - p.z) < r[2] + 8) obs.push([r[0], r[1], r[2] + rh + 0.5]);
  for (const b of room.bubbles) {
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    if (d > 8 || (b.pel && b.own === p.id)) continue;
    const v = (b.pel ? b.v * 1.6 : b.big ? 5 : 1) / (d + 1.5);
    if (v > tv) { tv = v; target = [b.x, b.z]; }
  }
  if (room.feastAt && Date.now() - room.feastAt.t < 25000) { const F = room.feastAt, d = Math.hypot(F.x - p.x, F.z - p.z); if (d < 30 && d > 4) { const v = 2.2 / (d + 1.5) * 4; if (v > tv) { tv = v; target = [F.x, F.z]; } } }
  if (room.pus) for (const q of room.pus) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 10) { const v = 7 / (d + 1.5); if (v > tv) { tv = v; target = [q.x, q.z]; } } }
  if (prey && prey.d < 6 && Math.random() < 0.45) target = [prey.o.x + Math.cos(prey.o.h) * 1.2, prey.o.z + Math.sin(prey.o.h) * 1.2];
  if (p.gasFlee) target = [p.x * 0.3, p.z * 0.3];   // zehirli sisten içeri kaç
  else if (!threat && p.len > 24) {
    // kendinden kısa birinin önünü kesmeye çalış
    for (const o of room.players.values()) {
      if (o === p || !o.alive || o.len > p.len || (room.team && o.tm === p.tm)) continue;
      if (o.rk && Math.random() < 0.85) continue;   // yeni oyuncuya göz yum
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (d < 5 && Math.random() < 0.5 * (p.sk || 1)) { target = [o.x + Math.cos(o.h) * 3, o.z + Math.sin(o.h) * 3]; p.hunt = d < 3.5; break; }
    }
  }
  if (!target) target = [Math.cos(p.h + 0.4) * R * 0.4, Math.sin(p.h + 0.4) * R * 0.4];
  const ta = Math.atan2(target[1] - p.z, target[0] - p.x);
  let best = p.h, bs = -1e9;
  // acemi botlar daha az ileriyi görür ve ara sıra dalgınlaşır (insan gibi hata yapar)
  const sk = p.sk || 1, LOOK = sk > 0.75 ? [0.8, 1.6, 2.6, 3.8] : sk > 0.5 ? [0.8, 1.6, 2.6] : [0.8, 1.7];
  if (sk < 1 && Math.random() < (1 - sk) * 0.025 && Math.hypot(p.x, p.z) < R - 6) { p.daze = rnd(0.3, 0.8); }
  if (p.daze > 0) { p.daze -= 0.12; p.in.x = Math.cos(p.h + rnd(-0.3, 0.3)); p.in.z = Math.sin(p.h + rnd(-0.3, 0.3)); p.in.b = false; return; }
  for (let k = 0; k < 16; k++) {
    const a = p.h + (k / 16) * Math.PI * 2;
    let sc = Math.cos(wrapA(a - ta)) * 2 - Math.abs(wrapA(a - p.h)) * 0.35;
    if (threat) sc -= Math.cos(wrapA(a - Math.atan2(threat.o.z - p.z, threat.o.x - p.x))) * 2.5;
    for (const d of LOOK) {
      const qx = p.x + Math.cos(a) * d, qz = p.z + Math.sin(a) * d;
      if (Math.hypot(qx, qz) > R - 1) sc -= 9 / d;
      for (const o of obs) { const dx = o[0] - qx, dz = o[1] - qz; if (dx * dx + dz * dz < o[2] * o[2]) { sc -= 12 / d; break; } }
    }
    if (sc > bs) { bs = sc; best = a; }
  }
  p.in.x = Math.cos(best); p.in.z = Math.sin(best);
  p.in.b = p.len > 14 && ((threat && threat.d < 3) || (prey && prey.d < 3) || (p.hunt && Math.random() < 0.6));
  // yetenek: tehlikede ya da avın yakınında kullanır, bazen rastgele
  if (p.cd <= 0 && ((threat && threat.d < 2.5 && Math.random() < 0.25) || (prey && prey.d < 3 && Math.random() < 0.08) || Math.random() < 0.004)) p.in.pof = true;
  p.hunt = false;
}
function botThink(room, p, dt) {
  if (!p.alive) return;
  p.think = (p.think || 0) - dt;
  if (p.think > 0) return;
  p.think = rnd(0.15, 0.35);
  if (room.mode === 'island') { p.think = rnd(0.08, 0.16) + (1 - (p.sk || 1)) * 0.2; return slBot(room, p); }
  const d0 = Math.hypot(p.x, p.z), mode = room.mode;
  let tx = 0, tz = 0, done = false;
  const toward = (x, z) => { tx = x - p.x; tz = z - p.z; done = true; };
  const away = (x, z) => { tx = p.x - x; tz = p.z - z; done = true; };
  const near = nearestOther(room, p);
  // 1) kenara çok yakınsa merkeze dön
  if (d0 > room.R - 2.2) { tx = -p.x; tz = -p.z; done = true; }
  else if (mode === 'jelly') {
    // düşecek jöleden kaç, önü kırık taşsa yön değiştir
    for (const J of room.jellies) if (Math.hypot(J.x - p.x, J.z - p.z) < JELLY_PUSH + 1.2) { away(J.x, J.z); break; }
    if (!done) {
      let bb = null, bd = 1e9;
      for (const b of room.bubbles) { const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < bd && room.tileOk((b.x + p.x) / 2, (b.z + p.z) / 2)) { bd = d; bb = b; } }
      if (bb) toward(bb.x, bb.z); else toward(0, 0);
    }
    const l = Math.hypot(tx, tz) || 1;
    if (!room.tileOk(p.x + tx / l * 1.4, p.z + tz / l * 1.4)) {
      for (let k = 0; k < 8; k++) { const a = rnd(0, Math.PI * 2); if (room.tileOk(p.x + Math.cos(a) * 1.6, p.z + Math.sin(a) * 1.6)) { tx = Math.cos(a); tz = Math.sin(a); break; } }
    }
  } else if (mode === 'egg') {
    const E = room.egg;
    if (E.holder === p.id) { if (near && near.d < 6) away(near.o.x, near.o.z); else toward(rnd(-3, 3), rnd(-3, 3)); if (d0 > room.R * 0.6) { tx += -p.x * .3; tz += -p.z * .3; } }
    else if (E.holder == null) toward(E.x, E.z);
    else { const h = room.players.get(E.holder); if (h) { toward(h.x, h.z); if (p.m >= POF_MIN + 0.3 && Math.hypot(h.x - p.x, h.z - p.z) < radiusOf(p.m) + 2.4 && Math.random() < 0.4) p.in.pof = true; } }
  } else if (mode === 'balloon') {
    const B = room.bl;
    if (B.holder === p.id) { if (near) toward(near.o.x, near.o.z); }
    else if (B.holder != null) { const h = room.players.get(B.holder); if (h && Math.hypot(h.x - p.x, h.z - p.z) < 7) { away(h.x, h.z); tx += -p.x * .08; tz += -p.z * .08; } }
  } else if (mode === 'paint') {
    // kendine ait olmayan en yakın taşa git
    let bi = -1, bd = 1e9;
    for (let k = 0; k < 14; k++) {
      const i = (Math.random() * TILES.length) | 0, tl = TILES[i];
      if (room.tv[i] === p.id || tl.d > room.R - 2) continue;
      const d = Math.hypot(tl.x - p.x, tl.z - p.z) - (room.tv[i] > 0 ? 1.5 : 0);
      if (d < bd) { bd = d; bi = i; }
    }
    if (p.target == null || room.tv[p.target] === p.id || Math.random() < 0.15) p.target = bi;
    if (p.target >= 0) toward(TILES[p.target].x, TILES[p.target].z);
    if (near && near.d < radiusOf(p.m) + 2.2 && p.m >= POF_MIN + 0.3 && Math.random() < 0.3) p.in.pof = true;
  }
  if (!done) {
    // Ada Kapışması: kendinden küçük ve kenara yakın birini it, yoksa en yakın balona git
    let target = null, best = 1e9;
    for (const o of room.players.values()) {
      if (o === p || !o.alive || o.spawnT > 0) continue;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      const edge = room.R - Math.hypot(o.x, o.z);
      const score = d + edge * 1.5 - (p.m - o.m) * 2 - (o.id === room.crown ? 4 : 0);
      if (p.m > o.m * 0.9 && d < 7 && score < best) { best = score; target = o; }
    }
    if (target && mode === 'island' && Math.random() < 0.75) {
      // rakibi dışarı doğru itecek açıdan yaklaş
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
  const wob = mode === 'jelly' ? rnd(-0.15, 0.15) : rnd(-0.35, 0.35);
  p.in.x = tx / l + wob; p.in.z = tz / l - wob;
}

/* ------------------------------------------------------------------ */
/* Oyuncu ve bağlantı                                                   */
/* ------------------------------------------------------------------ */
// Kaba kelime filtresi (isim + sohbet; TR + EN; harf oyunlarına karşı sadeleştirerek bakar)
const BAD = ['amk', 'aq', 'amq', 'amcik', 'amına', 'amina', 'orospu', 'orsp', 'piç', 'pic', 'sik', 'sikerim', 'siktir', 'yarrak', 'yarak', 'göt', 'got', 'gavat', 'kahpe', 'pezevenk', 'ibne', 'puşt', 'pust', 'mal', 'salak', 'gerizekalı', 'aptal', 'oç', 'oc', 'ananı', 'anani', 'bok',
  'fuck', 'fck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'asshole', 'bastard', 'slut', 'whore', 'nigger', 'nigga', 'faggot', 'retard'];
const fold = w => w.toLocaleLowerCase('tr').replace(/[0@]/g, 'o').replace(/1|!/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5|\$/g, 's').replace(/7/g, 't').replace(/(.)\1+/g, '$1');
const BADF = new Set(BAD.map(fold));
const BADL = [...BADF].filter(b => b.length >= 4);
function maskBad(txt) {
  return txt.split(' ').map(w => { const f = fold(w.replace(/[^\p{L}\p{N}@$!]/gu, '')); return f && (BADF.has(f) || BADL.some(b => f.startsWith(b))) ? '✿'.repeat(Math.min(5, w.length)) : w; }).join(' ');
}
// Sohbette link paylaşılamaz (çocukları dışarıdaki sitelere yönlendirmeye karşı)
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]{2,}\.(com|net|org|io|gg|me|ru|xyz|tk|ly|co|tr|app|link|site|online|shop|club)\b|discord|t\.me\/)/i;
function cleanName(s) {
  // HTML işaretleri, görünmez/yön değiştiren karakterler ve kaba kelimeler isimden atılır
  s = String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff<>"'`&]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
  if (!s) return 'Pof';
  return maskBad(s).trim() || 'Pof';
}
function newPlayer(o, ws, bot = false) {
  return {
    id: nextId++, ws, bot,
    name: cleanName(o.name),
    color: COLORS.includes(o.color) ? o.color : pick(COLORS),
    hat: HATS.includes(o.hat) ? o.hat : 'none',
    eyes: EYES.includes(o.eyes) ? o.eyes : 'round',
    skin: SKINS.includes(o.skin) ? o.skin : 'fur',
    ride: RIDES.includes(o.ride) ? o.ride : 'none',
    char: CHARS.includes(o.char) ? o.char : 'pof',
    in: { x: 0, z: 0, pof: false, b: false }, en: 1, ko: 0, falls: 0, score: 0,
    prof: bot ? null : readProf(o.tok),
    // sk: bilgisayar oyuncusunun ustalığı (0.4 acemi … 1 usta). Herkes aynı oynamasın, bazıları hata yapsın.
    // rk: ilk maçlarını oynayan yeni oyuncu; botlar onun önünü kesmeye pek çalışmaz (ilk maç keyifli geçsin)
    sk: bot ? (Math.random() < 0.3 ? rnd(0.35, 0.6) : rnd(0.6, 1)) : 1, rk: !bot && Number(o.rk) < 2,
  };
}
// aynı oyunu (aynı mod + aynı mini oyun listesi) seçenler aynı odada buluşur
function findPublicRoom(kind, pool) {
  const key = kind + ':' + pool.join(',');   // kind 'arena' kendi odalarında buluşur
  // gerçek oyuncular bir araya gelsin: uygun odalardan en kalabalık olanı seç
  let best = null;
  for (const r of rooms.values()) if (r.isPublic && r.key === key && r.humans() < (r.big ? ISL.SOFT : r.maxPlayers() - 2) && (!best || r.humans() > best.humans())) best = r;
  if (best) return best;
  const r = new Room(makeCode(), true, kind, pool); r.key = key; rooms.set(r.code, r); return r;
}

// 2026-11-30 ibrahim: Ada odaları hep açık dursun, giren direkt katılsın (boşken botlar oynar)
for (const k of ['arena', 'timed', 'endless', 'online', 'team']) { const r = findPublicRoom(k, []); r.keep = true; }
setTimeout(() => { for (const r of rooms.values()) if (r.keep) r.balanceBots(); }, 50);

/* ------------------------------------------------------------------ */
/* Web sunucusu: oyunun dosyalarını telefona gönderir                   */
/* ------------------------------------------------------------------ */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary' };
function serveFile(res, file) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(file);
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' || (ext === '.js' && !file.includes('vendor')) ? 'no-cache' : 'public, max-age=3600' });
    fs.createReadStream(file).pipe(res);
  });
}
/* ---------------- Promosyon kodları ----------------
   Kodlar Render'da PROMO_CODES ortam değişkeninde durur (GitHub'da görünmez):
     PROMO_CODES = YILBASI:50:2026-12-31, ARKADAS:20
   yani KOD:YILDIZ ya da KOD:YILDIZ:SON-GÜN (yıl-ay-gün), virgülle ayrılır. Büyük/küçük harf fark etmez.
   Bir cihaz aynı kodu bir kez kullanabilir (cihazda tutulur). Tahmin denemelerine karşı kişi başı deneme sınırı var. */
const crypto = require('crypto');
/* Oyuncu profili (kupa vb.): imzalı bilet. Sunucu bir sonuçtan sonra yeni bilet verir; oyuncu elle kupa ekleyemez.
   TOKEN_SECRET Render ortam değişkeninde durmalı (repo herkese açık). */
const TOK_KEY = process.env.TOKEN_SECRET || 'yerel-deneme-sirri';
if (!process.env.TOKEN_SECRET) console.warn('UYARI: TOKEN_SECRET yok, kupalar deneme sırrıyla imzalanıyor');
const newProf = () => ({ t: 0, g: 0, w: 0, c: 0, b: 0 });
const b64u = b => Buffer.from(b).toString('base64url');
function signProf(pr) { const body = b64u(JSON.stringify(pr)); return body + '.' + crypto.createHmac('sha256', TOK_KEY).update(body).digest('base64url').slice(0, 32); }
function readProf(tok) {
  try {
    const [body, sig] = String(tok || '').split('.'); if (!body || !sig || body.length > 400) return newProf();
    const good = crypto.createHmac('sha256', TOK_KEY).update(body).digest('base64url').slice(0, 32);
    if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return newProf();
    const o = JSON.parse(Buffer.from(body, 'base64url').toString()), pr = newProf();
    for (const k in pr) pr[k] = Math.max(0, Math.min(1e6, Math.floor(+o[k] || 0)));
    return pr;
  } catch { return newProf(); }
}
const TRMAP = { 'Ğ': 'G', 'Ü': 'U', 'Ş': 'S', 'İ': 'I', 'Ö': 'O', 'Ç': 'C' };
const normCode = c => String(c || '').toUpperCase().replace(/[ĞÜŞİÖÇ]/g, x => TRMAP[x]).replace(/[^A-Z0-9]/g, '').slice(0, 24);
// başlangıç kodu (POFUDUK7Q, 100 ⭐): depoda sadece özeti durur
const PROMO_HASHED = { '604cfefc5ebcf1983c4a0f4e83fb2d118a7079c61bc361b0ca4d75ac6410949c': { stars: 100, until: null },
  // geliştirici kodu (sadece ibrahim'de): bütün kilitleri açar; kodun kendisi depoda yok
  'd13fb6a1a10dec88289f418c044696d271a91647682e114fcb2c831e086b41f1': { stars: 0, until: null, dev: true } };
function promoList() {
  const m = new Map();
  for (const part of String(process.env.PROMO_CODES || '').split(/[,\n;]+/)) {
    const [c, n, d] = part.split(':').map(x => x.trim());
    const code = normCode(c), stars = Math.round(+n);
    if (!code || !(stars > 0 && stars <= 100000)) continue;
    const until = d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + 'T23:59:59+03:00').getTime() : null;
    m.set(code, { stars, until });
  }
  return m;
}
const promoTries = new Map();
function checkPromo(raw, ip) {
  const now = Date.now(), t = promoTries.get(ip) || { n: 0, t: now };
  if (now - t.t > 10 * 60 * 1000) { t.n = 0; t.t = now; }
  if (++t.n > 10) { promoTries.set(ip, t); return { err: 'many' }; }
  promoTries.set(ip, t);
  if (promoTries.size > 5000) promoTries.clear();
  const code = normCode(raw); if (code.length < 3) return { err: 'bad' };
  const p = promoList().get(code) || PROMO_HASHED[crypto.createHash('sha256').update(code).digest('hex')];
  if (!p) return { err: 'bad' };
  if (p.until && now > p.until) return { err: 'old' };
  return { ok: true, code, stars: p.stars, dev: !!p.dev };
}
// Firebase web uygulaması ayarı (konsoldaki firebaseConfig); boşsa Google girişi gizli kalır
const FIREBASE_WEB = {
  apiKey: "AIzaSyDXoh6pNpihx7TubwYmjsqdPMX1fr4aXcA",
  authDomain: "pofuduk-arena.firebaseapp.com",
  projectId: "pofuduk-arena",
  storageBucket: "pofuduk-arena.firebasestorage.app",
  messagingSenderId: "469745721385",
  appId: "1:469745721385:web:084b408e7682e4d553bc38",
  measurementId: "G-QQVZBEKNK8"
};
// Güvenlik başlıkları: tarayıcıya "dosya türünü tahmin etme, kamerayı/mikrofonu isteme, sadece https kullan" der.
// Oyun CrazyGames gibi portallarda çerçeve içinde açıldığı için çerçeveye koymayı yasaklamıyoruz.
const SEC_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Strict-Transport-Security': 'max-age=15552000',
  'Content-Security-Policy': "object-src 'none'; base-uri 'self'",
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
};
const ipOf = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const server = http.createServer((req, res) => {
  for (const k in SEC_HEADERS) res.setHeader(k, SEC_HEADERS[k]);
  let url; try { url = decodeURIComponent((req.url || '/').split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  if (url.includes('\0')) { res.writeHead(400); return res.end(); }
  if (url === '/health') { res.writeHead(200); return res.end('ok'); }
  if (analytics.handle(req, res, url, new URLSearchParams((req.url || '').split('?')[1] || ''), ipOf(req), { token: !!process.env.TOKEN_SECRET, panel: !!process.env.PANEL_KEY, promo: !!process.env.PROMO_CODES })) return;   // oyuncu analitiği: /ev ve /panel
  if (url === '/stats') {
    // şu an kaç gerçek kişi oynuyor (ana ekran ve oyun seçme ekranı için)
    const c = { arena: 0, timed: 0, endless: 0, online: 0, mini: 0, war: war.humanCount(), race: race.humanCount() };
    const pl = {};
    for (const r of rooms.values()) { const k = r.arena ? 'arena' : r.kind; c[k] = (c[k] || 0) + r.humans(); pl[k] = (pl[k] || 0) + r.players.size; }
    pl.race = race.playerCount(); pl.war = c.war; c.pl = pl;
    c.total = c.arena + c.timed + c.endless + c.online + (c.team || 0) + c.mini + c.war + c.race;
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
    return res.end(JSON.stringify(c));
  }
  if (url === '/config') {
    // Google girişi (Firebase) ayarları: FIREBASE_CONFIG ortam değişkeni ya da aşağıdaki sabit. Bu bilgiler gizli değildir.
    let fb = FIREBASE_WEB; try { if (process.env.FIREBASE_CONFIG) fb = JSON.parse(process.env.FIREBASE_CONFIG); } catch {}
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
    return res.end(JSON.stringify({ firebase: fb && fb.apiKey ? fb : null }));
  }
  if (url === '/promo' && req.method === 'POST') {
    let body = '';
    req.on('data', d => { body += d; if (body.length > 300) req.destroy(); });
    req.on('end', () => {
      let code = ''; try { code = JSON.parse(body).code; } catch {}
      const ip = ipOf(req);
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(checkPromo(code, ip)));
    });
    return;
  }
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

/* Arkadaşlar: her cihazın gizli anahtarından (key) kısa bir oyuncu ID'si türetilir.
   Kalıcı kayıt yok: kim çevrimiçi, hangi odada, kimi izliyor — hepsi bellekte. Arkadaş listesi oyuncunun kendi cihazında (ve Google hesabında). */
const PID_A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const pidOf = key => { const h = crypto.createHash('sha256').update('pof:' + key).digest(); let o = ''; for (let i = 0; i < 6; i++) o += PID_A[h[i] % 32]; return o; };
const PRES = new Map();    // pid -> { socks:Set, name, room }
const WATCH = new Map();   // pid -> Set(ws) : bu oyuncuyu arkadaş listesinde tutan bağlantılar
const cleanLook = l => l && typeof l === 'object' ? { color: COLORS.includes(l.color) ? l.color : '#ff6b8b', char: CHARS.includes(l.char) ? l.char : 'pof',
  hat: HATS.includes(l.hat) ? l.hat : 'none', eyes: EYES.includes(l.eyes) ? l.eyes : 'round', skin: SKINS.includes(l.skin) ? l.skin : 'fur', ride: RIDES.includes(l.ride) ? l.ride : 'none' } : null;
// Parti sohbeti: kısa mesaj, hız sınırı, basit küfür filtresi (TR + EN; harf oyunlarına karşı sadeleştirerek bakar)
function cleanChat(txt) {
  const s = String(txt || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);
  return maskBad(s.split(' ').map(w => LINK.test(w) ? '🔗' : w).join(' '));
}
const presOf = pid => { const e = PRES.get(pid); return e && e.socks.size ? { pid, on: 1, name: e.name, room: e.room || null } : { pid, on: 0 }; };
const tellWatchers = pid => { const w = WATCH.get(pid); if (!w) return; const msg = JSON.stringify({ t: 'fu', ...presOf(pid) }); for (const x of w) if (x.readyState === 1) x.send(msg); };
function presMsg(ws, st, m) {
  if (typeof m.t !== 'string') return;
  if (m.t === 'hi' && !st.pid) {
    const key = String(m.key || ''); if (!/^[A-Za-z0-9]{16,40}$/.test(key)) return;
    st.pid = pidOf(key); st.name = cleanName(m.name);
    let e = PRES.get(st.pid); if (!e) PRES.set(st.pid, e = { socks: new Set(), name: st.name, room: null });
    e.socks.add(ws); e.name = st.name; e.look = cleanLook(m.look);
    const g = PGONE.get(st.pid); if (g) { clearTimeout(g); PGONE.delete(st.pid); }
    ws.send(JSON.stringify({ t: 'me', pid: st.pid }));
    for (const pt of PARTIES.values()) if (pt.members.includes(st.pid)) { e.party = pt.code; partyState(pt); partyLog(pt, st.pid); break; }
    presWatch(ws, st, m.fr); tellWatchers(st.pid);
  } else if (!st.pid) return;
  else if (m.t === 'fr') presWatch(ws, st, m.fr);
  else if (m.t[0] === 'p' && m.t.length <= 5) partyMsg(ws, st, m);
  else if (m.t === 'at') { const e = PRES.get(st.pid); if (e){ e.room = /^[A-Z]{4}$/.test(m.room || '') ? m.room : null; if (m.name) e.name = cleanName(m.name); if (m.look) e.look = cleanLook(m.look); tellWatchers(st.pid); const pt = e.party && PARTIES.get(e.party); if (pt) partyState(pt); } }
  else if (m.t === 'add' && /^[A-Z2-9]{6}$/.test(m.pid || '') && m.pid !== st.pid) {
    const e = PRES.get(m.pid); ws.send(JSON.stringify({ t: 'added', ...presOf(m.pid) }));
    if (e) for (const x of e.socks) x.send(JSON.stringify({ t: 'addedyou', pid: st.pid, name: (PRES.get(st.pid) || {}).name || st.name }));
  } else if (m.t === 'inv' && /^[A-Z2-9]{6}$/.test(m.to || '') && /^[A-Z]{4}$/.test(m.room || '')) {
    const now = Date.now(); st.invs = (st.invs || []).filter(x => now - x < 60000); if (st.invs.length >= 12) return; st.invs.push(now);
    const e = PRES.get(m.to); if (!e || !e.socks.size) { ws.send(JSON.stringify({ t: 'invfail', to: m.to })); return; }
    for (const x of e.socks) x.send(JSON.stringify({ t: 'inv', from: st.pid, name: (PRES.get(st.pid) || {}).name || st.name, room: m.room, party: m.party ? 1 : 0 }));
    ws.send(JSON.stringify({ t: 'invok', to: m.to }));
  }
}
/* Parti: ana menüde kurulan arkadaş grubu (en fazla 10). Lider oyunu seçer, herkes aynı odaya birlikte girer. */
const PSEL = ['arena', 'timed', 'endless', 'online', 'paint', 'egg', 'jelly', 'balloon', 'mix', 'war', 'zen'];
const PARTY_MAX = 10, PARTIES = new Map(), PGONE = new Map();
function partyCode() { const A = 'ABCDEFGHJKLMNPRSTUVYZ'; let c; do { c = Array.from({ length: 4 }, () => pick(A)).join(''); } while (PARTIES.has(c) || rooms.has(c)); return c; }
function partySend(pt, msg) { const j = JSON.stringify(msg); for (const pid of pt.members) { const e = PRES.get(pid); if (e) for (const x of e.socks) if (x.readyState === 1) x.send(j); } }
function partyLog(pt, pid) { const e = PRES.get(pid); if (e && pt.log) for (const x of e.socks) x.send(JSON.stringify({ t: 'pmlog', list: pt.log })); }
function partyState(pt) {
  partySend(pt, { t: 'party', code: pt.code, leader: pt.leader, sel: pt.sel || null, max: PARTY_MAX, members: pt.members.map(pid => { const e = PRES.get(pid); return { pid, name: e ? e.name : '…', look: e ? e.look : null, on: e && e.socks.size ? 1 : 0 }; }) });
}
function partyLeave(pid, quiet) {
  const e = PRES.get(pid), code = e ? e.party : null; let pt = code && PARTIES.get(code);
  if (!pt) for (const x of PARTIES.values()) if (x.members.includes(pid)) { pt = x; break; }
  if (!pt) return;
  pt.members = pt.members.filter(x => x !== pid); if (e) e.party = null;
  if (!pt.members.length) { PARTIES.delete(pt.code); return; }
  if (pt.leader === pid) pt.leader = pt.members[0];
  partyState(pt);
}
function partyGo(pt, m) {
  if (rooms.size >= ROOMS_MAX) return;
  const n = pt.members.length; let code, war = false;
  if (m.game === 'war') { code = war_.createPrivate(); war = true; }
  else {
    const kind = KINDS.includes(m.kind) ? m.kind : 'mini';
    let pool = Array.isArray(m.pool) ? MINI.filter(k => m.pool.includes(k)) : MINI.slice(); if (!pool.length) pool = MINI.slice();
    let room = null;
    if (kind === 'online') { for (const r of rooms.values()) if (r.isPublic && r.kind === 'online' && r.humans() + n <= ISL.SOFT && (!room || r.humans() > room.humans())) room = r;
      if (!room) { room = new Room(makeCode(), true, 'online', []); room.key = 'online:'; rooms.set(room.code, room); } }
    else { room = new Room(makeCode(), false, kind, kind === 'mini' ? pool : MINI); rooms.set(room.code, room); room.partyHold = Date.now(); }
    code = room.code;
  }
  // lider önce girer (oda sahibi o olur), diğerleri hemen ardından
  const go = pid => { const e = PRES.get(pid); if (e) for (const x of e.socks) if (x.readyState === 1) x.send(JSON.stringify({ t: 'pgo', room: code, war, by: pt.leader })); };
  go(pt.leader); setTimeout(() => pt.members.forEach(pid => pid !== pt.leader && go(pid)), 900);
}
function partyMsg(ws, st, m) {
  const e = PRES.get(st.pid); if (!e) return;
  if (m.t === 'pc') { partyLeave(st.pid); const pt = { code: partyCode(), leader: st.pid, members: [st.pid] }; PARTIES.set(pt.code, pt); e.party = pt.code; partyState(pt); }
  else if (m.t === 'pj') {
    const pt = PARTIES.get(String(m.code || '').toUpperCase());
    if (!pt) { ws.send(JSON.stringify({ t: 'pnone', code: m.code })); return; }
    if (pt.members.includes(st.pid)) { e.party = pt.code; partyState(pt); return; }
    if (pt.members.length >= PARTY_MAX) { ws.send(JSON.stringify({ t: 'pfull' })); return; }
    partyLeave(st.pid); pt.members.push(st.pid); e.party = pt.code; partyState(pt); partyLog(pt, st.pid);
  }
  else if (m.t === 'pl') { partyLeave(st.pid); ws.send(JSON.stringify({ t: 'party', code: null })); }
  else if (m.t === 'pm') {
    const pt = e.party && PARTIES.get(e.party); if (!pt) return;
    const now = Date.now(); st.pms = (st.pms || []).filter(x => now - x < 10000); if (st.pms.length >= 5) { ws.send(JSON.stringify({ t: 'pmslow' })); return; } st.pms.push(now);
    const txt = cleanChat(m.txt); if (!txt) return;
    if (txt === st.lastPm && now - (st.lastPmAt || 0) < 8000) return; st.lastPm = txt; st.lastPmAt = now;
    const msg = { t: 'pm', pid: st.pid, name: e.name, txt, ts: now }; (pt.log = pt.log || []).push(msg); if (pt.log.length > 30) pt.log.shift(); partySend(pt, msg);
  }
  else if (m.t === 'pdn') {   // ana menüde dans: partideki herkes görür
    const pt = e.party && PARTIES.get(e.party); if (!pt) return;
    const now = Date.now(); if (now - (st.dnAt || 0) < 700) return; st.dnAt = now;
    const d = typeof m.d === 'string' && /^[a-z]{2,10}$/.test(m.d) ? m.d : null; partySend(pt, { t: 'pdn', pid: st.pid, d });
  }
  else { const pt = e.party && PARTIES.get(e.party); if (!pt || pt.leader !== st.pid) return;
    if (m.t === 'psel' && PSEL.includes(m.g)) { pt.sel = m.g; partyState(pt); return; }
    if (m.t === 'plead' && pt.members.includes(m.pid)) { pt.leader = m.pid; partyState(pt); }
    else if (m.t === 'pkick' && m.pid !== st.pid && pt.members.includes(m.pid)) { const k = PRES.get(m.pid); partyLeave(m.pid); if (k) for (const x of k.socks) x.send(JSON.stringify({ t: 'party', code: null, kicked: 1 })); }
    else if (m.t === 'pgo') { const now = Date.now(); if (now - (pt.goAt || 0) < 3000) return; pt.goAt = now; partyGo(pt, m); } }
}
function presWatch(ws, st, fr) {
  for (const pid of st.watch || []) { const w = WATCH.get(pid); if (w){ w.delete(ws); if (!w.size) WATCH.delete(pid); } }
  st.watch = (Array.isArray(fr) ? fr : []).filter(x => /^[A-Z2-9]{6}$/.test(x)).slice(0, 100);
  for (const pid of st.watch) { let w = WATCH.get(pid); if (!w) WATCH.set(pid, w = new Set()); w.add(ws); }
  ws.send(JSON.stringify({ t: 'frs', list: st.watch.map(presOf) }));
}
function presClose(ws, st) {
  presWatch(ws, st, []);
  if (!st.pid) return; const e = PRES.get(st.pid); if (!e) return;
  e.socks.delete(ws);
  if (!e.socks.size) {
    // sayfa yenilenirken (oyuna giriş/çıkış, yeniden bağlanma) partiden hemen düşmesin: 20 sn bekle
    const pid = st.pid, pc = e.party;
    PGONE.set(pid, setTimeout(() => { PGONE.delete(pid); if (!PRES.has(pid) || !PRES.get(pid).socks.size) { const ee = PRES.get(pid) || { party: pc }; PRES.set(pid, ee); partyLeave(pid); PRES.delete(pid); tellWatchers(pid); } }, 20000));
    const pt = pc && PARTIES.get(pc); if (pt) partyState(pt);
  }
  tellWatchers(st.pid);
}
// Aynı internet adresinden en fazla bu kadar açık bağlantı (mobil hatlarda birçok kişi aynı adresi paylaşır, o yüzden cömert)
const IP_MAX = +process.env.IP_MAX || 60, ipConns = new Map();
const ROOMS_MAX = +process.env.ROOMS_MAX || 400;   // sunucuyu boş odalarla doldurmaya karşı üst sınır
wss.on('connection', (ws, req) => {
  const ip = ipOf(req), nIp = (ipConns.get(ip) || 0) + 1;
  if (nIp > IP_MAX) { ws.close(1008, 'too many'); return; }
  ipConns.set(ip, nIp);
  let me = null, room = null, msgs = 0, warS = null, pres = null, flood = 0;
  const rate = setInterval(() => { if (msgs > 80 && ++flood >= 5) ws.terminate(); else if (msgs <= 80) flood = 0; msgs = 0; }, 1000);
  ws.on('message', raw => {
    if (++msgs > 80) return; // saniyede 80'den fazla mesajı yok say (5 sn üst üste aşan bağlantı kapatılır)
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    if (warS) return warS.onMessage(m);
    if (pres || (m.t === 'hi' && !me)) { if (!pres) pres = {}; return presMsg(ws, pres, m); }
    if (m.t === 'join' && !me && m.game === 'war') { warS = war.attach(ws, m); return; }
    if (m.t === 'join' && !me && m.game === 'race') { warS = race.attach(ws, m); return; }
    if (m.t === 'join' && !me) {
      let code = String(m.room || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
      if (m.create && rooms.size >= ROOMS_MAX) { ws.send(JSON.stringify({ t: 'err', e: 'full' })); return; }
      if (m.create) {
        // yeniden bağlanma: sunucu yeniden başladıysa özel oda aynı kodla yeniden kurulur (davet linkleri bozulmasın)
        const want = String(m.want || '').toUpperCase(); const c = /^[A-Z]{4}$/.test(want) && !rooms.has(want) ? want : makeCode();
        const kind = KINDS.includes(m.kind) ? m.kind : 'mini';
        let pool = Array.isArray(m.pool) ? MINI.filter(k => m.pool.includes(k)) : MINI.slice(); if (!pool.length) pool = MINI.slice();
        room = new Room(c, false, kind === 'online' ? 'endless' : kind, kind === 'mini' ? pool : MINI);
        rooms.set(room.code, room);
      }
      else if (code) {
        room = rooms.get(code);
        if (!room) { ws.send(JSON.stringify({ t: 'err', e: 'noroom' })); return; }
        if (room.humans() >= room.maxPlayers()) { ws.send(JSON.stringify({ t: 'err', e: 'full' })); return; }
      } else {
        const kind = KINDS.includes(m.kind) ? m.kind : 'mini';
        let pool = Array.isArray(m.pool) ? MINI.filter(k => m.pool.includes(k)) : MINI.slice();
        if (!pool.length) pool = MINI.slice();
        room = findPublicRoom(kind, kind === 'mini' ? pool : []);
      }
      me = newPlayer(m, ws);
      if (!room.isPublic && room.host == null) room.host = me.id;
      ws.send(JSON.stringify({ t: 'welcome', id: me.id, code: room.code, pub: room.isPublic, phase: room.phase, time: room.endless ? -1 : room.t, mode: room.mode, host: room.host, pick: room.pick, tv: room.tv, kind: room.kind, ar: room.arena ? ARENA : undefined, R0: room.R0, rk: room.rocks || undefined, wd: room.arena ? room.wd : undefined }));
      room.addPlayer(me); room.balanceBots();
    } else if (m.t === 'in' && me) {
      me.in.x = clamp(+m.x || 0, -1, 1); me.in.z = clamp(+m.z || 0, -1, 1);
      if (m.p) me.in.pof = true;
      me.in.b = !!m.b;
    } else if (m.t === 'rev' && me && room) { ws.send(JSON.stringify({ t: 'rev', ok: room.revive(me) })); }
    else if (m.t === 'emo' && me && room) room.emote(me, +m.i);
    else if (m.t === 'ping') ws.send(JSON.stringify({ t: 'pong', c: m.c }));
  });
  ws.on('close', () => {
    clearInterval(rate);
    { const n = (ipConns.get(ip) || 1) - 1; if (n > 0) ipConns.set(ip, n); else ipConns.delete(ip); }
    if (warS) { warS.onClose(); return; }
    if (pres) { presClose(ws, pres); return; }
    if (me && room) {
      room.removePlayer(me.id); room.balanceBots();
      if (room.humans() === 0 && !room.keep) rooms.delete(room.code);
    }
  });
});

// oyun döngüsü (PROF=1 ile adım süresi ölçülür)
const PROF = process.env.PROF ? { n: 0, ms: 0 } : null;
if (PROF) process.on('SIGINT', () => process.exit(0));
let last = Date.now(), acc = 0;
setInterval(() => {
  const now = Date.now(); acc += (now - last) / 1000; last = now;
  if (acc > 0.25) acc = 0.25;
  while (acc >= TICK) {
    const t0 = process.hrtime.bigint();
    for (const r of rooms.values()) { if (r.keep && r.humans() === 0) continue; r.step(TICK); } war.stepAll(); race.stepAll(); acc -= TICK;
    if (PROF) { PROF.n++; PROF.ms += Number(process.hrtime.bigint() - t0) / 1e6; if (PROF.n === 300) { console.log('tick ms avg', (PROF.ms / PROF.n).toFixed(2)); PROF.n = 0; PROF.ms = 0; } }
  }
}, 1000 * TICK / 2);

// Parti için açılıp kimsenin gelmediği odaları temizle
setInterval(() => { const now = Date.now();
  for (const r of rooms.values()) if (r.partyHold && r.humans() === 0 && now - r.partyHold > 30000) rooms.delete(r.code);
  for (const r of war._test.rooms.values()) if (r.made && r.humans() === 0 && now - r.made > 30000) war._test.rooms.delete(r.code);
}, 10000);
// Bağlantı canlı tutma: 25 sn'de bir ping; cevap vermeyen (ölü) bağlantı kapatılır
setInterval(() => { for (const c of wss.clients) { if (c.alive === false) { c.terminate(); continue; } c.alive = false; try { c.ping(); } catch {} } }, 25000);
wss.on('connection', c => { c.alive = true; c.on('pong', () => { c.alive = true; }); });
// Beklenmeyen bir hata tüm oyuncuları düşürmesin: kaydet, sunucu çalışmaya devam etsin
process.on('uncaughtException', e => console.error('HATA (yakalandı):', e && e.stack || e));
process.on('unhandledRejection', e => console.error('HATA (promise):', e));
server.listen(PORT, () => console.log('Pofuduk Arena çalışıyor: http://localhost:' + PORT));
