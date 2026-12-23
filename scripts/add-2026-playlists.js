'use strict';
/* 補齊 YouTube Music (BEAT ON) / Spotify (K-Pop ON! / Wrapped 2026) 公開歌單與熱門新曲
   透過 iTunes Search API 驗證真實可播試聽曲目後加入 data/songs.json */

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

const existing = new Set(songs.map(s => `${s.language}|${norm(s.artist)}|${norm(s.title)}`));
const existingTitles = new Set(songs.map(s => `${s.language}|${norm(s.title)}`));
let maxId = songs.reduce((m, s) => Math.max(m, s.id || 0), 0);

const TRACKS = [
  // User screenshot: YouTube Music BEAT ON + mini-player
  { lang: 'ko', artist: 'BESTie', title: 'Love Options', genre: 'dance', collection: 'K-Pop 女團精選', country: 'US', tier: 2 },
  { lang: 'ko', artist: 'ILLIT', title: "You're Under Arrest", genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },
  { lang: 'ko', artist: 'A2O LITE', title: 'NEON', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 2 },
  { lang: 'ko', artist: 'NMIXX', title: 'Blue Valentine', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },
  { lang: 'ko', artist: 'IVE', title: 'BANG BANG', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },
  { lang: 'ja', artist: 'Tsukuyomi', title: '世界の歩き方', genre: 'jpop', collection: 'J-POP Hits 熱播', country: 'JP', tier: 2 },

  // Spotify K-Pop ON! (2025-2026) & Global K-Pop Top 20
  { lang: 'ko', artist: 'IVE', title: 'Looks Can Kill', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },
  { lang: 'ko', artist: 'NMIXX', title: 'Birthday Wish', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 2 },
  { lang: 'ko', artist: 'BABYMONSTER', title: 'DESERVE', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },
  { lang: 'ko', artist: 'MEOVV', title: 'GO HARD', genre: 'kpop', collection: 'K-Pop 女團精選', country: 'US', tier: 2 },
  { lang: 'ko', artist: 'BLACKPINK', title: 'JUMP', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },
  { lang: 'ko', artist: 'ROSÉ', title: 'APT.', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },
  { lang: 'ko', artist: 'ROSÉ', title: 'toxic till the end', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },
  { lang: 'ko', artist: 'JENNIE', title: 'like JENNIE', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },
  { lang: 'ko', artist: 'JISOO', title: 'ADDICTED', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },
  { lang: 'ko', artist: 'LISA', title: 'Born Again', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },
  { lang: 'ko', artist: 'BTS', title: 'SWIM', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },
  { lang: 'ko', artist: 'Jin', title: "Don't Say You Love Me", genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },
  { lang: 'ko', artist: 'Jimin', title: 'Who', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },
  { lang: 'ko', artist: 'TAEYEON', title: 'Unspecial', genre: 'ballad', collection: 'K-Ballad 韓式抒情', country: 'US', tier: 2 },
  { lang: 'ko', artist: 'RIIZE', title: 'Insomnia', genre: 'kpop', collection: 'K-Pop 男團精選', country: 'US', tier: 2 },
  { lang: 'ko', artist: 'Crush', title: 'seesaw', genre: 'rnb', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 2 },
  { lang: 'ko', artist: 'ALLDAY PROJECT', title: 'CRASH', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 2 },
  { lang: 'ko', artist: 'ALLDAY PROJECT', title: 'Famous', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 2 },
  { lang: 'ko', artist: 'KATSEYE', title: 'Gabriela', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },
  { lang: 'ko', artist: 'KATSEYE', title: 'Gnarly', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },
  { lang: 'ko', artist: 'KATSEYE', title: 'Touch', genre: 'kpop', collection: 'K-Pop Daebak 熱播', country: 'US', tier: 1 },

  // Spotify Japan Wrapped 2026 & Anime 2025-2026
  { lang: 'ja', artist: 'Kenshi Yonezu', title: 'IRIS OUT', genre: 'anime', collection: '動漫歌曲', country: 'JP', tier: 1 },
  { lang: 'ja', artist: 'King Gnu', title: 'AIZO', genre: 'anime', collection: '動漫歌曲', country: 'JP', tier: 1 },
  { lang: 'ja', artist: 'AiNA THE END', title: '革命道中', genre: 'anime', collection: '動漫歌曲', country: 'JP', tier: 1 },
  { lang: 'ja', artist: 'Mrs. GREEN APPLE', title: 'lulu.', genre: 'jpop', collection: 'J-POP Hits 熱播', country: 'JP', tier: 1 },
  { lang: 'ja', artist: 'M!LK', title: '好きすぎて滅！', genre: 'jpop', collection: 'J-POP Hits 熱播', country: 'JP', tier: 1 },
  { lang: 'ja', artist: 'M!LK', title: '爆裂愛してる', genre: 'jpop', collection: 'J-POP Hits 熱播', country: 'JP', tier: 2 },
  { lang: 'ja', artist: 'BE:FIRST', title: '夢中', genre: 'jpop', collection: 'J-POP Hits 熱播', country: 'JP', tier: 1 },
  { lang: 'ja', artist: 'HANA', title: 'Blue Jeans', genre: 'jpop', collection: 'J-POP Hits 熱播', country: 'JP', tier: 1 },
  { lang: 'ja', artist: 'XG', title: 'HYPNOTIZE', genre: 'jpop', collection: 'J-POP Hits 熱播', country: 'JP', tier: 1 },

  // Spotify Global Wrapped 2026
  { lang: 'en', artist: 'Djo', title: 'End of Beginning', genre: 'indie', collection: "Today's Top Hits", country: 'US', tier: 1 },
  { lang: 'en', artist: 'Taylor Swift', title: 'The Fate of Ophelia', genre: 'pop', collection: "Today's Top Hits", country: 'US', tier: 1 },
  { lang: 'en', artist: 'Taylor Swift', title: 'Opalite', genre: 'pop', collection: "Today's Top Hits", country: 'US', tier: 1 },
  { lang: 'en', artist: 'sombr', title: 'back to friends', genre: 'indie', collection: "Today's Top Hits", country: 'US', tier: 1 },
  { lang: 'en', artist: 'Olivia Dean', title: 'Man I Need', genre: 'pop', collection: "Today's Top Hits", country: 'US', tier: 2 },
];

async function searchItunes(t) {
  const q = encodeURIComponent(`${t.artist} ${t.title}`);
  const url = `https://itunes.apple.com/search?term=${q}&country=${t.country}&media=music&entity=song&limit=10`;
  const res = await fetch(url, { signal: AbortSignal.timeout(9000) });
  if (!res.ok) return null;
  const data = await res.json();
  const nt = norm(t.title);
  const na = norm(t.artist);
  for (const r of (data.results || [])) {
    if (!r.previewUrl || !r.trackName || !r.artistName) continue;
    const rt = norm(r.trackName);
    const ra = norm(r.artistName);
    if ((rt === nt || rt.includes(nt) || nt.includes(rt)) && (ra.includes(na) || na.includes(ra) || nt.length >= 6)) {
      return r;
    }
  }
  return null;
}

(async () => {
  let added = 0;
  let skipped = 0;
  let missed = [];
  for (const t of TRACKS) {
    const key = `${t.lang}|${norm(t.artist)}|${norm(t.title)}`;
    const tkey = `${t.lang}|${norm(t.title)}`;
    if (existing.has(key) || (norm(t.title).length >= 6 && existingTitles.has(tkey))) {
      skipped++;
      continue;
    }
    try {
      const hit = await searchItunes(t);
      if (hit) {
        const year = Number((hit.releaseDate || '').slice(0, 4)) || 2025;
        maxId++;
        songs.push({
          id: maxId,
          language: t.lang,
          title: hit.trackName,
          artist: hit.artistName,
          year,
          genre: t.genre,
          collection: t.collection,
          tier: t.tier,
          popularity: t.tier === 1 ? 88 : 72,
          itunesTrackId: hit.trackId,
          previewSource: 'Apple Music',
        });
        existing.add(`${t.lang}|${norm(hit.artistName)}|${norm(hit.trackName)}`);
        existingTitles.add(`${t.lang}|${norm(hit.trackName)}`);
        added++;
        console.log(`+ [${t.lang}] ${hit.artistName} - ${hit.trackName} (${year}) [${t.collection}]`);
      } else {
        missed.push(`${t.artist} - ${t.title}`);
      }
    } catch (e) {
      missed.push(`${t.artist} - ${t.title} (${e.message})`);
    }
    await new Promise(r => setTimeout(r, 350));
  }
  fs.writeFileSync(FILE, JSON.stringify(songs, null, 2) + '\n', 'utf8');
  console.log(`\nDONE! Added: ${added}, Already existed: ${skipped}, Missed: ${missed.length}`);
  if (missed.length) console.log('Missed:', missed.join(' | '));
})();
