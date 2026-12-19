# CraftCAD

AutoCAD komutları, kısayolları ve çalışma hissiyle web tabanlı, hafif bir 2B CAD uygulaması.
DXF okur ve yazar (AutoCAD R2000 / AC1015). Windows paketine dahil Rust modülü
DWG dosyalarını açar ve 2000–2018 sürümlerinde kaydeder.

## Çalıştırma

```bash
npm install
npm run build:dwg  # yerel DWG desteği (Windows paketlemesinde otomatik çalışır)
npm run dev        # http://localhost:5173
npm run build      # dist/ klasörüne derle
npm run serve      # dist/ + DWG dönüştürme API'si, http://localhost:8080
npm test           # geometri, düzenleme algoritmaları ve DXF gidiş-dönüş testleri
```

Node.js 22.19+ veya 24.11+ gerekir.
DWG modülünü kaynak koddan derlemek için Rust 1.95+ ve Windows'ta MSVC C++ araçları ile
Windows SDK gerekir. Windows kurulum paketini kullananlar bu araçları yüklemez.

## Neler var

**Arayüz:** Şerit menü (Home, Insert, Annotate, View, Manage), yüzen komut satırı (geçmiş,
tıklanabilir seçenekler, otomatik tamamlama), dinamik giriş balonu, durum çubuğu, katman
yöneticisi, özellikler paleti (Ctrl+1), sağ tık menüsü, sürükle-bırak ile dosya açma.

**Çizim:** LINE (L), PLINE (PL, yay modu dahil), CIRCLE (C: merkez/yarıçap, çap, 2P, 3P, TTR),
ARC (A), RECTANG (REC), POLYGON (POL), ELLIPSE (EL), SPLINE (SPL), POINT (PO), HATCH (H, iç nokta
seçerek veya nesne seçerek; adalar desteklenir).

**Düzenleme:** ERASE (E), MOVE (M), COPY (CO), ROTATE (RO), SCALE (SC), MIRROR (MI), OFFSET (O),
TRIM (TR), EXTEND (EX), FILLET (F), CHAMFER (CHA), ARRAY (AR, dikdörtgen ve polar), EXPLODE (X),
STRETCH (S), BREAK (BR), JOIN (J), MATCHPROP (MA), grip düzenleme (Space ile
STRETCH, MOVE, ROTATE, SCALE ve MIRROR arasında geçiş).

**Açıklama:** TEXT (DT), MTEXT (T), TEXTEDIT (ED), DIMLINEAR (DLI), DIMALIGNED (DAL), DIMRADIUS
(DRA), DIMDIAMETER (DDI), DIMANGULAR (DAN), MLEADER (MLD). Ölçü stili ISO-25 (virgüllü ondalık).

**Editörler:** MTEXT ve TEXTEDIT için zengin metin editörü ("Text Editor" bağlamsal sekmesi: kalın,
italik, altı çizili, renk, yükseklik, hizalama, sembol), Hatch Creation / Hatch Editor sekmeleri ve
HATCHEDIT (HE), Block Editor (BEDIT/BE, BSAVE, BCLOSE, BASE), Dimension Style Manager (DIMSTYLE/D).
Çift tıklama metne, taramaya veya bloğa göre ilgili editörü açar.

**Çıktı ve ayarlar:** PLOT (kağıt boyutu, alan, ölçek, monochrome.ctb, DPI; PDF için tarayıcının
yazdırma penceresi veya PNG), GRID, SNAP, DSETTINGS (DS), SETVAR ve sistem değişkenlerinin adlarıyla
doğrudan kullanımı (CURSORSIZE, GRIDUNIT, SNAPUNIT, OSMODE, POLARANG, APERTURE, PDMODE, LTSCALE,
DIMSCALE…).

**Kalıcı ayarlar:** CURSORSIZE, APERTURE, OSMODE, ORTHO/POLAR, GRID/SNAP aralıkları, dinamik
giriş, özellikler paleti ve son komutlar tarayıcıda saklanır, bir sonraki açılışta geri gelir.
Çizime ait değişkenler (LTSCALE, DIMSCALE, ölçü stili…) DXF dosyasına yazılır.

**Sağ tık menüleri:** Komut yokken (Repeat, Recent Input, Clipboard, Undo/Redo, Pan, Zoom…), seçim
varken (Erase, Move, Draw Order, Select Similar, Quick Select, Properties…), komut sırasında (Enter,
Cancel, seçenekler, Snap Overrides) ve grip düzenlerken. Shift+sağ tık snap menüsünü açar; nokta
sorulurken `END`, `MID`, `CEN`, `INT`, `PER`, `TAN`, `NEA`, `NON` yazılarak tek seferlik snap seçilir.

**Diğer:** UNDO/REDO, ZOOM (Z), PAN (P), LAYER (LA), BLOCK (B), INSERT (I), DIST (DI), AREA, LIST,
ID, PURGE, OSNAP, LTSCALE, QSELECT, SELECTSIMILAR, DRAWORDER (DR), kopyala/yapıştır (Ctrl+C /
Ctrl+V, PASTEBLOCK, PASTEORIG), HELP (F1).

**Girdi:** `x,y`, `@dx,dy`, `uzunluk<açı`, `@uzunluk<açı`, doğrudan mesafe girişi; F3 OSNAP,
F7 GRID, F8 ORTHO, F9 SNAP, F10 POLAR, F11 OTRACK, F12 DYN; Enter/Space son komutu tekrarlar, Esc
iptal eder.

**Object Snap Tracking (OTRACK):** Nokta sorulurken bir snap noktasının üzerinde kısa süre beklemek
onu yakalar (`+`). İmleç yakalanan noktanın yatay/dikey hizasına gelince kesik izleme çizgisine
kilitlenir; iki hizanın ya da hizanın polar izleme çizgisiyle kesişimine snap yapılır. İz çizgisi
üzerindeyken sayı yazmak o mesafeyi yakalanan noktadan uygular. Aynı noktada tekrar beklemek onu bırakır.

## Layout'lar (paper space)

Alt kısımdaki **Model | Layout1 | Layout2 | +** sekmeleri AutoCAD'deki gibi çalışır. Layout'ta gri zemin
üzerinde beyaz kağıt ve kesik çizgili yazdırma sınırı görünür; paper space'in orijini yazdırılabilir
alanın sol alt köşesidir ve birimi mm'dir. Antet, not ve ölçüler kağıda bütün komutlarla çizilir.

- **Sekmeler:** tıklayarak geçiş, çift tıkla yeniden adlandırma, sağ tık menüsü (New Layout, Delete,
  Rename, Move Left/Right, Create a Copy, Page Setup Manager, Plot, Activate Model Tab), `+` ile yeni layout.
  İlk kez açılan boş layout'a model çiziminin tamamını gösteren bir viewport otomatik eklenir.
- **Viewport'lar:** `MVIEW` (MV): iki köşe, `Fit` (yazdırma alanı), `2` / `4` bölmeli, `ON`/`OFF`, `Lock`.
  Viewport'lar grip'lerle boyutlandırılır, MOVE/COPY/STRETCH/ERASE ile düzenlenir; özellikler paletinde
  merkez, boyut, açık/kapalı, Display locked, Standard scale ve Custom scale vardır.
- **MSPACE / PSPACE:** viewport'un içine çift tıklayınca (ya da `MS`, durum çubuğunda PAPER düğmesi) model
  space viewport içinden düzenlenir; aktif viewport mavi çerçeveyle gösterilir, pan/zoom yalnızca onun
  görünümünü değiştirir. Dışarıya çift tıklamak ya da `PS` kağıda döner. Kilitli viewport'ta zoom kağıda uygulanır.
- **Ölçek:** durum çubuğundaki ölçek düğmesi (1:1 … 1:5000, 2:1 …) aktif ya da seçili viewport'un
  ölçeğini ayarlar; MSPACE'te `ZOOM` → `Scale` → `1/50XP` de 1:50 yapar.
- **PAGESETUP:** kağıt boyutu (ISO A4–A0, ANSI A/B, özel), yön ve kenar boşlukları. **PLOT** layout'ta
  sayfayı 1:1 basar.
- **LAYOUT** (LO): New, Copy, Delete, Rename, Set, `?`; `TILEMODE` ve `CTAB` sistem değişkenleri.
- **Dosya:** layout'lar, sekme sırası, sayfa boyutu, paper space nesneleri ve viewport'lar (ölçek,
  kilit, açık/kapalı) DXF/DWG'den okunur ve yazılır. Layout sekmesi açıkken kaydedilen çizim o sekmede açılır.

## Masaüstü uygulaması (Electron)

```bash
npm run electron   # derleyip masaüstü uygulamasını çalıştırır
npm run dist:win   # Windows kurulum paketi: release/CraftCAD Setup <sürüm>.exe
```

Masaüstü sürümünde yerel Aç/Kaydet pencereleri vardır; açılan DWG/DXF Ctrl+S ile aynı dosyaya
kaydedilir. Dosya yolu komut satırından verilebilir (`CraftCAD.exe çizim.dwg`) ve uygulama tek
örnek çalışır. Kaydedilmemiş değişiklik varsa kapatırken sorar.

**Birden çok çizim:** her çizim kendi sekmesinde açılır (AutoCAD'deki dosya sekmeleri gibi). `+`,
NEW (Ctrl+N) yeni sekme açar; OPEN, son dosyalar ve sürükle-bırak dosyayı yeni sekmede açar (boş, hiç
dokunulmamış bir yeni çizim sekmesi varsa onun yerine). Zaten açık bir dosya tekrar açılırsa o sekmeye
geçilir. Her sekme kendi görünümünü, seçimini, layout sekmesini ve geri alma geçmişini tutar;
kopyala/yapıştır sekmeler arasında çalışır. Sekmedeki ×, orta tık, `CLOSE` ya da Ctrl+F4 sekmeyi
kapatır (kaydedilmemiş değişiklik varsa sorar); sağ tık menüsünde "Close All Other Drawings" vardır.
Ctrl+Tab / Ctrl+Shift+Tab sekmeler arasında geçer (masaüstünde; tarayıcılar bu kısayolu kendileri
kullanır). Sekme değiştirmek, girdi bekleyen komutu iptal eder.

**Son açılan dosyalar:** uygulama menüsünde "Recent Documents" ve dosya sekmelerindeki **Start**
sekmesi son açılan/kaydedilen çizimleri listeler (masaüstünde Windows görev çubuğu atlama listesine
de eklenir). Masaüstünde liste kullanıcı klasöründe tutulur, yeri değişen dosyalar "(not found)"
olarak gösterilir. Tarayıcıda (Chrome/Edge) dosya erişim izni IndexedDB'de saklanır; listeden açarken
tarayıcı izni yeniden sorabilir. Sürükle-bırak ile açılan dosyalar listeye girmez.

### macOS

```bash
npm run dist:mac:dir   # yalnızca CraftCAD.app, ad-hoc imzalı (hızlı): release/mac-arm64/
npm run dist:mac       # dağıtım için dmg + zip (Apple Silicon ve Intel)
```

macOS'ta standart uygulama menüsü (CraftCAD, Edit, View, Window) vardır; Cmd+Q çıkar, metin
alanlarında Cmd+C/V/X/A çalışır. `.dwg` ve `.dxf` dosyaları Finder'da çift tıklayarak, "Birlikte
Aç" ile ya da Dock simgesine sürükleyerek açılır. Pencere kapanınca uygulama Dock'ta kalır; simgeye
tıklamak yeni pencere açar.

Kısayollarda Ctrl yerine ⌘ kullanılır (⌘Z, ⇧⌘Z, ⌘C/V, ⌘S, ⌘1…) ve etiketlerde ⌘ görünür. Klavyedeki
delete tuşu seçili nesneleri siler, ⌘W çizim sekmesini kapatır, Ctrl+Tab ya da ⇧⌘[ / ⇧⌘] (Türkçe Q
klavyede ⇧⌘Ğ / ⇧⌘Ü) sekmeler arasında geçer. F3, F7–F12 için fn tuşuna basılı tutun ya da durum
çubuğundaki düğmeleri kullanın. Keychain'de bir Apple imza sertifikası varsa electron-builder onu
otomatik kullanır; başkalarına dağıtılacak sürüm için Developer ID sertifikası ve notarize gerekir,
yoksa Gatekeeper uygulamayı açmaz.

macOS için isteğe bağlı ODA File Converter kurulum paketi `vendor/oda/` klasörüne konur (`.dmg`).
`vendor/` klasörü git'e eklenmez. Paketi
başkalarına dağıtmadan önce ODA lisans koşullarını kontrol edin. Kurulum dosyası imzasız olduğu
için Windows SmartScreen ilk açılışta uyarı gösterebilir.

## DWG açma ve kaydetme

Windows paketinde `resources/craftcad-dwg.exe` yer alır. Ayrı bir ODA veya AutoCAD kurulumu
gerekmez. [CADCraft](https://github.com/storytold/cadcraft) ile aynı
[craft-dwg](https://github.com/storytold/craft-libs/tree/85856141f16244b6487273426b6b72973bc1225c/crates/dwg)
kütüphanesini kullanan yardımcı işlem, DWG ve DXF arasında yerel dönüşüm yapar.
DWG 2000, 2004, 2007, 2010, 2013 ve 2018 kaydedilebilir. Sürümü seçmek için `-SAVEAS` kullanın.
DXF 2000 doğrudan yazılır. DXF 2018 dışa aktarımı için hâlâ ODA veya AutoCAD gerekir.

Dosya içe aktarılırken desteklenmeyen nesneler atlanabilir veya basitleştirilebilir.
İçe aktarma uyarısı olan yerel DWG'lerde ilk kayıtta `-copy` adı önerilir.
Özellikle özel nesne ve dinamik blok içeren çizimlerde orijinali saklayın.
Rust modülü bulunmayan geliştirme ve macOS kurulumlarında önce şu araçlar aranır.

- **ODA File Converter** (ücretsiz): https://www.opendesign.com/guestfiles/oda_file_converter
  adresinden kurun. `C:\Program Files\ODA\ODAFileConverter*` altında otomatik bulunur; başka bir
  yerdeyse `ODA_FILE_CONVERTER` ortam değişkenine exe yolunu verin.
  macOS'ta `/Applications` ya da `~/Applications` altındaki `ODAFileConverter*.app` (adında sürüm
  numarası olsa da) otomatik bulunur.
- **AutoCAD Core Console** (yedek): AutoCAD kuruluysa `accoreconsole.exe` otomatik kullanılır.
  `ACCORECONSOLE` ortam değişkeniyle de belirtilebilir.

Dönüştürücü yalnızca CraftCAD yerel sunucuyla çalışırken kullanılabilir: geliştirmede `npm run dev`,
derlenmiş sürümde `npm run build` ve ardından `npm run serve` (http://localhost:8080). Statik bir
sunucudan açılırsa DWG seçenekleri pasif görünür. Dönüştürücü varsa DWG açma da onunla yapılır;
yoksa tarayıcıdaki LibreDWG kullanılır.

## Bilinen sınırlar

- Viewport'lar dikdörtgen gösterilir (twist ve dikdörtgen olmayan kırpma uygulanmaz); viewport'a özel
  katman dondurma (VPLAYER) ve annotative ölçekleme yok.
- MULTILEADER yalnızca metin olarak, ACAD_TABLE blok olarak okunuyor; SHX fontları yerine sistem
  fontu kullanılıyor.

## Lisans

GPL-3.0-or-later. DWG desteği GPLv3 lisanslı LibreDWG'yi kullandığı için uygulamanın tamamı GPL
kapsamında dağıtılmalıdır.

## Testler

- `npm run test:perf` Electron'da 300 bin çizgiyle kaydırma, yakınlaştırma, toplu ekleme ve
  karma blok çizimini sınar. `renderMs` CPU süresidir, `intervalMs` kare aralığıdır.
- `npm run test:copy` seçim, kaydırma, COPY ve pano önizlemesini 50 bin çizgi ve bir daireyle
  sınar. Son nesnenin görünürlüğünü, yerleştirmeyi, geri almayı, iptali ve blok taşımayı denetler.
  Daha büyük test için `npm run test:copy -- 200000` kullanın.
- `npm run build:dwg` ardından `npm run test:dwg` altı DWG sürümünde gidiş-dönüşü sınar.
  `npm test` ve `npm run build` sonrasında `npx electron test/dwg-ui.mjs` arayüzden açma ve
  kaydetmeyi bellekte sınar. İsteğe bağlı bir proxy nesneli DWG yolu eklenirse kopya önerisini de denetler.

- `npm test`: Node üzerinde birim ve DXF gidiş-dönüş testleri. `test/fixtures/` klasörüne DXF
  koyarak ya da dosya yolunu argüman olarak vererek çalıştırılır.
- `test/acad-check.ps1`: Üretilen DXF'leri AutoCAD Core Console ile açıp entity sayılarını
  raporlar (AutoCAD kuruluysa).
- `test/ui-shot.mjs`: Çalışan geliştirme sunucusunu ekransız Chromium'da (Playwright) senaryolarla
  sürer ve `test/out/` klasörüne ekran görüntüsü kaydeder.
