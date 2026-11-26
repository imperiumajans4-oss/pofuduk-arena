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
- [x] war.js sunucu (botlar dahil, 3 can, test simülasyonunda tur ~4-5 dk)
- [ ] savas.html istemci
- [ ] ana menüye tuş
- [ ] test + main'e birleştir
