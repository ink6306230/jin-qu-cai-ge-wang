# 無敵估歌仔 — 分語言專用曲庫目錄

為避免唔同語言歌曲互相混入，`data/catalog/` 將曲庫按語言完全隔離存放。`server.js` 啟動時會直接讀取呢五個獨立檔案，並強制鎖定該檔案所屬語言（`s.language = lang`）。

| 檔案 | 語言 | 分類規則 |
| :--- | :--- | :--- |
| `yue.json` | 粵語 (Cantopop) | 只收錄**粵語演唱**歌曲。雙語歌手（如張敬軒、王菲、陳奕迅、林憶蓮、莫文蔚、彭羚、鄭中基等）嘅華語作品必須放於 `zh.json`。嚴禁 `(國)`／`(國語)`／簡體內地歌混入。 |
| `zh.json` | 華語 (Mandopop) | 只收錄**國語／華語演唱**歌曲。嚴禁 `(粵)`／`(粵語)`／廣東版混入。 |
| `en.json` | 英語 (English) | 只收錄英語／歐美歌曲，歌名不得含中日韓文字。 |
| `ja.json` | 日語 (J-POP) | 只收錄日語歌曲（包括 K-POP 歌手推出嘅**日文版／日文原創單曲**，例如 BIGBANG《声をきかせて》、TVXQ!《明日は来るから》）。 |
| `ko.json` | 韓語 (K-POP) | 只收錄韓語及 K-POP 英語主打，不得混入日文假名歌曲。 |
| `index.json` | 統計清單 | 由 `scripts/sync-catalog.js` 自動產生，記錄每種語言總數與 T1–T4 難度分佈。 |

## 維護流程

```bash
# 由 data/songs.json 清理並拆分成 5 個獨立檔案
node scripts/sync-catalog.js

# 如果直接修改咗 data/catalog/<lang>.json，用以下指令驗證並同步返 data/songs.json + catalog-meta.json
node scripts/sync-catalog.js --from-dir
node scripts/build-catalog-list.js
node scripts/audit-songs.js
```

## 難度分層標準（Tier 1–4）
- **Tier 1（輕度）**：`popularity >= 78` 且屬於正規主打／代表作（每歌手上限 6 首，天王級 10 首）。
- **Tier 2（中度）**：`popularity >= 60`（熱門單曲／排行榜前列）。
- **Tier 3（重度）**：`popularity >= 44`（正規專輯曲／side track）。
- **Tier 4（印度）**：`popularity < 44`（冷門曲目／深水區）。

> 嚴禁收錄：伴奏／Backing Track、Karaoke、Pure Instrumental、活動宣傳曲（如週年慶祝活動、政府宣傳週年主題曲重複版本）及跨語言撞名外語歌。
