'use strict';
/* 邏輯化三層難度評分引擎（Familiarity Score 0–100 → Tier 1–4）
   優先順序：
   1. 歌手／團／樂隊知名度 (artistFame 0–100)：依各語言市場嘅 Spotify 每月收聽＋YouTube Music 訂閱級數分層 (S / A / B / C)
   2. 歌手熱門歌曲排行／收聽表現 (artistTrackRank 0–100)：區分該歌手嘅代表作、次熱門主打、正規專輯曲、冷門 B-side
   3. 歌曲本身本地榜單名次 (songChartScore)：Top 100 (95) / Top 200 (76)，配合「歌紅人唔紅」保護公式：
      baseScore  = 0.45 * artistFame + 0.55 * artistTrackRank
      finalScore = songChartScore != null
        ? Math.max(baseScore, 0.25 * artistFame + 0.75 * songChartScore)
        : baseScore
   分級門檻：
     >= 82 → Tier 1（輕度：Top 100 / 國民金曲）
     66–81 → Tier 2（中度：Top 200 / 熱門主打與二線名曲）
     46–65 → Tier 3（重度：知名歌手專輯曲 / Side track）
     <  46 → Tier 4（印度：冷門歌手 / 深水區 B-side） */

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const rawSongs = JSON.parse(fs.readFileSync(FILE, 'utf8'));

// 0. Clean out bogus American rapper "K-Drama"/"K‐Drama" in ko, live/festival date-stamped recordings, and "City Pop" keyword-scraped junk
const LIVE_DATE_RE = /\b(festival|world\s*tour|asia\s*tour|live\s*at|budokan|tokyo\s*dome)\b.*\d{4}|\(\s*\d{4}\.\d{1,2}\.\d{1,2}\s*\)|\[\s*[^\]]*\d{4}\.\d{1,2}\.\d{1,2}[^\]]*\]/i;
const songs = rawSongs.filter(s => {
  if (s.language === 'ko' && /^k[\-\u2010\u2011]drama$/i.test(String(s.artist || '').trim())) return false;
  if (LIVE_DATE_RE.test(String(s.title || ''))) return false;
  if (s.collection === 'City Pop 復古精選' && /city\s*pop/i.test(String(s.title || ''))) return false;
  return true;
});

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
// Factor 1: Artist Fame Registry (normalized per language market via Spotify Monthly Listeners & YouTube Subs)
// S = 94 (頂流／殿堂級), A = 78 (一線主流／人氣樂團), B = 58 (中堅／知名獨立／經典單曲歌手), default C = 30
// ---------------------------------------------------------------------------
const ARTIST_FAME = {
  ja: {
    S: [
      'mrsgreenapple', 'yoasobi', '米津玄師', 'kenshiyonezu', 'official髭男', 'officialhige',
      'ado', 'vaundy', '藤井風', 'fujiikaze', '宇多田ヒカル', 'hikaruutada',
      'backnumber', 'あいみょん', 'aimyon', '星野源', 'genhoshino', 'lisa',
      'radwimps', 'oneokrock', 'kinggnu', '優里', 'yuuri', '嵐', 'arashi',
      '安室奈美恵', 'namieamuro', '浜崎あゆみ', 'ayumihamasaki',
      'サザンオールスターズ', 'southernallstars', 'スピッツ', 'spitz', 'ずっと真夜中', 'zutomayo',
    ],
    A: [
      'aimer', 'eve', 'creepynuts', 'spyair', 'kanaboon', 'flow', 'bumpofchicken',
      'asiankungfugeneration', 'saucydog', 'greeeen', '中島美嘉', 'mikanakashima',
      'glay', 'xjapan', 'サカナクション', 'sakanaction', '山下達郎', 'zard', '倖田來未',
      'daoko', 'bish', 'sawanohiroyuki', '澤野弘之',
    ],
    B: [
      '高橋洋子', 'mongol800', '瑛人', '竹内まりや', '松原みき', 'ビッケブランカ',
      '感覚ピエロ', 'beatcrusaders', '大森靖子', 'みゆな', 'mflo', '松本梨香',
    ],
  },
  ko: {
    S: [
      'bts', '방탄소년단', 'blackpink', '블랙핑크', '아이유', 'iu', 'newjeans', '뉴진스',
      'ive', '아이브', 'aespa', '에스파', 'bigbang', '빅뱅', 'gdragon', '지드래곤',
      'twice', '트와이스', 'seventeen', '세븐틴', 'gidle', '여자아이들', '아이들',
      'lesserafim', '르세라핌', 'straykids', '스트레이키즈', 'exo', '엑소',
      'redvelvet', '레드벨벳', 'day6', 'psy', '싸이', 'taeyeon', '태연',
      'girlsgeneration', '소녀시대', 'snsd', 'shinee', '샤이니', 'superjunior', '슈퍼주니어',
      'akmu', '악뮤', 'zico', '지코', 'illit', '아일릿', 'rose', '로제', 'rosé',
      'jennie', '제니', 'jisoo', '지수', 'taeyang', '태양',
    ],
    A: [
      'itzy', '있지', 'txt', '투모로우바이투게더', 'enhypen', 'nct127', 'nctdream', 'ateez',
      '2ne1', 'ikon', '아이콘', 'mamamoo', '마마무', 'hwasa', '화사', 'gummy', '거미',
      'crush', '크러쉬', 'heize', '헤이즈', 'paulkim', '폴킴', '10cm', '십센치',
      'bol4', '볼빨간사춘기', 'leemujin', '이무진', 'melomance', '멜로망스',
      'ailee', '에일리', 'davichi', '다비치', 'dean', '딘', 'loco', '로꼬',
      'tvxq', '동방신기', 'jaypark', '박재범', 'tws', 'chan', '찬열',
    ],
    B: [
      'buskerbusker', '버스커버스커', 'high4', '하이포', '박재정', '성시경', 'sungsikyung',
      '박효신', '임영웅', 'younha', '윤하', 'yoonmirae', '윤미래', 'punch', '펀치',
    ],
  },
  yue: {
    S: [
      '陳奕迅', 'easonchan', 'beyond', '張敬軒', 'hinscheung', '張學友', 'jackycheung',
      '張國榮', 'lesliecheung', '王菲', 'fayewong', '容祖兒', 'joeyyung',
      '楊千嬅', 'miriamyeung', '林家謙', 'terencelam', '張天賦', 'mccheung',
      '姜濤', 'keungto', '謝安琪', 'kaytse', '古巨基', 'leoku', '鄭秀文', 'sammicheng',
      '梅艷芳', 'anitamui', '劉德華', 'andylau', '林憶蓮', 'sandylam', '李克勤', 'hackenlee',
      '陳柏宇', 'jasonchan', 'dearjane', 'rubberband', 'twins', '側田', 'justinlo',
      '許廷鏗', 'alfredhui', '周柏豪', 'pakhochau',
    ],
    A: [
      'suppermoment', '馮允謙', 'jayfung', '衛蘭', 'janicevidal', '連詩雅', '鄭中基', 'ronaldcheng',
      '鄭伊健', 'ekincheng', '麥浚龍', 'junomak', '方皓玟', 'charmainefong',
      '陳小春', 'jordanchan', '林奕匡', 'phillam', '盧巧音', 'candylo', '陳慧嫻', 'priscillachan',
      '關淑怡', 'shirleykwan', 'serrini', 'mylittleairport', 'garetht', 'kolor',
      '陳慧琳', 'kellychen', '梁詠琪', 'gigileung', '許志安', 'andyhui', '郭富城', 'aaronkwok',
      '黎明', 'leonlai', '譚詠麟', 'alantam', 'jw',
    ],
    B: [
      '草蜢', '太極', '達明一派', '鄭欣宜', '鄧麗欣', '吳雨霏', '周國賢', '藍奕邦',
      '林欣彤', '泳兒', '洪卓立', '關智斌', '陳蕾', '柳應廷', '盧瀚霆', '呂爵安', 'aga',
    ],
  },
  zh: {
    S: [
      '周杰倫', 'jaychou', '林俊傑', 'jjlin', '鄧紫棋', 'gem', '五月天', 'mayday',
      '陳奕迅', 'easonchan', '張惠妹', 'amei', '蔡依林', 'jolintsai', 'jolin',
      '薛之謙', 'jokerxue', '李榮浩', 'lironghao', '周興哲', 'ericchou',
      '梁靜茹', 'fishleong', '孫燕姿', 'stefaniesun', 'yanzisun', '田馥甄', 'hebetien', 'hebe',
      '蘇打綠', 'sodagreen', '吳青峰', 'qingfengwu', '告五人', '王力宏', 'wangleehom',
      '陶喆', 'davidtao', '伍佰', '莫文蔚', 'karenmok', '韋禮安', 'weibird',
      '盧廣仲', 'crowdlou', '鄧麗君',
    ],
    A: [
      '徐佳瑩', 'lalahsu', '毛不易', 'maobuyi', '劉若英', '楊丞琳', '林宥嘉', 'yogalin',
      '八三夭', '光良', 'michaelwong', '王心凌', '熱狗', 'mchotdog', '落日飛車',
      '9m88', 'ozi', 'øzi', '瘦子', '張震嶽', '動力火車', '任賢齊', '張韶涵',
      '蕭敬騰', '林憶蓮', '王菲', '張學友', '陶晶瑩', '戴佩妮', '陳綺貞', '張懸',
    ],
    B: [
      '胡夏', '于文文', '蔡健雅', '魏如萱', '陳粒', '房東的貓', '茄子蛋', '草東沒有派對',
      '老王樂隊', '理想混蛋', '高爾宣', '周深', '汪蘇瀧', '許嵩',
    ],
  },
  en: {
    S: [
      'taylorswift', 'theweeknd', 'brunomars', 'edsheeran', 'billieeilish', 'adele',
      'ladygaga', 'justinbieber', 'drake', 'coldplay', 'rihanna', 'beyonce', 'beyoncé',
      'michaeljackson', 'queen', 'arianagrande', 'dualipa', 'eminem', 'kendricklamar',
      'maroon5', 'postmalone', 'sabrinacarpenter', 'harrystyles', 'oliviarodrigo',
      'mileycyrus', 'samsmith', 'lanadelrey', 'thebeatles',
    ],
    A: [
      'imaginedragons', 'onerepublic', 'nirvana', 'oasis', 'greenday', 'redhotchilipeppers',
      'radiohead', 'foofighters', 'eltonjohn', 'avicii', 'davidguetta', 'camilacabello',
      'shawnmendes', 'thechainsmokers', 'alanwalker', 'morganwallen', 'johnnycash',
      'bonjovi', 'eagles', 'gunsnroses', 'mariahcarey', 'pharrellwilliams', 'markronson',
      'charlieputh', 'wizkhalifa', 'kanyewest', 'travisscott', 'justintimberlake',
      'johnlennon', 'johnlegend', 'lukecombs', 'muse', 'linkinpark', 'pinkfloyd',
    ],
    B: [
      'lewiscapaldi', 'glassanimals', 'gotye', 'passenger', 'aha', 'toto', 'wham',
      'thekillers', 'thepolice', 'hozier', 'vancejoy', 'snowpatrol', 'jamesarthur',
      'keane', 'bastille', 'fosterthepeople', 'fun', 'carlyraejepsen',
    ],
  },
};

function getArtistFame(song) {
  const reg = ARTIST_FAME[song.language];
  const na = normArtist(song.artist);
  if (reg) {
    if (reg.S.some(a => na.includes(normArtist(a)))) return 94;
    if (reg.A.some(a => na.includes(normArtist(a)))) return 78;
    if (reg.B.some(a => na.includes(normArtist(a)))) return 58;
  }
  return 30; // C-tier / niche / obscure artist
}

// ---------------------------------------------------------------------------
// Factor 3: Local Chart Rules (Top 100 -> 95, Top 200 / Notable Hits -> 76)
// Strictly requires BOTH artist + title match so generic titles never false-positive!
// ---------------------------------------------------------------------------
const TOP100_RULES = {
  ja: [
    [['mrsgreenapple', 'ミセス'], ['ライラック', 'lilac', 'ダーリン', 'darling', 'クスシキ', 'kusushiki', 'ケセラセラ', 'queserasera', 'ビターバカンス', 'bittervacances', 'soranji', '青と夏', 'aotonatsu', '点描の唄', 'インフェルノ', 'ダンスホール']],
    [['米津玄師', 'kenshiyonezu', 'daoko'], ['lemon', 'irisout', 'plazma', 'kickback', 'bowandarrow', 'loser', 'ピースサイン', 'peacesign', '打上花火', 'uchiagehanabi', '馬と鹿', 'umatoshika', '感電', 'kanden', 'flamingo', 'orion', '死神', 'shinigami', 'janedoe', '灰色と青', 'haiirotoao', '春雷', 'shunrai', 'm87']],
    [['yoasobi'], ['アイドル', 'idol', '夜に駆ける', '怪物', '祝福', '群青', '勇者', 'ハルジオン', 'もう少しだけ', '三原色', '大正浪漫', '優しい彗星', 'アンコール', 'あの夢をなぞって']],
    [['official髭男', 'officialhige', '髭男'], ['pretender', 'subtitle', 'crybaby', 'ミックスナッツ', 'ilove', '宿命', 'yesterday', '115万キロのフィルム', 'ノーダウト', 'standbyyou']],
    [['ado'], ['うっせぇわ', '新時代', '踊', '唱', '私は最強', 'ギラギラ', '逆光', '阿修羅ちゃん', 'ウタカタララバイ']],
    [['vaundy'], ['怪獣の花唄', '踊り子', '不可幸力', '東京フラッシュ', 'napori', 'タイムパラドックス', '恋風邪にのせて']],
    [['星野源', 'genhoshino'], ['恋', 'koi', '喜劇', 'comedy', 'sun', 'ドラえもん', 'doraemon', 'アイデア', 'idea', '不思議', 'fushigi']],
    [['宇多田ヒカル', 'hikaruutada'], ['firstlove', 'automatic', 'onelastkiss', 'beautifulworld', 'pinkblood', 'sakuraドロップス', 'flavoroflife', 'prisoneroflove']],
    [['lisa'], ['紅蓮華', '炎', '明け星', 'catchthemoment', 'crossingfield']],
    [['aimer'], ['残響散歌', 'カタオモイ', '蝶々結び']],
    [['spyair'], ['イマジネーション', '現状ディストラクション', 'サムライハート', 'オレンジ']],
    [['kanaboon'], ['シルエット', 'ないものねだり']],
    [['flow'], ['go', 'sign', 'colors']],
    [['eve'], ['廻廻奇譚', 'ドラマツルギー', 'お気に召すまま']],
    [['creepynuts'], ['blingbangbangborn', 'オトノケ', 'otonoke', 'のびしろ', 'よふかしのうた']],
    [['優里', 'yuuri'], ['ドライフラワー', 'driedflower', 'ベテルギウス', 'betelgeuse', 'レオ', 'leo', 'シャッター', 'shutter', 'ビリミリオン', 'billimillion']],
    [['藤井風', 'fujiikaze'], ['死ぬのがいいわ', 'きらり', 'まつり', '満ちてゆく', '花', '何なんw']],
    [['あいみょん', 'aimyon'], ['マリーゴールド', '裸の心', '君はロックを聴かない', '今夜このまま', '愛を伝えたいだとか']],
    [['ずっと真夜中', 'zutomayo'], ['秒針を噛む', 'お勉強しといてよ', '勘冴えて悔しいわ']],
    [['backnumber'], ['クリスマスソング', '高嶺の花子さん', '水平線', 'ハッピーエンド', 'ヒロイン']],
    [['サカナクション', 'sakanaction'], ['怪獣', '新宝島']],
    [['radwimps'], ['前前前世', 'なんでもないや', 'スパークル', '愛にできることはまだあるかい']],
    [['高橋洋子'], ['残酷な天使のテーゼ']],
    [['zard'], ['負けないで', 'マイフレンド']],
    [['スピッツ', 'spitz'], ['チェリー', 'ロビンソン', '空も飛べるはず', '美しい鰭', '楓']],
    [['サザンオールスターズ', 'southernallstars'], ['tsunami', '真夏の果実', 'manatsunokajitsu', '希望の轍', 'kibonowadachi', '勝手にシンドバッド']],
    [['mongol800'], ['小さな恋のうた']],
    [['安室奈美恵', 'namieamuro'], ['canyoucelebrate', 'hero', 'babydontcry', 'dontwannacry']],
    [['浜崎あゆみ', 'ayumihamasaki'], ['m', 'seasons', 'boysgirls', 'evolution']],
    [['嵐', 'arashi'], ['lovesosweet', 'onelove', 'arashi', 'happiness', 'monster', 'truth']],
    [['中島美嘉', 'mikanakashima'], ['雪の華', 'glamoroussky']],
    [['oneokrock'], ['whereveryouare', 'thebeginning', '完全感覚dreamer']],
    [['asiankungfugeneration'], ['リライト', 'ソラニン']],
    [['bumpofchicken'], ['天体観測', 'souvenir']],
    [['kinggnu'], ['白日', '一途', 'specialz', '逆夢']],
    [['saucydog'], ['シンデレラボーイ']],
    [['greeeen'], ['キセキ', '愛唄', '遥か']],
    [['瑛人'], ['香水']],
    [['松原みき'], ['真夜中のドア']],
    [['竹内まりや'], ['plasticlove']],
    [['山下達郎'], ['rideontime', 'クリスマスイブ']],
  ],
  ko: [
    [['아이유', 'iu'], ['좋은날', 'goodday', '밤편지', 'throughthenight', 'blueming', 'lilac', '라일락', 'celebrity', '에잇', 'eight', 'palette', '팔레트', '금요일에만나요', '너랑나', '스물셋', '분홍신', 'holssi', '홀씨', 'strawberrymoon', 'bbibbi', '삐삐', 'lovewinsall']],
    [['newjeans', '뉴진스'], ['ditto', 'hypeboy', 'omg', 'supershy', 'eta', 'attention', 'howsweet', 'supernatural']],
    [['ive', '아이브'], ['lovedive', 'afterlike', 'iam', 'kitsch', 'eleven', 'baddie', 'heya', '해야', 'rebelheart', 'bangbang']],
    [['aespa', '에스파'], ['supernova', 'armageddon', 'whiplash', 'nextlevel', 'spicy', 'drama', 'savage', 'blackmamba', 'dreamscometrue']],
    [['gidle', '여자아이들', '아이들'], ['tomboy', 'nxde', 'queencard', '퀸카', 'fate', '나는아픈건딱질색이니까', 'latata', 'hwaa']],
    [['bts', '방탄소년단'], ['dynamite', 'butter', '봄날', 'springday', '작은것들을위한시', 'boywithluv', 'permissiontodance', 'dna', 'fakelove', 'idol', '피땀눈물', 'bloodsweattears', 'micdrop', 'lifegoeson', 'ineedu', 'fire', '불타오르네']],
    [['blackpink', '블랙핑크'], ['뚜두뚜두', 'ddududdudu', 'killthislove', 'howyoulikethat', 'pinkvenom', 'shutdown', 'lovesickgirls', '마지막처럼', 'asifitsyourlast', 'boombayah', '붐바야', '휘파람', 'whistle', '불장난', 'playingwithfire']],
    [['rose', '로제', 'rosé'], ['apt', 'ontheground', 'gone']],
    [['jennie', '제니'], ['solo']],
    [['jisoo', '지수'], ['flower', '꽃']],
    [['bigbang', '빅뱅'], ['뱅뱅뱅', 'bangbangbang', 'fantasticbaby', '하루하루', 'haruharu', '거짓말', 'lies', 'loser', 'baebae', '봄여름가을겨울', 'stilllife', '맨정신', 'sober', '에라모르겠다', 'fxxkit']],
    [['gdragon', '지드래곤'], ['toobad', 'power', '삐딱하게', 'crooked', '무제', 'untitled2014', 'heartbreaker']],
    [['taeyang', '태양'], ['눈코입', 'eyesnoselips']],
    [['hwasa', '화사'], ['goodgoodbye', '마리아', 'maria', '멍청이', 'twit']],
    [['lesserafim', '르세라핌'], ['antifragile', 'fearless', 'unforgiven', 'perfectnight', 'easy', 'crazy', 'smart', '이브프시케그리고푸른수염의아내']],
    [['twice', '트와이스'], ['tt', 'cheerup', 'fancy', 'whatislove', 'feelspecial', 'likey', 'knockknock', 'dancethenightaway', 'yesoryes', 'icantstopme']],
    [['illit', '아일릿'], ['magnetic']],
    [['tws'], ['plottwist', '첫만남은계획대로되지않아']],
    [['day6'], ['예뻤어', 'youwerebeautiful', '한페이지가될수있게', 'timeofourlife', 'welcometotheshow', 'happy', '녹아내려요']],
    [['seventeen', '세븐틴'], ['손오공', 'super', '아주nice', 'verynice', '울고싶지않아', 'dontwannacry', 'hot', '음악의신', 'godofmusic', 'maestro']],
    [['straykids', '스트레이키즈'], ['神메뉴', 'godsmenu', 'backdoor', 'maniac', '특', 'sclass', '락', 'lalalala', 'chkchkboom']],
    [['exo', '엑소'], ['으르렁', 'growl', 'loveshot', 'callmebaby', 'monster', 'kokobop', '첫눈']],
    [['redvelvet', '레드벨벳'], ['psycho', '빨간맛', 'redflavor', 'badboy', 'peekaboo', 'feelmyrhythm', 'russianroulette']],
    [['girlsgeneration', '소녀시대', 'snsd'], ['gee', '소원을말해봐', 'genie', 'intothenewworld', '다시만난세계']],
    [['taeyeon', '태연'], ['tox', 'invu', 'fine', 'rain', 'i', 'weekend', '사계', 'fourseasons']],
    [['zico', '지코'], ['아무노래', 'anysong', 'spot', 'boysandgirls']],
    [['akmu', '악뮤', '악동뮤지션'], ['lovelee', '어떻게이별까지사랑하겠어', '200', 'givelove', 'nakka', '오랜날오랜밤']],
    [['ikon', '아이콘'], ['사랑을했다', 'lovescenario']],
    [['superjunior', '슈퍼주니어'], ['sorrysorry']],
    [['shinee', '샤이니'], ['링딩동', 'ringdingdong', 'sherlock', 'view', 'replay', '누난너무예뻐']],
    [['tvxq', '동방신기'], ['미로틱', 'mirotic']],
    [['psy', '싸이'], ['강남스타일', 'gangnamstyle']],
    [['버스커버스커', 'buskerbusker'], ['벚꽃엔딩']],
    [['박재정'], ['헤어지자말해요']],
    [['하이포', 'high4'], ['봄사랑벚꽃말고']],
    [['heize', '헤이즈'], ['비도오고그래서', '헤픈우연']],
    [['폴킴', 'paulkim'], ['모든날모든순간', '너를만나']],
    [['성시경', 'sungsikyung'], ['너의모든순간']],
    [['에일리', 'ailee'], ['첫눈처럼너에게가겠다']],
    [['크러쉬', 'crush'], ['beautiful']],
    [['찬열', 'chanyeol', '펀치', 'punch'], ['staywithme']],
    [['윤미래', 'yoonmirae'], ['always']],
    [['거미', 'gummy'], ['youaremyeverything']],
    [['멜로망스', 'melomance'], ['선물', '사랑인가봐']],
    [['이무진', 'leemujin'], ['신호등', '에피소드']],
    [['임영웅'], ['사랑은늘도망가']],
    [['10cm', '십센치'], ['봄이좋냐', '폰서트']],
    [['볼빨간사춘기', 'bol4'], ['우주를줄게', '썸탈꺼야']],
    [['박효신'], ['눈의꽃']],
  ],
  yue: [
    [['beyond'], ['海闊天空', '光輝歲月', '真的愛你', '喜歡你', '情人', '冷雨夜', '不再猶豫', '長城', '大地']],
    [['陳奕迅', 'easonchan'], ['浮誇', 'k歌之王', '明年今日', '富士山下', '單車', '夕陽無限好', '陀飛輪', '葡萄成熟時', '無條件', '任我行', '最佳損友', '十面埋伏', '歲月如歌', '十年', '淘汰', '愛情轉移', '好久不見']],
    [['張敬軒', 'hinscheung'], ['酷愛', '櫻花樹下', '春秋', '青春常駐', '俏郎君', '隱形遊樂場', '某種老朋友', '斷點', '只是太愛你']],
    [['張天賦', 'mccheung', 'mc張天賦'], ['記憶棉', '反對無效', '世一', '老派約會之必要', '小心地滑']],
    [['姜濤', 'keungto'], ['矇著嘴說愛你', '鏡中鏡']],
    [['張學友', 'jackycheung'], ['吻別', '每天愛你多一些', '一生中最愛', '李香蘭']],
    [['張國榮', 'lesliecheung'], ['追', '風繼續吹', 'monica', '左右手']],
    [['王菲', 'fayewong'], ['暗湧', '約定', '紅豆', '容易受傷的女人', '執迷不悔', '曖昧', '棋子']],
    [['容祖兒', 'joeyyung'], ['痛愛', '心淡', '我的驕傲', '續集', '山林道']],
    [['楊千嬅', 'miriamyeung'], ['少女的祈禱', '可惜我是水瓶座', '小城大事', '野孩子']],
    [['謝安琪', 'kaytse'], ['鍾無豔', '喜帖街', '年度之歌', '山林道']],
    [['陳柏宇', 'jasonchan'], ['你瞞我瞞', '別來無恙', '霸氣情歌']],
    [['古巨基', 'leoku'], ['必殺技', '愛與誠', '愛得太遲']],
    [['陳小春', 'jordanchan'], ['相依為命', '獻世']],
    [['側田', 'justinlo'], ['命硬', '男人ktv']],
    [['林家謙', 'terencelam'], ['一人之境', '神奇的糊塗魔藥', '時光倒流一句話']],
    [['許廷鏗', 'alfredhui'], ['青春頌', '螞蟻']],
    [['周柏豪', 'pakhochau'], ['一事無成', '傳聞']],
    [['林奕匡', 'phillam'], ['高山低谷', '有人共鳴']],
    [['鄭中基', 'ronaldcheng'], ['無賴']],
    [['盧巧音', 'candylo'], ['好心分手']],
    [['陳慧嫻', 'priscillachan'], ['千千闋歌']],
    [['劉德華', 'andylau'], ['無間道', '一起走過的日子']],
    [['鄭伊健', 'ekincheng'], ['友情歲月']],
    [['郭富城', 'aaronkwok'], ['強']],
    [['麥浚龍', 'junomak'], ['羅生門', '念念不忘', '耿耿於懷']],
    [['方皓玟', 'charmainefong'], ['你是你本身的傳奇', '分手總約在雨天']],
    [['rubberband'], ['發現號', '未來見', '小涼伴']],
    [['suppermoment'], ['無盡', '幸福之歌']],
    [['dearjane'], ['不許你注定一人', '哪裡只得我共你', '銀河修理員']],
    [['jw'], ['矛盾一生']],
  ],
  zh: [
    [['周杰倫', 'jaychou'], ['晴天', '七里香', '告白氣球', '稻香', '簡單愛', '青花瓷', '擱淺', '安靜', '夜曲', '髮如雪', '說好的幸福呢', '一路向北', '不能說的秘密', '蘭亭序']],
    [['林俊傑', 'jjlin'], ['江南', '修煉愛情', '不為誰而作的歌', '她說', '背對背擁抱', '小酒窩', '那些你很冒險的夢', '曹操']],
    [['陳奕迅', 'easonchan'], ['十年', '愛情轉移', '浮誇', '孤勇者', '讓我留在你身邊', '好久不見', '淘汰']],
    [['鄧紫棋', 'gem'], ['光年之外', '泡沫', '喜歡你', '倒數', '句號', '來自天堂的魔鬼', '摩天動物園']],
    [['五月天', 'mayday'], ['突然好想你', '倔強', '知足', '溫柔', '離開地球表面', '後來的我們', '頑固']],
    [['張惠妹', 'amei'], ['聽海', '三天三夜', '連名帶姓']],
    [['蔡依林', 'jolintsai', 'jolin'], ['日不落', '倒帶', '舞孃', '說愛你', '愛情三十六計']],
    [['薛之謙', 'jokerxue'], ['演員', '醜八怪', '剛剛好']],
    [['李榮浩', 'lironghao'], ['年少有為', '李白', '模特', '烏梅子醬']],
    [['周興哲', 'ericchou'], ['以後別做朋友', '怎麼了', '你啊你啊']],
    [['梁靜茹', 'fishleong'], ['勇氣', '可惜不是你', '情歌']],
    [['孫燕姿', 'stefaniesun', 'yanzisun'], ['我懷念的', '天黑黑', '遇見', '綠光']],
    [['田馥甄', 'hebe', 'hebetien'], ['小幸運', '寂寞寂寞就好']],
    [['蘇打綠', 'sodagreen', '吳青峰', 'qingfengwu'], ['小情歌', '無與倫比的美麗']],
    [['光良', 'michaelwong'], ['童話']],
    [['韋禮安', 'weibird'], ['如果可以']],
    [['八三夭'], ['想見你想見你想見你']],
    [['胡夏'], ['那些年']],
    [['盧廣仲', 'crowdlou'], ['刻在我心底的名字', '魚仔', '幾分之幾']],
    [['于文文'], ['體面']],
    [['劉若英'], ['後來']],
    [['鄧麗君'], ['月亮代表我的心', '甜蜜蜜']],
    [['王心凌'], ['愛你']],
    [['告五人'], ['披星戴月的想你', '愛人錯過']],
  ],
  en: [
    [['brunomars', 'ladygaga'], ['diewithasmile', 'apt', 'pokerface', 'badromance', 'shallow', 'justthewayyouare', 'uptownfunk']],
    [['billieeilish'], ['birdsofafeather', 'badguy', 'lovely', 'oceaneyes']],
    [['sabrinacarpenter'], ['espresso']],
    [['theweeknd'], ['blindinglights', 'starboy', 'savemytears', 'thehills', 'cantfeelmyface']],
    [['edsheeran'], ['shapeofyou', 'thinkingoutloud', 'perfect', 'photograph', 'badhabits']],
    [['markronson'], ['uptownfunk']],
    [['taylorswift'], ['cruelsummer', 'antihero', 'lovestory', 'blankspace', 'shakeitoff']],
    [['mileycyrus'], ['flowers']],
    [['harrystyles'], ['asitwas']],
    [['dualipa'], ['levitating', 'dontstartnow', 'newrules']],
    [['oliviarodrigo'], ['driverslicense', 'vampire', 'good4u']],
    [['glassanimals'], ['heatwaves']],
    [['lewiscapaldi'], ['someoneyouloved']],
    [['samsmith'], ['staywithme']],
    [['pharrellwilliams'], ['happy']],
    [['adele'], ['hello', 'rollinginthedeep', 'someonelikeyou', 'easyonme']],
    [['justinbieber'], ['sorry', 'loveyourself', 'peaches', 'stay']],
    [['queen'], ['bohemianrhapsody', 'dontstopmenow', 'wewillrockyou', 'wearethechampions']],
    [['michaeljackson'], ['billiejean', 'beatit', 'thriller', 'smoothcriminal']],
    [['nirvana'], ['smellsliketeenspirit']],
    [['oasis'], ['wonderwall']],
    [['coldplay'], ['yellow', 'vivalavida', 'fixyou', 'clocks']],
    [['imaginedragons'], ['believer', 'thunder', 'radioactive']],
    [['onerepublic'], ['countingstars']],
    [['wizkhalifa', 'charlieputh'], ['seeyouagain']],
    [['maroon5'], ['sugar', 'payphone', 'moveslikejagger']],
    [['drake'], ['godsplan', 'onedance', 'hotlinebling']],
    [['kendricklamar'], ['humble', 'notlikeus']],
    [['eminem'], ['loseyourself', 'stan', 'mockingbird', 'withoutme']],
    [['postmalone'], ['sunflower', 'circles', 'rockstar']],
    [['arianagrande'], ['7rings', 'sevenrings', 'thankunext']],
    [['camilacabello', 'shawnmendes'], ['senorita', 'havana']],
    [['thechainsmokers'], ['closer', 'somethingjustlikethis']],
    [['avicii'], ['wakemeup']],
    [['alanwalker'], ['faded', 'alone']],
    [['eagles'], ['hotelcalifornia']],
    [['gunsnroses'], ['sweetchildomine']],
    [['bonjovi'], ['livinonaprayer']],
    [['johnlennon'], ['imagine']],
    [['thebeatles'], ['letitbe', 'heyjude', 'yesterday']],
    [['mariahcarey'], ['alliwantforchristmasisyou']],
    [['wham'], ['lastchristmas']],
    [['aha'], ['takeonme']],
    [['toto'], ['africa']],
    [['thepolice'], ['everybreathyoutake']],
    [['thekillers'], ['mrbrightside']],
    [['radiohead'], ['creep']],
    [['redhotchilipeppers'], ['californication', 'underthebridge']],
    [['greenday'], ['basketcase', 'boulevardofbrokendreams']],
    [['beyonce', 'beyoncé'], ['crazyinlove', 'singleladies']],
    [['johnlegend'], ['allofme']],
  ],
};

function isTop100Hit(song) {
  const rules = TOP100_RULES[song.language];
  if (!rules) return false;
  const na = normArtist(song.artist);
  const nt = norm(song.title);
  for (const [artists, titles] of rules) {
    if (artists.some(a => na.includes(normArtist(a)))) {
      if (titles.some(t => norm(t) === nt)) return true;
    }
  }
  return false;
}

const OBSCURE_TITLE = /\b(remix|mix|demo|acoustic|version|ver\.|edit|extended|rework|dub|live|session|take\s*\d|part\s*\d|pt\.?\s*\d|interlude|skit|bonus|hidden|from\s*the\s*first\s*take)\b|〜|～/i;
const CLEAN_REMASTER = /\(\s*\d{4}\s*remaster(?:ed)?\s*\)|\[\s*\d{4}\s*remaster(?:ed)?\s*\]|\(\s*remastered\s*\d{4}\s*\)/i;

// Group by language | artist (preserving original catalog order which correlates with iTunes search popularity!)
const groups = new Map();
for (const s of songs) {
  const k = `${s.language}|${s.artist}`;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(s);
}

for (const list of groups.values()) {
  const n = list.length;
  // Sort lightly so hand-curated seeds (id <= 206) and clean titles come first while preserving iTunes rank order
  const ranked = list.map((s, origIdx) => {
    const artistFame = getArtistFame(s);
    const isExactRemaster = CLEAN_REMASTER.test(s.title);
    const isAlt = !isExactRemaster && OBSCURE_TITLE.test(s.title);
    const isTop100 = isTop100Hit(s);
    const isSeed = s.id <= 206;
    return { s, origIdx, artistFame, isAlt, isTop100, isSeed };
  });

  // Within artist, order by: Top 100 -> Seed -> Clean studio track -> original catalog order (iTunes popularity)
  ranked.sort((a, b) => {
    const rankScore = x =>
      (x.isTop100 && !x.isAlt ? 500 : 0) +
      (x.isSeed ? 200 : 0) +
      (x.isAlt ? -150 : 0) -
      x.origIdx * 0.5;
    return rankScore(b) - rankScore(a);
  });

  ranked.forEach((x, idx) => {
    // Factor 2: artistTrackRank (0-100)
    let trackRank;
    if (x.isTop100 && !x.isAlt) {
      trackRank = 95;
    } else if (x.isSeed && !x.isAlt) {
      trackRank = 78;
    } else if (x.isAlt) {
      trackRank = Math.max(15, 36 - idx * 0.3);
    } else if (n <= 3) {
      // Single/small-catalog artist: don't inflate obscure artists into Tier 2!
      // Only B/A/S artists get solid trackRank; C-tier singletons stay low unless Top 100 ("歌紅人唔紅")
      trackRank = x.artistFame >= 74 ? 72 : x.artistFame >= 55 ? 58 : 38;
    } else {
      const pct = idx / n;
      if (idx < 8 && pct < 0.20) trackRank = 74 - idx * 1.5;      // Artist's Top ~2-8 popular singles (Top 200 zone)
      else if (idx < 18 && pct < 0.45) trackRank = 58 - pct * 25; // Known album cuts
      else if (pct < 0.75) trackRank = 42 - pct * 15;             // Side tracks
      else trackRank = 26 - pct * 10;                             // Deep cuts
    }

    // Factor 3: songChartScore (Top 100 = 95, Top 200 / seed = 76)
    let chartScore = null;
    if (x.isTop100 && !x.isAlt) chartScore = 95;
    else if (x.isTop100 && x.isAlt) chartScore = 74;
    else if (x.isSeed && !x.isAlt) chartScore = 76;

    // Balanced 3-factor blend + "歌紅人唔紅" protection
    const baseScore = 0.45 * x.artistFame + 0.55 * trackRank;
    const finalScore = chartScore != null
      ? Math.max(baseScore, 0.25 * x.artistFame + 0.75 * chartScore)
      : baseScore;

    // Tier 1 (輕度) strictly requires BOTH:
    //   1) High Artist/Group/Band Fame (S/A-tier >= 74)
    //   2) High Song Fame (Top 100 mega-hit, clean studio version)
    // "歌紅人唔紅" (B/C-tier artist with a Top 100 hit) is protected in Tier 2 (中度), never buried in Tier 4!
    let tier;
    if (x.artistFame >= 74 && x.isTop100 && !x.isAlt && finalScore >= 82) {
      tier = 1;
    } else if (finalScore >= 66 || (x.isTop100 && !x.isAlt)) {
      tier = 2;
    } else if (finalScore >= 46) {
      tier = 3;
    } else {
      tier = 4;
    }

    x.s.tier = tier;
    x.s.popularity = Math.round(finalScore);
  });
}

fs.writeFileSync(FILE, JSON.stringify(songs, null, 2) + '\n', 'utf8');

console.log(`Removed bogus K-Drama & live date tracks: ${rawSongs.length - songs.length}, Remaining: ${songs.length}`);
const byLangTier = {};
for (const s of songs) {
  byLangTier[s.language] = byLangTier[s.language] || { 1: 0, 2: 0, 3: 0, 4: 0 };
  byLangTier[s.language][s.tier]++;
}
console.log('Tier distribution by language:', byLangTier);

console.log('\nSanity check — "歌紅人唔紅" & obscure artists:');
for (const check of [
  { title: '残酷な天使のテーゼ', artist: '高橋洋子' },
  { title: '那些年', artist: '胡夏' },
  { title: '봄 사랑 벚꽃 말고', artist: '하이포' },
  { title: 'アニマル1のうた', artist: '鶴間えり' },
  { title: '十年', artist: 'Eason Chan' },
]) {
  const hit = songs.find(s => s.title.includes(check.title) && s.artist.includes(check.artist));
  console.log(`  ${check.artist} - ${check.title}:`, hit ? `tier=${hit.tier}, popularity=${hit.popularity}` : 'NOT FOUND');
}
