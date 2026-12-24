#!/usr/bin/env node
'use strict';

/**
 * Automated Tier 1 (輕度) Quality Audit & Purification Script
 *
 * Scans all 5 isolated per-language catalogs (data/catalog/*.json) at once
 * for side tracks, feat./collab album cuts, promo/live/remix/inst/version tags,
 * duplicate normalized titles, and NBSP whitespace artifacts.
 *
 * Usage:
 *   node scripts/audit-tier1.js         # Audit report only (dry run)
 *   node scripts/audit-tier1.js --fix   # Demote flagged T1 tracks to T2 + clean NBSP + print summary
 */

const fs = require('fs');
const path = require('path');

const CAT_DIR = path.join(__dirname, '..', 'data', 'catalog');
const LANGS = ['yue', 'zh', 'en', 'ja', 'ko'];
const FIX = process.argv.includes('--fix');

const SIDE_TRACK_RE = new RegExp([
  '\\b(intro|outro|interlude|skit|prelude|prologue|epilogue|reprise|monologue)\\b',
  '\\b(demo|acoustic|live|remix|inst\\.|instrumental|karaoke|backing track|off vocal)\\b',
  '\\b(ver\\.?|version|edit|extended|deluxe|bonus|hidden|unplugged)\\b',
  '\\b(tv\\s*size|movie\\s*size|short\\s*ver|full\\s*ver|performance video|medley|mashup)\\b',
  '\\b(opening|ending|commentary|anniversary|concert|tour|session|radio edit)\\b',
  '\\(.*\\bsolo\\b.*\\)',
  '\\((japanese|english|korean|chinese|cantonese|mandarin|日本語|韓国語|中国語|広東語|国語|粵語|華語|國語)[^)]*\\)',
].join('|'), 'i');

const FEAT_RE = /\((feat|ft)\.?[^)]*\)|\b(feat|ft)\.\s/i;

// Small whitelist of universally iconic mega-hits
const KEEP_T1_WHITELIST = new Set([
  'despacito', 'uptown funk', 'closer', 'something just like this',
  'one dance', 'havana', 'senorita', 'señorita', 'lean on', 'see you again',
  'we found love', 'starboy', 'dark horse', 'cheap thrills', 'roar',
  'gangnam style', 'boy with luv', 'home sweet home',
  'stay', 'industry baby', 'good 4 u', 'levitating', 'sunflower',
  'timber', 'moves like jagger', 'payphone', 'empire state of mind',
  'love the way you lie', 'umbrella', 'bad blood', 'old town road',
  'no tears left to cry', 'california gurls', 'tik tok',
]);

function normTitle(s) {
  return String(s || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const stats = {};
let totalFlagged = 0;

for (const lang of LANGS) {
  const file = path.join(CAT_DIR, `${lang}.json`);
  const arr = JSON.parse(fs.readFileSync(file, 'utf8'));
  const t1 = arr.filter(x => x.tier === 1);
  const flagged = [];
  const seenKeys = new Set();
  let nbspCleaned = 0;

  for (const s of t1) {
    if (typeof s.title === 'string' && s.title.includes('\u00a0')) {
      if (FIX) s.title = s.title.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
      nbspCleaned++;
    }
    const baseTitle = normTitle(s.title).replace(/\s*\([^)]*\)\s*/g, '').trim();
    const isWhitelisted = KEEP_T1_WHITELIST.has(baseTitle);
    const key = `${String(s.artist || '').trim().toLowerCase()}::${baseTitle}`;

    let reason = null;
    if (seenKeys.has(key)) {
      reason = 'dup_title_same_artist';
    } else if (!isWhitelisted && SIDE_TRACK_RE.test(s.title || '')) {
      reason = 'side_track_tag';
    } else if (!isWhitelisted && FEAT_RE.test(s.title || '') && (s.popularity || 0) < 90) {
      reason = 'feat_side_track(<90)';
    } else if ((s.popularity || 0) < 85 && (lang === 'ko' || lang === 'ja')) {
      reason = `low_pop_${lang}(<85)`;
    }

    if (reason) {
      flagged.push({ id: s.id, artist: s.artist, title: s.title, pop: s.popularity, reason });
      if (FIX) s.tier = 2;
    } else {
      seenKeys.add(key);
    }
  }

  if (FIX) fs.writeFileSync(file, JSON.stringify(arr));
  const afterT1 = arr.filter(x => x.tier === 1).length;
  totalFlagged += flagged.length;
  stats[lang] = { beforeT1: t1.length, flagged: flagged.length, nbspCleaned, afterT1, sample: flagged.slice(0, 8) };
}

console.log(JSON.stringify({ mode: FIX ? 'FIX' : 'DRY_RUN', totalFlagged, stats }, null, 2));
