#!/usr/bin/env node
'use strict';

/**
 * Expand ONLY the dedicated Artist-Mode directory (data/catalog/artists/)
 * without touching the main 5-tier catalog.
 *
 * - No maxPop restriction on added tracks (deep cuts / album tracks welcome).
 * - Up to 250 unique tracks per artist (first-reached cap).
 * - Uses QQ Music musicu.fcg (with S->T HK conversion) for zh_yue & ja,
 *   and Deezer /artist/:id/top?limit=100 for en & ko.
 * - Assigns dedicated IDs >= 1000001 so they never collide with main songs.json.
 */

const fs = require('fs');
const path = require('path');

const ART_DIR = path.join(__dirname, '..', 'data', 'catalog', 'artists');
const MAX_PER_ARTIST = 250;

const HAS_KANA = /[\u3040-\u30fa\u30fc-\u30ff]/;
const HAS_HANGUL = /[\uac00-\ud7af]/;
const HAS_CJK = /[\u4e00-\u9faf]/;

const BAD_TITLE_RE = /\b(inst\.?|instrumental|karaoke|off vocal|remix|live|acoustic|demo|backing track|remake|cover|tribute|sped up|slowed|reverb|edit|radio edit|tv size|movie size|commentary|skit|interlude|intro|outro|orchestra|concert|tour)\b|伴奏|純音樂|纯音乐|現場|现场|翻唱|試聽|试听|鈴聲|铃声|片段/i;

let toHK = s => s;
try {
  const OpenCC = require('/tmp/s2t/node_modules/opencc-js');
  toHK = OpenCC.Converter({ from: 'cn', to: 'hk' });
} catch {}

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
    .replace(/feat\.?.*$|ft\.?.*$|&.*$/i, '')
    .replace(/[\s\-_.,·・'’]+/g, '')
    .trim() || String(a || '').toLowerCase();
}

function cleanTitle(t) {
  return String(t || '')
    .replace(/\s*\((?:feat\.?|ft\.?|with\s+|prod\.?)[^)]*\)/gi, '')
    .replace(/\s*（[^）]*(?:主題曲|主题曲|插曲|片頭曲|片头曲|片尾曲|主題歌|電影|電視劇|劇集)[^）]*）/g, '')
    .replace(/\s*-\s*remaster(?:ed)?(?:\s+\d{4})?$/i, '')
    .trim();
}

async function fetchJson(url, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function qqSearchArtist(query, page = 1, num = 50) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch('https://u.y.qq.com/cgi-bin/musicu.fcg', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Referer: 'https://y.qq.com/', 'User-Agent': 'Mozilla/5.0' },
      body: JSON.stringify({
        req_1: {
          method: 'DoSearchForQQMusicDesktop',
          module: 'music.search.SearchCgiService',
          param: { num_per_page: num, page_num: page, query, search_type: 0 },
        },
      }),
      signal: ctrl.signal,
    });
    if (!r.ok) return [];
    const j = await r.json();
    const list = j && j.req_1 && j.req_1.data && j.req_1.data.body && j.req_1.data.body.song && j.req_1.data.body.song.list;
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  } finally {
    clearTimeout(t);
  }
}

async function deezerTopTracks(artistQuery, limit = 100) {
  const sj = await fetchJson(`https://api.deezer.com/search/artist?q=${encodeURIComponent(artistQuery)}&limit=5`);
  const qa = normArtist(artistQuery);
  const hit = sj && Array.isArray(sj.data) && sj.data.find(a => {
    const ha = normArtist(a.name);
    return ha && qa && (ha === qa || ha.includes(qa) || qa.includes(ha));
  });
  if (!hit || !hit.id) return [];
  const tj = await fetchJson(`https://api.deezer.com/artist/${hit.id}/top?limit=${limit}`);
  if (!tj || !Array.isArray(tj.data)) return [];
  return tj.data.map(t => ({
    title: cleanTitle(t.title_short || t.title),
    rawArtist: String((t.artist && t.artist.name) || hit.name).trim(),
    rank: Number(t.rank) || 0,
  }));
}

async function main() {
  const index = JSON.parse(fs.readFileSync(path.join(ART_DIR, 'index.json'), 'utf8'));
  let nextId = 1000001;
  const groupFiles = {};
  for (const grp of ['zh_yue', 'en', 'ja', 'ko']) {
    const obj = JSON.parse(fs.readFileSync(path.join(ART_DIR, `${grp}.json`), 'utf8'));
    groupFiles[grp] = obj;
    for (const list of Object.values(obj.artists)) {
      for (const t of list) if (t.id >= nextId) nextId = t.id + 1;
    }
  }

  const added = { zh_yue: 0, en: 0, ja: 0, ko: 0 };

  function pushTrack(grp, artistName, title, year, lang, source) {
    const list = groupFiles[grp].artists[artistName];
    if (!list || list.length >= MAX_PER_ARTIST) return false;
    if (!title || title.length > 60 || BAD_TITLE_RE.test(title)) return false;
    const tk = normTitle(title);
    if (!tk) return false;
    if (list.some(x => normTitle(x.title) === tk)) return false;
    list.push({
      id: nextId++,
      title,
      artist: artistName,
      year: year >= 1985 && year <= 2026 ? year : 2020,
      language: lang,
      search: `${artistName} ${title}`,
      previewSource: source,
      popularity: 60,
      tier: 1,
    });
    added[grp]++;
    return true;
  }

  // 1. Expand zh_yue top 45 artists via QQ Music (2 pages x 50 = up to 100 tracks per artist)
  const zhArtists = index.groups.zh_yue.artists.filter(a => a.count < MAX_PER_ARTIST).slice(0, 45);
  console.log(`Expanding zh_yue (${zhArtists.length} artists via QQ Music)...`);
  for (const a of zhArtists) {
    const defaultLang = a.langs.includes('yue') && !a.langs.includes('zh') ? 'yue' : 'zh';
    const ak = normArtist(a.artist);
    for (const page of [1, 2]) {
      if (groupFiles.zh_yue.artists[a.artist].length >= MAX_PER_ARTIST) break;
      const rows = await qqSearchArtist(a.artist, page, 50);
      for (const s of rows) {
        const primary = s.singer && s.singer[0] ? toHK(s.singer[0].name) : '';
        const pk = normArtist(primary);
        if (!pk || (!pk.includes(ak) && !ak.includes(pk))) continue;
        const rawT = cleanTitle(s.title || s.name || '');
        if (!rawT || BAD_TITLE_RE.test(rawT)) continue;
        const title = toHK(rawT);
        if (!HAS_CJK.test(title) || HAS_KANA.test(title) || HAS_HANGUL.test(title)) continue;
        const yr = Number(String(s.time_public || '').slice(0, 4)) || 2020;
        pushTrack('zh_yue', a.artist, title, yr, defaultLang, 'QQ Music');
      }
      await new Promise(r => setTimeout(r, 90));
    }
  }

  // 2. Expand en top 30 artists via Deezer (/top?limit=100)
  const enArtists = index.groups.en.artists.filter(a => a.count < MAX_PER_ARTIST).slice(0, 30);
  console.log(`Expanding en (${enArtists.length} artists via Deezer)...`);
  for (const a of enArtists) {
    const tracks = await deezerTopTracks(a.artist, 100);
    const ak = normArtist(a.artist);
    for (const tr of tracks) {
      const rk = normArtist(tr.rawArtist);
      if (!rk || (!rk.includes(ak) && !ak.includes(rk))) continue;
      if (HAS_CJK.test(tr.title) || HAS_HANGUL.test(tr.title) || HAS_KANA.test(tr.title)) continue;
      pushTrack('en', a.artist, tr.title, 2020, 'en', 'Deezer');
    }
    await new Promise(r => setTimeout(r, 70));
  }

  // 3. Expand ko top 25 artists via Deezer (using English/romanized name inside parens when present)
  const koArtists = index.groups.ko.artists.filter(a => a.count < MAX_PER_ARTIST).slice(0, 25);
  console.log(`Expanding ko (${koArtists.length} artists via Deezer)...`);
  for (const a of koArtists) {
    const paren = a.artist.match(/\(([^)]+)\)/);
    const q = paren ? paren[1] : a.artist;
    const tracks = await deezerTopTracks(q, 100);
    const qk = normArtist(q);
    for (const tr of tracks) {
      const rk = normArtist(tr.rawArtist);
      if (!rk || (!rk.includes(qk) && !qk.includes(rk))) continue;
      if (HAS_KANA.test(tr.title)) continue;
      pushTrack('ko', a.artist, tr.title, 2020, 'ko', 'Deezer');
    }
    await new Promise(r => setTimeout(r, 70));
  }

  // 4. Expand ja top 25 artists via QQ Music (preserves official Japanese Kana/Kanji titles!)
  const jaArtists = index.groups.ja.artists.filter(a => a.count < MAX_PER_ARTIST).slice(0, 25);
  console.log(`Expanding ja (${jaArtists.length} artists via QQ Music)...`);
  for (const a of jaArtists) {
    const ak = normArtist(a.artist);
    const rows = await qqSearchArtist(a.artist, 1, 50);
    for (const s of rows) {
      const primary = s.singer && s.singer[0] ? s.singer[0].name : '';
      const pk = normArtist(primary);
      if (!pk || (!pk.includes(ak) && !ak.includes(pk))) continue;
      const title = cleanTitle(s.title || s.name || '').replace(/\s*\([^)]*[\u4e00-\u9faf][^)]*\)\s*$/g, '').trim();
      if (!title || BAD_TITLE_RE.test(title)) continue;
      const yr = Number(String(s.time_public || '').slice(0, 4)) || 2020;
      pushTrack('ja', a.artist, title, yr, 'ja', 'QQ Music');
    }
    await new Promise(r => setTimeout(r, 90));
  }

  for (const grp of ['zh_yue', 'en', 'ja', 'ko']) {
    fs.writeFileSync(path.join(ART_DIR, `${grp}.json`), JSON.stringify(groupFiles[grp]));
  }
  console.log('Artist-mode expansion added:', added, 'total:', Object.values(added).reduce((a, b) => a + b, 0));
}

main().catch(e => { console.error(e); process.exitCode = 1; });
