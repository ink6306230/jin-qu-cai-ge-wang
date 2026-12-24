#!/usr/bin/env node
'use strict';

/**
 * Calibrate real popularity scores from keyless Apple Music / iTunes RSS Charts
 * and Deezer Charts API, and add missing contemporary chart hits (Scheme C)
 * — ZERO deletions of existing songs!
 */

const fs = require('fs');
const path = require('path');

const CAT_DIR = path.join(__dirname, '..', 'data', 'catalog');
const LANGS = ['yue', 'zh', 'en', 'ja', 'ko'];

const HAS_KANA = /[\u3040-\u30fa\u30fc-\u30ff]/;
const HAS_HANGUL = /[\uac00-\ud7af]/;
const HAS_CJK = /[\u4e00-\u9faf]/;

function normKey(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[\(\[（【].*?[\)\]）】]/g, '')
    .replace(/feat\.?.*$|ft\.?.*$|&.*$/i, '')
    .replace(/[\s\-_.,·・'’!?:;\/]+/g, '')
    .trim();
}

function normArtistKey(artist) {
  return String(artist || '')
    .toLowerCase()
    .replace(/[\(\[（【].*?[\)\]）】]/g, '')
    .replace(/feat\.?.*$|ft\.?.*$|&.*$/i, '')
    .replace(/[\s\-_.,·・'’]+/g, '')
    .trim() || String(artist || '').toLowerCase();
}

function getDecade(year) {
  const y = Number(year) || 2020;
  if (y < 2000) return '1990s';
  if (y < 2010) return '2000s';
  if (y < 2020) return '2010s';
  return '2020s';
}

function cleanTitle(t) {
  return String(t || '')
    .replace(/\s*\((?:feat\.?|ft\.?|with\s+)[^)]*\)/gi, '')
    .replace(/\s*-\s*Single$/i, '')
    .trim();
}

function detectGenre(g) {
  const s = String(g || '').toLowerCase();
  if (/hip.?hop|rap/.test(s)) return 'hiphop';
  if (/rock|alternative|indie|metal|punk/.test(s)) return 'rock';
  if (/r&b|soul/.test(s)) return 'rnb';
  if (/electronic|dance|edm|house|techno/.test(s)) return 'electronic';
  if (/soundtrack|ost|anime/.test(s)) return 'soundtrack';
  if (/ballad|acoustic|folk/.test(s)) return 'ballad';
  return 'pop';
}

async function fetchJson(url, timeoutMs = 10000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'user-agent': 'Mozilla/5.0' } });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function fetchAppleChart(region, limit = 100) {
  const url = `https://rss.applemarketingtools.com/api/v2/${region}/music/most-played/${limit}/songs.json`;
  const j = await fetchJson(url);
  if (!j || !j.feed || !Array.isArray(j.feed.results)) {
    // Fallback to classic iTunes RSS
    const rss = await fetchJson(`https://itunes.apple.com/${region}/rss/topsongs/limit=${limit}/json`);
    const entries = rss && rss.feed && rss.feed.entry;
    if (!Array.isArray(entries)) return [];
    return entries.map((e, i) => ({
      rank: i + 1,
      title: cleanTitle(e['im:name'] && e['im:name'].label),
      artist: String((e['im:artist'] && e['im:artist'].label) || '').trim(),
      year: Number(((e['im:releaseDate'] && e['im:releaseDate'].label) || '').slice(0, 4)) || 2026,
      genre: detectGenre(e.category && e.category.attributes && e.category.attributes.term),
      itunesTrackId: Number(e.id && e.id.attributes && e.id.attributes['im:id']) || undefined,
      source: `itunes-rss-${region}`,
    })).filter(x => x.title && x.artist);
  }
  return j.feed.results.map((r, i) => ({
    rank: i + 1,
    title: cleanTitle(r.name),
    artist: String(r.artistName || '').trim(),
    year: Number(String(r.releaseDate || '').slice(0, 4)) || 2026,
    genre: detectGenre((r.genres && r.genres[0] && r.genres[0].name) || ''),
    itunesTrackId: Number(r.id) || undefined,
    source: `apple-${region}`,
  })).filter(x => x.title && x.artist);
}

async function fetchDeezerChart(limit = 100) {
  const j = await fetchJson(`https://api.deezer.com/chart/0/tracks?limit=${limit}`);
  if (!j || !Array.isArray(j.data)) return [];
  return j.data.map((t, i) => ({
    rank: i + 1,
    title: cleanTitle(t.title_short || t.title),
    artist: String((t.artist && t.artist.name) || '').trim(),
    year: 2025,
    genre: 'pop',
    source: 'deezer-global',
  })).filter(x => x.title && x.artist);
}

async function fetchItunesArtistTracks(term, country, limit = 15) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=${country}&media=music&entity=song&limit=${limit}`;
  const j = await fetchJson(url);
  if (!j || !Array.isArray(j.results)) return [];
  return j.results
    .filter(r => r.previewUrl && r.trackName && r.artistName)
    .filter(r => !/\b(inst\.?|instrumental|karaoke|off vocal|remix|live|acoustic|demo|commentary|backing track|remake|cover)\b/i.test(r.trackName))
    .map(r => ({
      title: cleanTitle(r.trackName),
      artist: String(r.artistName).trim(),
      year: Number(String(r.releaseDate || '').slice(0, 4)) || 2024,
      genre: detectGenre(r.primaryGenreName),
      itunesTrackId: Number(r.trackId) || undefined,
    }));
}

async function main() {
  // 1. Load existing catalogs (ZERO deletions)
  const catalogs = {};
  let maxId = 0;
  const existingKeys = new Set();
  const existingTrackIds = new Set();
  for (const l of LANGS) {
    const arr = JSON.parse(fs.readFileSync(path.join(CAT_DIR, `${l}.json`), 'utf8'));
    catalogs[l] = arr;
    for (const s of arr) {
      if ((s.id || 0) > maxId) maxId = s.id;
      existingKeys.add(`${l}:${normArtistKey(s.artist)}:${normKey(s.title)}`);
      if (s.itunesTrackId) existingTrackIds.add(Number(s.itunesTrackId));
    }
  }

  // 2. Fetch keyless Apple Music / iTunes RSS charts + Deezer global chart
  console.log('Fetching Apple Music / iTunes RSS & Deezer charts...');
  const [hk, tw, us, jp, kr, dz] = await Promise.all([
    fetchAppleChart('hk', 100),
    fetchAppleChart('tw', 100),
    fetchAppleChart('us', 100),
    fetchAppleChart('jp', 100),
    fetchAppleChart('kr', 100),
    fetchDeezerChart(100),
  ]);
  console.log({ hk: hk.length, tw: tw.length, us: us.length, jp: jp.length, kr: kr.length, dz: dz.length });

  // Build lookup maps for real-chart popularity calibration
  const chartTracks = [
    { lang: 'yue', list: hk },
    { lang: 'zh', list: tw },
    { lang: 'en', list: us },
    { lang: 'ja', list: jp },
    { lang: 'ko', list: kr },
    { lang: 'en', list: dz },
  ];

  // Track best chart rank per artist & per (artist, title)
  const artistBestRank = new Map();
  const songBestRank = new Map();
  for (const { list } of chartTracks) {
    for (const c of list) {
      const ak = normArtistKey(c.artist);
      const tk = `${ak}:${normKey(c.title)}`;
      if (ak && (!artistBestRank.has(ak) || c.rank < artistBestRank.get(ak))) artistBestRank.set(ak, c.rank);
      if (tk && (!songBestRank.has(tk) || c.rank < songBestRank.get(tk))) songBestRank.set(tk, c.rank);
    }
  }

  // 3. Boost existing catalog songs that are currently charting on Apple Music / Deezer
  let boostedSongs = 0, boostedArtists = 0;
  for (const l of LANGS) {
    for (const s of catalogs[l]) {
      const ak = normArtistKey(s.artist);
      const tk = `${ak}:${normKey(s.title)}`;
      const sr = songBestRank.get(tk);
      const ar = artistBestRank.get(ak);
      if (sr) {
        const targetPop = Math.max(85, Math.min(98, 99 - Math.floor((sr - 1) / 8)));
        if ((s.popularity || 0) < targetPop) {
          s.popularity = targetPop;
          boostedSongs++;
        }
      } else if (ar && ar <= 100) {
        // Active chart artist gets mild floor boost on recent songs
        const targetFloor = ar <= 30 ? 84 : 80;
        if (s.year >= 2020 && (s.popularity || 0) < targetFloor) {
          s.popularity = targetFloor;
          boostedArtists++;
        }
      }
    }
  }
  console.log({ boostedSongs, boostedArtists });

  // 4. Scheme C: Add missing chart hits + fill biggest gaps (yue 2020s, zh 2020s, ja/ko mid-tier)
  const added = { yue: 0, zh: 0, en: 0, ja: 0, ko: 0 };

  function tryAdd(lang, item, pop) {
    if (!item.title || !item.artist || item.title.length > 60) return false;
    if (/\b(inst\.?|instrumental|karaoke|off vocal|live|remix|demo|backing track|remake|cover ver|tv size)\b/i.test(item.title)) return false;
    if (item.year < 1990 || item.year > 2026) return false;
    // Language purity guards
    if (lang === 'en' && (HAS_CJK.test(item.title) || HAS_HANGUL.test(item.title) || HAS_KANA.test(item.title))) return false;
    if (lang === 'ko' && HAS_KANA.test(item.title)) return false;
    if ((lang === 'yue' || lang === 'zh') && (HAS_KANA.test(item.title) || HAS_HANGUL.test(item.title))) return false;
    if (lang === 'zh' && /粵語|廣東話/.test(item.title)) return false;
    if (lang === 'yue' && /國語|Mandarin/i.test(item.title)) return false;

    const k = `${lang}:${normArtistKey(item.artist)}:${normKey(item.title)}`;
    if (existingKeys.has(k)) return false;
    if (item.itunesTrackId && existingTrackIds.has(Number(item.itunesTrackId))) return false;

    maxId++;
    const song = {
      id: maxId,
      title: item.title,
      artist: item.artist,
      year: item.year,
      language: lang,
      tier: 2,
      genre: item.genre || 'pop',
      collection: 'all',
      search: `${item.artist} ${item.title}`,
      ...(item.itunesTrackId ? { previewSource: 'Apple Music', itunesTrackId: item.itunesTrackId } : {}),
      popularity: pop,
      decade: getDecade(item.year),
    };
    catalogs[lang].push(song);
    existingKeys.add(k);
    if (item.itunesTrackId) existingTrackIds.add(Number(item.itunesTrackId));
    added[lang]++;
    return true;
  }

  // Add from live Apple Music charts (skip cross-language entries in HK/TW)
  for (const c of us) {
    if (!HAS_CJK.test(c.title) && !HAS_HANGUL.test(c.title) && !HAS_KANA.test(c.title)) {
      tryAdd('en', c, Math.max(82, 97 - Math.floor((c.rank - 1) / 7)));
    }
  }
  for (const c of jp) {
    if (HAS_KANA.test(c.title) || HAS_CJK.test(c.title)) {
      tryAdd('ja', c, Math.max(82, 97 - Math.floor((c.rank - 1) / 7)));
    }
  }
  for (const c of kr) {
    if (HAS_HANGUL.test(c.title) || HAS_HANGUL.test(c.artist)) {
      tryAdd('ko', c, Math.max(82, 97 - Math.floor((c.rank - 1) / 7)));
    }
  }

  // Targeted Scheme C backfill for yue 2020s, zh 2020s, ja/ko mid-tier artists (using keyless iTunes Search API)
  const BACKFILL_SEEDS = {
    yue: [
      ['MC 張天賦', 'hk'], ['林家謙', 'hk'], ['洪嘉豪', 'hk'], ['姜濤', 'hk'], ['盧瀚霆', 'hk'],
      ['柳應廷', 'hk'], ['Ian 陳卓賢', 'hk'], ['張敬軒', 'hk'], ['Gareth.T', 'hk'], ['Tyson Yoshi', 'hk'],
      ['Serrini', 'hk'], ['陳蕾', 'hk'], ['Dear Jane', 'hk'], ['RubberBand', 'hk'], ['KOLOR', 'hk'],
      ['衛蘭', 'hk'], ['謝安琪', 'hk'], ['陳奕迅', 'hk'], ['周國賢', 'hk'], ['岑寧兒', 'hk'],
    ],
    zh: [
      ['周杰倫', 'tw'], ['林俊傑', 'tw'], ['鄧紫棋', 'tw'], ['韋禮安', 'tw'], ['周興哲', 'tw'],
      ['李榮浩', 'tw'], ['薛之謙', 'tw'], ['毛不易', 'tw'], ['告五人', 'tw'], ['理想混蛋', 'tw'],
      ['八三夭', 'tw'], ['茄子蛋', 'tw'], ['盧廣仲', 'tw'], ['徐佳瑩', 'tw'], ['A-Lin', 'tw'],
      ['田馥甄', 'tw'], ['蔡依林', 'tw'], ['五月天', 'tw'], ['陳粒', 'tw'], ['汪蘇瀧', 'tw'],
    ],
    ja: [
      ['Creepy Nuts', 'jp'], ['tuki.', 'jp'], ['Mrs. GREEN APPLE', 'jp'], ['Vaundy', 'jp'],
      ['藤井風', 'jp'], ['imase', 'jp'], ['緑黄色社会', 'jp'], ['マカロニえんぴつ', 'jp'],
      ['Saucy Dog', 'jp'], ['DISH//', 'jp'], ['Aimer', 'jp'], ['LiSA', 'jp'],
    ],
    ko: [
      ['DAY6', 'kr'], ['QWER', 'kr'], ['BABYMONSTER', 'kr'], ['ILLIT', 'kr'], ['TWS', 'kr'],
      ['RIIZE', 'kr'], ['BOYNEXTDOOR', 'kr'], ['ZEROBASEONE', 'kr'], ['KISS OF LIFE', 'kr'],
      ['aespa', 'kr'], ['IVE', 'kr'], ['LE SSERAFIM', 'kr'],
    ],
  };

  for (const [lang, seeds] of Object.entries(BACKFILL_SEEDS)) {
    for (const [artist, country] of seeds) {
      const tracks = await fetchItunesArtistTracks(artist, country, 15);
      for (const tr of tracks) {
        if (tr.year < 2018) continue; // focus on recent 2018-2026 gaps
        // Canonical artist match: only accept tracks actually by the queried artist
        const qk = normArtistKey(artist);
        const tk = normArtistKey(tr.artist);
        if (!tk || (!tk.includes(qk) && !qk.includes(tk))) continue;
        // For yue backfill, skip Mandarin-labeled tracks
        if (lang === 'yue' && /國語|国语|mandarin/i.test(tr.title)) continue;
        if (lang === 'zh' && /粵語|粤语|cantonese/i.test(tr.title)) continue;
        // For ko backfill, ensure Hangul or known artist
        if (lang === 'ko' && HAS_KANA.test(tr.title)) continue;
        tryAdd(lang, tr, 82);
      }
      // Small courtesy delay
      await new Promise(r => setTimeout(r, 120));
    }
  }

  console.log('Scheme C added:', added, 'total added:', Object.values(added).reduce((a, b) => a + b, 0));

  // Save updated catalogs
  for (const l of LANGS) {
    fs.writeFileSync(path.join(CAT_DIR, `${l}.json`), JSON.stringify(catalogs[l]));
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
