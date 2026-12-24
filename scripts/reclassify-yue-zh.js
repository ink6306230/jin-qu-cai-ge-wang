#!/usr/bin/env node
'use strict';

/**
 * Dedicated Cantonese (yue) vs Mandarin (zh) Language Definition Library & Classifier.
 *
 * Rules applied in priority order:
 * 1. Explicit title tags: (國)/(國語)/Mandarin -> zh; (粵)/(粵語)/Cantonese -> yue
 * 2. Exact/curated artist-title definition lists for dual-language HK/TW/CN artists
 * 3. Primarily-Mandarin artists mistakenly tagged as yue -> zh (unless explicitly Cantonese)
 * 4. Simplified Chinese Mandarin-only tracks mistakenly in yue -> zh
 * 5. Safe deduplication if moving a track creates an exact (artist, normTitle, language) dup
 */

const fs = require('fs');
const path = require('path');

const DATA_PATH = path.join(__dirname, '..', 'data', 'songs.json');

function normTitle(t) {
  return String(t || '')
    .toLowerCase()
    .replace(/\s*[(\[（【][^)\]）】]*(remaster|live|acoustic|version|ver\.?|mix|edit|mono|stereo|feat\.?|ft\.?|國語|國|粵語|粵|mandarin|cantonese|電影|电影|劇集|剧集|主題曲|主题曲|片尾曲|插曲|電影版|原聲|情歌王)[^)\]）】]*[)\]）】]/gi, '')
    .replace(/[\s·\-—_.,!！?？'"“”‘’《》()（）\[\]【】]/g, '')
    .trim();
}

function normArtist(a) {
  return String(a || '').toLowerCase().replace(/\s+/g, '');
}

// Explicit language tags in track title
const EXPLICIT_ZH_TAG = /[(（\[【\s](?:國|國語|國語版|mandarin(?:\s*version)?|中文版)[)）\]】\s$]|(?:國語版|Mandarin\s*Version|國語\)|\s+國\)|\(國\)|\(國語\)|國語版[)）]|\s-\s*國語?)$/i;
const EXPLICIT_YUE_TAG = /[(（\[【\s](?:粵|粵語|粵語版|cantonese(?:\s*version)?)[)）\]】\s$]|(?:粵語版|Cantonese\s*Version|粵語\)|\s+粵\)|\(粵\)|\(粵語\))$/i;

// Artists whose catalog is overwhelmingly Mandarin (when leaking into yue)
const MANDARIN_ONLY_ARTISTS = new Set([
  '方大同', 'khalil fong',
  '周杰倫', 'jay chou',
  '周華健', 'emil chau', 'wakin chau',
  '任賢齊', 'richie jen',
  '王力宏', 'leehom wang',
  '韋禮安', 'weibird',
  '五月天', 'mayday',
  '徐佳瑩', 'lala hsu',
  '張傑', '张杰', 'jason zhang',
  '林俊傑', 'jj lin',
  '孫燕姿', 'stefanie sun',
  '蔡依林', 'jolin tsai',
  '田馥甄', 'hebe tien',
  '張惠妹', 'a-mei', 'amei',
  '陶喆', 'david tao',
  '周興哲', 'eric chou',
  '李榮浩', 'ronghao li',
  '薛之謙', 'joker xue',
  '毛不易', 'mao buyi',
  '告五人', 'accusefive',
  '蘇打綠', 'sodagreen',
  '梁靜茹', 'fish leong',
  '楊丞琳', 'rainie yang',
  '張韶涵', 'angela chang',
  '徐佳瑩', 'lala',
  '盧廣仲', 'crowd lu',
  '蕭敬騰', 'jam hsiao',
  '林宥嘉', 'yoga lin',
  '陳綺貞', 'cheer chen',
  '潘瑋柏', 'wilber pan',
  '羅志祥', 'show lo',
  '伍佰', 'wu bai',
  '庾澄慶', 'harlem yu',
  '齊秦', 'chyi chin',
  '張信哲', 'jeff chang',
  '辛曉琪', 'winnie hsin',
  '萬芳', 'wan fang',
  '蔡健雅', 'tanya chua',
  '戴佩妮', 'penny tai',
  '魏如萱', 'waa wei',
  '動力火車', 'power station',
  '周深', 'charlie zhou',
  '汪蘇瀧', 'silence wang',
  '許嵩', 'vae',
  '胡彥斌', 'tiger hu',
  '劉若英', 'rene liu',
  '郭靜', 'claire kuo',
  '曾沛慈', 'pets tseng',
  '畢書盡', 'bii',
  '陳勢安', 'andrew tan',
  '周傳雄', 'steve chou',
  '光良', 'michael wong',
  '品冠', 'victor wong',
  '游鴻明', 'chris yu',
  '張宇', 'phil chang',
  '黃小琥', 'tiger huang',
  '蕭煌奇', 'ricky hsiao',
  'a-lin', 'alin',
  '彭佳慧', 'julia peng',
  '孫盛希', 'shi shi',
  '陳粒', 'chen li',
  '郁可唯', 'yisa yu',
  '張碧晨', 'diamond zhang',
  'g.e.m. 邓紫棋',
  '尚雯婕', '費玉清', '黄龄', '黃齡', '王洁实', '任素汐', '李泉', '刺猬', 'doudou',
  '吳奇隆', '許美靜', '江語晨', '宏宇', '李玟', '宋冬野', '舒淇', '183club', '王心凌',
  '許茹芸', 'valen hsu', '亂彈', '亂彈阿翔', '侯湘婷', '范曉萱', 'akini jing', 'bobby chen',
  'leah dou', 'tia ray', '萧敬腾', 'jike junyi', '五条人', '李迪文', '劉歡', '刘欢', '蕭人鳳',
  '范宗沛', '陳依婷',
]);

// Known Mandarin tracks by dual-language Hong Kong artists
// Keys are substrings matched against artist name
const ZH_TITLES_BY_ARTIST = {
  '張學友': [
    '吻別', '一千個傷心的理由', '一路上有你', '心碎了無痕', '秋意濃', '祝福', '偷心', '回頭太難',
    '情書', '忘記你我做不到', '你最珍貴', '她來聽我的演唱會', '心如刀割', '我等到花兒也謝了',
    '相愛很難', '二分之一的幸福', '微塵', '有病呻吟', '如果這都不算愛', '咖啡', '慢慢',
    '深海', '想和你去吹吹風', '每天愛你多一些國語', '回頭太難', '一路上', '煩惱歌', '好久不見',
    '醒著做夢', '用餘生去愛', '時間有淚', '不錯', '我醒著做夢', '定風波', '在這裡', '離人',
    '紐約的司機駕著北京的夢', '等風雨經過', '給朋友', '失眠夜', '左右為難', '甲乙丙丁',
    '你冷得像風', '你好毒', '她來聽我的演唱會', '別問', '相思風雨中國語', '誰想輕輕偷走我的吻',
    '總有一天等到你', '真愛', '擁有', '一滴淚', '最後一封信', '不老的傳說國語', '藍雨國語',
    '愛火', '回頭太難', '對你的愛越深就越來越心痛', '三天兩夜', '紐約的司機', '放逐',
    '樓上來的聲音', '這一次意外', '如果愛', '命運曲', '我們', '他那裡下雨嗎', '我真的受傷了',
    '煩惱歌', '不經一事不長一智', '聽海', '心動', '愛很簡單', '月巴女且', '情網',
  ],
  '陳奕迅': [
    '十年', '淘汰', '孤獨患者', '聖誕結', '愛情轉移', '紅玫瑰', '好久不見', '因為愛情',
    '不要說話', '穩穩的幸福', '陪你度過漫長歲月', '讓我留在你身邊', '孤勇者', '我們',
    '你給我聽好', '可以了', '兄妹', '你的背包', '愛是懷疑', '不如這樣', '全世界失眠',
    'k歌之王國語', '富士山下國語', '內疚', '倒帶人生', '這樣很好', '是但求其愛', '致明日的舞',
    '誰來剪月光', '之外', '披風', '海膽', '放', '收心操', '零下十度', '多少', '煙味',
    '路一直都在', '太陽照常升起', '土星環', '然后呢', '然後呢', '積木', '寂寞讓你更快樂',
    '對不起謝謝', '不然你要我怎麼樣', '娛樂天空', '四季圈', '藍色頻閃', '這樣很好',
    '起點終站', '無條件國語', '預感', '婚禮的祝福', '拜訪', '醞釀', '拔河', '謝謝儂',
    '想哭', '一個人', '低等動物國語', '浮誇國語', '白玫瑰', '黑洞', '夢的可能', '給你',
    '這樣子', '我們都寂寞', '一切還好', '快高長大', '不來也不去', '塵大師', '人是', '暴風雨',
  ],
  '王菲': [
    '棋子', '如愿', '如願', '世界贈予我的', '紅豆', '人間', '但願人長久', '你在终点等我',
    '你在終點等我', '我願意', '匆匆那年', '天空', '矜持', '旋木', '臉', '流年', '笑忘書',
    '催眠', '百年孤寂', '開到荼靡', '紅粉菲菲', '我也不想這樣', '只愛陌生人', '你快樂所以我快樂',
    '悶', '懷念', '寒武紀', '新房客', '香奈兒', '阿修羅', '彼岸花', '寓言', '光之翼',
    '等等', '單行道', '流浪的紅舞鞋', '色盲', '將愛', '空城', '不留', '美錯', '乘客',
    '陽寶', '旋木', '致青春', '愛不可及', '清風徐來', '塵埃', '無問西東', '我和我的祖國',
    '你是我的眼', '传奇', '傳奇', '又見炊煙', '南海姑娘', '君心我心', '翠湖寒', '一個小心願',
    '雪中蓮', '你在我心中', '當時的月亮', '過眼雲煙', '蝴蝶', '精采', '守望麥田', '半途而廢',
    '感情生活', '飛', '墮落', '麻醉', '你', '懷念', '我愛你', '小聰明', '不變', '醒不來',
    '誓言', '討好自己', '天使', '天空', '影子', '不變', '眷戀', '無常', '浮躁', '末日',
    '墮落', '掃興', '野三坡', '哪兒', '想像', '迷魂記國語', '償還', '因為愛情', '天空',
  ],
  '林憶蓮': [
    '至少還有你', '傷痕', '愛上一個不回家的人', '聽說愛情回來過', '當愛已成往事', '為你我受冷風吹',
    '不必在乎我是誰', '夜太黑', '鏗鏘玫瑰', '失蹤', '紙飛機', '遠走高飛', '最好的事',
    '詞不達意', '蓋亞', '寂寞擁擠', '枯榮', '無言歌', '柿子', '纖維', '沙文', '歸零',
    '走在大街的女子', '影子情人', '明白', '诱惑的街', '誘惑的街', '我坐著', '玫瑰香',
    '默讀傷悲', '只要珍惜', '放開手', '還是你', '不還你', '面對面', '我明白', '我們都愛',
    '飛的理由', '重遇', '愛的廢墟', '夜長夢多', '情人的眼淚', '危險關係', '哈囉寂寞',
    '是該結束的時候', '愛傷害了你我', '誰是我的唯一', '夜來香', '你給我的愛不是愛',
    '破曉ii', '破曉 II', '此情只待成追憶', '相愛時候到了', '存在', '不許你註定一人',
    '最好的事', '一個人的', '回到原來', '一個人', '失蹤', '不會結束的故事', '日與夜',
  ],
  '莫文蔚': [
    '忽然之間', '慢慢喜歡你', '陰天', '如果沒有你', '外面的世界', '盛夏的果實', '他不愛我',
    '這世界那麼多人', '那麼愛你為什麼', '電台情歌', '愛', '廣島之戀', '寂寞的戀人啊',
    '堅強的理由', '雙城故事', '單人房雙人床', '愛我的請舉手', '其實我一直都想對你說',
    '寶貝', '當你老了', '看看', '一切安好', '親愛的', '沒有圍牆的世界', '愛死你',
    '你給我多少時間', '兩個女孩', '十二樓', '開水與白麵包', '愛情', '愛情真偉大',
    '偷情', '頭號粉絲', '不散不見', '瑕疵', '歲月裡的花', '北極光', '只愛陌生人',
    '青山在', '半生緣', '如果沒有你', '我們在', '絕', '慢慢喜歡你', '如初之光',
    '心領神會', '天一半地一半', '絕', '沒時間', '我想你了', '你快樂所以我快樂', '真的嗎',
    '寂寞的戀人', '午夜前的十分鐘', '他不愛我', '失戀萬歲', '愛情', '看透', '手',
    '如果沒有你', '天下大同', '境外', '時間裡的飛人', '哪怕', '親愛的', 'I Do',
    '被我弄丢的你', '被我弄丟的你', '只是不夠愛',
  ],
  '梁詠琪': [
    '短髮', '膽小鬼', '中意他', '新鮮', '花火', '愛得起', '洗臉', '許願', '淚海',
    '原來愛情這麼傷', '偏見', '天使與海豚', '口香糖', '緊急的眼淚', '凹凸', '高妹正傳',
    '某年仲夏', '沉澱', '最美', '魔幻季節', '歸屬感', '給自己的情歌', '愛情海', '時間海',
    '順時針', '我的方式', '花火', '禮物', '蝴蝶吻', '換約', '你不是一個人', '成長的短髮',
    'short hair', 'coward', 'liking him', 'fresh', 'love turns out to be hurting so much',
    'prejudice', 'i will be loving you', 'having no choice', 'the price of love', 'day by day',
  ],
  '劉德華': [
    '忘情水', '冰雨', '笨小孩', '愛你一萬年', '天意', '男人哭吧不是罪', '來生緣', '練習',
    '恭喜發財', '真永遠', '謝謝你的愛', '世界第一等', '如果有一天', '當我遇上你', '太想愛',
    '心肝寶貝', '無間道國語', '一生一次', '相思成災', '孤星淚', '中國人', '纏綿', '浪花',
    '鐵了心愛你', '木魚與金魚', '黑蝙蝠中隊', '我的心只可容納你', '牧笛', '一', '回家的路',
    '解開', '你是我的女人國語', '愛情新活力', '超人', '我恨我癡心', '再說一次我愛你',
    '一顆心', '愛你一萬年', '永遠記得你', '謝謝你的愛', '來生緣', '可不可以', '悟',
  ],
  '郭富城': [
    '我是不是該安靜的走開', '對你愛不完', '到底有誰能夠告訴我', '傷心', '愛的呼喚國語',
    '你是我的一切', '動起來', '我為何讓你走', '渴望', '說聲我愛你', '旅途', '藍色魅力',
    '分享愛', '愛定你', '我想偷偷對你說我愛你', '敬啟者', '愛你', '你是我的唯一',
    '把所有的愛都留給你', '傷心的話留到明天再說', '難道你現在還不知道', '愛你',
    '當我知道你們相愛', '惊变', '创举',
  ],
  '黎明': [
    '今夜你會不會來', '深秋的黎明', '我來自北京', '我的親愛', '愛你不愛你', '心在跳',
    '如果可以再見你', '全日愛國語', '兩個人的煙火', '心痛', '堆積情感', '相逢在雨中',
    '你等我', '重愛輕友', '情緣', '有情天地', '愛是傻瓜', '別說', '誰', '一生癡心',
    '忘記你我做不到', '非我莫屬', '我可以忘記你', '兩個人的煙火', '心在跳', '是我',
  ],
  '杜德偉': [
    '無心傷害', '情人', '鍾愛一生', '天真', '拯救地球', '脫掉', '不走', '把你藏起來',
    '讓愛', '真的想你', '嫁給我', '快樂快燒壞', '愛你讓我勇敢', '不要重播', '絕不後悔',
    '跟著我一輩子', '為我照顧她', '黑色契約', '原來我愛你那麼多', '忘情號', '信自己',
    '鍾愛一生', '把你寵壞', '放一顆心', '中國夢·我的夢',
  ],
  '張衛健': [
    '你愛我像誰', '一輩子一場夢', '身體健康', '信徒', '孤獨不苦', '虛虛實實', '我要輕輕為你唱首歌',
    '很想有你', '痛哭', '你的背影', '我是真的愛你', '你值得我等待', '我不是張衛健', '給你的愛',
    '超人', '你愛我像誰', '幸福這麼遠那麼甜', '高高在下', '月圓了',
  ],
  '古巨基': [
    '忘了時間的鐘', '找到你是我最偉大的成功', '好想好想', '情歌王', '路邊攤', '嗜好',
    '我還是你的', '最終幻想', '還是覺得你最好', '愛得太遲國語', '我自問', '喜歡',
    '不聚不散', '承擔', '你是我最好的朋友', '一個人的精彩', '其實我我我', '給自己的情書',
    '許願', '天生一對', '沒有人', '我與你', '勁歌金曲2', '有一種愛',
  ],
  '鄭秀文': [
    '值得', '眉飛色舞', '出界', '背叛', '承諾', '完整', '缺席', '我應該得到', '捨得',
    '天衣無縫', '脆弱', '獨一無二', '愛上一個人', '如果你是我的傳說', '上弦月',
    '魅力燃燒', '永遠都不夠', '我們的主題曲國語', '美麗的誤會', '依靠', '很愛很愛你',
    '不准哭', '說清楚', '痴心為你', '失憶', '咖啡', '眉飛色舞', '愛你', '我就是愛你不害怕',
  ],
  '陳小春': [
    '我愛的人', '獨家記憶', '算你狠', '沒那種命', '神啊救救我', '友情歲月國語', '下半輩子',
    '離不開你', '抱一抱', '0932', '一定要幸福', '黃豆', '今生今世', '男人與公狗',
    '裝聾作啞', '我愛你', '多謝老天爺', '二楞子', '她', '中國夢·我的夢',
  ],
  '謝霆鋒': [
    '因為愛所以愛', '謝謝你的愛1999', '只要為你活一天', '舊傷口', '黃種人', '邊走邊愛國語',
    '一擊即中國語', '要我怎麼忘了他', '你不會了解', '香水', '空', '體無完膚', '異想天開',
    '塞車', '我什麼都不是', '活火山', '如果沒有感覺', '別來無恙', '釋放', '愛最大', '塑造',
  ],
  '許志安': [
    '想說', '為什麼你背著我愛別人', '上弦月', '甲乙丙丁', '你愛上他', '我們都要幸福',
    '失戀河', '戀愛頻率', '愛你', '男人最痛', '相信愛', '我還能愛誰', '這一秒',
    '你好嗎', '心血', '看清楚', '愛到最後', '不倦的蝴蝶', '我心裡有數',
  ],
  '蘇永康': [
    '男人不該讓女人流淚', '意猶未盡', '愛一個人好難', '相遇太早', '舊愛還是最美', '讓我暖一些',
    '我只是想要幸福', '悲傷止步', '我為你傷心', '如果這是情', '不願一個人', '太傻',
    '我只想要', '你愛我嗎', '她愛了我好久', '兩個人一個世界', '情來自有方',
  ],
  '張國榮': [
    '當愛已成往事', '我', '夜半歌聲', '深情相擁', '一輩子失去了你', '取暖',
    '永遠記得', '全世界只想你來愛我', '作伴', '兜風心情',
  ],
  '張敬軒': [
    '斷點', '只是太愛你', 'hurt so bad', '期待', '過雲雨', 'my way', '春天', '孤單公園',
    '擁抱每一刻', '吻得太逼真', '無能為力',
  ],
  '彭羚': [
    '囚鳥', '愛我別走', '黑色幽默', '情書', '等得太久',
  ],
  '鄭中基': [
    '戒情人', '想愛你', '別哭', '都是你的錯', '沒聽過的歌', '我們',
  ],
  '薛凱琪': [
    '蘇州河', '四人遊', '復刻回憶', '一起老去',
  ],
  '側田': [
    '原來你什麼都想要', '很想很想說再見',
  ],
  'twins': [
    '我很想愛他', '見習愛神', '只要我长达', '只要我長大', '同样的两个梦', '同樣的兩個夢',
  ],
  '謝安琪': [
    '我們都被忘了',
  ],
  '泳兒': [
    '星語心願', '清空',
  ],
  '黃耀明': [
    '真心英雄',
  ],
  '岑寧兒': [
    '追光者',
  ],
  '姜濤': [
    '愛不作聲',
  ],
  '盧瀚霆': [
    '愛不作聲',
  ],
  '李克勤': [
    '你是我的大明星',
  ],
  '王傑': [
    '一場遊戲一場夢', '英雄淚', '為了愛夢一生', '你把我灌醉', '沒有煙抽的日子',
    '忘記你不如忘記自己', '大約在冬季', '回家', '紅塵有你', '原來的我', '心痛',
  ],
  '鍾鎮濤': [
    '大海', '把悲傷留給自己', '恭喜恭喜',
  ],
  '王馨平': [
    '別問我是誰', '愛如潮水', '今夜你會不會來',
  ],
  '張栢芝': [
    '星語心願',
  ],
  'eason chan & faye wong': [
    '因為愛情', 'because of love',
  ],
  'hacken lee & zhou shen': [
    '不見就散',
  ],
  '831': [
    '眉飛色舞plus',
  ],
  '周柏豪': [
    '妳還怕大雨嗎', '我們都不是無辜的', '有生一天', '相安無事', '無力挽回', '我的宣言國語',
  ],
  '楊千嬅': [
    '微笑', '蝴蝶', '我很好', '你是唯一', '花與愛麗絲', '親', '色惑', '沒有你', '藍風', '因為所以',
  ],
  '容祖兒': [
    '揮著翅膀的女孩', '小小', '獨照', '就讓這大雨全都落下', '就让这大雨全都落下', '這就是愛嗎',
    '答案之書', '飄飄', '愛情復興', '明天愛誰', '說真的', '習慣失戀國語', '我的驕傲國語',
    '流沙', '不痛', '其實你很愛我', '愛一個上一課', '很忙', '沒關係', '一直看見天使',
    '加大力度', '第一百個我', '你不要', '長大', '為你', '如果這就是愛情', '剛好', '我也不想這樣',
  ],
  '陳慧琳': [
    '記事本', '花花宇宙國語', '不如跳舞', '三秒鐘', '愛你愛的', '不得了', '製造浪漫',
    '北極雪', '體會', '情不自禁', '我不以為', '微光', '希望國語', '再見北極雪', '你是不會懂的',
    '我們都是這樣失戀的', '短消息', '心不設防', '數到三就不哭', '自由', '對你太在乎',
  ],
  '葉蒨文': [
    '瀟灑走一回', '真心真意過一生', '選擇', '明月心', '燭光', '曾經心痛', '黎明不要來',
    '愛的可能', '女人的弱點國語', '焚心以火國語', '傷逝', '你今天要走', '蘭花草',
  ],
  '林子祥': [
    '男兒當自強國語', '選擇', '真的漢子國語', '長路漫漫伴你闖', '在水中央', '友愛長存',
    '決定', '愛到分離仍是愛', '感謝', '再見楊柳', '衝上雲霄',
  ],
  '草蜢': [
    '寶貝對不起', '限時專送abc', '失戀陣線聯盟', '一路順風', '愛不怕', '暗戀的代價',
    '半點心國語', '忘情森巴舞國語', '愛拼才會贏', '再見七月',
  ],
  '呂方': [
    '朋友別哭', '老情歌', '彎彎的月亮', '你令我快樂過', '愛一回傷一回', '多愛你一天',
    '每次都想呼喊你的名字', '天老情未老', '別了秋天', '流浪花國語', '聽不到的說話',
  ],
  '鄧紫棋': [
    '泡沫', '光年之外', '來自天堂的魔鬼', '喜歡你', '多遠都要在一起', '倒數', '句號',
    '差不多姑娘', '摩天動物園', '新的心跳', '再見', '平行世界', '孤獨', '超能力',
    '受難曲', '愛如意', '天空沒有極限',
  ],
  'g.e.m.': [
    '泡沫', '光年之外', '來自天堂的魔鬼', '喜歡你', '多遠都要在一起', '倒數', '句號',
    '差不多姑娘', '摩天動物園', '新的心跳', '再見', '平行世界', '孤獨', '超能力',
    '受難曲', '愛如意', '天空沒有極限',
  ],
};

// Keep iconic Cantonese songs explicitly pinned to yue (never move to zh)
const FORCE_YUE_TITLES = [
  '富士山下', '明年今日', '單車', '浮誇', 'k歌之王', '歲月如歌', '葡萄成熟時', '最佳損友',
  '陀飛輪', '任我行', '沙龍', '無條件', '時光倒流二十年', '苦瓜', '絲打', '阿牛', '落花流水',
  '愛是永恆', '只想一生跟你走', '餓狼傳說', '等你等到我心痛', '離開以後', '這麼近', '你的名字',
  '還是覺得你最好', '舊情綿綿', '每天愛你多一些', '情不禁', '分手總要在雨天', '李香蘭',
  '容易受傷的女人', '約定', '曖昧', '夢中人', '暗湧', '執迷不悔', '愛與痛的邊緣', '給自己的情書',
  '郵差', '償還', '守望麥田', '情誡', '尾班車', '海闊天空', '光輝歲月', '情人', '不再猶豫',
  '歲月無聲', '長城', '长城', '岁月无声', '无泪的遗憾', '高温派对', '卑面派对', '全是愛',
  '喜歡你', '冷雨夜', '真的愛妳', '大地', '我是憤怒', '灰色軌跡', '不再猶豫', '再見理想',
  '追', '今生今世', '怪你過份美麗', '有心人', '風繼續吹', 'monica', '無心睡眠', '側面',
  '左右手', '路過蜻蜓', '講不出再見', '一生中最愛', '愛在深秋', '朋友', '愛情陷阱', '霧之戀',
  '感情線上', '終身美麗', '默契', '我們的主題曲', '我們的主题曲', '信者得愛', '最後一次',
  '愛是…', '勇', '野孩子', '再見二丁目', '可惜我是水瓶座', '少女的祈禱', '姊妹', '小城大事',
  '心淡', '16號愛人', '東京人壽', '習慣失戀', '我的驕傲', '痛愛', '怯', '連續劇', '續集',
  '紅日', '月半小夜曲', '飛花', '高妹', '我不會唱歌', '罪人', '大會堂演奏廳', '一生不變',
  '櫻花樹下', '春秋', '笑忘書', '酷愛', '餘震', '青春常駐', '找對的人', '俏郎君', '隱形遊樂場',
  '夠鐘', '我的宣言', '傳聞', '百年不合', '還記得', '小白', '你瞞我瞞', '拍一半拖', '霸氣情歌',
  '沒有你我甚麼都不是', '別來無恙', '尊嚴', '認真如初', '奇洛李維斯回信', '男孩像你', '南瓜車',
  '給十年後的我', '慕容雪', '高山低谷', '相依為命', '取消資格', '失戀王', '犯賤', '獻世',
  '友共情', '歡樂今宵', '愛得太遲', '亂世情侶', '無聲仿有聲', '遊樂場', '愛後餘生', '活著viva',
  '玉蝴蝶', '非走不可', '潛龍勿用', '昨遲人', '爛泥', '唯獨妳是不可取替', '真心真意', '愛妳',
  '失樂園', '永遠愛著您', '半點心', '忘情森巴舞', '原諒我是我', '熱力節拍', '飄雪', '夜機',
  '紅茶館', '千千闋歌', '傻女', '玻璃窗的愛', '花花宇宙', '誰願放手', '對你太在乎', '大日子',
  '最愛是誰', '最爱是谁', '分分鐘需要你', '敢愛敢做', '十分十二吋', '三人行', '千億個夜晚',
  '男兒當自強', '似夢迷離', '似梦迷离', '祝福', '秋去秋來', '焚心以火', '女人的弱點',
  '十七歲', '暗裡著迷', '一起走過的日子', '情深說話未曾講', '夏日傾情', '我這樣愛你',
  '願你今夜別離去', '越夜越有機', '狂野之城', '鐵幕誘惑', '唱這歌', '愛的呼喚', 'para para sakura',
  '火熱動感', '從不喜歡孤單一個', '來夜方長', '黑色禮服', '分愛', '擦身情緣', '愛變了這世界襯衣',
  '求妳講清楚', '聽不到的說話', '妳令我快樂過', '呼吸有害', '假使世界原來不像你預期',
  '有誰共鳴', '沉默是金', '一生何求', '偏偏喜歡你', '念親恩', '幾許風雨', '憑著愛', '漫步人生路',
  '讓一切隨風', '浪子心聲', '鐵塔凌雲', '天才白痴夢', '上海灘', '萬水千山總是情', '兩忘煙水裡',
  '舊夢不須記', '逝去的諾言', '相思風雨中', '現代愛情故事', '片片楓葉情', '難念的經', '滄海一聲笑',
  '當年情', '英雄本色', '倩女幽魂', '天若有情', '一生愛你一個', '傻瓜', '傾斜', '依然',
  '前塵', '講多錯多', '你令我性感', '夜生活', '瘋了', '燒', '灰色', '心野夜', '再不在乎',
  '偷閒', '別再靠緊我', '匆匆', '癡纏', '因你瘋了',
];

// Build lookup Sets
const forceYueSet = new Set(FORCE_YUE_TITLES.map(normTitle));
const zhArtistMap = new Map();
for (const [artist, titles] of Object.entries(ZH_TITLES_BY_ARTIST)) {
  zhArtistMap.set(normArtist(artist), new Set(titles.map(normTitle)));
}

function classifyYueOrZh(song) {
  if (song.language !== 'yue' && song.language !== 'zh') return song.language;
  const titleRaw = String(song.title || '');
  const aLow = normArtist(song.artist);
  const tNorm = normTitle(titleRaw);
  const tCjk = tNorm.replace(/[a-z0-9]+$/i, ''); // strip trailing English subtitle e.g. "至少還有你atleastthereisyou"

  // 1. Explicit title tags always win
  if (EXPLICIT_ZH_TAG.test(titleRaw)) return 'zh';
  if (EXPLICIT_YUE_TAG.test(titleRaw)) return 'yue';

  // 2. Force iconic Cantonese tracks to yue
  if (song.language === 'zh' && forceYueSet.has(tNorm)) {
    // Only flip back to yue if it's a HK dual-language artist (avoid flipping TW/CN coincidences like 祝福/朋友/喜歡你/愛你)
    const hkArtists = ['陳奕迅', '張學友', '王菲', '林憶蓮', '莫文蔚', '梁詠琪', '劉德華', '郭富城', '黎明', '張國榮', '譚詠麟', '鄭秀文', '楊千嬅', '容祖兒', '古巨基', '謝霆鋒', '陳小春', '許志安', '蘇永康', '呂方', '杜德偉', '張衛健', '草蜢', '林子祥', '葉蒨文', '陳慧琳', '陳慧嫻', '李克勤', '張敬軒', 'beyond', 'twins'];
    if (hkArtists.some(h => aLow.includes(h)) && !['朋友', '祝福', '喜歡你', '愛你'].includes(tNorm)) {
      if (aLow.includes('王菲') && tNorm === '笑忘書') return 'zh';
      return 'yue';
    }
  }

  // 3. Curated Mandarin song list for dual-language HK artists
  if (song.language === 'yue') {
    for (const [key, set] of zhArtistMap.entries()) {
      if (aLow.includes(key)) {
        // Exceptions where HK artist has famous Mandarin song sharing a FORCE_YUE title
        if (forceYueSet.has(tNorm) || (tCjk && forceYueSet.has(tCjk))) {
          if (key === '王菲' && (tNorm === '笑忘書' || tNorm === '開到荼蘼')) return 'zh';
          if (key === '張國榮' && (tNorm === '我' || tNorm === '當愛已成往事')) return 'zh';
          if (key === '張學友' && (tNorm === '祝福' || tNorm === '我真的受傷了')) return 'zh';
          if (key === '林憶蓮' && tNorm === '當愛已成往事') return 'zh';
          if (key === '莫文蔚' && (tNorm === '愛' || tNorm === '忽然之間' || tNorm === '只是不夠愛')) return 'zh';
          if (key === '方大同') return 'zh';
          continue;
        }
        if (set.has(tNorm) || (tCjk.length >= 2 && set.has(tCjk))) return 'zh';
      }
    }

    // 4. Primarily-Mandarin artists leaking into yue
    for (const ma of MANDARIN_ONLY_ARTISTS) {
      if (aLow.includes(normArtist(ma))) {
        if (aLow.includes('許美靜') && (tNorm === '傾城' || tNorm.startsWith('明知故犯'))) return 'yue';
        if (aLow.includes('吳奇隆') && (tNorm === '愛出個未來' || tNorm === '梁祝' || tNorm === '一天一天等下去')) return 'yue';
        return 'zh';
      }
    }

    // 5. Simplified Chinese title markers (excluding known Apple Music simplified Cantonese titles)
    if (/[们这来个说为对时么会过点还发头经开进动现长声当无样爱丢哗达]/u.test(titleRaw)) {
      const keepYueSimplified = /Beyond|鄭秀文|盧冠廷|林子祥|易欣|胡清藍/i.test(song.artist) && /长城|岁月无声|高温派对|无泪的遗憾|卑面派对|最爱是谁|我们的主题曲|一样女生|分爱|两个世界|似梦迷离/i.test(titleRaw);
      if (!keepYueSimplified) return 'zh';
    }
  }

  return song.language;
}

const DROP_YUE_ARTIST_RE = /^(?:Leon Bridges|Auli'i Cravalho|Daft Punk|Corey Taylor|Astral Wonder|Bcalm|Stardust Dreams|Farelane|Bye Ocean|William Joseph|Into the Bliss|本間勇輔|中村一義|山本節生|Irene Grandi|Psy‐fa|大島ミチル|冷酷仙境|吳欣叡|陈致逸|孟可|Hans Zimmer|スイーツ探検隊|曾志豪|徐昕|陈宇鹏|Chinese Band|Instrumental|UserJoy Technology|亞洲愛樂樂團|非正式会谈成员|胡偉立|蔡志展|駱集益|YHVHSQUAD|T-Max|loli主語|王姝旖|dj ritualist)/i;

function shouldDropNonSong(s) {
  if (s.language !== 'yue') return false;
  const t = String(s.title || '').trim();
  const a = String(s.artist || '');
  if (DROP_YUE_ARTIST_RE.test(a)) return true;
  // Wang Fei numeric junk & Buddhist chants
  if (a.includes('王菲') && (/^[1-5]$/.test(t) || /佛母|菩提|禮讚經|四無量心|上師頌|般若波羅蜜多|度母|七支供養|殊勝心|彌勒佛咒|瑜伽法|迴向偈|曼達讚|讚利益偈/.test(t))) return true;
  if (/粤语蒸汽波/.test(t)) return true;
  if (a.includes('張國榮') && /日文版/.test(t)) return true;
  if (a.includes('彭羚') && /^rang woo gen ni zou$/i.test(t)) return true;
  if (a.includes('Twins') && t === '夏日狂哗') return true;
  if (a.includes('鄭秀文') && t === '我们的主题曲') return true;
  return false;
}

function main() {
  const dryRun = process.argv.includes('--dry');
  const songs = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));

  let movedYueToZh = 0;
  let movedZhToYue = 0;
  const samplesYueToZh = [];
  const samplesZhToYue = [];

  let droppedNonSong = 0;
  const filtered = [];
  for (const s of songs) {
    if (shouldDropNonSong(s)) {
      droppedNonSong++;
      if (dryRun) console.log('[DROP]', s.artist, '-', s.title);
      continue;
    }
    filtered.push(s);
  }

  for (const s of filtered) {
    if (s.language !== 'yue' && s.language !== 'zh') continue;
    const next = classifyYueOrZh(s);
    if (next !== s.language) {
      if (s.language === 'yue' && next === 'zh') {
        movedYueToZh++;
        samplesYueToZh.push(`${s.artist} - ${s.title}`);
      } else {
        movedZhToYue++;
        samplesZhToYue.push(`${s.artist} - ${s.title}`);
      }
      if (!dryRun) s.language = next;
    }
  }

  // Deduplicate by (language, normArtist, normTitle), preferring entries with preview URL
  const seen = new Map();
  const deduped = [];
  let droppedDupes = 0;
  for (const s of filtered) {
    const key = `${s.language}|${normArtist(s.artist)}|${normTitle(s.title)}`;
    if (seen.has(key)) {
      const idx = seen.get(key);
      const prev = deduped[idx];
      // Prefer one with preview or higher tier specificity (keep existing if equal)
      const prevScore = (prev.previewUrl ? 2 : 0) + (prev.artwork ? 1 : 0);
      const curScore = (s.previewUrl ? 2 : 0) + (s.artwork ? 1 : 0);
      if (curScore > prevScore) deduped[idx] = s;
      droppedDupes++;
    } else {
      seen.set(key, deduped.length);
      deduped.push(s);
    }
  }

  const finalCounts = { yue: 0, zh: 0, en: 0, ja: 0, ko: 0 };
  for (const s of deduped) finalCounts[s.language] = (finalCounts[s.language] || 0) + 1;

  console.log(`dropped non-song: ${droppedNonSong}`);
  console.log(`yue -> zh: ${movedYueToZh}`);
  console.log(`zh -> yue: ${movedZhToYue}`);
  console.log(`deduped dropped: ${droppedDupes}`);
  console.log('final counts:', finalCounts, 'total:', deduped.length);
  console.log('\nMoved yue -> zh:\n  ' + samplesYueToZh.join('\n  '));
  if (samplesZhToYue.length) console.log('\nMoved zh -> yue:\n  ' + samplesZhToYue.join('\n  '));

  if (!dryRun) {
    fs.writeFileSync(DATA_PATH, JSON.stringify(deduped));
    console.log('\nSaved updated data/songs.json');
  } else {
    console.log('\n[DRY RUN] No changes written.');
  }
}

if (require.main === module) main();
module.exports = { classifyYueOrZh, MANDARIN_ONLY_ARTISTS, ZH_TITLES_BY_ARTIST, FORCE_YUE_TITLES };
