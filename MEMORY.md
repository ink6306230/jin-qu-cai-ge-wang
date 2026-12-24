# 無敵估歌仔 — Project Memory (`MEMORY.md`)

> Last archived: **2026-12-24 (Hong Kong Time)**
> Latest commit: **`a191947`**
> Latest live Cloud Run revision: **`jin-qu-cai-ge-wang-00051-88w`**

---

## 1. Project & Deployment Info

- **Repo path**: `/home/antigravity/jin-qu-cai-ge-wang-v2`
- **GitHub**: `https://github.com/ink6306230/jin-qu-cai-ge-wang` (branch `main`)
- **Stack**: Zero-dependency Node.js 22 backend (`server.js`) + vanilla HTML/CSS/JS frontend (`public/`).
- **GCP Project**: `lunar-truck-04flp` (`asia-south1`)
- **Cloud Run Service**: `jin-qu-cai-ge-wang`
- **Live URLs**:
  - Custom: `https://jinqu-quiz.cloud.run`
  - Default: `https://jin-qu-cai-ge-wang-332879909499.asia-south1.run.app`
- **Database**: Firestore Enterprise DB `jinqu-quiz-db` (backend REST via `firestore-store.js`).
- **Live Asset Versions** (in `public/index.html`):
  - `styles.css?v=20261224o`
  - `app.js?v=20261224y`

### Mandatory Operational Rules
- Always deploy via `bash scripts/deploy.sh` (`--max=1 --no-cpu-boost --no-build --base-image=nodejs22 --run-upload`).
- Never run `gcloud services enable`.
- Always bump `?v=` cache-bust tags in `public/index.html` whenever editing `public/styles.css` or `public/app.js`.
- Never commit untracked `data/rooms.json` or test entries in `data/leaderboard.json`.
- Naming convention: multiplayer is **`多人圍爐` / `圍爐房` / `開始圍爐` / `圍爐規則`** (not `好友對戰` / `對戰房`).

---

## 2. Current Architecture & Game Rules

### Song Catalog (`data/catalog/`)
- Total: **32,845 tracks** (0 audit warnings), isolated by language directory:
  - `data/catalog/yue.json`: **4,592**
  - `data/catalog/zh.json`: **5,142**
  - `data/catalog/en.json`: **6,344**
  - `data/catalog/ja.json`: **7,882**
  - `data/catalog/ko.json`: **8,885**
- Index & docs: `data/catalog/index.json`, `data/catalog/README.md`, synced via `scripts/sync-catalog.js`.
- `server.js` loads directly from `data/catalog/*.json` and locks `s.language = lang`.
- `cleanOptionTitle()` strips nested drama/movie/theme/promo/anniversary/version/feat. annotations from answer labels.
- `isMatch()` blocks cross-language `(國語)` / `(粵語)` preview matches.
- 李克勤《我不會唱歌》(`id: 7020`) pinned to Cantonese `itunesTrackId: 1443318180`.
- Multi-language selection (`languages` array, backwards-compatible with `language`) enforces **strictly even per-language quotas** via `pickForLang()` (`maxDiff <= 1`).
- `similar()` performs case-insensitive `normTitleKey` / `normArtistKey` deduplication and matches distractors by same language & close tier.

### Game Modes
- **Solo (roomless client-side engine)**:
  - Modes: `classic` (經典模式), `buzzer` (⚡ 搶答模式), `survival` (❤️ 生存模式), `challenge` (🔥 闖關模式).
  - Power-up tools (`fifty` / `extra` / `double`) are restricted strictly to **`mode === 'survival'`**.
  - After manual `#next` (or `Enter`), solo waits **1.5s** (`countdownUntil = Date.now() + 1500`) before auto-playing next song.
  - Per-device recent-song dedup via `localStorage.gq_cid`.
  - Cloud leaderboard upload awaited on final score submission (`/api/solo/score`, 4s timeout) with `#cloudUploadStatus` retry UI and `keepalive: true`.
- **Multiplayer (`多人圍爐`)**:
  - Modes **only**: **`classic` (經典模式)** and **`buzzer` (⚡ 搶答模式)**. `survival` and `challenge` are removed from UI and clamped server-side on both `POST /api/rooms` and `action === 'settings'`.
  - **Host-only settings**: Only `room.hostId` can modify settings (`403: 只有房主可以改設定` for guests); guests see read-only grid.
  - **No flicker**: `refresh()` uses `lobbySig()` / `lastLobbySig` so idle 1s polling never destroys `#hostSettings` DOM or drops clicks.
  - **No manual next**: `#next` button removed and `Enter` disabled in multiplayer; server rejects early `advance` with `400: 多人模式只會 6 秒後自動下一首`.
  - **6s auto-advance**: `revealUntil = Date.now() + 6000` in `reveal()` (counted from reveal trigger: someone buzz-wins in `buzzer`, or everyone answers / all wrong / timeout).
  - Dedicated widescreen `.mp-lobby` with room code hero, pulsing online pill, player avatar cards, ready bar, home-matched `.layer-card` settings, dual-range year slider (`.dual-slider`).

### Buzzer Mode (`mode: 'buzzer'`, 搶答模式)
- First player to pick the **correct** answer immediately triggers `reveal(room)` and wins the round.
- Wrong answers lock only that player; others can keep guessing until someone gets it right, everyone answers, or time runs out.
- **Scoring system (consecutive buzz-win streak bonus, capped at 3)**:
  - 1st buzz win: **`100` pts** (base)
  - 2nd consecutive buzz win: **`120` pts** (`+20`, 1.2×)
  - 3rd+ consecutive buzz win: **`140` pts** (`+40`, 1.4× **cap**)
  - Missing a round / someone else winning resets `streak = 0` in `reveal()`.
  - No speed/final double multiplier added (keeps comeback math tight: 3 consecutive wins = `360` pts, only `+60` above 3 single wins so trailing players can still catch up once the streak is broken).
- Ranked primarily by **`totalScore`**, tie-broken by `buzzWins` desc → faster average response time → `correct` desc.

### Start Preload Loading Screen
- `showStartLoader()` + `preloadFirstRound()` in `public/app.js`, `.start-loader` in `public/styles.css`.
- Runs a smooth **~3s (`0% → 100%`)** progress screen after clicking Start (both solo & multiplayer host start) while prefetching round 0 preview API, warming `audio.load()`, and auto-swapping round 0 behind the scenes if no preview is found.

### UI / UX Decisions
- **Home page desktop alignment**: `.step-layout` uses `align-items: stretch` and `.step-right > .layer-3` uses `flex: 1 1 auto` so the bottom of **`03 答題設定`** aligns exactly with the left **`多人圍爐`** card (`> 900px`). Mobile stays natural single-column height.
- **Reveal feedback**: **P0 + P2 only (explicitly NO P1)**:
  - P0: ambient green/red/amber vignette, disc ring color shift, dim unselected wrong options, `✓`/`✕` badges, result pill banner.
  - P2: confetti burst on streak ≥ 3 / final round, survival heart-loss animation.
- **Persistence**: `localStorage.gq_settings` and `localStorage.gq_name` restored on home load.
- **1-tap song reporting**: `🚩 報錯` button → `POST /api/report` (`GET /api/reports`); `wrong_audio` invalidates `previewCache`.
- **Desktop & mobile game layout**: Large 2×4 option buttons (`clamp(86px, 12.2vh, 132px)`), compact `.is-reveal` so the full next action fits on screen with safe border bleeding.

---

## 3. Chronological Commit History (Key Milestones)

| Commit | Summary |
| :--- | :--- |
| `a51b2de` | True roomless client-side solo mode without affecting multiplayer |
| `414360c` | Debug solo engine, per-device `gq_cid` dedup, tier-aware swap, fix 3 yue/zh tags |
| `2e27925` | Wait 1.5s before auto-playing next song after manual next in solo mode |
| `8892043` | Fix fast-click audio race (`playGen`), restrict tools to survival mode, await cloud upload |
| `4dfc3e8` | Clean 60 misplaced Mandarin songs and 23 junk tracks from Cantonese catalog |
| `708d0bb` | Case-insensitive option dedup; remove 113 Mandarin + 46 junk tracks from `yue` |
| `2cc6cdd` | P0+P2 reveal feedback (no P1) and `localStorage` settings persistence |
| `9ba4979` | Tier rebalance v2 (chart hits for KO/JA/etc.) and strip promo/theme annotations |
| `97813e7` | Restore large PC layout, fix zh/yue leaks & cross-lang previews, add `🚩 報錯` |
| `7bbcece` | Multi-select song languages & full host settings (incl. 02–03) in MP lobby |
| `4635b60` | Dedicated `.mp-lobby` multiplayer room UI |
| `97c3aea` | Simplify MP lobby settings to match home page with generous spacing |
| `9de84a4` | Full widescreen MP lobby, 6-column lang bar (`5 langs + 全選`), fix `.l3-grid` overflow |
| `41a6245` | Dual year slider in MP lobby & strictly even multi-language quotas |
| `0cbabd0` | Isolated `data/catalog/*.json`, fix 21 ko→ja / 14 junk / 5 dups, rename to `多人圍爐` |
| `faf7017` | Add `搶答模式` (`mode: 'buzzer'`) & fix latent undeclared `MODES` `ReferenceError` |
| `8bbc9da` | Buzzer streak scoring (`100→150→200`, cap 3) & 3s preload loading screen (`0%→100%`) |
| `f55d0a2` | Remove `survival` and `challenge` modes from multiplayer (`多人圍爐`) |
| `d9060f8` | Align home `03 答題設定` card bottom with left `多人圍爐` card bottom on desktop |
| `a191947` | Fix MP lobby flicker via `lobbySig()`, remove manual next in MP, enforce 6s auto-advance |

---

## 4. Key Gotchas / Past Bugs Resolved
- `MODES` was undeclared in `server.js` (caused `ReferenceError` in `/api/solo/score`) → now declared: `const MODES = ['classic', 'buzzer', 'survival', 'challenge'];`.
- `data/songs.json` became bloated when pretty-printed → keep compact and synced via `scripts/sync-catalog.js`; runtime loads from `data/catalog/*.json`.
- `cache.delete(s.id)` in `/api/report` → fixed to `previewCache.delete(s.id)`.
- `body.in-game main` padding override sat after `@media (min-width: 1024px)` → moved above `@media`.
- `.lang-bar` overflowed after adding `全選` → changed to `repeat(6, minmax(0, 1fr))`.
- MP `refresh()` unconditionally re-rendered `#room` every 1s in lobby → fixed with `lobbySig()` / `lastLobbySig`.
