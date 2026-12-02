// Oyuncu analitiği (kişisel bilgi yok): oturum süresi, maç sayısı, hangi ekrandan çıkıldı, reklamlar, hatalar.
// Olaylar biriktirilir, 20 sn'de bir ya da sayfa kapanırken tek pakette sunucuya (/ev) gider. Sonuçlar: /panel
// Kullanım: Track.ev('ms', { k: 'arena' }) · Track.screen('menu')
(() => {
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch {} return null; };
  const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  let aid = ls('pof-aid'); const isNew = !aid; if (!aid) { aid = rid(); ls('pof-aid', aid); }
  // oturum: sekme açık kaldıkça ve 30 dk'dan uzun ara verilmedikçe aynı (maç sonu sayfa yenilense de)
  let S = null; try { S = JSON.parse(sessionStorage.getItem('pof-ses')); } catch {}
  const now = Date.now(), fresh = !S || now - S.last > 30 * 60e3;
  if (fresh) S = { s: rid(), t0: now, last: now, nw: isNew };
  const plat = window.PofNative ? 'app' : window.POF_PORTAL ? 'portal' : 'web';
  const lang = (() => { try { return JSON.parse(localStorage.getItem('pof-lang')) === 'en' ? 'en' : (localStorage.getItem('pof-lang') ? 'tr' : ((navigator.language || 'tr').toLowerCase().startsWith('tr') ? 'tr' : 'en')); } catch { return 'tr'; } })();
  const URL_ = (window.POF_SRV || '') + '/ev';
  let q = [], scr = 'boot';
  const keep = () => { S.last = Date.now(); try { sessionStorage.setItem('pof-ses', JSON.stringify(S)); } catch {} };
  function ev(name, d){ q.push(d ? [name, Date.now() - S.t0, d] : [name, Date.now() - S.t0]); keep(); if (q.length >= 25) flush(); }
  function flush(beacon){
    if (!q.length) return;
    let c = scr; try { if (window.Track.where) c = window.Track.where() || scr; } catch {}
    const body = JSON.stringify({ a: aid, s: S.s, p: plat, l: lang, n: !!S.nw, c, e: q.splice(0) });
    try {
      if (beacon && navigator.sendBeacon && navigator.sendBeacon(URL_, new Blob([body], { type: 'text/plain' }))) return;
      fetch(URL_, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => {});
    } catch {}
  }
  setInterval(flush, 20000);
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden'){ ev('hide'); flush(true); } });
  addEventListener('pagehide', () => flush(true));
  let errN = 0;
  addEventListener('error', e => { if (errN++ < 5) ev('err', { m: String(e.message || e.error || '?').slice(0, 100) + ' @' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || 0) }); });
  addEventListener('unhandledrejection', e => { if (errN++ < 5) ev('err', { m: 'P: ' + String(e.reason && e.reason.message || e.reason).slice(0, 110) }); });
  if (fresh) ev('open', { r: (document.referrer || '').split('/')[2] || '' });
  ev('load', { pg: location.pathname.split('/').pop() || 'index' });
  window.Track = { ev, flush, screen(s){ if (s && s !== scr){ scr = s; keep(); } }, get isNew(){ return !!S.nw; } };
})();
