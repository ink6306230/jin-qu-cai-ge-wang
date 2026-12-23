'use strict';
/* 120 位歌手 × 每人至少 36 首（目標 36–40 首）大規模曲庫擴充腳本
   - 覆蓋 5 大語言（每語言 24 位代表歌手／團／樂隊 = 120 位），特別補強 1990s–2000s 黃金年代
   - 每次查詢 iTunes Search API (limit=100)，嚴格過濾現場/伴奏/Remix/雜曲
   - 每首自動儲存 itunesTrackId + previewSource ('Apple Music')，開播即有聲
   - 支援斷點續傳（每 10 位歌手自動存檔） */

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const TARGET_PER_ARTIST = 36;

const ARTISTS = [
  // ==================== 粵語 (24 位) ====================
  { lang: 'yue', country: 'HK', query: '陳奕迅', artist: '陳奕迅', genre: 'pop', col: '00s 粵語金曲' },
  { lang: 'yue', country: 'HK', query: '張學友', artist: '張學友', genre: 'ballad', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '張國榮', artist: '張國榮', genre: 'pop', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '黎明', artist: '黎明', genre: 'pop', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '郭富城', artist: '郭富城', genre: 'pop', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '劉德華', artist: '劉德華', genre: 'pop', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '王菲', artist: '王菲', genre: 'pop', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '梅艷芳', artist: '梅艷芳', genre: 'pop', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '譚詠麟', artist: '譚詠麟', genre: 'pop', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '鄭秀文', artist: '鄭秀文', genre: 'pop', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '楊千嬅', artist: '楊千嬅', genre: 'ballad', col: '00s 粵語金曲' },
  { lang: 'yue', country: 'HK', query: '容祖兒', artist: '容祖兒', genre: 'pop', col: '00s 粵語金曲' },
  { lang: 'yue', country: 'HK', query: '古巨基', artist: '古巨基', genre: 'ballad', col: '00s 粵語金曲' },
  { lang: 'yue', country: 'HK', query: '謝霆鋒', artist: '謝霆鋒', genre: 'rock', col: '00s 粵語金曲' },
  { lang: 'yue', country: 'HK', query: '張敬軒', artist: '張敬軒', genre: 'ballad', col: 'Cantopop 抒情精選' },
  { lang: 'yue', country: 'HK', query: '李克勤', artist: '李克勤', genre: 'ballad', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '陳慧琳', artist: '陳慧琳', genre: 'pop', col: '00s 粵語金曲' },
  { lang: 'yue', country: 'HK', query: '梁詠琪', artist: '梁詠琪', genre: 'pop', col: '00s 粵語金曲' },
  { lang: 'yue', country: 'HK', query: '許志安', artist: '許志安', genre: 'ballad', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '蘇永康', artist: '蘇永康', genre: 'ballad', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '鄭伊健', artist: '鄭伊健', genre: 'pop', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '謝安琪', artist: '謝安琪', genre: 'pop', col: '00s 粵語金曲' },
  { lang: 'yue', country: 'HK', query: '陳柏宇', artist: '陳柏宇', genre: 'ballad', col: 'Cantopop 抒情精選' },
  { lang: 'yue', country: 'HK', query: '衛蘭', artist: '衛蘭', genre: 'rnb', col: '00s 粵語金曲' },

  // ==================== 華語 (24 位) ====================
  { lang: 'zh', country: 'TW', query: '周杰倫', artist: '周杰倫', genre: 'pop', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '林俊傑', artist: '林俊傑', genre: 'pop', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '張惠妹', artist: '張惠妹', genre: 'pop', col: '90s 華語經典' },
  { lang: 'zh', country: 'TW', query: '蔡依林', artist: '蔡依林', genre: 'pop', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '五月天', artist: '五月天', genre: 'rock', col: '華語搖滾／樂團' },
  { lang: 'zh', country: 'TW', query: 'S.H.E', artist: 'S.H.E', genre: 'pop', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '梁靜茹', artist: '梁靜茹', genre: 'ballad', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '孫燕姿', artist: '孫燕姿', genre: 'pop', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '王力宏', artist: '王力宏', genre: 'rnb', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '陶喆', artist: '陶喆', genre: 'rnb', col: '華語 R&B 精選' },
  { lang: 'zh', country: 'TW', query: '周華健', artist: '周華健', genre: 'pop', col: '90s 華語經典' },
  { lang: 'zh', country: 'TW', query: '任賢齊', artist: '任賢齊', genre: 'pop', col: '90s 華語經典' },
  { lang: 'zh', country: 'TW', query: '動力火車', artist: '動力火車', genre: 'rock', col: '90s 華語經典' },
  { lang: 'zh', country: 'TW', query: '張震嶽', artist: '張震嶽', genre: 'rock', col: '90s 華語經典' },
  { lang: 'zh', country: 'TW', query: '劉若英', artist: '劉若英', genre: 'ballad', col: '90s 華語經典' },
  { lang: 'zh', country: 'TW', query: '張韶涵', artist: '張韶涵', genre: 'pop', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '楊丞琳', artist: '楊丞琳', genre: 'pop', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '王心凌', artist: '王心凌', genre: 'pop', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '潘瑋柏', artist: '潘瑋柏', genre: 'hiphop', col: '華語嘻哈／說唱' },
  { lang: 'zh', country: 'TW', query: '羅志祥', artist: '羅志祥', genre: 'pop', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '林宥嘉', artist: '林宥嘉', genre: 'ballad', col: '華語金曲' },
  { lang: 'zh', country: 'TW', query: '田馥甄', artist: '田馥甄', genre: 'pop', col: 'Mandopop Hits 流行熱播' },
  { lang: 'zh', country: 'TW', query: '薛之謙', artist: '薛之謙', genre: 'ballad', col: 'Mandopop Hits 流行熱播' },
  { lang: 'zh', country: 'TW', query: '李榮浩', artist: '李榮浩', genre: 'pop', col: 'Mandopop Hits 流行熱播' },

  // ==================== 英語 (24 位) ====================
  { lang: 'en', country: 'US', query: 'Backstreet Boys', artist: 'Backstreet Boys', genre: 'pop', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Britney Spears', artist: 'Britney Spears', genre: 'pop', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Mariah Carey', artist: 'Mariah Carey', genre: 'rnb', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Whitney Houston', artist: 'Whitney Houston', genre: 'rnb', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Celine Dion', artist: 'Celine Dion', genre: 'ballad', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Linkin Park', artist: 'Linkin Park', genre: 'rock', col: 'Rock Classics' },
  { lang: 'en', country: 'US', query: 'Avril Lavigne', artist: 'Avril Lavigne', genre: 'rock', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Westlife', artist: 'Westlife', genre: 'pop', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Usher', artist: 'Usher', genre: 'rnb', col: 'R&B Essentials' },
  { lang: 'en', country: 'US', query: 'Alicia Keys', artist: 'Alicia Keys', genre: 'rnb', col: 'R&B Essentials' },
  { lang: 'en', country: 'US', query: 'Black Eyed Peas', artist: 'Black Eyed Peas', genre: 'hiphop', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Shakira', artist: 'Shakira', genre: 'pop', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Madonna', artist: 'Madonna', genre: 'pop', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Bon Jovi', artist: 'Bon Jovi', genre: 'rock', col: 'Rock Classics' },
  { lang: 'en', country: 'US', query: 'Nirvana', artist: 'Nirvana', genre: 'rock', col: 'Rock Classics' },
  { lang: 'en', country: 'US', query: 'Oasis', artist: 'Oasis', genre: 'rock', col: 'Rock Classics' },
  { lang: 'en', country: 'US', query: 'NSYNC', artist: '*NSYNC', genre: 'pop', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Spice Girls', artist: 'Spice Girls', genre: 'pop', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Katy Perry', artist: 'Katy Perry', genre: 'pop', col: "Today's Top Hits" },
  { lang: 'en', country: 'US', query: 'P!nk', artist: 'P!nk', genre: 'pop', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Christina Aguilera', artist: 'Christina Aguilera', genre: 'pop', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Justin Timberlake', artist: 'Justin Timberlake', genre: 'pop', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Ne-Yo', artist: 'Ne-Yo', genre: 'rnb', col: 'R&B Essentials' },
  { lang: 'en', country: 'US', query: 'Akon', artist: 'Akon', genre: 'rnb', col: 'R&B Essentials' },

  // ==================== J-POP (24 位) ====================
  { lang: 'ja', country: 'JP', query: 'Mr.Children', artist: 'Mr.Children', genre: 'rock', col: 'J-Rock 日本搖滾' },
  { lang: 'ja', country: 'JP', query: "B'z", artist: "B'z", genre: 'rock', col: 'J-Rock 日本搖滾' },
  { lang: 'ja', country: 'JP', query: "L'Arc-en-Ciel", artist: "L'Arc-en-Ciel", genre: 'rock', col: 'J-Rock 日本搖滾' },
  { lang: 'ja', country: 'JP', query: 'ZARD', artist: 'ZARD', genre: 'pop', col: 'J-POP Hits 熱播' },
  { lang: 'ja', country: 'JP', query: 'DREAMS COME TRUE', artist: 'DREAMS COME TRUE', genre: 'pop', col: 'J-POP Hits 熱播' },
  { lang: 'ja', country: 'JP', query: 'globe', artist: 'globe', genre: 'electronic', col: 'J-POP Hits 熱播' },
  { lang: 'ja', country: 'JP', query: 'Every Little Thing', artist: 'Every Little Thing', genre: 'pop', col: 'J-POP Hits 熱播' },
  { lang: 'ja', country: 'JP', query: 'SPEED', artist: 'SPEED', genre: 'pop', col: 'J-POP Hits 熱播' },
  { lang: 'ja', country: 'JP', query: 'JUDY AND MARY', artist: 'JUDY AND MARY', genre: 'rock', col: 'J-Rock 日本搖滾' },
  { lang: 'ja', country: 'JP', query: 'LUNA SEA', artist: 'LUNA SEA', genre: 'rock', col: 'J-Rock 日本搖滾' },
  { lang: 'ja', country: 'JP', query: '槇原敬之', artist: '槇原敬之', genre: 'ballad', col: 'J-POP 抒情／治癒' },
  { lang: 'ja', country: 'JP', query: '小田和正', artist: '小田和正', genre: 'ballad', col: 'J-POP 抒情／治癒' },
  { lang: 'ja', country: 'JP', query: '大黒摩季', artist: '大黒摩季', genre: 'pop', col: 'J-POP Hits 熱播' },
  { lang: 'ja', country: 'JP', query: 'WANDS', artist: 'WANDS', genre: 'rock', col: 'J-Rock 日本搖滾' },
  { lang: 'ja', country: 'JP', query: '福山雅治', artist: '福山雅治', genre: 'ballad', col: 'J-POP 抒情／治癒' },
  { lang: 'ja', country: 'JP', query: 'TRF', artist: 'TRF', genre: 'electronic', col: 'J-POP Hits 熱播' },
  { lang: 'ja', country: 'JP', query: '松任谷由実', artist: '松任谷由実', genre: 'pop', col: 'J-POP 抒情／治癒' },
  { lang: 'ja', country: 'JP', query: '倉木麻衣', artist: '倉木麻衣', genre: 'pop', col: 'J-POP Hits 熱播' },
  { lang: 'ja', country: 'JP', query: '大塚愛', artist: '大塚愛', genre: 'pop', col: 'J-POP Hits 熱播' },
  { lang: 'ja', country: 'JP', query: 'コブクロ', artist: 'コブクロ', genre: 'ballad', col: 'J-POP 抒情／治癒' },
  { lang: 'ja', country: 'JP', query: 'ポルノグラフィティ', artist: 'ポルノグラフィティ', genre: 'rock', col: 'J-Rock 日本搖滾' },
  { lang: 'ja', country: 'JP', query: '椎名林檎', artist: '椎名林檎', genre: 'rock', col: 'J-Rock 日本搖滾' },
  { lang: 'ja', country: 'JP', query: 'いきものがかり', artist: 'いきものがかり', genre: 'pop', col: 'J-POP Hits 熱播' },
  { lang: 'ja', country: 'JP', query: 'EXILE', artist: 'EXILE', genre: 'pop', col: 'J-POP Hits 熱播' },

  // ==================== K-POP (24 位) ====================
  { lang: 'ko', country: 'US', query: 'Girls Generation', artist: "소녀시대 (Girls' Generation)", genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'US', query: 'Wonder Girls', artist: '원더걸스 (Wonder Girls)', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'US', query: 'KARA', artist: '카라 (KARA)', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'US', query: 'T-ara', artist: '티아라 (T-ara)', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'US', query: '2PM', artist: '2PM', genre: 'pop', col: 'K-Pop 男團精選' },
  { lang: 'ko', country: 'US', query: 'TVXQ', artist: '동방신기 (TVXQ!)', genre: 'pop', col: 'K-Pop 男團精選' },
  { lang: 'ko', country: 'US', query: 'BoA', artist: '보아 (BoA)', genre: 'pop', col: 'K-Pop Daebak 熱播' },
  { lang: 'ko', country: 'US', query: 'SG Wannabe', artist: 'SG워너비 (SG Wannabe)', genre: 'ballad', col: 'K-Ballad 韓式抒情' },
  { lang: 'ko', country: 'US', query: 'Lee Hyori', artist: '이효리 (Lee Hyori)', genre: 'pop', col: 'K-Pop Daebak 熱播' },
  { lang: 'ko', country: 'US', query: 'Brown Eyed Girls', artist: '브라운아이드걸스 (Brown Eyed Girls)', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'US', query: 'Epik High', artist: '에픽하이 (Epik High)', genre: 'hiphop', col: 'K-R&B / K-Hip-Hop' },
  { lang: 'ko', country: 'US', query: 'Park Hyo Shin', artist: '박효신 (Park Hyo Shin)', genre: 'ballad', col: 'K-Ballad 韓式抒情' },
  { lang: 'ko', country: 'US', query: 'S.E.S.', artist: 'S.E.S.', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'US', query: 'Fin.K.L', artist: '핑클 (Fin.K.L)', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'US', query: 'Baby V.O.X', artist: '베이비복스 (Baby V.O.X)', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'US', query: '4Minute', artist: '포미닛 (4Minute)', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'US', query: 'SISTAR', artist: '씨스타 (SISTAR)', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'US', query: 'Apink', artist: '에이핑크 (Apink)', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'US', query: 'EXID', artist: 'EXID', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'US', query: 'MAMAMOO', artist: '마마무 (MAMAMOO)', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'US', query: 'Red Velvet', artist: '레드벨벳 (Red Velvet)', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'US', query: 'EXO', artist: '엑소 (EXO)', genre: 'pop', col: 'K-Pop 男團精選' },
  { lang: 'ko', country: 'US', query: 'BABYMONSTER', artist: 'BABYMONSTER', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'US', query: 'NMIXX', artist: 'NMIXX', genre: 'pop', col: 'K-Pop 女團精選' },
];

const JUNK_RE = /\b(instrumental|inst\.?|karaoke|off\s*vocal|minus\s*one|remix|mix|extended|dub|club|radio\s*edit|live|concert|tour|unplugged|demo|medley|cover|tribute|piano\s*ver|music\s*box|bgm|interlude|skit|intro|outro|mr)\b|純音樂|伴奏|卡拉OK|現場|演唱會|串燒|翻唱|混音|インスト|カラオケ|ライブ|メドレー|반주|인스트|라이브/i;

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

function artistMatches(expectedArtist, expectedQuery, actualArtist) {
  const act = normArtist(actualArtist);
  if (!act) return false;
  const parts = `${expectedArtist} ${expectedQuery}`.split(/[\s()（）/]+/).map(normArtist).filter(p => p.length >= 2);
  return parts.some(p => act.includes(p) || p.includes(act));
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function fetchItunes(query, country) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=100&country=${country}`;
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 7000);
  try {
    const r = await fetch(url, { signal: c.signal, headers: { 'user-agent': 'jin-qu-cai-ge-wang-expand120' } });
    if (r.status === 403 || r.status === 429) return { rateLimited: true, status: r.status };
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

(async () => {
  const songs = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const existingKeys = new Set(songs.map(s => `${s.language}|${normArtist(s.artist)}|${norm(s.title)}`));
  const artistCount = new Map();
  for (const s of songs) {
    const k = `${s.language}|${normArtist(s.artist)}`;
    artistCount.set(k, (artistCount.get(k) || 0) + 1);
  }
  let maxId = songs.reduce((m, s) => Math.max(m, s.id || 0), 0);

  let totalAdded = 0;
  const addedByLang = { yue: 0, zh: 0, en: 0, ja: 0, ko: 0 };

  console.log(`Starting 120-artist expansion (target >= ${TARGET_PER_ARTIST} songs per artist)...`);

  for (let i = 0; i < ARTISTS.length; i++) {
    const a = ARTISTS[i];
    const ak = `${a.lang}|${normArtist(a.artist)}`;
    const have = artistCount.get(ak) || 0;
    if (have >= TARGET_PER_ARTIST) continue;

    let j = await fetchItunes(a.query, a.country);
    if (j && j.rateLimited) {
      console.log(`Rate limited at #${i + 1} (${a.artist}), backing off 15s...`);
      await sleep(15000);
      j = await fetchItunes(a.query, a.country);
    }

    const results = (j && Array.isArray(j.results)) ? j.results : [];
    let addedHere = 0;

    for (const item of results) {
      if ((artistCount.get(ak) || 0) >= TARGET_PER_ARTIST) break;
      if (!item.previewUrl || !item.trackName || !item.artistName) continue;
      const year = item.releaseDate ? parseInt(String(item.releaseDate).slice(0, 4), 10) : 0;
      if (year < 1990 || year > 2026) continue;
      if (JUNK_RE.test(item.trackName)) continue;
      if (!artistMatches(a.artist, a.query, item.artistName)) continue;
      if (a.lang === 'en' && /[\u3040-\u30ff\u4e00-\u9faf\uac00-\ud7af]/.test(item.trackName)) continue;
      if (a.lang === 'ko' && /[\u3040-\u30ff]/.test(item.trackName)) continue;
      if ((a.lang === 'yue' || a.lang === 'zh') && /[\u3040-\u30ff\uac00-\ud7af]/.test(item.trackName)) continue;

      const nt = norm(item.trackName);
      if (!nt) continue;
      const key = `${a.lang}|${normArtist(a.artist)}|${nt}`;
      if (existingKeys.has(key)) continue;

      existingKeys.add(key);
      maxId++;
      songs.push({
        id: maxId,
        title: item.trackName.trim(),
        artist: a.artist,
        year,
        language: a.lang,
        tier: 3,
        genre: a.genre,
        collection: a.col,
        search: `${a.artist} ${item.trackName.trim()}`,
        previewSource: 'Apple Music',
        itunesTrackId: item.trackId || null,
        trackUrl: item.trackViewUrl || null,
      });
      artistCount.set(ak, (artistCount.get(ak) || 0) + 1);
      totalAdded++;
      addedHere++;
      addedByLang[a.lang]++;
    }

    if ((i + 1) % 10 === 0 || i + 1 === ARTISTS.length) {
      fs.writeFileSync(FILE, JSON.stringify(songs, null, 2) + '\n', 'utf8');
      console.log(`Progress ${i + 1}/${ARTISTS.length} | Added: ${totalAdded} (${JSON.stringify(addedByLang)}) | Total: ${songs.length}`);
    }
    await sleep(3100);
  }

  fs.writeFileSync(FILE, JSON.stringify(songs, null, 2) + '\n', 'utf8');
  console.log(`DONE! Added ${totalAdded} verified tracks across 120 artists. Total catalog: ${songs.length}`);
  console.log('Added by language:', addedByLang);
})();
