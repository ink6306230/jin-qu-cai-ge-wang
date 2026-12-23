const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const songs = JSON.parse(fs.readFileSync(FILE, 'utf8'));

const COLLECTION_MERGES = {
  ja: {
    '日本動畫': '動漫歌曲',
    '日本動畫 (Anime Now)': '動漫歌曲',
    'J-POP Hits': 'J-POP Hits 熱播',
    '日本樂隊': 'J-Rock 日本搖滾',
  },
  ko: {
    '男團': 'K-Pop 男團精選',
    '抒情歌手': 'K-Ballad 韓式抒情',
    'K-POP Hits': 'K-Pop Daebak 熱播',
  },
  zh: {
    '動畫音樂': 'Mandopop Hits 流行熱播',
  },
  en: {
    'Dance Party': 'Electronic / Dance',
    'Pop Hits': "Today's Top Hits",
  },
};

const REMOVE_IDS = new Set([
  // Non-song behind-the-scenes / short anime monologue entries
  2684, // Aimer - 短編アニメ「夜の国」第3夜 -4時の手紙-
  2735, // Creepy Nuts - TVアニメ「よふかしのうた」アフレコ密着ムービー
  // Concert interlude skits (Koda Kumi)
  10457, // ～OPENING MOVIE～
  10513, // <OPENING MOVIE>
  10494, // - Dance part -
  10529, // -Dance Part-
  10509, // Band Part
  10542, // - BAND part -
  // Duplicate Romanized/punctuation variants in J-POP Hits / 熱播
  1380,  // Kenshi Yonezu - Uchiagehanabi (duplicate of 1377 DAOKO×米津玄師)
  10430, // 安室奈美恵 - Baby Don' t Cry (duplicate of 10420)
  10429, // 安室奈美恵 - Don' t wanna cry (duplicate of 10442)
]);

// Add polluted "Anime Opening" / "Anime" keyword-scrape IDs
for (let id = 6745; id <= 6764; id++) REMOVE_IDS.add(id);
REMOVE_IDS.add(6778);
REMOVE_IDS.add(6779);

// Add polluted "Anime Ending" / Italian "anime" (souls) / meme-track scrape IDs
for (let id = 13253; id <= 13255; id++) REMOVE_IDS.add(id);
for (let id = 13267; id <= 13346; id++) REMOVE_IDS.add(id);

const removed = [];
const renamed = {};

const cleaned = [];
for (const s of songs) {
  let dropReason = null;

  if (REMOVE_IDS.has(s.id)) {
    dropReason = 'polluted/duplicate id';
  } else if (
    s.language === 'ja' &&
    s.collection === 'J-POP Hits' &&
    s.title.trim().toLowerCase() === 'zard' &&
    !/zard/i.test(s.artist)
  ) {
    dropReason = 'non-ZARD title match';
  } else if (
    s.language === 'en' &&
    s.collection === 'Electronic / Dance' &&
    /electronic\s*dance|dance\s*hit/i.test(s.title)
  ) {
    dropReason = 'electronic dance query match';
  } else if (
    s.language === 'en' &&
    s.collection === 'Country Hits' &&
    /country\s*hit/i.test(s.title)
  ) {
    dropReason = 'country hit query match';
  } else if (
    s.language === 'en' &&
    s.collection === 'Pop Hits' &&
    s.id >= 1161 && s.id <= 1171 &&
    /queen/i.test(s.title) &&
    !/queen/i.test(s.artist)
  ) {
    dropReason = 'non-Queen title match';
  }

  if (dropReason) {
    removed.push({ id: s.id, lang: s.language, col: s.collection, artist: s.artist, title: s.title, reason: dropReason });
    continue;
  }

  const mergeMap = COLLECTION_MERGES[s.language];
  if (mergeMap && mergeMap[s.collection]) {
    const key = `${s.language}: ${s.collection} -> ${mergeMap[s.collection]}`;
    renamed[key] = (renamed[key] || 0) + 1;
    s.collection = mergeMap[s.collection];
  }

  cleaned.push(s);
}

fs.writeFileSync(FILE, JSON.stringify(cleaned, null, 2) + '\n', 'utf8');

console.log(`Before: ${songs.length}, Removed: ${removed.length}, After: ${cleaned.length}`);
console.log('\nRemoved by reason:');
const byReason = {};
for (const r of removed) byReason[r.reason] = (byReason[r.reason] || 0) + 1;
console.log(byReason);

console.log('\nCollection merges:');
for (const [k, v] of Object.entries(renamed)) console.log(`  ${k} (${v})`);

console.log('\nFinal collection counts by language:');
const byLang = {};
for (const s of cleaned) {
  byLang[s.language] = byLang[s.language] || {};
  byLang[s.language][s.collection] = (byLang[s.language][s.collection] || 0) + 1;
}
const under10 = [];
for (const [lang, cols] of Object.entries(byLang)) {
  console.log(`\n[${lang}]`);
  for (const [col, count] of Object.entries(cols).sort((a, b) => b[1] - a[1])) {
    const t1 = cleaned.filter(x => x.language === lang && x.collection === col && x.tier === 1).length;
    console.log(`  ${col}: ${count} (tier1: ${t1})`);
    if (count < 10) under10.push(`${lang} | ${col} (${count})`);
  }
}
console.log('\nCollections under 10 songs:', under10.length ? under10 : 'NONE');
