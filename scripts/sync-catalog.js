#!/usr/bin/env node
'use strict';

/**
 * Isolated Per-Language Catalog Sync & Audit Script
 *
 * Splits/syncs the song catalog into 5 strictly isolated language files:
 *   data/catalog/yue.json  (Cantonese)
 *   data/catalog/zh.json   (Mandarin)
 *   data/catalog/en.json   (English)
 *   data/catalog/ja.json   (Japanese / J-POP)
 *   data/catalog/ko.json   (Korean / K-POP)
 *   data/catalog/index.json (manifest: counts & tier distribution)
 *
 * Usage:
 *   node scripts/sync-catalog.js            # Read data/songs.json -> clean -> write data/catalog/*.json & sync data/songs.json
 *   node scripts/sync-catalog.js --from-dir # Read data/catalog/*.json -> validate -> rebuild data/songs.json & index.json
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const SONGS_FILE = path.join(DATA_DIR, 'songs.json');
const CAT_DIR = path.join(DATA_DIR, 'catalog');
const LANGS = ['yue', 'zh', 'en', 'ja', 'ko'];

const HAS_KANA = /[\u3040-\u30fa\u30fc-\u30ff]/; // Excludes middle dot ・ (U+30FB)
const HAS_HANGUL = /[\uac00-\ud7af]/;
const HAS_ANY_CJK = /[\u3040-\u30fa\u30fc-\u30ff\u4e00-\u9faf\uac00-\ud7af]/;

const DROP_IDS = new Set([
  1781,  // 방탄소년단 (BTS) - Japan Debut 1 Year Anniversary Event
  16092, // 원더걸스 (Wonder Girls) - 2 Different Tears (Backing Track)
  // Duplicate 25th Anniversary promo tracks
  14618, 14634, 16720, 16758, 16860, 16980, 17243, 17789, 18538, 18569, 18674, 18703,
]);

const FROM_DIR = process.argv.includes('--from-dir');

function loadInput() {
  if (FROM_DIR && fs.existsSync(CAT_DIR)) {
    const all = [];
    for (const lang of LANGS) {
      const f = path.join(CAT_DIR, `${lang}.json`);
      if (!fs.existsSync(f)) continue;
      const list = JSON.parse(fs.readFileSync(f, 'utf8'));
      for (const s of list) {
        s.language = lang; // File directory strictly owns language tag
        all.push(s);
      }
    }
    return all;
  }
  return JSON.parse(fs.readFileSync(SONGS_FILE, 'utf8'));
}

function main() {
  let songs = loadInput();
  let droppedJunk = 0;
  let movedKoToJa = 0;
  let droppedDupes = 0;

  // 1. Remove known junk / promo / backing tracks
  songs = songs.filter(s => {
    if (DROP_IDS.has(s.id)) {
      droppedJunk++;
      return false;
    }
    return true;
  });

  // 2. Enforce strict language isolation
  for (const s of songs) {
    const t = String(s.title || '');
    // Japanese-language songs by K-pop artists belong in ja catalog
    if (s.language === 'ko' && HAS_KANA.test(t) && !HAS_HANGUL.test(t)) {
      s.language = 'ja';
      movedKoToJa++;
    }
  }

  // 3. Deduplicate exact (language, lower(artist), lower(title)) preferring pinned itunesTrackId & higher popularity
  const seen = new Map();
  const clean = [];
  for (const s of songs) {
    const key = `${s.language}|${String(s.artist || '').toLowerCase().trim()}|${String(s.title || '').toLowerCase().trim()}`;
    if (seen.has(key)) {
      const idx = seen.get(key);
      const prev = clean[idx];
      const prevScore = (prev.itunesTrackId ? 100 : 0) + (prev.popularity || 0);
      const curScore = (s.itunesTrackId ? 100 : 0) + (s.popularity || 0);
      if (curScore > prevScore) clean[idx] = s;
      droppedDupes++;
    } else {
      seen.set(key, clean.length);
      clean.push(s);
    }
  }

  // 4. Audit checks
  const warnings = [];
  for (const s of clean) {
    const t = String(s.title || '');
    if (s.language === 'en' && HAS_ANY_CJK.test(t)) warnings.push(`en-CJK: ${s.id} ${s.artist} - ${t}`);
    if ((s.language === 'yue' || s.language === 'zh') && (HAS_KANA.test(t) || HAS_HANGUL.test(t))) {
      warnings.push(`${s.language}-KanaHangul: ${s.id} ${s.artist} - ${t}`);
    }
    if (s.language === 'ko' && HAS_KANA.test(t)) warnings.push(`ko-Kana: ${s.id} ${s.artist} - ${t}`);
    if (s.language === 'ja' && HAS_HANGUL.test(t)) warnings.push(`ja-Hangul: ${s.id} ${s.artist} - ${t}`);
  }

  // 5. Write isolated per-language catalog files
  fs.mkdirSync(CAT_DIR, { recursive: true });
  const manifest = {
    updatedAt: new Date().toISOString(),
    total: clean.length,
    languages: {},
  };

  for (const lang of LANGS) {
    const list = clean.filter(s => s.language === lang).sort((a, b) => a.id - b.id);
    fs.writeFileSync(path.join(CAT_DIR, `${lang}.json`), JSON.stringify(list));
    const tiers = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const s of list) tiers[s.tier] = (tiers[s.tier] || 0) + 1;
    manifest.languages[lang] = {
      file: `${lang}.json`,
      count: list.length,
      tiers,
    };
  }
  fs.writeFileSync(path.join(CAT_DIR, 'index.json'), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(SONGS_FILE, JSON.stringify(clean));

  console.log({
    droppedJunk,
    movedKoToJa,
    droppedDupes,
    total: clean.length,
    warnings: warnings.length,
  });
  if (warnings.length) console.log('Warnings:', warnings.slice(0, 10));
  console.log('Manifest:', manifest.languages);
}

main();
