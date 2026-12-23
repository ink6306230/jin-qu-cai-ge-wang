'use strict';
/* 按各語言本地主流榜單重新校準四級難度（Tier 1–4）：
   嚴格要求【歌手 + 歌名】同時匹配，避免同名不同歌手誤判為 Tier 1。
   - ja (J-POP): Billboard Japan Hot 100 / LINE Music / Rakuten Music / Oricon
   - ko (K-POP): iChart（Melon / Genie / FLO / Bugs / Circle Chart）
   - yue (粵語): 叱咤903 / RTHK 中文歌曲龍虎榜 / TVB / Spotify HK / KKBOX HK
   - zh (華語): KKBOX 華語榜 / Hit FM 年度百首 / Billboard Taiwan
   - en (英語): Billboard Hot 100 / UK Official Singles Chart / Spotify Global */

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const rawSongs = JSON.parse(fs.readFileSync(FILE, 'utf8'));

// Remove wrong-script / wrong-language tracks discovered in double-check
const REMOVE_WRONG_SCRIPT = new Set([
  5370,  // Korean band "Eve" misclassified into ja
  5371,  // Korean band "Eve" misclassified into ja
  5373,  // Korean band "Eve" misclassified into ja
  13184, // Japanese track "えーるず - Hit!!!" misclassified into en
  13368, // Korean artist "나얼 - Soul Pop City" misclassified into ja
]);

const songs = rawSongs.filter(s => !REMOVE_WRONG_SCRIPT.has(s.id));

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

// Each entry: [artistSubstrings[], titleExactNorms[]]
const CHART_RULES = {
  ja: [
    [['mrsgreenapple', 'ミセス'], ['ライラック', 'lilac', 'ダーリン', 'darling', 'クスシキ', 'kusushiki', 'ケセラセラ', 'queserasera', 'ビターバカンス', 'bittervacances', 'soranji', '青と夏', 'aotonatsu', '点描の唄', 'インフェルノ', 'ダンスホール']],
    [['米津玄師', 'kenshiyonezu', 'daoko'], ['lemon', 'irisout', 'plazma', 'kickback', 'bowandarrow', 'loser', 'ピースサイン', 'peacesign', '打上花火', 'uchiagehanabi', '馬と鹿', 'umatoshika', '感電', 'kanden', 'flamingo', 'orion', '死神', 'shinigami', 'janedoe', '灰色と青', 'haiirotoao', '春雷', 'shunrai', 'm87']],
    [['yoasobi'], ['アイドル', 'idol', '夜に駆ける', '怪物', '祝福', '群青', '勇者', 'ハルジオン', 'もう少しだけ', '三原色', '大正浪漫', '優しい彗星', 'アンコール', 'あの夢をなぞって', 'セブンティーン', 'アドベンチャー', 'heartbeat']],
    [['official髭男', 'officialhige', '髭男'], ['pretender', 'subtitle', 'crybaby', 'ミックスナッツ', 'ilove', '宿命', 'yesterday', '115万キロのフィルム', 'ノーダウト', 'standbyyou', 'tattoo']],
    [['ado'], ['うっせぇわ', '新時代', '踊', '唱', '私は最強', 'ギラギラ', '逆光', '阿修羅ちゃん', 'ウタカタララバイ', 'クラクラ', 'レディメイド']],
    [['vaundy'], ['怪獣の花唄', '踊り子', '不可幸力', '東京フラッシュ', 'napori', 'タイムパラドックス', 'chainsawblood', '恋風邪にのせて', '世界の秘密']],
    [['星野源', 'genhoshino'], ['恋', 'koi', '喜劇', 'comedy', 'sun', 'ドラえもん', 'doraemon', 'アイデア', 'idea', '不思議', 'fushigi', 'popvirus', 'weekend']],
    [['宇多田ヒカル', 'hikaruutada'], ['firstlove', 'automatic', 'onelastkiss', 'beautifulworld', 'pinkblood', 'sakuraドロップス', 'sakuranagashi', 'flavoroflife', 'prisoneroflove', 'passion']],
    [['lisa'], ['紅蓮華', '炎', '明け星', 'catchthemoment', 'unlasting', 'adamas', 'crossingfield']],
    [['aimer'], ['残響散歌', 'カタオモイ', '蝶々結び', 'refrain', 'brave', 'starringchild']],
    [['spyair'], ['イマジネーション', '現状ディストラクション', 'サムライハート', 'オレンジ']],
    [['kanaboon'], ['シルエット', 'ないものねだり']],
    [['flow'], ['go', 'sign', 'colors']],
    [['eve'], ['廻廻奇譚', 'ドラマツルギー', 'お気に召すまま', 'いのちの食べ方']],
    [['creepynuts'], ['blingbangbangborn', 'オトノケ', 'otonoke', 'のびしろ', 'よふかしのうた']],
    [['優里', 'yuuri'], ['ドライフラワー', 'driedflower', 'ベテルギウス', 'betelgeuse', 'レオ', 'leo', 'シャッター', 'shutter', 'ビリミリオン', 'billimillion', 'かくれんぼ', 'kakurenbo']],
    [['藤井風', 'fujiikaze'], ['死ぬのがいいわ', 'きらり', 'まつり', '満ちてゆく', '花', '優しさ', '何なんw', 'grace']],
    [['あいみょん', 'aimyon'], ['マリーゴールド', '裸の心', '君はロックを聴かない', '今夜このまま', '愛を伝えたいだとか']],
    [['ずっと真夜中', 'zutomayo'], ['秒針を噛む', 'お勉強しといてよ', '勘冴えて悔しいわ', 'あいつら全員同窓会']],
    [['backnumber'], ['クリスマスソング', '高嶺の花子さん', '水平線', 'ハッピーエンド', 'ヒロイン', 'アイラブユー']],
    [['サカナクション', 'sakanaction'], ['怪獣', '新宝島', '忘れられないの']],
    [['radwimps'], ['前前前世', 'なんでもないや', 'スパークル', '愛にできることはまだあるかい']],
    [['高橋洋子'], ['残酷な天使のテーゼ']],
    [['zard'], ['負けないで', 'マイフレンド']],
    [['スピッツ', 'spitz'], ['チェリー', 'ロビンソン', '空も飛べるはず', '美しい鰭', '楓', '涙がキラリ']],
    [['サザンオールスターズ', 'southernallstars'], ['tsunami', '真夏の果実', 'manatsunokajitsu', '希望の轍', 'kibonowadachi', '勝手にシンドバッド']],
    [['mongol800'], ['小さな恋のうた']],
    [['安室奈美恵', 'namieamuro'], ['canyoucelebrate', 'hero', 'babydontcry', 'dontwannacry']],
    [['浜崎あゆみ', 'ayumihamasaki'], ['m', 'seasons', 'boysgirls', 'evolution']],
    [['嵐', 'arashi'], ['lovesosweet', 'onelove', 'arashi', 'happiness', 'monster', 'truth']],
    [['中島美嘉', 'mikanakashima'], ['雪の華', 'glamoroussky']],
    [['oneokrock'], ['whereveryouare', 'thebeginning', '完全感覚dreamer', 'renegades']],
    [['asiankungfugeneration'], ['リライト', 'ソラニン']],
    [['bumpofchicken'], ['天体観測', 'souvenir']],
    [['kinggnu'], ['白日', '一途', 'specialz', '逆夢']],
    [['saucydog'], ['シンデレラボーイ']],
    [['greeeen'], ['キセキ', '愛唄', '遥か']],
    [['松原みき'], ['真夜中のドア']],
    [['竹内まりや'], ['plasticlove']],
    [['山下達郎'], ['rideontime', 'クリスマスイブ']],
    [['beatcrusaders'], ['hitintheusa']],
    [['ビッケブランカ'], ['blackrover']],
    [['感覚ピエロ'], ['ハルカミライ']],
  ],

  ko: [
    [['아이유', 'iu'], ['좋은날', 'goodday', '밤편지', 'throughthenight', 'blueming', 'lilac', '라일락', 'celebrity', '에잇', 'eight', 'palette', '팔레트', '금요일에만나요', '너랑나', '스물셋', '분홍신', 'holssi', '홀씨', 'shopper', 'strawberrymoon', 'bbibbi', '삐삐', 'lovewinsall']],
    [['newjeans', '뉴진스'], ['ditto', 'hypeboy', 'omg', 'supershy', 'eta', 'attention', 'cookie', 'howsweet', 'bubblegum', 'supernatural']],
    [['ive', '아이브'], ['lovedive', 'afterlike', 'iam', 'kitsch', 'eleven', 'baddie', 'heya', '해야', 'rebelheart', 'bangbang']],
    [['aespa', '에스파'], ['supernova', 'armageddon', 'whiplash', 'nextlevel', 'spicy', 'drama', 'savage', 'blackmamba', 'dreamscometrue', 'girls', 'illusion']],
    [['gidle', '여자아이들', '아이들'], ['tomboy', 'nxde', 'queencard', '퀸카', 'fate', '나는아픈건딱질색이니까', 'latata', 'hann', 'hwaa', 'mybag', 'klaxon', 'superlady']],
    [['bts', '방탄소년단'], ['dynamite', 'butter', '봄날', 'springday', '작은것들을위한시', 'boywithluv', 'permissiontodance', 'dna', 'fakelove', 'idol', '피땀눈물', 'bloodsweattears', 'micdrop', 'lifegoeson', 'yettocome', 'ineedu', 'fire', '불타오르네', 'run', 'saveme', 'blackswan']],
    [['blackpink', '블랙핑크'], ['뚜두뚜두', 'ddududdudu', 'killthislove', 'howyoulikethat', 'pinkvenom', 'shutdown', 'lovesickgirls', '마지막처럼', 'asifitsyourlast', 'boombayah', '붐바야', '휘파람', 'whistle', '불장난', 'playingwithfire']],
    [['rose', '로제', 'rosé'], ['apt', 'ontheground', 'gone']],
    [['jennie', '제니'], ['solo']],
    [['jisoo', '지수'], ['flower', '꽃']],
    [['bigbang', '빅뱅'], ['뱅뱅뱅', 'bangbangbang', 'fantasticbaby', '하루하루', 'haruharu', '거짓말', 'lies', 'loser', 'baebae', '봄여름가을겨울', 'stilllife', '맨정신', 'sober', '우리사랑하지말아요', '에라모르겠다', 'fxxkit', 'lastdance']],
    [['gdragon', '지드래곤'], ['toobad', 'power', '삐딱하게', 'crooked', '무제', 'untitled2014', 'heartbreaker']],
    [['taeyang', '태양'], ['눈코입', 'eyesnoselips', 'vibe']],
    [['hwasa', '화사'], ['goodgoodbye', '마리아', 'maria', '멍청이', 'twit']],
    [['lesserafim', '르세라핌'], ['antifragile', 'fearless', 'unforgiven', 'perfectnight', 'easy', 'crazy', 'smart', '이브프시케그리고푸른수염의아내']],
    [['twice', '트와이스'], ['tt', 'cheerup', 'fancy', 'whatislove', 'feelspecial', 'likey', 'knockknock', 'dancethenightaway', 'yesoryes', 'icantstopme', 'alcoholfree', 'thefeels']],
    [['illit', '아일릿'], ['magnetic']],
    [['tws'], ['plottwist', '첫만남은계획대로되지않아']],
    [['day6'], ['예뻤어', 'youwerebeautiful', '한페이지가될수있게', 'timeofourlife', 'welcometotheshow', 'happy', '녹아내려요']],
    [['seventeen', '세븐틴'], ['손오공', 'super', '아주nice', 'verynice', '울고싶지않아', 'dontwannacry', 'leftandright', 'hot', '음악의신', 'godofmusic', 'maestro', 'mansae', '만세']],
    [['straykids', '스트레이키즈'], ['神메뉴', 'godsmenu', 'backdoor', 'maniac', '특', 'sclass', '락', 'lalalala', 'chkchkboom']],
    [['exo', '엑소'], ['으르렁', 'growl', 'loveshot', 'callmebaby', 'monster', 'kokobop', 'tempo', '첫눈']],
    [['redvelvet', '레드벨벳'], ['psycho', '빨간맛', 'redflavor', 'badboy', 'peekaboo', 'feelmyrhythm', 'russianroulette']],
    [['girlsgeneration', '소녀시대', 'snsd'], ['gee', '소원을말해봐', 'genie', 'intothenewworld', '다시만난세계']],
    [['taeyeon', '태연'], ['tox', 'invu', 'fine', 'rain', 'i', 'weekend', '사계', 'fourseasons']],
    [['zico', '지코'], ['아무노래', 'anysong', 'spot', 'boysandgirls']],
    [['akmu', '악뮤', '악동뮤지션'], ['lovelee', '어떻게이별까지사랑하겠어', '200', 'givelove', 'nakka', '오랜날오랜밤']],
    [['ikon', '아이콘'], ['사랑을했다', 'lovescenario', 'killingme', '죽겠다']],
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
    [['陳奕迅', 'easonchan'], ['浮誇', 'k歌之王', '明年今日', '富士山下', '單車', '夕陽無限好', '陀飛輪', '葡萄成熟時', '無條件', '任我行', '最佳損友']],
    [['張敬軒', 'hinscheung'], ['酷愛', '櫻花樹下', '春秋', '青春常駐', '俏郎君', '隱形遊樂場', '某種老朋友']],
    [['張天賦', 'mccheung', 'mc張天賦'], ['記憶棉', '反對無效', '世一', '老派約會之必要', '小心地滑', '抽']],
    [['姜濤', 'keungto'], ['矇著嘴說愛你', '鏡中鏡']],
    [['張學友', 'jackycheung'], ['吻別', '每天愛你多一些', '一生中最愛', '李香蘭']],
    [['張國榮', 'lesliecheung'], ['追', '風繼續吹', 'monica', '左右手']],
    [['王菲', 'fayewong'], ['暗湧', '約定', '紅豆', '容易受傷的女人', '執迷不悔', '曖昧', '棋子']],
    [['容祖兒', 'joeyyung'], ['痛愛', '心淡', '我的驕傲', '續集', '山林道']],
    [['楊千嬅', 'miriamyeung'], ['少女的祈禱', '可惜我是水瓶座', '小城大事', '野孩子']],
    [['謝安琪', 'kaytse'], ['鍾無豔', '喜帖街', '年度之歌', '山林道']],
    [['陳柏宇', 'jasonchan'], ['你瞞我瞞', '別來無恙', '霸氣情歌']],
    [['古巨基', 'leoku'], ['必殺技', '愛與誠', '愛得太遲']],
    [['陳小春', 'jordanchang', 'jordanchan'], ['相依為命', '獻世']],
    [['側田', 'justinlo'], ['命硬', '男人ktv']],
    [['林家謙', 'terencelam'], ['一人之境', '神奇的糊塗魔藥', '某種老朋友', '時光倒流一句話']],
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
    [['陳奕迅', 'easonchan'], ['十年', '愛情轉移', '浮誇', '孤勇者', '讓我留在你身邊', '好久不見']],
    [['鄧紫棋', 'gem', 'g.e.m.'], ['光年之外', '泡沫', '喜歡你', '倒數', '句號', '來自天堂的魔鬼', '摩天動物園']],
    [['五月天', 'mayday'], ['突然好想你', '倔強', '知足', '溫柔', '離開地球表面', '後來的我們', '頑固']],
    [['張惠妹', 'amei', 'a-mei'], ['聽海', '三天三夜', '連名帶姓']],
    [['蔡依林', 'jolintsai', 'jolin'], ['日不落', '倒帶', '舞孃', '說愛你', '愛情三十六計']],
    [['薛之謙', 'jokerxue'], ['演員', '醜八怪', '剛剛好']],
    [['李榮浩', 'lironghao'], ['年少有為', '李白', '模特', '烏梅子醬']],
    [['周興哲', 'ericchou'], ['以後別做朋友', '怎麼了', '你啊你啊']],
    [['梁靜茹', 'fishleong'], ['勇氣', '可惜不是你', '情歌']],
    [['孫燕姿', 'stefaniesun'], ['我懷念的', '天黑黑', '遇見', '綠光']],
    [['田馥甄', 'hebe'], ['小幸運', '寂寞寂寞就好']],
    [['蘇打綠', 'sodagreen', '吳青峰'], ['小情歌', '無與倫比的美麗']],
    [['光良', 'michaelwong'], ['童話']],
    [['韋禮安', 'weibird'], ['如果可以']],
    [['八三夭', '831'], ['想見你想見你想見你']],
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

function isLocalChartHit(song) {
  const rules = CHART_RULES[song.language];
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

const OBSCURE_TITLE = /\b(remix|mix|demo|acoustic|version|ver\.|edit|extended|rework|dub|live|session|take\s*\d|part\s*\d|pt\.?\s*\d|interlude|skit|bonus|hidden|remaster(?:ed)?\s*\d{4})\b|〜|～/i;
const CLEAN_REMASTER = /\(\s*\d{4}\s*remaster(?:ed)?\s*\)|\[\s*\d{4}\s*remaster(?:ed)?\s*\]|\(\s*remastered\s*\d{4}\s*\)/i;

const groups = new Map();
for (const s of songs) {
  const k = `${s.language}|${s.artist}`;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(s);
}

const chartHitsMatched = { ja: 0, ko: 0, yue: 0, zh: 0, en: 0 };

for (const list of groups.values()) {
  const scored = list.map(s => {
    const isExactRemaster = CLEAN_REMASTER.test(s.title);
    const isChartHit = isLocalChartHit(s);
    const hasObscure = !isExactRemaster && OBSCURE_TITLE.test(s.title);
    const isOriginalSeed = s.id <= 206;
    if (isChartHit) chartHitsMatched[s.language]++;
    return { s, isChartHit, hasObscure, isOriginalSeed };
  });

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
      x.s.tier = 1;
    } else if (x.isChartHit && x.hasObscure) {
      x.s.tier = 2;
    } else if (x.isOriginalSeed) {
      x.s.tier = 2; // Strictly only verified local chart hits get Tier 1!
    } else if (n <= 4) {
      x.s.tier = x.hasObscure ? 4 : Math.max(2, x.s.tier || 3);
    } else {
      const pct = i / n;
      if (x.hasObscure) {
        x.s.tier = pct < 0.5 ? 3 : 4;
      } else if (pct < 0.25) {
        x.s.tier = 2;
      } else if (pct < 0.60) {
        x.s.tier = 3;
      } else {
        x.s.tier = 4;
      }
    }
  });
}

fs.writeFileSync(FILE, JSON.stringify(songs, null, 2) + '\n', 'utf8');

console.log(`Removed wrong-script tracks: ${rawSongs.length - songs.length}, Remaining: ${songs.length}`);
console.log('Strict (artist+title) local chart T1 matches:', chartHitsMatched);
const byLangTier = {};
for (const s of songs) {
  byLangTier[s.language] = byLangTier[s.language] || { 1: 0, 2: 0, 3: 0, 4: 0 };
  byLangTier[s.language][s.tier]++;
}
console.log('New tier distribution:', byLangTier);
