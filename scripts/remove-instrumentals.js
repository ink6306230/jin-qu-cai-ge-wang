const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const songs = JSON.parse(fs.readFileSync(FILE, 'utf8'));

const REMOVE_IDS = new Set([
  // Explicit (inst.) / [inst] / -inst- / instrumental / solo / meditation / drum loops / beats
  224,   // Constellations - Beyond (Meditation)
  1824,  // 아이유 (IU) - 좋은 날 (inst.)
  1876,  // 다비치 (DAVICHI) - All of My Love (Inst.)
  1880,  // 다비치 (DAVICHI) - 움직이지마 (inst.)
  1882,  // 다비치 (DAVICHI) - Falling In Love (Inst.)
  1883,  // 다비치 (DAVICHI) - Looking at the Photo (Inst.)
  2155,  // 瘦子E.SO - Orgel
  2160,  // 瘦子E.SO - Black Ocean (inst.)
  2167,  // 瘦子E.SO - Perfect Crime (inst.)
  2170,  // 瘦子E.SO - Dope (inst.)
  2172,  // 瘦子E.SO - Numb (inst.)
  2479,  // Green Day - Burnout (Player Piano Roll)
  2696,  // SPYAIR - 現状ディストラクション [inst]
  2699,  // SPYAIR - Radio (inst.)
  2808,  // aespa - We Go (inst.)
  2847,  // ENHYPEN - Billy Poco (inst.)
  2891,  // DAY6 - Shoot Me (inst.)
  2947,  // 지코 (ZICO) - Well Done (Inst.)
  3714,  // The Weeknd - Love (piano)
  4332,  // Queen - Guitar Solo
  4533,  // Radiohead - < Tape Blip: Drum Loop >
  4545,  // Radiohead - Piano 5ths {Part 1}
  4600,  // Kanye West - Beat 04
  4608,  // Kanye West - Beat 07
  5327,  // 嵐 - Tears of Arethusa: Prelude
  5895,  // 슈퍼주니어 (Super Junior) - Make You Smile (-inst-)
  6028,  // NCT 127 - 서곡 (序曲; Prelude)
  6095,  // ATEEZ - Wave (Overture)
  6097,  // ATEEZ - Precious (Overture)
  9322,  // Muse - Piano Thing
  9448,  // Radiohead - My New Clothes {MD112 Guitar Riff}
  9500,  // Radiohead - The Loop
  9511,  // Radiohead - Loop 3
  11766, // 슈퍼주니어 (Super Junior) - On and On -inst-
  11847, // 슈퍼주니어 (Super Junior) - Black suit -inst-
  12471, // 거미 (Gummy) - 너를 사랑해 (Piano Eco Bridge)
  // Bogus 久石譲 generic "主题曲" entries
  6357,
  6412,
  12750,
]);

const removed = [];
const kept = [];

for (const s of songs) {
  let reason = null;

  if (REMOVE_IDS.has(s.id)) {
    reason = 'explicit instrumental / loop / interlude';
  } else if (s.artist === 'Ghibli') {
    reason = 'non-Studio-Ghibli artist "Ghibli"';
  } else if (s.artist === 'All That Jazz' && s.collection === '動漫歌曲') {
    reason = 'instrumental jazz Ghibli cover';
  } else if (s.artist === 'Aura Bora' && s.collection === '動漫歌曲') {
    reason = 'ambient Ghibli-titled track';
  } else if (s.collection === 'Jazz Essentials') {
    reason = 'instrumental jazz collection';
  } else if (
    s.collection === 'Movie Soundtracks' &&
    /movie\s*(cop\s*)?soundtrack|soundtrack\s*(without|theme|for)|main\s*title|end\s*credits|score\s*suite/i.test(s.title)
  ) {
    reason = 'movie soundtrack query pollution / instrumental title';
  } else if (s.artist === 'Hans Zimmer' && s.id === 6578) {
    reason = 'generic movie soundtrack title';
  }

  if (reason) {
    removed.push({ id: s.id, lang: s.language, col: s.collection, artist: s.artist, title: s.title, reason });
  } else {
    kept.push(s);
  }
}

fs.writeFileSync(FILE, JSON.stringify(kept, null, 2) + '\n', 'utf8');

console.log(`Before: ${songs.length}, Removed: ${removed.length}, After: ${kept.length}`);
const byReason = {};
for (const r of removed) byReason[r.reason] = (byReason[r.reason] || 0) + 1;
console.log('Removed by reason:', byReason);

// Check collection counts
const byLang = {};
for (const s of kept) {
  byLang[s.language] = byLang[s.language] || {};
  byLang[s.language][s.collection] = (byLang[s.language][s.collection] || 0) + 1;
}
const under10 = [];
for (const [lang, cols] of Object.entries(byLang)) {
  for (const [col, count] of Object.entries(cols)) {
    if (count < 10) under10.push(`${lang} | ${col} (${count})`);
  }
}
console.log('Collections under 10 songs:', under10.length ? under10 : 'NONE');
