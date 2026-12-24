#!/usr/bin/env node
'use strict';

/**
 * Build the dedicated Guess-Artist (估歌手) catalog under data/catalog/guess-artist/.
 *
 * Completely independent of 估歌名's maxPop 95/90/75/70 cutoffs.
 * Prioritizes DISTINCT ARTIST COUNT per tier using rank-based artist tiers:
 *   - Mainstream Top 100 artists (artist rank 1..100 in language):
 *       song rank 1..34  -> Tier 1
 *       song rank 35..70 -> Tier 2
 *       song rank 71+    -> Tier 5
 *   - Mainstream Top 101..200 artists (artist rank 101..200):
 *       song rank 1..70  -> Tier 2
 *       song rank 71+    -> Tier 5
 *   - Any-chart Top 100 artists (artist rank 201..300):
 *       song rank 1..34  -> Tier 3
 *       song rank 35..70 -> Tier 4
 *       song rank 71+    -> Tier 5
 *   - Any-chart Top 101..200 artists (artist rank 301..400):
 *       song rank 1..70  -> Tier 4
 *       song rank 71+    -> Tier 5
 *   - Deeper artists (artist rank 401+):
 *       all tracks       -> Tier 5
 *
 * Cover tracks are excluded (original artist vocals only).
 * Existing expanded artists in data/catalog/guess-artist/<lang>.json are preserved (zero deletions).
 */

const fs = require('fs');
const path = require('path');

const CAT_DIR = path.join(__dirname, '..', 'data', 'catalog');
const OUT_DIR = path.join(CAT_DIR, 'guess-artist');
const LANGS = ['yue', 'zh', 'en', 'ja', 'ko'];

const COVER_TRACK_RE = /(?:\bcover\s*(?:ver(?:sion)?|song|by)|\(cover\)|\[cover\]|翻唱|致敬|tribute|\bremake\b|originally\s+by|made\s+famous\s+by|in\s+the\s+style\s+of|原唱\s*[:：]|滾石撞樂隊|40團拚經典)/i;

function normArtist(a) {
  return String(a || '')
    .toLowerCase()
    .replace(/[\(\[（【].*?[\)\]）】]/g, '')
    .replace(/[\s\-_.,·・'’]+/g, '')
    .trim() || String(a || '').toLowerCase();
}

function normTitle(t) {
  return String(t || '')
    .toLowerCase()
    .replace(/[\(\[（【].*?[\)\]）】]/g, '')
    .replace(/[\s\-_.,·・'’"!?！？:：\/]+/g, '')
    .trim();
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const summary = {
    generatedAt: new Date().toISOString(),
    rules: {
      description: 'Dedicated Guess-Artist 5-tier artist-rank system (independent of 估歌名 maxPop cutoffs)',
      tier1: 'Mainstream Top 100 artists: songs 1-34',
      tier2: 'Mainstream Top 100 songs 35-70 + Mainstream Top 101-200 songs 1-70',
      tier3: 'Any-chart Top 100 (rank 201-300) artists: songs 1-34',
      tier4: 'Any-chart Top 100 songs 35-70 + Any-chart Top 101-200 (rank 301-400) songs 1-70',
      tier5: 'Songs 71+ of any ranked artist + rank 401+ deep artists',
    },
    totals: { artists: 0, tracks: 0, tiers: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
    byLanguage: {},
  };

  for (const lang of LANGS) {
    const mainArr = JSON.parse(fs.readFileSync(path.join(CAT_DIR, `${lang}.json`), 'utf8'));
    const outFile = path.join(OUT_DIR, `${lang}.json`);
    const prevExtra = fs.existsSync(outFile)
      ? JSON.parse(fs.readFileSync(outFile, 'utf8')).filter(s => (s.id || 0) >= 2000000)
      : [];

    const byArtist = new Map();
    const ingest = (s) => {
      if (COVER_TRACK_RE.test((s.title || '') + ' ' + (s.artist || ''))) return;
      const ak = normArtist(s.artist);
      if (!ak) return;
      if (!byArtist.has(ak)) {
        byArtist.set(ak, { name: s.artist, maxPop: 0, tracks: [], seenTitles: new Set() });
      }
      const rec = byArtist.get(ak);
      const tk = normTitle(s.title);
      if (!tk || rec.seenTitles.has(tk)) return;
      rec.seenTitles.add(tk);
      if ((s.popularity || 0) > rec.maxPop) rec.maxPop = s.popularity || 0;
      rec.tracks.push({
        id: s.id,
        title: s.title,
        artist: rec.name,
        year: s.year || 2020,
        language: lang,
        genre: s.genre || 'pop',
        collection: s.collection || 'all',
        search: s.search || `${rec.name} ${s.title}`,
        previewSource: s.previewSource || 'Apple Music',
        ...(s.itunesTrackId ? { itunesTrackId: s.itunesTrackId } : {}),
        ...(s.trackUrl ? { trackUrl: s.trackUrl } : {}),
        popularity: s.popularity || 50,
        decade: s.decade || (s.year < 2000 ? '1990s' : s.year < 2010 ? '2000s' : s.year < 2020 ? '2010s' : '2020s'),
      });
    };

    for (const s of mainArr) ingest(s);
    for (const s of prevExtra) ingest(s);

    // Rank artists in this language by maxPop desc, then track count desc
    const rankedArtists = [...byArtist.values()].sort(
      (a, b) => b.maxPop - a.maxPop || b.tracks.length - a.tracks.length || a.name.localeCompare(b.name)
    );

    const outTracks = [];
    const tierCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const tierArtists = { 1: new Set(), 2: new Set(), 3: new Set(), 4: new Set(), 5: new Set() };

    const totalA = rankedArtists.length;
    const b1 = Math.min(100, Math.round(totalA * 0.28));
    const b2 = Math.min(200, Math.round(totalA * 0.56));
    const b3 = Math.min(300, Math.round(totalA * 0.80));
    const b4 = Math.min(400, totalA);

    rankedArtists.forEach((rec, artistIdx) => {
      // Sort artist's songs by popularity desc -> year desc
      rec.tracks.sort((a, b) => (b.popularity || 0) - (a.popularity || 0) || (b.year || 0) - (a.year || 0));
      rec.tracks.forEach((t, songIdx) => {
        let tier;
        if (artistIdx < b1) {
          // Mainstream Top 100 artists
          tier = songIdx < 34 ? 1 : songIdx < 70 ? 2 : 5;
        } else if (artistIdx < b2) {
          // Mainstream Top 101..200 artists
          tier = songIdx < 70 ? 2 : 5;
        } else if (artistIdx < b3) {
          // Any-chart Top 100 artists
          tier = songIdx < 34 ? 3 : songIdx < 70 ? 4 : 5;
        } else if (artistIdx < b4) {
          // Any-chart Top 101..200 artists
          tier = songIdx < 70 ? 4 : 5;
        } else {
          tier = 5;
        }
        t.tier = tier;
        t.artistRank = artistIdx + 1;
        outTracks.push(t);
        tierCounts[tier]++;
        tierArtists[tier].add(rec.name);
        summary.totals.tiers[tier]++;
      });
    });

    fs.writeFileSync(outFile, JSON.stringify(outTracks));
    summary.byLanguage[lang] = {
      artists: rankedArtists.length,
      tracks: outTracks.length,
      tierTracks: tierCounts,
      tierArtists: {
        1: tierArtists[1].size,
        2: tierArtists[2].size,
        3: tierArtists[3].size,
        4: tierArtists[4].size,
        5: tierArtists[5].size,
      },
    };
    summary.totals.artists += rankedArtists.length;
    summary.totals.tracks += outTracks.length;
  }

  fs.writeFileSync(path.join(OUT_DIR, 'index.json'), JSON.stringify(summary, null, 2));
  console.log('Built data/catalog/guess-artist/:', JSON.stringify({
    totals: summary.totals,
    byLanguage: Object.fromEntries(LANGS.map(l => [l, {
      artists: summary.byLanguage[l].artists,
      tracks: summary.byLanguage[l].tracks,
      tierArtists: summary.byLanguage[l].tierArtists,
    }])),
  }, null, 2));
}

main();
