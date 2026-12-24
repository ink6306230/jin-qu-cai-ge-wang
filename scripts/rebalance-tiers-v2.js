#!/usr/bin/env node
'use strict';

/**
 * Tier Rebalance v2:
 * - Fixes Easy (輕度 / Tier 1) being flooded with album/side tracks by removing the old
 *   blind 26% quota and instead requiring true popularity/chart strength + per-artist caps.
 * - Boosts iconic K-pop hits based on Melon, YouTube Music, Spotify, Genie, FLO, Bugs, VIBE
 *   chart mainstays.
 * - Boosts iconic J-pop hits based on Oricon, LINE Music, Rakuten Music, Billboard Japan,
 *   Spotify JP, Apple Music JP chart mainstays.
 */

const fs = require('fs');
const path = require('path');

const DATA_PATH = path.join(__dirname, '..', 'data', 'songs.json');
const DRY = process.argv.includes('--dry');

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]|（[^）]*）|【[^】]*】/g, '')
    .replace(/[\s\-_.'’"“”`!?！？,，、。・:：;；/／&＆×x＋+]+/g, '')
    .trim();
}

// Curated chart-grounded flagship hits (Melon/YT Music/Spotify/Genie/FLO/Bugs/VIBE for KO;
// Oricon/LINE/Rakuten/Billboard Japan/Spotify/Apple Music for JA)
const KO_CHART_BOOST = [
  // BTS
  '봄날', 'dynamite', 'butter', 'boywithluv', '작은것들을위한시', 'idoll', 'idol', 'fakelove', 'dna', 'bloodsweat&tears', '피땀눈물', 'fire', '불타오르네', 'micdrop', 'run', 'ineedu', 'permissiontodance', 'seven', 'standingnexttoyou', 'who',
  // BLACKPINK & solo
  'ddu-du', '뚜두뚜두', 'killthislove', '킬디스러브', 'howyoulikethat', 'pinkvenom', 'shutdown', 'boombayah', '붐바야', 'asifitsyourlast', '마지막처럼', 'lovesickgirls', 'whistle', '휘파람', 'playingwithfire', '불장난', 'solo', 'mantra', 'apt', 'apt.', 'flower', '꽃',
  // NewJeans
  'hypeboy', 'attention', 'ditto', 'omg', 'supershy', 'eta', 'how sweet', 'howsweet', 'supernatural', 'bubblegum', 'cookie',
  // IVE
  'eleven', 'lovedive', 'afterlike', 'kitsch', 'iam', 'baddie', 'heya', '해야', 'rebelheart',
  // aespa
  'nextlevel', 'savage', 'blackmamba', 'spicy', 'drama', 'supernova', 'armageddon', 'whiplash',
  // LE SSERAFIM
  'fearless', 'antifragile', 'unforgiven', 'evesyche', 'perfectnight', 'easy', 'smart', 'crazy',
  // (G)I-DLE
  'tomboy', 'nxde', 'queencard', '퀸카', 'superlady', 'fate', '나는아픈건딱질색이니까', 'latata', 'klaxon',
  // TWICE
  'cheerup', 'tt', 'likey', 'whatislove', 'fancy', 'feelspecial', 'dance thenightaway', 'dancethenightaway', 'knockknock', 'signal', 'yesoryes', 'icsm', 'icantstopme', 'thefeels', 'talkthattalk',
  // SEVENTEEN
  '아주nice', 'verynice', 'mansae', '만세', 'prettyu', '예쁘다', 'dontwannacry', '울고싶지않아', 'left&right', 'hot', 'super', '손오공', 'godofmusic', '음악의신', 'maestro',
  // BIGBANG & solo
  'haruharu', '하루하루', 'lies', '거짓말', 'fantasticbaby', 'bangbangbang', '뱅뱅뱅', 'loser', 'bae bae', 'baebae', 'fxxkit', '에라모르겠다', 'lastdance', 'stilllife', '봄여름가을겨울', 'eyesnoselips', '눈코입', 'goodboy', 'crooked', '삐딱하게', 'power', 'home sweet home', 'homesweethome',
  // IU
  'goodday', '좋은날', 'throughthenight', '밤편지', 'palette', '팔레트', 'blueming', 'eight', '에잇', 'lilac', '라일락', 'celebrity', 'lovewinsall', 'strawberrymoon', 'bbibbi', '삐삐', 'you&i', '너랑나', 'friday', '금요일에만나요', 'meaningofyou', '너의의미',
  // PSY / 2nd-3rd gen / Solo / Ballad / Band
  'gangnamstyle', '강남스타일', 'gentleman', 'thatthat', 'newface', 'champion', 'gee', 'intothenewworld', '다시만난세계', 'genie', '소원을말해봐', 'iamthebest', '내가제일잘나가', 'lonely', 'fire', 'ugly', 'sorrysorry', 'mrmr', 'growl', '으르렁', 'loveshot', 'callmebaby', 'monster', 'ko kobop', 'kokobop', 'firstsnow', '첫눈',
  'replay', '누난너무예뻐', 'ringdingdong', 'lucifer', 'view', 'sherlock', 'psych o', 'psycho', 'redflavor', '빨간맛', 'badboy', 'feelmyrhythm', 'russianroulette', 'peekaboo',
  'anysong', '아무노래', 'spot', 'spot!', 'gangnam', 'cherryblossomending', '벚꽃엔딩', 'wildflower', '야생화', 'everymoment', '모든날모든순간', 'meafteryou', '너를만나', 'staywithme', 'beautiful', 'iwillgotoyou', '첫눈처럼너에게가겠다',
  'youwerebeautiful', '예뻤어', 'timeofourlife', '한페이지가될수있게', 'welcometotheshow', 'happy', 'meltdown', '녹아내려요',
  'magnetic', 'drowning', 'bam', '밤양갱', 'bamyanggang', 'magnetic', 'plot twist', 'plottwist', '첫만남은계획대로되지않아',
  'howcani', 'some', '썸', 'galaxies', '우주를줄게', 'travel', '여행', 'youcloudsrain', '비도오고그래서',
  'happen', 'drunkenconfession', '취중고백', 'eventhorizon', '사건의지평선', 'tothebone', 'lovelee', '200%', 'howcanilovetheheartbreak', '어떻게이별까지사랑하겠어',
  'taeyeon', 'invu', 'to.x', 'tox', 'weekend', 'rain', 'fine', 'i', 'four seasons', 'fourseasons',
  'mirotic', '주문', 'haru', 'tellme', 'nobody', 'rhyme', 'up&down', '위아래', 'bboom', '뿜뿜', 'rolly', 'rollin', '롤린', 'hype', 'siren',
  'wannabe', 'dalla', '달라달라', 'loco', 'godsmenu', '神메뉴', '신메뉴', 'maniac', 'sclass', '특', 'lalalala', '락',
  'antifragile', 'drunkdazed', 'biteme', 'sweetvenom', 'polaroidlove', 'sugarushride', 'crown', '0x1=lovesong',
  'sheesh', 'drip', 'lovesong', 'teddybear', 'asap', 'stereotype', 'run2u', 'bubble', 'pop', 'pop!', 'abcd', 'smallgirl',
];

const JA_CHART_BOOST = [
  // 米津玄師
  'lemon', 'kickback', 'flamingo', 'loser', 'アイネクライネ', 'ピースサイン', 'orion', '灰色と青', '馬と鹿', '感電', 'パプリカ', '地球儀', 'さよーならまたいつか', 'laddy', 'lady',
  // YOASOBI
  '夜に駆ける', 'アイドル', '群青', '怪物', '祝福', '勇者', 'たぶん', 'ハルジオン', 'アンコール', '三原色', 'あの夢をなぞって', '優しい彗星', 'undead',
  // Official髭男dism
  'pretender', '宿命', 'ilove', 'crybaby', 'ミックスナッツ', 'subtitle', 'yesterday', 'イエスタデイ', 'ノーダウト', '115万キロのフィルム', 'standbyyou', 'tatatoo', 'tattoo',
  // Mrs. GREEN APPLE
  '青と夏', 'インフェルノ', 'ダンスホール', 'ケセラセラ', 'ライラック', 'soranji', '点描の唄', '僕のこと', '魔法の絨毯', 'staRt', 'start', 'ロマンチシズム', 'wanteD', 'wanted',
  // Ado / Vaundy / 藤井風 / Creepy Nuts / 優里 / あいみょん / King Gnu / back number
  'うっせぇわ', '新時代', '踊', '唱', '逆光', '私は最強', 'ギラギラ', '阿修羅ちゃん',
  '怪獣の花唄', '東京フラッシュ', '踊り子', '不可幸力', '世界の秘密', 'タイムパラドックス', 'そんなbitterな話',
  'きらり', '何なんw', '死ぬのがいいわ', 'まつり', '優しさ', '満ちてゆく', 'grace',
  'blingbangbangborn', 'のびしろ', 'オトノケ', 'よふかしのうた',
  'ドライフラワー', 'ベテルギウス', 'レオ', 'シャッター', 'ビリミリオン', 'ピーターパン',
  'マリーゴールド', '裸の心', '君はロックを聴かない', '愛を伝えたいだとか', 'ハルノヒ', '今夜このまま', '猫',
  '白日', '一途', '逆夢', 'specialz', 'カメレオン', 'vinyl', 'flight', '三文小説', 'prayerx',
  '水平線', 'クリスマスソング', '高嶺の花子さん', 'happyend', 'ハッピーエンド', '花束', 'アイラブユー', 'ヒロイン', '怪盗',
  // Anime / Drama / Classic Oricon Million Sellers
  '紅蓮華', '炎', '残響散歌', 'unravel', '残酷な天使のテーゼ', 'butter-fly', 'butterfly', '前前前世', 'なんでもないや', 'スパークル', 'すずめ', '夢灯籠', '愛にできることはまだあるかい', 'グランドエスケープ',
  'firstlove', 'automatic', 'flavoroflife', 'one last kiss', 'onelastkiss', 'beautifulworld', '宇多田ヒカル', 'hanabi', 'innocentworld', 'tomorrowneverknows', 'しるし', '名もなき詩',
  'tsunami', '真夏の果実', '希望の轍', 'loveaffair', 'いとしのエリー', 'ultra soul', 'ultrasoul', 'love', 'いつかのメリークリスマス',
  'チェリー', 'ロビンソン', '空も飛べるはず', '楓', '優しいあの子', '美しい鰭',
  'everything', 'アイノカタチ', '雪の華', 'orion', 'sakuranbo', 'さくらんぼ', 'プラネタリウム', 'can you celebrate', 'canyoucelebrate', 'hero', 'seasons', 'm', 'boys&girls',
  'どんなときも', 'もう恋なんてしない', '遠く遠く', '世界に一つだけの花', '夜空ノムコウ', 'ライオンハート', 'love so sweet', 'lovesosweet', 'happiness', 'monster', 'truth', 'arashi', 'a・ra・shi',
  '桜坂', '家族になろうよ', 'ミルクティー', '瞳をとじて', '平井堅', '粉雪', '3月9日', '小さな恋のうた', 'あなたに', '夏色', '栄光の架橋', '天体観測', 'カルマ', '新宝島',
  '恋', 'sun', 'アイデア', '喜劇', '星野源', 'rpg', 'dragonnight', 'habit', 'rain', 'silenthill', '打上花火', '香水', 'シンデレラボーイ', 'overdose', 'nightdancer', 'ばんざい',
  '丸ノ内サディスティック', '本能', 'ギブス', '幸福論', '罪と罰', '負けないで', '揺れる想い', 'マイフレンド', 'secret of my heart', '渡月橋', 'honey', 'ready steady go', 'winter fall', '誘惑', 'however', 'winter,again',
  'ポリリズム', 'チョコレイト・ディスコ', 'レーザービーム', 'magic', 'flashing', 'オドループ', 'ピースサイン', 'シルエット', '青い栞', 'secretbase', '君がくれたもの', 'メリッサ', 'again', 'ブルーバード', 'ハルカ', 'ツキミソウ',
];

const koBoostSet = new Set(KO_CHART_BOOST.map(norm).filter(Boolean));
const jaBoostSet = new Set(JA_CHART_BOOST.map(norm).filter(Boolean));

// Junk-ish patterns that should never sit in Tier 1 (輕度)
const NOT_T1_RE = /(anniversary\s*event|香港特別行政區|成立\d+週年|fxxxboy|--movie--|skit|interlude|outro|intro|prologue|epilogue|commentary|talk|voice\s*memo|demo|acoustic|instrumental|off\s*vocal|live\b|remix|mix\b|ver\.?\s*\(|remaster\s*20|sp\s*ver)/i;

// Mega-icons allowed slightly more T1 flagship slots (up to 10 instead of 7)
const MEGA_ARTIST_RE = /^(周杰倫|陳奕迅|張學友|張國榮|王菲|Beyond|容祖兒|Taylor Swift|Ed Sheeran|Adele|The Weeknd|Michael Jackson|Queen|Bruno Mars|방탄소년단|BTS|블랙핑크|BLACKPINK|아이유|IU|NewJeans|TWICE|빅뱅|BIGBANG|米津玄師|YOASOBI|Official髭男dism|Mrs\.?\s*GREEN APPLE|宇多田ヒカル|Mr\.Children|サザンオールスターズ|B'z|あいみょん|King Gnu|Vaundy|Ado|藤井風|RADWIMPS|優里|LiSA)/i;

function main() {
  const songs = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));

  // Step 1: Boost curated KO/JA chart hits so they compete fairly at the top of their artist & language
  let boostedKo = 0, boostedJa = 0;
  for (const s of songs) {
    const tn = norm(s.title);
    if (!tn || NOT_T1_RE.test(s.title)) continue;
    if (s.language === 'ko' && koBoostSet.has(tn)) {
      const prev = s.popularity || 0;
      if (prev < 88) {
        s.popularity = Math.max(prev, 88);
        boostedKo++;
      }
      s._boosted = true;
    } else if (s.language === 'ja' && jaBoostSet.has(tn)) {
      const prev = s.popularity || 0;
      if (prev < 88) {
        s.popularity = Math.max(prev, 88);
        boostedJa++;
      }
      s._boosted = true;
    }
  }

  // Step 2: Group by language|artist to enforce per-artist Tier 1 cap so no artist floods Easy
  const groups = new Map();
  for (const s of songs) {
    const k = `${s.language}|${s.artist}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(s);
  }

  // Honest popularity-based Tier thresholds + per-artist T1 cap
  const t1CountByLang = {};
  for (const [k, list] of groups.entries()) {
    const lang = list[0].language;
    const artist = list[0].artist;
    list.sort((a, b) => {
      const sa = (a.popularity || 0) + (a._boosted ? 6 : 0) + (NOT_T1_RE.test(a.title) ? -30 : 0);
      const sb = (b.popularity || 0) + (b._boosted ? 6 : 0) + (NOT_T1_RE.test(b.title) ? -30 : 0);
      return sb - sa;
    });

    const isMega = MEGA_ARTIST_RE.test(artist);
    const maxT1 = isMega ? 10 : 6;
    const t1MinPop = 78; // Strict: only true hits & flagships enter Tier 1!
    const t2MinPop = 60;
    const t3MinPop = 44;

    let t1Used = 0;
    for (const s of list) {
      const pop = s.popularity || 0;
      const cleanTitle = !NOT_T1_RE.test(s.title);
      if (cleanTitle && t1Used < maxT1 && (pop >= t1MinPop || (s._boosted && pop >= 72))) {
        s.tier = 1;
        t1Used++;
        t1CountByLang[lang] = (t1CountByLang[lang] || 0) + 1;
      } else if (pop >= t2MinPop || (s._boosted && pop >= 55)) {
        s.tier = 2;
      } else if (pop >= t3MinPop) {
        s.tier = 3;
      } else {
        s.tier = 4;
      }
      delete s._boosted;
    }
  }

  // Report distribution
  const table = {};
  for (const s of songs) {
    table[s.language] ||= { 1: 0, 2: 0, 3: 0, 4: 0, total: 0 };
    table[s.language][s.tier]++;
    table[s.language].total++;
  }
  console.log(`Boosted chart hits: KO=${boostedKo}, JA=${boostedJa}`);
  console.table(table);

  for (const lang of ['yue', 'zh', 'en', 'ja', 'ko']) {
    const t1 = songs.filter(x => x.language === lang && x.tier === 1);
    const artistCounts = {};
    for (const x of t1) artistCounts[x.artist] = (artistCounts[x.artist] || 0) + 1;
    const top = Object.entries(artistCounts).sort((a, b) => b[1] - a[1]).slice(0, 8);
    console.log(`[${lang}] T1=${t1.length} (${((t1.length / table[lang].total) * 100).toFixed(1)}%), top artists:`, top.map(([a, c]) => `${a}(${c})`).join(', '));
  }

  if (!DRY) {
    fs.writeFileSync(DATA_PATH, JSON.stringify(songs));
    console.log('Saved updated data/songs.json');
  } else {
    console.log('[DRY RUN] No changes written.');
  }
}

main();
