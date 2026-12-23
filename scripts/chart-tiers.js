'use strict';
/* 按各語言本地主流榜單重新校準四級難度（Tier 1–4）：
   - ja (J-POP): Billboard Japan Hot 100 / LINE Music / Rakuten Music / Oricon
   - ko (K-POP): iChart（Melon / Genie / FLO / Bugs / Circle Chart）
   - yue (粵語): 叱咤903 / RTHK 中文歌曲龍虎榜 / TVB / Spotify HK / KKBOX HK
   - zh (華語): KKBOX 華語榜 / Hit FM 年度百首 / Billboard Taiwan
   - en (英語): Billboard Hot 100 / UK Official Singles Chart / Spotify Global

   Tier 1 (輕度): 本地榜單冠軍／年度 Top／國民神曲
   Tier 2 (中度): 曾打入主流榜單前列／知名主打
   Tier 3 (重度): 歌手知名但較少上榜／Album B-side
   Tier 4 (印度): 冷門 side track／深水區 */

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const songs = JSON.parse(fs.readFileSync(FILE, 'utf8'));

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]|（[^）]*）|【[^】]*】/g, '')
    .replace(/[\s\-_.'’"“”`!?！？,，、。・:：;；/／&＆×x＋+]+/g, '')
    .trim();
}

// Local chart Tier 1 signature hits (title patterns normalized via norm())
const CHART_T1 = {
  // J-POP: Billboard Japan Hot 100 / LINE Music / Rakuten Music / Oricon
  ja: [
    // Mrs. GREEN APPLE
    'ライラック', 'lilac', 'ダーリン', 'darling', 'クスシキ', 'kusushiki',
    'ケセラセラ', 'queserasera', 'ビターバカンス', 'bittervacances',
    'soranji', '青と夏', 'aotonatsu', '点描の唄', 'インフェルノ', 'ダンスホール',
    // 米津玄師 / Kenshi Yonezu
    'lemon', 'irisout', 'plazma', 'kickback', 'bowandarrow', 'loser',
    'ピースサイン', 'peacesign', '打上花火', 'uchiagehanabi', '馬と鹿', 'umatoshika',
    '感電', 'kanden', 'flamingo', 'orion', '死神', 'shinigami', 'janedoe', '灰色と青',
    'haiirotoao', '春雷', 'shunrai', 'm87',
    // YOASOBI
    'アイドル', 'idol', '夜に駆ける', '怪物', '祝福', '群青', '勇者',
    'ハルジオン', 'もう少しだけ', '三原色', '大正浪漫', '優しい彗星', 'アンコール',
    'あの夢をなぞって', 'セブンティーン', 'アドベンチャー', 'heartbeat',
    // Official髭男dism
    'pretender', 'subtitle', 'crybaby', 'ミックスナッツ', 'ilove', '宿命',
    'yesterday', '115万キロのフィルム', 'ノーダウト', 'standbyyou', 'tattoo',
    // Ado
    'うっせぇわ', '新時代', '踊', '唱', '私は最強', 'ギラギラ', '逆光', '阿修羅ちゃん',
    'ウタカタララバイ', 'クラクラ', 'レディメイド',
    // Vaundy
    '怪獣の花唄', '踊り子', '不可幸力', '東京フラッシュ', 'napori', 'タイムパラドックス',
    'chainsawblood', '恋風邪にのせて', '世界の秘密',
    // 星野源 / Gen Hoshino
    '恋', 'koi', '喜劇', 'comedy', 'sun', 'ドラえもん', 'doraemon', 'アイデア', 'idea',
    '不思議', 'fushigi', 'popvirus', 'weekend',
    // 宇多田ヒカル / Hikaru Utada
    'firstlove', 'automatic', 'onelastkiss', 'beautifulworld', 'pinkblood',
    'sakuraドロップス', 'sakuranagashi', 'flavoroflife', 'prisoneroflove', 'passion',
    // LiSA / Aimer / SPYAIR / KANA-BOON / FLOW / Eve / Creepy Nuts
    '紅蓮華', '炎', '明け星', 'catchthemoment', 'unlasting', 'adamas', 'crossingfield',
    '残響散歌', 'カタオモイ', '蝶々結び', 'refrain', 'brave', 'starringchild',
    'イマジネーション', '現状ディストラクション', 'サムライハート', 'オレンジ',
    'シルエット', 'ないものねだり', 'go', 'sign', 'colors',
    '廻廻奇譚', 'ドラマツルギー', 'お気に召すまま', 'いのちの食べ方',
    'blingbangbangborn', 'オトノケ', 'otonoke', 'のびしろ', 'よふかしのうた',
    // 優里 / Yuuri
    'ドライフラワー', 'driedflower', 'ベテルギウス', 'betelgeuse', 'レオ', 'leo',
    'シャッター', 'shutter', 'ビリミリオン', 'billimillion', 'かくれんぼ', 'kakurenbo',
    // 藤井風 / あいみょん / ずっと真夜中でいいのに。 / back number
    '死ぬのがいいわ', 'きらり', 'まつり', '満ちてゆく', '花', '優しさ', '何なんw', 'grace',
    'マリーゴールド', '裸の心', '君はロックを聴かない', '今夜このまま', '愛を伝えたいだとか',
    '秒針を噛む', 'お勉強しといてよ', '勘冴えて悔しいわ', 'あいつら全員同窓会',
    'クリスマスソング', '高嶺の花子さん', '水平線', 'ハッピーエンド', 'ヒロイン', 'アイラブユー',
    // 經典 / J-Rock / City Pop / Anime
    '怪獣', '新宝島', '忘れられないの', '前前前世', 'なんでもないや', 'スパークル',
    '愛にできることはまだあるかい', '残酷な天使のテーゼ', '負けないで', 'マイフレンド',
    'チェリー', 'ロビンソン', '空も飛べるはず', '美しい鰭', '楓', '涙がキラリ',
    'tsunami', '真夏の果実', 'manatsunokajitsu', '希望の轍', 'kibonowadachi',
    '勝手にシンドバッド', '小さな恋のうた', 'canyoucelebrate', 'hero', 'babydontcry',
    'dontwannacry', 'm', 'seasons', 'boysgirls', 'evolution',
    'lovesosweet', 'onelove', 'arashi', 'happiness', 'monster', 'truth',
    '雪の華', 'glamoroussky', 'whereveryouare', 'thebeginning', '完全感覚dreamer',
    'renegades', 'リライト', 'ソラニン', '天体観測', 'souvenir',
    '白日', '一途', 'specialz', '逆夢', '真夜中のドア', 'plasticlove', 'rideontime',
    'クリスマスイブ', 'hitintheusa', 'blackrover', 'ハルカミライ',
  ],

  // K-POP: iChart (Melon Music / Genie Music / FLO / Bugs / Circle Chart)
  ko: [
    // iChart PAK / Mega-hits 2023–2026
    'golden', 'goodgoodbye', 'ditto', 'dynamite', 'rebelheart', 'bangbang',
    'apt', 'toobad', 'supernova', 'armageddon', 'whiplash', 'magnetic',
    'lovewinsall', 'tox', 'fate', '나는아픈건딱질색이니까', 'plotwist', '첫만남은계획대로되지않아',
    'smarts', 'easy', 'crazy', 'perfectnight', 'dramatize', 'drama', 'spicy',
    'queencard', '퀸카', 'tomboy', 'nxde', 'latata', 'hann', 'hwaa', 'mybag',
    // IU
    '좋은날', 'goodday', '밤편지', 'throughThenight', 'blueming', 'lilac', '라일락',
    'celebrity', '에잇', 'eight', 'palette', '팔레트', '금요일에만나요', '너랑나',
    '스물셋', '분홍신', 'holssi', '홀씨', 'shopper', 'strawberrymoon', 'bbibbi', '삐삐',
    // NewJeans
    'hypeboy', 'omg', 'supershy', 'eta', 'attention', 'cookie', 'howsweet',
    'bubblegum', 'supernatural', 'hurt',
    // IVE
    'lovedive', 'afterlike', 'iam', 'kitsch', 'eleven', 'baddie', 'heya', '해야',
    // aespa
    'nextlevel', 'savage', 'blackmamba', 'dreamscometrue', 'girls', 'illusion',
    // BTS
    'butter', '봄날', 'springday', '작은것들을위한시', 'boywithluv', 'permissiontodance',
    'dna', 'fakelove', 'idol', '피땀눈물', 'bloodsweattears', 'micdrop', 'lifegoeson',
    'yettocome', 'ineedu', 'fire', '불타오르네', 'run', 'saveme', 'blackswan',
    // BLACKPINK / ROSÉ
    '뚜두뚜두', 'ddududdudu', 'killthislove', 'howyoulikethat', 'pinkvenom', 'shutdown',
    'lovesickgirls', '마지막처럼', 'asifitsyourlast', 'boombayah', '붐바야', '휘파람',
    'whistle', '불장난', 'playingwithfire', 'ontheground', 'gone', 'solo', 'flower', '꽃',
    // BIGBANG / G-DRAGON / TAEYANG
    '뱅뱅뱅', 'bangbangbang', 'fantasticbaby', '하루하루', 'haruharu', '거짓말', 'lies',
    'loser', 'baebae', '봄여름가을겨울', 'stilllife', '맨정신', 'sober', '우리사랑하지말아요',
    '삐딱하게', 'crooked', '무제', 'untitled2014', 'heartbreaker', '눈코입', 'eyesnoselips',
    'power', 'vibe', 'ifYou',
    // LE SSERAFIM / TWICE / Red Velvet / SNSD
    'antifragile', 'fearless', 'unforgiven', '이브프시케그리고푸른수염의아내',
    'tt', 'cheerup', 'fancy', 'whatislove', 'feelspecial', 'likey', 'knockknock',
    'dancethenightaway', 'yesoryes', 'icantstopme', 'alcoholfree', 'thefeels',
    'psycho', '빨간맛', 'redflavor', 'badboy', 'peekaboo', 'feelmyrhythm', 'russianroulette',
    'gee', '소원을말해봐', 'genie', 'intothenewworld', '다시만난세계',
    // Boy groups: EXO / SEVENTEEN / Stray Kids / DAY6 / iKON / BIGBANG
    '으르렁', 'growl', 'loveshot', 'callmebaby', 'monster', 'kokobop', 'tempo', '첫눈',
    '손오공', 'super', '아주nice', 'verynice', '울고싶지않아', 'dontwannacry',
    'leftandright', 'hot', '음악의신', 'godofmusic', 'maestro', 'mansae', '만세',
    '神메뉴', 'godsmenu', 'backdoor', 'maniac', '특', 'sclass', '락', 'lalalala', 'chkchkboom',
    '예뻤어', 'youwerebeautiful', '한페이지가될수있게', 'timeofourlife', 'welcometotheshow', 'happy', '녹아내려요',
    '사랑을했다', 'lovescenario', 'killingme', '죽겠다', 'sorrysorry', 'mister',
    '링딩동', 'ringdingdong', 'sherlock', 'view', 'replay', '누난너무예뻐',
    '미로틱', 'mirotic', 'heartbeat', '강남스타일', 'gangnamstyle',
    // Solos / Ballads / OSTs (iChart / Melon staples)
    'invu', 'fine', 'rain', 'i', 'weekend', '사계', 'fourSeasons',
    '아무노래', 'anysong', 'spot', 'boysandgirls', 'lovelee',
    '어떻게이별까지사랑하겠어', '200', 'givelove', 'nakka', '오랜날오랜밤',
    '벚꽃엔딩', '헤어지자말해요', '봄사랑벚꽃말고', '비도오고그래서', '헤픈우연',
    '모든날모든순간', '너를만나', '너의모든순간', '첫눈처럼너에게가겠다',
    'beautiful', 'staywithme', 'always', 'youaremyeverything', '말해뭐해',
    '선물', '사랑인가봐', '신호등', '에피소드', '사랑은늘도망가', '봄이좋냐',
    '폰서트', '우주를줄게', '썸탈꺼야', '마리아', 'maria', '멍청이', 'twit',
    '에라모르겠다', 'fxxkit', 'lastdance', '보고싶다', '눈의꽃', '소주한잔',
  ],

  // 粵語: 叱咤903 / 港台中文歌曲龍虎榜 / 勁歌金榜 / Spotify HK
  yue: [
    '海闊天空', '光輝歲月', '真的愛你', '喜歡你', '浮誇', 'k歌之王', '明年今日',
    '富士山下', '單車', '夕陽無限好', '陀飛輪', '葡萄成熟時', '無條件', '任我行',
    '記憶棉', '反對無效', '世一', '老派約會之必要', '小心地滑', '矇著嘴說愛你',
    '鏡中鏡', '留一天與你喘息', '狂人日記', '某種老朋友', '俏郎君', '先哭為敬',
    '俏皮話', '愛回家', '無賴', '好心分手', '必殺技', '愛與誠', '愛得太遲',
    '相依為命', '命硬', '七百年後', '最佳損友', '鍾無豔', '喜帖街', '少女的祈禱',
    '可惜我是水瓶座', '小城大事', '楊千嬅', '痛愛', '心淡', '我的驕傲', '續集',
    '年少無知', '一事無成', '獨家村', '我們都是這樣長大的', '邊個話我傻',
    '追', '風繼續吹', 'Monica', 'monica', '左右手', '千千闋歌', '漫步人生路',
    '一生中最愛', '每天愛你多一些', '情深說話未曾講', '誰來愛我', '垃圾',
    '男人ktv', '羅生門', '念念不忘', '耿耿於懷', '你瞞我瞞', '別來無恙',
    '山林道', '陽光點的歌', '高山低谷', '發現號', '未來見', '你是你本身的傳奇',
    '矛盾一生', '原來她不夠愛我', '青春頌', '地球很危險', '眼睛想旅行',
    '友情歲月', '無間道', '強', '紅色跑車', '情人', '冷雨夜', '不再猶豫',
    '長城', '大地', '暗湧', '約定', '紅豆', '容易受傷的女人', '執迷不悔',
  ],

  // 華語: KKBOX 華語榜 / Hit FM / Billboard Taiwan
  zh: [
    '晴天', '七里香', '告白氣球', '稻香', '簡單愛', '青花瓷', '擱淺', '安靜',
    '夜曲', '髮如雪', '說好的幸福呢', '一路向北', '不能說的秘密', '蘭亭序',
    '江南', '修煉愛情', '不為誰而作的歌', '她說', '背對背擁抱', '小酒窩', '那些你很冒險的夢',
    '十年', '愛情轉移', '浮誇', '孤勇者', '讓我留在你身邊', '好久不見',
    '光年之外', '泡沫', '喜歡你', '倒數', '句號', '來自天堂的魔鬼', '摩天動物園',
    '突然好想你', '倔強', '知足', '溫柔', '離開地球表面', '後來的我們', '頑固',
    '體面', '說散就散', '追光者', '起風了', '小幸運', '那些年', '刻在我心底的名字',
    '如果可以', '想見你想見你想見你', '以後別做朋友', '怎麼了', '你啊你啊',
    '聽海', '三天三夜', '連名帶姓', '日不落', '倒帶', '舞孃', '說愛你', '愛情三十六計',
    '演員', '醜八怪', '剛剛好', '年少有為', '李白', '模特', '烏梅子醬',
    '魚仔', '幾分之幾', '大眠', '可不可以', '永不失聯的愛', '飛鳥和蟬',
    '愛江山更愛美人', '朋友', '傷心太平洋', '後來', '勇氣', '可惜不是你',
    '情歌', '我懷念的', '天黑黑', '遇見', '綠光', '寂寞寂寞就好', '小情歌',
    '無與倫比的美麗', '童話', '月亮代表我的心', '甜蜜蜜', '飄向北方',
  ],

  // 英語: Billboard Hot 100 / UK Official Chart / Spotify Global
  en: [
    'diewithasmile', 'apt', 'birdsofafeather', 'espresso', 'abarsong', 'losecontrol',
    'luther', 'beautifulthings', 'goodluckbabe', 'notlikeus', 'blindinglights',
    'shapeofyou', 'uptownfunk', 'badguy', 'cruelsummer', 'antihero', 'lovestory',
    'blankspace', 'shakeitoff', 'flowers', 'asitwas', 'stay', 'levitating',
    'driverslicense', 'vampire', 'good4u', 'heatwaves', 'someoneYouloved', 'someoneyouloved',
    'staywithme', 'happy', 'hello', 'rollinginthedeep', 'someonelikeyou', 'easyOnMe', 'easyonme',
    'thinkingoutloud', 'perfect', 'despacito', 'sorry', 'loveyourself', 'peaches',
    'starboy', 'savemytears', 'thehills', 'cantfeelmyface', 'pokerface', 'badromance',
    'shallow', 'bohemianrhapsody', 'dontstopmenow', 'wewillrockyou', 'wearethechampions',
    'billiejean', 'beatit', 'thriller', 'smoothcriminal', 'smellsliketeenspirit',
    'wonderwall', 'yellow', 'vivalavida', 'fixyou', 'clocks', 'believer', 'thunder',
    'radioactive', 'countingstars', 'seeyouagain', 'sugar', 'payphone', 'moveslikejagger',
    'godsplan', 'onelove', 'onedance', 'hotlinebling', 'humble', 'loseyourself', 'stan',
    'mockingbird', 'withoutme', 'sunflower', 'circles', 'rockstar', 'sevenrings', '7rings',
    'thankunext', 'dontstartnow', 'newrules', 'senorita', 'havana', 'closer',
    'somethingjustlikethis', 'wakemeup', 'titanium', 'faded', 'alone', 'hotelcalifornia',
    'sweetChildomine', 'sweetchildomine', 'livinonaprayer', 'imagine', 'letitbe', 'heyjude',
    'yesterday', 'alliwantforchristmasisyou', 'lastchristmas', 'takeonme', 'africa',
    'everbreathyoutake', 'everybreathyoutake', 'mrBrightside', 'mrbrightside', 'creep',
    'californication', 'underthebridge', 'basketcase', 'boulevardofbrokendreams',
    'chasingcars', 'riptide', 'takeMeToChurch', 'takemetochurch', 'allofme', 'sayyouwontletgo',
  ],
};

// Build normalized lookup sets per language
const T1_SETS = {};
for (const [lang, list] of Object.entries(CHART_T1)) {
  T1_SETS[lang] = new Set(list.map(norm));
}

const OBSCURE_TITLE = /\b(remix|mix|demo|acoustic|version|ver\.|edit|extended|rework|dub|live|session|take\s*\d|part\s*\d|pt\.?\s*\d|interlude|skit|bonus|hidden|remaster(?:ed)?\s*\d{4})\b|〜|～/i;
const CLEAN_REMASTER = /\(\s*\d{4}\s*remaster(?:ed)?\s*\)|\[\s*\d{4}\s*remaster(?:ed)?\s*\]|\(\s*remastered\s*\d{4}\s*\)/i;

// Group by language | artist
const groups = new Map();
for (const s of songs) {
  const k = `${s.language}|${s.artist}`;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(s);
}

let chartHitsMatched = { ja: 0, ko: 0, yue: 0, zh: 0, en: 0 };

for (const list of groups.values()) {
  const scored = list.map(s => {
    const nt = norm(s.title);
    const isExactRemaster = CLEAN_REMASTER.test(s.title);
    const isChartHit = T1_SETS[s.language] && T1_SETS[s.language].has(nt);
    const hasObscure = !isExactRemaster && OBSCURE_TITLE.test(s.title);
    const isOriginalSeed = s.id <= 206;
    if (isChartHit) chartHitsMatched[s.language]++;
    return { s, isChartHit, hasObscure, isOriginalSeed };
  });

  // Sort by local chart hit FIRST, then seed/preview, then non-obscure version
  scored.sort((a, b) => {
    const score = x =>
      (x.isChartHit ? 1000 : 0) +
      (x.isOriginalSeed ? 120 : 0) +
      (x.s.previewSource ? 60 : 0) +
      (x.hasObscure ? -40 : 0) +
      (5 - (x.s.tier || 4)) * 10;
    return score(b) - score(a);
  });

  const n = scored.length;
  scored.forEach((x, i) => {
    if (x.isChartHit && !x.hasObscure) {
      x.s.tier = 1; // Real local-chart mega-hit -> Tier 1 (輕度)
    } else if (x.isChartHit && x.hasObscure) {
      x.s.tier = 2; // Alt/remix version of a chart hit -> Tier 2 (中度)
    } else if (x.isOriginalSeed) {
      x.s.tier = Math.min(2, x.s.tier || 2); // Hand-curated seed song -> at most Tier 2
    } else if (n <= 4) {
      x.s.tier = x.hasObscure ? 4 : Math.max(2, x.s.tier || 3);
    } else {
      const pct = i / n;
      if (x.hasObscure) {
        x.s.tier = pct < 0.5 ? 3 : 4;
      } else if (pct < 0.25) {
        x.s.tier = 2; // Major artist tracks -> Tier 2 (中度)
      } else if (pct < 0.60) {
        x.s.tier = 3; // Less famous / album cuts -> Tier 3 (重度)
      } else {
        x.s.tier = 4; // Deep cuts -> Tier 4 (印度)
      }
    }
  });
}

fs.writeFileSync(FILE, JSON.stringify(songs, null, 2) + '\n', 'utf8');

console.log('Local chart T1 matches:', chartHitsMatched);
const byLangTier = {};
for (const s of songs) {
  byLangTier[s.language] = byLangTier[s.language] || { 1: 0, 2: 0, 3: 0, 4: 0 };
  byLangTier[s.language][s.tier]++;
}
console.log('New tier distribution by language:', byLangTier);

// Check Tier 1 count per collection
console.log('\nTier 1 count per collection:');
const cols = {};
for (const s of songs) {
  const k = `${s.language} | ${s.collection}`;
  if (!cols[k]) cols[k] = { total: 0, t1: 0, t2: 0 };
  cols[k].total++;
  if (s.tier === 1) cols[k].t1++;
  if (s.tier === 2) cols[k].t2++;
}
for (const [k, v] of Object.entries(cols).sort()) {
  console.log(`  ${k}: total=${v.total}, t1=${v.t1}, t1+t2=${v.t1 + v.t2}`);
}
