'use strict';
/* 大規模歌庫擴充腳本（支援斷點續傳 + 歌手搜尋 24–100 首 + 主題補歌 + 去重 + 過濾非歌曲 + 四級難度分級）
   用法：
     node scripts/bulk-expand.js                  # 跑全部未完成歌手同主題
     node scripts/bulk-expand.js --lang yue       # 只跑粵語
     node scripts/bulk-expand.js --themes-only    # 只跑主題搜尋補歌
     node scripts/bulk-expand.js --max 100        # 每個歌手上限（預設 100，最少目標 24）
     node scripts/bulk-expand.js --reset          # 清除進度重新跑 */
const fs = require('fs'), path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'songs.json');
const PROG_FILE = path.join(DATA_DIR, '.bulk-progress.json');
const UA = { 'User-Agent': 'jin-qu-cai-ge-wang/3.0 (https://github.com/example/jin-qu-cai-ge-wang)' };
const LIMIT_PER_LANG = 10000;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const SKIP_TITLE = /instrumental|karaoke|off\s*vocal|live|remix|version|ver\.|edit|acoustic|demo|intro|outro|interlude|skit|tv\s*size|sped\s*up|slowed|medley|commentary|piano\s*ver|reprise|orchestral|karaoke|backing\s*track|minus\s*one|unplugged|remaster\s*demo|radio\s*mix|club\s*mix|dub\s*mix|extended\s*mix|inst\./i;

// [queryArtist, displayArtist, genre, collection]
const ARTISTS = {
  yue: [
    ['Jacky Cheung', '張學友', 'pop', '90s 粵語經典'],
    ['Eason Chan', '陳奕迅', 'ballad', 'Cantopop 抒情精選'],
    ['Andy Lau', '劉德華', 'pop', '90s 粵語經典'],
    ['Leon Lai', '黎明', 'pop', '90s 粵語經典'],
    ['Aaron Kwok', '郭富城', 'pop', '90s 粵語經典'],
    ['Leslie Cheung', '張國榮', 'pop', '90s 粵語經典'],
    ['Anita Mui', '梅艷芳', 'pop', '90s 粵語經典'],
    ['Alan Tam', '譚詠麟', 'pop', '90s 粵語經典'],
    ['Faye Wong', '王菲', 'pop', '90s 粵語經典'],
    ['Sandy Lam', '林憶蓮', 'ballad', '90s 粵語經典'],
    ['Joey Yung', '容祖兒', 'ballad', 'Cantopop 抒情精選'],
    ['Miriam Yeung', '楊千嬅', 'ballad', 'Cantopop 抒情精選'],
    ['Hins Cheung', '張敬軒', 'ballad', 'Cantopop 抒情精選'],
    ['Leo Ku', '古巨基', 'ballad', '00s 粵語金曲'],
    ['Hacken Lee', '李克勤', 'ballad', '00s 粵語金曲'],
    ['Sammi Cheng', '鄭秀文', 'pop', '00s 粵語金曲'],
    ['Kelly Chen', '陳慧琳', 'pop', '00s 粵語金曲'],
    ['Gigi Leung', '梁詠琪', 'pop', '00s 粵語金曲'],
    ['Kay Tse', '謝安琪', 'ballad', 'Cantopop 抒情精選'],
    ['Andy Hui', '許志安', 'ballad', '00s 粵語金曲'],
    ['Pakho Chau', '周柏豪', 'pop', 'Cantopop NOW 熱播'],
    ['Jason Chan', '陳柏宇', 'pop', 'Cantopop NOW 熱播'],
    ['Phil Lam', '林奕匡', 'pop', 'Cantopop NOW 熱播'],
    ['Janice Vidal', '衛蘭', 'ballad', 'Cantopop 抒情精選'],
    ['Justin Lo', '側田', 'ballad', '00s 粵語金曲'],
    ['Ekin Cheng', '鄭伊健', 'soundtrack', '港產影視原聲'],
    ['Shirley Kwan', '關淑怡', 'pop', '90s 粵語經典'],
    ['Cass Phang', '彭羚', 'ballad', '90s 粵語經典'],
    ['Priscilla Chan', '陳慧嫻', 'pop', '90s 粵語經典'],
    ['Raymond Lam', '林峯', 'soundtrack', '港劇主題曲'],
  ],
  zh: [
    ['Jay Chou', '周杰倫', 'pop', 'Mandopop Hits 流行熱播'],
    ['JJ Lin', '林俊傑', 'pop', 'Mandopop Hits 流行熱播'],
    ['Mayday', '五月天', 'rock', '華語搖滾／樂團'],
    ['A-Mei', '張惠妹', 'pop', 'Mandopop Hits 流行熱播'],
    ['Fish Leong', '梁靜茹', 'ballad', 'Mandopop 抒情情歌'],
    ['Jolin Tsai', '蔡依林', 'pop', 'Mandopop Hits 流行熱播'],
    ['Stefanie Sun', '孫燕姿', 'ballad', '00s 華語黃金年代'],
    ['Wang Leehom', '王力宏', 'rnb', '華語 R&B 精選'],
    ['David Tao', '陶喆', 'rnb', '華語 R&B 精選'],
    ['G.E.M.', '鄧紫棋', 'pop', 'Mandopop Hits 流行熱播'],
    ['Joker Xue', '薛之謙', 'ballad', 'Mandopop 抒情情歌'],
    ['Jam Hsiao', '蕭敬騰', 'rock', '華語搖滾／樂團'],
    ['Yoga Lin', '林宥嘉', 'indie', 'Fresh Finds 華語獨立'],
    ['Hebe Tien', '田馥甄', 'ballad', 'Mandopop 抒情情歌'],
    ['S.H.E', 'S.H.E', 'pop', '00s 華語黃金年代'],
    ['LaLa Hsu', '徐佳瑩', 'indie', 'Fresh Finds 華語獨立'],
    ['Eric Chou', '周興哲', 'ballad', 'Mandopop 抒情情歌'],
    ['Ronghao Li', '李榮浩', 'rnb', '華語 R&B 精選'],
    ['Jeff Chang', '張信哲', 'ballad', '90s 華語經典'],
    ['Richie Jen', '任賢齊', 'pop', '90s 華語經典'],
    ['Power Station', '動力火車', 'rock', '華語搖滾／樂團'],
    ['Karen Mok', '莫文蔚', 'ballad', '00s 華語黃金年代'],
    ['Cyndi Wang', '王心凌', 'pop', '00s 華語黃金年代'],
    ['Rainie Yang', '楊丞琳', 'pop', '00s 華語黃金年代'],
    ['Wilber Pan', '潘瑋柏', 'hiphop', '華語嘻哈／說唱'],
    ['WeiBird', '韋禮安', 'rnb', '華語 R&B 精選'],
    ['Xu Wei', '許巍', 'rock', '華語搖滾／樂團'],
    ['Wang Feng', '汪峰', 'rock', '華語搖滾／樂團'],
  ],
  en: [
    ['Taylor Swift', 'Taylor Swift', 'pop', "Today's Top Hits"],
    ['Ed Sheeran', 'Ed Sheeran', 'pop', "Today's Top Hits"],
    ['Adele', 'Adele', 'ballad', "Today's Top Hits"],
    ['The Weeknd', 'The Weeknd', 'rnb', 'R&B Essentials'],
    ['Bruno Mars', 'Bruno Mars', 'rnb', 'R&B Essentials'],
    ['Beyoncé', 'Beyoncé', 'rnb', 'R&B Essentials'],
    ['Ariana Grande', 'Ariana Grande', 'pop', "Today's Top Hits"],
    ['Billie Eilish', 'Billie Eilish', 'indie', 'Indie / Alternative'],
    ['Dua Lipa', 'Dua Lipa', 'pop', "Today's Top Hits"],
    ['Justin Bieber', 'Justin Bieber', 'pop', "Today's Top Hits"],
    ['Coldplay', 'Coldplay', 'rock', 'Rock Classics'],
    ['Maroon 5', 'Maroon 5', 'pop', "Today's Top Hits"],
    ['Imagine Dragons', 'Imagine Dragons', 'rock', 'Rock Classics'],
    ['OneRepublic', 'OneRepublic', 'rock', 'Rock Classics'],
    ['Lady Gaga', 'Lady Gaga', 'pop', "Today's Top Hits"],
    ['Michael Jackson', 'Michael Jackson', 'pop', 'Pop Throwbacks'],
    ['Queen', 'Queen', 'rock', 'Rock Classics'],
    ['Nirvana', 'Nirvana', 'rock', 'Rock Classics'],
    ['Red Hot Chili Peppers', 'Red Hot Chili Peppers', 'rock', 'Rock Classics'],
    ['Foo Fighters', 'Foo Fighters', 'rock', 'Rock Classics'],
    ['Radiohead', 'Radiohead', 'indie', 'Indie / Alternative'],
    ['Kanye West', 'Kanye West', 'hiphop', 'Hip-Hop / Rap Hits'],
    ['Post Malone', 'Post Malone', 'hiphop', 'Hip-Hop / Rap Hits'],
    ['Calvin Harris', 'Calvin Harris', 'electronic', 'Electronic / Dance'],
    ['Zedd', 'Zedd', 'electronic', 'Electronic / Dance'],
    ['Alicia Keys', 'Alicia Keys', 'rnb', 'R&B Essentials'],
    ['John Legend', 'John Legend', 'rnb', 'R&B Essentials'],
    ['Usher', 'Usher', 'rnb', 'R&B Essentials'],
  ],
  ja: [
    ['Kenshi Yonezu', '米津玄師', 'pop', 'J-POP Hits 熱播'],
    ['YOASOBI', 'YOASOBI', 'anime', '日本動畫 (Anime Now)'],
    ['Official HIGE DANdism', 'Official髭男dism', 'pop', 'J-POP Hits 熱播'],
    ['RADWIMPS', 'RADWIMPS', 'rock', 'J-Rock 日本搖滾'],
    ['Hikaru Utada', '宇多田ヒカル', 'ballad', 'J-POP 抒情／治癒'],
    ['Aimyon', 'あいみょん', 'ballad', 'J-POP 抒情／治癒'],
    ['Gen Hoshino', '星野源', 'pop', 'J-POP Hits 熱播'],
    ['Spitz', 'スピッツ', 'rock', 'J-Rock 日本搖滾'],
    ['Southern All Stars', 'サザンオールスターズ', 'rock', 'J-Rock 日本搖滾'],
    ['Mr.Children', 'Mr.Children', 'rock', 'J-Rock 日本搖滾'],
    ['B\'z', 'B\'z', 'rock', 'J-Rock 日本搖滾'],
    ['L\'Arc-en-Ciel', 'L\'Arc~en~Ciel', 'rock', 'J-Rock 日本搖滾'],
    ['GLAY', 'GLAY', 'rock', 'J-Rock 日本搖滾'],
    ['X JAPAN', 'X JAPAN', 'rock', 'J-Rock 日本搖滾'],
    ['Namie Amuro', '安室奈美恵', 'pop', 'J-POP Hits 熱播'],
    ['Ayumi Hamasaki', '浜崎あゆみ', 'pop', 'J-POP Hits 熱播'],
    ['Arashi', '嵐', 'pop', 'J-POP Hits 熱播'],
    ['Ken Hirai', '平井堅', 'ballad', 'J-POP 抒情／治癒'],
    ['Yuuri', '優里', 'ballad', 'J-POP 抒情／治癒'],
    ['Fujii Kaze', '藤井風', 'rnb', 'J-POP 抒情／治癒'],
    ['Eve', 'Eve', 'anime', '日本動畫 (Anime Now)'],
    ['FLOW', 'FLOW', 'anime', '日本動畫 (Anime Now)'],
    ['ZUTOMAYO', 'ずっと真夜中でいいのに。', 'indie', 'J-POP Hits 熱播'],
    ['King Gnu', 'King Gnu', 'rock', 'J-Rock 日本搖滾'],
  ],
  ko: [
    ['BTS', '방탄소년단 (BTS)', 'pop', 'K-Pop 男團精選'],
    ['BLACKPINK', '블랙핑크 (BLACKPINK)', 'pop', 'K-Pop 女團精選'],
    ['IU', '아이유 (IU)', 'pop', 'K-Pop Daebak 熱播'],
    ['TWICE', '트와이스 (TWICE)', 'pop', 'K-Pop 女團精選'],
    ['NewJeans', '뉴진스 (NewJeans)', 'pop', 'K-Pop 女團精選'],
    ['BIGBANG', '빅뱅 (BIGBANG)', 'pop', 'K-Pop 男團精選'],
    ['Girls\' Generation', '소녀시대 (Girls\' Generation)', 'pop', 'K-Pop 女團精選'],
    ['EXO', '엑소 (EXO)', 'pop', 'K-Pop 男團精選'],
    ['SEVENTEEN', '세븐틴 (SEVENTEEN)', 'pop', 'K-Pop 男團精選'],
    ['Red Velvet', '레드벨벳 (Red Velvet)', 'pop', 'K-Pop 女團精選'],
    ['Stray Kids', '스트레이 키즈 (Stray Kids)', 'pop', 'K-Pop 男團精選'],
    ['IVE', '아이브 (IVE)', 'pop', 'K-Pop 女團精選'],
    ['LE SSERAFIM', '르세라핌 (LE SSERAFIM)', 'pop', 'K-Pop 女團精選'],
    ['Super Junior', '슈퍼주니어 (Super Junior)', 'pop', 'K-Pop 男團精選'],
    ['2NE1', '2NE1', 'pop', 'K-Pop 女團精選'],
    ['KARA', '카라 (KARA)', 'pop', 'K-Pop 女團精選'],
    ['NCT 127', 'NCT 127', 'pop', 'K-Pop 男團精選'],
    ['TOMORROW X TOGETHER', '투모로우바이투게더 (TXT)', 'pop', 'K-Pop 男團精選'],
    ['ATEEZ', 'ATEEZ', 'pop', 'K-Pop 男團精選'],
    ['DEAN', '딘 (DEAN)', 'rnb', 'K-R&B / K-Hip-Hop'],
    ['CRUSH', '크러쉬 (Crush)', 'rnb', 'K-R&B / K-Hip-Hop'],
    ['LOCO', '로꼬 (Loco)', 'hiphop', 'K-R&B / K-Hip-Hop'],
    ['Sung Si-kyung', '성시경 (Sung Si-kyung)', 'ballad', 'K-Ballad 韓式抒情'],
    ['Park Hyo-shin', '박효신 (Park Hyo-shin)', 'ballad', 'K-Ballad 韓式抒情'],
    ['Baek Ji-young', '백지영 (Baek Ji-young)', 'soundtrack', '韓劇OST'],
  ],
};

// 主題搜尋補歌（動畫、港劇、韓劇 OST、日劇、電影原聲）
const THEMES = [
  { lang: 'yue', query: 'TVB 主題曲', genre: 'soundtrack', col: '港劇主題曲', max: 80 },
  { lang: 'yue', query: '港劇 主題曲', genre: 'soundtrack', col: '港劇主題曲', max: 60 },
  { lang: 'yue', query: '無間道 OR 古惑仔', genre: 'soundtrack', col: '港產影視原聲', max: 40 },
  { lang: 'zh', query: '電視劇 主題曲 OST', genre: 'soundtrack', col: '電影原聲', max: 80 },
  { lang: 'zh', query: '電影 主題曲', genre: 'soundtrack', col: '電影原聲', max: 80 },
  { lang: 'en', query: 'Movie Soundtrack Theme', genre: 'soundtrack', col: 'Movie Soundtracks', max: 80 },
  { lang: 'ja', query: 'アニメ 主題歌', genre: 'anime', col: '日本動畫 (Anime Now)', max: 100 },
  { lang: 'ja', query: 'Anime Opening', genre: 'anime', col: '日本動畫 (Anime Now)', max: 100 },
  { lang: 'ja', query: 'ドラマ 主題歌', genre: 'soundtrack', col: '日本經典日劇', max: 80 },
  { lang: 'ja', query: 'ジブリ OR Ghibli', genre: 'anime', col: '日本動畫 (Anime Now)', max: 60 },
  { lang: 'ko', query: 'Drama OST', genre: 'soundtrack', col: '韓劇OST', max: 100 },
  { lang: 'ko', query: '드라마 OST', genre: 'soundtrack', col: '韓劇OST', max: 100 },
];

async function fetchMB(query, limit = 100, offset = 0) {
  const url = `https://musicbrainz.org/ws/2/recording/?query=${encodeURIComponent(query)}&limit=${limit}&offset=${offset}&fmt=json`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (r.ok) return r.json();
      if (r.status === 503 || r.status === 429) { await sleep(2400 * (attempt + 1)); continue; }
      return null;
    } catch { await sleep(1600); }
  }
  return null;
}

function assignTier(index, total) {
  const ratio = total <= 1 ? 0 : index / total;
  if (ratio < 0.20) return 1; // 輕度
  if (ratio < 0.45) return 2; // 中度
  if (ratio < 0.70) return 3; // 重度
  return 4;                   // 印度
}

function normTitle(t) {
  return String(t || '').trim().replace(/\s+/g, ' ');
}

function filterRecordings(recordings, { lang, seenTitle, defaultArtist, requireArtistMatch, queryArtist, max }) {
  const out = [];
  const localSeen = new Set();
  for (const rec of recordings) {
    if (out.length >= max) break;
    const title = normTitle(rec.title);
    if (!title || title.length > 65 || SKIP_TITLE.test(title)) continue;
    const year = +(rec['first-release-date'] || '').slice(0, 4);
    if (!year || year < 1990 || year > 2026) continue;
    const lt = title.toLowerCase();
    if (localSeen.has(lt) || seenTitle.has(`${lang}|${lt}`)) continue;

    const ac = (rec['artist-credit'] || []).map(a => a.name).filter(Boolean);
    const acStr = ac.join(', ');
    if (requireArtistMatch && queryArtist) {
      const token = queryArtist.toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9\u3040-\uffff]/gi, '');
      if (token && !acStr.toLowerCase().includes(token)) continue;
    }
    const artist = defaultArtist || ac[0] || 'Unknown';
    if (!artist || artist === 'Various Artists') continue;

    localSeen.add(lt);
    out.push({
      title,
      artist,
      year,
      score: rec.score || 0,
      search: `${defaultArtist ? queryArtist : ac[0]} ${title}`.trim(),
    });
  }
  // Sort by MusicBrainz relevance score desc before tiering
  out.sort((a, b) => b.score - a.score);
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const onlyLang = args.includes('--lang') ? args[args.indexOf('--lang') + 1] : null;
  const themesOnly = args.includes('--themes-only');
  const maxPerArtist = Math.min(100, Math.max(24, args.includes('--max') ? +args[args.indexOf('--max') + 1] : 60));
  const reset = args.includes('--reset');

  let songs = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  let progress = { done: [] };
  if (!reset && fs.existsSync(PROG_FILE)) {
    try { progress = JSON.parse(fs.readFileSync(PROG_FILE, 'utf8')); } catch {}
  }
  const doneSet = new Set(progress.done || []);
  const seenTitle = new Set(songs.map(s => `${s.language}|${normTitle(s.title).toLowerCase()}`));
  const langCount = {};
  for (const s of songs) langCount[s.language] = (langCount[s.language] || 0) + 1;
  let nextId = Math.max(0, ...songs.map(s => s.id)) + 1;

  const persist = () => {
    fs.writeFileSync(FILE, JSON.stringify(songs, null, 1));
    fs.writeFileSync(PROG_FILE, JSON.stringify({ done: [...doneSet] }, null, 1));
  };

  // Phase 1: Mainstream Artists (24–100 songs each)
  if (!themesOnly) {
    for (const [lang, list] of Object.entries(ARTISTS)) {
      if (onlyLang && onlyLang !== lang) continue;
      for (const [queryArtist, displayArtist, genre, collection] of list) {
        if ((langCount[lang] || 0) >= LIMIT_PER_LANG) break;
        const jobKey = `artist:${lang}:${queryArtist}`;
        if (doneSet.has(jobKey)) continue;

        let recs = [];
        const p1 = await fetchMB(`artist:"${queryArtist}"`, 100, 0);
        await sleep(1150);
        if (p1 && Array.isArray(p1.recordings)) recs.push(...p1.recordings);

        // If artist has >100 hits or we haven't gathered enough unique songs yet, fetch page 2
        if (recs.length === 100 && maxPerArtist > 40) {
          const p2 = await fetchMB(`artist:"${queryArtist}"`, 100, 100);
          await sleep(1150);
          if (p2 && Array.isArray(p2.recordings)) recs.push(...p2.recordings);
        }

        const picked = filterRecordings(recs, {
          lang, seenTitle, defaultArtist: displayArtist,
          requireArtistMatch: true, queryArtist, max: maxPerArtist,
        });

        picked.forEach((item, idx) => {
          if ((langCount[lang] || 0) >= LIMIT_PER_LANG) return;
          seenTitle.add(`${lang}|${item.title.toLowerCase()}`);
          langCount[lang] = (langCount[lang] || 0) + 1;
          songs.push({
            id: nextId++,
            title: item.title,
            artist: item.artist,
            year: item.year,
            language: lang,
            tier: assignTier(idx, picked.length),
            genre,
            collection,
            search: item.search,
          });
        });

        doneSet.add(jobKey);
        console.log(`[ARTIST] ${lang} ${displayArtist} +${picked.length} (lang=${langCount[lang]}, total=${songs.length})`);
        if (picked.length > 0) persist();
        else fs.writeFileSync(PROG_FILE, JSON.stringify({ done: [...doneSet] }, null, 1));
      }
    }
  }

  // Phase 2: Theme Keyword Searches (Anime, HK Drama, K-Drama OST, J-Drama, Movies)
  for (const th of THEMES) {
    if (onlyLang && onlyLang !== th.lang) continue;
    if ((langCount[th.lang] || 0) >= LIMIT_PER_LANG) continue;
    const jobKey = `theme:${th.lang}:${th.query}`;
    if (doneSet.has(jobKey)) continue;

    const j = await fetchMB(th.query, 100, 0);
    await sleep(1150);
    const recs = (j && Array.isArray(j.recordings)) ? j.recordings : [];
    const picked = filterRecordings(recs, {
      lang: th.lang, seenTitle, defaultArtist: null,
      requireArtistMatch: false, queryArtist: null, max: th.max,
    });

    picked.forEach((item, idx) => {
      if ((langCount[th.lang] || 0) >= LIMIT_PER_LANG) return;
      seenTitle.add(`${th.lang}|${item.title.toLowerCase()}`);
      langCount[th.lang] = (langCount[th.lang] || 0) + 1;
      songs.push({
        id: nextId++,
        title: item.title,
        artist: item.artist,
        year: item.year,
        language: th.lang,
        tier: assignTier(idx, picked.length),
        genre: th.genre,
        collection: th.col,
        search: item.search,
      });
    });

    doneSet.add(jobKey);
    console.log(`[THEME] ${th.lang} "${th.query}" +${picked.length} (lang=${langCount[th.lang]}, total=${songs.length})`);
    if (picked.length > 0) persist();
    else fs.writeFileSync(PROG_FILE, JSON.stringify({ done: [...doneSet] }, null, 1));
  }

  console.log('BULK DONE', songs.length, langCount);
}

main();
