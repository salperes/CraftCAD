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
