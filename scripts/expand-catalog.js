'use strict';
/* 按 Spotify / YouTube Music 風格與合集大規模擴充歌庫（用 MusicBrainz 公開 API）。
   用法：node scripts/expand-catalog.js [--lang yue|zh|en|ja|ko] [--limit 25]
   每首新歌都會直接標記對應嘅 genre 同 collection。 */
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const UA = { 'User-Agent': 'jin-qu-cai-ge-wang/2.0 (https://github.com/example/jin-qu-cai-ge-wang)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SKIP_TITLE = /instrumental|karaoke|off vocal|live|remix|ver\.|version|edit|acoustic|demo|intro|outro|interlude|skit|tv size|sped up|slowed|medley|commentary/i;

// [queryArtist, displayArtist, genre, collection]
const CATALOG = {
  yue: [
    ['RubberBand', 'RubberBand', 'rock', '香港樂隊'],
    ['Dear Jane', 'Dear Jane', 'rock', '香港樂隊'],
    ['Supper Moment', 'Supper Moment', 'rock', '香港樂隊'],
    ['ToNick', 'ToNick', 'rock', '香港樂隊'],
    ['Kolor', 'Kolor', 'rock', '香港樂隊'],
    ['Gareth.T', 'Gareth.T', 'indie', 'Fresh Finds 粵語獨立'],
    ['Tyson Yoshi', 'Tyson Yoshi', 'hiphop', 'Fresh Finds 粵語獨立'],
    ['Terence Lam', '林家謙', 'indie', 'Fresh Finds 粵語獨立'],
    ['MC Cheung', 'MC 張天賦', 'pop', 'Cantopop NOW 熱播'],
    ['Keung To', '姜濤', 'pop', 'Cantopop NOW 熱播'],
    ['Janice Vidal', '衛蘭', 'ballad', 'Cantopop 抒情精選'],
    ['Justin Lo', '側田', 'ballad', 'Cantopop 抒情精選'],
  ],
  zh: [
    ['Sodagreen', '蘇打綠', 'rock', '華語搖滾／樂團'],
    ['Accusefive', '告五人', 'rock', '華語搖滾／樂團'],
    ['EggPlantEgg', '茄子蛋', 'rock', '華語搖滾／樂團'],
    ['No Party for Cao Dong', '草東沒有派對', 'rock', '華語搖滾／樂團'],
    ['831', '八三夭', 'rock', '華語搖滾／樂團'],
    ['Wu Bai', '伍佰', 'rock', '華語搖滾／樂團'],
    ['MC HotDog', 'MC HotDog 熱狗', 'hiphop', '華語嘻哈／說唱'],
    ['MJ116', '頑童MJ116', 'hiphop', '華語嘻哈／說唱'],
    ['E.SO', '瘦子E.SO', 'hiphop', '華語嘻哈／說唱'],
    ['ØZI', 'ØZI', 'rnb', '華語 R&B 精選'],
    ['9m88', '9m88', 'rnb', '華語 R&B 精選'],
    ['Khalil Fong', '方大同', 'rnb', '華語 R&B 精選'],
    ['Sunset Rollercoaster', '落日飛車', 'indie', 'Fresh Finds 華語獨立'],
    ['Crowd Lu', '盧廣仲', 'indie', 'Fresh Finds 華語獨立'],
    ['Waa Wei', '魏如萱', 'indie', 'Fresh Finds 華語獨立'],
    ['Tanya Chua', '蔡健雅', 'ballad', 'Mandopop 抒情情歌'],
  ],
  en: [
    ['Eminem', 'Eminem', 'hiphop', 'Hip-Hop / Rap Hits'],
    ['Drake', 'Drake', 'hiphop', 'Hip-Hop / Rap Hits'],
    ['Kendrick Lamar', 'Kendrick Lamar', 'hiphop', 'Hip-Hop / Rap Hits'],
    ['Travis Scott', 'Travis Scott', 'hiphop', 'Hip-Hop / Rap Hits'],
    ['SZA', 'SZA', 'rnb', 'R&B Essentials'],
    ['Frank Ocean', 'Frank Ocean', 'rnb', 'R&B Essentials'],
    ['Rihanna', 'Rihanna', 'rnb', 'R&B Essentials'],
    ['Calvin Harris', 'Calvin Harris', 'electronic', 'Electronic / Dance'],
    ['David Guetta', 'David Guetta', 'electronic', 'Electronic / Dance'],
    ['Avicii', 'Avicii', 'electronic', 'Electronic / Dance'],
    ['Daft Punk', 'Daft Punk', 'electronic', 'Electronic / Dance'],
    ['Linkin Park', 'Linkin Park', 'rock', 'Rock Classics'],
    ['Green Day', 'Green Day', 'rock', 'Rock Classics'],
    ['Oasis', 'Oasis', 'rock', 'Rock Classics'],
    ['Arctic Monkeys', 'Arctic Monkeys', 'rock', 'Rock Classics'],
    ['Lana Del Rey', 'Lana Del Rey', 'indie', 'Indie / Alternative'],
    ['Tame Impala', 'Tame Impala', 'indie', 'Indie / Alternative'],
    ['The 1975', 'The 1975', 'indie', 'Indie / Alternative'],
    ['Morgan Wallen', 'Morgan Wallen', 'country', 'Country Hits'],
    ['Luke Combs', 'Luke Combs', 'country', 'Country Hits'],
  ],
  ja: [
    ['ONE OK ROCK', 'ONE OK ROCK', 'rock', 'J-Rock 日本搖滾'],
    ['BUMP OF CHICKEN', 'BUMP OF CHICKEN', 'rock', 'J-Rock 日本搖滾'],
    ['ASIAN KUNG-FU GENERATION', 'ASIAN KUNG-FU GENERATION', 'rock', 'J-Rock 日本搖滾'],
    ['Aimer', 'Aimer', 'anime', '日本動畫 (Anime Now)'],
    ['SPYAIR', 'SPYAIR', 'anime', '日本動畫 (Anime Now)'],
    ['KANA-BOON', 'KANA-BOON', 'anime', '日本動畫 (Anime Now)'],
    ['Creepy Nuts', 'Creepy Nuts', 'hiphop', '日本動畫 (Anime Now)'],
    ['Yorushika', 'ヨルシカ', 'indie', 'J-POP 抒情／治癒'],
    ['Tatsuro Yamashita', '山下達郎', 'citypop', 'City Pop 復古精選'],
    ['Mariya Takeuchi', '竹内まりや', 'citypop', 'City Pop 復古精選'],
    ['Miki Matsubara', '松原みき', 'citypop', 'City Pop 復古精選'],
    ['Mika Nakashima', '中島美嘉', 'ballad', 'J-POP 抒情／治癒'],
  ],
  ko: [
    ['aespa', 'aespa', 'pop', 'K-Pop 女團精選'],
    ['ILLIT', 'ILLIT', 'pop', 'K-Pop 女團精選'],
    ['(G)I-DLE', '(G)I-DLE', 'pop', 'K-Pop 女團精選'],
    ['ENHYPEN', 'ENHYPEN', 'pop', 'K-Pop 男團精選'],
    ['SHINee', 'SHINee', 'pop', 'K-Pop 男團精選'],
    ['DAY6', 'DAY6', 'rock', 'K-Pop 男團精選'],
    ['Jay Park', '박재범 (Jay Park)', 'hiphop', 'K-R&B / K-Hip-Hop'],
    ['ZICO', '지코 (ZICO)', 'hiphop', 'K-R&B / K-Hip-Hop'],
    ['HEIZE', '헤이즈 (Heize)', 'rnb', 'K-R&B / K-Hip-Hop'],
    ['Taeyeon', '태연 (Taeyeon)', 'ballad', 'K-Ballad 韓式抒情'],
    ['Gummy', '거미 (Gummy)', 'soundtrack', '韓劇OST'],
  ],
};

async function fetchMB(query, limit = 60) {
  const url = `https://musicbrainz.org/ws/2/recording/?query=${encodeURIComponent(query)}&limit=${limit}&fmt=json`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (r.ok) return r.json();
      if (r.status === 503 || r.status === 429) { await sleep(2200 * (attempt + 1)); continue; }
      return null;
    } catch { await sleep(1500); }
  }
  return null;
}

async function main() {
  const args = process.argv.slice(2);
  const only = args.includes('--lang') ? args[args.indexOf('--lang') + 1] : null;
  const perArtist = args.includes('--limit') ? +args[args.indexOf('--limit') + 1] : 22;

  let songs = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const seen = new Set(songs.map(s => `${s.language}|${s.title.toLowerCase()}|${s.artist.toLowerCase()}`));
  const seenTitle = new Set(songs.map(s => `${s.language}|${s.title.toLowerCase()}`));
  let nextId = Math.max(0, ...songs.map(s => s.id)) + 1;

  for (const [lang, list] of Object.entries(CATALOG)) {
    if (only && only !== lang) continue;
    for (const [queryArtist, displayArtist, genre, collection] of list) {
      const j = await fetchMB(`artist:"${queryArtist}"`, 60);
      await sleep(1150);
      if (!j || !Array.isArray(j.recordings)) { console.warn('skip', lang, queryArtist); continue; }
      let added = 0;
      for (const rec of j.recordings) {
        if (added >= perArtist) break;
        const title = String(rec.title || '').trim().replace(/\s+/g, ' ');
        if (!title || title.length > 60 || SKIP_TITLE.test(title)) continue;
        const year = +(rec['first-release-date'] || '').slice(0, 4);
        if (!year || year < 1990 || year > 2026) continue;
        const lt = title.toLowerCase();
        if (seenTitle.has(`${lang}|${lt}`)) continue;
        const key = `${lang}|${lt}|${displayArtist.toLowerCase()}`;
        if (seen.has(key)) continue;
        const ac = (rec['artist-credit'] || []).map(a => (a.name || '').toLowerCase()).join(' ');
        if (!ac.includes(queryArtist.toLowerCase().split(' ')[0])) continue;
        seen.add(key);
        seenTitle.add(`${lang}|${lt}`);
        songs.push({
          id: nextId++,
          title,
          artist: displayArtist,
          year,
          language: lang,
          tier: added < 5 ? 1 : added < 10 ? 2 : added < 16 ? 3 : 4,
          genre,
          collection,
          search: `${queryArtist} ${title}`,
        });
        added++;
      }
      console.log(lang, displayArtist, `[${genre}/${collection}]`, `+${added}`, 'total', songs.length);
      if (added > 0) fs.writeFileSync(FILE, JSON.stringify(songs, null, 1));
    }
  }
  console.log('done', songs.length);
}

main();
