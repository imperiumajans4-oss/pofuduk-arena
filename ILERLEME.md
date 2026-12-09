# İlerleme notu (yarım kalırsa buradan devam)

## 2026-12-09 CrazyGames kalite turu (red: "genel kalite beklentileri karşılamıyor")
- 5 adanın olgun temalı zemini koyulaştırıldı, kontrast arttı (WM paleti); yemler 8 renkte, içten parlayan boncuk + yerde ışık halkası.
- Kamera ~%10 yakın; ada üstündeki düğmeler (emoji, taç oku, öğretici kutusu) birbirine binmiyor; herkese açık odada oda kodu gizli.
- Art arda yemede yükselen ses, renkli yeme efekti; ilk 2 maçını oynayan oyuncu (rk) kayaya çarpınca patlamaz, seker (server.js).
- Ana menü: yeni logo (altın geçişli yazı), güneş parlaması azaltıldı, ilk açılışta isim etiketi gizli. Tüy dipleri daha aydınlık.
- Yerel deneme: WD_TEST=0..4 ile adanın görünümü sabitlenir.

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

## Pati v2 — anlaşılırlık (dal: pati-v2, 2026-11-27)
ibrahim: "oyun çok karışık, oyunu öğren kısmı olsun, aracağımız nesneleri seçelim, animasyonlar olsun"
- [x] Oyunu Öğren: 9 adımlı etkileşimli eğitim (ilk oyunda sorar, menüden tekrar açılır), kuklaya karşı düz harita (tohum 56), bitince +2 yıldız
- [x] Savaş çantası: Roket+Bomba hep var, 4 özel eşya seçilir (pati-lo); silah paneli sadece eldekileri gösterir
- [x] Animasyonlar: yürüme, nefes/etrafa bakma, zıplama (çömel/uzan/iniş), vurulma, fırlatma, sopa, zafer dansı, suya batma; elde silah
- [x] Atış yolu önizlemesi (kendi sıranda kısa noktalı iz; eğitimde tam yol)
- [x] Hata: oyuncunun zıplama/atış olayları sunucuda gönderilmeden siliniyordu (ses/animasyon kayboluyordu) — düzeltildi
- [x] Telefonda silah paneli taşıyordu — düzeltildi
- [ ] Sonra: ödüllü reklam (2x yıldız), kozmetik mağaza, reklam kaldırma (AdMob/IAP kancaları)
- [ ] Sonra: 10 kişilik parkur yarışı (onaylı plan)

## Pofuduk v3 — büyük yenileme (dal: pofuduk-v3, 2026-11-27 akşam)
ibrahim: pofuduk/renkli tasarımcı işi tema, tüylü karakterler, amaç, değişen ortamlar, rahatlatıcı meyve kesme, kaliteli grafik.
- [x] Tüy: Pof gövdesine kabuk (shell) tekniğiyle tüy (index.html addFur; telefonda 12, bilgisayarda 16 kat)
- [x] Yeni lobi: pastel gökyüzü, ortada büyük Pof, Oyna + kutucuklar (Pati Savaşı, Meyve Bahçesi, Arkadaşlar), alt sekmeler (Adalar, Görevler, Dolap, Mağaza)
- [x] İlerleme: XP/seviye (pof-xp), 5 ada (cotton/candy/snow/autumn/night; pof-world) ortamı + uçuşan süsleri değiştirir; günlük 3 görev (pof-daily)
- [x] Meyve Bahçesi (public/meyve.html): kaybetmesiz meyve kesme, çan sesleri, 25 meyvede 1 yıldız, görev
- [x] Mağaza + reklam: Ads.rewarded / IAP.buy kancaları (window.PofNative ile mağaza sürümünde AdMob/IAP bağlanacak), şimdilik deneme reklamı
- [ ] Sonra: Pati Savaşı sonuç ekranına 2x reklam, kozmetikleri mağazada göster, 10 kişilik parkur

## Çıkış tuşu (2026-11-27)
- Her modda ✕ / ← tuşu artık "Oyundan çıkılsın mı?" onay penceresi açıyor (Çık / Devam et). Ortak dosya: public/quit.js.
- Arena + mini oyunlar: sol üstteki oda etiketinde ✕. Pati Savaşı ve öğretici: sağ üst ✕. Meyve Bahçesi: sol üst ←. Bilgisayarda Esc tuşu da açar.

## Ada Kapışması: yutma + turbo (2026-11-27)
- Pof'lar büyür (adada en fazla kütle 9). Senden en az %30 küçük olanı üstüne gelerek yutarsın (+100, taçlıysa +300). Yutulan 3 sn sonra geri gelir.
- ⚡ Turbo: Z / Shift ya da ekrandaki mavi tuş. Basılı tutunca hızlanırsın (2,4 sn enerji, 5 sn'de dolar). Kaçarken kütlen azalır ve arkanda kendi renginde yem bırakırsın; kovalayan bunu yiyebilir.
- Botlar büyükten turboyla kaçar, küçüğü kovalar. Adada yeni doğan 2 sn korunur.

## Ada Kapışması artık yılan (slither) tarzı (2026-11-27)
- Pof hep ileri gider; parmak (sol tarafta sürükle), WASD ya da fare ile yön verilir. Ada küçülmez, 58 yem + patlayan trenlerin yemleri.
- Yedikçe arkaya tüy yavru treni dizilir (en fazla 70). Başkasının trenine kafayla çarpan patlar, treni yeme dönüşür (+100 çarptırana, taçlıysa +300).
- Kafa kafaya: en az %30 daha uzun olan yutar. Turbo (büyük mavi tuş / ekranın sağ yarısı / Boşluk / Z / farenin sol tuşu) hızlandırır, treni kısaltır, arkada yem bırakır.
- Ölünce 2 sn sonra yeniden doğar (2 sn hayalet korunma). Botlar trenlerden kaçar, önünü keser, kısa olanı avlar.
- Kod: server.js slMove/slSegs/slCollide/burst/crash/gulp + slBot; index.html updateTails (InstancedMesh yavrular, sheen tüy dokusu), updatePellets.

## Performans (2026-11-27)
- Baloncuklar InstancedMesh (2 çizim), tren yavruları gölge çizmez, otomatik kalite (Q: 2 yüksek / 1 orta / 0 düşük; 50 fps altına düşerse kademeli iner: piksel oranı, gölge, tüy katmanı, yavru malzemesi).
- Ağ: baloncuklar delta (ba/br), tam liste 2 sn'de bir → 68 → 11 KB/sn. Durum mesajında sunucu adımı (tk); istemci zamanlamayı sunucu saatine göre yapar, gecikme tamponu dalgalanmaya göre (net.jit) ayarlanır.

## Pati Savaşı: kol/bacak animasyonu (2026-11-27)
- public/rig.js: modeller tek uzaya toplanır (flatten), her köşe bir kemiğe bağlanır (sol/sağ bacak, sol/sağ kol, kafa, kuyruk). Ayrı parçalar (kafa, kuyruk, fırça/palet/şemsiye) bütünüyle, gövdeyle tek parça kollar/bacaklar kapsül ağırlığıyla. Ölçüler RIGCFG'de (model boyuna göre 0-1).
- savas.html animatePose: bekleme (nefes, kuyruk), yürüme (her hayvanın STYLE'ı: tavşan iki ayak hoplar, fil ağır, boğa kafa önde, tilki hızlı kuyruk), nişan (kameraya bakan kol hedefi gösterir), fırlatma (geri kurulup savurma), sopa, havada kol çırpma, vurulma, zafer dansı.

## 2026-11-27 · Dev ada, Süreli/Süresiz mod, adil çarpışma, oyun seçme menüsü
- **Oyna** artık "Ne oynayalım?" ekranını açıyor:
  - Ada Kapışması → **Süreli** (10 dk; ilk 5 dk ada sabit, sonra 10. dakikaya kadar yavaşça küçülür) ya da **Süresiz** (süre yok, ada küçülmez; her 3 dk oynayışa +1 ⭐).
  - Mini oyunlar (Boya, Yumurta, Jöle, Balon) ayrı: tek tek oynanır ya da ✓ ile seçilenler **Karışık**'ta sırayla döner (seçim telefonda hatırlanır).
  - Ada Kapışması artık mini oyun dönüşünün içinde değil. Özel odada oda sahibi aynı seçenekleri seçebilir.
- Dev ada: yarıçap 15 → 34, odada 20 Pof (boş yerleri botlar doldurur), sol üstte mini harita.
- Hız: normal 4.5, turbo 7.6, dönüş 3.6 (~%28 yavaş).
- Adil çarpışma: sadece kafasıyla başkasının trenine giren patlar. Daha küçük çarpışma alanı, gecikme payı (trenin en önündeki ~0.14 sn'lik kısım sayılmaz), kafa kafaya sekmeden sonra 0.45 sn koruma. Yutma: en az %50 ve 8 birim daha uzun olan, kafası rakibe dönükse yutar. Kırmızı isim = seni yutabilir, yeşil isim = sen yutabilirsin. Doğunca 3 sn koruma.
- Ağ: dev adada her oyuncuya sadece ekranına yakın yemler gider, uzaktaki Pof'lar 3 adımda bir (~29 KB/sn). Ekran dışındaki Pof ve yavrular çizilmez.

## 2026-11-28 · İlk 10 sıralama, çevrimiçi sayısı, Online mod, kasma düzeltmesi
- Oyun içi sıralamada ilk 10 Pof görünür (sen 10'da değilsen son satırda kendi sıran). Botların yanında 🤖 var.
- Çevrimiçi sayısı: ana ekranda "Şu an N kişi çevrimiçi", oyun seçme ekranında her modun yanında kaç kişi oynadığı, oyunda üst köşede 👥 N. Sunucu: GET /stats.
- Online mod (Ada Kapışması → 🌐 Online): Süresiz dev ada, gerçek oyuncular aynı odada toplanır (en kalabalık oda seçilir). Dev adalar 22 kişilik, botlar en fazla 20'ye kadar doldurur, son 2 yer hep yeni gerçek oyunculara açık.
- KASMA: Asıl sebep ağ dalgalanmasıydı. Diğer Pof'lar ~100 ms geriden gösteriliyordu; bir mesaj bundan geç gelince Pof'lar bir an durup zıplıyordu, ayrıca saat farkı tahmini değişince ara değer aralıkları bozuluyordu. Artık: son 4 sn'deki gecikmelerin %95'ine göre otomatik tampon, sunucu saatine göre ara değer, geç kalan mesajda kısa tahmin. Test (150 ms dalgalanmalı ağ taklidi): 14 bin karede 21 duraklama (%0.15). PROF=1 ile sunucu adım süresi ölçülebilir (~0.7 ms).

## 2026-11-28 · Son kalan kazanır, güçlendirmeler, sınırsız büyüme
- Süreli mod: 3. dakikadan sonra yeniden doğma kapalı ("Artık geri dönüş yok!"). Ölen izleyici olur (kamera hayattaki Pof'u izler), sona kalan +300 puanla kazanır. Bitiş sıralaması önce hayatta kalma süresine, sonra puana göre. Tüm gerçek oyuncular elenince tur biter. Sunucu: ISL_NORESPAWN (sn), ISL_TIME (sn).
- Doğma: dev ada yarıçapı 34 → 40. Yeni Pof'lar 48 aday noktadan diğer kafa ve trenlere en uzak olanda (tercihen 24+ birim, ekran dışı) doğar.
- Güçlendirmeler (adada rastgele çıkar, sağ üstte süre çubuklu çip): 🥤 Enerji içeceği (8 sn, %35 hızlı), 🛡️ Kalkan (15 sn, tek seferlik: çarpma/yutulma/düşmede seni kurtarır, ters yöne döndürür), ✖2 İki kat yemek (15 sn, 2× boy ve puan), 🧲 Mıknatıs (12 sn, yemler sana uçar). Botlar da yakındakileri alır. Mini haritada görünür.
- Hız: normal 3.8, turbo 6.4, dönüş 3.3.
- Sınırsız büyüme: boy sınırı yok. 150 boya kadar tren doğrusal uzar, sonrasında kök ile yavaşlayarak uzamaya ve kalınlaşmaya devam eder (kafa da büyür, dönüş biraz ağırlaşır, kamera uzaklaşır). Test (TEST_LEN=1500 ile 20 dev tren): sunucu adımı ~1.8 ms, ağ ~29 KB/sn. TEST_LEN sadece test içindir.

## 2026-11-28 · Yeni kostümler (Dolap)
- Yüz: Öfkeli (kalın kaş, dişlerini sıkan ağız), Havalı (güneş gözlüğü + yan gülüş), Yıldız gözlü, Afacan (göz kırpar, dil çıkarır).
- Şapka: İbik (mohikan), Kulaklık, Yarış kaskı, Silindir şapka.
- Kaplama (yeni bölüm): Tüy (varsayılan), Jöle (parlak, yarı saydam, içinde kabarcıklar), Taş (yontulmuş, yosunlu), Altın (metal parlaklık, parıltılar; Ada'da treni de altın).
- Araç (yeni bölüm): Kaykay, Araba (tekerlekler döner, farlar yanar), UFO (ışıklar döner).
- Hepsi yıldızla açılır (4-40 ⭐), sadece görünüş. Botların bir kısmı da kaplama/araç kullanır. Sunucu: SKINS, RIDES listeleri, oyuncuda skin/ride.

## 2026-11-28 · Benzer oyunlardan ilham: emoji, şeker yağmuru, seri yutma, can kartı
- Emoji tepkileri: oyunda 😊 tuşu (bilgisayarda 1-6). 👋 😂 😡 😎 😱 ❤️ isminin üstünde 2 sn görünür, herkes görür (1.2 sn'de bir). Botlar da bazen yuttuktan sonra emoji atar.
- Şeker yağmuru (dev adalar): 80-120 sn'de bir adanın bir yerine haber verilir (ekranda yazı, mini haritada ⭐, yerde altın ışık sütunu), 5 sn sonra oraya 46 altın yem yağar. Botlar da koşar. Sunucu: ISL_FEAST=ilk olayın saniyesi (test için).
- Seri yutma: aynı canda 2/3/5/8 rakip yutunca "Çifte yutma!", "Üçleme!", "Durdurulamaz!", "Efsane!". Başkası 5 ve 8'e ulaşınca akışta duyurulur.
- Can kartı: ölünce o canın boyu, yutma sayısı, süresi ve rekorun gösterilir. Rekor (en uzun boy) cihazda saklanır, kırılınca "🏆 Yeni rekor!".

## 2026-11-28 · Eksik gördüklerim
- Ada başlangıç kartında güçlendirme rehberi (4 güçlendirme + süreleri, şeker yağmuru, emoji). Üst yazı "Mini oyun" yerine "Dev ada".
- Ekran dışındaki taçlıyı gösteren 👑 ok (ekran kenarında, taçlı ekrana girince kaybolur).
- "Ne oynayalım?" ekranında Ada bölümünde rekorun.

## 2026-11-28 · Karakter seçimi
- Dolap'ın en üstünde "Karakter": Pof (tüylü top), Robo (yumuşak köşeli kutu robot, ekran yüz, yanıp sönen anten), Dino (sırt dikenleri, kuyruk, krem göbek), Hayalet (dalgalı etekli, havada süzülür, ayağı yok), Mantar (benekli şapka, sap gövde). Pof ve Robo ücretsiz; Dino 10, Mantar 12, Hayalet 15 ⭐.
- Renk, şapka, yüz, kaplama ve araç her karakterle birlikte çalışır ("Tüy" kaplaması diğer karakterlerde o karakterin kendi yüzeyi demek). Botların yarısı farklı karakterle gelir. Sunucu: CHARS listesi, oyuncuda char. Oyun kuralları değişmez, sadece görünüş.

## 2026-11-28 · Test hediyesi
- Gizli link `/?hediye=pk7q2m` açılınca o cihaza bir kez 1000 ⭐ eklenir, link adres çubuğundan silinir. Yıldızlar cihazda tutulduğu için sadece o tarayıcıyı etkiler. Mağaza sürümünden önce kaldırılacak.

## 2026-11-28 · Promosyon kodu
- Mağaza'nın altında 🎁 kod kutusu. Kod sunucuda kontrol edilir (POST /promo), aynı cihaz aynı kodu bir kez kullanır, kişi başı 10 dakikada en fazla 10 deneme.
- Kodlar Render → Environment → `PROMO_CODES` değişkeninde: `KOD:YILDIZ` ya da `KOD:YILDIZ:YYYY-AA-GG` (son gün, Türkiye saatiyle gün sonu), virgülle ayrılır. Büyük/küçük harf ve Türkçe harf farkı önemsiz (YILBAŞI = yilbasi). Depo açık olduğu için kodlar depoya yazılmaz.
- Başlangıç kodu: POFUDUK7Q (100 ⭐), depoda sadece özeti var.

## 2026-11-28 · Boyla yutma kaldırıldı
- Büyük Pof artık küçüğü yutamaz. Ölmenin tek yolu kafanla başkasının trenine girmek (boy fark etmez). Kafa kafaya gelince iki taraf seker.
- Kırmızı/yeşil isim uyarıları kaldırıldı. Botlar artık av kovalamıyor, önünü kesmeye çalışıyor. Seri yazıları "patlatma" oldu, kurallar metni güncellendi.

## 2026-11-28 · Google ile hesap (açık)
- Dolap'ın en üstünde "Google ile bağlan". Girişte bu cihazdaki kayıtlar (yıldız, sahip olunanlar, kostüm seçimi, XP, rekor, kullanılan kodlar, görevler...) Firestore'daki `oyuncular/{uid}` belgesiyle birleştirilir: yıldız/XP/rekor büyük olan, sahip olunanlar ve kodlar birleşim, diğerleri buluttaki. Sonra 15 sn'de bir ve sayfa kapanırken değişiklik varsa kaydedilir.
- Firebase SDK yerel paket: public/fb.js (tools/fb-entry.js'den esbuild ile, ~465 KB, sadece ayar varsa yüklenir).
- Ayar: server.js'deki FIREBASE_WEB sabiti ya da Render'da FIREBASE_CONFIG (JSON). İkisi de boşsa giriş düğmesi görünmez. Firestore kuralı: herkes sadece kendi `oyuncular/{uid}` belgesini okuyup yazabilir.
- Firebase projesi "pofuduk-arena" bağlandı (FIREBASE_WEB dolu; web ayarı zaten herkese açık olacak türden, gizli değil). Firestore konumu nam5.

## 2026-11-28 · Ayarlar ekranı + e-posta/şifre ile giriş
- Ana ekranın alt sekmesine ⚙️ Ayarlar eklendi; hesap Dolap'tan buraya taşındı, üstteki TR/EN düğmesi de buraya (Dil) geçti.
- Hesap: Google ile bağlan, ya da e-posta + şifre ile "Giriş yap / Hesap aç", "Şifremi unuttum" (Firebase yenileme e-postası, oyunun diliyle). Girişliyken "🔑 Şifre belirle" (Google hesabına şifre ekler, linkWithCredential) ya da "Şifreyi değiştir". Hata mesajları TR/EN.
- Firebase konsolunda Authentication → Sign-in method → Email/Password açık olmalı (kapalıysa "E-posta girişi henüz açılmadı" yazar).
- Ses: efekt ve müzik için ayrı ses seviyesi (0-100), titreşim aç/kapa. Pati Savaşı ve Meyve Bahçesi de efekt seviyesi ve titreşim ayarına uyar.
- Görüntü: grafik kalitesi Otomatik/Düşük/Orta/Yüksek (Otomatik eskisi gibi takılınca düşürür, elle seçilince sabit kalır), ekran sarsıntısı aç/kapa, FPS göstergesi.
- Ayarlar `pof-opt` anahtarında, cihaza özel (buluta senkron edilmez).

## 2026-11-28 · Arkadaşla oyna + her odada kod
- Ana ekrandaki kutu artık "👫 Arkadaşla oyna"; "Ne oynayalım?" ekranının altına da aynı satır eklendi. Ekran: 3 adımlı anlatım, büyük "Oda kur, arkadaşını çağır" düğmesi, altta her zaman açık kod kutusu.
- Oyun içinde üstteki çipte odanın kodu her zaman görünür (Online, Ada, mini oyun, açık oda dahil). Koda dokununca davet kartı: büyük kod, WhatsApp ile gönder (wa.me), linki kopyala, telefonda Paylaş, oda sahibine "Oynanacak oyunu seç".
- Oda kurunca davet kartı kendiliğinden açılır. `?oda=KOD` linkiyle gelen kişi "Seni oyuna çağırdılar! · Odaya gir" kutusunu görür. Açık odalara (Online dahil) da kodla girilebilir, oda doluysa "Oda dolu" yazar.

## 2026-11-28 · Parti, arkadaş ID'si, yeniden bağlanma, Süreli modda zehirli sis
- **Yeniden bağlanma:** bağlantı koparsa "Yeniden bağlanıyor" kartı; sunucu cevap verince sayfa `?oda=KOD&go=1` ile açılır ve aynı odaya girer. Oda yoksa (sunucu yeniden başladı) açık odada aynı türde yeni oda, özel odada aynı kodla yeni oda kurulur. Sunucu 25 sn'de bir ping atar; yakalanmayan hata süreci düşürmez (loglanır). Kopmaların asıl sebebi: her deploy sunucuyu yeniden başlatır.
- **Oyuncu ID'si:** cihazdaki gizli anahtardan (`pof-pkey`, hesapla senkron) sunucu 6 haneli ID türetir (taklit edilemez). Ayarlar ve Arkadaşla oyna ekranında görünür, dokununca kopyalanır.
- **Arkadaşlar:** ID ile ekle, çevrimiçi/oyunda/çevrimdışı durumu, eklenen kişiye "seni ekledi, geri ekle" bildirimi. Liste `pof-friends` (Google hesabında birleşim ile senkron).
- **Parti (ana menüde, en fazla 10):** Parti kur → kod + link (`?parti=KOD`, WhatsApp) ya da listeden "Davet et" (karşıya "Katıl" bildirimi). Ana ekranda parti çubuğu. Lider 👑 Oyna'dan oyunu seçer (Ada Süreli/Süresiz/Online, mini oyunlar, Karışık, Pati Savaşı ≤4 kişi); herkes aynı odaya girer, lider oda sahibi olur. Üyeler beklerken Oyna kilitli. Lider tacı devredebilir, üye çıkarabilir. Oyundan dönen partide kalır (sayfa yenilense de 20 sn tolerans). Meyve Bahçesi tek kişilik, partiye bağlı değil.
- Sunucu: presence/parti bellekte (`PRES`, `WATCH`, `PARTIES`), aynı /ws üzerinde `t:'hi'` ile açılan ikinci bağlantı.
- **Süreli mod:** ada artık küçülmez. Kalan 7:00'de zehirli sis gelir, 4:00'te 13 yarıçapında durur (yeşil duvar + yerde sis, minimapte gösterilir). Sisin dışında kalanın treni erir (sn'de 1.6 + boyun %5'i), biterse patlar. 4:00'ten sonra yeniden doğma yok; 18-28 sn'de bir yere ❤️ ekstra can düşer (en fazla 2), alan elenince bir kez geri doğar. Botlar sisten kaçar. Süresiz/Online değişmedi.
- Dev adada kamera %16 daha yakın.
- Test: `ISL_GAS0` (sis başlangıcı, sn), `ISL_NORESPAWN` (sis bitişi + yeniden doğma kapanışı).

## 2026-11-28 · Parti lobisi: karakterler yan yana + sağ panel (sohbet, arkadaşlar)
- Partideyken ana menüde diğer üyelerin karakterleri (karakter, renk, şapka, yüz, kaplama, araç) senin iki yanında 3D duruyor; üstlerinde isim, liderde 👑 (lider sensen 👑 senin üstünde). En fazla 4 kişi gösterilir, kamera kişi sayısına göre geri çekilir. Kostüm/isim değişince herkeste güncellenir (`at` mesajı + tam `look`).
- Sağda 💬 düğmesi → açılır panel: **Sohbet** (parti içi; 120 karakter, 10 sn'de 5 mesaj, TR+EN küfür filtresi sunucuda ✿ ile maskeler, isme dokunarak sessize alma — `pof-chatMute`, son 30 mesaj katılana gönderilir, okunmamış rozeti) ve **Arkadaşların** (çevrimiçi üstte, Davet et, ID ile ekle).

## 2026-11-29 · Yeni ana menü, temalar, olgun grafikler, danslar
- **Oyun seçimi sadece ana menüde.** Oyun içindeki "🎮 Oyun seç" düğmesi ve sunucudaki `mode` mesajı kaldırıldı. Ana menünün altında "Seçili oyun" kartı (oyun içi görüntüsüyle); dokununca görselli seçme ekranı açılır: Ada Kapışması (Süreli/Süresiz/Online), Mini oyunlar (4 + Karışık, Karışık'a girecekler çip olarak seçilir), Diğer (Pati Savaşı, Meyve Bahçesi). Oyna düğmesi seçileni başlatır. Seçim `pof-sel`.
- **Partide:** lider seçer (`psel`, sunucu `pt.sel`), herkesin kartında "Lider seçti" ile aynı oyun görünür; üyelerde seçim ekranı salt okunur. Meyve Bahçesi partide seçilemez.
- **Görseller:** `public/img/g/*.jpg` gerçek oyun ekranlarından alındı (Gece temasıyla, HUD gizli). Yeniden almak için: yerel sunucu + Playwright, her modu başlatıp 720x450 JPEG.
- **Temalar (Ayarlar → Tema):** Gece (varsayılan), Grafit, Kum, Pofuduk (eski pastel). `pof-theme`, sayfa açılmadan uygulanır (yanıp sönme yok). Olgun temalarda: Sora/Inter yazı, düz opak kartlar, sade logo; 3D'de taş dokulu zemin (kodla çizilen doku), doğal ışık, sade gökyüzü, emoji yerine ince toz/ateş böceği parçacıkları; adaların olgun isimleri (Sessiz Çayır, Mercan Koyu, Buzul, Kızıl Orman, Gece Bahçesi). Pofuduk teması eskisi gibi.
- **Simgeler:** emoji yerine kendi SVG simge seti (dolu/opak): alt sekmeler, sohbet, dans, arkadaşlar, taç, kilit vb.
- **Lobide döndürme:** karaktere (kendin ya da parti üyesi) dokunup sağa sola kaydır, bırakınca savrulup yavaşlar. Boş yere kaydırınca kamera döner (6 sn sonra yavaşça ortaya döner). Kendi karakterine dokununca son dansını yapar.
- **Danslar (sağdaki ♪):** Zıpla, Fırıldak (ücretsiz), Salınım Sv2·15⭐, Dalga Sv3·25⭐, Robot Sv5·40⭐, Ay Yürüyüşü Sv7·60⭐, Takla Sv10·90⭐, Kasırga Sv14·150⭐. 6 sn, ritim sesiyle. Satın alınan `owned` içinde `d:id`. Partideyken `pdn` mesajıyla herkes dansı görür (sunucuda 0.7 sn sınırı).
- **Arkadaşla oyna** ekranı aynı tarzda: başlık simgesi, "Kodla katıl" ve "Arkadaşların" ayrı kutular.
- Not: Pati Savaşı ve Meyve Bahçesi sayfaları henüz eski çizgide.

## 2026-11-29 · Lobi döndürme, Ada'da hediye kutusu
- Lobide kaydırınca sadece karakter döner, kamera sabit. Ada Kapışması'nda hediye kutusu; güçlendirmeler 25 sn sürer. Dans düğmesi oyun içinde gizli. (commit 96dd54b)

## 2026-11-29 · Pati Savaşı v2 (komple yenilendi)
- **Dosyalar:** `public/savas.html` (sadece arayüz + CSS), `public/savas.js` (oyun istemcisi, modül), `public/pofchar.js` (ana oyundaki Pof karakter yapıcısı; `index.html` de bunu kullanır). Eski istemci kaldırıldı.
- **Karakterler:** takım varsayılan olarak oyuncunun ana oyundaki karakteri (karakter, renk, şapka, göz, kaplama `lk` ile sunucuya gider). Hayvanlar yıldızla açılmaya devam eder. Botların %60'ı rastgele Pof karakteri.
- **Ortamlar (olgun temalar):** harita teması → Orman (gün batımı), Gece (yıldızlı), Kar, Kanyon. Paralaks dağ/tepe/çam katmanları (hava perspektifli), uçuşan toz/ateş böceği/kar, çim yaprakları, taşlı katmanlı toprak, gölgeli mağaralar, dalgalı su. Pofuduk temasında eski pastel görünüm.
- **Mekanik:** sıra 30 sn. Yeni silahlar: **Jet Çanta** (uç, sıran bitmez, uçarken ateş edilebilir; zıpla/yukarı basılı tut = yüksel, ilk 0.45 sn kendiliğinden kalkar) ve **Güdümlü Füze** (haritaya dokun, 0.45 sn sonra hedefe döner; 1. turdan sonra açılır). Hava Saldırısı 2. turdan sonra. **Çift hasar sandığı** (sonraki atış x2). Sıra başında, yürümeden önce takımdan başka karakter seçilebilir (alt soldaki şerit). Bir turda 2+ nakavt = kombo duyurusu.
- **His:** büyük yazılı duyurular (Tam isabet, Nakavt, Suya gitti, Çifte nakavt, Son 10 saniye…), nakavtta kamera yakınlaşması + kararma, patlama ışığı, duman, titreşim. Prosedürel savaş müziği (92 BPM), son 10 sn ve su yükselince gerilim artar.
- **Ses:** ElevenLabs ile spiker sesi denendi ama bu bulut ortamı elevenlabsusercontent.com'dan dosya indiremiyor (proxy 403). Şimdilik duyurularda sentez vurgu sesi. Gerekirse ağ izni olan yeni ortamda sesler üretilip `public/sfx/` altına konulabilir.
- Test kancaları: `__war()`, `__worms()`, `__fire(a,p,w,tx,ty)`, `__setAim`, `__key('u'|'l'|'r', on)`, `__tut()`.

## 2026-11-29 · Geri tuşları, kolay davet, yeni kostümler, geliştirici modu, Ada'da geniş alan
- **Geri tuşu:** ana menüdeki bütün paneller ve kartlarda solda "‹ Geri". Telefonun geri tuşu ve Esc de açık paneli kapatır. Pati Savaşı'nda bekleme, çanta, ilk oyun ve bitiş kartlarında Geri / Ana menü var; bekleme kartından Geri odadan çıkar.
- **Davet:** Arkadaşlar ekranında tek düğme "Arkadaşını çağır": parti yoksa kurar, hemen paylaşım kartını (kod, WhatsApp, link) açar. Pati Savaşı bekleme kartında da WhatsApp + Linki kopyala.
- **Kostümler:** 4 yeni renk; şapkalar bere, kedi kulağı, tavşan kulağı, fiyonk, parti şapkası, aşçı, kovboy, korsan, büyücü, hale; yüzler kalp göz, gözlük, ışıltı, sersem; kaplamalar şeker, krom, neon, galaksi.
- **Geliştirici modu:** sunucuda sadece özeti (sha256) duran özel bir promosyon kodu `pof-dev` açar → bütün kostüm, karakter, dans, ada, hayvan kilitsiz. Google hesabıyla senkron olduğu için sadece o hesapta açık. Kodun kendisi hiçbir dosyada yok.
- **Ada Kapışması alanı:** ada yarıçapı 40 → 56 (2 kat alan), 14'ten kalabalık odada kişi başı alan aynı kalacak şekilde 66'ya kadar büyür. Botlar 20 → 14. Kamera %30 uzak, görüş alanı (sunucu VIEW 36) buna göre. Bot isimleri 24 farklı isim (artık "Pof Pof Pof" yok). Telefonda sıralama ilk 5, aynı bildirim üst üste çıkmaz, taç oku üstteki göstergelere binmez.

## 2026-11-30 · Bitmiş oyun planı, Aşama 1 başlangıcı (dal: claude/project-thread-iw2mmo)
Plan: https://claude.ai/artifact/7cY1rb64gpXAb7DqiQ7jLq (tek ana oyun önerisi: Ada Kapışması; kupa yolu, görev, sandık, sezon).
- **Arena (yeni, varsayılan seçim):** 3 dakikalık süreli dev ada. Kurallar Süreli ile aynı, süreler kısa: 1:00'de sis başlar, 2:15'te durur, son 45 sn yeniden doğma yok. Sunucuda `kind: 'arena'` → oda `timed` gibi davranır, `room.arena` + `ARENA` ayarları (`AR_TIME`, `AR_GAS0`, `AR_NORESP` ortam değişkenleriyle test için kısaltılır). İstemciye `ar` ile gider.
- **Kupa:** sadece Arena'da. 1. +10, 2. +8, 3. +6, ilk yarı +3, diğerleri +1 (500 kupadan sonra −3). Tek kişilik özel odada en fazla +2. Profil `{t,g,w,c,b}` sunucunun HMAC ile imzaladığı bilette (`pof-tok`) durur; her maç sonunda sunucu `t:'tr'` ile yeni bilet yollar. Sır: Render ortam değişkeni `TOKEN_SECRET` (yoksa deneme sırrı + uyarı).
- **Pof Yolu:** 19 basamak (10-2000 kupa): yıldız, Dino/Mantar/Hayalet, şapka, kaplama, araç. Eşik geçilince ödül otomatik verilir (`pof-roadGot`). "Adalar" sekmesi "Pof Yolu" oldu; adalar aynı sayfanın altında.
- **Ana ekran:** üstte 🏆 kupa, Oyna'nın üstünde "Sonraki ödül" çubuğu. Sonuç kartında "+N kupa" ve sayarak artan toplam, açılan ödül rozeti.
- Google hesabı birleşmesinde bilet, kupası yüksek olan taraftan alınır.
- **Ana oyun kararı (ibrahim, 2026-11-30): Ada Kapışması.** Oyun seçme ekranında sadece Ada (Arena, Süreli, Süresiz, Online) görünür. Mini oyunlar, Pati Savaşı, Meyve Bahçesi gizli ama silinmedi: `index.html` içinde `SHOW_CATS = ['isl']` listesine `'mini'` / `'other'` eklenince geri gelir. Eski seçimi gizli bir oyunda kalan oyuncu Arena'ya düşer. Meyve görevi günlük görev havuzundan çıktı.

## 2026-11-30 · "Hep aynı" geri bildirimi: Arena çeşitliliği + eski oyunlar geri
- **Eski oyunlar geri (ibrahim):** `SHOW_CATS = ['isl', 'mini', 'other']`. Mini oyunlar ve Pati Savaşı seçilebilir. **Meyve Bahçesi gizli kalıyor** (ibrahim: "getirme"): `HIDE_GAMES = ['zen']`; meyve görevi havuzda yok.
- **Sürpriz olaylar (sadece Arena):** her maçta 4 olaydan rastgele 3'ü, sürenin %17, %42, %67'sinde (3 dk'da ~0:30, 1:15, 2:00): ☄️ Meteor yağmuru (12 meteor, 1.6 sn kırmızı uyarı halkası, r 2.6 içinde kalan patlar, kalkan korur), ⭐ Altın Pof (en yakın oyuncudan 4.5 hızla kaçan altın Pof, 28 sn; yakalayan +30 boy +250 puan), ⚡ Hız çılgınlığı (15 sn herkes ×1.4), 🍩 Dev yem yağmuru (40 büyük yem). Test için `AR_EVS=golden,frenzy,giant`.
- **Harita:** her maç farklı dizilim `open / rocks / ring / cross` (aynısı üst üste gelmez). Kayaya kafayla çarpan patlar (`rko`), doğarken/kalkanla itilip teğet geçer. Botlar kayadan kaçar, yem/güçlendirme/doğma noktası kayadan uzak.
- **Görünüm:** her Arena maçında 5 adadan rastgele biri (gökyüzü, zemin, kaya rengi). Diğer modlarda oyuncunun seçtiği ada.
- **Alan:** Arena adası %20 küçük (56 → 45), karşılaşma daha sık.
- Mini haritada kayalar, meteor uyarıları ve ⭐ görünür. Giriş ekranında olay ve kaya açıklaması.

## 2026-11-30 akşam · ibrahim: erken kapanan doğma, 100 kişilik ada, maç sonu ana menü, Pof Parkur
- **Yeniden doğma daha erken kapanır:** Arena 0:45'te sis, 1:40'ta durur, son 80 sn doğma yok (`ARENA`). Süreli (10 dk): sis 7:30 kala, doğma 5:00 kala kapanır (`ISL.GAS0 150`, `ISL.NORESPAWN 300`).
- **Dev ada 100 kişilik:** `ISL.MAX 100`, eşleştirme en fazla 95 gerçek oyuncu koyar (`ISL.SOFT`, yeni gelene hep 5 yer). Botlar doldurma hedefine kadar (Süreli/Arena 14, Süresiz/Online `BOT_FILL_END` 30); gerçek oyuncu geldikçe bot çıkar. Ada kalabalıklaştıkça maç sırasında yavaşça büyür (en fazla R 105). İstemcide `R_ISL 105`. Yük testi: ~95 oyuncu bu makinede 8-16 ms/adım; Render Free için ağır, 100 gerçek oyuncu ücretli sunucu ister.
- **Maç sonu:** sonuç kartında "Ana menü (12)" sayacı, bitince ana menüye döner (her modda: Arena, Süreli, mini oyunlar). Ödüllü reklama basılırsa sayaç durur.
- **Pof Parkur (yeni oyun, `race.js` + `public/parkur.html` + `parkur.js`):** 10-20 kişilik engelli yarış. Sunucu fiziği parkur uzayında (s ileri, u yan, y yukarı); virajlar sadece görünüş. Her yarış rastgele 6 bölüm: çitler, boşluklar, dönen kol (tek/çift), iten bloklar, mantar tamponlar, dar köprü, ters bant, basamaklar. Kontrol noktaları, düşen son noktadan devam eder. Botlar 10'a kadar doldurur, gelen gerçek oyuncu bir botun yerini alır. Çoğunluk bitirince 15 sn, herkes bitirince hemen biter; 2:30 sınır. Sonuçta yıldız (+1..+5), 12 sn sonra ana menü. Menüde "Diğer oyunlar" altında. Test: `RACE_WAIT`, `RACE_TIME`, `?pal=0-3` (renk).

## 2026-11-30 gece · oyuncu sayısı, hep açık odalar, kenar delikleri
- **Delikler düzeltildi:** ada büyürken kenardaki taşlar "düşüyor" sayılıyordu (R ile R0 arasındaki küçük fark), büyüdükçe adanın içinde boşluk kalıyordu. Taş düşmesi artık sadece ada gerçekten küçülürken; gizli taşlar her karede yeniden hesaplanmıyor. Sunucu `R0`'ı da yuvarlayıp gönderiyor.
- **Hep açık odalar:** sunucu açılınca Arena, Süreli, Süresiz ve Online için birer `keep` oda kurulur. Kimse yokken `IDLE_BOTS` (10) botla yarı hızda adım atar, gerçek oyuncu gelince normal doldurmaya döner, boşalınca silinmez.
- **Oyuncu sayısı:** `/stats` artık `pl` ile odadaki toplam oyuncuyu (bot dahil) de verir. Oyun seçme kartlarında "👥 N oyuncu · M gerçek" (Ada modları, Pof Parkur, Pati Savaşı). Oyun içinde oda çipinde "👥 30 · 1 gerçek".
- Not: Render Free sunucusu 15 dk kimse girmezse uyur; uyurken odalar da durur. Gerçekten 7/24 açık oda ücretli plan ister.

## 2026-12-01: Kasma ve Parkur takılma düzeltmesi
- Sunucu: kimsenin olmadığı hep açık odalar artık boşuna çalışmıyor (botlar bekliyor, biri girince oyun devam ediyor). Boştaki sunucu işlemcisi ~%7'den ~%0'a indi. Render Free'nin küçük işlemcisinde bu, oyunun kasmasının ana sebebiydi.
- Parkur: çitin dibine dayanıp zıplayınca oyuncu geri itiliyor ve hiç geçemiyordu. Artık yükselirken itilmez, geçer.
- Parkur: zıplama her basışta sayılıyor ve hemen gönderiliyor (0,2 sn hafıza, kenarda kısa tolerans). Kısa dokunuşlar ve ekran takıldığında zıplama kaybolmuyor.
- Parkur: otomatik grafik kalitesi (akıcı değilse çözünürlük ve gölge düşer). Telefonda daha hafif gölge.
- Parkur botları çitin dibinde takılmıyor.

## 2026-12-01: Karakter yetenekleri (Ada Kapışması)
- Her karakterin kendi yeteneği var (E tuşu ya da mor düğme): Pof 🛡️ Kalkan (6 sn bir çarpmayı affeder), Robo 🧲 Mıknatıs (8 sn), Dino 🔥 Hücum (4 sn hız), Hayalet 👻 (2,5 sn trenlerin içinden geçer), Mantar 💨 Atılma (ileri fırlar).
- Düğmede bekleme halkası ve kalan saniye. İlk kullanımda ne yaptığı ekranda yazar. Dolapta karakterin yeteneği görünür.
- Botlar da tehlikede ya da av peşindeyken yetenek kullanır.
- Hep açık oda boşken donuyordu; ilk gerçek oyuncu girince artık taze tur başlar (sisin ortasına düşmezsin).

## 2026-12-01: Pati Sandığı
- Her maç sonunda sandık: 1. olursan Altın, ilk 3'te Gümüş, diğerlerinde Tahta (en fazla 4 birikir).
- Ana menüde sağ üstte "🎁 N sandık" düğmesi; dokununca sandık sallanır, açılır: yıldız ya da sahip olmadığın yeni kostüm (şapka, yüz, renk, kaplama). Kostüm çıkınca "Hemen giy".

## 2026-12-01: Vuruş hissi ve ilk maçlar
- Birini düşürünce ekranda büyük "KO!" (seride "KO ×3" + Üçleme/Durdurulamaz yazısı ve puan), ekran kenarı renkli parlar, seri arttıkça ses incelir, telefon titrer.
- İlk 3 maçta alt tarafta sırayla kısa ipuçları: nasıl yön verilir, Turbo, yem yeme, yetenek düğmesi, rakibin önünü kesme.

## 2026-12-01: Günlük giriş ödülü
- Her gün ilk açılışta 7 günlük seri kartı: 10⭐, 15⭐, Tahta sandık, 25⭐, Gümüş sandık, 40⭐, Altın sandık. Bir gün kaçarsa baştan başlar.

## 2026-12-01: Takım Kapışması
- Yeni mod (oyun seç → Ada Kapışması → Takım Kapışması): 4 dk, 🔴 Kırmızı vs 🔵 Mavi. Takım arkadaşının treni öldürmez; toplam puanı yüksek takım kazanır.
- Arkadaşlarla (parti/özel oda) girince bütün gerçek oyuncular aynı takımda, botlar karşı takımı doldurur. Açık odada az olan takıma girilir.
- Trenler takım renginde, isimlerde 🔴/🔵, üstte canlı takım skoru çubuğu, maç sonunda kazanan takım kartı. Kazanan takım daha çok yıldız alır.
- Hep açık odalara eklendi; oyuncu sayısı seçme ekranında görünür.

## 2026-12-01 · Görsel yenileme (ortam ve atmosfer)
- Taş zemin: her altıgenin kenarında ince koyu derz ve pah ışığı, yan yüzler koyu (ekran kartında çiziliyor, ek dosya yok).
- Olgun temalarda her ada kendi doğal lekelerini alır: Çayır yosun, Mercan Koyu kum, Buzul buz, Kızıl Orman yaprak, Gece Bahçesi mavi-yeşil yosun.
- Adanın çok altında dalgalı, güneşi yansıtan uzak deniz ve sisli kaya adacıklar.
- Ekran kenarlarında hafif karartma (sinematik odak, karakterler öne çıkar).
- Turun başında "X artık taçlı" haberleri art arda yığılmıyor (8 sn'de en fazla bir).

## 2026-12-01 · Para kazanma altyapısı
- Reklam katmanı sağlayıcıdan bağımsız (Ads): CrazyGames sitesinde CrazyGames SDK v3, telefonda PofNative (AdMob), kendi sitemizde deneme reklamı.
- Ödüllü reklam yerleri: tur sonu 2x yıldız, mağazada ücretsiz yıldız, YENİ: ölünce "reklam izle, geri dön".
  - Elendiysen oyuna geri dönersin; uzun treninle düştüysen trenin geri gelir.
  - Sınır: süreli turlarda tur başına 1 kez, elendiysen son 45 sn'de yok; süresiz odada 4 dakikada 1.
- Tur arası reklam: tur bitip menüye dönerken (sadece portal/uygulamada, reklamsız paket alınmadıysa).
- Portalda gerçek parayla satış, promosyon kodu, Google girişi ve WhatsApp linki gizli (CrazyGames kuralı).
- Davet linkleri CrazyGames'te onların davet linkiyle çalışır.
- Tüm dosya yolları göreli yapıldı; oyun başka bir sitede açılınca Render sunucusuna bağlanır (public/quit.js → POF_SRV).
- `bash tools/portal-build.sh` → dist/pofuduk-arena-web.zip (CrazyGames'e yüklenecek dosya).
- Menü sadeleşti: mini oyunlar, Pati Savaşı ve 100 kişilik oda gizli (kodları duruyor).

## 2026-12-02 · Tutması için: dolu odalar, ilk 30 saniye, oyuncu paneli
- **Odalar hep canlı:** bilgisayar oyuncularının 100'den fazla doğal ismi var (TR + dünya, bazen sayılı ya da küçük harfli: "Efe27", "luna", "xKurtx", "Pof482"). Her birinin ustalığı farklı: bazıları acemi, geç tepki verir, ara sıra dalgınlaşıp hata yapar; bazıları usta. Büyük odalarda arada bir elenen biri odadan ayrılır, birkaç saniye sonra yeni biri gelir.
- Sıralama tablosundaki 🤖 işareti ve "N gerçek" yazıları kalktı. Ana menüde "Şu an arenada N oyuncu".
- **Yeni oyuncuya göz yumma:** ilk 2 maçında botlar onun önünü kesmeye pek çalışmaz.
- **İlk açılış:** hiç maç oynamamış oyuncu sadece Pof'u ve büyük OYNA düğmesini görür ("3 dakikalık maç · hemen başlar"). Tek dokunuşla Arena maçına girer. Günlük ödül penceresi ilk maçtan sonra çıkar. Menünün geri kalanı ilk maçtan sonra açılır.
- **Öğretici:** ilk maçta 5 adım (yön ver → yem ye → Turbo → yetenek → önünü kes). Her adım oyuncu onu yapınca yeşil olup geçer (yapmazsa birkaç saniyede kendi geçer). Turbo ve yetenek adımında ilgili düğme parlar. İlk maçta "reklam izle, geri dön" teklifi çıkmaz.
- **Oyuncu paneli:** `/panel` (Türkçe). Oyuncu, oturum, oturum süresi, maç sayısı, maça giren oran, ilk maça kadar geçen süre, 2. maça devam, ertesi gün dönen, nerede çıktılar, hangi oyun, reklam/ödül sayıları, öğretici, platform, dil, oyunda görülen hatalar. Oyun `public/track.js` ile olayları `/ev` adresine yollar; sunucu `analytics.js` ile toplar ve `data/analytics.json`'a yazar. Kişisel bilgi yok. `PANEL_KEY` ortam değişkeni konursa panel `?k=ANAHTAR` ister.
- Telefonda: sağdaki sıralama tablosu artık ekrandan taşmıyor; oda çipi kısaldı. Menüdeki sohbet/dans düğmeleri ödül kartının üstüne binmiyor.
- Sekme arka plana geçince ses durur; ok tuşları ve boşluk sayfayı (oyun sitesini) kaydırmaz; zayıf telefonlar düşük grafikle başlar.
- "Oyundan çık" ve Parkur'dan dönüş artık her sitede doğru sayfaya gider (CrazyGames'te sitenin ana sayfasına atmıyordu).

## 2026-12-02 · Süreli modu gizlendi
- ibrahim: Süreli, Arena'nın uzun hali gibiydi. Menüden kalktı (HIDE_GAMES'e 'timed' eklendi, kodu duruyor). Eskiden Süreli seçmiş olanlar otomatik Arena'ya geçer.

## 2026-12-02 · Telefon düzeni
- Sohbet ve dans düğmeleri ekranın ortasında yüzüp kartların üstüne biniyordu: dikeyde sol üstte, yatayda üst sırada küçük düğmeler.
- Yatay telefonda menü yeniden dizildi: logo ve isim solda, oyun kartı ve OYNA sağda; kısa ekranlarda Sonraki ödül kartı gizli (Pof Yolu'nda duruyor).
- Küçük dikey ekranlarda logo alt yazısı gizli, kartlar sıkılaştı.
- Dolap'ta renk seçiciler ayar düğmesi (aç/kapa) gibi görünüyor ve kilit etiketleri üst üste biniyordu: düzeldi.
- Dar telefonlarda Arkadaşlar başlığı küçüldü, oyun içi oda çipinde ses düğmesi gizli (Ayarlar'da var).

## 2026-12-03 · Güvenlik ve hile koruması
- Sunucu zaten otoriter: telefon sadece yön/turbo/Pof! tuşu yollar; konum, hız, çarpışma, puan, kupa sunucuda hesaplanır. Kupa sunucunun imzaladığı bilette (TOKEN_SECRET).
- İsimler: HTML işaretleri, görünmez/yön değiştiren karakterler ve kaba kelimeler temizlenir (oyun, parti ve arkadaş listesi).
- Parti sohbeti: link paylaşımı engellendi (🔗), aynı mesajı art arda yollama engellendi; kaba kelime filtresi ortak `maskBad`.
- WebSocket: bozuk mesajlar yok sayılır; aynı adresten en fazla 60 bağlantı (IP_MAX); 5 sn üst üste saniyede 80+ mesaj yollayan kapatılır; en fazla 400 oda (ROOMS_MAX).
- HTTP: güvenlik başlıkları (nosniff, HSTS, Referrer/Permissions-Policy, CSP object-src/base-uri; çerçeve yasağı yok çünkü portallar iframe kullanır), bozuk adres 400.
- Analitik (/ev): adres başına dakikada 120 paket, kimlik biçimi kontrolü, günlük olay adı sayısına üst sınır. Panel anahtarı sabit zamanlı karşılaştırılıyor; panelin altında "Güvenlik ayarları" kutusu TOKEN_SECRET / PANEL_KEY / PROMO_CODES tanımlı mı gösterir.
- Herkese açık `?hediye=` test linki (1000 ⭐) kaldırıldı; test için geliştirici kodu kullanılıyor.
- npm audit: 0 açık.
