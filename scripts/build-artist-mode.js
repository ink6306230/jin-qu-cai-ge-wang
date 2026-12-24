#!/usr/bin/env node
'use strict';

/**
 * Build the dedicated Artist-Mode catalog under data/catalog/artists/.
 *
 * Rules:
 * - Qualifying artists: maxPop > 90 in the main catalog AND >= 20 unique tracks.
 * - Chinese (yue + zh) tracks for the same artist are merged into group "zh_yue" (中文 粵＋華).
 * - Other languages (en, ja, ko) stay in their own groups.
 * - No difficulty tiering inside Artist Mode: all tracks (up to 250 per artist,
 *   sorted by popularity desc -> year desc, deduplicated by normalized title) go into
 *   a single unified pool dedicated to this mode.
 * - Existing expanded tracks already saved inside data/catalog/artists/<group>.json
 *   (e.g. from expand-artist-mode.js) are preserved and merged (zero deletions).
 */

const fs = require('fs');
const path = require('path');

const CAT_DIR = path.join(__dirname, '..', 'data', 'catalog');
const OUT_DIR = path.join(CAT_DIR, 'artists');
const GROUPS = ['zh_yue', 'en', 'ja', 'ko'];
const MAX_TRACKS_PER_ARTIST = 250;
const MIN_TRACKS_QUALIFY = 20;

const COVER_TRACK_RE = /\b(cover|tribute|karaoke|instrumental|off vocal|backing track|inst\.?)\b|翻唱|純音樂|伴奏/i;

function normTitle(t) {
  return String(t || '')
    .toLowerCase()
    .replace(/[\(\[（【].*?[\)\]）】]/g, '')
    .replace(/feat\.?.*$|ft\.?.*$/i, '')
    .replace(/[\s\-_.,·・'’"!?！？:：\/]+/g, '')
    .trim();
}

function normArtist(a) {
  return String(a || '')
    .toLowerCase()
    .replace(/[\(\[（【].*?[\)\]）】]/g, '')
    .replace(/[\s\-_.,·・'’]+/g, '')
    .trim() || String(a || '').toLowerCase();
}

function cleanOptionTitle(t) {
  return String(t || '')
    .replace(/\s*[\(\[（【](?:[^()\[\]（）【】]*?(?:主題曲|主题曲|插曲|片尾曲|片頭曲|Remaster|Live|Acoustic|Version|Ver\.?|OST|Soundtrack|主題歌|主題曲|電影|電視劇|劇集)[^()\[\]（）【】]*)[\)\]）】]/gi, '')
    .trim() || String(t || '').trim();
}

function canonicalZhYueArtist(a) {
  if (a === 'G.E.M.鄧紫棋') return '鄧紫棋';
  if (a === 'JOLIN蔡依林') return '蔡依林';
  if (a === '樹莉莉 Serrini') return 'Serrini';
  if (a === 'Anson Lo 盧瀚霆') return '盧瀚霆';
  if (a === 'Jer 柳應廷') return '柳應廷';
  if (a === 'Mike 曾比特') return '曾比特';
  return a;
}

function groupOf(lang) {
  return (lang === 'yue' || lang === 'zh') ? 'zh_yue' : lang;
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // 1. Load main catalog to compute qualifying artists (maxPop > 90)
  const mainByGroup = { zh_yue: new Map(), en: new Map(), ja: new Map(), ko: new Map() };
  let maxId = 0;

  for (const lang of ['yue', 'zh', 'en', 'ja', 'ko']) {
    const arr = JSON.parse(fs.readFileSync(path.join(CAT_DIR, `${lang}.json`), 'utf8'));
    const grp = groupOf(lang);
    for (const s of arr) {
      if ((s.id || 0) > maxId) maxId = s.id;
      const dispArtist = grp === 'zh_yue' ? canonicalZhYueArtist(s.artist) : s.artist;
      const ak = normArtist(dispArtist);
      if (!ak) continue;
      if (!mainByGroup[grp].has(ak)) {
        mainByGroup[grp].set(ak, { name: dispArtist, maxPop: 0, tracks: [], langs: new Set() });
      }
      const rec = mainByGroup[grp].get(ak);
      // Prefer the display name with more tracks or canonical Chinese/Hangul
      if ((s.popularity || 0) > rec.maxPop) rec.maxPop = s.popularity || 0;
      rec.langs.add(lang);
      rec.tracks.push({
        id: s.id,
        title: s.title,
        artist: dispArtist,
        year: s.year || 2020,
        language: s.language,
        search: s.search || `${dispArtist} ${s.title}`,
        previewSource: s.previewSource || 'Apple Music',
        itunesTrackId: s.itunesTrackId || undefined,
        trackUrl: s.trackUrl || undefined,
        popularity: s.popularity || 50,
      });
    }
  }

  // 2. Preserve any previously expanded artist-mode tracks
  const prevByGroup = {};
  for (const grp of GROUPS) {
    const p = path.join(OUT_DIR, `${grp}.json`);
    if (fs.existsSync(p)) {
      try {
        const obj = JSON.parse(fs.readFileSync(p, 'utf8'));
        prevByGroup[grp] = obj && obj.artists ? obj.artists : {};
        for (const list of Object.values(prevByGroup[grp])) {
          for (const t of list) if ((t.id || 0) > maxId) maxId = t.id;
        }
      } catch {
        prevByGroup[grp] = {};
      }
    } else {
      prevByGroup[grp] = {};
    }
  }

  // 3. Build unified single-pool per qualifying artist (maxPop > 90 AND >= 20 unique tracks, capped at 250)
  const summary = {
    generatedAt: new Date().toISOString(),
    rules: {
      minMaxPopExclusive: 75,
      minTracks: MIN_TRACKS_QUALIFY,
      maxTracksPerArtist: MAX_TRACKS_PER_ARTIST,
      tiering: 'single_pool',
      chineseMerged: true,
    },
    totals: { artists: 0, tracks: 0 },
    groups: {},
  };

  for (const grp of GROUPS) {
    const artistEntries = [];
    const artistTracksMap = {};

    for (const [ak, rec] of mainByGroup[grp].entries()) {
      if (rec.maxPop <= 75) continue;

      // Merge main catalog tracks + previously expanded artist-mode tracks for this artist
      const combined = [...rec.tracks];
      const prevExtra = prevByGroup[grp][rec.name] || [];
      for (const extra of prevExtra) combined.push(extra);

      // Sort by popularity desc, then year desc, and deduplicate by normalized title
      combined.sort((a, b) => (b.popularity || 0) - (a.popularity || 0) || (b.year || 0) - (a.year || 0));
      const seenTitles = new Set();
      const deduped = [];
      for (const t of combined) {
        if (COVER_TRACK_RE.test(t.title)) continue;
        const clean = cleanOptionTitle(t.title);
        const tk = normTitle(clean);
        if (!tk || seenTitles.has(tk)) continue;
        seenTitles.add(tk);
        deduped.push({
          id: t.id,
          title: t.title,
          artist: rec.name,
          year: t.year || 2020,
          language: t.language,
          search: t.search || `${rec.name} ${t.title}`,
          previewSource: t.previewSource || 'Apple Music',
          ...(t.itunesTrackId ? { itunesTrackId: t.itunesTrackId } : {}),
          ...(t.trackUrl ? { trackUrl: t.trackUrl } : {}),
          popularity: t.popularity || 50,
          tier: 1, // Single unified pool for Artist Mode
        });
        if (deduped.length >= MAX_TRACKS_PER_ARTIST) break;
      }

      if (deduped.length < MIN_TRACKS_QUALIFY) continue;

      artistTracksMap[rec.name] = deduped;
      artistEntries.push({
        artist: rec.name,
        group: grp,
        count: deduped.length,
        maxPop: rec.maxPop,
        langs: [...rec.langs].sort(),
      });
    }

    // Sort artist list by track count desc, then maxPop desc
    artistEntries.sort((a, b) => b.count - a.count || b.maxPop - a.maxPop || a.artist.localeCompare(b.artist));

    fs.writeFileSync(
      path.join(OUT_DIR, `${grp}.json`),
      JSON.stringify({ group: grp, artists: artistTracksMap })
    );

    const trackSum = artistEntries.reduce((s, x) => s + x.count, 0);
    summary.groups[grp] = {
      artistCount: artistEntries.length,
      trackCount: trackSum,
      artists: artistEntries,
    };
    summary.totals.artists += artistEntries.length;
    summary.totals.tracks += trackSum;
  }

  fs.writeFileSync(path.join(OUT_DIR, 'index.json'), JSON.stringify(summary, null, 2));
  console.log('Built data/catalog/artists/ :', {
    totalArtists: summary.totals.artists,
    totalTracks: summary.totals.tracks,
    byGroup: Object.fromEntries(GROUPS.map(g => [g, `${summary.groups[g].artistCount} artists / ${summary.groups[g].trackCount} tracks`])),
  });
}

main();
