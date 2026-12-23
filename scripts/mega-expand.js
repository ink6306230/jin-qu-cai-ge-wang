'use strict';
/* 超大規模歌庫擴充腳本（斷點續傳）
   每個歌手目標最少 100 首（除非曲庫不足），上限 500 首；每語言上限 10,000 首。
   用法：
     node scripts/mega-expand.js                  # 全部語言 + 主題搜尋
     node scripts/mega-expand.js --lang yue       # 只跑粵語
     node scripts/mega-expand.js --max 500        # 每個歌手上限（預設 500）
     node scripts/mega-expand.js --themes-only    # 只跑風格/主題搜尋 */
const fs = require('fs'), path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'songs.json');
const PROG_FILE = path.join(DATA_DIR, '.mega-progress.json');
const UA = { 'User-Agent': 'jin-qu-cai-ge-wang/4.0 (https://github.com/example/jin-qu-cai-ge-wang)' };
const LIMIT_PER_LANG = 10000;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const SKIP_TITLE = /instrumental|karaoke|off\s*vocal|live|remix|version|ver\.|edit|acoustic|demo|intro|outro|interlude|skit|tv\s*size|sped\s*up|slowed|medley|commentary|piano\s*ver|reprise|orchestral|backing\s*track|minus\s*one|unplugged|radio\s*mix|club\s*mix|dub\s*mix|extended\s*mix|inst\.|concert|tour\s*ver|showcase/i;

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
    ['Beyond', 'Beyond', 'rock', '香港樂隊'],
    ['RubberBand', 'RubberBand', 'rock', '香港樂隊'],
    ['Dear Jane', 'Dear Jane', 'rock', '香港樂隊'],
    ['Supper Moment', 'Supper Moment', 'rock', '香港樂隊'],
    ['Twins', 'Twins', 'pop', '00s 粵語金曲'],
    ['Nicholas Tse', '謝霆鋒', 'rock', '香港樂隊'],
    ['Priscilla Chan', '陳慧嫻', 'pop', '90s 粵語經典'],
    ['Shirley Kwan', '關淑怡', 'pop', '90s 粵語經典'],
    ['Sally Yeh', '葉蒨文', 'ballad', '90s 粵語經典'],
    ['Dave Wong', '王傑', 'ballad', '90s 粵語經典'],
    ['Danny Chan', '陳百強', 'ballad', '90s 粵語經典'],
    ['Alfred Hui', '許廷鏗', 'ballad', 'Cantopop NOW 熱播'],
    ['Jay Fung', '馮允謙', 'rnb', 'Cantopop NOW 熱播'],
    ['Endy Chow', '周國賢', 'rock', '香港樂隊'],
    ['My Little Airport', 'My Little Airport', 'indie', 'Fresh Finds 粵語獨立'],
    ['Serrini', 'Serrini', 'indie', 'Fresh Finds 粵語獨立'],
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
    ['Karen Mok', '莫文蔚', 'ballad', '00s 華語黃金年代'],
    ['Tanya Chua', '蔡健雅', 'ballad', 'Mandopop 抒情情歌'],
    ['Penny Tai', '戴佩妮', 'indie', 'Fresh Finds 華語獨立'],
    ['Wu Bai', '伍佰', 'rock', '華語搖滾／樂團'],
    ['Emil Chau', '周華健', 'ballad', '90s 華語經典'],
    ['Jonathan Lee', '李宗盛', 'ballad', '90s 華語經典'],
    ['Lo Ta-yu', '羅大佑', 'rock', '90s 華語經典'],
    ['Ren Xianqi', '任賢齊', 'pop', '90s 華語經典'],
    ['Chang Chen-yue', '張震嶽', 'rock', '華語搖滾／樂團'],
    ['Rene Liu', '劉若英', 'ballad', '00s 華語黃金年代'],
    ['Elva Hsiao', '蕭亞軒', 'pop', '00s 華語黃金年代'],
    ['Cyndi Wang', '王心凌', 'pop', '00s 華語黃金年代'],
    ['Show Lo', '羅志祥', 'pop', '00s 華語黃金年代'],
    ['Cheer Chen', '陳綺貞', 'indie', 'Fresh Finds 華語獨立'],
    ['Soft Lipa', '蛋堡', 'hiphop', '華語嘻哈／說唱'],
  ],
  en: [
    ['Taylor Swift', 'Taylor Swift', 'pop', "Today's Top Hits"],
    ['Ed Sheeran', 'Ed Sheeran', 'pop', "Today's Top Hits"],
    ['Adele', 'Adele', 'ballad', "Today's Top Hits"],
    ['The Weeknd', 'The Weeknd', 'rnb', 'R&B Essentials'],
    ['Bruno Mars', 'Bruno Mars', 'rnb', 'R&B Essentials'],
    ['Beyoncé', 'Beyoncé', 'rnb', 'R&B Essentials'],
    ['Rihanna', 'Rihanna', 'rnb', 'R&B Essentials'],
    ['Eminem', 'Eminem', 'hiphop', 'Hip-Hop / Rap Hits'],
    ['Drake', 'Drake', 'hiphop', 'Hip-Hop / Rap Hits'],
    ['Kendrick Lamar', 'Kendrick Lamar', 'hiphop', 'Hip-Hop / Rap Hits'],
    ['Coldplay', 'Coldplay', 'rock', 'Rock Classics'],
    ['Linkin Park', 'Linkin Park', 'rock', 'Rock Classics'],
    ['Green Day', 'Green Day', 'rock', 'Rock Classics'],
    ['Muse', 'Muse', 'rock', 'Rock Classics'],
    ['Foo Fighters', 'Foo Fighters', 'rock', 'Rock Classics'],
    ['Radiohead', 'Radiohead', 'indie', 'Indie / Alternative'],
    ['Lana Del Rey', 'Lana Del Rey', 'indie', 'Indie / Alternative'],
    ['Billie Eilish', 'Billie Eilish', 'indie', 'Indie / Alternative'],
    ['Daft Punk', 'Daft Punk', 'electronic', 'Electronic / Dance'],
    ['David Guetta', 'David Guetta', 'electronic', 'Electronic / Dance'],
    ['Avicii', 'Avicii', 'electronic', 'Electronic / Dance'],
    ['Lady Gaga', 'Lady Gaga', 'pop', "Today's Top Hits"],
    ['Justin Bieber', 'Justin Bieber', 'pop', "Today's Top Hits"],
    ['Mariah Carey', 'Mariah Carey', 'pop', 'Pop Throwbacks'],
    ['Celine Dion', 'Celine Dion', 'ballad', 'Pop Throwbacks'],
    ['Elton John', 'Elton John', 'pop', 'Pop Throwbacks'],
    ['Johnny Cash', 'Johnny Cash', 'country', 'Country Hits'],
    ['Morgan Wallen', 'Morgan Wallen', 'country', 'Country Hits'],
  ],
  ja: [
    ['Kenshi Yonezu', '米津玄師', 'pop', 'J-POP Hits 熱播'],
    ['YOASOBI', 'YOASOBI', 'anime', '日本動畫 (Anime Now)'],
    ['RADWIMPS', 'RADWIMPS', 'rock', 'J-Rock 日本搖滾'],
    ['ONE OK ROCK', 'ONE OK ROCK', 'rock', 'J-Rock 日本搖滾'],
    ['Hikaru Utada', '宇多田ヒカル', 'ballad', 'J-POP 抒情／治癒'],
    ['Aimyon', 'あいみょん', 'ballad', 'J-POP 抒情／治癒'],
    ['Gen Hoshino', '星野源', 'pop', 'J-POP Hits 熱播'],
    ['Spitz', 'スピッツ', 'rock', 'J-Rock 日本搖滾'],
    ['Namie Amuro', '安室奈美恵', 'pop', 'J-POP Hits 熱播'],
    ['Ayumi Hamasaki', '浜崎あゆみ', 'pop', 'J-POP Hits 熱播'],
    ['Koda Kumi', '倖田來未', 'pop', 'J-POP Hits 熱播'],
    ['Mika Nakashima', '中島美嘉', 'ballad', 'J-POP 抒情／治癒'],
    ['Ken Hirai', '平井堅', 'ballad', 'J-POP 抒情／治癒'],
    ['Aimer', 'Aimer', 'anime', '日本動畫 (Anime Now)'],
    ['LiSA', 'LiSA', 'anime', '日本動畫 (Anime Now)'],
    ['BUMP OF CHICKEN', 'BUMP OF CHICKEN', 'rock', 'J-Rock 日本搖滾'],
    ['ASIAN KUNG-FU GENERATION', 'ASIAN KUNG-FU GENERATION', 'rock', 'J-Rock 日本搖滾'],
    ['GLAY', 'GLAY', 'rock', 'J-Rock 日本搖滾'],
    ['X JAPAN', 'X JAPAN', 'rock', 'J-Rock 日本搖滾'],
    ['Tatsuro Yamashita', '山下達郎', 'citypop', 'City Pop 復古精選'],
    ['Mariya Takeuchi', '竹内まりや', 'citypop', 'City Pop 復古精選'],
    ['Joe Hisaishi', '久石譲', 'soundtrack', '日本動畫 (Anime Now)'],
    ['Hiroyuki Sawano', '澤野弘之', 'anime', '日本動畫 (Anime Now)'],
  ],
  ko: [
    ['BTS', '방탄소년단 (BTS)', 'pop', 'K-Pop 男團精選'],
    ['BLACKPINK', '블랙핑크 (BLACKPINK)', 'pop', 'K-Pop 女團精選'],
    ['IU', '아이유 (IU)', 'pop', 'K-Pop Daebak 熱播'],
    ['TWICE', '트와이스 (TWICE)', 'pop', 'K-Pop 女團精選'],
    ['SEVENTEEN', '세븐틴 (SEVENTEEN)', 'pop', 'K-Pop 男團精選'],
    ['BIGBANG', '빅뱅 (BIGBANG)', 'pop', 'K-Pop 男團精選'],
    ['SHINee', 'SHINee', 'pop', 'K-Pop 男團精選'],
    ['Super Junior', '슈퍼주니어 (Super Junior)', 'pop', 'K-Pop 男團精選'],
    ['Stray Kids', '스트레이 키즈 (Stray Kids)', 'pop', 'K-Pop 男團精選'],
    ['NCT DREAM', 'NCT DREAM', 'pop', 'K-Pop 男團精選'],
    ['NCT 127', 'NCT 127', 'pop', 'K-Pop 男團精選'],
    ['ENHYPEN', 'ENHYPEN', 'pop', 'K-Pop 男團精選'],
    ['TOMORROW X TOGETHER', '투모로우바이투게더 (TXT)', 'pop', 'K-Pop 男團精選'],
    ['ATEEZ', 'ATEEZ', 'pop', 'K-Pop 男團精選'],
    ['DAY6', 'DAY6', 'rock', 'K-Pop 男團精選'],
    ['aespa', 'aespa', 'pop', 'K-Pop 女團精選'],
    ['IVE', '아이브 (IVE)', 'pop', 'K-Pop 女團精選'],
    ['LE SSERAFIM', '르세라핌 (LE SSERAFIM)', 'pop', 'K-Pop 女團精選'],
    ['ITZY', '있지 (ITZY)', 'pop', 'K-Pop 女團精選'],
    ['2NE1', '2NE1', 'pop', 'K-Pop 女團精選'],
    ['Jay Park', '박재범 (Jay Park)', 'hiphop', 'K-R&B / K-Hip-Hop'],
    ['ZICO', '지코 (ZICO)', 'hiphop', 'K-R&B / K-Hip-Hop'],
    ['Gummy', '거미 (Gummy)', 'soundtrack', '韓劇OST'],
    ['DAVICHI', '다비치 (DAVICHI)', 'ballad', 'K-Ballad 韓式抒情'],
    ['Epik High', '에픽하이 (Epik High)', 'hiphop', 'K-R&B / K-Hip-Hop'],
  ],
};

// 風格與主題搜尋補歌
const THEMES = [
  { lang: 'yue', query: '粵語 主題曲', genre: 'soundtrack', col: '港劇主題曲', max: 120 },
  { lang: 'yue', query: '電影主題曲 廣東', genre: 'soundtrack', col: '港產影視原聲', max: 100 },
  { lang: 'zh', query: '偶像劇 OST', genre: 'soundtrack', col: '電影原聲', max: 120 },
  { lang: 'zh', query: '華語 搖滾', genre: 'rock', col: '華語搖滾／樂團', max: 100 },
  { lang: 'zh', query: '華語 嘻哈', genre: 'hiphop', col: '華語嘻哈／說唱', max: 100 },
  { lang: 'en', query: 'Jazz Classic', genre: 'jazz', col: 'Jazz Essentials', max: 120 },
  { lang: 'en', query: 'Electronic Dance Hit', genre: 'electronic', col: 'Electronic / Dance', max: 120 },
  { lang: 'en', query: 'Country Hit', genre: 'country', col: 'Country Hits', max: 120 },
  { lang: 'en', query: 'Disney Soundtrack', genre: 'soundtrack', col: 'Movie Soundtracks', max: 120 },
  { lang: 'ja', query: 'VOCALOID', genre: 'anime', col: 'Vocaloid / 網路系', max: 150 },
  { lang: 'ja', query: 'Anime Ending', genre: 'anime', col: '日本動畫 (Anime Now)', max: 150 },
  { lang: 'ja', query: 'City Pop', genre: 'citypop', col: 'City Pop 復古精選', max: 120 },
  { lang: 'ko', query: 'K-Drama OST', genre: 'soundtrack', col: '韓劇OST', max: 150 },
  { lang: 'ko', query: 'K-Ballad', genre: 'ballad', col: 'K-Ballad 韓式抒情', max: 120 },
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

function assignTier(idx, total) {
  const ratio = total <= 1 ? 0 : idx / total;
  if (ratio < 0.20) return 1; // 輕度
  if (ratio < 0.45) return 2; // 中度
  if (ratio < 0.70) return 3; // 重度
  return 4;                   // 印度
}

function normTitle(t) { return String(t || '').trim().replace(/\s+/g, ' '); }

function filterRecordings(recs, { lang, seenTitle, defaultArtist, requireArtistMatch, queryArtist, max }) {
  const out = [];
  const localSeen = new Set();
  for (const rec of recs) {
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
    out.push({ title, artist, year, score: rec.score || 0, search: `${defaultArtist ? queryArtist : ac[0]} ${title}`.trim() });
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const onlyLang = args.includes('--lang') ? args[args.indexOf('--lang') + 1] : null;
  const themesOnly = args.includes('--themes-only');
  const maxPerArtist = Math.min(500, Math.max(100, args.includes('--max') ? +args[args.indexOf('--max') + 1] : 500));

  let songs = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  let progress = { done: [] };
  if (fs.existsSync(PROG_FILE)) {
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

  if (!themesOnly) {
    for (const [lang, list] of Object.entries(ARTISTS)) {
      if (onlyLang && onlyLang !== lang) continue;
      for (const [queryArtist, displayArtist, genre, collection] of list) {
        if ((langCount[lang] || 0) >= LIMIT_PER_LANG) break;
        const jobKey = `artist:${lang}:${queryArtist}`;
        if (doneSet.has(jobKey)) continue;

        let recs = [];
        for (let offset = 0; offset < 500; offset += 100) {
          const j = await fetchMB(`artist:"${queryArtist}"`, 100, offset);
          await sleep(1100);
          const batch = (j && Array.isArray(j.recordings)) ? j.recordings : [];
          recs.push(...batch);
          if (batch.length < 100) break;
          // Early exit if already way over cap
          if (recs.length >= maxPerArtist + 150) break;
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
            id: nextId++, title: item.title, artist: item.artist, year: item.year,
            language: lang, tier: assignTier(idx, picked.length), genre, collection, search: item.search,
          });
        });

        doneSet.add(jobKey);
        console.log(`[MEGA] ${lang} ${displayArtist} +${picked.length} (lang=${langCount[lang]}, total=${songs.length})`);
        if (picked.length > 0) persist();
        else fs.writeFileSync(PROG_FILE, JSON.stringify({ done: [...doneSet] }, null, 1));
      }
    }
  }

  for (const th of THEMES) {
    if (onlyLang && onlyLang !== th.lang) continue;
    if ((langCount[th.lang] || 0) >= LIMIT_PER_LANG) continue;
    const jobKey = `theme:${th.lang}:${th.query}`;
    if (doneSet.has(jobKey)) continue;

    let recs = [];
    for (let offset = 0; offset < 200; offset += 100) {
      const j = await fetchMB(th.query, 100, offset);
      await sleep(1100);
      const batch = (j && Array.isArray(j.recordings)) ? j.recordings : [];
      recs.push(...batch);
      if (batch.length < 100) break;
    }

    const picked = filterRecordings(recs, {
      lang: th.lang, seenTitle, defaultArtist: null,
      requireArtistMatch: false, queryArtist: null, max: th.max,
    });

    picked.forEach((item, idx) => {
      if ((langCount[th.lang] || 0) >= LIMIT_PER_LANG) return;
      seenTitle.add(`${th.lang}|${item.title.toLowerCase()}`);
      langCount[th.lang] = (langCount[th.lang] || 0) + 1;
      songs.push({
        id: nextId++, title: item.title, artist: item.artist, year: item.year,
        language: th.lang, tier: assignTier(idx, picked.length), genre: th.genre, collection: th.col, search: item.search,
      });
    });

    doneSet.add(jobKey);
    console.log(`[THEME] ${th.lang} "${th.query}" +${picked.length} (lang=${langCount[th.lang]}, total=${songs.length})`);
    if (picked.length > 0) persist();
    else fs.writeFileSync(PROG_FILE, JSON.stringify({ done: [...doneSet] }, null, 1));
  }

  console.log('MEGA DONE', songs.length, langCount);
}

main();
