// Pati Savaşı — istemci (görüntü, ses, kontroller). Oyunun kuralları sunucuda (war.js) işler.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { flatten, buildRig, rigUniforms, rigMaterial, setPose } from '/rig.js';
import { makePof, COLORS } from '/pofchar.js';

const $ = s => document.querySelector(s);
const TR = window.Terrain, WW = TR.W, WH = TR.H;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer:coarse)').matches;
const store = { get(k, d){ try { const v = localStorage.getItem('pati-' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v){ try { localStorage.setItem('pati-' + k, JSON.stringify(v)); } catch {} } };
const pofGet = k => { try { return JSON.parse(localStorage.getItem('pof-' + k)); } catch { return null; } };
const UI_THEME = document.documentElement.dataset.theme || 'gece', MATURE = UI_THEME !== 'pofuduk';

/* ---------------- ikonlar (çizgi ikon seti, 24x24) ---------------- */
const ICONS = {
  back: '<path d="M15 5l-7 7 7 7"/>', left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>',
  jump: '<path d="M5 17c3-8 11-10 14-6"/><path d="M15 6l4 5-6 1"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="currentColor" stroke="none"/>',
  play: '<path d="M8 5.5v13l10-6.5z" fill="currentColor" stroke="none"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9a4 4 0 010 6M18.5 6.5a7.5 7.5 0 010 11"/>',
  mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  musicoff: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/><path d="M3 3l18 18"/>',
  rotate: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M3 9a9 9 0 003 9M21 15a9 9 0 00-3-9"/>',
  x2: '<path d="M5 8l6 8M11 8l-6 8"/><path d="M14 9.5a2.5 2.5 0 015 0c0 2-5 3.5-5 6.5h5"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 01-8 0z"/><path d="M8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8.5 20h7"/>',
  paw: '<circle cx="7" cy="9" r="1.8"/><circle cx="11" cy="6" r="1.8"/><circle cx="15.5" cy="7" r="1.8"/><circle cx="18" cy="11" r="1.6"/><path d="M8 17c0-3 2.5-5.5 5-5.5s4 2 4 4c0 2.5-2.5 3-4.5 3S8 19.5 8 17z"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  wave: '<path d="M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M3 19c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M12 4v7M9 8l3 3 3-3"/>',
  boom: '<path d="M12 3l1.8 4.6L18 5l-1.5 4.6L21 11l-4.3 1.6L18 17l-4.4-2L12 20l-1.6-5L6 17l1.4-4.4L3 11l4.5-1.4L6 5l4.2 2.6z"/>',
  // silahlar
  roket: '<path d="M4 15l7-7c3-3 6-4 9-4 0 3-1 6-4 9l-7 7z"/><path d="M8 11l-3 1-2 3 4 0M13 16l-1 3-3 2 0-4"/><circle cx="15" cy="9" r="1.5"/>',
  bomba: '<circle cx="11" cy="14" r="6.5"/><path d="M15.5 9.5l2-2M17 6l1-1M19 7.5h1.5M18 4V2.5"/>',
  parcali: '<circle cx="9" cy="15" r="3.6"/><circle cx="15.5" cy="15.5" r="3.2"/><circle cx="12.5" cy="9.5" r="3.2"/><path d="M13 6.3l1-2.8"/>',
  cift: '<path d="M2.5 10h13l3 1.5h3v2h-7l-3 3H8l1.5-3h-7z"/><path d="M15.5 10V8.5"/>',
  sopa: '<path d="M5 19l2 2M6.5 17.5L18 6c1.5-1.5 3.5.5 2 2L8.5 19.5"/>',
  mayin: '<path d="M4 17h16"/><path d="M6 17a6 6 0 0112 0"/><circle cx="12" cy="13" r="1.3" fill="currentColor"/><path d="M12 8V5M7.5 9.5L6 8M16.5 9.5L18 8"/>',
  hava: '<path d="M2.5 13l8-1.5 3-7h2l-1 7 5.5 1-1 1.5-5 .5-2 6h-2l.5-6-8-.5z"/>',
  isinla: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="M12 8.5l1.2 2.3 2.3 1.2-2.3 1.2L12 15.5l-1.2-2.3L8.5 12l2.3-1.2z" fill="currentColor"/>',
  kanca: '<path d="M12 3v9a4 4 0 11-8 0"/><path d="M4 12l-1.5-2M4 12l2-1.5"/><path d="M12 3c3 2 6 2 9 0"/>',
  jet: '<rect x="6" y="4" width="5" height="11" rx="2"/><rect x="13" y="4" width="5" height="11" rx="2"/><path d="M8.5 15l-1 3 1 2 1-2zM15.5 15l-1 3 1 2 1-2z"/>',
  gudum: '<path d="M5 19l9-9"/><path d="M14 10l2.5-5.5L20 4l-.5 3.5L14 10z"/><circle cx="6" cy="6" r="2.6"/><path d="M6 2v1.5M6 8.5V10M2 6h1.5M8.5 6H10"/>',
  skip: '<path d="M6 6l8 6-8 6zM17 6v12"/>',
};
const ic = (n, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
// karakter avatarları (dolap simgeleriyle aynı dil, renkli)
function avatar(sp, lk){
  if (sp !== 'pof'){
    const A = { tavsan: ['#f1ece4', '<ellipse cx="12" cy="6" rx="2.2" ry="5" fill="#f1ece4"/><ellipse cx="18" cy="6" rx="2.2" ry="5" fill="#f1ece4"/><ellipse cx="12" cy="6.5" rx="1" ry="3.3" fill="#f2b3c0"/><ellipse cx="18" cy="6.5" rx="1" ry="3.3" fill="#f2b3c0"/>'],
      tilki: ['#e98a3c', '<path d="M7 5l3 8-6-2zM25 5l-3 8 6-2z" fill="#e98a3c"/><path d="M9 21c3 4 11 4 14 0-2 1-5 2-7 2s-5-1-7-2z" fill="#fff"/>'],
      at: ['#a9744a', '<path d="M10 4l2 6-5-2zM22 4l-2 6 5-2z" fill="#a9744a"/><path d="M13 4c2 2 4 2 6 0v6h-6z" fill="#4a2e1d"/>'],
      fil: ['#9aa3b5', '<ellipse cx="6" cy="16" rx="5" ry="7" fill="#8a93a5"/><ellipse cx="26" cy="16" rx="5" ry="7" fill="#8a93a5"/><path d="M16 20v8" stroke="#9aa3b5" stroke-width="3.4" stroke-linecap="round"/>'],
      boga: ['#6d4a36', '<path d="M8 10c-4 0-5-4-5-6 2 2 4 3 7 3zM24 10c4 0 5-4 5-6-2 2-4 3-7 3z" fill="#efe3c8"/><ellipse cx="16" cy="22" rx="5" ry="3.4" fill="#c9907a"/>'],
      inek: ['#f4f1ea', '<ellipse cx="11" cy="13" rx="3" ry="2" fill="#2a2238"/><ellipse cx="16" cy="23" rx="5.5" ry="3.6" fill="#f3b7bd"/><path d="M9 7l-3-2M23 7l3-2" stroke="#efe3c8" stroke-width="2" stroke-linecap="round"/>'] }[sp] || ['#ccc', ''];
    return `<svg class="av" viewBox="0 0 32 32">${A[1].includes('ellipse cx="6"') ? A[1] : ''}<circle cx="16" cy="17" r="10" fill="${A[0]}"/>${A[1].includes('ellipse cx="6"') ? '' : A[1]}<circle cx="12.5" cy="15.5" r="1.6" fill="#1d1530"/><circle cx="19.5" cy="15.5" r="1.6" fill="#1d1530"/></svg>`;
  }
  const c = (lk && lk.col) || '#ff6b8b', ch = (lk && lk.ch) || 'pof', eye = '<circle cx="13" cy="15" r="2" fill="#fff"/><circle cx="20" cy="15" r="2" fill="#fff"/><circle cx="13.4" cy="15.4" r="1" fill="#1d1530"/><circle cx="20.4" cy="15.4" r="1" fill="#1d1530"/>';
  const body = {
    pof: `<circle cx="16" cy="17" r="11" fill="${c}"/><circle cx="16" cy="17" r="11" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.6" stroke-dasharray="1.5 2.2"/>`,
    robo: `<path d="M16 2v4" stroke="#2a2238" stroke-width="1.6"/><circle cx="16" cy="2.5" r="1.8" fill="#ff5d7a"/><rect x="5" y="6" width="22" height="21" rx="6" fill="${c}"/><rect x="9" y="10" width="15" height="10" rx="3" fill="#16121f"/>`,
    dino: `<path d="M9 9l2-3 2 3 2-3.5 2 3.5 2-3 1.5 3" fill="#a5e6a0"/><circle cx="16" cy="18" r="10.5" fill="${c}"/><ellipse cx="21" cy="22" rx="4.5" ry="4" fill="#fff0c9"/>`,
    ghost: `<path d="M6 16a10 10 0 0120 0v12l-3.3-2.5L19.3 28 16 25.5 12.7 28 9.3 25.5 6 28z" fill="#f1ecff"/>`,
    shroom: `<path d="M3 15a13 10 0 0126 0z" fill="${c}"/><circle cx="10" cy="10" r="2" fill="#fff"/><circle cx="19" cy="7.5" r="2.3" fill="#fff"/><path d="M8 15h16v8a6 6 0 01-6 6h-4a6 6 0 01-6-6z" fill="#fff1dc"/>`,
  }[ch] || '';
  const e = ch === 'robo' ? '<circle cx="13" cy="15" r="2" fill="#7cf7ff"/><circle cx="20" cy="15" r="2" fill="#7cf7ff"/>' : ch === 'shroom' ? '<circle cx="13" cy="20" r="1.4" fill="#1d1530"/><circle cx="19" cy="20" r="1.4" fill="#1d1530"/>' : eye;
  return `<svg class="av" viewBox="0 0 32 32">${body}${e}</svg>`;
}
document.querySelectorAll('[data-ic]').forEach(e => { e.outerHTML = ic(e.dataset.ic); });

/* ---------------- dil ---------------- */
const SPECIES = [
  { id: 'pof', need: 0 },
  { id: 'tavsan', need: 0 }, { id: 'tilki', need: 0 }, { id: 'at', need: 0 },
  { id: 'fil', need: 6 }, { id: 'boga', need: 15 }, { id: 'inek', need: 30 },
];
const WEAP = ['roket', 'bomba', 'parcali', 'cift', 'sopa', 'mayin', 'hava', 'isinla', 'kanca', 'jet', 'gudum'].map(id => ({ id }));
const DELAY = { hava: 2, gudum: 1 };
const T = {
  tr: { tag: 'Nişan al · patlat · kazan', back: 'Ana menü', play: 'Hızlı Oyna', create: 'Oda kur', withcode: 'Kodla katıl', join: 'Katıl', pick: 'Takımın',
    sp: { pof: 'Karakterim', tavsan: 'Tavşan', tilki: 'Tilki', at: 'At', fil: 'Fil', boga: 'Boğa', inek: 'İnek' }, team: '{a}', locked: '{n} ⭐ ile açılır',
    ch: { pof: 'Pof', robo: 'Robo', dino: 'Dino', ghost: 'Hayalet', shroom: 'Mantar' },
    tips: [['paw', '<b>3 kişilik takım.</b> Sıran gelince 30 saniyen var.'], ['target', '<b>Ekranı sürükle</b>, nişan al. <b>ATEŞ</b>e basılı tut, bırak.'], ['boom', 'Patlamalar <b>toprağı oyar</b>, rakipleri savurur.'], ['wave', '<b>Suya düşen elenir.</b> Son kalan takım kazanır.']],
    w: { roket: 'Roket', bomba: 'El Bombası', parcali: 'Salkım Bomba', cift: 'Çifte Tüfek', sopa: 'Sopa', mayin: 'Mayın', hava: 'Hava Saldırısı', isinla: 'Işınlanma', kanca: 'Kanca İpi', jet: 'Jet Çanta', gudum: 'Güdümlü Füze', skip: 'Sırayı geç' },
    wd: { roket: 'rüzgardan etkilenir', bomba: 'seker, süreyle patlar', parcali: 'patlayınca dağılır', cift: '2 atış, dümdüz', sopa: 'yakındakini uçurur', mayin: 'yaklaşanı patlatır', hava: 'hedefe dokun', isinla: 'hedefe dokun', kanca: 'yukarı tırman', jet: 'uç, sıran bitmez', gudum: 'hedefe kilitlenir', skip: '' },
    yourturn: 'Senin sıran', wind: 'Rüzgar', calm: 'Rüzgar yok',
    hintAim: 'Sürükle: nişan · ATEŞ\'e basılı tut', hintAimPc: 'Fare: nişan · Boşluk: güç · ←→ yürü · Enter zıpla · Tab silah', hintTarget: 'Haritada hedefe dokun, sonra ATEŞ', hintJet: 'Zıpla tuşuna basılı tut: yüksel · ◀ ▶ yön', retreat: 'Kaç! {n} sn', wait: 'Oyuncular bekleniyor…',
    intro: 'Savaş başlıyor', introSub: 'Rakip takımları suya dök', died: '{a} elendi', drown: '{a} suya düştü', sd: 'Su yükseliyor', crateHp: '+{n} can',
    over: 'Savaş bitti', win: '{a} kazandı', youWin: 'Zafer senin', earn: '+{n} ⭐ · Toplam {t} ⭐', nextin: 'Yeni savaş {n} sn sonra', unlockNext: 'Sıradaki takım: {a}', unlocked: 'Yeni takım açıldı: {a}', allUnlocked: 'Bütün takımlar açık',
    lost: 'Bağlantı koptu', lostp: 'Takımın seni bekliyor, botumuz onu senin yerine oynatıyor.', retry: 'Tekrar bağlan', noroom: 'Bu kodla bir oda yok', full: 'Oda dolu', connecting: 'Sunucuya bağlanılıyor…', waking: 'Sunucu uyanıyor, ilk girişte 1 dakika kadar sürebilir…', loadingm: 'Karakterler hazırlanıyor…',
    you: 'Sen', wtitle: 'Arkadaşlarını çağır', wsub: 'Bu kodu ya da linki paylaş, gelenler aşağıda görünür.', wgo: 'Savaşı başlat', wbots: 'Eksik takımları botlar doldurur', whost: 'Oda kurucusu savaşı başlatacak…', goBack: 'Geri', menu: 'Ana menü', share: 'Linki kopyala', copied: 'Link kopyalandı', fire: 'ATEŞ', rot: 'Telefonu yan çevir, daha geniş görürsün', timeout: 'Süre doldu',
    bag: 'Çanta', change: 'Değiştir', bagh: 'Savaş Çantası', bags: 'Roket ve El Bombası hep yanında. 4 özel eşya daha seç.', bagn: '{n}/4 seçildi', always: 'hep yanında', ok: 'Tamam', learn: 'Oyunu öğren',
    fh: 'İlk kez mi oynuyorsun?', fp: '1 dakikalık eğitimle oyunu adım adım öğren, sonra gerçek maça geç.', fyes: 'Öğren', fno: 'Direkt oyna',
    th: 'Hazırsın', tp: 'Yürümeyi, nişan almayı ve ateş etmeyi öğrendin. +2 ⭐ hediye.', tplay: 'Gerçek maça başla', tmenu: 'Ana menü', next: 'Devam', step: 'Adım {a}/{b}',
    hint2: '◀ ▶ yürü · sürükle: nişan · ATEŞ\'e basılı tut', lockT: '{n} tur', lockMsg: 'Bu silah {n}. turdan sonra açılır', swap: 'Oynayan', x2: 'Çift hasar', fuel: 'Yakıt',
    a_hit: 'Tam isabet', a_big: 'Müthiş atış', a_ko2: 'Çifte nakavt', a_ko3: 'Üçlü nakavt', a_splash: 'Suya gitti', a_self: 'Kendi kalesine', a_x2: 'Çift hasar', a_last: 'Son 10 saniye', a_ko: 'Nakavt',
    tut: [
      ['Bu senin takımın. Karşıdaki kukla, onu yenmeyi öğreneceğiz.', 'next'],
      ['◀ ▶ tuşlarına basılı tutarak biraz yürü.', 'walk'],
      ['Zıpla tuşuna bas.', 'jump'],
      ['Parmağını ekranda sürükle. Nişangah parmağını takip eder. Kuklaya doğru çevir.', 'aim'],
      ['ATEŞ\'e basılı tut, güç dolsun, sonra bırak. Noktalı çizgi atışın yolunu gösterir.', 'fire'],
      ['Güzel. Atıştan sonra sıra rakibe geçer, sonra sana döner. Rüzgar göstergesi roketi iter.', 'back'],
      ['Silah düğmesine bas ve El Bombası\'nı seç.', 'bomb'],
      ['El bombası seker ve 3 saniye sonra patlar. Kuklanın yanına at.', 'firebomb'],
      ['Harika. Şimdi kuklayı yen. İstediğin silahı kullan, suya düşürmek de sayılır.', 'end'],
    ] },
  en: { tag: 'Aim · blast · win', back: 'Main menu', play: 'Quick Play', create: 'Create room', withcode: 'Join with code', join: 'Join', pick: 'Your team',
    sp: { pof: 'My character', tavsan: 'Bunny', tilki: 'Fox', at: 'Pony', fil: 'Elephant', boga: 'Bull', inek: 'Cow' }, team: '{a}', locked: 'Unlocks at {n} ⭐',
    ch: { pof: 'Pof', robo: 'Robo', dino: 'Dino', ghost: 'Ghosty', shroom: 'Shroom' },
    tips: [['paw', '<b>Teams of 3.</b> You get 30 seconds per turn.'], ['target', '<b>Drag</b> to aim. <b>Hold FIRE</b>, then release.'], ['boom', 'Blasts <b>dig the ground</b> and fling rivals.'], ['wave', '<b>Water knocks you out.</b> Last team standing wins.']],
    w: { roket: 'Rocket', bomba: 'Grenade', parcali: 'Cluster Bomb', cift: 'Shotgun', sopa: 'Bat', mayin: 'Mine', hava: 'Air Strike', isinla: 'Teleport', kanca: 'Grapple', jet: 'Jetpack', gudum: 'Homing Missile', skip: 'Skip turn' },
    wd: { roket: 'wind pushes it', bomba: 'bounces, timed', parcali: 'splits on blast', cift: '2 straight shots', sopa: 'launches nearby', mayin: 'blows when near', hava: 'tap a target', isinla: 'tap a target', kanca: 'climb up high', jet: 'fly, turn goes on', gudum: 'locks onto target', skip: '' },
    yourturn: 'Your turn', wind: 'Wind', calm: 'No wind',
    hintAim: 'Drag to aim · hold FIRE', hintAimPc: 'Mouse: aim · Space: power · ←→ walk · Enter jump · Tab weapons', hintTarget: 'Tap a target on the map, then FIRE', hintJet: 'Hold jump to rise · ◀ ▶ to steer', retreat: 'Run! {n} s', wait: 'Waiting for players…',
    intro: 'Battle begins', introSub: 'Knock the other teams into the water', died: '{a} is out', drown: '{a} fell in the water', sd: 'The water is rising', crateHp: '+{n} health',
    over: 'Battle over', win: '{a} wins', youWin: 'Victory is yours', earn: '+{n} ⭐ · Total {t} ⭐', nextin: 'Next battle in {n} s', unlockNext: 'Next team: {a}', unlocked: 'New team unlocked: {a}', allUnlocked: 'All teams unlocked',
    lost: 'Connection lost', lostp: 'Your team is waiting, a bot is playing it for you.', retry: 'Reconnect', noroom: 'No room with this code', full: 'Room is full', connecting: 'Connecting to server…', waking: 'Server is waking up, the first visit can take about a minute…', loadingm: 'Getting the characters ready…',
    you: 'You', wtitle: 'Invite your friends', wsub: 'Share this code or link, everyone who joins shows up below.', wgo: 'Start the battle', wbots: 'Bots fill any empty teams', whost: 'The room owner will start the battle…', goBack: 'Back', menu: 'Main menu', share: 'Copy link', copied: 'Link copied', fire: 'FIRE', rot: 'Turn your phone sideways for a wider view', timeout: 'Time is up',
    bag: 'Bag', change: 'Change', bagh: 'Battle Bag', bags: 'Rocket and Grenade are always with you. Pick 4 special items.', bagn: '{n}/4 picked', always: 'always', ok: 'Done', learn: 'Learn to play',
    fh: 'First time playing?', fp: 'Learn the game step by step in 1 minute, then jump into a real battle.', fyes: 'Learn', fno: 'Just play',
    th: 'You are ready', tp: 'You can walk, aim and fire now. +2 ⭐ as a gift.', tplay: 'Start a real battle', tmenu: 'Main menu', next: 'Next', step: 'Step {a}/{b}',
    hint2: '◀ ▶ walk · drag: aim · hold FIRE', lockT: '{n} turns', lockMsg: 'Unlocks after turn {n}', swap: 'Playing', x2: 'Double damage', fuel: 'Fuel',
    a_hit: 'Direct hit', a_big: 'Huge shot', a_ko2: 'Double knockout', a_ko3: 'Triple knockout', a_splash: 'Splash down', a_self: 'Friendly fire', a_x2: 'Double damage', a_last: 'Ten seconds left', a_ko: 'Knockout',
    tut: [
      ['This is your team. The one over there is a dummy, let\'s learn how to beat it.', 'next'],
      ['Hold ◀ ▶ to walk a little.', 'walk'],
      ['Press jump.', 'jump'],
      ['Drag your finger on the screen. The aim ring follows it. Point it at the dummy.', 'aim'],
      ['Hold FIRE to build power, then let go. The dotted line shows the path.', 'fire'],
      ['Nice. After your shot the turn passes to the other side, then comes back. The wind meter pushes rockets.', 'back'],
      ['Tap the weapon button and pick the Grenade.', 'bomb'],
      ['The grenade bounces and blows up after 3 seconds. Throw it next to the dummy.', 'firebomb'],
      ['Awesome. Now beat the dummy with any weapon. Knocking it into the water counts too.', 'end'],
    ] },
};
const lang = (pofGet('lang') || (navigator.language || 'tr').slice(0, 2)) === 'en' ? 'en' : 'tr';
const t = (k, v) => { let s = T[lang][k]; if (s == null) s = T.tr[k] ?? k; if (v) for (const n in v) s = s.split('{' + n + '}').join(v[n]); return s; };
document.documentElement.lang = lang;

/* ---------------- ses: efektler ve savaş müziği (tamamı tarayıcıda sentezlenir) ---------------- */
let actx = null, muted = store.get('mute', false), musicOn = store.get('music', true), SFX = null, MUS = null, REV = null;
const OPT = Object.assign({ sfx: 100, music: 100, vib: true }, (() => { try { return JSON.parse(localStorage.getItem('pof-opt')) || {}; } catch { return {}; } })());
function audio(){
  if (!actx){ try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = actx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(actx.destination);
    SFX = actx.createGain(); SFX.gain.value = OPT.sfx / 100; SFX.connect(comp);
    MUS = actx.createGain(); MUS.gain.value = 0; MUS.connect(comp);
    // kısa yankı: patlamalar ve vuruşlar boşlukta çınlasın
    REV = actx.createConvolver(); const n = actx.sampleRate * 1.6 | 0, b = actx.createBuffer(2, n, actx.sampleRate);
    for (let c = 0; c < 2; c++){ const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
    REV.buffer = b; const rg = actx.createGain(); rg.gain.value = .22; REV.connect(rg).connect(comp);
  } catch {} }
  if (actx && actx.state === 'suspended') actx.resume();
}
function env(g, t0, a, d, v){ g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + a); g.gain.exponentialRampToValueAtTime(.0001, t0 + a + d); }
function tone(f, d, type = 'sine', v = .15, slide = 0, delay = 0, rev = 0){
  if (!actx || muted) return; const t0 = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(25, f + slide), t0 + d);
  env(g, t0, .005, d, v); o.connect(g).connect(SFX); if (rev) g.connect(REV); o.start(t0); o.stop(t0 + d + .05);
}
let NB = null;
function noise(d, v = .3, f = 900, delay = 0, type = 'lowpass', f2 = 80, rev = 0, q = .7){
  if (!actx || muted) return; const t0 = actx.currentTime + delay;
  if (!NB){ const n = actx.sampleRate * 2 | 0; NB = actx.createBuffer(1, n, actx.sampleRate); const ch = NB.getChannelData(0); for (let i = 0; i < n; i++) ch[i] = Math.random() * 2 - 1; }
  const s = actx.createBufferSource(), fl = actx.createBiquadFilter(), g = actx.createGain(); fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f, t0); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t0 + d);
  s.buffer = NB; s.loop = true; env(g, t0, .004, d, v); s.connect(fl).connect(g).connect(SFX); if (rev) g.connect(REV); s.start(t0, Math.random()); s.stop(t0 + d + .05);
}
const sfx = {
  boom(big){ const k = big ? 1 : .75;
    tone(110 * k, .7, 'sine', .55, -80, 0, 1); tone(55, 1.1, 'sine', .45 * k, -25);        // gövde ve alt bas
    noise(big ? 1.4 : 1, .6 * k, 2400, 0, 'lowpass', 60, 1);                              // gürültü
    noise(.35, .35, 6000, 0, 'highpass', 900);                                             // ilk çatırtı
    for (let i = 0; i < 5; i++) noise(.08, .12, 3000 + Math.random() * 3000, .15 + Math.random() * .5, 'bandpass', 1500, 0, 2); },   // dökülen toprak
  fire(){ noise(.45, .32, 1800, 0, 'bandpass', 400, 0, 1.4); tone(180, .3, 'sawtooth', .07, -120); },
  launch(){ noise(.9, .18, 900, 0, 'bandpass', 3000, 0, 2); },
  throw(){ noise(.25, .2, 600, 0, 'bandpass', 2200, 0, 3); },
  jump(){ noise(.12, .1, 1200, 0, 'lowpass', 300); tone(220, .14, 'sine', .08, 160); },
  land(){ noise(.1, .16, 500, 0, 'lowpass', 80); },
  splash(){ noise(.9, .32, 3500, 0, 'lowpass', 300, 1); noise(.4, .2, 900, .05, 'bandpass', 2500, 0, 3); tone(400, .3, 'sine', .05, -260); },
  pick(){ tone(784, .12, 'triangle', .1); tone(1175, .2, 'triangle', .1, 0, .07); },
  turn(){ tone(392, .18, 'triangle', .11); tone(587, .3, 'triangle', .11, 0, .09, 1); },
  tick(){ tone(1400, .04, 'square', .04); },
  bounce(){ tone(160, .09, 'sine', .14, -60); noise(.05, .1, 800); },
  shot(){ noise(.3, .5, 5000, 0, 'lowpass', 300, 1); tone(90, .25, 'sine', .3, -40); },
  bat(){ noise(.12, .3, 2500, 0, 'bandpass', 900, 0, 2); tone(140, .12, 'sine', .3, -60); },
  win(){ [392, 494, 587, 784].forEach((f, i) => tone(f, .5, 'triangle', .12, 0, i * .14, 1)); tone(196, 1.4, 'sine', .15, 0, .45, 1); },
  lose(){ [392, 349, 311, 262].forEach((f, i) => tone(f, .45, 'triangle', .1, 0, i * .18, 1)); },
  beep(){ tone(1600, .07, 'square', .05); tone(1600, .07, 'square', .05, 0, .18); },
  hurt(){ tone(260, .18, 'sawtooth', .05, -140); noise(.12, .12, 1400, 0, 'bandpass', 600); },
  tp(){ tone(500, .4, 'sine', .08, 1200, 0, 1); tone(750, .4, 'sine', .06, 1500, .05, 1); },
  hook(){ tone(900, .06, 'square', .05); noise(.2, .1, 4000, 0, 'highpass', 2000); },
  jet(){ noise(.22, .09, 700, 0, 'bandpass', 500, 0, 1.2); },
  lock(){ tone(1200, .08, 'square', .05); tone(1500, .08, 'square', .05, 0, .1); tone(1800, .12, 'square', .05, 0, .2); },
  sting(){ tone(147, .6, 'sawtooth', .07, 0, 0, 1); tone(220, .6, 'sawtooth', .05, 0, 0, 1); noise(.6, .12, 300, 0, 'lowpass', 60, 1); },
  whoosh(){ noise(.5, .16, 400, 0, 'bandpass', 2600, 0, 2.5); },
};
// savaş müziği: ağır davul, bas ostinato, karanlık pad. Sıra kimdeyse temposu değişmez, gerilim sona doğru artar.
const music = { on: false, next: 0, step: 0, tension: 0 };
const SCALE = [0, 2, 3, 5, 7, 8, 10];   // doğal minör
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
const PROG = [[45, 0], [41, 5], [43, 3], [40, 4]];   // A, F, G, E kökleri
function musNote(f, t0, d, type, v, cut){
  const o = actx.createOscillator(), g = actx.createGain(), fl = actx.createBiquadFilter();
  o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = cut; fl.Q.value = 2;
  g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + .01); g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
  o.connect(fl).connect(g).connect(MUS); o.start(t0); o.stop(t0 + d + .05);
}
function musDrum(t0, kind, v){
  if (kind === 'k'){ const o = actx.createOscillator(), g = actx.createGain(); o.frequency.setValueAtTime(120, t0); o.frequency.exponentialRampToValueAtTime(42, t0 + .25); g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + .4); o.connect(g).connect(MUS); o.start(t0); o.stop(t0 + .45); }
  else { const s = actx.createBufferSource(), fl = actx.createBiquadFilter(), g = actx.createGain(); s.buffer = NB; fl.type = kind === 's' ? 'bandpass' : 'highpass'; fl.frequency.value = kind === 's' ? 1800 : 7000; g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + (kind === 's' ? .22 : .05)); s.connect(fl).connect(g).connect(MUS); if (kind === 's') g.connect(REV); s.start(t0, Math.random()); s.stop(t0 + .3); }
}
function musicTick(){
  if (!actx || !music.on) return;
  if (!NB) noise(.01, .0001);
  const spb = 60 / 92 / 2, now = actx.currentTime;          // 92 BPM, sekizlik notalar
  if (music.next < now) music.next = now + .05;
  while (music.next < now + .3){
    const st = music.step, t0 = music.next, bar = (st >> 4) % 4, pos = st % 16, [root] = PROG[bar];
    const ten = music.tension;
    if (pos === 0 || pos === 6 || pos === 10 || (ten > .5 && pos === 13)) musDrum(t0, 'k', .5);
    if (pos === 4 || pos === 12) musDrum(t0, 's', .16 + ten * .1);
    if (ten > .3 || pos % 4 === 2) musDrum(t0, 'h', .03 + ten * .03);
    const bassPat = [0, 0, 12, 0, 7, 0, 12, 10];
    musNote(midi(root - 12 + bassPat[pos % 8]), t0, spb * .9, 'sawtooth', .09, 380 + ten * 500);
    if (pos === 0){ for (const iv of [0, 3, 7, 12]) musNote(midi(root + 12 + iv + (iv === 3 && (bar === 3) ? 1 : 0)), t0, spb * 15, 'triangle', .022, 1200); }
    if (ten > .6 && pos % 2 === 0){ const deg = SCALE[(st * 3 + bar) % 7]; musNote(midi(root + 24 + deg), t0, spb * .6, 'square', .015, 2400); }
    music.step++; music.next += spb;
  }
}
function setMusic(on){
  music.on = on; if (!actx) return;
  const v = on && musicOn && !muted ? OPT.music / 100 * .55 : 0;
  MUS.gain.cancelScheduledValues(actx.currentTime); MUS.gain.setTargetAtTime(v, actx.currentTime, .6);
}
function voiceFx(){ /* spiker yerine kısa bir vurgu sesi */ sfx.sting(); }

/* ---------------- sahne ---------------- */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 3000); cam.position.z = 1000;
const hemi = new THREE.HemisphereLight('#fff6ea', '#7c6a8a', 1.5); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff1d6', 2.2); sun.position.set(-0.5, 1, 0.9); scene.add(sun);
const rim = new THREE.DirectionalLight('#bfe4ff', 1.1); rim.position.set(0.8, 0.3, -1); scene.add(rim);
const boomLight = new THREE.PointLight('#ffb05a', 0, 420, 1.4); boomLight.position.z = 120; scene.add(boomLight);

/* ---------------- ortamlar ----------------
   Sunucu haritaya 4 tema verir (meadow, candy, snow, autumn). Olgun temalarda bunlar gerçekçi ortamlara,
   Pofuduk temasında eski pastel görünüme karşılık gelir. */
const ENVS = {
  forest: { name: 'forest', sky: ['#24405e', '#c98a5e', '#f3c58e'], sun: [.72, .3, '#ffd9a0', .9], stars: 0,
    layers: [['mount', '#56688a', .55, 330, 120], ['hills', '#33503f', .35, 430, 70], ['pines', '#1f3428', .18, 520, 90]],
    top: [[104, 146, 66], [76, 116, 50]], blade: [128, 170, 80], soil: [[96, 72, 52], [82, 61, 45], [70, 52, 39]], stone: [132, 124, 114], lip: [52, 70, 36],
    water: ['#3c7f90', '#0c2a36'], light: { hemi: ['#ffe9cf', '#3c3426', 1.25], sun: ['#ffd7a0', 2.4], rim: ['#9fc6ff', 1.2], exp: 1.02 }, mote: '#ffe7b0', grass: 1 },
  night: { name: 'night', sky: ['#070b1d', '#17204a', '#384177'], sun: [.25, .22, '#e8eeff', .55], stars: 1,
    layers: [['mount', '#232c56', .55, 340, 140], ['mesa', '#18203f', .35, 440, 80], ['pines', '#0e1430', .18, 520, 80]],
    top: [[74, 112, 104], [58, 92, 88]], blade: [96, 140, 128], soil: [[60, 62, 80], [50, 52, 70], [42, 44, 60]], stone: [104, 108, 130], lip: [34, 52, 52],
    water: ['#24477a', '#060f24'], light: { hemi: ['#a9b8ff', '#1b1d33', 1.1], sun: ['#c8d6ff', 1.6], rim: ['#7fd3ff', 1.6], exp: 1.1 }, mote: '#b9d4ff', grass: 1 },
  snow: { name: 'snow', sky: ['#4e6c9e', '#c4a6c2', '#f4d9c9'], sun: [.68, .26, '#fff0e0', .7], stars: 0,
    layers: [['mount', '#90a5c6', .55, 320, 160], ['mount', '#6d84aa', .35, 420, 110], ['pines', '#3e5274', .18, 520, 80]],
    top: [[242, 246, 252], [214, 226, 240]], blade: [0, 0, 0], soil: [[108, 116, 134], [92, 100, 118], [78, 86, 104]], stone: [156, 164, 178], lip: [170, 186, 210],
    water: ['#4c8fb3', '#12304a'], light: { hemi: ['#eef3ff', '#5a6178', 1.4], sun: ['#ffe8d6', 2.1], rim: ['#cfe3ff', 1.1], exp: 1 }, mote: '#ffffff', grass: 0 },
  canyon: { name: 'canyon', sky: ['#3a2852', '#c4614a', '#f4a95c'], sun: [.3, .2, '#ffcf8a', 1], stars: 0,
    layers: [['mesa', '#8e4c48', .55, 320, 130], ['mesa', '#6a3834', .35, 430, 90], ['hills', '#472624', .18, 520, 50]],
    top: [[214, 152, 92], [192, 128, 74]], blade: [176, 150, 90], soil: [[170, 96, 60], [150, 80, 52], [194, 124, 78]], stone: [122, 86, 66], lip: [140, 80, 46],
    water: ['#2f7480', '#0d2b33'], light: { hemi: ['#ffd9b8', '#4a2a22', 1.3], sun: ['#ffc48a', 2.5], rim: ['#ffb0d0', 1], exp: 1 }, mote: '#ffd2a0', grass: .25 },
};
const PASTEL = {
  meadow: { sky: ['#7fd1ff', '#d9f3ff', '#fff3d6'], hills: ['#9fd3a8', '#6db07c'], water: ['#3cc4e6', '#127a9e'], top: [[120, 214, 74], [76, 164, 48]], soil: [[176, 112, 62], [140, 86, 48], [118, 70, 40]], spot: [201, 160, 112], edge: [70, 42, 24] },
  candy:  { sky: ['#ff9ad5', '#ffd6ec', '#fff4d9'], hills: ['#f7b6e0', '#d98ac6'], water: ['#8fe8ff', '#4a8fe0'], top: [[255, 214, 236], [255, 150, 205]], soil: [[150, 86, 54], [128, 70, 44], [246, 226, 196]], spot: [255, 255, 255], edge: [92, 46, 28] },
  snow:   { sky: ['#5b7bd6', '#b8cdf5', '#f2f6ff'], hills: ['#d7e4f7', '#a9bde0'], water: ['#59b9e0', '#1d5e95'], top: [[255, 255, 255], [214, 236, 255]], soil: [[120, 138, 168], [96, 112, 140], [80, 94, 120]], spot: [200, 230, 255], edge: [50, 58, 80] },
  autumn: { sky: ['#ff9f6b', '#ffd4a1', '#fff0cf'], hills: ['#e0a36a', '#b8714a'], water: ['#45b8c9', '#17657a'], top: [[246, 156, 58], [214, 104, 38]], soil: [[138, 88, 62], [116, 72, 50], [98, 60, 42]], spot: [180, 132, 96], edge: [60, 34, 22] },
};
const MAPENV = { meadow: 'forest', candy: 'night', snow: 'snow', autumn: 'canyon' };
let mapTheme = 'meadow', E = ENVS.forest;
const envOf = th => MATURE ? ENVS[MAPENV[th] || 'forest'] : null;

// gökyüzü: ekran boyu degrade + güneş/ay parıltısı + gece yıldızları
const skyMat = new THREE.ShaderMaterial({ depthWrite: false,
  uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, sp: { value: new THREE.Vector3(.7, .3, .9) }, sc: { value: new THREE.Color('#fff') }, st: { value: 0 }, asp: { value: 1 }, off: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, .999, 1.); }',
  fragmentShader: `uniform vec3 a,b,c,sc; uniform vec3 sp; uniform float st, asp; uniform vec2 off; varying vec2 vU;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){
      float y = vU.y; vec3 col = y > .45 ? mix(b, a, smoothstep(.45, 1., y)) : mix(c, b, smoothstep(0., .45, y));
      vec2 q = vec2((vU.x - sp.x) * asp, vU.y - sp.y); float d = length(q);
      col += sc * (exp(-d * 9.) * .55 + exp(-d * 2.6) * .22) * sp.z;
      col = mix(col, sc * 1.25, smoothstep(.035, .028, d) * sp.z);
      if (st > .5){ vec2 g = floor((vU + off) * vec2(asp * 160., 160.)); float r = h(g); float tw = .6 + .4 * sin(r * 80. + off.x * 40.);
        col += vec3(smoothstep(.993, 1., r) * tw * smoothstep(.3, .8, y)); }
      gl_FragColor = vec4(col, 1.);
      #include <colorspace_fragment>
    }` });
const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

// arka plan katmanları (paralaks): dağ, tepe, çam ormanı, kanyon
function drawLayer(kind, color, seed, amp, haze){
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const x = c.getContext('2d'), R = TR.rng(seed);
  const base = 512 - amp * 1.2;
  x.fillStyle = color; x.beginPath(); x.moveTo(0, 512);
  if (kind === 'mount'){
    let y = base, px = 0; const pts = [];
    for (let X = 0; X < 2048; X += 90 + R() * 160){ y = base - R() * amp * 1.5 + amp * .3; pts.push([X, y]); }
    pts.push([2048, pts[0][1]]);
    // orta nokta kaydırma: kaba zirveleri doğal sırtlara çevirir
    let P_ = pts;
    for (let lv = 0, sc = amp * .35; lv < 5; lv++, sc *= .52){ const q = []; for (let i = 0; i < P_.length - 1; i++){ const [ax, ay] = P_[i], [bx, by] = P_[i + 1]; q.push([ax, ay], [(ax + bx) / 2, (ay + by) / 2 + (R() - .5) * sc]); } q.push(P_[P_.length - 1]); P_ = q; }
    for (const [X, Y] of P_) x.lineTo(X, Y);
  } else if (kind === 'mesa'){
    let X = 0;
    while (X < 2048){ const w = 120 + R() * 260, h = base - R() * amp * 1.1, s = 14 + R() * 30; x.lineTo(X + s, h); x.lineTo(X + w - s, h + (R() - .5) * 8); x.lineTo(X + w, base + amp * .3); X += w + R() * 50; x.lineTo(X, base + amp * .3); }
  } else if (kind === 'pines'){
    for (let X = 0; X <= 2048; X += 4){ const n = Math.sin(X * .004 + seed) * .5 + Math.sin(X * .011 + seed * 2) * .3; x.lineTo(X, base + amp * .6 - n * amp * .4); }
    x.lineTo(2048, 512); x.closePath(); x.fill(); x.beginPath();
    for (let X = 0; X < 2048; X += 9 + R() * 14){ const n = Math.sin(X * .004 + seed) * .5 + Math.sin(X * .011 + seed * 2) * .3, gy = base + amp * .6 - n * amp * .4, h = amp * (.6 + R() * .8), w = h * (.28 + R() * .08);
      x.moveTo(X - w, gy + 4); x.lineTo(X, gy - h); x.lineTo(X + w, gy + 4); }
  } else {
    for (let X = 0; X <= 2048; X += 8){ x.lineTo(X, base + Math.sin(X * .003 + seed) * amp * .5 + Math.sin(X * .009 + seed * 3) * amp * .25); }
  }
  x.lineTo(2048, 512); x.closePath(); x.fill();
  // hava perspektifi: alta doğru ufuk rengine karışır
  if (haze){ x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(0, base - amp * 1.4, 0, 512); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, haze); x.fillStyle = g; x.fillRect(0, 0, 2048, 512); x.globalCompositeOperation = 'source-over'; }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = THREE.RepeatWrapping; return tx;
}
let layers = [];
function buildLayers(seed){
  layers.forEach(l => scene.remove(l)); layers = [];
  if (!E){
    const P = PASTEL[mapTheme];
    [[P.hills[0], 90, 330, .55], [P.hills[1], 70, 470, .3]].forEach(([col, amp, base, par], i) => {
      const tx = drawLayer('hills', col, seed + i, amp); const m = new THREE.Mesh(new THREE.PlaneGeometry(WW * 2.6, 1400), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false }));
      tx.repeat.x = 1.4; tx.repeat.y = 1400 / 520; tx.offset.y = 1 - 1400 / 520; m.renderOrder = -6 + i; m.userData = { par, base }; layers.push(m); scene.add(m); });
    return;
  }
  E.layers.forEach(([kind, col, par, base, amp], i) => {
    const hx = parseInt(E.sky[2].slice(1), 16), hz = `rgba(${hx >> 16},${hx >> 8 & 255},${hx & 255},${[.55, .35, .15][i] || .2})`;
    const tx = drawLayer(kind, col, seed * 7 + i * 13, amp, hz); tx.repeat.x = 1.6; tx.repeat.y = 1400 / 520; tx.offset.y = 1 - 1400 / 520;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(WW * 2.6, 1400), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, fog: false }));
    m.renderOrder = -7 + i; m.userData = { par, base }; layers.push(m); scene.add(m);
  });
}
// havada süzülen tozlar / ateş böcekleri / kar taneleri
const MOTES = 70, motes = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 8), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .55, depthWrite: false }), MOTES);
motes.frustumCulled = false; motes.renderOrder = 18; scene.add(motes);
const MD = []; for (let i = 0; i < MOTES; i++) MD.push({ x: Math.random() * WW, y: Math.random() * 900, s: .8 + Math.random() * 1.8, v: 4 + Math.random() * 10, p: Math.random() * 7 });

// arazi dokusu
const tcan = document.createElement('canvas'); tcan.width = WW; tcan.height = WH;
const tctx = tcan.getContext('2d');
const timg = tctx.createImageData(WW, WH);
const ttex = new THREE.CanvasTexture(tcan); ttex.colorSpace = THREE.SRGBColorSpace; ttex.anisotropy = 4; ttex.generateMipmaps = false; ttex.minFilter = THREE.LinearFilter;
const terrain = new THREE.Mesh(new THREE.PlaneGeometry(WW, WH), new THREE.MeshBasicMaterial({ map: ttex, transparent: true, depthWrite: false }));
terrain.position.set(WW / 2, -WH / 2, -40); terrain.renderOrder = 1; scene.add(terrain);
let mask = null, burn = null;
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// döşenebilir gürültü (fbm): toprağa doğal doku verir
const NZ = (() => {
  const N = 256, out = new Float32Array(N * N), oct = [[32, .5], [16, .25], [8, .15], [4, .1]];
  for (const [cell, amp] of oct){
    const g = N / cell;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++){
      const fx = x / cell, fy = y / cell, x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const h = (a, b) => hash(((a % g) + g) % g + cell * 977, ((b % g) + g) % g);
      const v = lerp(lerp(h(x0, y0), h(x0 + 1, y0), sx), lerp(h(x0, y0 + 1), h(x0 + 1, y0 + 1), sx), sy);
      out[y * N + x] += v * amp;
    }
  }
  return out;
})();
const nz = (x, y) => NZ[((y & 255) << 8) | (x & 255)];
function paint(x0, y0, x1, y1){
  x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(WW - 1, x1 | 0); y1 = Math.min(WH - 1, y1 | 0);
  if (E) paintMature(x0, y0, x1, y1); else paintPastel(x0, y0, x1, y1);
  tctx.putImageData(timg, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
  ttex.needsUpdate = true;
}
const S = (x, y) => x >= 0 && x < WW && y >= 0 && y < WH && mask[y * WW + x] === 1;
function paintMature(x0, y0, x1, y1){
  const d = timg.data, P = E;
  for (let x = x0; x <= x1; x++){
    let depth = 0; for (let y = Math.max(0, y0 - 40); y < y0; y++) depth = mask[y * WW + x] ? depth + 1 : 0;
    const colH = hash(x, 7), bladeH = P.grass ? (colH > .3 ? 2 + hash(x, 11) * 6 * P.grass + (colH > .9 ? 4 : 0) : 0) : 0;
    for (let y = y0; y <= y1; y++){
      const i = y * WW + x, o = i * 4;
      if (!mask[i]){
        depth = 0;
        // çim yaprakları: yüzeyin hemen üstünde (sadece görüntü, fiziği etkilemez)
        let below = 0; while (below < 13 && y + below + 1 < WH && !mask[i + (below + 1) * WW]) below++;
        if (bladeH && below < bladeH && y + below + 1 < WH && mask[i + (below + 1) * WW] && !(burn[i + (below + 1) * WW] > 60)){
          const k = 1 - below / bladeH, c = P.blade, f = .75 + hash(x, y) * .3;
          d[o] = c[0] * f; d[o + 1] = c[1] * f; d[o + 2] = c[2] * f; d[o + 3] = 255 * Math.min(1, k * 1.6);
          continue;
        }
        let n_ = 0; if (S(x - 1, y)) n_++; if (S(x + 1, y)) n_++; if (S(x, y - 1)) n_++; if (S(x, y + 1)) n_++;
        if (n_){ const c = P.soil[2]; d[o] = c[0] * .6; d[o + 1] = c[1] * .6; d[o + 2] = c[2] * .6; d[o + 3] = Math.min(150, n_ * 50); } else d[o + 3] = 0;
        continue;
      }
      depth++;
      const n = nz(x, y), n2 = nz(x * 3 + 91, y * 3 + 17), top = 6 + nz(x, 3) * 9;
      let r, g, b;
      if (depth <= top){
        const c = depth <= top * .45 ? P.top[0] : P.top[1], k = .82 + n * .3 + (depth <= 1.5 ? .18 : 0) - depth / top * .12;
        r = c[0] * k; g = c[1] * k; b = c[2] * k;
      } else {
        const warp = (nz(x >> 1, 40) - .5) * 60, band = (((y + warp + Math.sin(x * .006) * 20) / 38) | 0) % 3;
        const c = P.soil[band], k = .78 + n * .38 + (n2 - .5) * .12; r = c[0] * k; g = c[1] * k; b = c[2] * k;
        if (depth <= top + 4){ const f = (depth - top) / 4; r = lerp(P.lip[0], r, f); g = lerp(P.lip[1], g, f); b = lerp(P.lip[2], b, f); }
        // gömülü taşlar: hücre başına bir taş ihtimali, sol üstten ışık alır
        const cx = x >> 4, cy = y >> 4, hh = hash(cx, cy);
        if (hh > .8){
          const sx = cx * 16 + 4 + hash(cy, cx) * 8, sy = cy * 16 + 4 + hash(cx + 9, cy) * 8, rr = 2.5 + (hh - .8) * 30;
          const dx = x - sx, dy = (y - sy) * 1.25, dd = Math.hypot(dx, dy);
          if (dd < rr){ const sh = .75 + (-dx - dy) / rr * .2 + n2 * .15, s = P.stone; r = s[0] * sh; g = s[1] * sh; b = s[2] * sh; if (dd > rr - 1.2){ r *= .7; g *= .7; b *= .7; } }
        }
        const dk = 1 - Math.min(.42, (depth - top) / 520); r *= dk; g *= dk; b *= dk;
      }
      // iç gölge: boşluğa yakın yanlar ve tavanlar kararır (mağara derinliği)
      let ao = 0;
      for (let s = 2; s <= 8; s += 3){ if (!S(x - s, y)) ao += .07; if (!S(x + s, y)) ao += .07; if (!S(x, y + s)) ao += .1; }
      if (depth > top + 2) { const f = 1 - Math.min(.5, ao); r *= f; g *= f; b *= f; }
      if (!S(x, y + 1) || !S(x - 1, y) || !S(x + 1, y)) { if (depth > 2){ r *= .62; g *= .62; b *= .62; } }
      const bu = burn[i]; if (bu){ const f = 1 - bu / 255 * .7; r *= f; g *= f * .96; b *= f * .92; }
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
    }
  }
}
function paintPastel(x0, y0, x1, y1){
  const P = PASTEL[mapTheme], d = timg.data;
  for (let x = x0; x <= x1; x++){
    let depth = 0; for (let y = Math.max(0, y0 - 18); y < y0; y++) depth = mask[y * WW + x] ? depth + 1 : 0;
    for (let y = y0; y <= y1; y++){
      const i = y * WW + x, o = i * 4;
      if (!mask[i]){
        let n_ = 0; if (x > 0 && mask[i - 1]) n_++; if (x < WW - 1 && mask[i + 1]) n_++; if (y > 0 && mask[i - WW]) n_++; if (y < WH - 1 && mask[i + WW]) n_++;
        if (n_){ d[o] = P.edge[0]; d[o + 1] = P.edge[1]; d[o + 2] = P.edge[2]; d[o + 3] = Math.min(200, n_ * 70); } else d[o + 3] = 0;
        depth = 0; continue;
      }
      depth++;
      let edge = 0;
      if (x > 1 && !mask[i - 2]) edge = 1; else if (x < WW - 2 && !mask[i + 2]) edge = 1; else if (y < WH - 2 && !mask[i + 2 * WW]) edge = 1;
      let r, g, b;
      const n = hash(x, y), blot = Math.sin(x * .021 + Math.sin(y * .03) * 2) * Math.sin(y * .017 + x * .004);
      if (depth <= 9){ const c = depth <= 5 ? P.top[0] : P.top[1], k = .92 + n * .1 - (depth / 9) * .08; r = c[0] * k; g = c[1] * k; b = c[2] * k; }
      else {
        const band = ((y + Math.sin(x * .013) * 18) / 46 | 0) % 3, c = P.soil[band];
        const k = .88 + n * .14 + blot * .06; r = c[0] * k; g = c[1] * k; b = c[2] * k;
        const pcx = x >> 3, pcy = y >> 3, ph_ = hash(pcx, pcy);
        if (ph_ > .955 && Math.hypot(x - (pcx * 8 + 4), (y - (pcy * 8 + 4)) * 1.3) < 1.6 + (ph_ - .955) * 60){ const s = P.spot; r = s[0]; g = s[1]; b = s[2]; }
        const dk = 1 - Math.min(.28, (depth - 9) / 420); r *= dk; g *= dk; b *= dk;
      }
      const bu = burn[i]; if (bu){ const f = 1 - bu / 255 * .55; r *= f; g *= f * .95; b *= f * .9; }
      if (edge){ r = P.edge[0]; g = P.edge[1]; b = P.edge[2]; }
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
    }
  }
}
function crater(x, y, r){
  TR.carve(mask, x, y, r);
  const R = r + 9, x0 = Math.max(0, x - R | 0), x1 = Math.min(WW - 1, x + R | 0), y0 = Math.max(0, y - R | 0), y1 = Math.min(WH - 1, y + R | 0);
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++){ const dd = Math.hypot(xx - x, yy - y); if (dd < R && dd > r){ const i = yy * WW + xx; burn[i] = Math.max(burn[i], 255 * (1 - (dd - r) / 9)); } }
}
function solidAt(x, y){ x |= 0; y |= 0; if (!mask || x < 0 || x >= WW || y < 0 || y >= WH) return false; return mask[y * WW + x] === 1; }

// su: degrade, köpük çizgisi ve parıltılar (gölgelendirici)
const waterGeo = new THREE.PlaneGeometry(WW + 6000, 900, 240, 1);
function waterMaterial(op, back){
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, tm: { value: 0 }, op: { value: op }, back: { value: back ? 1 : 0 } },
    vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 a, b; uniform float tm, op, back; varying vec2 vU; varying vec3 vW;
      void main(){
        float y = vU.y, px = (1. - y) * 900.;
        vec3 col = mix(b, a, smoothstep(.55, 1., y));
        float sh = sin(vW.x * .045 + tm * 1.3 + sin(vW.x * .013 - tm) * 2.) * sin(px * .25 - tm * .8);
        col += vec3(.08) * smoothstep(.75, 1., sh) * smoothstep(80., 0., px);
        float foam = smoothstep(5., 0., px) * (.65 + .35 * sin(vW.x * .2 + tm * 3.));
        col = mix(col, vec3(.92, .97, 1.), foam * (1. - back * .6));
        gl_FragColor = vec4(col, op * (back > .5 ? .55 : mix(.78, .94, smoothstep(0., 140., px))));
        #include <colorspace_fragment>
      }` });
}
const water = new THREE.Mesh(waterGeo, waterMaterial(.92, false)); water.renderOrder = 20; water.position.set(WW / 2, 0, 60); scene.add(water);
const water2 = new THREE.Mesh(waterGeo, waterMaterial(1, true)); water2.renderOrder = 0; water2.position.set(WW / 2 + 40, 0, -60); scene.add(water2);
let waterLevel = TR.WATER, waterShown = TR.WATER;
function colorWater(){
  const c = E ? E.water : PASTEL[mapTheme].water;
  for (const m of [water, water2]){ m.material.uniforms.a.value.set(c[0]); m.material.uniforms.b.value.set(c[1]); }
}
function waveWater(now){
  const pos = waterGeo.attributes.position;
  for (let i = 0; i <= 240; i++){ const x = pos.getX(i); pos.setY(i, 450 + Math.sin(x * .025 + now * .0018) * 4 + Math.sin(x * .06 - now * .0026) * 2); }
  pos.needsUpdate = true;
  waterShown = lerp(waterShown, waterLevel, .05);
  water.position.y = -waterShown - 450; water2.position.y = -waterShown - 450 + 7;
  water.material.uniforms.tm.value = water2.material.uniforms.tm.value = now / 1000;
}
function applyEnv(seed){
  E = envOf(mapTheme);
  if (E){
    skyMat.uniforms.a.value.set(E.sky[0]); skyMat.uniforms.b.value.set(E.sky[1]); skyMat.uniforms.c.value.set(E.sky[2]);
    skyMat.uniforms.sp.value.set(E.sun[0], E.sun[1], E.sun[3]); skyMat.uniforms.sc.value.set(E.sun[2]); skyMat.uniforms.st.value = E.stars;
    const L = E.light; hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2]; sun.color.set(L.sun[0]); sun.intensity = L.sun[1]; rim.color.set(L.rim[0]); rim.intensity = L.rim[1];
    renderer.toneMappingExposure = L.exp; motes.material.color.set(E.mote); motes.visible = true;
  } else {
    const P = PASTEL[mapTheme]; skyMat.uniforms.a.value.set(P.sky[0]); skyMat.uniforms.b.value.set(P.sky[1]); skyMat.uniforms.c.value.set(P.sky[2]); skyMat.uniforms.sp.value.set(.8, .8, .35); skyMat.uniforms.sc.value.set('#fff8e0'); skyMat.uniforms.st.value = 0;
    hemi.color.set('#fff6ea'); hemi.groundColor.set('#7c6a8a'); hemi.intensity = 1.6; sun.color.set('#fff1d6'); sun.intensity = 2.2; rim.color.set('#bfe4ff'); rim.intensity = .8; renderer.toneMappingExposure = 1.05; motes.visible = false;
  }
  buildLayers(seed); colorWater();
}
const soilColor = () => { const c = (E ? E.soil : PASTEL[mapTheme].soil)[0]; return `rgb(${c[0]},${c[1]},${c[2]})`; };
const topColor = () => { const c = (E ? E.top : PASTEL[mapTheme].top)[0]; return `rgb(${c[0]},${c[1]},${c[2]})`; };

/* ---------------- karakterler ---------------- */
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const MODELS = {};
let modelsReady = false;
const ANIMALS = SPECIES.filter(s => s.id !== 'pof');
const modelsP = Promise.all(ANIMALS.map(s => new Promise(res => loader.load('/models/' + s.id + '.glb', g => {
  const root = flatten(g.scene), rig = buildRig(root, s.id);
  root.traverse(o => { if (o.isMesh){ o.frustumCulled = false; if (o.material) o.material.side = THREE.FrontSide; } });
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  MODELS[s.id] = { root, rig, k: 36 / size.y, off: new THREE.Vector3(-c.x, -box.min.y, -c.z) };
  res();
}, undefined, () => res())))).then(() => { modelsReady = true; });
// dövüşçü: ya ana oyundaki karakter (Pof, Robo...), ya da hayvan modeli. Hepsi +x yönüne bakar.
function makeFighter(sp, lk){
  const outer = new THREE.Group(), inner = new THREE.Group(), mats = [];
  if (sp === 'pof'){
    const p = makePof({ char: lk.ch, color: lk.col, hat: lk.hat, eyes: lk.eyes, skin: lk.skin, ride: 'none' });
    p.rotation.y = -Math.PI / 2;           // modelin önü +x; dış grubun dönüşüyle aynı sistem kalsın
    p.scale.setScalar(14.5);
    const sh = p.userData.shadow; if (sh) sh.visible = false;
    p.traverse(o => { if (o.isMesh && o.material && o.material.emissive && !mats.includes(o.material)) mats.push(o.material); });
    inner.add(p);
    outer.userData.pof = p.userData;
  } else {
    const M = MODELS[sp] || MODELS.tilki;
    if (M){
      const m = M.root.clone(); m.position.copy(M.off);
      const U = M.rig ? rigUniforms() : null;
      m.traverse(o => { if (o.isMesh && o.material){ o.material = o.material.clone(); if (U) rigMaterial(o.material, U); if (o.material.emissive) mats.push(o.material); } });
      if (U) outer.userData.rig = { U, R: M.rig, sp, pose: {} };
      const wrap = new THREE.Group(); wrap.add(m); wrap.scale.setScalar(M.k); inner.add(wrap);
    } else inner.add(new THREE.Mesh(new THREE.SphereGeometry(12, 16, 12), new THREE.MeshStandardMaterial({ color: '#f80' })));
  }
  const sh = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: .22, depthWrite: false }));
  sh.scale.set(13, 3, 1); sh.position.z = -14; outer.add(sh);
  // takım rengi: ayağın altında ince bir hilal
  const ring = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 32, 1, Math.PI * 1.08, Math.PI * .84), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .85, depthWrite: false }));
  ring.scale.set(15, 4.2, 1); ring.position.set(0, 1, 16); ring.renderOrder = 22; outer.add(ring);
  outer.add(inner); outer.userData.inner = inner; outer.userData.mats = mats; outer.userData.shadow = sh; outer.userData.ring = ring;
  return outer;
}

/* ---------------- canlandırma ---------------- */
const STYLE = {
  tavsan: { stride: .55, arm: .3, sync: 1, tail: 0, head: .08, pace: 1.15 },
  tilki:  { stride: .7, arm: .55, tail: .6, tailSp: 2.4, head: .05, pace: 1.2 },
  at:     { stride: .8, arm: .45, tail: .5, tailSp: 1.6, head: .1, pace: 1 },
  fil:    { stride: .45, arm: .28, tail: .25, tailSp: 1, head: .16, pace: .75, sway: .06 },
  boga:   { stride: .6, arm: .6, tail: .45, tailSp: 1.8, head: .08, low: .14, pace: .95 },
  inek:   { stride: .5, arm: .32, tail: .7, tailSp: .9, head: .06, pace: .9, sway: .1 },
  pof:    { pace: 1.25, sync: 1 },
};
const POSE_KEYS = ['legL', 'legR', 'armLF', 'armLO', 'armRF', 'armRO', 'head', 'headY', 'headZ', 'tail', 'tailZ'];
function animatePose(w, o, st, dt, now){
  const rg = o.userData.rig;
  if (!rg){ animatePof(w, o, st, dt, now); return; }
  const S = STYLE[rg.sp] || STYLE.tilki, t = now / 1000 + w.id * 1.7, P = {};
  const near = w.yaw > 0 ? 'L' : 'R', far = near === 'L' ? 'R' : 'L';
  let snap = .0006;
  P.armLO = P.armRO = .12 + Math.sin(t * 1.7) * .04; P.armLF = P.armRF = .05;
  P.head = Math.sin(t * 1.1) * .04; P.headZ = Math.sin(t * .7) * .06;
  P.tail = Math.sin(t * (S.tailSp || 1.2)) * S.tail * .7;
  if (st.win){
    P.armLO = P.armRO = 2.4 + Math.sin(t * 9) * .25; P.armLF = P.armRF = .3;
    P.legL = Math.max(0, Math.sin(t * 10)) * .4; P.legR = Math.max(0, -Math.sin(t * 10)) * .4;
    P.headZ = Math.sin(t * 4) * .18; P.tail = Math.sin(t * 8) * S.tail * 1.3;
  } else if (w.st === 2){
    const fl = w.hitSpin ? 1.3 : .8;
    P.legL = .55; P.legR = .25; P.armLO = fl + Math.sin(t * 16) * .25; P.armRO = fl + Math.sin(t * 16 + 1) * .25; P.armLF = P.armRF = .5;
    P.head = -.12; P.tail = Math.sin(t * 12) * S.tail;
  } else if (st.moving){
    const ph = w.walkT * S.pace;
    if (S.sync){ const h = Math.sin(ph); P.legL = P.legR = h * S.stride * .6; P.armLF = P.armRF = -h * S.arm; P.armLO = P.armRO = .35 + Math.abs(h) * .3; }
    else { P.legL = Math.sin(ph) * S.stride; P.legR = -P.legL; P.armLF = -Math.sin(ph) * S.arm; P.armRF = Math.sin(ph) * S.arm; P.armLO = P.armRO = .18; }
    P.head = (S.low || 0) + Math.abs(Math.sin(ph)) * S.head; P.headZ = Math.sin(ph) * (S.sway || .03);
    P.tail = Math.sin(ph * .5 * (S.tailSp || 1)) * S.tail; snap = .002;
  }
  if (st.aiming && !st.win && w.st !== 2){
    const elev = Math.atan2(-Math.sin(st.aim), Math.abs(Math.cos(st.aim)));
    P['arm' + near + 'F'] = 1.45 + elev * .9; P['arm' + near + 'O'] = .15; P['arm' + far + 'F'] = .25; P['arm' + far + 'O'] = .3; P.head = -elev * .25;
  }
  if (w.throwT > 0){ const f = 1 - w.throwT / .4; P['arm' + near + 'F'] = f < .35 ? 1.2 - f / .35 * 2.1 : -.9 + Math.min(1, (f - .35) / .3) * 3.3; P['arm' + near + 'O'] = .2; P['arm' + far + 'O'] = .5; P.head = f < .35 ? -.12 : .12; snap = .000001; }
  if (w.swing > 0){ const f = (.35 - w.swing) / .35; P['arm' + near + 'F'] = -.6 + f * 3; P['arm' + near + 'O'] = .4; P['arm' + far + 'O'] = .5; snap = .000001; }
  if (w.hurtT > 0){ P.armLO = P.armRO = 1 + Math.sin(now / 30) * .15; P.head = -.25; P.headZ = Math.sin(now / 40) * .15; snap = .00005; }
  if (w.crouch > 0){ P.legL = P.legR = -.25; P.armLO = P.armRO = .45; }
  const k = 1 - Math.pow(snap, dt), cur = rg.pose;
  for (const key of POSE_KEYS){ const v = P[key] || 0; cur[key] = cur[key] == null ? v : cur[key] + (v - cur[key]) * k; }
  setPose(rg.U, rg.R, cur);
}
// Pof tipi karakterler: kol/bacak yok; ayaklar adım atar, gözler nişana bakar, gövde basılır/uzar
function animatePof(w, o, st, dt, now){
  const U = o.userData.pof; if (!U) return;
  const t = now / 1000 + w.id;
  if (U.feet){ U.feet.forEach((f, i) => { const s = i ? 1 : -1; f.position.x = .15 + (st.moving ? Math.sin(w.walkT * 1.25 + i * Math.PI) * .28 : 0); f.position.y = .12 + (st.moving ? Math.max(0, Math.sin(w.walkT * 1.25 + i * Math.PI)) * .18 : 0) + (w.st === 2 ? .15 : 0); }); }
  if (U.pupils){ const a = st.aiming ? st.aim : 0, py = st.aiming ? clamp(-Math.sin(a), -.7, .7) * .06 : Math.sin(t * .8) * .02;
    for (const p of U.pupils){ p.position.y = .2 + py + (w.hurtT > 0 ? Math.sin(now / 40) * .03 : 0); } }
  if (U.prop) U.prop.rotation.y += dt * (w.st === 2 ? 30 : 6);
  if (U.bulb) U.bulb.material.color.setHSL(.97, 1, .55 + Math.sin(t * 6) * .15);
  if (U.face) U.face.rotation.z = st.aiming ? clamp(-Math.sin(st.aim) * .25, -.25, .25) : Math.sin(t * 1.1) * .03;
}

/* ---------------- parçacıklar ---------------- */
const PMAX = 900;
const parts = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: .95, depthWrite: false }), PMAX);
parts.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(PMAX * 3), 3);
parts.frustumCulled = false; parts.renderOrder = 15; parts.position.z = 30; scene.add(parts);
// duman ayrı katmanda: yumuşak kenarlı, yavaş büyüyen
const smokeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t_ = new THREE.CanvasTexture(c); return t_; })();
const SMAX = 160;
const smokes = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: smokeTex, transparent: true, opacity: .55, depthWrite: false }), SMAX);
smokes.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SMAX * 3), 3);
smokes.frustumCulled = false; smokes.renderOrder = 14; smokes.position.z = 28; scene.add(smokes);
const smokeA = new THREE.InstancedBufferAttribute(new Float32Array(SMAX), 1); smokes.geometry.setAttribute('aA', smokeA);
smokes.material.onBeforeCompile = sh => {
  sh.vertexShader = 'attribute float aA; varying float vA;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = aA;');
  sh.fragmentShader = 'varying float vA;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= vA;');
};
const P = []; for (let i = 0; i < PMAX; i++) P.push({ life: 0 });
const SM = []; for (let i = 0; i < SMAX; i++) SM.push({ life: 0 });
let pNext = 0, sNext = 0; const _m = new THREE.Matrix4(), _c = new THREE.Color(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function spawn(x, y, vx, vy, size, color, life, grav = 300, shrink = 1){
  const idx = pNext, p = P[idx]; pNext = (pNext + 1) % PMAX;
  Object.assign(p, { x, y, vx, vy, size, life, max: life, grav, shrink }); _c.set(color); parts.setColorAt(idx, _c);
}
function smoke(x, y, vx, vy, size, color, life){
  const idx = sNext, p = SM[idx]; sNext = (sNext + 1) % SMAX;
  Object.assign(p, { x, y, vx, vy, size, life, max: life }); _c.set(color); smokes.setColorAt(idx, _c);
}
function updateParts(dt){
  for (let i = 0; i < PMAX; i++){
    const p = P[i];
    if (p.life <= 0){ if (p.max){ p.max = 0; _m.makeScale(0, 0, 0); parts.setMatrixAt(i, _m); } continue; }
    p.life -= dt; p.vy += p.grav * dt; p.vx *= .985; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.grav > 200 && solidAt(p.x, p.y)){ p.vy *= -.25; p.vx *= .5; p.y -= 1; }
    const f = Math.max(0, p.life / p.max), s = p.size * (p.shrink ? (.3 + .7 * f) : 1);
    _m.compose(_p.set(p.x, -p.y, 0), _q, _s.set(s, s, 1)); parts.setMatrixAt(i, _m);
  }
  for (let i = 0; i < SMAX; i++){
    const p = SM[i];
    if (p.life <= 0){ if (p.max){ p.max = 0; _m.makeScale(0, 0, 0); smokes.setMatrixAt(i, _m); } continue; }
    p.life -= dt; p.vx *= .97; p.vy = p.vy * .97 - 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    const f = Math.max(0, p.life / p.max), s = p.size * (1.6 - f * .9);
    _m.compose(_p.set(p.x, -p.y, 0), _q, _s.set(s, s, 1)); smokes.setMatrixAt(i, _m);
    smokeA.setX(i, Math.min(1, f * 1.6) * Math.min(1, (p.max - p.life) * 8));   // yumuşakça belirir ve solar
  }
  smokeA.needsUpdate = true;
  parts.instanceMatrix.needsUpdate = true; parts.instanceColor.needsUpdate = true;
  smokes.instanceMatrix.needsUpdate = true; smokes.instanceColor.needsUpdate = true;
}
const SMOKE_COL = () => E && E.name === 'snow' ? '#b9c0cc' : E && E.name === 'night' ? '#3d4256' : E ? '#5d5650' : '#f4efe9';
function explosionFx(x, y, r){
  const big = r > 40;
  for (let i = 0; i < 16; i++){ const a = Math.random() * 6.28, s = Math.random() * r * 1.6; spawn(x, y, Math.cos(a) * s * 2, Math.sin(a) * s * 2 - 60, r * (.25 + Math.random() * .25), i % 3 ? '#ffd27a' : '#ff7a2f', .3 + Math.random() * .2, -40); }
  for (let i = 0; i < 6; i++) spawn(x + (Math.random() - .5) * r * .5, y + (Math.random() - .5) * r * .5, 0, -20, r * (.5 + Math.random() * .3), '#fff4d0', .12 + Math.random() * .08, 0);
  for (let i = 0; i < (big ? 14 : 9); i++){ const a = Math.random() * 6.28, s = 20 + Math.random() * 50; smoke(x + Math.cos(a) * r * .4, y + Math.sin(a) * r * .4, Math.cos(a) * s, Math.sin(a) * s - 30, r * (.45 + Math.random() * .35), SMOKE_COL(), 1.4 + Math.random() * 1.2); }
  for (let i = 0; i < 26; i++){ const a = -Math.PI * Math.random(), s = 160 + Math.random() * 340; spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, 1.8 + Math.random() * 3.2, i % 4 ? soilColor() : topColor(), 1.2 + Math.random() * .8, 760, 0); }
  for (let i = 0; i < 10; i++){ const a = Math.random() * 6.28, s = 200 + Math.random() * 300; spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, 1.2, '#ffe9a8', .35 + Math.random() * .3, 400, 1); }
  ring(x, y, r); boomLight.position.set(x, -y, 120); boomLight.intensity = big ? 9 : 6; boomLight.distance = r * 9;
}
const rings = [];
const ringGeo = new THREE.RingGeometry(.9, 1, 48);
function ring(x, y, r, col = '#fff3d0'){ const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .8, depthWrite: false })); m.position.set(x, -y, 40); m.renderOrder = 16; m.userData = { t: 0, r }; scene.add(m); rings.push(m); }
function splashFx(x, y){ for (let i = 0; i < 30; i++){ const a = -Math.PI / 2 + (Math.random() - .5) * 1.1, s = 140 + Math.random() * 260; spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, 2 + Math.random() * 3, i % 2 ? '#e8fbff' : '#9fd8f0', .9 + Math.random() * .5, 650, 1); } for (let i = 0; i < 5; i++) smoke(x + (Math.random() - .5) * 30, y - 4, (Math.random() - .5) * 30, -20, 14 + Math.random() * 10, '#dff4ff', 1 + Math.random()); }

/* ---------------- oyun nesneleri ---------------- */
const worms = new Map();
let teams = [], myId = null, myTeam = -1, inGame = false, phase = 'wait', isPub = true, hostId = null, roomCode = '', roomUrl = '';
let state = null, cur = null, turnTeam = -1, turnWid = null, turnLeft = 0, turnSub = 0, wind = 0, ammo = {}, lastSec = -1, myTurns = 0, x2 = 0, moved = 0;
const projs = new Map(), mines = new Map(), barrels = new Map(), crates = new Map();
const graves = [];
const hookLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#c9b79a' }));
hookLine.renderOrder = 12; hookLine.visible = false; scene.add(hookLine);
const shotLines = [];
const M = (c, r = .6, m = 0, e) => { const mt = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }); if (e){ mt.emissive.set(e); mt.emissiveIntensity = 1; } return mt; };
const MAT = { metal: M('#8a919c', .35, .7), dark: M('#2b2f36', .5, .4), red: M('#c7372f', .45, .2), olive: M('#5d6b3a', .7, .1), wood: M('#8a5a33', .8), brass: M('#c9a24a', .35, .7), glow: new THREE.MeshBasicMaterial({ color: '#ffd27a' }), white: M('#e8e6e2', .5), green: M('#3f8f5a', .5) };
function makeProj(kind){
  const g = new THREE.Group();
  if (kind === 'roket' || kind === 'fuze' || kind === 'gudum'){
    const body = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 14, 14), kind === 'gudum' ? MAT.dark : MAT.white); body.rotation.z = -Math.PI / 2; g.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(2.6, 7, 14), kind === 'gudum' ? M('#e8b04a', .4, .5) : MAT.red); nose.rotation.z = -Math.PI / 2; nose.position.x = 10.5; g.add(nose);
    for (let i = 0; i < 4; i++){ const f = new THREE.Mesh(new THREE.BoxGeometry(5, .6, 4), MAT.dark); f.position.x = -6; f.rotation.x = i * Math.PI / 2; f.position.y = 0; g.add(f); f.translateY(3); }
    const fl = new THREE.Mesh(new THREE.ConeGeometry(2.2, 9, 10), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: .9 })); fl.rotation.z = Math.PI / 2; fl.position.x = -11.5; g.add(fl); g.userData.flame = fl;
    if (kind === 'gudum'){ const l = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b3b' })); l.position.set(4, 2.6, 0); g.add(l); g.userData.blink = l; }
  } else if (kind === 'bomba'){
    const b = new THREE.Mesh(new THREE.SphereGeometry(5.6, 16, 12), MAT.olive); b.scale.set(1, 1.15, 1); g.add(b);
    for (let i = 0; i < 3; i++){ const r = new THREE.Mesh(new THREE.TorusGeometry(5.65, .45, 6, 20), M('#46522a', .8)); r.rotation.x = Math.PI / 2; r.position.y = (i - 1) * 2.6; r.scale.setScalar(1 - Math.abs(i - 1) * .14); g.add(r); }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.2, 3, 10), MAT.metal); cap.position.y = 7; g.add(cap);
    const lev = new THREE.Mesh(new THREE.BoxGeometry(1, 7, 1.2), MAT.metal); lev.position.set(2.2, 4.5, 0); lev.rotation.z = -.25; g.add(lev);
    const spark = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 6), MAT.glow); spark.position.y = 9.5; g.add(spark); g.userData.spark = spark;
  } else if (kind === 'parcali' || kind === 'bomblet'){
    const s = kind === 'bomblet' ? 2.4 : 3.4, n = kind === 'bomblet' ? 1 : 5;
    for (let i = 0; i < n; i++){ const b = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 8), M(i % 2 ? '#6b2f2a' : '#843a31', .5, .3)); b.position.set(Math.cos(i * 2.4) * s * .9 * (n > 1), Math.sin(i * 2.4) * s * .9 * (n > 1), Math.sin(i) * 2); g.add(b); }
    if (kind === 'parcali'){ const band = new THREE.Mesh(new THREE.TorusGeometry(s * 1.5, .6, 6, 18), MAT.brass); band.rotation.x = Math.PI / 2; g.add(band); }
  }
  g.position.z = 10; g.renderOrder = 10; scene.add(g); return g;
}
function makeMine(){
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(7, 8, 4.5, 20), MAT.dark); b.position.y = 2.2; g.add(b);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(4, 5, 2.2, 16), MAT.metal); top.position.y = 5.2; g.add(top);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b3b' })); eye.position.set(0, 6.8, 0); g.add(eye); g.userData.eye = eye;
  scene.add(g); return g;
}
function makeBarrel(){
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 22, 20), M('#b03a2e', .55, .3)); b.position.y = 11; g.add(b);
  for (const y of [3, 11, 19]){ const r = new THREE.Mesh(new THREE.TorusGeometry(8.1, .7, 6, 22), M('#4a3f3c', .4, .6)); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
  const s = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ color: '#f0c23b' })); s.position.set(0, 11, 8.15); s.rotation.z = Math.PI / 4; g.add(s);
  scene.add(g); return g;
}
function makeCrate(kind){
  const g = new THREE.Group();
  const col = kind === 'hp' ? '#e9e6df' : kind === 'x2' ? '#3a3f4a' : '#9a6a3c';
  const b = new THREE.Mesh(new THREE.BoxGeometry(18, 16, 16), M(col, .75)); b.position.y = 8; g.add(b);
  for (const [w, h, x, y] of [[18.4, 2, 0, 1], [18.4, 2, 0, 15], [2, 16.4, -8, 8], [2, 16.4, 8, 8]]){ const e = new THREE.Mesh(new THREE.BoxGeometry(w, h, 16.4), M(kind === 'hp' ? '#cfcac0' : kind === 'x2' ? '#e8b04a' : '#6b4524', .8)); e.position.set(x, y, 0); g.add(e); }
  if (kind === 'hp'){ for (const [w, h] of [[10, 3.4], [3.4, 10]]){ const c = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#3fae6a' })); c.position.set(0, 8, 8.25); g.add(c); } }
  else if (kind === 'x2'){ const c = new THREE.Mesh(new THREE.CircleGeometry(4.2, 20), new THREE.MeshBasicMaterial({ color: '#ff5a4f' })); c.position.set(0, 8, 8.25); g.add(c); }
  const chute = new THREE.Mesh(new THREE.SphereGeometry(20, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: kind === 'hp' ? '#e6e1d6' : '#d06a3a', side: THREE.DoubleSide, roughness: .85 }));
  chute.position.y = 46; chute.scale.y = .55; g.add(chute); g.userData.chute = chute;
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-8, 16, 0), new THREE.Vector3(-18, 44, 0), new THREE.Vector3(8, 16, 0), new THREE.Vector3(18, 44, 0)]), new THREE.LineBasicMaterial({ color: '#ddd' }));
  chute.add(lines); lines.position.y = -46; lines.scale.y = 1 / .55;
  scene.add(g); return g;
}
function makeGrave(x, y, color){
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.CapsuleGeometry(6, 8, 6, 12), M('#8d8a92', .95)); s.position.y = 9; s.scale.z = .5; g.add(s);
  const base = new THREE.Mesh(new THREE.BoxGeometry(16, 3, 8), M('#6f6c74', .95)); base.position.y = 1.5; g.add(base);
  const paw = new THREE.Mesh(new THREE.CircleGeometry(2.4, 14), new THREE.MeshBasicMaterial({ color })); paw.position.set(0, 10, 3.3); g.add(paw);
  g.position.set(x, -y, 0); g.userData = { x, y, vy: 0 }; scene.add(g); graves.push(g);
}
function syncMap(map, rows, make, upd){
  const seen = new Set();
  for (const r of rows){ seen.add(r[0]); let o = map.get(r[0]); if (!o){ o = make(r); map.set(r[0], o); } upd(o, r); }
  for (const [id, o] of map) if (!seen.has(id)){ scene.remove(o); map.delete(id); }
}
// eldeki silah (3B, nişan yönüne döner)
function makeHeld(kind){
  const g = new THREE.Group();
  const tube = (len, rad, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, 12), mat); m.rotation.z = -Math.PI / 2; m.position.x = len / 2 - 4; return m; };
  if (kind === 'roket' || kind === 'gudum'){ g.add(tube(22, 2.8, kind === 'gudum' ? MAT.dark : MAT.olive)); const s = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 3), MAT.dark); s.position.set(4, 3.5, 0); g.add(s); if (kind === 'gudum'){ const l = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial({ color: '#ff3b3b' })); l.position.set(6, 5.5, 0); g.add(l); } }
  else if (kind === 'bomba' || kind === 'parcali'){ const p = makeProj(kind); scene.remove(p); p.position.set(6, 0, 0); p.scale.setScalar(.85); g.add(p); }
  else if (kind === 'cift'){ g.add(tube(24, 1.4, MAT.dark)); const t2 = tube(24, 1.4, MAT.dark); t2.position.y = 2.6; g.add(t2); const st = new THREE.Mesh(new THREE.BoxGeometry(9, 4, 3), MAT.wood); st.position.set(-6, -.5, 0); st.rotation.z = -.2; g.add(st); }
  else if (kind === 'sopa'){ const b = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 1, 24, 10), MAT.wood); b.rotation.z = -Math.PI / 2; b.position.x = 9; g.add(b); }
  else if (kind === 'mayin'){ const m = makeMine(); scene.remove(m); m.position.set(6, -3, 0); m.scale.setScalar(.7); g.add(m); }
  else if (kind === 'hava'){ const r = new THREE.Mesh(new THREE.BoxGeometry(6, 9, 4), MAT.olive); r.position.set(5, 0, 0); g.add(r); const a = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, 9), MAT.dark); a.position.set(7, 8, 0); g.add(a); }
  else if (kind === 'isinla'){ const o = new THREE.Mesh(new THREE.IcosahedronGeometry(3.4, 1), new THREE.MeshBasicMaterial({ color: '#9fe8ff' })); o.position.x = 7; g.add(o); g.userData.spin = o; }
  else if (kind === 'kanca'){ g.add(tube(14, 2, MAT.metal)); const h = new THREE.Mesh(new THREE.TorusGeometry(3, .7, 6, 12, Math.PI * 1.4), MAT.metal); h.position.x = 12; g.add(h); }
  else if (kind === 'jet'){ for (const z of [-2.5, 2.5]){ const c = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 10, 10), MAT.red); c.position.set(-7, 0, z); g.add(c); } }
  return g;
}
const heldObj = new THREE.Group(); heldObj.renderOrder = 25; scene.add(heldObj); let heldKind = null;
function setHeld(kind){ if (heldKind === kind) return; heldKind = kind; heldObj.clear(); if (kind && kind !== 'jet') heldObj.add(makeHeld(kind)); }
// jet çanta: uçan karakterin sırtında, alevli
const jetPack = makeHeld('jet'); jetPack.visible = false; scene.add(jetPack);
const jetFlame = new THREE.Mesh(new THREE.ConeGeometry(2.6, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: .85 })); jetFlame.rotation.z = Math.PI; jetPack.add(jetFlame); jetFlame.position.set(-7, -9, 0);

/* ---------------- arayüz yardımcıları ---------------- */
let annT = 0, annPri = 0;
function announce(big, sm, { ms = 1500, hot = false, pri = 1, sound = true } = {}){
  const now = performance.now(); if (now < annT && pri < annPri) return;
  annT = now + ms * .7; annPri = pri;
  const c = $('#ann'); $('#abig').textContent = big; $('#asm').textContent = sm || '';
  c.classList.remove('hidden', 'pop'); c.classList.toggle('hot', hot); void c.offsetWidth; c.classList.add('pop');
  if (sound) voiceFx();
  clearTimeout(announce._t); announce._t = setTimeout(() => c.classList.add('hidden'), ms);
}
function feed(s){ const d = document.createElement('div'); d.textContent = s; $('#feed').appendChild(d); setTimeout(() => d.remove(), 3500); while ($('#feed').children.length > 4) $('#feed').firstChild.remove(); }
function toast(s){ const e = $('#toast'); e.textContent = s; e.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => e.classList.remove('on'), 1800); }
function whiteFlash(a = .35){ if (reduceMotion) return; const f = $('#flashw'); f.style.transition = 'none'; f.style.opacity = a; requestAnimationFrame(() => { f.style.transition = 'opacity .45s'; f.style.opacity = 0; }); }
const v3 = new THREE.Vector3();
function toScreen(x, y){ v3.set(x, -y, 0).project(cam); return [(v3.x * .5 + .5) * innerWidth, (-v3.y * .5 + .5) * innerHeight]; }
function floatText(x, y, s, cls){ const [sx, sy] = toScreen(x, y); const d = document.createElement('div'); d.className = 'pts ' + (cls || ''); d.textContent = s; d.style.left = sx + 'px'; d.style.top = sy + 'px'; $('#hud').appendChild(d); setTimeout(() => d.remove(), 1300); }
const wname = id => { const w = worms.get(id); return w ? w.name : ''; };
const teamName = T_ => T_.pid === myId ? t('you') : T_.name;
const teamLabel = T_ => T_.sp === 'pof' ? t('ch')[(T_.lk || {}).ch || 'pof'] : t('sp')[T_.sp];
function setIcons(){ $('#mute').innerHTML = ic(muted ? 'mute' : 'sound'); $('#mus').innerHTML = ic(musicOn ? 'music' : 'musicoff'); }
setIcons();

/* ---------------- lobi ---------------- */
let me = Object.assign({ name: 'Oyuncu', sp: 'pof' }, store.get('me', {}));
{ const pn = pofGet('name'); if (pn) me.name = String(pn); }
if (!store.get('v2', false)){ me.sp = 'pof'; store.set('v2', true); store.set('me', me); }
const myLook = () => ({ ch: pofGet('char') || 'pof', col: pofGet('color') || '#ff6b8b', hat: pofGet('hat') || 'none', eyes: pofGet('eyes') || 'round', skin: pofGet('skin') || 'fur' });
let stars = store.get('stars', 0);
const DEV = !!pofGet('dev');
const spLocked = s => !DEV && stars < s.need;
const unlockedSp = () => SPECIES.filter(s => !spLocked(s)).map(s => s.id);
if (!unlockedSp().includes(me.sp)) me.sp = 'pof';
const SPECIAL = ['parcali', 'cift', 'sopa', 'mayin', 'hava', 'isinla', 'kanca', 'jet', 'gudum'];
let loadout = store.get('lo', ['parcali', 'hava', 'jet', 'gudum']).filter(k => SPECIAL.includes(k)).slice(0, 4);
while (loadout.length < 4){ loadout.push(SPECIAL.find(k => !loadout.includes(k))); }
function buildBag(){
  $('#bagi').innerHTML = ['roket', 'bomba'].map(k => `<span class="fix" title="${t('w')[k]}">${ic(k)}</span>`).join('') + loadout.map(k => `<span title="${t('w')[k]}">${ic(k)}</span>`).join('');
  $('#bgrid').innerHTML = ['roket', 'bomba'].map(k => `<div class="bi on fix">${ic(k)}<span>${t('w')[k]}<small>${t('wd')[k]} · ${t('always')}</small></span></div>`).join('') +
    SPECIAL.map(k => `<button class="bi ${loadout.includes(k) ? 'on' : ''}" data-k="${k}">${ic(k)}<span>${t('w')[k]}<small>${t('wd')[k]}</small></span></button>`).join('');
  $('#bcount').textContent = t('bagn', { n: loadout.length });
  document.querySelectorAll('#bgrid button.bi').forEach(b => b.onclick = () => {
    const k = b.dataset.k; audio();
    if (loadout.includes(k)) loadout = loadout.filter(q => q !== k);
    else if (loadout.length < 4) loadout.push(k); else { loadout.shift(); loadout.push(k); }
    sfx.pick(); store.set('lo', loadout); buildBag();
  });
}
$('#bagbtn').onclick = () => { audio(); buildBag(); $('#bagc').classList.remove('hidden'); };
$('#bagok').onclick = () => { while (loadout.length < 4){ const f = SPECIAL.find(k => !loadout.includes(k)); loadout.push(f); } store.set('lo', loadout); buildBag(); $('#bagc').classList.add('hidden'); };
function buildLobby(){
  const txt = { backt: 'back', tagline: 'tag', playt: 'play', create: 'create', showjoin: 'withcode', joinbtn: 'join', pickt: 'pick', bagl: 'bag', bagbtn: 'change', bagh: 'bagh', bags: 'bags', bagok: 'ok', learn: 'learn',
    fh: 'fh', fp: 'fp', fyes: 'fyes', fno: 'fno', th: 'th', tp: 'tp', tplay: 'tplay', tmenu: 'tmenu', cnext: 'next', wtitle: 'wtitle', wsub: 'wsub', wgo: 'wgo', wcopy: 'share', endmenu: 'menu', connmenu: 'menu', lostt: 'lost', lostp: 'lostp', retry: 'retry', firet: 'fire', rott: 'rot', x2t: 'x2', fuelt: 'fuel' };
  for (const id in txt){ const e = document.getElementById(id); if (e) e.textContent = t(txt[id]); }
  buildBag();
  $('#title').firstChild.textContent = lang === 'en' ? 'Paw Brawl' : 'Pati Savaşı'; document.title = lang === 'en' ? 'Paw Brawl' : 'Pati Savaşı';
  $('#starn').textContent = stars;
  $('#tips').innerHTML = T[lang].tips.map(r => `<li>${ic(r[0])}<span>${r[1]}</span></li>`).join('');
  const lk = myLook();
  $('#roster').innerHTML = SPECIES.map(s => `<button class="rc ${s.id === me.sp ? 'on' : ''} ${spLocked(s) ? 'locked' : ''} ${s.id === 'pof' ? 'me' : ''}" data-sp="${s.id}" aria-label="${t('sp')[s.id]}" title="${t('sp')[s.id]}">${avatar(s.id, lk)}${spLocked(s) ? `<span class="lk">${s.need}★</span>` : ''}</button>`).join('');
  $('#pickname').textContent = me.sp === 'pof' ? t('ch')[lk.ch] + ' · ' + t('sp').pof : t('sp')[me.sp];
  document.querySelectorAll('.rc').forEach(b => b.onclick = () => {
    const s = SPECIES.find(q => q.id === b.dataset.sp); audio();
    if (spLocked(s)){ toast(t('locked', { n: s.need })); sfx.bounce(); return; }
    me.sp = s.id; store.set('me', me); sfx.pick(); buildLobby(); showPreview(true);
  });
}
buildLobby();

// lobi sahnesi: gerçek bir harita parçası, üstünde takımın üç üyesi
const LOBBY_SEED = 4;
let lobby = null;
function setupLobbyWorld(){
  const G = TR.generate(LOBBY_SEED); mask = G.mask; mapTheme = G.theme; burn = new Uint8Array(WW * WH);
  applyEnv(LOBBY_SEED); paint(0, 0, WW - 1, WH - 1); waterLevel = waterShown = TR.WATER;
  // düz ve geniş bir tepe bul
  const surf = x => { for (let y = 120; y < TR.WATER - 80; y++) if (mask[y * WW + x]) return y; return -1; };
  let best = { x: 1100, y: 600, s: 1e9 };
  for (let a = 300; a < WW - 400; a += 20){ const ys = []; for (let x = a; x <= a + 150; x += 10) ys.push(surf(x)); if (ys.some(y => y < 0)) continue; const s = Math.max(...ys) - Math.min(...ys) + Math.abs(ys[7] - 560) * .2; if (s < best.s) best = { x: a + 75, y: Math.min(...ys), s }; }
  lobby = { x: best.x, y: best.y, f: [] };
}
function showPreview(hop){
  if (!lobby) return;
  for (const f of lobby.f) scene.remove(f.obj);
  lobby.f = [];
  if (me.sp !== 'pof' && !modelsReady) return;
  const lk = myLook();
  [-46, 0, 46].forEach((dx, i) => {
    const obj = makeFighter(me.sp, lk); obj.userData.ring.visible = false; scene.add(obj);
    let y = lobby.y; const x = lobby.x + dx; while (y > 0 && solidAt(x, y)) y--; while (!solidAt(x, y + 1) && y < WH - 1) y++;
    lobby.f.push({ obj, w: { id: i + 1, x, y, st: 1, yaw: (i - 1) * .7, walkT: 0, hurtT: 0, throwT: 0, crouch: 0, win: hop ? 1.4 + i * .15 : 0 } });
  });
}
function animLobby(dt, now){
  for (const f of lobby.f){
    const w = f.w, o = f.obj, inner = o.userData.inner;
    w.win = Math.max(0, (w.win || 0) - dt);
    const tt = now / 1000 + w.id;
    o.position.set(w.x, -w.y, 0);
    const tgt = (w.id - 2) * .65 + Math.sin(tt * .5) * .2;
    w.yaw = lerp(w.yaw, w.win ? Math.sin(tt * 3) * 1.2 : tgt, 1 - Math.pow(.02, dt)); o.rotation.y = w.yaw;
    const br = Math.sin(tt * 2.3); let py = 0, sy = 1 + br * .025, sx = 1 - br * .012, rz = 0;
    if (w.win){ py = Math.abs(Math.sin(tt * 7)) * 14; rz = Math.sin(tt * 3.5) * .25; sy *= 1 + Math.sin(tt * 14) * .05; }
    inner.position.y = py; inner.rotation.z = rz; inner.scale.set(sx, sy, sx);
    animatePose(w, o, { win: w.win > 0, moving: false }, dt, now);
  }
}
modelsP.then(() => { if (!inGame && me.sp !== 'pof') showPreview(); });
setupLobbyWorld(); showPreview();
canvas.addEventListener('pointerdown', e => {
  if (inGame || !lobby) return; audio();
  const [x, y] = screenToWorld(e.clientX, e.clientY);
  for (const f of lobby.f) if (Math.abs(f.w.x - x) < 22 && y > f.w.y - 50 && y < f.w.y + 6){ f.w.win = 1.6; sfx.jump(); }
});

/* ---------------- ağ ---------------- */
let ws = null;
const urlCode = new URLSearchParams(location.search).get('oda');
if (urlCode){ $('#joinrow').classList.remove('hidden'); $('#code').value = urlCode.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); }
function showErr(k){ const e = $('#err'); e.textContent = t(k); e.classList.remove('hidden'); setTimeout(() => e.classList.add('hidden'), 3500); }
$('#play').onclick = () => { if (!store.get('tutDone', false)){ audio(); $('#firstc').classList.remove('hidden'); return; } start({}); };
$('#fyes').onclick = () => { $('#firstc').classList.add('hidden'); startTut(); };
$('#fno').onclick = () => { $('#firstc').classList.add('hidden'); store.set('tutDone', true); start({}); };
$('#learn').onclick = () => startTut();
$('#tplay').onclick = () => { location.href = location.pathname + '?go=1'; };
$('#tmenu').onclick = () => { location.href = '/'; };
if (new URLSearchParams(location.search).get('go')) { const c = urlCode ? urlCode.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) : ''; history.replaceState(null, '', location.pathname + (c ? '?oda=' + c : '')); (me.sp === 'pof' ? Promise.resolve() : modelsP).then(() => start(c.length === 4 ? { room: c } : {})); }
$('#create').onclick = () => start({ create: true });
$('#showjoin').onclick = () => { $('#joinrow').classList.toggle('hidden'); if (!$('#joinrow').classList.contains('hidden')) $('#code').focus(); };
$('#code').oninput = () => { $('#code').value = $('#code').value.toUpperCase().replace(/[^A-Z]/g, ''); };
$('#joinbtn').onclick = () => { const c = $('#code').value; if (c.length !== 4) return showErr('noroom'); start({ room: c }); };
$('#code').onkeydown = e => { if (e.key === 'Enter') $('#joinbtn').click(); };
$('#retry').onclick = () => { $('#conn').classList.add('hidden'); start({ room: roomCode }); };
$('#quit').onclick = () => PofQuit.ask(() => { location.href = '/'; });
addEventListener('keydown', e => { if (e.key === 'Escape' && !PofQuit.isOpen()) $('#quit').click(); });
$('#mute').onclick = () => { muted = !muted; store.set('mute', muted); setIcons(); setMusic(music.on); };
$('#mus').onclick = () => { audio(); musicOn = !musicOn; store.set('music', musicOn); setIcons(); setMusic(music.on); };

async function start(opts){
  audio();
  $('#play').disabled = $('#create').disabled = true;
  // hayvan takımları için modeller lazım (eğitimdeki kukla da bir hayvan)
  if (!modelsReady){ $('#loading').textContent = t('loadingm'); $('#loading').classList.remove('hidden'); await modelsP; }
  $('#loading').textContent = t('connecting'); $('#loading').classList.remove('hidden');
  const slow = setTimeout(() => { $('#loading').textContent = t('waking'); }, 3500);
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  ws.onopen = () => ws.send(JSON.stringify({ t: 'join', game: 'war', name: me.name, sp: me.sp, lk: myLook(), lo: loadout, ...opts }));
  ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch { return; } onMsg(m, slow); };
  ws.onclose = () => { clearTimeout(slow); $('#loading').classList.add('hidden'); $('#play').disabled = $('#create').disabled = false; if (inGame) $('#conn').classList.remove('hidden'); else showErr('lost'); inGame = false; setMusic(false); };
}
function send(m){ if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }

function onMsg(m, slow){
  if (m.t === 'err'){ clearTimeout(slow); $('#loading').classList.add('hidden'); $('#play').disabled = $('#create').disabled = false; showErr(m.e); ws.onclose = null; ws.close(); return; }
  if (m.t === 'welcome'){
    clearTimeout(slow); $('#loading').classList.add('hidden');
    myId = m.id; inGame = true; phase = m.phase; isPub = m.pub; roomCode = m.code;
    if (lobby){ for (const f of lobby.f) scene.remove(f.obj); lobby.f = []; }
    $('#lobby').classList.add('hidden'); $('#hud').classList.remove('hidden');
    roomUrl = location.origin + location.pathname + '?oda=' + m.code;
    if (!m.pub) history.replaceState(null, '', '?oda=' + m.code);
    if (m.pub && m.phase === 'wait') announce(t('wait'), '', { sound: false });
    updateWait(true);
    return;
  }
  if (m.t === 'roster'){ hostId = m.host ?? null; roster = m.list; updateWait(true); return; }
  if (m.t === 'wr'){ newRound(m); return; }
  if (m.t === 'end'){
    phase = 'break';
    const win = m.res.find(r => r.win);
    if (win) for (const w of worms.values()) if (w.team === win.team && w.st){ w.win = true; camFollow = { x: w.x, y: w.y - 30, t: 3 }; }
    if (win){ announce(win.pid === myId ? t('youWin') : t('win', { a: win.name }), '', { ms: 2600, pri: 9, sound: false }); if (win.pid === myId) sfx.win(); else sfx.lose(); }
    music.tension = 0;
    if (tut.on){ setTimeout(() => tutDone(), 1800); return; }
    setTimeout(() => showEnd(m.res, m.next - 3), win ? 2800 : 0); return;
  }
  if (m.t === 's') onState(m);
}
let roster = [];

function newRound(m){
  $('#endc').classList.add('hidden'); $('#waitc').classList.add('hidden');
  const G = TR.generate(m.seed); mask = G.mask; mapTheme = G.theme; burn = new Uint8Array(WW * WH);
  applyEnv(m.seed);
  for (const c of m.cr) crater(c[0], c[1], c[2]);
  paint(0, 0, WW - 1, WH - 1);
  waterLevel = waterShown = m.water;
  for (const w of worms.values()){ scene.remove(w.obj); w.tag.remove(); }
  worms.clear(); [projs, mines, barrels, crates].forEach(mp => { for (const o of mp.values()) scene.remove(o); mp.clear(); });
  graves.forEach(g => scene.remove(g)); graves.length = 0;
  teams = m.teams; myTeam = (teams.find(T_ => T_.pid === myId) || { idx: -1 }).idx;
  for (const T_ of teams) for (const wi of T_.worms){
    const obj = makeFighter(T_.sp, T_.lk || {}); obj.userData.ring.material.color.set(T_.color); scene.add(obj);
    const tag = document.createElement('div'); tag.className = 'tag'; tag.innerHTML = `<span class="n">${esc(wi.name)}</span><span class="h"><i><em style="background:${T_.color};width:100%"></em></i><b>100</b></span>`; $('#tags').appendChild(tag);
    worms.set(wi.id, { id: wi.id, team: T_.idx, name: wi.name, obj, tag, x: 0, y: 0, sx: null, sy: 0, hp: 100, shownHp: 100, face: 1, st: 1, yaw: 0, spin: 0, walkT: 0, squash: 0, hurtT: 0, jet: -1 });
  }
  phase = 'intro'; camFollow = null; freeCam = 0; turnDmg = 0; selfAnn = false;
  buildTeams();
  announce(t('intro'), t('introSub'), { ms: 2200, pri: 5 }); sfx.turn();
  music.tension = 0; music.sd = 0; setMusic(true); gameT0 = performance.now();
}
function buildTeams(){
  $('#teams').innerHTML = teams.map(T_ => `<div class="tm glass" data-t="${T_.idx}"><span class="av">${avatar(T_.sp, T_.lk)}</span><span class="nm">${esc(teamName(T_))}</span><span class="hp">300</span><i class="bar" style="background:${T_.color}"></i></div>`).join('');
}
function updateTeams(){
  for (const T_ of teams){
    const el = document.querySelector(`.tm[data-t="${T_.idx}"]`); if (!el) continue;
    let hp = 0; for (const wi of T_.worms){ const w = worms.get(wi.id); if (w && w.st) hp += w.hp; }
    el.querySelector('.bar').style.width = clamp(hp / (T_.worms.length * 100) * 100, 0, 100) + '%'; el.querySelector('.hp').textContent = hp;
    el.classList.toggle('cur', T_.idx === turnTeam); el.classList.toggle('out', hp <= 0);
  }
}

let turnDmg = 0, selfAnn = false;
function onState(m){
  state = m; phase = m.ph; wind = m.wind;
  if (m.wl != null) waterLevel = m.wl;
  for (const r of m.wo){
    const w = worms.get(r[0]); if (!w) continue;
    if (w.sx == null){ w.x = r[1]; w.y = r[2]; }
    w.sx = r[1]; w.sy = r[2]; w.face = r[4]; w.hp = r[3]; w.st = r[5]; w.jet = r[6] ?? -1;
  }
  if (m.tu){
    const nt = m.tu[1] !== turnWid;
    turnTeam = m.tu[0]; turnWid = m.tu[1]; turnLeft = m.tu[2]; turnSub = m.tu[3];
    if (!mine() || nt){ cur = { w: m.tu[4], a: m.tu[5], c: m.tu[6] }; }
    if (mine() && nt){ aim.a = m.tu[5]; aim.w = ammoOk(aim.w) ? aim.w : 'roket'; target = null; }
    if (!mine()) { cur.w = m.tu[4]; cur.a = m.tu[5]; cur.c = m.tu[6]; }
    ammo = m.am || {}; myTurns = m.tt || 0; x2 = m.x2 || 0; moved = m.mv || 0;
  } else { turnWid = null; turnTeam = -1; }
  syncMap(projs, m.pr, r => makeProj(r[1]), (o, r) => { o.userData.tx = r[2]; o.userData.ty = r[3]; if (o.userData.px == null){ o.userData.px = r[2]; o.userData.py = r[3]; o.position.set(r[2], -r[3], 10); } });
  syncMap(mines, m.mi, () => makeMine(), (o, r) => { o.position.set(r[1], -r[2], 0); o.userData.st = r[3]; });
  syncMap(barrels, m.ba, () => makeBarrel(), (o, r) => { o.position.set(r[1], -r[2], -5); });
  syncMap(crates, m.cr, r => makeCrate(r[3]), (o, r) => { o.userData.tx = r[1]; o.userData.ty = r[2]; if (!o.userData.init){ o.position.set(r[1], -r[2], 0); o.userData.init = 1; } o.userData.land = r[4]; });
  if (m.hk){ const w = worms.get(m.hk[0]); if (w){ hookLine.visible = true; hookLine.userData = { wid: m.hk[0], x: m.hk[1], y: m.hk[2] }; } } else hookLine.visible = false;
  if (m.ev) for (const e of m.ev) onEvent(e);
}
function onEvent(e){
  if (e.k === 'turn'){
    const T_ = teams[e.team]; camFollow = null; freeCam = 0; turnDmg = 0; selfAnn = false;
    if (T_ && T_.pid === myId){ announce(t('yourturn'), wname(e.wid), { ms: 1300, pri: 3, sound: false }); sfx.turn(); if (OPT.vib && navigator.vibrate) try { navigator.vibrate(30); } catch {} $('#wpanel').classList.add('hidden'); }
    else feed((T_ ? teamName(T_) : '') + ' · ' + wname(e.wid));
    target = null; charge = 0; charging = false;
  } else if (e.k === 'sel'){ camFollow = null; if (teams[e.team] && teams[e.team].pid === myId) sfx.pick(); }
  else if (e.k === 'boom'){
    crater(e.x, e.y, e.r); paint(e.x - e.r - 12, e.y - e.r - 30, e.x + e.r + 12, e.y + e.r + 12);
    explosionFx(e.x, e.y, e.r); sfx.boom(e.r > 44); shake = Math.min(16, e.r * .3); camFollow = { x: e.x, y: e.y, t: 1.2 };
    if (OPT.vib && navigator.vibrate && e.r > 40) try { navigator.vibrate(40); } catch {}
  } else if (e.k === 'puff'){ crater(e.x, e.y, e.r); paint(e.x - e.r - 12, e.y - e.r - 30, e.x + e.r + 12, e.y + e.r + 12); for (let i = 0; i < 10; i++) spawn(e.x, e.y, (Math.random() - .5) * 220, -Math.random() * 220, 1.6 + Math.random() * 2, soilColor(), .8, 700, 0); smoke(e.x, e.y, 0, -10, 10, SMOKE_COL(), .8); }
  else if (e.k === 'dmg'){
    const w = worms.get(e.id); if (!w) return;
    floatText(w.x, w.y - 50, '-' + e.n, e.n >= 40 ? 'dmg big' : 'dmg'); w.hurtT = .6; w.hitSpin = 1; sfx.hurt();
    if (w.team !== turnTeam){ turnDmg += e.n; if (turnDmg >= 70 && turnDmg - e.n < 70) announce(t('a_big'), '', { pri: 4 }); else if (e.n >= 45) announce(t('a_hit'), '', { pri: 2, ms: 1100 }); }
    else if (e.n >= 15 && !selfAnn && turnTeam >= 0){ selfAnn = true; announce(t('a_self'), '', { pri: 3, hot: true }); }
  }
  else if (e.k === 'die'){ const w = worms.get(e.id); if (w){ feed(t('died', { a: w.name })); makeGrave(w.x, w.y, (teams[w.team] || {}).color || '#fff'); for (let i = 0; i < 24; i++) spawn(w.x, w.y - 14, (Math.random() - .5) * 320, -Math.random() * 280, 2.5 + Math.random() * 3, (teams[w.team] || {}).color || '#fff', 1, 420); killCam(w); announce(t('a_ko'), w.name, { pri: 5, hot: true }); } }
  else if (e.k === 'drown'){ const w = worms.get(e.id); if (w){ feed(t('drown', { a: w.name })); splashFx(w.x, waterLevel); sfx.splash(); w.sinkT = 1.6; w.y = Math.min(w.y, waterLevel); killCam(w); announce(t('a_splash'), w.name, { pri: 5, hot: true }); } }
  else if (e.k === 'combo'){ announce(t(e.n >= 3 ? 'a_ko3' : 'a_ko2'), teams[e.team] ? teamName(teams[e.team]) : '', { pri: 8, ms: 2000 }); }
  else if (e.k === 'splash'){ splashFx(e.x, e.y); sfx.splash(); }
  else if (e.k === 'fire'){
    if (e.w === 'cift') sfx.shot(); else if (e.w === 'roket' || e.w === 'gudum') { sfx.fire(); sfx.launch(); } else if (e.w === 'bomba' || e.w === 'parcali' || e.w === 'mayin') sfx.throw(); else if (e.w === 'jet') sfx.jet();
    const w = worms.get(e.id); if (w){ w.throwT = .4; if (w.team === myTeam) tut.fired = e.w; if (e.w === 'roket' || e.w === 'cift' || e.w === 'gudum') for (let i = 0; i < 4; i++) smoke(w.x + w.face * 18, w.y - 14, w.face * 20, -10, 6 + Math.random() * 5, SMOKE_COL(), .6); }
  }
  else if (e.k === 'shot'){ addShotLine(e.x0, e.y0, e.x, e.y); }
  else if (e.k === 'bat'){ sfx.bat(); const w = worms.get(e.id); if (w) w.swing = .35; if (e.hit) shake = 8; }
  else if (e.k === 'jump'){ const w = worms.get(e.id); if (w){ sfx.jump(); w.crouch = .12; if (e.b) w.spin = 1; if (w.team === myTeam) tut.jumped = true; } }
  else if (e.k === 'bounce'){ sfx.bounce(); }
  else if (e.k === 'thud'){ const w = worms.get(e.id); if (w) w.squash = .4; sfx.land(); }
  else if (e.k === 'beep'){ sfx.beep(); }
  else if (e.k === 'pick'){ const w = worms.get(e.id); sfx.pick(); if (w){ if (e.what === 'hp') floatText(w.x, w.y - 50, '+' + e.n, 'heal'); else if (e.what === 'x2'){ floatText(w.x, w.y - 50, t('x2'), 'big'); announce(t('a_x2'), '', { pri: 4 }); } else floatText(w.x, w.y - 50, t('w')[e.what], 'heal'); } }
  else if (e.k === 'cratepop'){ for (let i = 0; i < 14; i++) spawn(e.x, e.y - 8, (Math.random() - .5) * 280, -Math.random() * 260, 2.5, '#9a6a3c', .9, 650, 0); }
  else if (e.k === 'tp'){ for (let i = 0; i < 22; i++){ spawn(e.x0, e.y0 - 14, (Math.random() - .5) * 220, (Math.random() - .5) * 220, 2.4, '#bfefff', .7, 0); spawn(e.x, e.y - 14, (Math.random() - .5) * 220, (Math.random() - .5) * 220, 2.4, '#fff3b0', .7, 0); } sfx.tp(); ring(e.x, e.y - 14, 26, '#bfefff'); const w = worms.get(e.id); if (w){ w.x = w.sx = e.x; w.y = w.sy = e.y; } }
  else if (e.k === 'hook'){ sfx.hook(); }
  else if (e.k === 'air'){ feed(t('w').hava); sfx.whoosh(); }
  else if (e.k === 'lock'){ sfx.lock(); ring(e.x, e.y, 30, '#ff5a4f'); }
  else if (e.k === 'x2go'){ feed(t('x2')); }
  else if (e.k === 'sd'){ announce(t('sd'), '', { pri: 6, hot: true }); waterLevel = e.wl; sfx.splash(); music.sd = 1; }
  else if (e.k === 'timeout'){ if (teams[e.team] && teams[e.team].pid === myId) feed(t('timeout')); }
}
function killCam(w){ camFollow = { x: w.x, y: w.y - 20, t: 1.4 }; punch = .16; $('#vign').classList.add('on'); clearTimeout(killCam._t); killCam._t = setTimeout(() => $('#vign').classList.remove('on'), 1100); whiteFlash(.18); }
function addShotLine(x0, y0, x1, y1){
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x0, -y0, 20), new THREE.Vector3(x1, -y1, 20)]), new THREE.LineBasicMaterial({ color: '#fff0c0', transparent: true }));
  l.userData.t = .35; scene.add(l); shotLines.push(l);
  for (let i = 0; i < 8; i++) spawn(x1, y1, (Math.random() - .5) * 180, -Math.random() * 180, 1.8, '#ffe9a0', .4, 300);
  smoke(x1, y1, 0, -10, 8, SMOKE_COL(), .7);
}

/* ---------------- bekleme ve son ---------------- */
function updateWait(list){
  const show = inGame && !isPub && phase === 'wait';
  $('#waitc').classList.toggle('hidden', !show);
  if (!show) return;
  $('#wcode').textContent = roomCode;
  $('#wwa').href = 'https://wa.me/?text=' + encodeURIComponent((lang === 'en' ? 'Join my Paw Brawl battle! Room code: ' : 'Pati Savaşı\'nda bana katıl! Oda kodu: ') + roomCode + ' ' + roomUrl);
  if (list) $('#wlist').innerHTML = roster.filter(p => !p.bot).map(p => `<li>${avatar(p.sp, p.lk)}${esc(p.id === myId ? t('you') : p.name)}${p.id === hostId ? ' ★' : ''}</li>`).join('');
  const host = hostId === myId;
  $('#wgo').classList.toggle('hidden', !host);
  $('#wnote').textContent = host ? t('wbots') : t('whost');
}
$('#wgo').onclick = () => { send({ t: 'go' }); $('#wgo').disabled = true; };
// geri: odadan çık, savaş lobisine dön
$('#wback').onclick = () => { audio(); if (ws){ ws.onclose = null; ws.close(); } location.href = location.pathname; };
$('#bagback').onclick = () => $('#bagok').click();
$('#fback').onclick = () => $('#firstc').classList.add('hidden');
$('#endmenu').onclick = () => { location.href = '/'; };
$('#connmenu').onclick = () => { location.href = '/'; };
document.querySelectorAll('.cbk .gbt').forEach(e => e.textContent = t('goBack'));
$('#wcopy').onclick = () => { if (navigator.share && touch) navigator.share({ title: document.title, url: roomUrl }).catch(() => {}); else navigator.clipboard?.writeText(roomUrl).then(() => toast(t('copied'))).catch(() => {}); };

function showEnd(res, next){
  const mineR = res.find(r => r.pid === myId), winner = res.find(r => r.win);
  $('#endh').textContent = mineR && mineR.win ? t('youWin') : winner ? t('win', { a: winner.pid === myId ? t('you') : winner.name }) : t('over');
  $('#res').innerHTML = res.map((r, i) => { const T_ = teams.find(q => q.idx === r.team) || {}; return `<li class="${r.pid === myId ? 'me' : ''}"><span class="rk">${r.win ? ic('trophy') : i + 1}</span><span class="av">${avatar(r.sp, T_.lk)}</span><span class="n">${esc(r.pid === myId ? t('you') : r.name)} <small>· ${r.kills} KO</small></span><span class="s">${r.score}</span></li>`; }).join('');
  const before = stars;
  if (mineR){ stars += mineR.stars; store.set('stars', stars); $('#earn').textContent = t('earn', { n: mineR.stars, t: stars }); } else $('#earn').textContent = '';
  const nextSp = SPECIES.find(s => s.need > stars), newly = SPECIES.find(s => s.need > before && s.need <= stars);
  if (newly) $('#unlock').textContent = t('unlocked', { a: t('sp')[newly.id] });
  else if (nextSp) $('#unlock').textContent = t('unlockNext', { a: t('sp')[nextSp.id] }) + ` (${stars}/${nextSp.need} ★)`;
  else $('#unlock').textContent = t('allUnlocked');
  const prevNeed = [...SPECIES].reverse().find(s => s.need <= stars)?.need || 0;
  $('#prog').classList.toggle('hidden', !nextSp);
  if (nextSp) $('#prog i').style.width = clamp((stars - prevNeed) / (nextSp.need - prevNeed) * 100, 0, 100) + '%';
  $('#endc').classList.remove('hidden');
  const until = performance.now() + next * 1000; clearInterval(showEnd._i);
  const upd = () => { const s = Math.max(0, Math.ceil((until - performance.now()) / 1000)); $('#next').textContent = t('nextin', { n: s }); if (!s) clearInterval(showEnd._i); };
  upd(); showEnd._i = setInterval(upd, 250);
}

/* ---------------- kontroller ---------------- */
const aim = { a: -0.7, w: 'roket', fuse: 3 };
let charge = 0, charging = false, target = null, lastAimSend = 0, gameT0 = 0;
const held = { l: 0, r: 0, u: 0 };
const BM = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false });
const targetMark = new THREE.Group();
{ const a = new THREE.Mesh(new THREE.RingGeometry(10, 12.5, 40), BM('#ff4d5e')); const b = new THREE.Mesh(new THREE.RingGeometry(3, 4.2, 24), BM('#ffffff'));
  targetMark.add(a, b); for (let i = 0; i < 4; i++){ const l = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.6), BM('#ff4d5e')); const r_ = i * Math.PI / 2; l.position.set(Math.cos(r_) * 17, Math.sin(r_) * 17, 0); l.rotation.z = r_; targetMark.add(l); } }
targetMark.renderOrder = 30; targetMark.visible = false; scene.add(targetMark);
const crossMark = new THREE.Group();
{ const c1 = new THREE.Mesh(new THREE.RingGeometry(4.5, 6.2, 28), BM('#ffffff')); const c2 = new THREE.Mesh(new THREE.CircleGeometry(1.5, 12), BM('#ff4d5e')); crossMark.add(c1, c2); }
crossMark.renderOrder = 30; crossMark.visible = false; scene.add(crossMark);
const aimDots = new THREE.InstancedMesh(new THREE.CircleGeometry(1.4, 8), BM('#ffffff'), 10); aimDots.material.opacity = .7; aimDots.frustumCulled = false; aimDots.renderOrder = 29; scene.add(aimDots);
const TRAJ_N = 26;
const trajDots = new THREE.InstancedMesh(new THREE.CircleGeometry(2, 10), BM('#ffffff'), TRAJ_N); trajDots.frustumCulled = false; trajDots.renderOrder = 29; trajDots.visible = false; scene.add(trajDots);
const SPEED = { roket: 880, bomba: 600, parcali: 600 };
const powerArc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), BM('#ffcf3f')); powerArc.renderOrder = 28; scene.add(powerArc);

const mine = () => turnTeam >= 0 && teams[turnTeam] && teams[turnTeam].pid === myId && phase === 'play';
const canFire = () => mine() && turnSub === 0;
const ammoOk = w => ammo[w] == null || ammo[w] !== 0;
const locked = w => DELAY[w] && myTurns <= DELAY[w] && !tut.on;
const WTGT = { hava: 1, isinla: 1, gudum: 1 };
const INSTANT = { sopa: 1, cift: 1, mayin: 1, kanca: 1, jet: 1 };
const myWorm = () => { const w = worms.get(turnWid); return mine() && w ? w : null; };
const jetting = () => { const w = myWorm(); return !!(w && w.jet >= 0); };
function sendAim(force){ const n = performance.now(); if (!force && n - lastAimSend < 80) return; lastAimSend = n; send({ t: 'aim', a: Math.round(aim.a * 100) / 100, w: aim.w, c: Math.round(charge * 100) / 100 }); }
function sendIn(){ send({ t: 'in', l: held.l, r: held.r, u: held.u }); }
function doFire(){
  if (!canFire()) return;
  const w = aim.w;
  if (locked(w)){ toast(t('lockMsg', { n: DELAY[w] })); charging = false; charge = 0; return; }
  if (WTGT[w] && !target){ toast(t('hintTarget')); charging = false; charge = 0; return; }
  let a = aim.a, p = Math.max(.08, charge);
  if (w === 'gudum'){ const me_ = myWorm(); const dx = me_ ? target.x - me_.x : 1; a = dx >= 0 ? -1.05 : -Math.PI + 1.05; p = 1; }
  $('#wpanel').classList.add('hidden');
  send({ t: 'fire', w, a, p, f: aim.fuse, tx: target ? target.x : 0, ty: target ? target.y : 0 });
  charge = 0; charging = false; target = null;
  if (w === 'jet'){ aim.w = 'roket'; updateWeaponUi(); toast(t('hintJet')); }
}
function pressFire(){
  if (!canFire()) return;
  if (WTGT[aim.w] || INSTANT[aim.w]){ charge = 1; doFire(); return; }
  if (locked(aim.w)){ toast(t('lockMsg', { n: DELAY[aim.w] })); return; }
  charging = true; charge = 0;
}
function holdBtn(el, on, off){
  const down = e => { e.preventDefault(); audio(); el.classList.add('down'); on(); };
  const up = () => { if (!el.classList.contains('down')) return; el.classList.remove('down'); off && off(); };
  el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
}
holdBtn($('#bl'), () => { held.l = 1; sendIn(); }, () => { held.l = 0; sendIn(); });
holdBtn($('#br'), () => { held.r = 1; sendIn(); }, () => { held.r = 0; sendIn(); });
holdBtn($('#bj'), () => { if (jetting()){ held.u = 1; sendIn(); } else send({ t: 'jump', b: 0 }); }, () => { if (held.u){ held.u = 0; sendIn(); } });
holdBtn($('#fire'), pressFire, () => { if (charging) doFire(); });
$('#wbtn').onclick = () => { audio(); buildWPanel(); $('#wpanel').classList.toggle('hidden'); };
function buildWPanel(){
  $('#wpanel').innerHTML = WEAP.filter(w => ammo[w.id] !== 0).map(w => {
    const n = ammo[w.id], lk = locked(w.id);
    return `<button class="wp ${aim.w === w.id ? 'on' : ''}" data-w="${w.id}" ${n === 0 ? 'disabled' : ''}>${lk ? `<span class="lock">${t('lockT', { n: DELAY[w.id] - myTurns + 1 })}</span>` : ''}${ic(w.id)}${t('w')[w.id]}<small>${n == null || n < 0 ? '∞' : '×' + n}</small></button>`;
  }).join('') + `<button class="wp skip" data-w="skip">${ic('skip')}${t('w').skip}</button>`;
  document.querySelectorAll('.wp').forEach(b => b.onclick = () => {
    const w = b.dataset.w; audio();
    if (w === 'skip'){ $('#wpanel').classList.add('hidden'); send({ t: 'skip' }); return; }
    if (locked(w)){ toast(t('lockMsg', { n: DELAY[w] })); sfx.bounce(); return; }
    $('#wpanel').classList.add('hidden');
    aim.w = w; target = null; sfx.pick(); sendAim(true); updateWeaponUi();
    if (WTGT[w]) toast(t('hintTarget'));
  });
}
function updateWeaponUi(){
  $('#wicon').innerHTML = ic(aim.w); $('#wname').textContent = t('w')[aim.w]; const n = ammo[aim.w]; $('#wammo').textContent = n == null || n < 0 ? '∞' : n;
  const fz = aim.w === 'bomba' || aim.w === 'parcali';
  $('#fuse').classList.toggle('hidden', !fz);
  if (fz) $('#fuse').innerHTML = [1, 2, 3, 4, 5].map(n_ => `<button class="glass ${n_ === aim.fuse ? 'on' : ''}" data-f="${n_}">${n_}s</button>`).join('');
  document.querySelectorAll('#fuse button').forEach(b => b.onclick = () => { aim.fuse = +b.dataset.f; sfx.tick(); updateWeaponUi(); });
}
updateWeaponUi();

// ekranı sürükleyerek nişan / kamerayı kaydırma / hedef seçme / iki parmakla yakınlaştırma
const ptrs = new Map(); let dragMode = null, dragStart = null, pinch0 = null;
function screenToWorld(sx, sy){ return [cam.position.x + cam.left + sx / innerWidth * (cam.right - cam.left), -(cam.position.y + cam.top - sy / innerHeight * (cam.top - cam.bottom))]; }
canvas.addEventListener('pointerdown', e => {
  if (!inGame) return; audio();
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  $('#wpanel').classList.add('hidden');
  if (ptrs.size === 2){ const [a, b] = [...ptrs.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoom }; dragMode = 'pinch'; return; }
  dragStart = { x: e.clientX, y: e.clientY, t: performance.now(), cx: camX, cy: camY };
  dragMode = mine() && turnSub === 0 && !WTGT[aim.w] && !jetting() ? 'aim' : 'pan';
  if (dragMode === 'aim') aimAt(e.clientX, e.clientY);
});
addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (dragMode === 'pinch' && ptrs.size === 2){ const [a, b] = [...ptrs.values()]; zoom = clamp(pinch0.z * pinch0.d / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), .55, 1.8); return; }
  if (dragMode === 'aim') aimAt(e.clientX, e.clientY);
  else if (dragMode === 'pan' && dragStart){ const k = (cam.right - cam.left) / innerWidth; camX = dragStart.cx - (e.clientX - dragStart.x) * k; camY = dragStart.cy - (e.clientY - dragStart.y) * k; if (Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y) > 8) freeCam = 3; }
});
const endPtr = e => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (dragMode === 'pan' && dragStart && Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y) < 10 && performance.now() - dragStart.t < 400 && mine() && turnSub === 0 && WTGT[aim.w]){
    const [x, y] = screenToWorld(e.clientX, e.clientY); target = { x, y }; sfx.tick(); freeCam = 1.2;
  }
  if (!ptrs.size){ dragMode = null; dragStart = null; }
};
addEventListener('pointerup', endPtr); addEventListener('pointercancel', endPtr);
addEventListener('wheel', e => { if (inGame) zoom = clamp(zoom * (e.deltaY > 0 ? 1.1 : .9), .55, 1.8); }, { passive: true });
function aimAt(sx, sy){
  const w = worms.get(turnWid); if (!w) return;
  const [x, y] = screenToWorld(sx, sy);
  if (Math.hypot(x - w.x, y - (w.y - 13)) < 6) return;
  aim.a = Math.atan2(y - (w.y - 13), x - w.x); sendAim();
}
// klavye
const keys = {};
addEventListener('keydown', e => {
  if (!inGame || e.repeat || e.target.tagName === 'INPUT') return;
  const k = e.key;
  if (k === 'ArrowLeft' || k === 'a'){ held.l = 1; sendIn(); }
  else if (k === 'ArrowRight' || k === 'd'){ held.r = 1; sendIn(); }
  else if (k === 'Enter'){ if (jetting()){ held.u = 1; sendIn(); } else send({ t: 'jump', b: 0 }); }
  else if (k === 'Backspace'){ send({ t: 'jump', b: 1 }); e.preventDefault(); }
  else if (k === ' '){ e.preventDefault(); pressFire(); }
  else if (k === 'ArrowUp' || k === 'w'){ if (jetting()){ held.u = 1; sendIn(); } else keys.up = 1; }
  else if (k === 'ArrowDown' || k === 's'){ keys.down = 1; }
  else if (k === 'Tab' || k === 'q'){ e.preventDefault(); buildWPanel(); $('#wpanel').classList.toggle('hidden'); }
  else if (/^[1-5]$/.test(k)){ aim.fuse = +k; updateWeaponUi(); }
});
addEventListener('keyup', e => {
  const k = e.key;
  if (k === 'ArrowLeft' || k === 'a'){ held.l = 0; sendIn(); }
  else if (k === 'ArrowRight' || k === 'd'){ held.r = 0; sendIn(); }
  else if (k === ' '){ if (charging) doFire(); }
  else if (k === 'ArrowUp' || k === 'w' || k === 'Enter'){ keys.up = 0; if (held.u){ held.u = 0; sendIn(); } }
  else if (k === 'ArrowDown' || k === 's') keys.down = 0;
});

/* ---------------- kamera ---------------- */
let camX = WW / 2, camY = 500, zoom = 1, shake = 0, camFollow = null, freeCam = 0, punch = 0;
function viewSize(){
  const asp = innerWidth / innerHeight;
  let vh = asp >= 1 ? (innerHeight < 560 ? 380 : 480) : 560 / asp;
  vh *= zoom * (1 - punch); return [vh * asp, vh];
}
function resize(){ renderer.setSize(innerWidth, innerHeight, false); }
addEventListener('resize', resize); resize();

/* ---------------- ana döngü ---------------- */
let prev = performance.now(), frameN = 0;
function placeCam(vw, vh, x, y){
  let sxx = 0, syy = 0; if (shake > 0 && !reduceMotion){ sxx = (Math.random() - .5) * shake; syy = (Math.random() - .5) * shake; } shake = Math.max(0, shake - (1 / 60) * 30);
  cam.left = -vw / 2; cam.right = vw / 2; cam.top = vh / 2; cam.bottom = -vh / 2; cam.position.set(x + sxx, -y + syy, 1000); cam.updateProjectionMatrix();
  // uzak katmanlar kamerayla daha az kayar
  for (const l of layers){ const u = l.userData; l.position.set(WW / 2 + (x - WW / 2) * u.par, -(u.base + 440 + (y - 500) * u.par), -300); }
  skyMat.uniforms.asp.value = innerWidth / innerHeight; skyMat.uniforms.off.value.set(x / 6000, y / 6000);
}
function updateMotes(dt, now, x0, x1, y0, y1){
  if (!motes.visible) return;
  const snow = E && E.name === 'snow';
  for (let i = 0; i < MOTES; i++){
    const d = MD[i];
    d.x += (Math.sin(now / 1500 + d.p) * 6 + wind * 30) * dt; d.y += (snow ? d.v * 2.2 : -d.v * .35 + Math.sin(now / 900 + d.p) * 3) * dt;
    const w = x1 - x0, h = y1 - y0;
    if (d.x < x0) d.x += w; else if (d.x > x1) d.x -= w;
    if (d.y < y0) d.y += h; else if (d.y > y1) d.y -= h;
    const s = d.s * (snow ? 1.3 : (.7 + .3 * Math.sin(now / 400 + d.p * 3)));
    _m.makeScale(s, s, 1); _m.setPosition(d.x, -d.y, 50); motes.setMatrixAt(i, _m);
  }
  motes.instanceMatrix.needsUpdate = true;
}
function frame(now){
  const dt = Math.min(.05, (now - prev) / 1000); prev = now; frameN++;
  if (!inGame){
    // lobi: harita parçasının üstünde takımın
    if (lobby){
      const portrait = innerHeight > innerWidth;
      const vh = portrait ? 300 / (innerWidth / innerHeight) * .62 : (innerHeight < 520 ? 210 : 250), vw = vh * innerWidth / innerHeight;
      const k = vh / innerHeight;
      const sx = portrait ? innerWidth / 2 : Math.max(innerWidth * .3, (innerWidth - Math.min(420, innerWidth * .42)) / 2);
      const sy = portrait ? innerHeight * .34 : innerHeight * .6;
      const cx = lobby.x + (innerWidth / 2 - sx) * k, cy = lobby.y - 18 + (innerHeight / 2 - sy) * k;
      animLobby(dt, now); placeCam(vw, vh, cx, cy); waveWater(now);
      updateMotes(dt, now, cx - vw / 2, cx + vw / 2, cy - vh / 2, cy + vh / 2);
      updateParts(dt);
    }
    renderer.render(scene, cam); requestAnimationFrame(frame); return;
  }
  // nişan (klavye) ve güç
  if (mine() && turnSub === 0){
    if (keys.up || keys.down){ const w = worms.get(turnWid); const dir = w && Math.cos(aim.a) < 0 ? -1 : 1; aim.a += (keys.up ? -1 : 1) * dir * dt * 1.6; sendAim(); }
    if (charging){ charge = Math.min(1, charge + dt / 1.3); sendAim(); if (charge >= 1) doFire(); }
  } else { charging = false; }
  punch = Math.max(0, punch - dt * .35);
  // dövüşçüler
  heldObj.visible = false; jetPack.visible = false;
  for (const w of worms.values()){
    const o = w.obj, inner = o.userData.inner;
    if (w.sx == null){ o.visible = false; w.tag.style.display = 'none'; continue; }
    if (!w.st){
      if (w.sinkT > 0){ w.sinkT -= dt; o.visible = true; w.y += dt * 30; o.position.set(w.x, -w.y, 0); inner.rotation.z += dt * 2; if (Math.random() < .3) spawn(w.x + (Math.random() - .5) * 10, w.y - 10, 0, -60, 2 + Math.random() * 2, '#dff8ff', .6, -80); }
      else o.visible = false;
      w.tag.style.display = 'none'; continue;
    }
    const k = 1 - Math.pow(.0004, dt);
    const ox = w.x; w.x = lerp(w.x, w.sx, k); w.y = lerp(w.y, w.sy, k);
    if (Math.hypot(w.sx - w.x, w.sy - w.y) > 80){ w.x = w.sx; w.y = w.sy; }
    const moving = Math.abs(w.x - ox) > .05 && w.st === 1;
    w.walkT += moving ? dt * 14 : 0;
    o.visible = true; o.position.set(w.x, -w.y, 0);
    let face = w.face;
    const isCur = w.id === turnWid && phase === 'play';
    if (isCur && !moving && w.jet < 0){ const a_ = mine() ? aim.a : (cur ? cur.a : 0); face = Math.cos(a_) >= 0 ? 1 : -1; }
    const tgtYaw = face * (isCur ? .9 : 1.05) + (!moving && !isCur ? Math.sin(now / 1700 + w.id * 2) * .35 : 0);
    w.yaw = lerp(w.yaw, tgtYaw, 1 - Math.pow(.002, dt)); o.rotation.y = w.yaw;
    const vy = (w.y - (w.py ?? w.y)) / Math.max(dt, 1e-3); w.py = w.y;
    if (w.prevSt === 2 && w.st === 1){ w.squash = .45; for (let i = 0; i < 6; i++) spawn(w.x + (Math.random() - .5) * 16, w.y - 2, (Math.random() - .5) * 60, -Math.random() * 40, 2.5, soilColor(), .4, 60); }
    w.prevSt = w.st;
    w.squash = Math.max(0, w.squash - dt * 2.2); w.hurtT = Math.max(0, w.hurtT - dt); w.throwT = Math.max(0, (w.throwT || 0) - dt); w.crouch = Math.max(0, (w.crouch || 0) - dt);
    let rotZ = 0, posY = 0, sx_ = 1, sy_ = 1;
    const sty = STYLE[o.userData.rig?.sp || 'pof'] || {};
    if (w.win){ const tt = now / 1000 + w.id; posY = Math.abs(Math.sin(tt * 5)) * 12; rotZ = Math.sin(tt * 2.5) * .35; o.rotation.y = Math.sin(tt * 2) * 1.4; sy_ = 1 + Math.sin(tt * 10) * .05; }
    else if (w.spin > 0){ w.spin = Math.max(0, w.spin - dt * 1.6); rotZ = -face * (1 - w.spin) * Math.PI * 2; }
    else if (w.jet >= 0){ rotZ = clamp((w.sx - w.x) * -.03, -.35, .35); posY = Math.sin(now / 90) * 1.2; }
    else if (w.st === 2){ rotZ = clamp((w.sx - w.x) * -.025, -.6, .6) + (w.hitSpin ? Math.sin(now / 70) * .5 : 0); const st_ = clamp(-vy / 900, -.2, .25); sy_ = 1 + st_; sx_ = 1 - st_ * .6; }
    else if (moving){ posY = Math.abs(Math.sin(w.walkT * (sty.pace || 1))) * (sty.sync ? 7 : 3); rotZ = Math.sin(w.walkT) * .05; sy_ = 1 + Math.sin(w.walkT * 2) * .04; }
    else { const br = Math.sin(now / 420 + w.id); sy_ = 1 + br * .025; sx_ = 1 - br * .012; if (isCur && turnSub === 0) posY = Math.abs(Math.sin(now / 300)) * 1.5; }
    if (w.st !== 2) w.hitSpin = 0;
    if (w.crouch > 0){ const c = w.crouch / .12; sy_ *= 1 - .25 * c; sx_ *= 1 + .15 * c; }
    if (w.squash > 0){ sy_ *= 1 - w.squash * .5; sx_ *= 1 + w.squash * .35; }
    if (w.throwT > 0){ const f = 1 - w.throwT / .4; rotZ += face * (f < .35 ? f / .35 * .15 : -(1 - (f - .35) / .65) * .2); }
    if (w.swing > 0){ w.swing -= dt; rotZ = -face * Math.sin((.35 - Math.max(0, w.swing)) / .35 * Math.PI) * .35; }
    if (w.hurtT > 0) sx_ += Math.sin(now / 25) * .07;
    animatePose(w, o, { moving, win: w.win, aiming: isCur && turnSub === 0 && !moving && w.jet < 0, aim: mine() ? aim.a : (cur ? cur.a : 0) }, dt, now);
    inner.rotation.z = rotZ; inner.position.y = posY; inner.scale.set(sx_, sy_, sx_);
    const hot = w.hurtT > 0 ? w.hurtT / .6 : 0;
    if (hot !== w.hotShown){ w.hotShown = hot; for (const m of o.userData.mats) m.emissive.setRGB(hot * .9, hot * .1, hot * .1); }
    o.userData.shadow.visible = w.st === 1;
    o.userData.ring.visible = isCur || w.team === myTeam;
    if (o.userData.ring.visible) o.userData.ring.material.opacity = isCur ? .6 + Math.sin(now / 160) * .3 : .45;
    // jet çanta
    if (w.jet >= 0){
      jetPack.visible = true; jetPack.position.set(w.x - face * 2, -(w.y - 16) + posY, -12); jetPack.scale.x = face;
      const fl = .7 + Math.random() * .5 + (held.u && mine() ? .6 : 0); jetFlame.scale.set(1, fl, 1);
      if (Math.random() < .8) spawn(w.x - face * 9 + (Math.random() - .5) * 4, w.y - 4, (Math.random() - .5) * 40, 120 + Math.random() * 80, 2 + Math.random() * 2, Math.random() < .5 ? '#ffc061' : '#ff7a3d', .35, -50);
      if (Math.random() < .25) smoke(w.x - face * 9, w.y + 2, (Math.random() - .5) * 20, 40, 6, SMOKE_COL(), .7);
    }
    // eldeki silah
    if (isCur && turnSub === 0 && !w.win && w.jet < 0){
      const wk = mine() ? aim.w : (cur ? cur.w : 'roket'), a_ = mine() ? aim.a : (cur ? cur.a : 0);
      setHeld(w.throwT > 0 ? null : wk);
      heldObj.position.set(w.x + Math.cos(a_) * 10, -(w.y - 15 + Math.sin(a_) * 10) + posY, 26);
      const left = Math.cos(a_) < 0; heldObj.rotation.set(left ? Math.PI : 0, 0, left ? Math.PI + a_ : -a_);
      const sp = heldObj.children[0]?.userData.spin; if (sp) sp.rotation.y += dt * 3;
      heldObj.visible = true;
    }
    // isim etiketi
    w.shownHp = Math.round(lerp(w.shownHp, w.hp, .2));
    const [sx, sy] = toScreen(w.x, w.y - 40);
    if (sx < -60 || sx > innerWidth + 60 || sy < -40 || sy > innerHeight + 40) w.tag.style.display = 'none';
    else {
      w.tag.style.display = ''; w.tag.style.transform = `translate(${sx | 0}px,${sy | 0}px) translate(-50%,-100%)`;
      const b = w.tag.querySelector('b'); if (b.textContent != w.shownHp) b.textContent = w.shownHp;
      const em = w.tag.querySelector('em'); const pc = clamp(w.shownHp, 0, 100) + '%'; if (em.style.width !== pc) em.style.width = pc;
      w.tag.classList.toggle('cur', isCur);
    }
  }
  // mermiler
  for (const o of projs.values()){
    const u = o.userData; const px = o.position.x, py = -o.position.y;
    const nx = lerp(px, u.tx, 1 - Math.pow(.0005, dt)), ny = lerp(py, u.ty, 1 - Math.pow(.0005, dt));
    o.position.set(nx, -ny, 10);
    const vx = nx - px, vy = ny - py;
    if (Math.hypot(vx, vy) > .3) o.rotation.z = Math.atan2(-vy, vx);
    if (u.spark) u.spark.material.color.setHSL(.12, 1, .5 + Math.sin(now / 40) * .2);
    if (u.flame){ u.flame.scale.set(1, .8 + Math.random() * .6, 1); }
    if (u.blink) u.blink.visible = Math.sin(now / 70) > 0;
    const back = u.flame ? 14 : 6;
    if (Math.random() < .8) smoke(nx - Math.cos(o.rotation.z) * back, ny + Math.sin(o.rotation.z) * back, (Math.random() - .5) * 12, (Math.random() - .5) * 12, u.flame ? 4 + Math.random() * 3 : 2.5, u.flame ? SMOKE_COL() : '#ffffff', u.flame ? .9 : .4);
    if (u.flame && Math.random() < .6) spawn(nx - Math.cos(o.rotation.z) * 12, ny + Math.sin(o.rotation.z) * 12, (Math.random() - .5) * 30, (Math.random() - .5) * 30, 1.6, '#ffc061', .25, 0);
  }
  for (const o of crates.values()){ const u = o.userData; o.position.x = lerp(o.position.x, u.tx, .3); o.position.y = lerp(o.position.y, -u.ty, .3); u.chute.visible = !u.land; o.rotation.z = u.land ? 0 : Math.sin(now / 400) * .12; }
  for (const o of mines.values()){ const st = o.userData.st; o.userData.eye.material.color.set(st === 2 ? (Math.sin(now / 60) > 0 ? '#ff2020' : '#ffd0d0') : st === 1 ? (Math.sin(now / 500) > 0 ? '#ff3b3b' : '#5a1010') : '#666'); }
  for (const g of graves){ const u = g.userData; if (!solidAt(u.x, u.y + 1) && u.y < waterLevel + 40){ u.vy += 600 * dt; u.y += u.vy * dt; if (solidAt(u.x, u.y)){ while (solidAt(u.x, u.y)) u.y--; u.vy = 0; } g.position.y = -u.y; } }
  if (hookLine.visible){ const u = hookLine.userData, w = worms.get(u.wid); if (w){ const p = hookLine.geometry.attributes.position; p.setXYZ(0, w.x, -(w.y - 14), 15); p.setXYZ(1, u.x, -u.y, 15); p.needsUpdate = true; } }
  for (let i = shotLines.length - 1; i >= 0; i--){ const l = shotLines[i]; l.userData.t -= dt; l.material.opacity = Math.max(0, l.userData.t / .35); if (l.userData.t <= 0){ scene.remove(l); shotLines.splice(i, 1); } }
  for (let i = rings.length - 1; i >= 0; i--){ const r = rings[i], u = r.userData; u.t += dt; const s = u.r * (.4 + u.t * 4); r.scale.set(s, s, 1); r.material.opacity = Math.max(0, .9 - u.t * 3); if (u.t > .3){ scene.remove(r); rings.splice(i, 1); } }
  boomLight.intensity *= Math.pow(.004, dt);
  updateParts(dt);
  // nişan göstergesi
  const cw = worms.get(turnWid);
  const showAim = cw && cw.st && phase === 'play' && turnSub === 0 && cw.jet < 0 && !WTGT[mine() ? aim.w : (cur ? cur.w : '')] && !INSTANT[mine() ? aim.w : ''];
  const showLine = cw && cw.st && phase === 'play' && turnSub === 0 && cw.jet < 0 && mine() && ['sopa', 'cift', 'kanca'].includes(aim.w);
  if (showAim || showLine){
    const a_ = mine() ? aim.a : cur.a, c_ = mine() ? charge : (cur.c || 0);
    const cx = cw.x, cy = cw.y - 13;
    crossMark.visible = true; crossMark.position.set(cx + Math.cos(a_) * 62, -(cy + Math.sin(a_) * 62), 30);
    for (let i = 0; i < 10; i++){ const d = 20 + i * 4.2; _m.makeTranslation(cx + Math.cos(a_) * d, -(cy + Math.sin(a_) * d), 29); aimDots.setMatrixAt(i, _m); }
    aimDots.count = 10; aimDots.instanceMatrix.needsUpdate = true; aimDots.visible = true;
    powerArc.visible = c_ > .01; if (c_ > .01){ const L = 18 + c_ * 58; powerArc.scale.set(L, 3 + c_ * 5, 1); powerArc.position.set(cx + Math.cos(a_) * (14 + L / 2), -(cy + Math.sin(a_) * (14 + L / 2)), 28); powerArc.rotation.z = -a_; powerArc.material.color.setHSL(.15 - c_ * .15, 1, .55); }
  } else { crossMark.visible = false; aimDots.visible = false; powerArc.visible = false; }
  trajDots.visible = false;
  if (showAim && mine() && SPEED[aim.w]){
    const p_ = charge > .01 ? charge : .6, sp = SPEED[aim.w] * p_;
    let x = cw.x + Math.cos(aim.a) * 16, y = cw.y - 13 + Math.sin(aim.a) * 16, vx = Math.cos(aim.a) * sp, vy = Math.sin(aim.a) * sp, n = 0;
    const T_MAX = tut.on ? 4 : .55, step = 1 / 60;
    for (let tt = 0, k = 0; tt < T_MAX && n < TRAJ_N; tt += step, k++){
      vy += 500 * step; x += vx * step; y += vy * step;
      if (x < 0 || x >= WW || y >= waterShown || (y > 0 && mask[(y | 0) * WW + (x | 0)])) break;
      if (k % (tut.on ? 7 : 2) === 1){ const s = 1 - n / TRAJ_N * .5; _m.makeScale(s, s, 1); _m.setPosition(x, -y, 29); trajDots.setMatrixAt(n++, _m); }
    }
    trajDots.count = n; trajDots.instanceMatrix.needsUpdate = true; trajDots.visible = n > 0; trajDots.material.opacity = charge > .01 ? .85 : .45;
  }
  targetMark.visible = !!(target && mine()); if (target){ targetMark.position.set(target.x, -target.y, 35); targetMark.rotation.z = now / 500; const s = 1 + Math.sin(now / 150) * .08; targetMark.scale.set(s, s, 1); }
  waveWater(now);
  // kamera hedefi
  const [vw, vh] = viewSize();
  freeCam = Math.max(0, freeCam - dt);
  let fx = null, fy = null;
  const pr = [...projs.values()].pop();
  if (pr){ fx = pr.position.x; fy = -pr.position.y; }
  else if (camFollow && camFollow.t > 0){ camFollow.t -= dt; fx = camFollow.x; fy = camFollow.y; }
  else if (hookLine.visible && cw){ fx = cw.x; fy = cw.y; }
  else if (cw && cw.st){ fx = cw.x; fy = cw.y - 40; if (mine() && turnSub === 0 && !WTGT[aim.w] && cw.jet < 0){ fx += Math.cos(aim.a) * vw * .12; fy += Math.sin(aim.a) * vh * .08; } }
  if (fx != null && (!freeCam || pr)){ const k = 1 - Math.pow(pr ? .05 : .08, dt); camX = lerp(camX, fx, k); camY = lerp(camY, fy, k); }
  camX = clamp(camX, vw / 2 - 200, WW - vw / 2 + 200); if (vw > WW + 400) camX = WW / 2;
  camY = clamp(camY, -200 + vh / 2, Math.max(-200 + vh / 2, waterShown + 60 - vh / 2));
  placeCam(vw, vh, camX, camY);
  updateMotes(dt, now, camX - vw / 2, camX + vw / 2, camY - vh / 2, camY + vh / 2);
  // müzik gerilimi
  const tgtTen = music.sd ? 1 : phase === 'play' && turnSub === 0 && turnLeft <= 10 ? .7 : phase === 'play' ? .3 : 0;
  music.tension = lerp(music.tension, tgtTen, 1 - Math.pow(.3, dt));
  musicTick();
  updateHud(now);
  renderer.render(scene, cam);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// müzik sekme arka plandayken de akmaya devam etsin
setInterval(() => { if (document.hidden) musicTick(); }, 200);

let lastAnnSec = -1, selKey = '';
function updateHud(now){
  const myT = mine(), jet = jetting();
  $('#ctl').classList.toggle('off', !(myT && turnSub < 2));
  $('#bj').style.visibility = turnSub < 2 ? '' : 'hidden';
  $('#fire').style.opacity = turnSub === 0 ? 1 : .35;
  $('#fire').classList.toggle('lockd', myT && locked(aim.w));
  const T_ = teams[turnTeam];
  const who = $('#who');
  if (phase === 'play' && T_){ const s = myT ? t('yourturn') : teamName(T_) + ' · ' + wname(turnWid); if (who.textContent !== s) who.textContent = s; who.classList.toggle('mine', myT); who.style.color = myT ? '' : T_.color; }
  else { who.textContent = phase === 'intro' ? t('intro') : phase === 'wait' ? t('wait') : ''; who.style.color = ''; }
  const tm = $('#timer');
  if (phase === 'play' && T_ && turnSub < 2 && !tut.on){
    tm.classList.remove('hidden'); $('#tnum').textContent = turnLeft; tm.classList.toggle('low', turnLeft <= 5);
    const full = turnSub === 1 ? 3 : 30; $('#tring').setAttribute('stroke-dashoffset', String(97.4 * (1 - clamp(turnLeft / full, 0, 1))));
    if (myT && turnLeft <= 5 && turnLeft !== lastSec && turnLeft > 0) sfx.tick();
    if (myT && turnSub === 0 && turnLeft === 10 && lastAnnSec !== 10) announce(t('a_last'), '', { pri: 2, ms: 1000, sound: false });
    lastAnnSec = turnLeft; lastSec = turnLeft;
  } else tm.classList.add('hidden');
  const wf = $('#wfill'), wv = clamp(wind, -1, 1);
  wf.style.left = (wv < 0 ? 50 + wv * 50 : 50) + '%'; wf.style.width = Math.abs(wv) * 50 + '%';
  const wt = Math.abs(wind) < .05 ? t('calm') : (wind < 0 ? '◀ ' : '') + t('wind') + (wind > 0 ? ' ▶' : ''); if ($('#windt').textContent !== wt) $('#windt').textContent = wt;
  $('#pring').setAttribute('stroke-dashoffset', String(289 * (1 - charge)));
  $('#x2b').classList.toggle('hidden', !(x2 && myT));
  // jet yakıtı
  const mw = myWorm();
  $('#fuel').classList.toggle('hidden', !jet); if (jet) $('#fuelb').style.width = clamp(mw.jet, 0, 100) + '%';
  // ipucu
  let h = '';
  if (myT && !tut.on){
    if (!ammoOk(aim.w)){ aim.w = 'roket'; updateWeaponUi(); }
    $('#wammo').textContent = ammo[aim.w] == null || ammo[aim.w] < 0 ? '∞' : ammo[aim.w];
    h = turnSub === 1 ? t('retreat', { n: turnLeft }) : jet ? t('hintJet') : WTGT[aim.w] ? t('hintTarget') : (touch ? t('hint2') : t('hintAimPc'));
  }
  const he = $('#hint'); if (he.textContent !== h) he.textContent = h; he.classList.toggle('hidden', !h);
  // takım içinden oynayacağını seç (sıranın başında, yürümeden önce)
  const canSel = myT && turnSub === 0 && !moved && !jet && !tut.on;
  const mineAlive = canSel ? [...worms.values()].filter(w => w.team === myTeam && w.st) : [];
  const key = canSel && mineAlive.length > 1 ? mineAlive.map(w => w.id).join(',') + ':' + turnWid : '';
  if (key !== selKey){
    selKey = key; const ss = $('#selstrip');
    ss.classList.toggle('hidden', !key);
    if (key){
      const T_m = teams[myTeam] || {};
      ss.innerHTML = `<span class="sl">${t('swap')}</span>` + mineAlive.map(w => `<button class="glass ${w.id === turnWid ? 'on' : ''}" data-id="${w.id}">${avatar(T_m.sp, T_m.lk)}${esc(w.name)}</button>`).join('');
      ss.querySelectorAll('button').forEach(b => b.onclick = () => { audio(); if (+b.dataset.id !== turnWid) send({ t: 'sel', id: +b.dataset.id }); });
    }
  }
  $('#rot').style.display = touch && innerHeight > innerWidth && !tut.on && now - gameT0 < 7000 ? '' : 'none';
  tutTick();
  if (frameN % 10 === 0) updateTeams();
}

/* ---------------- eğitim (Oyunu Öğren) ---------------- */
const tut = { on: false, i: 0, entered: -1, x0: null, a0: null, acc: 0, jumped: false, fired: null, ok: false };
function startTut(){ Object.assign(tut, { on: true, i: 0, entered: -1 }); start({ tut: true }); }
function tutGlow(ids){
  document.querySelectorAll('.glow').forEach(e => { const id = e.dataset.w === 'bomba' ? '.wp-bomba' : '#' + e.id; if (!ids.includes(id)) e.classList.remove('glow'); });
  ids.forEach(q => { const e = q === '.wp-bomba' ? document.querySelector('.wp[data-w="bomba"]') : $(q); if (e) e.classList.add('glow'); });
}
$('#cnext').onclick = () => { tut.ok = true; };
function tutTick(){
  const c = $('#coach');
  if (!tut.on || !inGame || phase !== 'play'){ c.classList.add('hidden'); if (tut.on) tutGlow([]); return; }
  const steps = t('tut'), [txt, ty] = steps[tut.i];
  if (tut.entered !== tut.i){ tut.entered = tut.i; tut.x0 = tut.a0 = null; tut.jumped = false; tut.fired = null; tut.ok = false; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
  const my = mine() && turnSub === 0, me_ = worms.get(turnWid);
  let done = false, btn = false, glow = [];
  if (ty === 'next'){ btn = true; done = tut.ok; }
  else if (ty === 'walk'){ glow = ['#bl', '#br']; if (my && me_){ if (tut.x0 == null) tut.x0 = me_.x; done = Math.abs(me_.x - tut.x0) > 30; } }
  else if (ty === 'jump'){ glow = ['#bj']; done = tut.jumped; }
  else if (ty === 'aim'){ if (my){ if (tut.a0 == null){ tut.a0 = aim.a; tut.acc = 0; } tut.acc += Math.abs(aim.a - tut.a0); tut.a0 = aim.a; done = tut.acc > .45; } }
  else if (ty === 'fire'){ glow = ['#fire']; if (aim.w !== 'roket' && my){ aim.w = 'roket'; updateWeaponUi(); } done = tut.fired === 'roket'; }
  else if (ty === 'back'){ btn = my; done = my && tut.ok; }
  else if (ty === 'bomb'){ glow = $('#wpanel').classList.contains('hidden') ? ['#wbtn'] : ['.wp-bomba']; done = aim.w === 'bomba'; }
  else if (ty === 'firebomb'){ glow = ['#fire']; done = tut.fired === 'bomba'; }
  if (!my && ty !== 'next' && ty !== 'back' && ty !== 'end') glow = [];
  c.classList.remove('hidden'); c.classList.toggle('left', innerWidth > innerHeight && !$('#wpanel').classList.contains('hidden'));
  const st = t('step', { a: tut.i + 1, b: steps.length }); if ($('#cst').textContent !== st) $('#cst').textContent = st;
  if ($('#ctx').textContent !== txt) $('#ctx').textContent = txt;
  $('#cnext').classList.toggle('hidden', !btn);
  tutGlow(glow);
  if (done && tut.i < steps.length - 1){ tut.i++; sfx.pick(); }
}
function tutDone(){
  tut.on = false; tutGlow([]); $('#coach').classList.add('hidden');
  store.set('tutDone', true);
  if (!store.get('tutGift', false)){ stars += 2; store.set('stars', stars); store.set('tutGift', true); }
  $('#tutc').classList.remove('hidden');
}

window.__worms = () => [...worms.values()].map(w => ({ id: w.id, x: w.x, y: w.y, team: w.team, st: w.st, jet: w.jet }));
window.__tut = () => ({ ...tut });
window.__setAim = a => { aim.a = a; sendAim(true); };
window.__war = () => ({ phase, turnTeam, myTeam, mine: mine(), sub: turnSub, worms: worms.size, aim: aim.a, w: aim.w, alive: [...worms.values()].filter(w => w.st).length, turns: myTurns, x2, env: E ? E.name : 'pastel' });
window.__fire = (a, p, w, tx, ty) => { aim.a = a; aim.w = w || 'roket'; charge = p; if (tx != null) target = { x: tx, y: ty }; doFire(); };
window.__key = (k, on) => { if (k === 'u'){ held.u = on ? 1 : 0; sendIn(); } else if (k === 'l' || k === 'r'){ held[k] = on ? 1 : 0; sendIn(); } };
