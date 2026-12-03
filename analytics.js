// Basit, kendi sunucumuzda duran oyun analitiği.
// Oyun her oturumda kısa olaylar gönderir (POST /ev): açıldı, maça girdi, maç bitti, reklam izledi, hangi ekrandan çıktı…
// Kişisel bilgi yok: cihazda rastgele üretilen bir kimlik (aid) ve oturum kimliği (sid) dışında hiçbir şey tutulmaz.
// Sonuçlar /panel adresinde Türkçe bir tabloda görünür (PANEL_KEY ortam değişkeni varsa ?k=ANAHTAR ister).
// Veriler data/analytics.json dosyasına dakikada bir yazılır. (Render'ın ücretsiz planında yeni yayında dosya sıfırlanabilir.)
const fs = require('fs');
const path = require('path');

const DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const FILE = path.join(DIR, 'analytics.json');
const KEEP_DAYS = 30, MAX_SES = 20000;
const EVN = /^[a-z0-9_]{1,16}$/, ID = /^[A-Za-z0-9_-]{4,24}$/;
const KEYS_MAX = 300;   // bir günde en fazla bu kadar farklı olay/oyun adı (sahte veriyle şişirmeye karşı)
const bump = (o, k) => { if (o[k] != null || Object.keys(o).length < KEYS_MAX) o[k] = (o[k] || 0) + 1; };

let DB = { days: {}, seen: {} };   // days[gün] = { ses: { sid: kayıt }, ev: {ad: sayı}, kinds: {}, err: {} } · seen[aid] = [gün, ...]
try { DB = JSON.parse(fs.readFileSync(FILE, 'utf8')); DB.days = DB.days || {}; DB.seen = DB.seen || {}; } catch {}

const dayOf = (ms = Date.now()) => new Date(ms + 3 * 3600e3).toISOString().slice(0, 10);   // Türkiye saatine göre gün
const clip = (s, n) => String(s == null ? '' : s).slice(0, n);
let dirty = false;

function day(k) { return DB.days[k] || (DB.days[k] = { ses: {}, ev: {}, kinds: {}, err: {} }); }
function prune() {
  const keys = Object.keys(DB.days).sort();
  while (keys.length > KEEP_DAYS) delete DB.days[keys.shift()];
  const min = keys[0] || dayOf();
  for (const a in DB.seen) { DB.seen[a] = DB.seen[a].filter(d => d >= min); if (!DB.seen[a].length) delete DB.seen[a]; }
}
function save() {
  if (!dirty) return; dirty = false;
  try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(FILE + '.tmp', JSON.stringify(DB)); fs.renameSync(FILE + '.tmp', FILE); } catch (e) { console.log('analitik kaydedilemedi', e.message); }
}
setInterval(() => { prune(); save(); }, 60000).unref();
process.on('SIGTERM', () => { save(); process.exit(0); });

// Bir paket olay: { a, s, p, l, n, c, e: [[ad, ms, veri], ...] }
function ingest(b) {
  if (!b || typeof b !== 'object' || !Array.isArray(b.e)) return;
  const a = clip(b.a, 24), sid = clip(b.s, 24); if (!ID.test(a) || !ID.test(sid)) return;
  const now = Date.now(), dk = dayOf(now), D = day(dk);
  let r = D.ses[sid];
  if (!r) {
    if (Object.keys(D.ses).length >= MAX_SES) return;
    r = D.ses[sid] = { a, p: clip(b.p, 8), l: clip(b.l, 3), nw: !!b.n, t0: now, t1: now, m: 0, me: 0, mf: null, scr: '', q: 0 };
    const sn = DB.seen[a] || (DB.seen[a] = []); if (!sn.includes(dk)) sn.push(dk);
  }
  r.t1 = now; if (b.c) r.scr = clip(b.c, 16);
  for (const it of b.e.slice(0, 60)) {
    if (!Array.isArray(it)) continue;
    const name = String(it[0] || ''), ms = +it[1] || 0, d = it[2] && typeof it[2] === 'object' ? it[2] : {};
    if (!EVN.test(name)) continue;
    if (ms > (r.dm || 0) && ms < 6 * 3600e3) r.dm = ms;
    bump(D.ev, name);
    if (name === 'ms') { r.m++; if (r.mf == null) r.mf = Math.max(0, ms); bump(D.kinds, clip(d.k, 12)); }
    else if (name === 'me') { r.me++; bump(D.kinds, 'end_' + clip(d.k, 12)); if (d.r === 1) bump(D.ev, 'win'); }
    else if (name === 'quit') r.q++;
    else if (name === 'err') { const m = clip(d.m, 140); if (Object.keys(D.err).length < 200 || D.err[m]) D.err[m] = (D.err[m] || 0) + 1; }
    else if (name === 'ad' || name === 'tut') bump(D.ev, name + '_' + clip(d.t, 10) + (d.ok === false ? '_no' : ''));
  }
  dirty = true;
}

/* -------- özet -------- */
const med = arr => { if (!arr.length) return 0; const s = arr.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
const avg = arr => arr.length ? arr.reduce((x, y) => x + y, 0) / arr.length : 0;
function summary(keys) {
  const ses = [], ev = {}, kinds = {}, err = {}, A = new Set(), NA = new Set();
  for (const k of keys) {
    const D = DB.days[k]; if (!D) continue;
    for (const r of Object.values(D.ses)) { ses.push(r); A.add(r.a); if (r.nw) NA.add(r.a); }
    for (const [n, v] of Object.entries(D.ev)) ev[n] = (ev[n] || 0) + v;
    for (const [n, v] of Object.entries(D.kinds)) kinds[n] = (kinds[n] || 0) + v;
    for (const [n, v] of Object.entries(D.err)) err[n] = (err[n] || 0) + v;
  }
  const dur = ses.map(r => Math.max(r.t1 - r.t0, r.dm || 0) / 1000), played = ses.filter(r => r.m > 0), news = ses.filter(r => r.nw);
  const exit = {}; for (const r of ses) { const s = r.scr || '?'; exit[s] = (exit[s] || 0) + 1; }
  const plat = {}, lang = {}; for (const r of ses) { plat[r.p || '?'] = (plat[r.p || '?'] || 0) + 1; lang[r.l || '?'] = (lang[r.l || '?'] || 0) + 1; }
  return {
    sessions: ses.length, players: A.size, newPlayers: NA.size,
    durAvg: avg(dur), durMed: med(dur),
    matches: ses.reduce((x, r) => x + r.m, 0), matchesPerSes: avg(ses.map(r => r.m)),
    playRate: ses.length ? played.length / ses.length : 0,
    newPlayRate: news.length ? news.filter(r => r.m > 0).length / news.length : 0,
    secondMatchRate: played.length ? played.filter(r => r.m > 1).length / played.length : 0,
    firstMatchMed: med(played.map(r => r.mf / 1000)),
    quitMid: ses.reduce((x, r) => x + r.q, 0), exit, plat, lang, ev, kinds, err,
  };
}
// Ertesi gün geri dönen oyuncu oranı (D1): dün ilk kez görülenlerin bugün de gelen kısmı
function retention(dk) {
  const prev = new Date(Date.parse(dk) - 864e5).toISOString().slice(0, 10);
  let base = 0, back = 0;
  for (const days of Object.values(DB.seen)) if (days[0] === prev) { base++; if (days.includes(dk)) back++; }
  return { base, back, rate: base ? back / base : null };
}

/* -------- panel -------- */
const SCR = { menu: 'Ana menü', game: 'Maç içinde', end: 'Maç sonu', boot: 'Yüklenirken', shop: 'Mağaza', wardrobe: 'Dolap', settings: 'Ayarlar', road: 'Pof Yolu', quests: 'Görevler', picker: 'Oyun seçme', friends: 'Arkadaşlar', parkur: 'Parkur maçı', daily: 'Günlük ödül', chest: 'Sandık', tut: 'Öğretici', '?': 'Bilinmiyor' };
const KIND = { arena: 'Arena', timed: 'Süreli', endless: 'Süresiz', team: 'Takım', race: 'Parkur', online: 'Online', mini: 'Mini oyun', war: 'Pati Savaşı' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = x => x == null ? '–' : Math.round(x * 100) + '%';
const mmss = s => { s = Math.round(s); return s >= 60 ? Math.floor(s / 60) + ' dk ' + (s % 60) + ' sn' : s + ' sn'; };
function bars(obj, labels, total) {
  const rows = Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const mx = Math.max(1, ...rows.map(r => r[1])); total = total || rows.reduce((x, r) => x + r[1], 0) || 1;
  return rows.length ? rows.map(([k, v]) => `<div class="bar"><span>${esc(labels && labels[k] || k)}</span><i style="--w:${(v / mx * 100).toFixed(1)}%"></i><b>${v} <small>${Math.round(v / total * 100)}%</small></b></div>`).join('') : '<p class="muted">Henüz veri yok</p>';
}
function panelHtml(q) {
  const today = dayOf(), range = q.get('g') === '7' ? 7 : q.get('g') === '30' ? 30 : 1;
  const keys = []; for (let i = 0; i < range; i++) keys.push(new Date(Date.parse(today) - i * 864e5).toISOString().slice(0, 10));
  const S = summary(keys), R = retention(today), Ry = retention(keys[1] || today);
  const startK = Object.fromEntries(Object.entries(S.kinds).filter(([k]) => !k.startsWith('end_')));
  const ad = n => S.ev[n] || 0;
  const daysRows = Object.keys(DB.days).sort().reverse().slice(0, 14).map(k => { const s = summary([k]), r = retention(k);
    return `<tr><td>${k}</td><td>${s.players}</td><td>${s.newPlayers}</td><td>${s.sessions}</td><td>${s.matches}</td><td>${mmss(s.durMed)}</td><td>${pct(s.playRate)}</td><td>${pct(r.rate)}</td></tr>`; }).join('');
  const kq = q.get('k') ? '&k=' + encodeURIComponent(q.get('k')) : '';
  const tab = (g, t) => `<a href="?g=${g}${kq}" class="${String(range) === g ? 'on' : ''}">${t}</a>`;
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pofuduk Panel</title>
<style>
:root{--bg:#f6f4f0;--card:#fff;--ink:#1d1b22;--mut:#6d6878;--acc:#e7a93a;--line:#e6e1d8;--bar:#e7a93a33}
@media (prefers-color-scheme:dark){:root{--bg:#141318;--card:#1f1d25;--ink:#f1eee8;--mut:#9c97a6;--line:#2e2b36;--bar:#e7a93a40}}
*{box-sizing:border-box;margin:0}body{background:var(--bg);color:var(--ink);font:15px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;padding:20px 16px 40px;max-width:1080px;margin:auto}
h1{font-size:22px;letter-spacing:-.01em}h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--mut);margin:26px 0 10px}
.top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.tabs{display:flex;gap:6px}.tabs a{padding:6px 12px;border-radius:99px;color:var(--ink);text-decoration:none;border:1px solid var(--line)}.tabs a.on{background:var(--ink);color:var(--bg)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px}.k{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px}
.k b{display:block;font-size:26px;font-weight:750;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.k span{color:var(--mut);font-size:13px}.k small{display:block;color:var(--mut);font-size:12px;margin-top:4px}
.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px}.box{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px}
.bar{display:grid;grid-template-columns:120px 1fr 74px;gap:8px;align-items:center;padding:4px 0;font-size:14px}.bar i{height:10px;border-radius:5px;background:linear-gradient(90deg,var(--acc) var(--w),var(--bar) var(--w))}.bar b{text-align:right;font-variant-numeric:tabular-nums}.bar small{color:var(--mut);font-weight:500}
table{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:7px 6px;border-bottom:1px solid var(--line)}th:first-child,td:first-child{text-align:left}th{color:var(--mut);font-weight:600;font-size:12px}
.wrap{overflow-x:auto}.muted{color:var(--mut)}.err{font:12px ui-monospace,monospace;white-space:pre-wrap;word-break:break-word;padding:4px 0;border-bottom:1px solid var(--line)}
</style></head><body>
<div class="top"><h1>Pofuduk Arena · Oyuncu paneli</h1><div class="tabs">${tab('1', 'Bugün')}${tab('7', '7 gün')}${tab('30', '30 gün')}</div></div>
<h2>Genel</h2><div class="grid">
<div class="k"><span>Oyuncu</span><b>${S.players}</b><small>${S.newPlayers} yeni</small></div>
<div class="k"><span>Oturum</span><b>${S.sessions}</b></div>
<div class="k"><span>Oturum süresi (orta)</span><b>${mmss(S.durMed)}</b><small>ortalama ${mmss(S.durAvg)}</small></div>
<div class="k"><span>Maç</span><b>${S.matches}</b><small>oturum başına ${S.matchesPerSes.toFixed(1)}</small></div>
<div class="k"><span>Maça giren oturum</span><b>${pct(S.playRate)}</b><small>yenilerde ${pct(S.newPlayRate)}</small></div>
<div class="k"><span>İlk maça kadar</span><b>${mmss(S.firstMatchMed)}</b></div>
<div class="k"><span>2. maça devam</span><b>${pct(S.secondMatchRate)}</b></div>
<div class="k"><span>Ertesi gün dönen</span><b>${pct(R.rate == null ? Ry.rate : R.rate)}</b><small>${R.rate == null ? 'dün: ' + Ry.back + '/' + Ry.base : R.back + '/' + R.base + ' kişi'}</small></div>
</div>
<div class="two" style="margin-top:10px">
<div class="box"><h2 style="margin-top:0">Nerede çıktılar</h2>${bars(S.exit, SCR)}</div>
<div class="box"><h2 style="margin-top:0">Hangi oyun oynandı</h2>${bars(startK, KIND)}</div>
</div>
<h2>Reklam ve ödüller</h2><div class="grid">
<div class="k"><span>Geri dön teklifi</span><b>${ad('ad_revoff')}</b><small>${ad('ad_rev')} izlendi · ${pct(ad('ad_revoff') ? ad('ad_rev') / ad('ad_revoff') : null)}</small></div>
<div class="k"><span>2 kat yıldız</span><b>${ad('ad_x2')}</b><small>${ad('ad_x2_no')} başarısız</small></div>
<div class="k"><span>Mağaza ödüllü</span><b>${ad('ad_shop')}</b></div>
<div class="k"><span>Tur arası reklam</span><b>${ad('ad_mid')}</b></div>
<div class="k"><span>Sandık açıldı</span><b>${ad('chest')}</b></div>
<div class="k"><span>Günlük ödül</span><b>${ad('daily')}</b></div>
<div class="k"><span>Maçı yarıda bırakan</span><b>${S.quitMid}</b></div>
<div class="k"><span>Öğreticiyi bitiren</span><b>${ad('tut_done')}</b><small>${ad('tut_1')} ilk adımı geçti</small></div>
</div>
<div class="two" style="margin-top:10px">
<div class="box"><h2 style="margin-top:0">Nereden</h2>${bars(S.plat, { web: 'Kendi sitemiz', portal: 'CrazyGames / portal', app: 'Telefon uygulaması' })}</div>
<div class="box"><h2 style="margin-top:0">Dil</h2>${bars(S.lang, { tr: 'Türkçe', en: 'İngilizce' })}</div>
</div>
<h2>Günlere göre</h2><div class="box wrap"><table><tr><th>Gün</th><th>Oyuncu</th><th>Yeni</th><th>Oturum</th><th>Maç</th><th>Süre (orta)</th><th>Maça giren</th><th>Ertesi gün</th></tr>${daysRows || '<tr><td colspan="8" class="muted">Henüz veri yok</td></tr>'}</table></div>
<h2>Oyunda görülen hatalar</h2><div class="box">${Object.entries(S.err).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([m, n]) => `<div class="err">${n}× ${esc(m)}</div>`).join('') || '<p class="muted">Hata yok 🎉</p>'}</div>
<p class="muted" style="margin-top:20px;font-size:12px">Gün Türkiye saatine göre. Kişisel bilgi tutulmaz; her cihaz rastgele bir numarayla sayılır.</p>
</body></html>`;
}

// Aynı adresten dakikada en fazla 120 paket (oyun normalde dakikada birkaç tane yollar)
const evHits = new Map();
setInterval(() => evHits.clear(), 60000).unref();
const safeEq = (a, b) => { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && require('crypto').timingSafeEqual(a, b); };
function secBox(sec) {
  if (!sec) return '';
  const row = (ok, t, fix) => `<div class="bar" style="grid-template-columns:22px 1fr"><span>${ok ? '✅' : '⚪'}</span><span>${t}${ok ? '' : ` <small class="muted">· ${fix}</small>`}</span></div>`;
  return `<h2>Güvenlik ayarları</h2><div class="box">
${row(sec.token, 'Kupa imza anahtarı (TOKEN_SECRET)', "Render → Environment'a uzun rastgele bir değerle ekle")}
${row(sec.panel, 'Panel şifresi (PANEL_KEY)', 'Eklersen bu sayfa sadece ?k=ŞİFRE ile açılır')}
${row(sec.promo, 'Promosyon kodları (PROMO_CODES)', 'İsteğe bağlı')}
</div>`;
}
function handle(req, res, url, q, ip, sec) {
  if (url === '/ev' && req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' }); res.end(); return true; }
  if (url === '/ev' && req.method === 'POST') {
    const n = (evHits.get(ip) || 0) + 1; evHits.set(ip, n);
    if (n > 120) { req.resume(); res.writeHead(429, { 'Access-Control-Allow-Origin': '*' }); res.end(); return true; }
    let body = '';
    req.on('data', d => { body += d; if (body.length > 16000) req.destroy(); });
    req.on('end', () => { try { ingest(JSON.parse(body)); } catch {} res.writeHead(204, { 'Access-Control-Allow-Origin': '*' }); res.end(); });
    return true;
  }
  if (url === '/panel' || url === '/panel.json') {
    const key = process.env.PANEL_KEY;
    if (key && !safeEq(q.get('k') || '', key)) { res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Anahtar gerekli: /panel?k=...'); return true; }
    if (url === '/panel.json') { const S = summary([dayOf()]); res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(S)); return true; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }); res.end(panelHtml(q).replace('</body>', secBox(sec) + '</body>')); return true;
  }
  return false;
}

module.exports = { handle, ingest, save };
