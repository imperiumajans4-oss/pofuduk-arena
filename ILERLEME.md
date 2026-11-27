# İlerleme notu (yarım kalırsa buradan devam)

## Pati Savaşı (dal: pati-savasi) — onaylı plan (2026-11-27)
Ada Savaşı'nın yerine geçti. Klasik sıra tabanlı 2D topçu oyunu mantığı, isim/çizim/harita bize ait.
- Dosyalar: public/savas.html (istemci), war.js (sunucu), public/terrain.js (sunucu+istemci ortak arazi üretimi), public/models/*.glb (ibrahim'in 6 hayvanı, meshopt ile sıkıştırılmış).
- Yandan görünüm, kırılabilir arazi (tohumdan üretilir, kraterler olay olarak gönderilir), 4 tema: çayır/şeker/kar/sonbahar.
- Takım = 3 hayvan, en az 3 takım (eksikler 🤖 bot, açıkça etiketli), en çok 4. Sıra 25 sn + 3 sn kaçış.
- Silahlar: Havuç Roketi (rüzgar), Bomba (süreli, seker), Üzüm Bombası (dağılır), Mantar Tüfeği (2 atış), Sopa, Kirpi Mayını, Hava Saldırısı, Işınlan, Kanca İpi. Variller, mayınlar, paraşütlü kutular (can/silah).
- Düşme hasarı, suya düşen batar, 5 dk sonra su yükselir. Son takım kazanır.
- Ödül: her maçta yıldız (5/3/2); Fil 6⭐, Boğa 15⭐, İnek 30⭐ ile açılır.
- Hızlı Oyna hemen botlarla başlar; sonradan gelen insan bot takımı devralır. Bağlantı kopunca "Tekrar bağlan" ile aynı takıma dönülür.
- Test ortamı: TURN_TIME, SD_TIME ortam değişkenleri.

## Durum
- [x] sunucu + botlar (fizikle atışı önceden hesaplar, biraz hata payı)
- [x] istemci, dokunmatik kontroller, lobi + hayvan seçimi, sonuç ekranı
- [x] testler: masaüstü, iPhone yatay/dikey, Pixel, 2 kişilik özel oda tam maç (hata yok)
- [x] canlıya alındı (main)
- [ ] Sonra: 10 kişilik parkur yarışı (onaylı plan)
