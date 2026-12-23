# 無敵估歌仔（獨立重寫版）

猜歌遊戲。呢個 repo 係按規格**重新寫**嘅獨立版本，
唔係 Muse 空間入面嗰份原始碼，歌庫亦唔同。

## 點行

需要 Node.js 18+。零依賴，唔使 `npm install`：

```bash
npm start
# 或者
node server.js
```

開 http://localhost:3000 就玩得。改 port：

```bash
PORT=8080 node server.js
```

## 點部署

任何可以行 Node 嘅地方都得：

- 自己部機 / VPS：`PORT=3000 node server.js`，前面加 nginx 反向代理。
- Render / Railway / Fly.io 等：start command 用 `npm start`，平台會俾 `PORT` 環境變數。
- 注意：房間狀態放喺記憶體，server 重啟房間會消失；排行榜存 `data/leaderboard.json`，
  部署平台如果檔案系統唔持久，排行榜會重置。

## 架構

```
server.js          Node http server：靜態檔案 + JSON API + 遊戲邏輯
public/index.html  首頁（設定全部攤開）
public/styles.css  手機優先樣式，答案 4/6/8 個一頁顯示
public/app.js      前端邏輯，1 秒 polling 同步房間狀態
data/songs.json    seed 歌庫
data/leaderboard.json  排行榜（自動產生）
scripts/populate.js    用 Apple iTunes Search 公開 API 擴充歌庫
scripts/smoke-test.js  煙霧測試
```

API 主要 endpoint：

- `GET /api/stats`、`GET /api/count`、`GET /api/leaderboard`
- `POST /api/rooms` 開房（單人 `solo:true`，唔填名都得；多人一定要填名）
- `POST /api/rooms/:code/join|ready|settings|start|preview|begin|answer|tool|swap|skip|advance|quit|leave`

## 玩法

- 歌曲語言單選：英語、粵語、華語、J-POP、K-POP。
  J-POP 用原文（平假名／片假名／漢字），K-POP 用韓文，知名團隊韓文（英文）名。
- 模式：經典、生存（3 條命，最多 20 題）、闖關（3 關 × 5 題，每關答啱 3 題過關）。
- 玩法：估歌名（選項只出歌名）／估歌手（選項只出歌手）。
- 難度四級：輕度（大熱主打）／中度（預設）／重度／印度（side track）。
  揀咗邊級就出嗰級或以下；「熱門」風格／熱門合集只出輕度。
- 音樂風格同主題合集分開揀；合集每語言都有
  （港劇主題曲、日本動畫、日本經典日劇、K-POP Hits、韓劇 OST 等，視乎歌庫有咩）。
- 估開頭 3/5/8 秒（預設 5）／估副歌 10/15/20 秒（預設 10，盡量有歌詞段）。
  開估播 8 秒自動下一首，可提早撳。
- 年代 1990–2026，答案 4/6/8 個（預設 8），假答案同語言、同種類、年代近似；
  同局唔重複，近期出過嘅歌降權。
- 未播唔計時、選項鎖定；加分拆帳（基本＋速度＋連擊，倍率／折扣寫明）。
- 道具：刪錯一半、加時 5 秒、雙倍分，每局各一次。
- 多人最多 20 人：房間碼、房主徽章、準備狀態、只有房主開始／改設定、
  房主離開自動轉移、全員離開房間解散、每題即時結算（啱錯／秒數／揀咗咩／排名）、
  連中形容詞 Excellent／Godlike／Legendary／橄欖firm／大癲。
- 單人可提早離開／結束：結算計分入排行榜，或者唔計分離開。
- 音量鍵：靜音、slider、＋／−、百分比，PC 同手機都有，設定會記住。
- 試聽來源隨機 Apple Music／Deezer／QQ Music，歌下面只留平台名。
  播唔到唔會自動彈 popup，「播唔到？」收埋喺固定位置，撳先展開，可免費換歌／跳過。

## 歌庫

Seed 歌庫 `data/songs.json` 有 **206 首**真歌（1990–2026，五種語言），
同正式空間嘅 36,522 首唔同，唔好期望一樣多。

擴充歌庫（用 Apple iTunes Search 公開 API，按歌手名單入歌，自動分語言同 tier，
每語言上限 10,000 首）：

```bash
node scripts/populate.js              # 全部語言
node scripts/populate.js --lang yue   # 只擴充粵語
node scripts/populate.js --limit 5000 # 每語言上限改 5000
```

想加歌手：改 `scripts/populate.js` 入面嘅 `ARTISTS` 名單。
想手加歌：直接編輯 `data/songs.json`，格式：

```json
{"id": 999, "title": "歌名", "artist": "歌手", "year": 2020,
 "language": "yue", "tier": 1, "genre": "pop",
 "collection": "港劇主題曲", "search": "歌手 歌名"}
```

`language`：`en|yue|zh|ja|ko`；`tier`：1 輕度、2 中度、3 重度、4 印度；
`search` 係試聽搜尋關鍵字。

## 測試

```bash
npm test
```

Smoke test 會起 server，驗證首頁、開房、入房、非房主唔可以開始、
未播唔可以作答、答題、全員答完即時結算、下一題、結束結算、排行榜。

## 已知限制

- 房間狀態 in-memory，server 重啟會消失；唔適合多機部署（要改 Redis 之類）。
- 試聽係公開平台嘅節錄，唔係全首歌；「估開頭」播嘅係試聽片段開頭，
  唔保證係歌曲真正 0:00；「估副歌」會跳去片段中段，盡量有歌詞，
  但平台冇公佈副歌時間，個別歌可能有短間奏。
- QQ Music 試聽接口唔穩定，攞唔到會自動轉 Apple Music／Deezer。
- Seed 歌庫細，某啲語言×風格×合集組合可能唔夠題，首頁會警告；
  跑 populate 擴充之後會好啲。
- 分級按歌手熱門歌排名等熱度指標；公開平台冇下載數同每月收聽數，冇扮有。
- 冇登入系統，排行榜名自己填，冇防作弊。
