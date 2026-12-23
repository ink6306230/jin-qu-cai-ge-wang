'use strict';
/* 按 Spotify / YouTube Music 嘅音樂風格同主題合集分類現有歌庫。
   用法：node scripts/reclassify-songs.js */
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const songs = JSON.parse(fs.readFileSync(FILE, 'utf8'));

// Artist -> { genre, collection } overrides matching Spotify / YouTube Music hubs
const ARTIST_RULES = [
  // === YUE (Cantopop) ===
  { lang: 'yue', re: /Beyond|RubberBand|Dear Jane|Supper Moment|Kolor|ToNick|Mr\./i, genre: 'rock', col: '香港樂隊' },
  { lang: 'yue', re: /Gareth\.T|Tyson Yoshi|Kiri T|Serrini|林家謙|per se|My Little Airport|KOLOR/i, genre: 'indie', col: 'Fresh Finds 粵語獨立' },
  { lang: 'yue', re: /張國榮|梅艷芳|譚詠麟|陳百強|關淑怡|彭羚|林憶蓮|陳慧嫻|王菲|劉德華|張學友|黎明|郭富城/i, genre: 'pop', col: '90s 粵語經典' },
  { lang: 'yue', re: /陳奕迅|謝安琪|張敬軒|容祖兒|楊千嬅|古巨基|李克勤|許志安|鄭秀文|陳慧琳|梁詠琪|衛蘭|側田|周柏豪/i, genre: 'ballad', col: 'Cantopop 抒情精選' },
  { lang: 'yue', re: /陳柏宇|林奕匡|MC 張天賦|姜濤|盧瀚霆|呂爵安|MIRROR|Ian 陳卓賢|洪嘉豪|馮允謙/i, genre: 'pop', col: 'Cantopop NOW 熱播' },

  // === ZH (Mandopop) ===
  { lang: 'zh', re: /五月天|蘇打綠|告五人|茄子蛋|滅火器|八三夭|草東沒有派對|動力火車|伍佰|許巍|汪峰|朴樹|張震嶽/i, genre: 'rock', col: '華語搖滾／樂團' },
  { lang: 'zh', re: /熱狗|MC HotDog|頑童|MJ116|瘦子|E\.SO|ØZI|蛋堡|Higher Brothers|GAI/i, genre: 'hiphop', col: '華語嘻哈／說唱' },
  { lang: 'zh', re: /陶喆|方大同|9m88|韋禮安|周興哲|李榮浩|王力宏/i, genre: 'rnb', col: '華語 R&B 精選' },
  { lang: 'zh', re: /徐佳瑩|吳青峰|魏如萱|盧廣仲|落日飛車|理想混蛋|蔡健雅|戴佩妮/i, genre: 'indie', col: 'Fresh Finds 華語獨立' },
  { lang: 'zh', re: /梁靜茹|張信哲|張宇|毛不易|田馥甄|孫燕姿|林宥嘉|莫文蔚/i, genre: 'ballad', col: 'Mandopop 抒情情歌' },
  { lang: 'zh', re: /周杰倫|林俊傑|張惠妹|鄧紫棋|薛之謙|蔡依林|蕭敬騰|陳奕迅|S\.H\.E|王心凌|楊丞琳|潘瑋柏/i, genre: 'pop', col: 'Mandopop Hits 流行熱播' },

  // === EN ===
  { lang: 'en', re: /Queen|The Beatles|Linkin Park|Green Day|Nirvana|Foo Fighters|Oasis|Radiohead|Muse|Arctic Monkeys|Red Hot Chili Peppers|Coldplay|OneRepublic|Imagine Dragons/i, genre: 'rock', col: 'Rock Classics' },
  { lang: 'en', re: /Eminem|Drake|Kendrick Lamar|Kanye West|Travis Scott|Post Malone|Cardi B|Nicki Minaj|50 Cent|Jay-Z/i, genre: 'hiphop', col: 'Hip-Hop / Rap Hits' },
  { lang: 'en', re: /The Weeknd|Beyoncé|SZA|Frank Ocean|Alicia Keys|John Legend|Usher|Rihanna|Ne-Yo|Bruno Mars|Khalid|H\.E\.R\./i, genre: 'rnb', col: 'R&B Essentials' },
  { lang: 'en', re: /Calvin Harris|David Guetta|Avicii|Daft Punk|Zedd|Martin Garrix|Kygo|Marshmello|The Chainsmokers|Alan Walker/i, genre: 'electronic', col: 'Electronic / Dance' },
  { lang: 'en', re: /Billie Eilish|Lana Del Rey|Lorde|Phoebe Bridgers|The 1975|Tame Impala|Clairo/i, genre: 'indie', col: 'Indie / Alternative' },
  { lang: 'en', re: /Morgan Wallen|Luke Combs|Shania Twain|Johnny Cash|Carrie Underwood|Blake Shelton/i, genre: 'country', col: 'Country Hits' },
  { lang: 'en', re: /Michael Jackson|Whitney Houston|Celine Dion|Madonna|Elton John|Backstreet Boys|Britney Spears/i, genre: 'pop', col: 'Pop Throwbacks' },
  { lang: 'en', re: /Ed Sheeran|Adele|Taylor Swift|Dua Lipa|Harry Styles|Maroon 5|Ariana Grande|Justin Bieber|Shawn Mendes|Charlie Puth|Lady Gaga/i, genre: 'pop', col: "Today's Top Hits" },

  // === JA (J-POP / Anime) ===
  { lang: 'ja', re: /LiSA|Aimer|YOASOBI|KANA-BOON|SPYAIR|FLOW|Ado|Eve|澤野弘之|Creepy Nuts/i, genre: 'anime', col: '日本動畫 (Anime Now)' },
  { lang: 'ja', re: /RADWIMPS|ONE OK ROCK|BUMP OF CHICKEN|ASIAN KUNG-FU|ELLEGARDEN|King Gnu|Mrs\. GREEN APPLE|back number|スピッツ|サザンオールスターズ|Mr\.Children|B'z|L'Arc|X JAPAN|GLAY|Saucy Dog/i, genre: 'rock', col: 'J-Rock 日本搖滾' },
  { lang: 'ja', re: /山下達郎|Tatsuro|竹内まりや|Mariya|松原みき|Miki Matsubara|大滝詠一|角松敏生/i, genre: 'citypop', col: 'City Pop 復古精選' },
  { lang: 'ja', re: /宇多田ヒカル|中島美嘉|平井堅|優里|あいみょん|ZARD|GReeeeN|藤井風/i, genre: 'ballad', col: 'J-POP 抒情／治癒' },
  { lang: 'ja', re: /米津玄師|Official髭男dism|星野源|Vaundy|安室奈美恵|浜崎あゆみ|嵐|SMAP/i, genre: 'pop', col: 'J-POP Hits 熱播' },

  // === KO (K-POP) ===
  { lang: 'ko', re: /블랙핑크|BLACKPINK|트와이스|TWICE|뉴진스|NewJeans|소녀시대|Girls' Generation|레드벨벳|Red Velvet|있지|ITZY|아이브|IVE|르세라핌|LE SSERAFIM|aespa|G-IDLE|\(G\)I-DLE|ILLIT|KARA|Wonder Girls|2NE1|T-ARA/i, genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', re: /방탄소년단|BTS|빅뱅|BIGBANG|세븐틴|SEVENTEEN|엑소|EXO|스트레이 키즈|Stray Kids|NCT|ENHYPEN|TXT|ATEEZ|SHINee|Super Junior|DAY6/i, genre: 'pop', col: 'K-Pop 男團精選' },
  { lang: 'ko', re: /폴킴|Paul Kim|윤하|Younha|에일리|Ailee|다비치|DAVICHI|성시경|박효신|거미|Gummy|백지영/i, genre: 'ballad', col: 'K-Ballad 韓式抒情' },
  { lang: 'ko', re: /크러쉬|Crush|딘|Dean|헤이즈|Heize|박재범|Jay Park|지코|Zico|로꼬|Loco/i, genre: 'rnb', col: 'K-R&B / K-Hip-Hop' },
  { lang: 'ko', re: /아이유|IU|태연|Taeyeon|선미|Sunmi|청하|Chungha|싸이|PSY/i, genre: 'pop', col: 'K-Pop Daebak 熱播' },
];

// Preserve curated OST / Anime / Movie Soundtracks from original seed
const KEEP_COLS = new Set(['港劇主題曲', '港產影視原聲', '電影原聲', 'Movie Soundtracks', '日本經典日劇', '日本動畫', '動畫音樂', '韓劇OST', '香港樂隊']);

let updated = 0;
for (const s of songs) {
  const prevG = s.genre, prevC = s.collection;
  const keepCol = KEEP_COLS.has(s.collection);

  // Era-based throwback collection overrides for old classic tracks if not already curated
  const rule = ARTIST_RULES.find(r => r.lang === s.language && r.re.test(s.artist));
  if (rule) {
    if (!(keepCol && (s.genre === 'soundtrack' || s.genre === 'anime'))) {
      s.genre = rule.genre;
    }
    if (!keepCol) {
      s.collection = rule.col;
    }
  } else {
    // Fallback era buckets for uncategorized songs
    if (!keepCol) {
      if (s.language === 'yue' && s.year < 2000) s.collection = '90s 粵語經典';
      else if (s.language === 'yue' && s.year < 2010) s.collection = '00s 粵語金曲';
      else if (s.language === 'zh' && s.year < 2000) s.collection = '90s 華語經典';
      else if (s.language === 'zh' && s.year < 2010) s.collection = '00s 華語黃金年代';
      else if (s.language === 'en' && s.year < 2005) s.collection = 'Pop Throwbacks';
    }
  }

  // Upgrade genre='alternative' -> 'indie' to match Spotify / YTM taxonomy
  if (s.genre === 'alternative') s.genre = 'indie';
  if (s.genre === 'soundtrack' && /動畫|Anime/i.test(s.collection)) s.genre = 'anime';

  if (s.genre !== prevG || s.collection !== prevC) updated++;
}

fs.writeFileSync(FILE, JSON.stringify(songs, null, 1));
const g = {}, c = {};
for (const x of songs) { g[x.genre] = (g[x.genre] || 0) + 1; c[`${x.language}:${x.collection}`] = (c[`${x.language}:${x.collection}`] || 0) + 1; }
console.log(`reclassified ${updated}/${songs.length} songs`);
console.log('GENRES:', g);
console.log('COLLECTIONS:', Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 30));
