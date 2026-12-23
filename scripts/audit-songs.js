'use strict';
/* 歌庫維護與校正檢查腳本
   用法：node scripts/audit-songs.js */
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const LANGS = ['en', 'yue', 'zh', 'ja', 'ko'];
const LIMIT_PER_LANG = 10000;
const HAS_JA = /[\u3040-\u30ff\u4e00-\u9faf]/;
const HAS_KO = /[\uac00-\ud7af]/;

const songs = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const byLang = Object.fromEntries(LANGS.map(l => [l, 0]));
const byTier = { 1: 0, 2: 0, 3: 0, 4: 0 };
const dupKeys = new Map();
const issues = {
  missingFields: [],
  badLang: [],
  badTier: [],
  badYear: [],
  duplicates: [],
  jaNoOriginal: [],
  koNoHangul: [],
};

for (const s of songs) {
  for (const k of ['id', 'title', 'artist', 'year', 'language', 'tier', 'genre', 'collection']) {
    if (s[k] === undefined || s[k] === null || s[k] === '') {
      issues.missingFields.push({ id: s.id, field: k, title: s.title });
    }
  }
  if (!LANGS.includes(s.language)) issues.badLang.push(s.id);
  else byLang[s.language]++;
  if (![1, 2, 3, 4].includes(+s.tier)) issues.badTier.push(s.id);
  else byTier[s.tier]++;
  if (+s.year < 1990 || +s.year > 2026) issues.badYear.push({ id: s.id, year: s.year });

  const key = `${s.language}|${String(s.title).trim().toLowerCase()}|${String(s.artist).trim().toLowerCase()}`;
  if (dupKeys.has(key)) issues.duplicates.push({ id: s.id, dupOf: dupKeys.get(key), title: s.title, artist: s.artist });
  else dupKeys.set(key, s.id);

  if (s.language === 'ja' && !HAS_JA.test(s.title) && !HAS_JA.test(s.artist)) {
    issues.jaNoOriginal.push({ id: s.id, artist: s.artist, title: s.title });
  }
  if (s.language === 'ko' && !HAS_KO.test(s.artist) && !HAS_KO.test(s.title)) {
    issues.koNoHangul.push({ id: s.id, artist: s.artist, title: s.title });
  }
}

console.log('=== 歌庫維護報告 ===');
console.log(`總數: ${songs.length}`);
console.log('各語言（上限 10,000）:', Object.fromEntries(LANGS.map(l => [l, `${byLang[l]}/${LIMIT_PER_LANG}`])));
console.log('難度 Tier 分佈:', byTier);
console.log('有記錄試聽來源 (previewSource):', songs.filter(s => s.previewSource).length);
console.log('檢查結果:');
for (const [k, list] of Object.entries(issues)) {
  console.log(`  - ${k}: ${list.length}`);
  if (list.length > 0 && list.length <= 5) console.log('   ', list);
}
if (LANGS.some(l => byLang[l] > LIMIT_PER_LANG)) {
  console.warn('WARNING: 有語言超過 10,000 首上限');
  process.exitCode = 1;
}
