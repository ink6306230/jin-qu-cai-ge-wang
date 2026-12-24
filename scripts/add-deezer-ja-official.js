#!/usr/bin/env node
'use strict';

/**
 * 1. Add verified official Japanese kana/kanji titles corresponding to
 *    Deezer top-track romaji entries (zero duplicates, zero deletions).
 *    If the song already exists under its official Japanese title, boost
 *    its popularity to match Deezer rank when higher.
 * 2. Strip stray Simplified Chinese parenthesized translations or anime/drama
 *    theme annotations from newly added QQ Music ja/ko tracks.
 */

const fs = require('fs');
const path = require('path');

const CAT_DIR = path.join(__dirname, '..', 'data', 'catalog');

function normKey(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[\(\[（【].*?[\)\]）】]/g, '')
    .replace(/feat\.?.*$|ft\.?.*$|&.*$/i, '')
    .replace(/[\s\-_.,·・'’!?:;\/]+/g, '')
    .trim();
}

function getDecade(year) {
  const y = Number(year) || 2024;
  if (y < 2000) return '1990s';
  if (y < 2010) return '2000s';
  if (y < 2020) return '2010s';
  return '2020s';
}

// Verified official Japanese titles mapped from Deezer top-track romaji hits
const VERIFIED_JA = [
  // Mrs. GREEN APPLE
  ['Mrs. GREEN APPLE', 'インフェルノ', 2019, 90],
  ['Mrs. GREEN APPLE', 'ライラック', 2024, 86],
  ['Mrs. GREEN APPLE', 'ダンスホール', 2022, 82],
  ['Mrs. GREEN APPLE', 'アポロドロス', 2024, 78],
  ['Mrs. GREEN APPLE', '点描の唄', 2018, 86],
  ['Mrs. GREEN APPLE', '春愁', 2018, 78],
  // Vaundy
  ['Vaundy', '踊り子', 2021, 90],
  ['Vaundy', '再会', 2025, 86],
  ['Vaundy', '不可幸力', 2020, 82],
  ['Vaundy', '東京フラッシュ', 2019, 86],
  ['Vaundy', '怪獣の花唄', 2020, 93],
  ['Vaundy', '呼び声', 2025, 82],
  // Creepy Nuts
  ['Creepy Nuts', 'オトノケ', 2024, 93],
  ['Creepy Nuts', '堕天', 2022, 86],
  ['Creepy Nuts', 'よふかしのうた', 2019, 82],
  ['Creepy Nuts', 'ちゅだい', 2025, 82],
  // Ado
  ['Ado', 'うっせぇわ', 2020, 93],
  ['Ado', '愛して愛して愛して', 2023, 86],
  ['Ado', '唱', 2023, 93],
  ['Ado', 'アイ・アイ・ア', 2026, 86],
  ['Ado', '新時代', 2022, 90],
  ['Ado', '逆光', 2022, 86],
  // 藤井風
  ['藤井風', '死ぬのがいいわ', 2020, 93],
  ['藤井風', 'まつり', 2022, 86],
  ['藤井風', 'きらり', 2021, 86],
  ['藤井風', '花', 2023, 86],
  ['藤井風', '満ちてゆく', 2024, 86],
  ['藤井風', 'ガーデン', 2022, 82],
  // 米津玄師
  ['米津玄師', 'ピースサイン', 2017, 90],
  ['米津玄師', '地球儀', 2023, 86],
  ['米津玄師', 'さよーならまたいつか！', 2024, 86],
];

function cleanQQAnnotation(title) {
  let t = String(title || '');
  // Remove full-width theme-song annotations like （『仮面ライダーマイス』主題歌）
  t = t.replace(/\s*（[^）]*(?:主題歌|テーマソング|挿入歌|オープニング|エンディング|テーマ|OP|ED|主題曲|插曲)[^）]*）/gi, '');
  // Remove parenthesized Simplified Chinese translations at the end of ja/ko songs
  t = t.replace(/\s*\([^)]*[\u4e00-\u9faf][^)]*\)\s*$/g, (m) => {
    // Only strip if it looks like a pure trailing translation (no kana/hangul inside)
    if (/[\u3040-\u30ff\uac00-\ud7af]/.test(m)) return m;
    return '';
  });
  return t.trim();
}

function main() {
  const langs = ['yue', 'zh', 'en', 'ja', 'ko'];
  let maxId = 0;
  const cats = {};
  for (const l of langs) {
    cats[l] = JSON.parse(fs.readFileSync(path.join(CAT_DIR, `${l}.json`), 'utf8'));
    for (const s of cats[l]) if ((s.id || 0) > maxId) maxId = s.id;
  }

  const ja = cats.ja;
  const byKey = new Map();
  for (const s of ja) {
    byKey.set(`${normKey(s.artist)}:${normKey(s.title)}`, s);
  }

  let added = 0;
  let boosted = 0;
  const addedList = [];
  for (const [artist, title, year, pop] of VERIFIED_JA) {
    const k = `${normKey(artist)}:${normKey(title)}`;
    const existing = byKey.get(k);
    if (existing) {
      if ((existing.popularity || 0) < pop) {
        existing.popularity = pop;
        boosted++;
      }
      continue;
    }
    maxId++;
    const rec = {
      id: maxId,
      title,
      artist,
      year,
      language: 'ja',
      tier: 2,
      genre: 'pop',
      collection: 'all',
      search: `${artist} ${title}`,
      previewSource: 'Deezer',
      popularity: pop,
      decade: getDecade(year),
    };
    ja.push(rec);
    byKey.set(k, rec);
    added++;
    addedList.push(`${artist} - ${title} (${year}, pop:${pop})`);
  }

  // Clean stray parenthesized annotations on newly added QQ Music ja/ko tracks
  let cleaned = 0;
  for (const l of ['ja', 'ko']) {
    for (const s of cats[l]) {
      if (s.previewSource !== 'QQ Music') continue;
      const nt = cleanQQAnnotation(s.title);
      if (nt && nt !== s.title) {
        s.title = nt;
        s.search = `${s.artist} ${nt}`;
        cleaned++;
      }
    }
  }

  for (const l of ['ja', 'ko']) {
    fs.writeFileSync(path.join(CAT_DIR, `${l}.json`), JSON.stringify(cats[l]));
  }
  console.log({ added, boosted, cleaned });
  if (addedList.length) console.log('Added:', addedList.join(' | '));
}

main();
