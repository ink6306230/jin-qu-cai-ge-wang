'use strict';
/* MusicBrainz 備用擴充腳本（當 Apple iTunes Search API 回 403/429 時用）。
   用法：node scripts/populate-mb.js [--lang ja|ko] [--limit 20]
   遵守 MusicBrainz 1 req/s 規則。 */
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const UA = { 'User-Agent': 'jin-qu-cai-ge-wang/1.0 (https://github.com/example/jin-qu-cai-ge-wang)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const ARTISTS = {
  ja: [
    ['YOASOBI', 'YOASOBI'],
    ['LiSA', 'LiSA'],
    ['RADWIMPS', 'RADWIMPS'],
    ['Official髭男dism', 'Official髭男dism'],
    ['あいみょん', 'あいみょん'],
    ['GReeeeN', 'GReeeeN'],
    ['back number', 'back number'],
    ['King Gnu', 'King Gnu'],
    ['Mrs. GREEN APPLE', 'Mrs. GREEN APPLE'],
    ['藤井風', '藤井風'],
    ['Ado', 'Ado'],
    ['Vaundy', 'Vaundy'],
    ['Saucy Dog', 'Saucy Dog'],
  ],
  ko: [
    ['BTS', '방탄소년단 (BTS)'],
    ['BLACKPINK', '블랙핑크 (BLACKPINK)'],
    ['IU', '아이유 (IU)'],
    ['TWICE', '트와이스 (TWICE)'],
    ['BIGBANG', '빅뱅 (BIGBANG)'],
    ['Girls\' Generation', '소녀시대 (Girls\' Generation)'],
    ['PSY', '싸이 (PSY)'],
    ['Paul Kim', '폴킴 (Paul Kim)'],
    ['Younha', '윤하 (Younha)'],
    ['Ailee', '에일리 (Ailee)'],
    ['DAVICHI', '다비치 (DAVICHI)'],
    ['Crush', '크러쉬 (Crush)'],
    ['SEVENTEEN', '세븐틴 (SEVENTEEN)'],
    ['EXO', '엑소 (EXO)'],
    ['Red Velvet', '레드벨벳 (Red Velvet)'],
    ['ITZY', '있지 (ITZY)'],
    ['Stray Kids', '스트레이 키즈 (Stray Kids)'],
    ['IVE', '아이브 (IVE)'],
    ['LE SSERAFIM', '르세라핌 (LE SSERAFIM)'],
  ],
};

const COLLECTION = { ja: 'J-POP Hits', ko: 'K-POP Hits' };
const SKIP_TITLE = /instrumental|karaoke|off vocal|live|remix|ver\.|version|edit|acoustic|demo|intro|outro|interlude|skit|tv size|sped up|slowed/i;

function normalizeTitle(t) {
  return String(t || '').trim().replace(/\s+/g, ' ');
}

async function fetchMB(query, limit = 50) {
  const url = `https://musicbrainz.org/ws/2/recording/?query=${encodeURIComponent(query)}&limit=${limit}&fmt=json`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch(url, { headers: UA });
    if (r.ok) return r.json();
    if (r.status === 503 || r.status === 429) {
      await sleep(2500 * (attempt + 1));
      continue;
    }
    return null;
  }
  return null;
}

async function main() {
  const args = process.argv.slice(2);
  const only = args.includes('--lang') ? args[args.indexOf('--lang') + 1] : null;
  const perArtist = args.includes('--limit') ? +args[args.indexOf('--limit') + 1] : 20;

  let songs = [];
  try { songs = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
  const seen = new Set(songs.map(s => `${s.language}|${s.title.toLowerCase()}|${s.artist.toLowerCase()}`));
  const seenTitleByLang = new Set(songs.map(s => `${s.language}|${s.title.toLowerCase()}`));
  let nextId = Math.max(0, ...songs.map(s => s.id)) + 1;

  for (const [lang, list] of Object.entries(ARTISTS)) {
    if (only && only !== lang) continue;
    for (const [queryArtist, displayArtist] of list) {
      const q = `artist:"${queryArtist}"`;
      const j = await fetchMB(q, 60);
      await sleep(1250);
      if (!j || !Array.isArray(j.recordings)) {
        console.warn('skip', lang, queryArtist);
        continue;
      }
      // Prefer recordings with higher score & valid release year, deduplicated by title
      let added = 0;
      const localSeen = new Set();
      for (const rec of j.recordings) {
        if (added >= perArtist) break;
        const title = normalizeTitle(rec.title);
        if (!title || title.length > 60 || SKIP_TITLE.test(title)) continue;
        const year = +(rec['first-release-date'] || '').slice(0, 4);
        if (!year || year < 1990 || year > 2026) continue;
        const lt = title.toLowerCase();
        if (localSeen.has(lt)) continue;
        const key = `${lang}|${lt}|${displayArtist.toLowerCase()}`;
        if (seen.has(key) || seenTitleByLang.has(`${lang}|${lt}`)) continue;
        // Verify primary artist matches closely to avoid random collabs/covers
        const ac = (rec['artist-credit'] || []).map(a => (a.name || '').toLowerCase()).join(' ');
        if (!ac.includes(queryArtist.toLowerCase().split(' ')[0])) continue;
        localSeen.add(lt);
        seen.add(key);
        seenTitleByLang.add(`${lang}|${lt}`);
        songs.push({
          id: nextId++,
          title,
          artist: displayArtist,
          year,
          language: lang,
          tier: added < 5 ? 1 : added < 10 ? 2 : added < 15 ? 3 : 4,
          genre: 'pop',
          collection: COLLECTION[lang],
          search: `${queryArtist} ${title}`,
        });
        added++;
      }
      console.log(lang, displayArtist, `+${added}`, 'total', songs.length);
    }
  }

  fs.writeFileSync(FILE, JSON.stringify(songs, null, 1));
  console.log('done', songs.length);
}

main();
