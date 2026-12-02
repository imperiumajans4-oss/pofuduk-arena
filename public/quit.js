// Sunucu adresi: oyun kendi sitemizde açılınca aynı adres; CrazyGames gibi bir oyun sitesinde açılınca Render'daki sunucumuz.
(() => { const h = location.hostname, own = !h || h === 'localhost' || h === '127.0.0.1' || /\.onrender\.com$/.test(h) || /^192\.168\./.test(h);
  const dev = (new URLSearchParams(location.search).get('srv') || '').match(/^localhost:\d+$/);   // sadece test: yerel sunucuya bağlan
  window.POF_SRV = own ? '' : dev ? 'http://' + dev[0] : 'https://pofuduk-arena-1.onrender.com';
  window.POF_WS = own ? (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws' : dev ? 'ws://' + dev[0] + '/ws' : 'wss://pofuduk-arena-1.onrender.com/ws';
  window.POF_PORTAL = !own; })();
// Ortak "Oyundan çık?" onay penceresi. Tüm modlarda aynı görünür.
// Kullanım: PofQuit.ask(() => { ...çıkış... })
(() => {
  const lang = (() => { try { return JSON.parse(localStorage.getItem('pof-lang')) === 'en' ? 'en' : 'tr'; } catch { return 'tr'; } })();
  const T = {
    tr: { q: 'Oyundan çıkılsın mı?', s: 'Ana menüye dönersin. Kazandığın yıldızlar kayıtlı kalır.', yes: 'Çık', no: 'Devam et' },
    en: { q: 'Leave the game?', s: 'You’ll go back to the main menu. Stars you earned are saved.', yes: 'Leave', no: 'Keep playing' },
  }[lang];
  const css = `
.pq-wrap{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:16px;background:rgba(60,30,90,.38);
  backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:0;pointer-events:none;transition:opacity .18s ease}
.pq-wrap.on{opacity:1;pointer-events:auto}
.pq-card{width:min(340px,100%);background:#fffaf3;border-radius:28px;padding:26px 22px 20px;text-align:center;
  box-shadow:0 18px 50px rgba(60,20,90,.35),inset 0 -5px 0 rgba(255,190,220,.45);transform:scale(.9) translateY(10px);
  transition:transform .22s cubic-bezier(.2,1.4,.4,1);font-family:'Baloo 2','Nunito',system-ui,sans-serif;color:#4a2a63}
.pq-wrap.on .pq-card{transform:none}
.pq-face{font-size:44px;line-height:1;margin-bottom:6px}
.pq-q{font-size:22px;font-weight:800;margin:0 0 6px}
.pq-s{font-size:14px;font-weight:600;opacity:.75;margin:0 0 18px;line-height:1.35}
.pq-row{display:flex;gap:10px}
.pq-row button{flex:1;border:0;border-radius:18px;padding:13px 8px;font:800 16px inherit;font-family:inherit;cursor:pointer;
  -webkit-tap-highlight-color:transparent;transition:transform .1s}
.pq-row button:active{transform:scale(.95)}
.pq-no{background:linear-gradient(#8fe3a8,#5cc882);color:#fff;box-shadow:0 5px 0 #3ea566;text-shadow:0 1px 0 rgba(0,0,0,.15)}
.pq-yes{background:#f1e6f7;color:#7a4c96;box-shadow:0 5px 0 #dccbe8}`;
  let wrap, onYes = null;
  function build(){
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    wrap = document.createElement('div'); wrap.className = 'pq-wrap'; wrap.id = 'pofquit';
    wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true');
    wrap.innerHTML = `<div class="pq-card"><div class="pq-face" aria-hidden="true">🥺</div><p class="pq-q">${T.q}</p><p class="pq-s">${T.s}</p>
      <div class="pq-row"><button class="pq-yes" id="pqYes">${T.yes}</button><button class="pq-no" id="pqNo">${T.no}</button></div></div>`;
    document.body.appendChild(wrap);
    const stop = e => e.stopPropagation();
    ['pointerdown', 'touchstart', 'mousedown', 'keydown'].forEach(ev => wrap.addEventListener(ev, stop));
    wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
    wrap.querySelector('#pqNo').onclick = close;
    wrap.querySelector('#pqYes').onclick = () => { const f = onYes; close(); (f || (() => { location.href = location.pathname.replace(/[^/]*$/, '') + 'index.html'; }))(); };
    addEventListener('keydown', e => { if (e.key === 'Escape' && wrap.classList.contains('on')) { e.stopPropagation(); close(); } }, true);
  }
  function close(){ wrap && wrap.classList.remove('on'); onYes = null; }
  window.PofQuit = {
    ask(fn){ if (!wrap) build(); onYes = fn; wrap.classList.add('on'); setTimeout(() => wrap.querySelector('#pqNo').focus(), 50); },
    isOpen: () => !!wrap && wrap.classList.contains('on'),
    close,
  };
})();
