'use strict';
/* Pre-index Tier 1 songs with verified iTunes trackId & previewSource (and Deezer fallback)
   Respects iTunes API rate limits (~20 req/min) by throttling gently and saving progress incrementally.
   Usage: node scripts/preindex-tier1.js [--limit=N] */

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const songs = JSON.parse(fs.readFileSync(FILE, 'utf8'));

const LANG_COUNTRY = { yue: 'HK', zh: 'TW', en: 'US', ja: 'JP', ko: 'KR' };

const limitArg = process.argv.find(a => a.startsWith('--limit='));
const MAX_SCAN = limitArg ? parseInt(limitArg.split('=')[1], 10) : Infinity;

function normText(t) {
  return String(t || '')
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]|（[^）]*）|【[^】]*】/g, '')
    .replace(/[\s\-_.'’"“”`!?！？,，、。・:：;；/／&＆×x＋+]+/g, '')
    .trim();
}

function isMatch(song, artistName, trackName) {
  const st = normText(song.title);
  const xt = normText(trackName);
  if (!st || !xt) return false;
  const titleOk = xt === st || (st.length >= 3 && xt.includes(st)) || (xt.length >= 3 && st.includes(xt));
  if (!titleOk) return false;
  const sa = normText(song.artist);
  const xa = normText(artistName);
  if (!sa || !xa) return false;
  // Support combined/bilingual artists like "방탄소년단（BTS）" or "DAOKO×米津玄師"
  const saParts = String(song.artist || '').split(/[\s\/&×x,（）()]+/).map(normText).filter(p => p.length >= 2);
  if (xa.includes(sa) || sa.includes(xa)) return true;
  return saParts.some(p => xa.includes(p));
}

async function fetchJSON(url, ms = 4000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal, headers: { 'user-agent': 'jin-qu-cai-ge-wang-preindex' } });
    if (r.status === 403 || r.status === 429) return { __rateLimited: true, status: r.status };
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function findPreview(song) {
  const country = LANG_COUNTRY[song.language] || 'US';
  const cleanArtist = String(song.artist || '').replace(/\s*[（(][^）)]*[）)]\s*/g, ' ').trim();
  const q = encodeURIComponent(`${cleanArtist} ${song.title}`.trim());

  // 1. iTunes country-specific search
  const j1 = await fetchJSON(`https://itunes.apple.com/search?term=${q}&media=music&entity=song&limit=10&country=${country}`);
  if (j1 && j1.__rateLimited) return j1;
  const hit1 = j1 && j1.results && j1.results.find(x => x.previewUrl && isMatch(song, x.artistName, x.trackName));
  if (hit1) return { previewSource: 'Apple Music', itunesTrackId: hit1.trackId };

  // 2. Fallback to Deezer (separate API, won't hit iTunes rate limit)
  const jd = await fetchJSON(`https://api.deezer.com/search?q=${q}&limit=10`);
  const hitD = jd && jd.data && jd.data.find(x => x.preview && isMatch(song, x.artist && x.artist.name, x.title));
  if (hitD) return { previewSource: 'Deezer' };

  return null;
}

(async () => {
  const targets = songs.filter(s => s.tier === 1 && !s.itunesTrackId && !s.previewSource);
  const toScan = targets.slice(0, MAX_SCAN);
  console.log(`Tier 1 songs needing pre-index: ${targets.length} (scanning ${toScan.length} now)`);

  let hitApple = 0, hitDeezer = 0, missed = 0, rateHits = 0;

  for (let i = 0; i < toScan.length; i++) {
    const s = toScan[i];
    let res = await findPreview(s);

    if (res && res.__rateLimited) {
      rateHits++;
      console.log(`Rate limited (${res.status}) at #${i + 1}/${toScan.length}, backing off 15s...`);
      await sleep(15000);
      res = await findPreview(s);
      if (res && res.__rateLimited) {
        console.log('Still rate limited, saving progress and stopping early.');
        break;
      }
    }

    if (res && res.previewSource === 'Apple Music') {
      s.previewSource = 'Apple Music';
      s.itunesTrackId = res.itunesTrackId;
      hitApple++;
    } else if (res && res.previewSource === 'Deezer') {
      s.previewSource = 'Deezer';
      hitDeezer++;
    } else {
      missed++;
    }

    if ((i + 1) % 25 === 0 || i + 1 === toScan.length) {
      fs.writeFileSync(FILE, JSON.stringify(songs, null, 2) + '\n', 'utf8');
      console.log(`Progress ${i + 1}/${toScan.length} | Apple: ${hitApple} | Deezer: ${hitDeezer} | Miss: ${missed} | RateHits: ${rateHits}`);
    }

    // Gentle pacing (~20 req/min max to respect iTunes public limit)
    await sleep(3100);
  }

  fs.writeFileSync(FILE, JSON.stringify(songs, null, 2) + '\n', 'utf8');
  const totalTracked = songs.filter(s => s.previewSource).length;
  console.log(`DONE! Total songs with cached previewSource: ${totalTracked}`);
})();
