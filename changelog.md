---------------------------------------------------------
Rev. ID    : 21
Version    : 0.6.1
Rev. Date  : 10.12.2026
Rev. Time  : 20:13:40
Rev. Prompt: git repomda craftCad uygulaması var. bu mac üzerinde çalışacak şekilde planlama yap / Evet, başla

Rev. Report: (
- Desktop (macOS): Standart uygulama menüsü (CraftCAD, Edit, View, Window); Cmd+Q çıkar, metin alanlarında Cmd+C/V/X/A çalışır. Kanvastaki Cmd+Z/C/V/X/A önce sayfaya gider (UNDO, COPYCLIP, PASTECLIP, CUTCLIP, SELECTALL), menü onları ezmez. Windows'ta menüsüz davranış değişmedi
- Desktop (macOS): Finder'da çift tıklama, "Birlikte Aç" ve Dock'a sürükleme (open-file olayı) çizimi yeni sekmede açar; uygulama hazır olmadan gelen dosyalar sıraya alınır
- Desktop (macOS): Pencere kapanınca uygulama Dock'ta kalır, simgeye tıklamak yeni pencere açar (activate); yerel sunucu yalnızca bir kez başlatılır
- Build: dist:mac (dmg + zip, arm64 + x64, keychain sertifikasıyla imzalı) ve dist:mac:dir (ad-hoc imzalı CraftCAD.app, ~20 sn); .dwg/.dxf dosya ilişkilendirmeleri (Windows'a da uygulanır), macOS 12+, grafik/tasarım kategorisi
- Docs: README'ye macOS bölümü, CLAUDE.md'ye dist:mac komutları
- Test: npm test ve typecheck temiz; paketlenmiş .app'te open ile DXF açma, menü çubuğu, kanvasta Cmd+Z (UNDO), layout yeniden adlandırma alanında Cmd+A/C/V, kaydedilmemiş değişiklik sorusu, pencere kapanınca uygulamanın açık kalması ve yeniden pencere açma, quit doğrulandı. Bulgu: Mac'teki delete (Backspace) tuşu seçimi silmiyor (Aşama 2)
)
---------------------------------------------------------
Rev. ID    : 20
Version    : 0.6.0
Rev. Date  : 04.12.2026
Rev. Time  : 18:38:59
Rev. Prompt: Birden fazla tab içinde dosya açamıyorum

Rev. Report: (
- Client: Çoklu çizim sekmeleri — her açık çizim kendi dosya sekmesinde; görünüm, seçim, layout/MSPACE durumu, dosya bağlantısı, kayıt biçimi ve geri alma geçmişi sekme başına
- Client: NEW (Ctrl+N, +) yeni sekme açar; OPEN, son dosyalar, sürükle-bırak ve masaüstünde ikinci örnekten gelen dosya yeni sekmede açılır; dokunulmamış boş yeni çizim sekmesi varsa onun yerine
- Client: Zaten açık dosya tekrar açılınca o sekmeye geçilir; açılamayan dosya için açılan sekme geri kapatılır
- Client: Sekmeyi kapatma — ×, orta tık, CLOSE komutu, Ctrl+F4; kaydedilmemişse sorar. Sağ tık: New, Open, Save, Save As, Close, Close All Other Drawings. Son sekme kapanınca yeni boş çizim açılır
- Client: Ctrl+Tab / Ctrl+Shift+Tab sekmeler arasında geçer (masaüstü); sekme değişince girdi bekleyen komut iptal edilir; pencere kapanırken herhangi bir sekmede kaydedilmemiş değişiklik varsa uyarır
- Client: Kopyala/yapıştır sekmeler arasında çalışır (ortak pano)
- Test: test/tabs.mjs (on adımlık senaryo); Electron'da ikinci örnekten dosya açma, Ctrl+Tab, Ctrl+F4 doğrulandı; diğer UI testleri ve npm test temiz
)
---------------------------------------------------------
Rev. ID    : 19
Version    : 0.5.6
Rev. Date  : 04.12.2026
Rev. Time  : 18:22:21
Rev. Prompt: Açık olan uygulamada pan, zoom işlemleri zaman zaman takılıyor

Rev. Report: (
- Client: Fare altındaki nesne (vurgulama) ve object snap araması uzamsal ızgara indeksiyle yapılıyor (Drawing.query); önce her harekette tüm çizim taranıyordu — hu-train'de hareket başına 38 ms'ye kadar
- Client: Pan ve tekerlek zoom'u sürerken vurgulama araması yapılmıyor; hareket durunca (200 ms) devam ediyor
- Client: WebGL tamponu zoom 4 kat değişince yeniden kuruluyordu (~35 ms takılma); artık zoom/pan bitince kuruluyor (çok büyük zoom farkında hemen)
- Client: Spline nokta dizileri nesne ve tolerans başına önbellekte; blok içindeki isabet testi noktayı blok koordinatına çevirerek yapılıyor (blok geometrisini her seferinde üretmiyor)
- Test: hu-train pan/zoom oturumu — pickAt toplamı 990 → 13 ms, en yavaş çizim 42 → 19 ms, zoom sırasında GL yeniden kurulumu 12 → 0; test/navperf.mjs; indeks ve blok isabeti birim testleri; tüm UI testleri temiz
)
---------------------------------------------------------
Rev. ID    : 18
Version    : 0.5.5
Rev. Date  : 04.12.2026
Rev. Time  : 18:02:19
Rev. Prompt: Son açtığım dosyaları shortlist içinden açabileyim

Rev. Report: (
- Client: Son açılan dosyalar — uygulama menüsünde "Recent Documents" alt menüsü (9 dosya) ve Start sekmesine tıklayınca liste (15 dosya); numaralı, klasör yolu altta, "Clear Recent Documents"
- Client: Açılan ve Save As ile kaydedilen çizimler listenin başına eklenir; aynı dosya tekrar eklenmez
- Desktop: Liste userData/recent.json'da tutulur, Windows atlama listesine de eklenir; bulunamayan dosya "(not found)" ile pasif gösterilir, açılamazsa listeden çıkarılır
- Desktop: Uygulama sabit porttan (47613, doluysa rastgele) açılır; böylece CURSORSIZE gibi ayarlar yeniden başlatmada korunur (önceden her açılışta port değiştiği için kayboluyordu)
- Web: Liste dosya tutamaçlarıyla IndexedDB'de tutulur (Chrome/Edge); listeden açarken tarayıcı izin isteyebilir. Sürükle-bırak ile açılanlar listeye girmez
- Client: Uygulama menüsünde "Save As DXF…" etiketi "Save As…" oldu
- Test: test/recent.mjs (tarayıcı, OPFS dosya tutamaçlarıyla); Electron'da gerçek IPC ile liste, yeniden başlatma ve ayar kalıcılığı doğrulandı; npm test, saveas.mjs, gridsnap.mjs temiz
)
---------------------------------------------------------
Rev. ID    : 17
Version    : 0.5.4
Rev. Date  : 04.12.2026
Rev. Time  : 17:30:58
Rev. Prompt: Save As'te tek pencere olsun (1. seçenek): klasör, dosya adı ve tür Windows Kaydet penceresinde seçilsin

Rev. Report: (
- Desktop: SAVEAS doğrudan Windows Kaydet penceresini açıyor (klasör, ad, tür); CraftCAD'in ayrı "Save Drawing As" penceresi masaüstünde artık çıkmıyor
- Desktop: Tür listesinde DWG ve DXF var; çizimin mevcut biçimi önce seçili. DWG sürümü çizimin sürümü (yeni çizimde 2018)
- Desktop: Dönüştürücü yokken DWG kaydında paketle gelen ODA'yı kurma ya da DXF olarak kaydetme seçeneği soruluyor
- Client: -SAVEAS komutu — DWG 2000/2004/2007/2010/2013/2018 veya DXF 2000/2018 sürümünü komut satırından seçip Save As açar
- Client: Tireli komutlar (-SAVEAS) kayıtlıysa ayrı komut olarak çözülüyor
- Web: Tarayıcıdaki Save As akışı değişmedi
- Test: test/saveas.mjs (masaüstü köprüsü taklidiyle: tek pencere, DXF seçimi, -SAVEAS 2013, QSAVE yerinde, iptal); dwgsave.mjs ve npm test temiz
)
---------------------------------------------------------
Rev. ID    : 16
Version    : 0.5.3
Rev. Date  : 27.10.2026
Rev. Time  : 14:21:05
Rev. Prompt: önerdiğin şekilde ilerle. ikinci olarak açık iki çizim arasında copy-paste işlemi de çalışsın

Rev. Report: (
- Repo: Yerel çalışma kopyası GitHub ile eşitlendi (0.5.1 → 0.5.2 fast-forward). Bozuk git index'i HEAD'e sıfırlandı; eski tabanlı src/main.ts ve OneDrive çakışma kopyası (src/main-mss-nb0068.ts) kaldırıldı, portal köprüsü 0.5.2'de zaten mevcut.
- Client: Çizimler arası kopyala/yapıştır — COPYCLIP/CUTCLIP/COPYBASE nesneleri bağımlı oldukları layer, linetype ve (iç içe dahil) block tanımlarıyla birlikte panoya alır (src/core/clipboard.ts).
- Client: Pano aynı origin'deki tüm CraftCAD pencere/sekmeleri arasında localStorage ile paylaşılır (src/app/clipshare.ts); bir sekmede Ctrl+C, diğerinde Ctrl+V çalışır. Yeni açılan pencere son kopyalananı görür. Pano depoya sığmazsa yalnız o pencerede yapıştırılabilir (uyarı verilir).
- Client: PASTECLIP/PASTEORIG/PASTEBLOCK hedef çizimde eksik layer/linetype/block'ları ekler; mevcut layer ve isimli block'lar korunur (AutoCAD gibi), çakışan anonim block (*D, *U) yeniden adlandırılır. Aynı çizime yapıştırmada block'lar yeniden kullanılır. Masaüstünde bir çizimden kopyalayıp başka dosya açarak yapıştırmak da bu sayede doğru çalışır.
- Client: Yapıştırma önizlemesi içe alınan block'ları gösterir; iptal edilirse içe alınan layer/block'lar geri alınır, UNDO yapıştırılan nesnelerle birlikte bunları da kaldırır.
- Test: npm test (8 yeni pano testi), tsc ve build temiz; test/clipboard.mjs iki sekme arasında Ctrl+C / Ctrl+V'yi doğrular (layer rengi, iç içe block geometrisi, ekleme noktası, undo).
)
---------------------------------------------------------
Rev. ID    : 15
Version    : 0.5.2
Rev. Date  : 20.10.2026
Rev. Time  : 11:01:28
Rev. Prompt: CraftCAD uygulamasını MSS Portal'a ekle; Ortak Alan'daki DWG/DXF dosyaları varsayılan olarak CraftCAD ile açılsın (portal bağlantısı GitHub deposuna eklensin)

Rev. Report: (
- Client: MSS Portal gömülü modu (src/io/portal.ts) — portal CraftCAD'i aynı origin iframe'de ?embed=1 ile açar; çizimi postMessage ile gönderir (load), QSAVE çizimi DXF olarak portala geri verir (save → saved), değişiklik durumu bildirilir (modified). Yalnız ebeveyn pencere ve aynı origin'den gelen mesajlar kabul edilir.
- Client: Portaldan açılan dosya salt okunur gelebilir (başka kullanıcı düzenliyor): QSAVE engellenir, Save As ile yerel kopya alınabilir. Save As / OPEN / NEW portal bağını koparır (sonraki QSAVE yerel davranır).
- Client: Gömülü olmayan kullanımda davranış değişmedi.
- Test: npm test ve tsc temiz; portal taklit sayfasıyla (Playwright) DWG yükleme, QSAVE → portal, salt okunur engeli doğrulandı.
)
---------------------------------------------------------
Rev. ID    : 14
Version    : 0.5.1
Rev. Date  : 20.10.2026
Rev. Time  : 09:12:10
Rev. Prompt: Web tarafını da güncelle

Rev. Report: (
- Client: Sürüm package.json'dan modül olarak okunuyor (vite define yerine); çalışan dev sunucusu sürüm artışını yeniden başlatmadan gösteriyor
- Server: /api/health sürümü her istekte package.json'dan okuyor
- Build: dist/ 0.5.1 ile yeniden derlendi
)
---------------------------------------------------------
Rev. ID    : 13
Version    : 0.5.0
Rev. Date  : 20.10.2026
Rev. Time  : 07:40:26
Rev. Prompt: Layout özelliği de ekle

Rev. Report: (
- Client: Model / Layout sekmeleri — geçiş, çift tıkla yeniden adlandırma, sağ tık menüsü (New, Delete, Rename, Move, Copy, Page Setup, Plot), + ile yeni layout
- Client: Layout görünümü — gri zemin üzerinde beyaz kağıt, yazdırma sınırı; paper space'te bütün çizim ve düzenleme komutları
- Client: Viewport nesnesi — model space'i ölçekli ve kırpılmış gösterir (WebGL scissor ile), grip ile boyutlandırma, STRETCH, özellikler paleti (ölçek, kilit, açık/kapalı)
- Client: MSPACE/PSPACE — viewport içine/dışına çift tıklama, durum çubuğunda MODEL/PAPER düğmesi, aktif viewport mavi çerçeve, kilitli viewport'ta zoom kağıda uygulanır
- Client: Komutlar LAYOUT (LO), MVIEW (MV: köşe, Fit, 2, 4, ON/OFF, Lock), MSPACE (MS), PSPACE (PS), PAGESETUP; ZOOM nXP; TILEMODE ve CTAB sistem değişkenleri
- Client: Durum çubuğunda viewport ölçeği seçici (1:1 … 1:5000, 2:1 …); "Layout" bağlamsal şerit sekmesi; Page Setup penceresi (kağıt boyutu, yön, kenar boşlukları)
- Client: PLOT layout'ta sayfayı 1:1 basıyor; ilk açılan boş layout'a model çizimini gösteren viewport otomatik ekleniyor
- Client: DXF/DWG — LAYOUT nesneleri, paper space nesneleri (*Paper_Space bloklar) ve VIEWPORT okuma/yazma; $TILEMODE ile son açık layout'ta açılma
- Test: Layout gidiş-dönüş birim testleri; AutoCAD Core Console ve ODA DWG 2018 doğrulaması; test/layout.mjs (Playwright)
)
---------------------------------------------------------
Rev. ID    : 12
Version    : 0.4.2
Rev. Date  : 20.10.2026
Rev. Time  : 07:21:45
Rev. Prompt: DWG açılışında antet yazıları bozulmuş (ters/dönük görünüyor)

Rev. Report: (
- Client: Yeni AutoCAD sürümlerinin MTEXT sonuna eklediği "Embedded Object" bölümü (kod 101) artık okunmuyor; bu bölümdeki 11/21 değerleri yazı yönü sanıldığı için yazılar ~170° dönük çıkıyordu
- Test: MTEXT embedded object birim testi
)
---------------------------------------------------------
Rev. ID    : 11
Version    : 0.4.1
Rev. Date  : 20.10.2026
Rev. Time  : 07:14:09
Rev. Prompt: Snap to grid özelliği çalışmıyor

Rev. Report: (
- Client: SNAP (F9) açıkken artı imleç ızgara noktalarına atlıyor; önceden yalnızca tıklanan nokta yuvarlanıyordu
- Client: Grid snap komut yokken ve nesne seçerken de uygulanıyor (seçim kutusu ve pencere köşeleri ızgarada)
- Client: ORTHO ile birlikte grid snap çalışıyor (önceden ORTHO açıkken devre dışıydı)
- Test: test/gridsnap.mjs
)
---------------------------------------------------------
