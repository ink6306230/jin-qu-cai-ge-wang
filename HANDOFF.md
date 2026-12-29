# 無敵估歌仔 — Conversation Handoff

> Generated: 2026-12-29 (HKT)  
> Repo: `/home/antigravity/jin-qu-cai-ge-wang-v2`  
> GitHub: `https://github.com/ink6306230/jin-qu-cai-ge-wang` (`main`, HEAD `3a06264`)  
> Live URL: `https://jinqu-quiz.cloud.run` (`https://jin-qu-cai-ge-wang-332879909499.asia-south1.run.app`)  
> Cloud Run: Project `lunar-truck-04flp` / Region `asia-south1` / Service `jin-qu-cai-ge-wang` / Revision **`jin-qu-cai-ge-wang-00083-mmx`** (100% traffic)  
> Database: Firestore Enterprise `jinqu-quiz-db` (backend REST via `firestore-store.js`)

---

## 1. Current Production State

- **Tech Stack**: Zero-dependency Node.js 22 HTTP server (`server.js`), vanilla HTML/CSS/JS frontend (`public/index.html`, `public/app.js`, `public/styles.css`).
- **Frontend Cache Versions**:
  - `styles.css?v=20261227a` (Spotify `DESIGN.md` redesign)
  - `app.js?v=20261224at`
- **Design System**: [`DESIGN.md`](DESIGN.md) installed from `VoltAgent/awesome-design-md` (**Spotify** design system: `#121212` / `#181818` / `#1f1f1f` / `#252525` surface ladder, `#1ed760` singular green accent, 500px/9999px pill & 50% circle geometry, heavy dark shadows, inset input borders, `prefers-reduced-motion` & `forced-colors` support).
- **Working Tree Note**: `scripts/audit-tier1.js` is deleted locally (unstaged); `data/rooms.json` is runtime-only and must never be committed.

---

## 2. Three Isolated Music Catalogs

| Mode (`play`) | Authoritative Directory | Rules & Structure | Current Size |
| :--- | :--- | :--- | :--- |
| **估歌名 (`title`)** | `data/catalog/{yue,zh,en,ja,ko}.json` + `data/catalog/decades/{1990s,2000s,2010s,2020s}/` + `data/songs.json` | 5-tier system (`maxPop 95/90/75/70`: T1 1–10, T2 11–20, T3 1–10, T4 11–25, T5 26+). `TIER_MIX`: 輕度 100% T1, 中度 70% T2 + 30% T1, 重度 75% T3 + 25% T4, 印度 60% T5 + 40% T4. | **33,864 tracks** (`T1: 2,126 / T2: 3,806 / T3: 3,297 / T4: 4,910 / T5: 19,725`) |
| **估歌手 (`artist`)** | `data/catalog/guess-artist/{yue,zh,en,ja,ko}.json` + `index.json` | Independent 5-tier artist-rank system (NOT bound to 估歌名 `maxPop` cutoffs): prioritizes distinct artist count (`Top 100 1–34 → T1`, `Top 200 34–70 → T2`, `Any Top 100 1–34 → T3`, `Any Top 200 34–70 → T4`, `70+ → T5`). Excludes cover tracks, seeks to vocal segment (~8s), and enforces **same-gender vocal distractors** via `data/artist-gender.json` (350+ artists tagged `F`/`M`/`X`). | **1,923 distinct artists / 33,952 tracks** (`yue 194, zh 460, en 438, ja 455, ko 376`) |
| **🎤 歌手專場 (`artist_focus`)** | `data/catalog/artists/{zh_yue,en,ja,ko}.json` + `index.json` | Qualifying threshold: `maxPop > 75` & `≥ 20` unique tracks. **Chinese (`yue` + `zh`) merged** into `zh_yue`; `en`/`ja`/`ko` independent. **Single unified tier pool** (no difficulty tiering), **20–250 tracks/artist**, 100% same-artist distractors. Works in both Solo and 多人圍爐. | **492 artists / 38,117 tracks** (`zh_yue: 150位/8,878首`, `en: 88位/11,213首`, `ja: 124位/5,542首`, `ko: 130位/12,484首`; 130 artists ≥ 100 tracks) |

---

## 3. Key Completed Features & Fixes (Recent Milestones)

1. **Preview Reliability & Playback Stability** (`caf7830`, `001b6d6`, `25354ce`, `e0b4167`):
   - **Single-flight `inFlightPreviews`** deduplicates concurrent requests per song across multiplayer rooms & prefetch.
   - **Apple Music 429 circuit breaker (`appleBackoffUntil`)** + 1 regional search per query (halved iTunes API rate), switching cleanly to Deezer during 45s cooldown.
   - **`ARTIST_ALIAS_MAP` + native-script exact-title fallback** in `isMatch()` so Deezer's English artist names (`Eason Chan`, `Jay Chou`, `Kenshi Yonezu`, etc.) match CJK/JP/KR tracks.
   - **QQ Music runtime fallback** upgraded from dead `client_search_cp` (HTTP 500) to `POST https://u.y.qq.com/cgi-bin/musicu.fcg` (`DoSearchForQQMusicDesktop` + `CgiGetVkey`).
   - **Swap pre-verification**: `/api/solo/swap` and MP `swap` test up to 3 candidates server-side to land on a playable song.
   - **Strict playback-gated timer**: `playClip()` waits until `!audio.paused && readyState >= 2 && audio.currentTime > posBefore + 0.05` before calling `act('begin')`; failed audio loads never start or time out the round.
   - **3+ load-failure stall fix**: auto-swap retries raised to 5 (350ms pacing), auto-opens `#audioHelp` with visible `免費換一首` / `跳過開估` controls on exhaustion, and resets retry count on manual swap.
2. **Catalog Purity & Expansion** (`34c79e0`, `e0b4167`, `25354ce`, `caf7830`, `1c28c65`, `c5670b5`, `ffd1395`, `bf24755`):
   - Expanded main catalog via Deezer (+528 + 9 verified official Japanese titles) and QQ Music (+488, HK Traditional Chinese via temporary `opencc-js`).
   - Cleaned 30 Mandarin songs out of `yue.json` → `zh.json`; removed 4 approved 彭羚 dupes; removed 15 KARA/Red Velvet non-K-POP artist-name collisions; restored 2 real BIGBANG 2026 tracks (`기립 (GiiiRIP)`, `BiiiG`); converted J-POP romaji artists/titles to official Kana/Kanji.
   - Built & deep-expanded `data/catalog/artists/` (+13,073 tracks via Deezer discographies) and `data/catalog/guess-artist/` (+34 new artists).
3. **Multiplayer (`多人圍爐`) & Core Gameplay** (earlier in session):
   - Roomless client-side Solo engine (`soloMode`) + separate Multiplayer (`多人圍爐`, Classic & Buzzer `100→120→140` cap 3, host-only settings, 6s auto-advance + 3s pre-play countdown = 9s preload, stay-in-room rematch, mid-game join/rejoin, IP+`cid` duplicate guard).
   - 3s start loading screen + 1.5s post-loader & post-manual-next delay.
   - High-contrast P0 + P2 right/wrong/timeout reveal feedback, confetti, and in-game `🚩 報錯` button.
4. **UI/UX Redesign (`3a06264`)**:
   - Full Spotify `DESIGN.md` visual overhaul while preserving desktop 2-column home bottom alignment, desktop full `下一首` visibility on reveal, and mobile 2×4 full-screen answer cards with safe-area browser bar breathing room.

---

## 4. Non-Negotiable User Rules & Constraints

- **Language**: Reply concisely in **Cantonese / Traditional Chinese** with clickable `file://` links.
- **Zero Unapproved Deletions**: Never delete songs from catalogs without explicit user approval (`如果有歌多左出黎 通知我先 得我批準再刪`).
- **Deploy Protocol**: Always deploy via `bash scripts/deploy.sh` (never `gcloud services enable`); always bump `?v=` in `public/index.html` whenever `public/app.js` or `public/styles.css` changes; respect user requests like `唔好更新cloud 住` before pushing/deploying.
- **Naming Convention**: Multiplayer is **`多人圍爐` / `圍爐房` / `開始圍爐` / `圍爐規則`**; props/tools (`fifty`/`extra`/`double`) are Survival-only (`生存模式`) in Solo and removed from Multiplayer.
- **Catalog Sync Scripts**:
  - Main catalog & decades: `node scripts/build-tier5-decades.js`
  - Artist Mode (`歌手專場`): `node scripts/build-artist-mode.js` / `node scripts/expand-artist-mode-deep.js`
  - Guess-Artist (`估歌手`): `node scripts/build-guess-artist.js` / `node scripts/expand-guess-artist.js`
- **Never commit**: `data/rooms.json` or test leaderboard entries.

---

## 5. Suggested Next Steps (If User Requests)

- Review the live Spotify `DESIGN.md` redesign on mobile & desktop (`https://jinqu-quiz.cloud.run`) and fine-tune spacing, contrast, or card typography based on user screenshots/feedback.
- Optionally expand Cantonese (`yue`) distinct artist count in `data/catalog/guess-artist/` (currently 194 artists vs 376–460 in other languages) or J-POP discography depth in `data/catalog/artists/` (currently avg 44.7 tracks/artist).
- Review any user-submitted `🚩 報錯` reports stored in Firestore/local report log for automated catalog cleanup.
