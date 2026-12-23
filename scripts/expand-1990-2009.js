'use strict';
/* Expand 1990-2009 classic catalog across all 5 languages via iTunes Search API.
   Each artist query fetches up to 50 tracks in 1 request, filters strictly to 1990-2009
   clean studio tracks with previewUrl, and stores itunesTrackId + previewSource immediately.
   Safe pacing (~3.1s/req) to avoid iTunes rate limits. */

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const songs = JSON.parse(fs.readFileSync(FILE, 'utf8'));

const ARTISTS = [
  // 粵語 1990s-2000s (HK)
  { lang: 'yue', country: 'HK', query: '黎明', artist: '黎明', genre: 'pop', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '郭富城', artist: '郭富城', genre: 'pop', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '劉德華', artist: '劉德華', genre: 'pop', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '謝霆鋒', artist: '謝霆鋒', genre: 'rock', col: '00s 粵語金曲' },
  { lang: 'yue', country: 'HK', query: '鄭秀文', artist: '鄭秀文', genre: 'pop', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '楊千嬅', artist: '楊千嬅', genre: 'ballad', col: '00s 粵語金曲' },
  { lang: 'yue', country: 'HK', query: '古巨基', artist: '古巨基', genre: 'ballad', col: '00s 粵語金曲' },
  { lang: 'yue', country: 'HK', query: '蘇永康', artist: '蘇永康', genre: 'ballad', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '彭羚', artist: '彭羚', genre: 'ballad', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '草蜢', artist: '草蜢', genre: 'pop', col: '90s 粵語經典' },
  { lang: 'yue', country: 'HK', query: '鄭伊健', artist: '鄭伊健', genre: 'pop', col: '90s 粵語經典' },

  // 華語 1990s-2000s (TW)
  { lang: 'zh', country: 'TW', query: 'S.H.E', artist: 'S.H.E', genre: 'pop', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '周華健', artist: '周華健', genre: 'pop', col: '90s 華語經典' },
  { lang: 'zh', country: 'TW', query: '任賢齊', artist: '任賢齊', genre: 'pop', col: '90s 華語經典' },
  { lang: 'zh', country: 'TW', query: '動力火車', artist: '動力火車', genre: 'rock', col: '90s 華語經典' },
  { lang: 'zh', country: 'TW', query: '張震嶽', artist: '張震嶽', genre: 'rock', col: '90s 華語經典' },
  { lang: 'zh', country: 'TW', query: 'F.I.R. 飛兒樂團', artist: 'F.I.R. 飛兒樂團', genre: 'rock', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '張韶涵', artist: '張韶涵', genre: 'pop', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '楊丞琳', artist: '楊丞琳', genre: 'pop', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '潘瑋柏', artist: '潘瑋柏', genre: 'hiphop', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '劉若英', artist: '劉若英', genre: 'ballad', col: '90s 華語經典' },
  { lang: 'zh', country: 'TW', query: '王心凌', artist: '王心凌', genre: 'pop', col: '00s 華語黃金年代' },
  { lang: 'zh', country: 'TW', query: '羅志祥', artist: '羅志祥', genre: 'pop', col: '00s 華語黃金年代' },

  // 英語 1990s-2000s (US)
  { lang: 'en', country: 'US', query: 'Backstreet Boys', artist: 'Backstreet Boys', genre: 'pop', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Britney Spears', artist: 'Britney Spears', genre: 'pop', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Whitney Houston', artist: 'Whitney Houston', genre: 'rnb', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Celine Dion', artist: 'Celine Dion', genre: 'ballad', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Mariah Carey', artist: 'Mariah Carey', genre: 'rnb', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Linkin Park', artist: 'Linkin Park', genre: 'rock', col: 'Rock Classics' },
  { lang: 'en', country: 'US', query: 'Avril Lavigne', artist: 'Avril Lavigne', genre: 'rock', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Westlife', artist: 'Westlife', genre: 'pop', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Usher', artist: 'Usher', genre: 'rnb', col: 'R&B Essentials' },
  { lang: 'en', country: 'US', query: 'Alicia Keys', artist: 'Alicia Keys', genre: 'rnb', col: 'R&B Essentials' },
  { lang: 'en', country: 'US', query: 'Black Eyed Peas', artist: 'Black Eyed Peas', genre: 'hiphop', col: 'Pop Throwbacks' },
  { lang: 'en', country: 'US', query: 'Shakira', artist: 'Shakira', genre: 'pop', col: 'Pop Throwbacks' },

  // J-POP 1990s-2000s (JP)
  { lang: 'ja', country: 'JP', query: 'Mr.Children', artist: 'Mr.Children', genre: 'rock', col: 'J-Rock 日本搖滾' },
  { lang: 'ja', country: 'JP', query: "B'z", artist: "B'z", genre: 'rock', col: 'J-Rock 日本搖滾' },
  { lang: 'ja', country: 'JP', query: "L'Arc-en-Ciel", artist: "L'Arc-en-Ciel", genre: 'rock', col: 'J-Rock 日本搖滾' },
  { lang: 'ja', country: 'JP', query: 'ZARD', artist: 'ZARD', genre: 'pop', col: 'J-POP Hits 熱播' },
  { lang: 'ja', country: 'JP', query: '倉木麻衣', artist: '倉木麻衣', genre: 'pop', col: 'J-POP Hits 熱播' },
  { lang: 'ja', country: 'JP', query: '大塚愛', artist: '大塚愛', genre: 'pop', col: 'J-POP Hits 熱播' },
  { lang: 'ja', country: 'JP', query: 'コブクロ', artist: 'コブクロ', genre: 'ballad', col: 'J-POP 抒情／治癒' },
  { lang: 'ja', country: 'JP', query: 'ポルノグラフィティ', artist: 'ポルノグラフィティ', genre: 'rock', col: 'J-Rock 日本搖滾' },
  { lang: 'ja', country: 'JP', query: '椎名林檎', artist: '椎名林檎', genre: 'rock', col: 'J-Rock 日本搖滾' },
  { lang: 'ja', country: 'JP', query: 'いきものがかり', artist: 'いきものがかり', genre: 'pop', col: 'J-POP Hits 熱播' },
  { lang: 'ja', country: 'JP', query: 'ゆず', artist: 'ゆず', genre: 'pop', col: 'J-POP 抒情／治癒' },
  { lang: 'ja', country: 'JP', query: 'EXILE', artist: 'EXILE', genre: 'pop', col: 'J-POP Hits 熱播' },

  // K-POP 1990s-2000s (KR)
  { lang: 'ko', country: 'KR', query: '소녀시대', artist: '소녀시대 (Girls\' Generation)', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'KR', query: '원더걸스', artist: '원더걸스 (Wonder Girls)', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'KR', query: '카라 KARA', artist: '카라 (KARA)', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'KR', query: '티아라 T-ara', artist: '티아라 (T-ara)', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'KR', query: '2PM', artist: '2PM', genre: 'pop', col: 'K-Pop 男團精選' },
  { lang: 'ko', country: 'KR', query: '동방신기', artist: '동방신기 (TVXQ!)', genre: 'pop', col: 'K-Pop 男團精選' },
  { lang: 'ko', country: 'KR', query: '보아 BoA', artist: '보아 (BoA)', genre: 'pop', col: 'K-Pop Daebak 熱播' },
  { lang: 'ko', country: 'KR', query: 'SG워너비', artist: 'SG워너비 (SG Wannabe)', genre: 'ballad', col: 'K-Ballad 韓式抒情' },
  { lang: 'ko', country: 'KR', query: '이효리', artist: '이효리 (Lee Hyori)', genre: 'pop', col: 'K-Pop Daebak 熱播' },
  { lang: 'ko', country: 'KR', query: '브라운아이드걸스', artist: '브라운아이드걸스 (Brown Eyed Girls)', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'KR', query: 'god 지오디', artist: 'g.o.d', genre: 'pop', col: 'K-Pop 男團精選' },
  { lang: 'ko', country: 'KR', query: 'S.E.S.', artist: 'S.E.S.', genre: 'pop', col: 'K-Pop 女團精選' },
  { lang: 'ko', country: 'KR', query: '에픽하이', artist: '에픽하이 (Epik High)', genre: 'hiphop', col: 'K-R&B / K-Hip-Hop' },
  { lang: 'ko', country: 'KR', query: '박효신', artist: '박효신 (Park Hyo Shin)', genre: 'ballad', col: 'K-Ballad 韓式抒情' },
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

const existingKeys = new Set(songs.map(s => `${s.language}|${normArtist(s.artist)}|${norm(s.title)}`));
let maxId = songs.reduce((m, s) => Math.max(m, s.id || 0), 0);

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function fetchItunes(query, country) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=50&country=${country}`;
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 6000);
  try {
    const r = await fetch(url, { signal: c.signal, headers: { 'user-agent': 'jin-qu-cai-ge-wang-expand90s' } });
    if (r.status === 403 || r.status === 429) return { rateLimited: true, status: r.status };
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

(async () => {
  let added = 0;
  const addedByLang = { yue: 0, zh: 0, en: 0, ja: 0, ko: 0 };

  for (let i = 0; i < ARTISTS.length; i++) {
    const a = ARTISTS[i];
    let j = await fetchItunes(a.query, a.country);
    if (j && j.rateLimited) {
      console.log(`Rate limited at #${i + 1} (${a.artist}), backing off 15s...`);
      await sleep(15000);
      j = await fetchItunes(a.query, a.country);
    }
    const results = (j && Array.isArray(j.results)) ? j.results : [];
    let artistAdded = 0;

    for (const item of results) {
      if (!item.previewUrl || !item.trackName || !item.artistName) continue;
      const year = item.releaseDate ? parseInt(String(item.releaseDate).slice(0, 4), 10) : 0;
      if (year < 1990 || year > 2009) continue;
      if (JUNK_RE.test(item.trackName)) continue;
      if (!artistMatches(a.artist, a.query, item.artistName)) continue;
      // Avoid wrong-script tracks in en/ko/yue/zh
      if (a.lang === 'en' && /[\u3040-\u30ff\u4e00-\u9faf\uac00-\ud7af]/.test(item.trackName)) continue;
      if (a.lang === 'ko' && /[\u3040-\u30ff]/.test(item.trackName)) continue;
      if ((a.lang === 'yue' || a.lang === 'zh') && /[\u3040-\u30ff\uac00-\ud7af]/.test(item.trackName)) continue;

      const nt = norm(item.trackName);
      if (!nt || nt.length < 1) continue;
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
      added++;
      artistAdded++;
      addedByLang[a.lang]++;
      if (artistAdded >= 22) break; // keep per-artist balance clean
    }

    if ((i + 1) % 10 === 0 || i + 1 === ARTISTS.length) {
      console.log(`Progress ${i + 1}/${ARTISTS.length} | Added so far: ${added} (${JSON.stringify(addedByLang)})`);
    }
    await sleep(3100);
  }

  fs.writeFileSync(FILE, JSON.stringify(songs, null, 2) + '\n', 'utf8');
  console.log(`DONE! Added ${added} verified 1990-2009 tracks. Total catalog: ${songs.length}`);
  console.log('Added by language:', addedByLang);
})();
