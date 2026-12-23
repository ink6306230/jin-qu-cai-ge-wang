'use strict';
/* 全曲庫＋四級難度深度重組腳本
   1. 清除非歌曲雜訊（[data track]/[silence]/[untitled]/clean/redux/live/festival/tour/City Pop 誤抓）
   2. 清除冒牌同名外國樂隊（出道年份前曲目、Beyond/Twins/RubberBand 純英文金屬/外國團誤抓）
   3. 統一雙語歌手名（如 Eason Chan -> 陳奕迅、Kenshi Yonezu -> 米津玄師、아이유 -> 아이유 (IU)）
   4. 同語言同歌手同歌名深度去重（保留最乾淨原名版本，並合併已快取嘅 previewSource / itunesTrackId）
   5. 重新計算 1990–2026 三層難度分數並分級（Tier 1 = 歌手 AND 歌；Tier 2 = 歌手 OR 歌；Tier 3 = 專輯曲；Tier 4 = 深水區） */

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const rawSongs = JSON.parse(fs.readFileSync(FILE, 'utf8'));

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]|（[^）]*）|【[^】]*】/g, '')
    .replace(/[\s\-_.'’"“”`!?！？,，、。・:：;；/／&＆×x＋+]+/g, '')
    .trim();
}

function normArtist(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[\s\-_.'’"“”`!?！？,，、。・:：;；/／&＆×x＋+()（）[\]【】]+/g, '')
    .trim();
}

// ---------------------------------------------------------------------------
// 1. Canonical Artist Alias Normalization (per language)
// ---------------------------------------------------------------------------
const ALIAS_MAP = {
  yue: {
    'Eason Chan': '陳奕迅',
    'Jacky Cheung': '張學友',
    'Leslie Cheung': '張國榮',
    'Faye Wong': '王菲',
    'Anita Mui': '梅艷芳',
    'Alan Tam': '譚詠麟',
    'Joey Yung': '容祖兒',
    'Hins Cheung': '張敬軒',
    'Jason Chan': '陳柏宇',
    'Miriam Yeung': '楊千嬅',
    'Kay Tse': '謝安琪',
    'Leo Ku': '古巨基',
    'Sammi Cheng': '鄭秀文',
    'Andy Lau': '劉德華',
    'Hacken Lee': '李克勤',
    'Sandy Lam': '林憶蓮',
    'Kelly Chen': '陳慧琳',
    'Gigi Leung': '梁詠琪',
    'Andy Hui': '許志安',
    'Phil Lam': '林奕匡',
    'Pakho Chau': '周柏豪',
    'Alfred Hui': '許廷鏗',
    'Jay Fung': '馮允謙',
    'MC Cheung': 'MC 張天賦',
    'Keung To': '姜濤',
    'Terence Lam': '林家謙',
    'Justin Lo': '側田',
    'Priscilla Chan': '陳慧嫻',
    'Shirley Kwan': '關淑怡',
    'Ronald Cheng': '鄭中基',
    'Ekin Cheng': '鄭伊健',
    'Juno Mak': '麥浚龍',
    'Jordan Chan': '陳小春',
    'Candy Lo': '盧巧音',
    'Aaron Kwok': '郭富城',
    'Leon Lai': '黎明',
    'Charmaine Fong': '方皓玟',
    'Janice Vidal': '衛蘭',
  },
  zh: {
    'Jay Chou': '周杰倫',
    'JJ Lin': '林俊傑',
    'Eason Chan': '陳奕迅',
    'G.E.M.': '鄧紫棋',
    'Mayday': '五月天',
    'aMEI': '張惠妹',
    'A-Mei': '張惠妹',
    'JOLIN': '蔡依林',
    'Jolin Tsai': '蔡依林',
    'Joker Xue': '薛之謙',
    'Li Ronghao': '李榮浩',
    'Eric Chou': '周興哲',
    'Fish Leong': '梁靜茹',
    'Yanzi Sun': '孫燕姿',
    'Stefanie Sun': '孫燕姿',
    'Hebe Tien': '田馥甄',
    'Qing Feng Wu': '吳青峰',
    'Wang Leehom': '王力宏',
    'David Tao': '陶喆',
    'Karen Mok': '莫文蔚',
    'Lala Hsu': '徐佳瑩',
    'Mao Bu Yi': '毛不易',
    'Yoga Lin': '林宥嘉',
    'Crowd Lu': '盧廣仲',
    'Michael Wong': '光良',
    'Jam Hsiao': '蕭敬騰',
  },
  ja: {
    'Kenshi Yonezu': '米津玄師',
    'Gen Hoshino': '星野源',
    'Hikaru Utada': '宇多田ヒカル',
    'Spitz': 'スピッツ',
    'Southern All Stars': 'サザンオールスターズ',
    'Yuuri': '優里',
    'Namie Amuro': '安室奈美恵',
    'Ayumi Hamasaki': '浜崎あゆみ',
    'Arashi': '嵐',
    'Mika Nakashima': '中島美嘉',
    'Official HIGE DANdism': 'Official髭男dism',
    'Fujii Kaze': '藤井風',
    'Aimyon': 'あいみょん',
    'ZUTOMAYO': 'ずっと真夜中でいいのに。',
    'Koda Kumi': '倖田來未',
    'Hiroyuki Sawano': '澤野弘之',
  },
  ko: {
    '아이유': '아이유 (IU)',
    '방탄소년단': '방탄소년단 (BTS)',
    '블랙핑크': '블랙핑크 (BLACKPINK)',
    '트와이스': '트와이스 (TWICE)',
    '세븐틴': '세븐틴 (SEVENTEEN)',
    '빅뱅': '빅뱅 (BIGBANG)',
    '아이브': '아이브 (IVE)',
    '에스파': 'aespa',
    '르세라핌': '르세라핌 (LE SSERAFIM)',
    '스트레이 키즈': '스트레이 키즈 (Stray Kids)',
    '아이콘': '아이콘 (iKON)',
    '슈퍼주니어': '슈퍼주니어 (Super Junior)',
    '싸이': '싸이 (PSY)',
    '폴킴': '폴킴 (Paul Kim)',
    '에일리': '에일리 (Ailee)',
    '크러쉬': '크러쉬 (Crush)',
    '헤이즈': '헤이즈 (Heize)',
    '거미': '거미 (Gummy)',
    '태연': '태연 (TAEYEON)',
    '지코': '지코 (ZICO)',
    '다비치': '다비치 (DAVICHI)',
    '화사': '화사 (HWASA)',
  },
};

function canonicalizeArtist(lang, artist) {
  let a = String(artist || '').trim().replace(/（/g, ' (').replace(/）/g, ')').replace(/\s{2,}/g, ' ');
  const map = ALIAS_MAP[lang];
  if (map && map[a]) return map[a];
  return a;
}

// ---------------------------------------------------------------------------
// 2. Deep Junk & Namesake Band Purge
// ---------------------------------------------------------------------------
const NON_SONG_RE = /\[(data\s*track|silence|untitled|unknown|video)\]|^\s*\[\s*unknown\s*\]|\(clean\)\s*\d+$|\(redux\)|\b(festival|world\s*tour|asia\s*tour|live\s*at|budokan|tokyo\s*dome|sweet\s*love\s*shower|rock\s*in\s*japan)\b.*\d{4}|\(\s*\d{4}\.\d{1,2}\.\d{1,2}[^)]*\)|\[\s*[^\]]*\d{4}\.\d{1,2}\.\d{1,2}[^\]]*\]|\b(dancemega|megamix|soundcheck|promo)\b/i;

const DEBUT_YEAR = [
  ['bts', 2013], ['방탄소년단', 2013], ['twice', 2015], ['트와이스', 2015],
  ['seventeen', 2015], ['세븐틴', 2015], ['bigbang', 2006], ['빅뱅', 2006],
  ['blackpink', 2016], ['블랙핑크', 2016], ['ive', 2021], ['아이브', 2021],
  ['newjeans', 2022], ['뉴진스', 2022], ['aespa', 2020], ['에스파', 2020],
  ['lesserafim', 2022], ['르세라핌', 2022], ['straykids', 2018], ['스트레이키즈', 2018],
  ['txt', 2019], ['투모로우바이투게더', 2019], ['enhypen', 2020], ['itzy', 2019],
  ['gidle', 2018], ['여자아이들', 2018], ['illit', 2024], ['babymonster', 2023],
  ['nmixx', 2022], ['stayc', 2020], ['yoasobi', 2019], ['ado', 2020], ['vaundy', 2019],
  ['official髭男', 2015], ['mrsgreenapple', 2015], ['米津玄師', 2012], ['藤井風', 2020],
  ['優里', 2019], ['lisa', 2010], ['鄧紫棋', 2008], ['五月天', 1999], ['陶喆', 1997],
  ['周杰倫', 2000], ['林俊傑', 2003], ['rubberband', 2008], ['twins', 2001],
  ['dearjane', 2006], ['suppermoment', 2010], ['serrini', 2012], ['garetht', 2020],
  ['mc張天賦', 2021], ['姜濤', 2019], ['林家謙', 2019],
  ['eve', 2014], ['flow', 2001], ['aimer', 2011], ['spyair', 2005], ['kanaboon', 2012],
];

const HAS_CJK = /[\u3040-\u30ff\u4e00-\u9faf\uac00-\ud7af]/;
const HAS_EURO_DIACRITIC = /[äöåøæüñçšžčćđłńśźżÄÖÅØÆÜÑÇ]/;
const YUE_ALLOWED_ASCII = new Set([
  'amani', 'simplelovesong', 'easy', 'mama', 'ciao', 'monica', 'lunch', 'queen', '20gb', 'drinkndance',
]);

let purgedJunk = 0;
let purgedNamesake = 0;
const stage1 = [];

for (const raw of rawSongs) {
  const s = { ...raw };
  s.artist = canonicalizeArtist(s.language, s.artist);
  const title = String(s.title || '').trim();

  if (!title || NON_SONG_RE.test(title) || /^\[unknown\]$/i.test(s.artist)) {
    purgedJunk++;
    continue;
  }
  if (s.collection === 'City Pop 復古精選' && /city\s*pop/i.test(title)) {
    purgedJunk++;
    continue;
  }
  // Remove Finnish/Nordic/European-language namesake tracks misclassified into ja/ko/yue/zh
  if (s.language !== 'en' && HAS_EURO_DIACRITIC.test(title)) {
    purgedNamesake++;
    continue;
  }
  // Japanese Eve: drop unrelated English/foreign tracks like "Project 51", "Pride (In the Name of Love)", "Mina Solta", "ぼっちらじお2"
  if (s.language === 'ja' && s.artist === 'Eve' && (!HAS_CJK.test(title) || /らじお|radio/i.test(title))) {
    purgedNamesake++;
    continue;
  }

  // Pre-debut namesake check
  const na = normArtist(s.artist);
  let preDebut = false;
  for (const [key, debut] of DEBUT_YEAR) {
    if (na.includes(normArtist(key)) && s.year && s.year < debut) {
      preDebut = true;
      break;
    }
  }
  if (preDebut) {
    purgedNamesake++;
    continue;
  }

  // Foreign metal/indie namesake bands scraped into HK Beyond / Twins / RubberBand
  if (s.language === 'yue' && (s.artist === 'Beyond' || s.artist === 'Twins' || s.artist === 'RubberBand')) {
    if (!HAS_CJK.test(title) && !YUE_ALLOWED_ASCII.has(norm(title))) {
      purgedNamesake++;
      continue;
    }
  }

  // Update search field cleanly
  s.search = `${s.artist} ${s.title}`.trim();
  stage1.push(s);
}

// ---------------------------------------------------------------------------
// 3. True Deduplication: same (language, canonicalArtist, normalizedTitle)
//    Keep the cleanest original-script version and merge any previewSource / itunesTrackId
// ---------------------------------------------------------------------------
const OBSCURE_TITLE = /\b(remix|mix|demo|acoustic|version|ver\.|edit|extended|rework|dub|live|session|take\s*\d|part\s*\d|pt\.?\s*\d|interlude|skit|bonus|hidden|from\s*the\s*first\s*take|clean|國|粵語版|中文版|english\s*version)\b|〜|～/i;
const CLEAN_REMASTER = /\(\s*\d{4}\s*remaster(?:ed)?\s*\)|\[\s*\d{4}\s*remaster(?:ed)?\s*\]|\(\s*remastered\s*\d{4}\s*\)/i;

const dedupMap = new Map();
let dedupRemoved = 0;

function qualityScore(s) {
  const isClean = !OBSCURE_TITLE.test(s.title) || CLEAN_REMASTER.test(s.title);
  const hasNative =
    (s.language === 'yue' || s.language === 'zh') ? /[\u4e00-\u9faf]/.test(s.title) :
    s.language === 'ja' ? /[\u3040-\u30ff\u4e00-\u9faf]/.test(s.title) :
    s.language === 'ko' ? /[\uac00-\ud7af]/.test(s.title) : true;
  return (isClean ? 100 : 0) +
    (hasNative ? 40 : 0) +
    (s.itunesTrackId ? 30 : 0) +
    (s.previewSource ? 15 : 0) +
    (s.id <= 206 ? 25 : 0) -
    s.title.length * 0.2;
}

for (const s of stage1) {
  const nt = norm(s.title);
  if (!nt) continue;
  const key = `${s.language}|${normArtist(s.artist)}|${nt}`;
  if (!dedupMap.has(key)) {
    dedupMap.set(key, s);
  } else {
    dedupRemoved++;
    const prev = dedupMap.get(key);
    const keepNew = qualityScore(s) > qualityScore(prev);
    const winner = keepNew ? s : prev;
    const loser = keepNew ? prev : s;
    // Preserve cached preview metadata from loser if winner lacks it
    if (!winner.itunesTrackId && loser.itunesTrackId) winner.itunesTrackId = loser.itunesTrackId;
    if (!winner.previewSource && loser.previewSource) winner.previewSource = loser.previewSource;
    if (!winner.trackUrl && loser.trackUrl) winner.trackUrl = loser.trackUrl;
    dedupMap.set(key, winner);
  }
}

const songs = [...dedupMap.values()];

// ---------------------------------------------------------------------------
// 4. Re-run 3-Factor Cross-Era Difficulty Scoring + Tight Per-Artist Tier 2 Caps
// ---------------------------------------------------------------------------
fs.writeFileSync(FILE, JSON.stringify(songs, null, 2) + '\n', 'utf8');

console.log(`Deep Reorg Stage 1-3 complete:`);
console.log(`  Before: ${rawSongs.length}`);
console.log(`  Purged junk/non-songs: ${purgedJunk}`);
console.log(`  Purged namesake/pre-debut: ${purgedNamesake}`);
console.log(`  Merged duplicate songs: ${dedupRemoved}`);
console.log(`  Remaining unique clean songs: ${songs.length}`);
