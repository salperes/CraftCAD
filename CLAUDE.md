# CraftCAD

Web-based 2D CAD with AutoCAD-style commands, DXF read/write and DWG read/write (via a local converter).

**Mevcut Versiyon:** 0.6.5 (Rev. ID 25)

## Versioning and changelog

Follows `../../MSS/mds/versioning.md`:

- Version format `MAJOR.MINOR.Version`; the third part is a counter that increases by 1 on every code change and restarts at 0 on a MINOR bump.
- Every code change: run tests → prepend an entry to `changelog.md` (Rev. ID +1, Version, Rev. Date `DD.MM.YYYY`, Rev. Time local `HH:MM:SS`, Rev. Prompt, Rev. Report) → bump `"version"` in `package.json` → update the "Mevcut Versiyon" line above → commit. Push only when the user asks.
- `changelog.md` keeps at most 11 entries; beyond that the oldest 10 move to `archives/changelog_{START}-{END}.md` (newest first). Existing entries are never edited.
- The version is shown in the title bar and in About CraftCAD (application menu, `ABOUT` command); `/api/health` returns it.

## Commands

```bash
npm run dev      # dev server + DWG conversion API
npm run build    # typecheck + production build to dist/
npm run serve    # dist/ + conversion API on http://localhost:8080
npm test         # Node unit + DXF round-trip tests
npm run electron # build + run the desktop app (unset ELECTRON_RUN_AS_NODE when launched from VS Code)
npm run dist:win # Windows installer (NSIS) in release/
npm run dist:mac:dir # macOS CraftCAD.app (ad-hoc signed, fast) in release/mac-arm64/
npm run dist:mac # macOS dmg + zip (arm64 + x64), signed with the keychain identity
```

UI checks: `test/ui-shot.mjs`, `test/perf.mjs`, `test/otrack.mjs`, `test/gridsnap.mjs`, `test/layout.mjs`, `test/dwgsave.mjs`, `test/clipboard.mjs`, `test/saveas.mjs`, `test/recent.mjs`, `test/navperf.mjs` (pan/zoom smoothness), `test/tabs.mjs` (document tabs) drive the running dev server with Playwright (headless Chromium). `test/acad-check.ps1` validates DXF/DWG output with AutoCAD Core Console when installed.

## Layout

- `src/core/` geometry, entities, drawing database, modify algorithms, MTEXT parsing
- `src/io/` DXF reader/writer, DWG import (`dwg.ts`), conversion API client (`convert.ts`), recent documents (`recent.ts`), MSS Portal embedding bridge (`portal.ts`)
- `src/app/` editor (prompts, snapping, OTRACK, grips), commands, preferences
- `src/view/` Canvas 2D renderer and WebGL layer
- `src/ui/` ribbon, command line, dialogs, palettes, contextual tabs
- `native/dwg/` Rust DWG bridge (craft-dwg), built with npm run build:dwg and bundled on Windows
- `server/` local conversion (Rust, optional ODA / AutoCAD Core Console) and production server
- `electron/` desktop app main process and preload bridge; `vendor/oda/` ODA installers (git-ignored, bundled into the installer)

`test/fixtures/` holds local sample drawings (Autodesk samples, user files) and is git-ignored.
