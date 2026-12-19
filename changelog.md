---------------------------------------------------------
Rev. ID    : 25
Version    : 0.6.5
Rev. Date  : 19.12.2026
Rev. Time  : 10:12:13
Rev. Prompt: Büyük bir çizimin seçilip kopyalanması sırasında FPS çok düşük.

Rev. Report: (
- Büyük seçimlerin vurgusu ve COPY, MOVE, PASTECLIP, PASTEBLOCK önizlemeleri önbellekten kaydırılır. COPY ve MOVE önizlemesinde 2.000 nesne sınırı kaldırıldı. Yerleştirme özgün vektörlerle yapılır.
- Nesne yakalama ve seçim için blok içindeki uzak çizgilerin geometrisi yeniden üretilmez. Şerit menü aynı seçimi bir kez okur.
- Windows Electron testi 50.001 nesnede seçili kaydırma ve yapıştırma önizlemesini, son nesnenin görünürlüğünü, geri almayı ve iptali denetler.
)
---------------------------------------------------------
Rev. ID    : 24
Version    : 0.6.4
Rev. Date  : 19.12.2026
Rev. Time  : 09:46:59
Rev. Prompt: Windows'ta kaydırma ve yakınlaştırmayı hızlandır, DWG açma ve kaydetme için CADCraft'ı incele.

Rev. Report: (
- Windows paketi DWG 2000–2018 açma ve kaydetme için Rust ile derlenen craft-dwg modülünü içerir. ODA veya AutoCAD kurulumu gerekmez. DXF 2018 dışa aktarımı harici dönüştürücü kullanmaya devam eder.
- DWG içe aktarma uyarısı varsa ilk yerel kayıtta kopya adı önerilir.
- Kaydırma sırasında Canvas yalnızca gerekli nesneleri işler. Düz çizgilerden oluşan çizimlerde yakınlaştırma WebGL tamponunu yeniden oluşturmaz.
- Toplu işlemlerde değişiklikler nesne kimliğine göre indekslenir. Geri alma sırası korunur.
- Windows Electron ekran dışı testi, 300 bin düz çizgide medyan kare aralığı 33,3 ms → 16,7 ms. Altı DWG sürümünde gidiş-dönüş ve kısmi içe aktarmada kopya önerisi sınandı.
)
---------------------------------------------------------
Rev. ID    : 23
Version    : 0.6.3
Rev. Date  : 10.12.2026
Rev. Time  : 20:22:29
Rev. Prompt: Evet, Aşama 3

Rev. Report: (
- Server (macOS): ODA File Converter /Applications ve ~/Applications altında aranır; adında sürüm olan paketler ("ODAFileConverter 26.1.app") de bulunur, çalıştırılabilir dosya Info.plist'teki CFBundleExecutable'dan, okunamazsa Contents/MacOS içindeki ad eşleşmesinden alınır
- Docs: README'de macOS'ta ODA'nın nerede arandığı
- Test: npm test temiz; ~/Applications altında sahte ODA paketiyle bulma ve DXF→DWG dönüştürme zinciri (spawn, çıktı okuma) Mac'te uçtan uca doğrulandı, Info.plist olmadan yedek yol da doğrulandı. Gerçek ODA ile test edilemedi: opendesign.com'daki macOS indirme bağlantılarının dördü de 404 dönüyor (Windows/Linux çalışıyor)
)
---------------------------------------------------------
Rev. ID    : 22
Version    : 0.6.2
Rev. Date  : 10.12.2026
Rev. Time  : 20:19:01
Rev. Prompt: Evet, Aşama 2

Rev. Report: (
- Client (macOS): delete tuşu (Backspace) seçili nesneleri siler; komut yazarken harf silmeye devam eder. Windows'ta davranış değişmedi
- Client (macOS): ⌘W çizim sekmesini kapatır, ⇧⌘[ / ⇧⌘] sekmeler arasında geçer (fiziksel tuş; Türkçe Q'da Ğ/Ü), Ctrl+Tab da çalışır; ⇧⌘Z REDO
- Client (macOS): Metin editöründe ⌘B/I/U ve ⌘Enter, metin dialoglarında ⌘Enter
- Client (macOS): Tooltip ve etiketlerde Ctrl yerine ⌘ (⌘S, ⇧⌘S, ⌘1, ⌘B…); HELP Mac kısayollarını ve F tuşları için fn notunu gösterir
- Client: src/app/platform.ts — isMac, modKey, keyLabel yardımcıları
- Desktop (macOS): Kaydedilmemiş değişiklik sorusu "Close the window and discard them?" (pencere kapanır, uygulama açık kalır)
- Test: npm test ve typecheck temiz; paketlenmiş .app'te delete ile silme, ⌘Z / ⇧⌘Z, komut satırında Backspace, ⌘N, Ctrl+Tab, ⌘W, "Save (⌘S)" tooltip'i ve yeni uyarı metni doğrulandı. ⇧⌘[ ] Türkçe klavye düzeni nedeniyle otomatik test edilemedi
)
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
