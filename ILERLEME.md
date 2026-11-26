# İlerleme notu (yarım kalırsa buradan devam)

## Ada Savaşı (dal: ada-savasi) — onaylı plan
- Ayrı oyun: /savas.html (istemci), war.js (sunucu modülü), server.js join'de `game:'war'` ise war.js'e devreder.
- Her oyuncunun kendi adası (altıgen taşlar, halka yarıçapı 0..4 = 61 hücre, başta halka<=2).
- Sıra tabanlı, sıra başına 20 sn: yürü + ya ATIŞ (sürükle-nişan-bırak) ya İNŞA.
- Baloncuk = para: sıra başında +2, havadaki baloncuğu atışla vurunca +1.
- İnşa: Taş (3) adayı 1 halka büyütür/delikleri onarır, Kulübe (4) içinde saklanırsın 2 dayanık, Jöle Duvar (2) atışı durdurur.
- Atış: Su Balonu (0), Karpuz Bombası (3) büyük delik, Arı Kovanı (4) etrafa küçük patlamalar, Işınlanma Topu (3) seni düştüğü yere taşır.
- Rüzgar her sıra değişir. Adasından düşen elenir; son kalan kazanır; 6 dk dolarsa en büyük ada.
- Sonra: 2) ortamlar + saklanma yerleri, 3) mini oyunlara eşyalar + kalkan.

## Durum
- [x] pofmodel.js (Pof 3D modeli ayrı modül)
- [x] war.js sunucu (botlar dahil; can sistemi HP 100, düşme -30, 0'da elenir; bot nişanı fizik çözücü + gürültü)
- [x] savas.html istemci (dokunmatik: sol %38 joystick, kalan alan sapan-nişan)
- [x] ana menüye tuş (index.html, mor 'Ada Savaşı YENİ')
- [x] telefonda kamera kadrajı (odak adaların dışına kaçmaz, sıra başında nişan sıfırlanır)
- [x] arkadaş odası: bekleme kartı, kurucu 'Savaşı başlat' der, bot sonra eklenir; aynı renk çakışması giderildi
- [x] testler: masaüstü, iPhone, 2 kişilik özel oda, sunucu simülasyonu (hata yok)
- [x] main'e birleştirildi (canlı)
