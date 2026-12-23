'use strict';
/* 整合完曲庫後執行：
   1. 壓縮寫入精簡版 data/songs.json（移除多餘空白，冷啟動讀取與 JSON.parse 更快）
   2. 預先計算並寫入 data/catalog-meta.json（各語言曲數、主題合集清單、可用風格清單、Tier 分佈），
      讓 /api/stats 直接回傳預建索引，免除每次請求重掃全庫！ */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const SONGS_FILE = path.join(DATA_DIR, 'songs.json');
const META_FILE = path.join(DATA_DIR, 'catalog-meta.json');
const LANGS = ['yue', 'zh', 'en', 'ja', 'ko'];

const beforeSize = fs.statSync(SONGS_FILE).size;
const songs = JSON.parse(fs.readFileSync(SONGS_FILE, 'utf8'));

// Compact write (minified JSON)
const compact = JSON.stringify(songs);
fs.writeFileSync(SONGS_FILE, compact, 'utf8');
const afterSize = Buffer.byteLength(compact, 'utf8');

// Precompute catalog metadata list for instant /api/stats
const byLanguage = {};
const collections = {};
const genresByLanguage = {};
const byTier = { 1: 0, 2: 0, 3: 0, 4: 0 };
let previewTracked = 0;

for (const l of LANGS) {
  byLanguage[l] = 0;
  collections[l] = [];
  genresByLanguage[l] = {};
}

const colSets = Object.fromEntries(LANGS.map(l => [l, new Set()]));

for (const s of songs) {
  if (s.previewSource) previewTracked++;
  if (byTier[s.tier] !== undefined) byTier[s.tier]++;
  if (!LANGS.includes(s.language)) continue;
  byLanguage[s.language]++;
  if (s.collection) colSets[s.language].add(s.collection);
  if (s.genre) {
    genresByLanguage[s.language][s.genre] = (genresByLanguage[s.language][s.genre] || 0) + 1;
  }
}

for (const l of LANGS) {
  collections[l] = [...colSets[l]];
  genresByLanguage[l] = Object.entries(genresByLanguage[l])
    .filter(([, c]) => c >= 5)
    .map(([g]) => g);
}

const meta = {
  total: songs.length,
  previewTracked,
  byLanguage,
  byTier,
  collections,
  genresByLanguage,
  builtAt: new Date().toISOString(),
};

fs.writeFileSync(META_FILE, JSON.stringify(meta), 'utf8');

console.log(`Built compact songs.json: ${(beforeSize / 1024 / 1024).toFixed(2)} MB -> ${(afterSize / 1024 / 1024).toFixed(2)} MB (${Math.round((1 - afterSize / beforeSize) * 100)}% smaller)`);
console.log(`Wrote data/catalog-meta.json: total=${meta.total}, previewTracked=${meta.previewTracked}`);
