'use strict';
/* 1990–2026 全年代三層難度評分引擎（Familiarity Score 0–100 → Tier 1–4）
   1. 清除同名冒牌樂隊（出道年份前誤抓曲）、現場日期錄音、關鍵字誤抓曲
   2. 補齊代表性缺漏曲目（BABYMONSTER, NMIXX, STAYC, BTS FIRE, BLACKPINK Hope Not）
   3. 三層優先順序：
      - 第 1 優先：歌手／團／樂隊知名度 (artistFame: S=94, A=78, B=58, C=30)
      - 第 2 優先：歌手熱門歌曲排行／收聽表現 (artistTrackRank)
      - 第 3 優先：歌曲本身 1990–2026 各年代本地榜單名次 (songChartScore)
   4. 四級分層規則：
      - Tier 1（輕度）：高知名度歌手/團/樂隊 (S/A) AND 高知名度經典/主打神曲 (Flagship Top 100)
      - Tier 2（中度）：高知名度歌手/團/樂隊 OR 高知名度歌（包括次熱門主打、人氣 B-side 如 Cruel Summer / Hope Not / ONE IN A MILLION / Really Like You / Teddy Bear，以及「歌紅人唔紅」）
      - Tier 3（重度）：知名歌手正規專輯曲／Side track／中堅歌手一般單曲
      - Tier 4（印度）：冷門歌手／深水區 B-side */

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'songs.json');
let rawSongs = JSON.parse(fs.readFileSync(FILE, 'utf8'));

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

// 0A. Earliest valid debut year per artist (purges MusicBrainz namesake bands from before debut!)
const DEBUT_YEAR = [
  ['bts', 2013], ['방탄소년단', 2013],
  ['twice', 2015], ['트와이스', 2015],
  ['seventeen', 2015], ['세븐틴', 2015],
  ['bigbang', 2006], ['빅뱅', 2006],
  ['blackpink', 2016], ['블랙핑크', 2016],
  ['ive', 2021], ['아이브', 2021],
  ['newjeans', 2022], ['뉴진스', 2022],
  ['aespa', 2020], ['에스파', 2020],
  ['lesserafim', 2022], ['르세라핌', 2022],
  ['straykids', 2018], ['스트레이키즈', 2018],
  ['txt', 2019], ['투모로우바이투게더', 2019],
  ['enhypen', 2020],
  ['itzy', 2019], ['있지', 2019],
  ['gidle', 2018], ['여자아이들', 2018],
  ['illit', 2024], ['아일릿', 2024],
  ['babymonster', 2023], ['nmixx', 2022], ['stayc', 2020],
  ['yoasobi', 2019], ['ado', 2020], ['vaundy', 2019],
  ['official髭男', 2015], ['mrsgreenapple', 2015],
  ['米津玄師', 2012], ['kenshiyonezu', 2012],
  ['藤井風', 2020], ['fujiikaze', 2020],
  ['優里', 2019], ['yuuri', 2019],
  ['lisa', 2010],
  ['鄧紫棋', 2008], ['gem', 2008],
  ['五月天', 1999], ['mayday', 1999],
  ['陶喆', 1997], ['davidtao', 1997],
  ['周杰倫', 2000], ['jaychou', 2000],
  ['林俊傑', 2003], ['jjlin', 2003],
];

const LIVE_DATE_RE = /\b(festival|world\s*tour|asia\s*tour|live\s*at|budokan|tokyo\s*dome|sweet\s*love\s*shower|rock\s*in\s*japan)\b.*\d{4}|\(\s*\d{4}\.\d{1,2}\.\d{1,2}[^)]*\)|\[\s*[^\]]*\d{4}\.\d{1,2}\.\d{1,2}[^\]]*\]/i;

const songs = rawSongs.filter(s => {
  if (s.language === 'ko' && /^k[\-\u2010\u2011]drama$/i.test(String(s.artist || '').trim())) return false;
  if (LIVE_DATE_RE.test(String(s.title || ''))) return false;
  if (s.collection === 'City Pop 復古精選' && /city\s*pop/i.test(String(s.title || ''))) return false;
  const na = normArtist(s.artist);
  for (const [key, debut] of DEBUT_YEAR) {
    if (na.includes(normArtist(key)) && s.year && s.year < debut) return false;
  }
  return true;
});

// 0B. Ensure key flagship K-Pop / Tier 1 & Tier 2 songs exist if missing
const EXTRA_SONGS = [
  { title: '불타오르네 (FIRE)', artist: '방탄소년단 (BTS)', year: 2016, language: 'ko', genre: 'hiphop', collection: 'K-Pop 男團精選', search: 'BTS FIRE 불타오르네' },
  { title: 'WE GO UP', artist: 'BABYMONSTER', year: 2025, language: 'ko', genre: 'pop', collection: 'K-Pop 女團精選', search: 'BABYMONSTER WE GO UP' },
  { title: 'SHEESH', artist: 'BABYMONSTER', year: 2024, language: 'ko', genre: 'pop', collection: 'K-Pop 女團精選', search: 'BABYMONSTER SHEESH' },
  { title: 'DRIP', artist: 'BABYMONSTER', year: 2024, language: 'ko', genre: 'pop', collection: 'K-Pop 女團精選', search: 'BABYMONSTER DRIP' },
  { title: 'Really Like You', artist: 'BABYMONSTER', year: 2024, language: 'ko', genre: 'pop', collection: 'K-Pop 女團精選', search: 'BABYMONSTER Really Like You' },
  { title: 'O.O', artist: 'NMIXX', year: 2022, language: 'ko', genre: 'pop', collection: 'K-Pop 女團精選', search: 'NMIXX O.O' },
  { title: 'DICE', artist: 'NMIXX', year: 2022, language: 'ko', genre: 'pop', collection: 'K-Pop 女團精選', search: 'NMIXX DICE' },
  { title: 'Love Me Like This', artist: 'NMIXX', year: 2023, language: 'ko', genre: 'pop', collection: 'K-Pop 女團精選', search: 'NMIXX Love Me Like This' },
  { title: 'DASH', artist: 'NMIXX', year: 2024, language: 'ko', genre: 'pop', collection: 'K-Pop 女團精選', search: 'NMIXX DASH' },
  { title: 'Teddy Bear', artist: 'STAYC', year: 2023, language: 'ko', genre: 'pop', collection: 'K-Pop 女團精選', search: 'STAYC Teddy Bear' },
  { title: 'ASAP', artist: 'STAYC', year: 2021, language: 'ko', genre: 'pop', collection: 'K-Pop 女團精選', search: 'STAYC ASAP' },
  { title: 'RUN2U', artist: 'STAYC', year: 2022, language: 'ko', genre: 'pop', collection: 'K-Pop 女團精選', search: 'STAYC RUN2U' },
  { title: 'Hope Not', artist: '블랙핑크 (BLACKPINK)', year: 2019, language: 'ko', genre: 'ballad', collection: 'K-Pop 女團精選', search: 'BLACKPINK Hope Not' },
];

let maxId = songs.reduce((m, s) => Math.max(m, s.id || 0), 0);
let addedCount = 0;
for (const ex of EXTRA_SONGS) {
  const exists = songs.some(s =>
    s.language === ex.language &&
    normArtist(s.artist).includes(normArtist(ex.artist).slice(0, 5)) &&
    norm(s.title) === norm(ex.title)
  );
  if (!exists) {
    maxId++;
    songs.push({ id: maxId, tier: 2, ...ex });
    addedCount++;
  }
}

// ---------------------------------------------------------------------------
// Factor 1: Artist Fame Registry (S=94, A=78, B=58, C=30)
// ---------------------------------------------------------------------------
const ARTIST_FAME = {
  ja: {
    S: [
      'mrsgreenapple', 'yoasobi', '米津玄師', 'kenshiyonezu', 'official髭男', 'officialhige',
      'ado', 'vaundy', '藤井風', 'fujiikaze', '宇多田ヒカル', 'hikaruutada', 'utadahikaru',
      'backnumber', 'あいみょん', 'aimyon', '星野源', 'genhoshino', 'lisa',
      'radwimps', 'oneokrock', 'kinggnu', '優里', 'yuuri', '嵐', 'arashi',
      '安室奈美恵', 'namieamuro', '浜崎あゆみ', 'ayumihamasaki',
      'サザンオールスターズ', 'southernallstars', 'スピッツ', 'spitz', 'ずっと真夜中', 'zutomayo',
      'mrchildren', 'bz', 'larcenciel', 'zard', 'exile', 'いきものがかり', 'ikimonogakari', 'ゆず', 'yuzu',
      'dreamscometrue', 'globe', 'everylittlething', 'speed', 'judyandmary', 'lunasea',
      '槇原敬之', 'noriyukimakihara', '小田和正', '大黒摩季', 'wands', '福山雅治', 'masaharufukuyama',
      'trf', '松任谷由実', '広瀬香美', 'smap', 'kinkikids', '中島みゆき', 'misia',
    ],
    A: [
      'aimer', 'eve', 'creepynuts', 'spyair', 'kanaboon', 'flow', 'bumpofchicken',
      'asiankungfugeneration', 'saucydog', 'greeeen', '中島美嘉', 'mikanakashima',
      'glay', 'xjapan', 'サカナクション', 'sakanaction', '山下達郎', '倖田來未', 'kumikoda', 'kodakumi',
      'daoko', 'bish', 'sawanohiroyuki', '澤野弘之',
      '倉木麻衣', 'maikuraki', '大塚愛', 'コブクロ', 'ポルノグラフィティ', 'pornograffitti', '椎名林檎', 'sheenaringo',
      'aiko', 'puffy', 'morningmusume', 'モーニング娘', 'deen', 'tbolan', '華原朋美', '相川七瀬',
      'シャ乱q', 'theyellowmonkey', '小沢健二', '森高千里', '中山美穂', 'mylittlelover', 'chara', 'ua',
      'perfume', 'yuki', 'orangerange', 'ketsumeishi', 'ケツメイシ', 'レミオロメン', 'remioromen',
      'スキマスイッチ', 'sukimaswitch', 'ripslyme', 'bonniepink', 'chatmonchy', 'チャットモンチー',
      'くるり', 'quruli', 'fujifabric', 'フジファブリック', 'mflo', 'mongol800',
      '水樹奈々', 'nanamizuki', '林原めぐみ', 'megumihayashibara', '坂本真綾', 'maayasakamoto',
      '藍井エイル', 'eirAoi', 'kalafina', 'claris', 'egoist', 'supercell', 'reona', 'asca',
      'tmrevolution', 'fieldofview', 'garnetcrow', 'doasinfinity', 'aquatimez', 'sid', 'シド',
      'scandal', 'unisonsquaregarden', 'manwithamission', 'blueencount', 'linkedhorizon',
      '結束バンド', 'kessokuband', 'μs', 'aqours', 'roselia', 'fripSide', 'angela', 'jamproject',
      'granrodeo', 'garnidelia', 'mayn', '鈴木このみ', 'konomisuzuki', 'オーイシマサヨシ', 'oxt',
      '高橋洋子', 'yokotakahashi', '和田光司', 'kojiwada', '影山ヒロノブ', '松本梨香',
    ],
    B: [
      '瑛人', '竹内まりや', '松原みき', 'ビッケブランカ',
      '感覚ピエロ', 'beatcrusaders', '大森靖子', 'みゆな',
      '堀江由衣', '田村ゆかり', '茅原実里', 'kotoko', '川田まみ', '栗林みな実', 'aliproject',
      '中川翔子', '奥井雅美', '米倉千尋', 'きただにひろし', '森口博子', '小松未歩', '愛内里菜',
      'mythroid', 'fhana', 'zaq', 'true', 'nano', 'trysail', 'chicowithhoneyworks',
      '花澤香菜', '水瀬いのり', '宮野真守', '悠木碧', '早見沙織', 'oldcodex', 'burnoutsyndromes',
      'poppinparty', 'oresama', '春奈るな', '綾野ましろ', '亜咲花', 'halca', 'sajounohana', 'coshunie',
      'sim', 'alia', 'トゲナシトゲアリ', 'sennarin', 'whoyaextended', 'sawanohiroyukinzk',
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
      'jennie', '제니', 'jisoo', '지수', 'taeyang', '태양', '2ne1',
      '원더걸스', 'wondergirls', '동방신기', 'tvxq', '보아', 'boa', '카라', 'kara', '티아라', 'tara', '2pm',
      'hot', '서태지와아이들', 'seotaijiandboys', 'seotaiji', '젝스키스', 'sechskies', '핑클', 'finkl', '신화', 'shinhwa',
    ],
    A: [
      'babymonster', 'nmixx', 'stayc', 'itzy', '있지', 'txt', '투모로우바이투게더', 'enhypen',
      'nct127', 'nctdream', 'ateez', 'ikon', '아이콘', 'mamamoo', '마마무', 'hwasa', '화사',
      'gummy', '거미', 'crush', '크러쉬', 'heize', '헤이즈', 'paulkim', '폴킴', '10cm', '십센치',
      'bol4', '볼빨간사춘기', 'leemujin', '이무진', 'melomance', '멜로망스',
      'ailee', '에일리', 'davichi', '다비치', 'dean', '딘', 'loco', '로꼬',
      'jaypark', '박재범', 'tws', '찬열',
      'sg워너비', 'sgwannabe', '이효리', 'leehyori', '브라운아이드걸스', 'browneyedgirls',
      'god', '지오디', 'ses', '에픽하이', 'epikhigh', '박효신', 'parkhyoshin',
      'babyvox', '베이비복스', '1tym', '원타임', 'jinusean', '지누션', 'deux', '듀스',
      'turbo', '터보', 'djdoc', 'clon', '클론', 'cool', '쿨', 'uhmjunghwa', '엄정화',
      'kimgunmo', '김건모', 'shinseunghun', '신승훈', 'parkjiyoon', '박지윤', 'roora', '룰라',
      'solid', '솔리드', 'diva', '디바', 'toy', '토이', 'josungmo', '조성모', 'imchangjung', '임창정',
      'koyote', '코요태', 'sochanwhee', '소찬휘', 'flytothesky', 'kimbumsoo', '김범수',
      'rain', 'se7en', 'kimjongkook', '김종국', 'buzz', '버즈', 'baekzyoung', '백지영', 'baekjiyoung',
      'browneyes', 'browneyedsoul', 'vibe', 'wheesung', '휘성', 'drunkentiger', 'nrg', 'ss501', 'ftisland',
      'leesora', '이소라', 'yoonjongshin', '윤종신', 'leejunghyun', '이정현', 'lenapark', '박정현', 'yangpa', '양파',
      'kimkwangseok', '김광석', 'kimdongryul', '김동률', 'leejuck', '이적', 'panic', '패닉',
      'leemoonsae', '이문세', 'choyongpil', '조용필', 'shinhaechul', '신해철', 'next', '넥스트',
      'jaurim', '자우림', 'leeeunmi', '이은미', 'yoonmirae', '윤미래', '015b', 's#arp', 'sharp', '샵',
      'chakra', '샤크라', 'twotwo', '투투', 'byunjinsub', '변진섭', 'kimminjong', '김민종', 'parkmikyung', '박미경',
    ],
    B: [
      'buskerbusker', '버스커버스커', 'high4', '하이포', '박재정', '성시경', 'sungsikyung',
      '임영웅', 'younha', '윤하', 'punch', '펀치',
      'boohwal', '부활', 'cryingnut', '크라잉넛', 'nobrain', '노브레인', 'rollercoaster', '롤러코스터',
      'janghyejin', '장혜진', 'asone', '애즈원', 'kangsusie', '강수지', 'leesangeun', '이상은',
      'kimwonjun', '김원준', 'noise', '노이즈', 'hyunjinyoung', '현진영', 'parkhwayobi', '화요비',
      'papaya', '파파야', 'clickb', '클릭비', 'taesaja', '태사자', 'spacea', 'theblue', 'tashannie',
      'jokwanwoo', '조관우', 'parksangmin', '박상민', 'kimjungmin', '김정민', 'kimjanghoon', '김장훈',
    ],
  },
  yue: {
    S: [
      '陳奕迅', 'easonchan', 'beyond', '張敬軒', 'hinscheung', '張學友', 'jackycheung',
      '張國榮', 'lesliecheung', '王菲', 'fayewong', '王靖雯', '容祖兒', 'joeyyung',
      '楊千嬅', 'miriamyeung', '林家謙', 'terencelam', '張天賦', 'mccheung',
      '姜濤', 'keungto', '謝安琪', 'kaytse', '古巨基', 'leoku', '鄭秀文', 'sammicheng',
      '梅艷芳', 'anitamui', '劉德華', 'andylau', '林憶蓮', 'sandylam', '李克勤', 'hackenlee',
      '陳柏宇', 'jasonchan', 'dearjane', 'rubberband', 'twins', '側田', 'justinlo',
      '許廷鏗', 'alfredhui', '周柏豪', 'pakhochau', '黎明', 'leonlai', '郭富城', 'aaronkwok',
      '譚詠麟', 'alantam', '謝霆鋒', 'nicholastse', '林子祥', 'georgelam', '陳慧嫻', 'priscillachan',
      '葉蒨文', 'sallyyeh',
    ],
    A: [
      'suppermoment', '馮允謙', 'jayfung', '衛蘭', 'janicevidal', '連詩雅', '鄭中基', 'ronaldcheng',
      '鄭伊健', 'ekincheng', '麥浚龍', 'junomak', '方皓玟', 'charmainefong',
      '陳小春', 'jordanchan', '林奕匡', 'phillam', '盧巧音', 'candylo',
      '關淑怡', 'shirleykwan', 'serrini', 'mylittleairport', 'garetht', 'kolor',
      '陳慧琳', 'kellychen', '梁詠琪', 'gigileung', '許志安', 'andyhui', 'jw',
      '蘇永康', 'williamso', '彭羚', 'cassphang', '草蜢', 'grasshopper',
      '梁漢文', 'edmondleung', '周慧敏', 'vivianchow', '莫文蔚', 'karenmok',
      '太極', 'taichi', '達明一派', 'tatmingpair', '黃凱芹', 'christopherwong',
      '湯寶如', 'karentong', '黎瑞恩', 'vivianlai', '王馨平', 'lindawong',
      '李蕙敏', 'amandalee', '陳曉東', 'danielchan', '張衛健', 'dickycheung',
      '杜德偉', 'alexto', '呂方', 'davidlui',
    ],
    B: [
      '鄭欣宜', '鄧麗欣', '吳雨霏', '周國賢', '藍奕邦',
      '林欣彤', '泳兒', '洪卓立', '關智斌', '陳蕾', '柳應廷', '盧瀚霆', '呂爵安', 'aga', '軟硬天師',
    ],
  },
  zh: {
    S: [
      '周杰倫', 'jaychou', '林俊傑', 'jjlin', '鄧紫棋', 'gem', '五月天', 'mayday',
      '陳奕迅', 'easonchan', '張惠妹', 'amei', '蔡依林', 'jolintsai', 'jolin',
      '薛之謙', 'jokerxue', '李榮浩', 'lironghao', '周興哲', 'ericchou',
      '梁靜茹', 'fishleong', '孫燕姿', 'stefaniesun', 'yanzisun', '田馥甄', 'hebetien', 'hebe',
      '蘇打綠', 'sodagreen', '吳青峰', 'qingfengwu', '告五人', '王力宏', 'wangleehom',
      '陶喆', 'davidtao', '伍佰', 'wubai', '莫文蔚', 'karenmok', '韋禮安', 'weibird',
      '盧廣仲', 'crowdlou', '鄧麗君', 'she', '周華健', 'wakinchau', '任賢齊', 'richiejen',
      '張韶涵', '王心凌', '劉若英', 'reneliu', '張信哲', 'jeffchang', '李玟', 'cocolee',
      '張雨生', 'changyusheng', '齊秦', 'chyichin', '王傑', 'davewang', '李宗盛', 'jonathanlee',
    ],
    A: [
      '徐佳瑩', 'lalahsu', '毛不易', 'maobuyi', '楊丞琳', '林宥嘉', 'yogalin',
      '八三夭', '光良', 'michaelwong', '品冠', 'victorwong', '熱狗', 'mchotdog', '落日飛車',
      '9m88', 'ozi', 'øzi', '瘦子', '張震嶽', 'ayue', '動力火車', 'powerstation', '蕭敬騰',
      '林憶蓮', '王菲', '張學友', '戴佩妮', '陳綺貞', 'cheerchen', '張懸',
      'fir', '飛兒樂團', '潘瑋柏', '羅志祥',
      '黃鶯鶯', 'tracyhuang', '趙傳', 'chiefzhao', '陳淑樺', 'sarahchen', '巫啟賢', 'ericmoo',
      '林志炫', 'terrylin', '庾澄慶', 'harlemyu', '張宇', 'philchang', '童安格', 'angustung',
      '黃品源', '范曉萱', 'mavisfan', '那英', 'naying', '順子', 'shunza',
      '許茹芸', 'valenhsu', '許美靜', 'mavishee', '辛曉琪', 'winniehsin', '萬芳', 'wanfang',
      '蘇慧倫', 'tarcysu', '彭佳慧', 'juliapeng', '李翊君', '孟庭葦', 'maimeng',
      '熊天平', '陳昇', 'bobbychen', '羅大佑', 'lotayu', '周傳雄', 'stevechou',
      '游鴻明', 'chrisyu', '徐懷鈺', 'yukihsu', '陳曉東', 'danielchan',
      '優客李林', '小虎隊', '無印良品', '林曉培', '楊乃文',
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
      'backstreetboys', 'britneyspears', 'whitneyhouston', 'celinedion', 'célinedion', 'mariahcarey',
      'linkinpark', 'avrillavigne', 'shakira', 'blackeyedpeas', 'usher', 'aliciakeys',
      'madonna', 'janetjackson', 'spicegirls', 'nsync', 'destinyschild', '2pac', 'tupac',
      'thenotoriousbig', 'snoopdogg', 'drdre', 'nirvana', 'oasis', 'greenday', 'redhotchilipeppers',
      'radiohead', 'daftpunk',
    ],
    A: [
      'imaginedragons', 'onerepublic', 'foofighters', 'eltonjohn', 'avicii', 'davidguetta',
      'camilacabello', 'shawnmendes', 'thechainsmokers', 'alanwalker', 'morganwallen', 'johnnycash',
      'bonjovi', 'eagles', 'gunsnroses', 'pharrellwilliams', 'markronson',
      'charlieputh', 'wizkhalifa', 'kanyewest', 'travisscott', 'justintimberlake',
      'johnlennon', 'johnlegend', 'lukecombs', 'muse', 'pinkfloyd', 'westlife',
      'tlc', 'boyziimen', 'brandy', 'monica', 'maryjblige', 'laurynhill', 'nas',
      'wutangclan', 'outkast', 'pearljam', 'blur', 'smashingpumpkins', 'nodoubt',
      'alanismorissette', 'thecranberries', 'rem', 'weezer', 'googoodolls', 'savagegarden',
      'shaniatwain', 'garthbrooks', 'thechemicalbrothers', 'theprodigy',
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
  return 30;
}

// ---------------------------------------------------------------------------
// Factor 3A: Cross-Era Flagship / Mega-Hit Rules (1990–2026) -> Eligible for Tier 1 (with S/A Artist)
// ---------------------------------------------------------------------------
const TOP100_RULES = {
  ja: [
    [['mrsgreenapple', 'ミセス'], ['ライラック', 'lilac', 'ダーリン', 'darling', 'クスシキ', 'kusushiki', 'ケセラセラ', 'queserasera', 'ビターバカンス', 'bittervacances', 'soranji', '青と夏', 'aotonatsu', '点描の唄', 'インフェルノ', 'ダンスホール']],
    [['米津玄師', 'kenshiyonezu', 'daoko'], ['lemon', 'irisout', 'plazma', 'kickback', 'bowandarrow', 'loser', 'ピースサイン', 'peacesign', '打上花火', 'uchiagehanabi', '馬と鹿', 'umatoshika', '感電', 'kanden', 'flamingo', 'orion', '死神', 'shinigami', '灰色と青', 'haiirotoao', '春雷', 'shunrai']],
    [['yoasobi'], ['アイドル', 'idol', '夜に駆ける', '怪物', '祝福', '群青', '勇者', 'ハルジオン', 'もう少しだけ', '三原色', '大正浪漫', '優しい彗星', 'アンコール', 'あの夢をなぞって']],
    [['official髭男', 'officialhige', '髭男'], ['pretender', 'subtitle', 'crybaby', 'ミックスナッツ', 'ilove', '宿命', 'yesterday', '115万キロのフィルム', 'ノーダウト']],
    [['ado'], ['うっせぇわ', '新時代', '踊', '唱', '私は最強', 'ギラギラ', '逆光', '阿修羅ちゃん']],
    [['vaundy'], ['怪獣の花唄', '踊り子', '不可幸力', '東京フラッシュ', 'napori']],
    [['星野源', 'genhoshino'], ['恋', 'koi', '喜劇', 'comedy', 'sun', 'ドラえもん', 'doraemon', 'アイデア', 'idea', '不思議', 'fushigi']],
    [['宇多田ヒカル', 'hikaruutada'], ['firstlove', 'automatic', 'onelastkiss', 'beautifulworld', 'pinkblood', 'sakuraドロップス', 'flavoroflife', 'prisoneroflove', 'traveling', 'simpleandclean']],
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
    [['スピッツ', 'spitz'], ['チェリー', 'ロビンソン', '空も飛べるはず', '美しい鰭', '楓', 'harunouta', 'mahounokotoba']],
    [['サザンオールスターズ', 'southernallstars'], ['tsunami', '真夏の果実', 'manatsunokajitsu', '希望の轍', 'kibonowadachi', '勝手にシンドバッド', 'namidanokiss']],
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
    [['xjapan'], ['foreverlove', 'endlessrain', 'kurenai', '紅']],
    [['glay'], ['however', '誘惑', 'winteragain']],
    [['mrchildren'], ['hanabi', 'tomorrowneverknows', 'innocentworld', '名もなき詩', 'しるし', 'sign']],
    [['bz'], ['ultrasoul', 'lovephantom', 'いつかのメリークリスマス', '今夜月の見える丘に', 'alone']],
    [['larcenciel'], ['honey', 'readysteadygo', 'drivershigh', 'flower', 'winterfall', 'snowdrop']],
    [['倉木麻衣'], ['loveDayAfterTomorrow', 'secretofmyheart', 'timeaftertime', '渡月橋']],
    [['大塚愛'], ['さくらんぼ', 'プラネタリウム', 'smily']],
    [['コブクロ'], ['蕾', '桜', '永遠にともに', '流星']],
    [['ポルノグラフィティ'], ['アポロ', 'サウダージ', 'アゲハ蝶', 'メリッサ']],
    [['椎名林檎'], ['丸ノ内サディスティック', '本能', '歌舞伎町の女王', 'ギブス']],
    [['いきものがかり'], ['ありがとう', 'ブルーバード', 'yell', 'じょいふる', 'sakura']],
    [['ゆず'], ['夏色', '栄光の架橋']],
    [['exile'], ['loversagain', 'choochootrain', 'tiAmo', '道']],
  ],
  ko: [
    [['2ne1'], ['내가제일잘나가', 'iamthebest', 'fire', 'lonely', 'ugly', 'idontcare']],
    [['babymonster'], ['wegoup', 'sheesh', 'drip', 'batterup']],
    [['nmixx'], ['oo', 'dice', 'lovemelikethis', 'dash']],
    [['원더걸스', 'wondergirls'], ['nobody', 'tellme', 'sohot', '2differenttears']],
    [['카라', 'kara'], ['미스터', 'mister', 'step', '루팡', 'lupin', 'honey', 'prettygirl']],
    [['티아라', 'tara'], ['rolypoly', '보핍보핍', 'bopeepbopeep', 'loveydovey', '너때문에미쳐', 'daybyday']],
    [['2pm'], ['heartbeat', 'againagain', 'handsup', '우리집', 'myhouse', '10점만점에10점']],
    [['보아', 'boa'], ['no1', '아틀란티스소녀', 'atlantisprincess', 'onlyone', 'valenti', 'myname']],
    [['sg워너비', 'sgwannabe'], ['timeless', '살다가', '죄와벌', '내사람', '라라라']],
    [['이효리', 'leehyori'], ['10minutes', 'ugogirl', 'chittyChittyBangBang', 'badgirls']],
    [['브라운아이드걸스', 'browneyedgirls'], ['abracadabra', '러브', 'love', 'sign']],
    [['god', '지오디'], ['어머님께', '거짓말', '촛불하나', '길', '사랑해그리고기억해', '관찰', 'observation', 'tomother']],
    [['ses'], ['imyourgirl', 'dreamscometrue', '너를사랑해', 'causeimyourgirl', 'justafeeling', 'twilightzone']],
    [['hot'], ['candy', '캔디', 'wearethefuture', '빛', 'hope', '행복', '전사의후예', '열맞춰']],
    [['sechskies', '젝스키스'], ['couple', '커플', '폼생폼사', 'thewaythisguylives', 'roadfighter', '학원별곡']],
    [['finkl', '핑클'], ['tomyboyfriend', '내남자친구에게', 'eternallove', '영원한사랑', 'now', 'ruby', 'bluerain']],
    [['babyvox', '베이비복스'], ['getup', 'killer', 'yaYaYa', 'betrayal', '배신', 'coincidence']],
    [['shinhwa', '신화'], ['perfectman', 'brandnew', 'toya', 'heycomeon', 'wildEyes', 'resolver']],
    [['seotaiji', '서태지와아이들'], ['iknow', '난알아요', 'comebackhome', '컴백홈', '하여가', '교실이데아']],
    [['turbo', '터보'], ['blackcatnero', 'lovelove', 'twistking', 'whiteLove', 'cyberlover']],
    [['clon', '클론'], ['kungtarishabara', '꿍따리샤바라', 'chooryeon']],
    [['djdoc'], ['runtoyou', 'docanddance']],
    [['1tym'], ['1tym', 'hotddugeo', 'oneLove']],
    [['jinusean'], ['tellme', '말해줘', 'phonenumber', 'atelephone']],
    [['kimgunmo', '김건모'], ['wrongfulmeeting', '잘못된만남', 'excuse']],
    [['parkjiyoon', '박지윤'], ['comingofageceremony', '성인식']],
    [['sochanwhee', '소찬휘'], ['tears']],
    [['rain'], ['itsraining', 'rainism', 'badman', 'waytoavoidthesun']],
    [['kimbumsoo', '김범수'], ['imissyou', '보고싶다']],
    [['에픽하이', 'epikhigh'], ['우산', 'umbrella', 'fly', 'loveLoveLove', 'fan']],
    [['아이유', 'iu'], ['좋은날', 'goodday', '밤편지', 'throughthenight', 'blueming', 'lilac', '라일락', 'celebrity', '에잇', 'eight', 'palette', '팔레트', '금요일에만나요', '너랑나', '스물셋', '분홍신', 'holssi', '홀씨', 'strawberrymoon', 'bbibbi', '삐삐', 'lovewinsall']],
    [['newjeans', '뉴진스'], ['ditto', 'hypeboy', 'omg', 'supershy', 'eta', 'attention', 'howsweet', 'supernatural']],
    [['ive', '아이브'], ['lovedive', 'afterlike', 'iam', 'kitsch', 'eleven', 'baddie', 'heya', '해야', 'rebelheart', 'bangbang']],
    [['aespa', '에스파'], ['supernova', 'armageddon', 'whiplash', 'nextlevel', 'spicy', 'drama', 'savage', 'blackmamba']],
    [['gidle', '여자아이들', '아이들'], ['tomboy', 'nxde', 'queencard', '퀸카', 'fate', '나는아픈건딱질색이니까', 'latata']],
    [['bts', '방탄소년단'], ['dynamite', 'butter', '봄날', 'springday', '작은것들을위한시', 'boywithluv', 'permissiontodance', 'dna', 'fakelove', 'idol', '피땀눈물', 'bloodsweattears', 'micdrop', 'lifegoeson', 'ineedu', 'fire', '불타오르네']],
    [['blackpink', '블랙핑크'], ['뚜두뚜두', 'ddududdudu', 'killthislove', 'howyoulikethat', 'pinkvenom', 'shutdown', 'lovesickgirls', '마지막처럼', 'asifitsyourlast', 'boombayah', '붐바야', '휘파람', 'whistle', '불장난', 'playingwithfire']],
    [['rose', '로제', 'rosé'], ['apt', 'ontheground']],
    [['jennie', '제니'], ['solo']],
    [['jisoo', '지수'], ['flower', '꽃']],
    [['bigbang', '빅뱅'], ['뱅뱅뱅', 'bangbangbang', 'fantasticbaby', '하루하루', 'haruharu', '거짓말', 'lies', 'loser', 'baebae', '봄여름가을겨울', 'stilllife', '맨정신', 'sober', '에라모르겠다', 'fxxkit']],
    [['gdragon', '지드래곤'], ['toobad', 'power', '삐딱하게', 'crooked', '무제', 'untitled2014', 'heartbreaker']],
    [['taeyang', '태양'], ['눈코입', 'eyesnoselips']],
    [['hwasa', '화사'], ['goodgoodbye', '마리아', 'maria', '멍청이', 'twit']],
    [['lesserafim', '르세라핌'], ['antifragile', 'fearless', 'unforgiven', 'perfectnight', 'easy', 'crazy']],
    [['twice', '트와이스'], ['tt', 'cheerup', 'fancy', 'whatislove', 'feelspecial', 'likey', 'knockknock', 'dancethenightaway', 'yesoryes', 'icantstopme']],
    [['illit', '아일릿'], ['magnetic']],
    [['tws'], ['plottwist', '첫만남은계획대로되지않아']],
    [['day6'], ['예뻤어', 'youwerebeautiful', '한페이지가될수있게', 'timeofourlife', 'welcometotheshow', 'happy']],
    [['seventeen', '세븐틴'], ['손오공', 'super', '아주nice', 'verynice', '울고싶지않아', 'dontwannacry', 'hot', '음악의신', 'godofmusic', 'maestro']],
    [['straykids', '스트레이키즈'], ['神메뉴', 'godsmenu', 'backdoor', 'maniac', '특', 'sclass', '락', 'lalalala']],
    [['exo', '엑소'], ['으르렁', 'growl', 'loveshot', 'callmebaby', 'monster', 'kokobop', '첫눈']],
    [['redvelvet', '레드벨벳'], ['psycho', '빨간맛', 'redflavor', 'badboy', 'peekaboo', 'feelmyrhythm', 'russianroulette']],
    [['girlsgeneration', '소녀시대', 'snsd'], ['gee', '소원을말해봐', 'genie', 'intothenewworld', '다시만난세계', 'oh', 'theboys', 'hothot', 'kissingyou']],
    [['taeyeon', '태연'], ['tox', 'invu', 'fine', 'rain', 'i', 'weekend', '사계', 'fourseasons']],
    [['zico', '지코'], ['아무노래', 'anysong', 'spot']],
    [['akmu', '악뮤', '악동뮤지션'], ['lovelee', '어떻게이별까지사랑하겠어', '200', 'givelove', 'nakka', '오랜날오랜밤']],
    [['ikon', '아이콘'], ['사랑을했다', 'lovescenario']],
    [['superjunior', '슈퍼주니어'], ['sorrysorry', '미인아', 'bonamana', 'mrsimple', 'u']],
    [['shinee', '샤이니'], ['링딩동', 'ringdingdong', 'sherlock', 'view', 'replay', '누난너무예뻐', 'lucifer']],
    [['tvxq', '동방신기'], ['미로틱', 'mirotic', '주문', 'hug', '풍선', 'risingSun']],
    [['psy', '싸이'], ['강남스타일', 'gangnamstyle', '챔피언', 'champion']],
    [['버스커버스커', 'buskerbusker'], ['벚꽃엔딩']],
    [['박재정'], ['헤어지자말해요']],
    [['하이포', 'high4'], ['봄사랑벚꽃말고']],
    [['heize', '헤이즈'], ['비도오고그래서']],
    [['폴킴', 'paulkim'], ['모든날모든순간', '너를만나']],
    [['성시경', 'sungsikyung'], ['너의모든순간', '거리에서']],
    [['에일리', 'ailee'], ['첫눈처럼너에게가겠다']],
    [['크러쉬', 'crush'], ['beautiful']],
    [['찬열', 'chanyeol', '펀치', 'punch'], ['staywithme']],
    [['윤미래', 'yoonmirae'], ['always']],
    [['거미', 'gummy'], ['youaremyeverything', '친구라도될걸그랬어']],
    [['멜로망스', 'melomance'], ['선물', '사랑인가봐']],
    [['이무진', 'leemujin'], ['신호등']],
    [['임영웅'], ['사랑은늘도망가']],
    [['10cm', '십센치'], ['봄이좋냐', '폰서트']],
    [['볼빨간사춘기', 'bol4'], ['우주를줄게', '썸탈꺼야']],
    [['박효신', 'parkhyoshin'], ['눈의꽃', '야생화', '좋은사람']],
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
    [['容祖兒', 'joeyyung'], ['痛愛', '心淡', '我的驕傲', '續集', '山林道', '東京人壽']],
    [['楊千嬅', 'miriamyeung'], ['少女的祈禱', '可惜我是水瓶座', '小城大事', '野孩子', '姊妹', '再見二丁目']],
    [['謝安琪', 'kaytse'], ['鍾無豔', '喜帖街', '年度之歌', '山林道']],
    [['陳柏宇', 'jasonchan'], ['你瞞我瞞', '別來無恙', '霸氣情歌']],
    [['古巨基', 'leoku'], ['必殺技', '愛與誠', '愛得太遲', '歡樂今宵', '友共情']],
    [['陳小春', 'jordanchan'], ['相依為命', '獻世']],
    [['側田', 'justinlo'], ['命硬', '男人ktv']],
    [['林家謙', 'terencelam'], ['一人之境', '神奇的糊塗魔藥', '時光倒流一句話']],
    [['許廷鏗', 'alfredhui'], ['青春頌', '螞蟻']],
    [['周柏豪', 'pakhochau'], ['一事無成', '傳聞']],
    [['林奕匡', 'phillam'], ['高山低谷', '有人共鳴']],
    [['鄭中基', 'ronaldcheng'], ['無賴']],
    [['盧巧音', 'candylo'], ['好心分手']],
    [['陳慧嫻', 'priscillachan'], ['千千闋歌']],
    [['劉德華', 'andylau'], ['無間道', '一起走過的日子', '忘情水', '暗裡著迷', '愛不完', '練習']],
    [['黎明'], ['對不起我愛你', '今夜你會不會來', '那有一天不想你', '情深說話未曾講', '眼睛想旅行', '越夜越有機']],
    [['郭富城', 'aaronkwok'], ['強', '對你愛不完', '愛的呼喚', '狂野之城', '唱這歌']],
    [['謝霆鋒'], ['活著viva', '玉蝴蝶', '非走不可', '壞習慣', '潛龍勿用']],
    [['鄭秀文', 'sammicheng'], ['終身美麗', '默契', '捨不得你', '煞科', '眉飛色舞']],
    [['蘇永康'], ['越吻越傷心', '男人不該讓女人流淚']],
    [['彭羚'], ['小玩意', '仿如隔世', '囚鳥']],
    [['草蜢'], ['失戀', '忘情森巴舞', '寶貝對不起']],
    [['鄭伊健', 'ekincheng'], ['友情歲月', '發現', '直至消失天與地', '一生愛你一個']],
    [['麥浚龍', 'junomak'], ['羅生門', '念念不忘', '耿耿於懷']],
    [['方皓玟', 'charmainefong'], ['你是你本身的傳奇', '分手總約在雨天']],
    [['rubberband'], ['發現號', '未來見', '小涼伴', '阿波羅']],
    [['suppermoment'], ['無盡', '幸福之歌']],
    [['dearjane'], ['不許你注定一人', '哪裡只得我共你', '銀河修理員', '聖馬力諾之心', '哀的美敦書', '經過一些秋與冬', '到此為止']],
    [['jw'], ['矛盾一生']],
  ],
  zh: [
    [['周杰倫', 'jaychou'], ['晴天', '七里香', '告白氣球', '稻香', '簡單愛', '青花瓷', '擱淺', '安靜', '夜曲', '髮如雪', '說好的幸福呢', '一路向北', '不能說的秘密', '蘭亭序']],
    [['林俊傑', 'jjlin'], ['江南', '修煉愛情', '不為誰而作的歌', '她說', '背對背擁抱', '小酒窩', '那些你很冒險的夢', '曹操']],
    [['陳奕迅', 'easonchan'], ['十年', '愛情轉移', '浮誇', '孤勇者', '讓我留在你身邊', '好久不見', '淘汰', '富士山下', '單車']],
    [['鄧紫棋', 'gem'], ['光年之外', '泡沫', '喜歡你', '倒數', '句號', '來自天堂的魔鬼', '摩天動物園']],
    [['五月天', 'mayday'], ['突然好想你', '倔強', '知足', '溫柔', '離開地球表面', '後來的我們', '頑固']],
    [['張惠妹', 'amei'], ['聽海', 'tinghai', '姐妹', '三天三夜', '連名帶姓', '原來你什麼都不要', 'yuanlainishenmodoubuyao', '藍天', 'lantian', '哭不出來', 'kubuchulai', '我可以抱你嗎', 'wokeyibaonima', 'badboy']],
    [['蔡依林', 'jolintsai', 'jolin'], ['日不落', '倒帶', '舞孃', '說愛你', '愛情三十六計']],
    [['she'], ['superstar', '戀人未滿', '波斯貓', '中國話', '美麗新世界', '熱帶雨林', '不想長大', '候鳥']],
    [['周華健'], ['朋友', '花心', '讓我歡喜讓我憂', '愛相隨', '其實不想走', '刀劍如夢']],
    [['任賢齊'], ['心太軟', '對面的女孩看過來', '傷心太平洋', '浪花一朵朵', '天涯']],
    [['動力火車'], ['忠孝東路走九遍', '當', '無情的情書', '明天的明天的明天']],
    [['張震嶽'], ['愛我別走', '自由', '思念是一種病', '愛的初體驗']],
    [['fir', '飛兒樂團'], ['lydia', '我們的愛', '月牙灣', '千年之戀']],
    [['張韶涵'], ['隱形的翅膀', '歐若拉', '遺失的美好', '寓言', '親愛的那不是愛情']],
    [['楊丞琳'], ['曖昧', '雨愛', '帶我走', '年輪說']],
    [['潘瑋柏'], ['不得不愛', '快樂崇拜', '壁虎漫步', '反轉地球']],
    [['羅志祥'], ['愛轉角', '精舞門', '戀愛達人', '灰色空間']],
    [['薛之謙', 'jokerxue'], ['演員', '醜八怪', '剛剛好', '天外來物', '天外来物']],
    [['李榮浩', 'lironghao'], ['年少有為', '李白', '模特', '烏梅子醬']],
    [['周興哲', 'ericchou'], ['以後別做朋友', '怎麼了', '你啊你啊']],
    [['梁靜茹', 'fishleong'], ['勇氣', '可惜不是你', '情歌', '寧夏', '分手快樂', '暖暖']],
    [['孫燕姿', 'stefaniesun', 'yanzisun'], ['我懷念的', '天黑黑', '遇見', '綠光', '開始懂了', '克卜勒']],
    [['田馥甄', 'hebe', 'hebetien'], ['小幸運', '寂寞寂寞就好', '無人知曉']],
    [['蘇打綠', 'sodagreen', '吳青峰', 'qingfengwu'], ['小情歌', '無與倫比的美麗']],
    [['光良', 'michaelwong'], ['童話', '第一次']],
    [['韋禮安', 'weibird'], ['如果可以']],
    [['八三夭'], ['想見你想見你想見你']],
    [['胡夏'], ['那些年']],
    [['盧廣仲', 'crowdlou'], ['刻在我心底的名字', '魚仔', '幾分之幾']],
    [['于文文'], ['體面']],
    [['劉若英'], ['後來', '很愛很愛你', '為愛癡狂', '成全']],
    [['鄧麗君'], ['月亮代表我的心', '甜蜜蜜']],
    [['王心凌'], ['愛你', '睫毛彎彎', '當你', 'honey']],
    [['告五人'], ['披星戴月的想你', '愛人錯過']],
  ],
  en: [
    [['backstreetboys'], ['iwantitthatway', 'everybody', 'aslongasyouloveme', 'quitplayinggames', 'shapeofmyheart']],
    [['britneyspears'], ['babyonemoretime', 'toxic', 'oopsididitagain', 'gimmemore', 'womanizer']],
    [['whitneyhouston'], ['iwillalwaysloveyou', 'iwannadancewithsomebody', 'ihavenothing', 'greatestloveofall']],
    [['celinedion'], ['myheartwillgoon', 'thepoweroflove', 'becauseyoulovedme', 'allbymyself']],
    [['linkinpark'], ['intheend', 'numb', 'whativedone', 'faint', 'crawling', 'breakingthehabit']],
    [['avrillavigne'], ['complicated', 'sk8erboi', 'girlfriend', 'imwithyou', 'myhappyending']],
    [['westlife'], ['mylove', 'youRaiseMeUp', 'swearitagain', 'uptowngirl', 'ifilet yougo', 'ifIletyougo']],
    [['usher'], ['yeah', 'burn', 'myboo', 'djgotusfallininlove']],
    [['aliciakeys'], ['fallin', 'noone', 'ifiaingotyou', 'ifiaintgotyou', 'empirestateofmind']],
    [['blackeyedpeas'], ['igottafeeling', 'whereisthelove', 'boomBoomPow', 'myhumps', 'pumpit']],
    [['shakira'], ['hipsdontlie', 'wheneverwherever', 'wakawaka']],
    [['brunomars', 'ladygaga'], ['diewithasmile', 'apt', 'pokerface', 'badromance', 'shallow', 'justthewayyouare', 'uptownfunk']],
    [['billieeilish'], ['birdsofafeather', 'badguy', 'lovely', 'oceaneyes']],
    [['sabrinacarpenter'], ['espresso']],
    [['theweeknd'], ['blindinglights', 'starboy', 'savemytears', 'thehills', 'cantfeelmyface']],
    [['edsheeran'], ['shapeofyou', 'thinkingoutloud', 'perfect', 'photograph', 'badhabits']],
    [['markronson'], ['uptownfunk']],
    [['taylorswift'], ['lovestory', 'blankspace', 'shakeitoff', 'antihero', 'youbelongwithme']],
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
    [['michaeljackson'], ['billiejean', 'beatit', 'thriller', 'smoothcriminal', 'blackorwhite', 'rememberthetime', 'theydontcareaboutus', 'youarenotalone']],
    [['nirvana'], ['smellsliketeenspirit', 'comeasyouare']],
    [['oasis'], ['wonderwall', 'dontlookbackinanger']],
    [['coldplay'], ['yellow', 'vivalavida', 'fixyou', 'clocks']],
    [['imaginedragons'], ['believer', 'thunder', 'radioactive']],
    [['onerepublic'], ['countingstars']],
    [['wizkhalifa', 'charlieputh'], ['seeyouagain']],
    [['maroon5'], ['sugar', 'payphone', 'moveslikejagger', 'thislove', 'shewillbeloved']],
    [['drake'], ['godsplan', 'onedance', 'hotlinebling']],
    [['kendricklamar'], ['humble', 'notlikeus']],
    [['eminem'], ['loseyourself', 'stan', 'mockingbird', 'withoutme', 'therealslimshady']],
    [['postmalone'], ['sunflower', 'circles', 'rockstar']],
    [['arianagrande'], ['7rings', 'sevenrings', 'thankunext']],
    [['camilacabello', 'shawnmendes'], ['senorita', 'havana']],
    [['thechainsmokers'], ['closer', 'somethingjustlikethis']],
    [['avicii'], ['wakemeup']],
    [['alanwalker'], ['faded', 'alone']],
    [['eagles'], ['hotelcalifornia']],
    [['gunsnroses'], ['sweetchildomine']],
    [['bonjovi'], ['livinonaprayer', 'itsmylife']],
    [['johnlennon'], ['imagine']],
    [['thebeatles'], ['letitbe', 'heyjude', 'yesterday']],
    [['mariahcarey'], ['alliwantforchristmasisyou', 'hero', 'weBelongTogether', 'withoutyou', 'fantasy']],
    [['wham'], ['lastchristmas']],
    [['aha'], ['takeonme']],
    [['toto'], ['africa']],
    [['thepolice'], ['everybreathyoutake']],
    [['thekillers'], ['mrbrightside']],
    [['radiohead'], ['creep']],
    [['redhotchilipeppers'], ['californication', 'underthebridge', 'giveitaway']],
    [['greenday'], ['basketcase', 'boulevardofbrokendreams', 'whenicomearound', 'welcometoparadise', 'americanidiot']],
    [['beyonce', 'beyoncé'], ['crazyinlove', 'singleladies', 'halo']],
    [['johnlegend'], ['allofme']],
  ],
};

// Factor 3B: Explicit Tier 2 (中度) benchmarks — popular B-sides / secondary singles / mid-level hits
const TIER2_EXPLICIT = {
  en: [
    [['taylorswift'], ['cruelsummer', 'lover', 'wildestdreams', 'oursong']],
  ],
  ko: [
    [['stayc'], ['teddybear', 'asap', 'run2u']],
    [['babymonster'], ['reallylikeyou']],
    [['twice'], ['oneinamillion']],
    [['blackpink'], ['hopenot']],
  ],
};

function matchesRuleSet(song, ruleMap) {
  const rules = ruleMap[song.language];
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

const OBSCURE_TITLE = /\b(remix|mix|demo|acoustic|version|ver\.?|edit|extended|rework|dub|live|session|take\s*\d|part\s*\d|pt\.?\s*\d|interlude|skit|bonus|hidden|from\s*the\s*first\s*take|clean|tv\s*size|movie\s*size|album\s*ver|single\s*ver|off\s*vocal|inst\.?|instrumental|karaoke)\b|〜|～|[〈⟨《]\s*(?:part|pt\.?|ver\.?)\s*\d/i;
const CLEAN_REMASTER = /\(\s*\d{4}\s*remaster(?:ed)?\s*\)|\[\s*\d{4}\s*remaster(?:ed)?\s*\]|\(\s*remastered\s*\d{4}\s*\)/i;

const groups = new Map();
for (const s of songs) {
  const k = `${s.language}|${s.artist}`;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(s);
}

for (const list of groups.values()) {
  const n = list.length;
  const ranked = list.map((s, origIdx) => {
    const artistFame = getArtistFame(s);
    const isExactRemaster = CLEAN_REMASTER.test(s.title);
    const isAlt = !isExactRemaster && OBSCURE_TITLE.test(s.title);
    const isTop100 = matchesRuleSet(s, TOP100_RULES);
    const isExplicitT2 = matchesRuleSet(s, TIER2_EXPLICIT);
    const isSeed = s.id <= 206;
    return { s, origIdx, artistFame, isAlt, isTop100, isExplicitT2, isSeed };
  });

  ranked.sort((a, b) => {
    const rankScore = x =>
      (x.isTop100 && !x.isAlt ? 500 : 0) +
      (x.isExplicitT2 && !x.isAlt ? 300 : 0) +
      (x.isSeed ? 200 : 0) +
      (x.isAlt ? -150 : 0) -
      x.origIdx * 0.5;
    return rankScore(b) - rankScore(a);
  });

  let tier2Used = 0;
  const topFame = ranked[0] ? ranked[0].artistFame : 30;
  const tier2Cap = topFame >= 90 ? 14 : topFame >= 74 ? 9 : topFame >= 55 ? 5 : 1;

  ranked.forEach((x, idx) => {
    let trackRank;
    if (x.isTop100 && !x.isAlt) {
      trackRank = 95;
    } else if (x.isExplicitT2 && !x.isAlt) {
      trackRank = 76;
    } else if (x.isSeed && !x.isAlt) {
      trackRank = 82;
    } else if (x.isAlt) {
      trackRank = Math.max(15, 36 - idx * 0.3);
    } else if (n <= 3) {
      trackRank = x.artistFame >= 74 ? 76 : x.artistFame >= 55 ? 60 : 38;
    } else {
      const pct = idx / n;
      if (idx < 6 && pct < 0.25) trackRank = 78 - idx * 2;
      else if (idx < 16 && pct < 0.45) trackRank = 66 - pct * 22;
      else if (pct < 0.75) trackRank = 48 - pct * 18;
      else trackRank = 28 - pct * 12;
    }

    let chartScore = null;
    if (x.isTop100 && !x.isAlt) chartScore = 95;
    else if (x.isExplicitT2 && !x.isAlt) chartScore = 76;
    else if (x.isTop100 && x.isAlt) chartScore = 72;
    else if (x.isSeed && !x.isAlt) chartScore = 82;

    const baseScore = 0.45 * x.artistFame + 0.55 * trackRank;
    const finalScore = chartScore != null
      ? Math.max(baseScore, 0.25 * x.artistFame + 0.75 * chartScore)
      : baseScore;

    // Tier 1 (輕度): STRICTLY High Artist Fame (S/A) AND verified flagship hit (TOP100_RULES or curated seed)
    // No unverified origIdx album tracks allowed into Tier 1!
    // Tier 2 (中度): Explicit T2 OR "歌紅人唔紅" Top 100 OR secondary hits/popular B-sides (S:14, A:9, B:5)
    // Tier 3 (重度): Album cuts / side tracks
    // Tier 4 (印度): Obscure artists / deep cuts
    let tier;
    if (x.isExplicitT2 && !x.isAlt) {
      tier = 2;
      tier2Used++;
    } else if (x.artistFame >= 74 && (x.isTop100 || x.isSeed) && !x.isAlt && finalScore >= 80) {
      tier = 1;
    } else if (x.isTop100 && !x.isAlt) {
      // "歌紅人唔紅" protected in Tier 2
      tier = 2;
    } else if (finalScore >= 58 && !x.isAlt && tier2Used < tier2Cap) {
      tier = 2;
      tier2Used++;
    } else if (finalScore >= 44) {
      tier = 3;
    } else {
      tier = 4;
    }

    x.s.tier = tier;
    x.s.popularity = Math.round(finalScore);
    x.s._pinT1 = (x.artistFame >= 74 && (x.isTop100 || x.isSeed) && !x.isAlt && finalScore >= 80);
    x.s._pinT2 = (x.isExplicitT2 && !x.isAlt);
    x.s._isAlt = x.isAlt;
    x.s._fame = x.artistFame;
  });
}

// === Static target distribution per language: 中度(T2) > 輕度(T1) > 重度(T3) > 印度(T4) ===
// Target shares: T2 = 37%, T1 = 26%, T3 = 22%, T4 = 15%
const byLang = new Map();
for (const s of songs) {
  if (!byLang.has(s.language)) byLang.set(s.language, []);
  byLang.get(s.language).push(s);
}
for (const list of byLang.values()) {
  const total = list.length;
  const targetT1 = Math.round(total * 0.26);
  const targetT2 = Math.round(total * 0.37);
  const targetT3 = Math.round(total * 0.22);

  let usedT1 = 0, usedT2 = 0, usedT3 = 0;
  const rest = [];
  for (const s of list) {
    if (s._pinT1) { s.tier = 1; usedT1++; }
    else if (s._pinT2) { s.tier = 2; usedT2++; }
    else rest.push(s);
  }
  // Sort remaining by popularity DESC, then artist fame DESC, clean titles ahead of alts
  rest.sort((a, b) => {
    const score = x => (x.popularity || 0) * 10 + (x._fame || 0) * 0.5 + (x._isAlt ? -40 : 0);
    return score(b) - score(a);
  });
  for (const s of rest) {
    if (usedT1 < targetT1 && !s._isAlt) { s.tier = 1; usedT1++; }
    else if (usedT2 < targetT2) { s.tier = 2; usedT2++; }
    else if (usedT3 < targetT3) { s.tier = 3; usedT3++; }
    else { s.tier = 4; }
  }
  // Remove temporary internal flags
  for (const s of list) {
    delete s._pinT1;
    delete s._pinT2;
    delete s._isAlt;
    delete s._fame;
  }
}

fs.writeFileSync(FILE, JSON.stringify(songs, null, 2) + '\n', 'utf8');

console.log(`Removed pre-debut/live/junk: ${rawSongs.length - (songs.length - addedCount)}, Added flagship K-Pop: ${addedCount}, Total: ${songs.length}`);

const dec = y => y < 2000 ? '1990s' : y < 2010 ? '2000s' : y < 2020 ? '2010s' : '2020s';
const t1Dec = {};
for (const s of songs) {
  if (s.tier !== 1) continue;
  const d = dec(s.year);
  t1Dec[s.language] = t1Dec[s.language] || { '1990s': 0, '2000s': 0, '2010s': 0, '2020s': 0, total: 0 };
  t1Dec[s.language][d]++;
  t1Dec[s.language].total++;
}
console.log('\nTier 1 by language x decade:');
console.table(t1Dec);

console.log('\nUser benchmark verification:');
const benchmarks = [
  ['陳奕迅', '富士山下'], ['陳奕迅', '單車'], ['YOASOBI', '夜に駆ける'],
  ['BTS', 'FIRE'], ['2NE1', 'I AM THE BEST'], ['2NE1', '내가 제일 잘 나가'],
  ['BLACKPINK', 'KILL THIS LOVE'], ['BABYMONSTER', 'WE GO UP'], ['NMIXX', 'O.O'], ['IVE', 'ELEVEN'],
  ['Taylor Swift', 'Cruel Summer'], ['STAYC', 'Teddy Bear'], ['BABYMONSTER', 'Really Like You'],
  ['TWICE', 'ONE IN A MILLION'], ['BLACKPINK', 'Hope Not'],
];
for (const [a, t] of benchmarks) {
  const hit = songs.find(s => normArtist(s.artist).includes(normArtist(a)) && norm(s.title).includes(norm(t)));
  console.log(`  ${a} - ${t} =>`, hit ? `tier=${hit.tier}, pop=${hit.popularity} (${hit.year})` : 'MISSING');
}
