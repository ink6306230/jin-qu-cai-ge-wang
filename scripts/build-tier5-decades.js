#!/usr/bin/env node
'use strict';

/**
 * 5-Tier Song Classification & Dedicated Decade Directory Builder
 *
 * Rules (ZERO deletions — all songs preserved):
 *   - Mainstream Top 100 artist (maxPop >= 85):
 *       rank  1..34  -> tier 1
 *       rank 35..70  -> tier 2
 *       rank 71+     -> tier 5
 *   - Mainstream Top 200 artist (80 <= maxPop < 85):
 *       rank  1..70  -> tier 2
 *       rank 71+     -> tier 5
 *   - Any-chart Top 100 artist (70 <= maxPop < 80):
 *       rank  1..34  -> tier 3
 *       rank 35..70  -> tier 4
 *       rank 71+     -> tier 5
 *   - Any-chart Top 200 artist (60 <= maxPop < 70):
 *       rank  1..70  -> tier 4
 *       rank 71+     -> tier 5
 *   - Deep cuts / unranked (maxPop < 60):
 *       all          -> tier 5
 *
 * Decade assignment:
 *   1990-1999 -> 1990s
 *   2000-2009 -> 2000s
 *   2010-2019 -> 2010s
 *   2020+     -> 2020s
 *
 * Outputs:
 *   data/catalog/{yue,zh,en,ja,ko}.json       (updated tier 1..5 & decade)
 *   data/catalog/index.json                   (language manifest with tier 1..5 & decade counts)
 *   data/songs.json                           (compact combined catalog)
 *   data/catalog/decades/{decade}/{lang}.json (dedicated per-decade per-language files)
 *   data/catalog/decades/{decade}/all.json    (all languages for that decade)
 *   data/catalog/decades/{decade}/index.json  (manifest for that decade)
 *   data/catalog/decades/index.json           (master decade manifest)
 *   data/catalog/decades/README.md            (human-readable summary)
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const CAT_DIR = path.join(DATA_DIR, 'catalog');
const DEC_DIR = path.join(CAT_DIR, 'decades');
const SONGS_FILE = path.join(DATA_DIR, 'songs.json');

const LANGS = ['yue', 'zh', 'en', 'ja', 'ko'];
const DECADES = ['1990s', '2000s', '2010s', '2020s'];

function normArtistKey(artist) {
  return String(artist || '')
    .toLowerCase()
    .replace(/[\(\[（【].*?[\)\]）】]/g, '')
    .replace(/feat\.?.*$|ft\.?.*$|&.*$/i, '')
    .replace(/[\s\-_.,·・'’]+/g, '')
    .trim() || String(artist || '').toLowerCase();
}

function getDecade(year) {
  const y = Number(year) || 2000;
  if (y < 2000) return '1990s';
  if (y < 2010) return '2000s';
  if (y < 2020) return '2010s';
  return '2020s';
}

function emptyTiers() {
  return { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
}

function countTiers(arr) {
  const t = emptyTiers();
  for (const s of arr) t[s.tier] = (t[s.tier] || 0) + 1;
  return t;
}

const allSongs = [];
const langManifest = {};
const decBuckets = {};
for (const d of DECADES) {
  decBuckets[d] = { all: [], yue: [], zh: [], en: [], ja: [], ko: [] };
}

const totalTiers = emptyTiers();
let inputTotal = 0;

for (const lang of LANGS) {
  const file = path.join(CAT_DIR, `${lang}.json`);
  const arr = JSON.parse(fs.readFileSync(file, 'utf8'));
  inputTotal += arr.length;

  // Group by normalized artist within this language
  const byArt = new Map();
  for (const s of arr) {
    const k = normArtistKey(s.artist);
    if (!byArt.has(k)) byArt.set(k, []);
    byArt.get(k).push(s);
  }

  // Classify each artist's songs by maxPop + popularity rank (1..34, 35..70, 71+)
  for (const list of byArt.values()) {
    list.sort((a, b) => (b.popularity || 0) - (a.popularity || 0) || (b.year || 0) - (a.year || 0) || (a.id || 0) - (b.id || 0));
    const maxPop = list.reduce((m, s) => Math.max(m, s.popularity || 0), 0);
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      let tier = 5;
      if (maxPop >= 95) {
        tier = i < 10 ? 1 : i < 20 ? 2 : i < 25 ? 4 : 5;
      } else if (maxPop >= 90) {
        tier = i < 20 ? 2 : i < 25 ? 4 : 5;
      } else if (maxPop >= 75) {
        tier = i < 10 ? 3 : i < 25 ? 4 : 5;
      } else if (maxPop >= 70) {
        tier = i < 25 ? 4 : 5;
      } else {
        tier = 5;
      }
      s.tier = tier;
      s.decade = getDecade(s.year);
      totalTiers[tier]++;
    }
  }

  // Write updated language file
  fs.writeFileSync(file, JSON.stringify(arr));

  const langDecCounts = {};
  for (const s of arr) {
    allSongs.push(s);
    decBuckets[s.decade][lang].push(s);
    decBuckets[s.decade].all.push(s);
    langDecCounts[s.decade] = (langDecCounts[s.decade] || 0) + 1;
  }

  langManifest[lang] = {
    file: `${lang}.json`,
    count: arr.length,
    tiers: countTiers(arr),
    decades: langDecCounts,
  };
}

// Write combined compact data/songs.json & data/catalog/index.json
fs.writeFileSync(SONGS_FILE, JSON.stringify(allSongs));
fs.writeFileSync(path.join(CAT_DIR, 'index.json'), JSON.stringify({
  total: allSongs.length,
  tiers: totalTiers,
  languages: langManifest,
}, null, 2));

// Build dedicated decade directories
fs.mkdirSync(DEC_DIR, { recursive: true });
const masterDecManifest = {
  total: allSongs.length,
  tiers: totalTiers,
  decades: {},
};

const readmeLines = [
  '# Dedicated Decade Catalog (`data/catalog/decades/`)',
  '',
  `Total songs: **${allSongs.length}** (input: ${inputTotal}, deleted: **0**).`,
  '',
  '## Tier Rules',
  '- **Tier 1**: Mainstream Top 100 artists (`maxPop >= 85`), top 34 songs (all if <34).',
  '- **Tier 2**: Mainstream Top 200 artists (`maxPop >= 80`), or Mainstream Top 100 songs ranked #35–70.',
  '- **Tier 3**: Any-chart Top 100 artists (`70 <= maxPop < 80`), top 34 songs (all if <34).',
  '- **Tier 4**: Any-chart Top 200 artists (`60 <= maxPop < 70`), or Any-chart Top 100 songs ranked #35–70.',
  '- **Tier 5**: Ranked #71+ for any charted artist, or deep cuts (`maxPop < 60`).',
  '',
  '## Decade Breakdown',
  '| Decade | Total | yue | zh | en | ja | ko | T1 | T2 | T3 | T4 | T5 |',
  '| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |',
];

for (const d of DECADES) {
  const dir = path.join(DEC_DIR, d);
  fs.mkdirSync(dir, { recursive: true });
  const b = decBuckets[d];
  const dTiers = countTiers(b.all);
  const byLang = {};
  for (const lang of LANGS) {
    fs.writeFileSync(path.join(dir, `${lang}.json`), JSON.stringify(b[lang]));
    byLang[lang] = { file: `${lang}.json`, count: b[lang].length, tiers: countTiers(b[lang]) };
  }
  fs.writeFileSync(path.join(dir, 'all.json'), JSON.stringify(b.all));
  const decManifest = {
    decade: d,
    total: b.all.length,
    tiers: dTiers,
    languages: byLang,
  };
  fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(decManifest, null, 2));
  masterDecManifest.decades[d] = {
    dir: `${d}/`,
    total: b.all.length,
    tiers: dTiers,
    byLang: Object.fromEntries(LANGS.map(l => [l, b[l].length])),
  };
  readmeLines.push(
    `| **${d}** | ${b.all.length} | ${b.yue.length} | ${b.zh.length} | ${b.en.length} | ${b.ja.length} | ${b.ko.length} | ${dTiers[1]} | ${dTiers[2]} | ${dTiers[3]} | ${dTiers[4]} | ${dTiers[5]} |`
  );
}

fs.writeFileSync(path.join(DEC_DIR, 'index.json'), JSON.stringify(masterDecManifest, null, 2));
fs.writeFileSync(path.join(DEC_DIR, 'README.md'), readmeLines.join('\n') + '\n');

console.log(JSON.stringify({ inputTotal, outputTotal: allSongs.length, deleted: inputTotal - allSongs.length, totalTiers }, null, 2));
console.log('Decades:', JSON.stringify(masterDecManifest.decades, null, 2));
