'use strict';
/* Comprehensive 1990s Expansion across ALL 5 languages (yue, zh, en, ja, ko)
   Targets ~150+ iconic 1990s artists, fetching strictly verified playable 1990-1999 tracks
   from iTunes Search API with strict artist matching and no instrumental/live/remix pollution. */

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

const existingKey = new Set(songs.map(s => `${s.language}|${norm(s.artist)}|${norm(s.title)}`));
const existingTitle = new Set(songs.map(s => `${s.language}|${norm(s.title)}`));
let maxId = songs.reduce((m, s) => Math.max(m, s.id || 0), 0);

const SKIP_TRACK = /\b(instrumental|karaoke|inst\.?|mr\.?|live|concert|remix|demo|acoustic\s*ver|orchestra|off\s*vocal|bgm|medley|intro|outro|interlude|skit|commentary|narration|karaoke)\b|伴奏|純音樂|演奏版/i;

const TARGETS = [
  // === 粵語 Cantopop 1990s (country=HK) ===
  ...([
    ['張學友', ['張學友', 'Jacky Cheung'], 'ballad', '90s 粵語經典'],
    ['劉德華', ['劉德華', 'Andy Lau'], 'pop', '90s 粵語經典'],
    ['黎明', ['黎明', 'Leon Lai'], 'pop', '90s 粵語經典'],
    ['郭富城', ['郭富城', 'Aaron Kwok'], 'pop', '90s 粵語經典'],
    ['王菲', ['王菲', 'Faye Wong', '王靖雯'], 'pop', '90s 粵語經典'],
    ['鄭秀文', ['鄭秀文', 'Sammi Cheng'], 'pop', '90s 粵語經典'],
    ['陳慧琳', ['陳慧琳', 'Kelly Chen'], 'pop', '90s 粵語經典'],
    ['楊千嬅', ['楊千嬅', 'Miriam Yeung'], 'ballad', '90s 粵語經典'],
    ['梁詠琪', ['梁詠琪', 'Gigi Leung'], 'pop', '90s 粵語經典'],
    ['陳慧嫻', ['陳慧嫻', 'Priscilla Chan'], 'ballad', '90s 粵語經典'],
    ['林憶蓮', ['林憶蓮', 'Sandy Lam'], 'ballad', '90s 粵語經典'],
    ['葉蒨文', ['葉蒨文', 'Sally Yeh'], 'ballad', '90s 粵語經典'],
    ['關淑怡', ['關淑怡', 'Shirley Kwan'], 'pop', '90s 粵語經典'],
    ['梅艷芳', ['梅艷芳', 'Anita Mui'], 'pop', '90s 粵語經典'],
    ['張國榮', ['張國榮', 'Leslie Cheung'], 'ballad', '90s 粵語經典'],
    ['李克勤', ['李克勤', 'Hacken Lee'], 'ballad', '90s 粵語經典'],
    ['周慧敏', ['周慧敏', 'Vivian Chow'], 'ballad', '90s 粵語經典'],
    ['鄭伊健', ['鄭伊健', 'Ekin Cheng'], 'pop', '90s 粵語經典'],
    ['古巨基', ['古巨基', 'Leo Ku'], 'ballad', '90s 粵語經典'],
    ['蘇永康', ['蘇永康', 'William So'], 'ballad', '90s 粵語經典'],
    ['許志安', ['許志安', 'Andy Hui'], 'ballad', '90s 粵語經典'],
    ['梁漢文', ['梁漢文', 'Edmond Leung'], 'ballad', '90s 粵語經典'],
    ['張信哲', ['張信哲', 'Jeff Chang'], 'ballad', '90s 粵語經典'],
    ['陳小春', ['陳小春', 'Jordan Chan'], 'pop', '90s 粵語經典'],
    ['謝霆鋒', ['謝霆鋒', 'Nicholas Tse'], 'rock', '90s 粵語經典'],
    ['陳奕迅', ['陳奕迅', 'Eason Chan'], 'ballad', '90s 粵語經典'],
    ['盧巧音', ['盧巧音', 'Candy Lo'], 'rock', '90s 粵語經典'],
    ['莫文蔚', ['莫文蔚', 'Karen Mok'], 'pop', '90s 粵語經典'],
    ['Beyond', ['Beyond'], 'rock', '香港樂隊'],
    ['太極', ['太極', 'Tai Chi'], 'rock', '香港樂隊'],
    ['草蜢', ['草蜢', 'Grasshopper'], 'pop', '90s 粵語經典'],
    ['達明一派', ['達明一派', 'Tat Ming Pair'], 'pop', '香港樂隊'],
    ['軟硬天師', ['軟硬天師'], 'hiphop', '90s 粵語經典'],
    ['黃凱芹', ['黃凱芹', 'Christopher Wong'], 'ballad', '90s 粵語經典'],
    ['湯寶如', ['湯寶如', 'Karen Tong'], 'ballad', '90s 粵語經典'],
    ['黎瑞恩', ['黎瑞恩', 'Vivian Lai'], 'ballad', '90s 粵語經典'],
    ['王馨平', ['王馨平', 'Linda Wong'], 'ballad', '90s 粵語經典'],
    ['彭羚', ['彭羚', 'Cass Phang'], 'ballad', '90s 粵語經典'],
    ['李蕙敏', ['李蕙敏', 'Amanda Lee'], 'ballad', '90s 粵語經典'],
    ['陳曉東', ['陳曉東', 'Daniel Chan'], 'pop', '90s 粵語經典'],
    ['張衛健', ['張衛健', 'Dicky Cheung'], 'pop', '90s 粵語經典'],
    ['林子祥', ['林子祥', 'George Lam'], 'pop', '90s 粵語經典'],
    ['譚詠麟', ['譚詠麟', 'Alan Tam'], 'pop', '90s 粵語經典'],
    ['杜德偉', ['杜德偉', 'Alex To'], 'rnb', '90s 粵語經典'],
    ['呂方', ['呂方', 'David Lui'], 'ballad', '90s 粵語經典'],
    ['倫永亮', ['倫永亮', 'Anthony Lun'], 'ballad', '90s 粵語經典'],
  ].map(([query, aliases, genre, collection]) => ({ lang: 'yue', country: 'HK', query, aliases, genre, collection, cap: 20 }))),

  // === 華語 Mandopop 1990s (country=TW) ===
  ...([
    ['周華健', ['周華健', 'Wakin Chau'], 'pop', '90s 華語經典'],
    ['張信哲', ['張信哲', 'Jeff Chang'], 'ballad', '90s 華語經典'],
    ['任賢齊', ['任賢齊', 'Richie Jen'], 'pop', '90s 華語經典'],
    ['張惠妹', ['張惠妹', 'A-Mei', 'aMEI'], 'pop', '90s 華語經典'],
    ['李玟', ['李玟', 'CoCo Lee'], 'rnb', '90s 華語經典'],
    ['林志炫', ['林志炫', 'Terry Lin'], 'ballad', '90s 華語經典'],
    ['哈林', ['庾澄慶', 'Harlem Yu'], 'rock', '90s 華語經典'],
    ['伍佰', ['伍佰', 'Wu Bai'], 'rock', '華語搖滾／樂團'],
    ['張宇', ['張宇', 'Phil Chang'], 'ballad', '90s 華語經典'],
    ['齊秦', ['齊秦', 'Chyi Chin'], 'ballad', '90s 華語經典'],
    ['童安格', ['童安格', 'Angus Tung'], 'ballad', '90s 華語經典'],
    ['趙傳', ['趙傳', 'Chief Zhao'], 'rock', '90s 華語經典'],
    ['王傑', ['王傑', 'Dave Wang'], 'ballad', '90s 華語經典'],
    ['黃品源', ['黃品源', 'Huang Pin-Yuan'], 'ballad', '90s 華語經典'],
    ['張震嶽', ['張震嶽', 'A-Yue'], 'rock', '華語搖滾／樂團'],
    ['莫文蔚', ['莫文蔚', 'Karen Mok'], 'pop', '90s 華語經典'],
    ['劉若英', ['劉若英', 'Rene Liu'], 'ballad', '90s 華語經典'],
    ['梁靜茹', ['梁靜茹', 'Fish Leong'], 'ballad', '90s 華語經典'],
    ['范曉萱', ['范曉萱', 'Mavis Fan'], 'pop', '90s 華語經典'],
    ['那英', ['那英', 'Na Ying'], 'ballad', '90s 華語經典'],
    ['陶喆', ['陶喆', 'David Tao'], 'rnb', '華語 R&B 精選'],
    ['王力宏', ['王力宏', 'Leehom Wang'], 'pop', '90s 華語經典'],
    ['順子', ['順子', 'Shunza'], 'rnb', '華語 R&B 精選'],
    ['許茹芸', ['許茹芸', 'Valen Hsu'], 'ballad', '90s 華語經典'],
    ['許美靜', ['許美靜', 'Mavis Hee'], 'ballad', '90s 華語經典'],
    ['辛曉琪', ['辛曉琪', 'Winnie Hsin'], 'ballad', '90s 華語經典'],
    ['萬芳', ['萬芳', 'Wanfang'], 'ballad', '90s 華語經典'],
    ['蘇慧倫', ['蘇慧倫', 'Tarcy Su'], 'pop', '90s 華語經典'],
    ['陳昇', ['陳昇', 'Bobby Chen'], 'rock', '90s 華語經典'],
    ['羅大佑', ['羅大佑', 'Lo Ta-Yu'], 'rock', '90s 華語經典'],
    ['李宗盛', ['李宗盛', 'Jonathan Lee'], 'ballad', '90s 華語經典'],
    ['周傳雄', ['周傳雄', 'Steve Chou'], 'ballad', '90s 華語經典'],
    ['光良', ['光良', 'Michael Wong'], 'ballad', '90s 華語經典'],
    ['品冠', ['品冠', 'Victor Wong'], 'ballad', '90s 華語經典'],
    ['動力火車', ['動力火車', 'Power Station'], 'rock', '華語搖滾／樂團'],
    ['熊天平', ['熊天平', 'Panda Hsiung'], 'ballad', '90s 華語經典'],
    ['孟庭葦', ['孟庭葦', 'Mai Meng'], 'ballad', '90s 華語經典'],
    ['游鴻明', ['游鴻明', 'Chris Yu'], 'ballad', '90s 華語經典'],
    ['徐懷鈺', ['徐懷鈺', 'Yuki Hsu'], 'pop', '90s 華語經典'],
    ['陳曉東', ['陳曉東', 'Daniel Chan'], 'pop', '90s 華語經典'],
    ['林曉培', ['林曉培', 'Shino Lin'], 'rock', '華語搖滾／樂團'],
    ['楊乃文', ['楊乃文', 'Faith Yang'], 'rock', 'Fresh Finds 華語獨立'],
    ['陳綺貞', ['陳綺貞', 'Cheer Chen'], 'indie', 'Fresh Finds 華語獨立'],
    ['五月天', ['五月天', 'Mayday'], 'rock', '華語搖滾／樂團'],
  ].map(([query, aliases, genre, collection]) => ({ lang: 'zh', country: 'TW', query, aliases, genre, collection, cap: 20 }))),

  // === 英語 English 1990s (country=US) ===
  ...([
    ['Mariah Carey', ['Mariah Carey'], 'pop', 'Pop Throwbacks'],
    ['Whitney Houston', ['Whitney Houston'], 'rnb', 'R&B Essentials'],
    ['Celine Dion', ['Celine Dion', 'Céline Dion'], 'ballad', 'Pop Throwbacks'],
    ['Janet Jackson', ['Janet Jackson'], 'rnb', 'R&B Essentials'],
    ['Madonna', ['Madonna'], 'pop', 'Pop Throwbacks'],
    ['Michael Jackson', ['Michael Jackson'], 'pop', 'Pop Throwbacks'],
    ['Backstreet Boys', ['Backstreet Boys'], 'pop', 'Pop Throwbacks'],
    ['Spice Girls', ['Spice Girls'], 'pop', 'Pop Throwbacks'],
    ['Britney Spears', ['Britney Spears'], 'pop', 'Pop Throwbacks'],
    ['NSYNC', ['NSYNC', "*NSYNC"], 'pop', 'Pop Throwbacks'],
    ['TLC', ['TLC'], 'rnb', 'R&B Essentials'],
    ["Destiny's Child", ["Destiny's Child"], 'rnb', 'R&B Essentials'],
    ['Boys II Men', ['Boyz II Men'], 'rnb', 'R&B Essentials'],
    ['Usher', ['Usher'], 'rnb', 'R&B Essentials'],
    ['Brandy', ['Brandy'], 'rnb', 'R&B Essentials'],
    ['Monica', ['Monica'], 'rnb', 'R&B Essentials'],
    ['Mary J. Blige', ['Mary J. Blige'], 'rnb', 'R&B Essentials'],
    ['Lauryn Hill', ['Lauryn Hill', 'Ms. Lauryn Hill'], 'rnb', 'R&B Essentials'],
    ['2Pac', ['2Pac', 'Tupac'], 'hiphop', 'Hip-Hop / Rap Hits'],
    ['The Notorious B.I.G.', ['The Notorious B.I.G.'], 'hiphop', 'Hip-Hop / Rap Hits'],
    ['Nas', ['Nas'], 'hiphop', 'Hip-Hop / Rap Hits'],
    ['Dr. Dre', ['Dr. Dre'], 'hiphop', 'Hip-Hop / Rap Hits'],
    ['Snoop Dogg', ['Snoop Dogg'], 'hiphop', 'Hip-Hop / Rap Hits'],
    ['Wu-Tang Clan', ['Wu-Tang Clan'], 'hiphop', 'Hip-Hop / Rap Hits'],
    ['OutKast', ['OutKast'], 'hiphop', 'Hip-Hop / Rap Hits'],
    ['Nirvana', ['Nirvana'], 'rock', 'Rock Classics'],
    ['Pearl Jam', ['Pearl Jam'], 'rock', 'Rock Classics'],
    ['Oasis', ['Oasis'], 'rock', 'Rock Classics'],
    ['Blur', ['Blur'], 'rock', 'Rock Classics'],
    ['Radiohead', ['Radiohead'], 'rock', 'Rock Classics'],
    ['Green Day', ['Green Day'], 'rock', 'Rock Classics'],
    ['Red Hot Chili Peppers', ['Red Hot Chili Peppers'], 'rock', 'Rock Classics'],
    ['Smashing Pumpkins', ['The Smashing Pumpkins', 'Smashing Pumpkins'], 'rock', 'Rock Classics'],
    ['No Doubt', ['No Doubt'], 'rock', 'Rock Classics'],
    ['Alanis Morissette', ['Alanis Morissette'], 'rock', 'Rock Classics'],
    ['The Cranberries', ['The Cranberries'], 'rock', 'Rock Classics'],
    ['R.E.M.', ['R.E.M.'], 'rock', 'Rock Classics'],
    ['Weezer', ['Weezer'], 'rock', 'Rock Classics'],
    ['Goo Goo Dolls', ['Goo Goo Dolls'], 'rock', 'Rock Classics'],
    ['Savage Garden', ['Savage Garden'], 'pop', 'Pop Throwbacks'],
    ['Shania Twain', ['Shania Twain'], 'country', 'Country Hits'],
    ['Garth Brooks', ['Garth Brooks'], 'country', 'Country Hits'],
    ['Daft Punk', ['Daft Punk'], 'electronic', 'Electronic / Dance'],
    ['The Chemical Brothers', ['The Chemical Brothers'], 'electronic', 'Electronic / Dance'],
    ['The Prodigy', ['The Prodigy'], 'electronic', 'Electronic / Dance'],
  ].map(([query, aliases, genre, collection]) => ({ lang: 'en', country: 'US', query, aliases, genre, collection, cap: 18 }))),

  // === 日語 J-Pop 1990s (country=JP) ===
  ...([
    ['Mr.Children', ['Mr.Children'], 'rock', 'J-Rock 日本搖滾'],
    ["B'z", ["B'z"], 'rock', 'J-Rock 日本搖滾'],
    ['ZARD', ['ZARD'], 'pop', 'J-POP Hits 熱播'],
    ['DREAMS COME TRUE', ['DREAMS COME TRUE'], 'pop', 'J-POP Hits 熱播'],
    ['スピッツ', ['スピッツ', 'Spitz'], 'rock', 'J-Rock 日本搖滾'],
    ['サザンオールスターズ', ['サザンオールスターズ', 'Southern All Stars'], 'rock', 'J-Rock 日本搖滾'],
    ['安室奈美恵', ['安室奈美恵', 'Namie Amuro'], 'pop', 'J-POP Hits 熱播'],
    ['浜崎あゆみ', ['浜崎あゆみ', 'Ayumi Hamasaki'], 'pop', 'J-POP Hits 熱播'],
    ['宇多田ヒカル', ['宇多田ヒカル', 'Hikaru Utada'], 'rnb', 'J-POP Hits 熱播'],
    ['globe', ['globe'], 'electronic', 'J-POP Hits 熱播'],
    ['TRF', ['TRF'], 'electronic', 'J-POP Hits 熱播'],
    ['SPEED', ['SPEED'], 'pop', 'J-POP Hits 熱播'],
    ['Every Little Thing', ['Every Little Thing'], 'pop', 'J-POP Hits 熱播'],
    ['JUDY AND MARY', ['JUDY AND MARY'], 'rock', 'J-Rock 日本搖滾'],
    ["L'Arc-en-Ciel", ["L'Arc-en-Ciel", "L'Arc~en~Ciel"], 'rock', 'J-Rock 日本搖滾'],
    ['GLAY', ['GLAY'], 'rock', 'J-Rock 日本搖滾'],
    ['LUNA SEA', ['LUNA SEA'], 'rock', 'J-Rock 日本搖滾'],
    ['X JAPAN', ['X JAPAN'], 'rock', 'J-Rock 日本搖滾'],
    ['槇原敬之', ['槇原敬之'], 'ballad', 'J-POP 抒情／治癒'],
    ['小田和正', ['小田和正'], 'ballad', 'J-POP 抒情／治癒'],
    ['福山雅治', ['福山雅治'], 'ballad', 'J-POP 抒情／治癒'],
    ['大黒摩季', ['大黒摩季'], 'pop', 'J-POP Hits 熱播'],
    ['広瀬香美', ['広瀬香美'], 'pop', 'J-POP Hits 熱播'],
    ['松任谷由実', ['松任谷由実'], 'pop', 'J-POP Hits 熱播'],
    ['中島みゆき', ['中島みゆき'], 'ballad', 'J-POP 抒情／治癒'],
    ['森高千里', ['森高千里'], 'pop', 'J-POP Hits 熱播'],
    ['中山美穂', ['中山美穂'], 'pop', 'J-POP Hits 熱播'],
    ['PUFFY', ['PUFFY'], 'pop', 'J-POP Hits 熱播'],
    ['My Little Lover', ['My Little Lover'], 'pop', 'J-POP 抒情／治癒'],
    ['UA', ['UA'], 'rnb', 'J-POP Hits 熱播'],
    ['Chara', ['Chara'], 'pop', 'J-POP Hits 熱播'],
    ['aiko', ['aiko'], 'pop', 'J-POP 抒情／治癒'],
    ['椎名林檎', ['椎名林檎'], 'rock', 'J-Rock 日本搖滾'],
    ['ゆず', ['ゆず', 'Yuzu'], 'pop', 'J-POP 抒情／治癒'],
    ['MISIA', ['MISIA'], 'rnb', 'J-POP 抒情／治癒'],
    ['WANDS', ['WANDS'], 'rock', 'J-Rock 日本搖滾'],
    ['DEEN', ['DEEN'], 'pop', 'J-POP 抒情／治癒'],
    ['T-BOLAN', ['T-BOLAN'], 'rock', 'J-Rock 日本搖滾'],
    ['華原朋美', ['華原朋美'], 'pop', 'J-POP Hits 熱播'],
    ['相川七瀬', ['相川七瀬'], 'rock', 'J-Rock 日本搖滾'],
    ['シャ乱Q', ['シャ乱Q'], 'rock', 'J-Rock 日本搖滾'],
    ['THE YELLOW MONKEY', ['THE YELLOW MONKEY'], 'rock', 'J-Rock 日本搖滾'],
    ['小沢健二', ['小沢健二'], 'pop', 'J-POP Hits 熱播'],
  ].map(([query, aliases, genre, collection]) => ({ lang: 'ja', country: 'JP', query, aliases, genre, collection, cap: 20 }))),

  // === 韓語 K-Pop 1990s (country=US with Korean/English terms) ===
  ...([
    ['H.O.T.', ['H.O.T.'], 'pop', 'K-Pop 男團精選'],
    ['SECHSKIES', ['SECHSKIES', 'Sechs Kies', '젝스키스'], 'pop', 'K-Pop 男團精選'],
    ['S.E.S.', ['S.E.S.'], 'pop', 'K-Pop 女團精選'],
    ['Fin.K.L', ['Fin.K.L', '핑클'], 'pop', 'K-Pop 女團精選'],
    ['Baby V.O.X', ['Baby V.O.X', '베이비복스'], 'pop', 'K-Pop 女團精選'],
    ['Shinhwa', ['Shinhwa', '신화'], 'pop', 'K-Pop 男團精選'],
    ['g.o.d', ['god', 'g.o.d'], 'pop', 'K-Pop 男團精選'],
    ['Seo Taiji and Boys', ['Seo Taiji and Boys', '서태지와 아이들'], 'hiphop', 'K-Pop 男團精選'],
    ['1TYM', ['1TYM'], 'hiphop', 'K-R&B / K-Hip-Hop'],
    ['JINUSEAN', ['JINUSEAN'], 'hiphop', 'K-R&B / K-Hip-Hop'],
    ['Turbo', ['Turbo', '터보'], 'pop', 'K-Pop 男團精選'],
    ['DEUX', ['DEUX', '듀스'], 'hiphop', 'K-R&B / K-Hip-Hop'],
    ['DJ DOC', ['DJ DOC'], 'hiphop', 'K-R&B / K-Hip-Hop'],
    ['Clon', ['Clon', '클론'], 'pop', 'K-Pop 男團精選'],
    ['Cool', ['Cool', '쿨'], 'pop', 'K-Pop Daebak 熱播'],
    ['Uhm Jung Hwa', ['Uhm Jung Hwa', '엄정화'], 'pop', 'K-Pop 女團精選'],
    ['Kim Gun Mo', ['Kim Gun Mo', '김건모'], 'ballad', 'K-Ballad 韓式抒情'],
    ['Shin Seung Hun', ['Shin Seung Hun', '신승훈'], 'ballad', 'K-Ballad 韓式抒情'],
    ['Lee Seung Hwan', ['Lee Seung Hwan', '이승환'], 'rock', 'K-Ballad 韓式抒情'],
    ['Park Ji Yoon', ['Park Ji Yoon', '박지윤'], 'pop', 'K-Pop 女團精選'],
    ['Solid', ['Solid', '솔리드'], 'rnb', 'K-R&B / K-Hip-Hop'],
    ['DIVA', ['DIVA', '디바'], 'pop', 'K-Pop 女團精選'],
    ['Toy', ['Toy', '토이'], 'ballad', 'K-Ballad 韓式抒情'],
    ['Jo Sung Mo', ['Jo Sung Mo', '조성모'], 'ballad', 'K-Ballad 韓式抒情'],
    ['Im Chang Jung', ['Im Chang Jung', '임창정'], 'ballad', 'K-Ballad 韓式抒情'],
    ['Koyote', ['Koyote', '코요태'], 'pop', 'K-Pop Daebak 熱播'],
    ['So Chan Whee', ['So Chan Whee', '소찬휘'], 'rock', 'K-Ballad 韓式抒情'],
    ['Lee Sora', ['Lee Sora', '이소라'], 'ballad', 'K-Ballad 韓式抒情'],
    ['Yoon Jong Shin', ['Yoon Jong Shin', '윤종신'], 'ballad', 'K-Ballad 韓式抒情'],
    ['Kim Hyun Jung', ['Kim Hyun Jung', '김현정'], 'pop', 'K-Pop 女團精選'],
    ['Baek Ji Young', ['Baek Ji Young', 'Baek Z Young', '백지영'], 'ballad', 'K-Ballad 韓式抒情'],
    ['Lee Jung Hyun', ['Lee Jung Hyun', '이정현'], 'pop', 'K-Pop 女團精選'],
    ['Brown Eyes', ['Brown Eyes'], 'rnb', 'K-R&B / K-Hip-Hop'],
    ['Fly to the Sky', ['Fly To The Sky'], 'rnb', 'K-R&B / K-Hip-Hop'],
    ['R.ef', ['R.ef'], 'pop', 'K-Pop 男團精選'],
    ["Roo'Ra", ["Roo'Ra", '룰라'], 'pop', 'K-Pop Daebak 熱播'],
    ['Yangpa', ['Yangpa', '양파'], 'ballad', 'K-Ballad 韓式抒情'],
    ['Park Jin Young', ['J.Y. Park', 'Park Jin Young', '박진영'], 'rnb', 'K-R&B / K-Hip-Hop'],
    ['Kim Kyung Ho', ['Kim Kyung Ho', '김경호'], 'rock', 'K-Ballad 韓式抒情'],
    ['Lena Park', ['Lena Park', '박정현'], 'ballad', 'K-Ballad 韓式抒情'],
  ].map(([query, aliases, genre, collection]) => ({ lang: 'ko', country: 'US', query, aliases, genre, collection, cap: 20 }))),
];

function artistMatches(rawArtist, aliases) {
  const ra = norm(rawArtist);
  if (!ra) return false;
  return aliases.some(al => {
    const na = norm(al);
    if (!na) return false;
    if (na.length <= 3) return ra === na || rawArtist.toLowerCase().trim() === al.toLowerCase().trim();
    return ra === na || ra.includes(na) || na.includes(ra);
  });
}

async function fetchItunes(t) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(t.query)}&country=${t.country}&media=music&entity=song&limit=100`;
  const res = await fetch(url, { signal: AbortSignal.timeout(11000) });
  if (!res.ok) return [];
  const data = await res.json();
  return data.results || [];
}

(async () => {
  const added = { yue: 0, zh: 0, en: 0, ja: 0, ko: 0 };
  let totalAdded = 0;

  for (let i = 0; i < TARGETS.length; i++) {
    const t = TARGETS[i];
    try {
      const results = await fetchItunes(t);
      let here = 0;
      for (const r of results) {
        if (here >= t.cap) break;
        if (!r.previewUrl || !r.trackName || !r.artistName) continue;
        if (!artistMatches(r.artistName, t.aliases)) continue;
        if (SKIP_TRACK.test(r.trackName)) continue;
        const year = Number((r.releaseDate || '').slice(0, 4));
        if (!year || year < 1990 || year > 1999) continue; // STRICTLY 1990-1999!
        const nt = norm(r.trackName);
        if (nt.length < 2) continue;
        const k = `${t.lang}|${norm(r.artistName)}|${nt}`;
        const ck = `${t.lang}|${norm(t.aliases[0])}|${nt}`;
        const tk = `${t.lang}|${nt}`;
        if (existingKey.has(k) || existingKey.has(ck) || (nt.length >= 6 && existingTitle.has(tk))) continue;

        maxId++;
        songs.push({
          id: maxId,
          language: t.lang,
          title: r.trackName,
          artist: t.aliases[0],
          year,
          genre: t.genre,
          collection: t.collection,
          tier: 3,
          popularity: 55,
          itunesTrackId: r.trackId,
          previewSource: 'Apple Music',
        });
        existingKey.add(k);
        existingKey.add(ck);
        if (nt.length >= 6) existingTitle.add(tk);
        here++;
        totalAdded++;
        added[t.lang]++;
      }
    } catch {}
    if ((i + 1) % 25 === 0 || i === TARGETS.length - 1) {
      fs.writeFileSync(FILE, JSON.stringify(songs), 'utf8');
      console.log(`Progress ${i + 1}/${TARGETS.length} | Added: ${totalAdded} (${JSON.stringify(added)}) | Total: ${songs.length}`);
    }
    await new Promise(r => setTimeout(r, 280));
  }

  console.log(`\nDONE! Added ${totalAdded} verified 1990-1999 tracks. Total: ${songs.length}`);
  console.log('Added by language:', added);
})();
