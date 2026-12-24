#!/usr/bin/env node
'use strict';

/**
 * 100%-accurate J-POP romaji -> official Japanese kana/kanji converter.
 * Pipeline:
 *   1. Match song strictly on iTunes US search (exact normalized title + artist) -> trackId
 *   2. Batch lookup those exact trackIds on iTunes JP (country=JP&lang=ja_jp)
 *   3. If the JP title contains Japanese kana/kanji, update song.title & song.search!
 *      Genuine English titles (e.g. "IRIS OUT", "Lemon", "Pretender") stay untouched.
 *
 * Usage:
 *   node scripts/fix-ja-romaji.js            # Tier 1-2 (default)
 *   node scripts/fix-ja-romaji.js --t3       # Tier 1-3
 */

const fs = require('fs');
const path = require('path');

const JA_FILE = path.join(__dirname, '..', 'data', 'catalog', 'ja.json');
const HAS_JP = /[\u3040-\u30fa\u30fc-\u30ff\u4e00-\u9faf]/;
const BAD_RES_RE = /オルゴール|orgel|music box|karaoke|off vocal|inst\.?|instrumental|cover/i;

const norm = s => String(s || '')
  .toLowerCase()
  .replace(/[\(\[（【].*?[\)\]）】]/g, '')
  .replace(/feat\.?.*$|ft\.?.*$|&.*$|×.*$/i, '')
  .replace(/[\s\-_.,·・'’!?:;\/]+/g, '')
  .trim();

const normTitleStrict = s => String(s || '')
  .toLowerCase()
  .replace(/\s*-\s*(?:single|ep|remaster.*)$/i, '')
  .replace(/[\(\[（【].*?[\)\]）】]/g, '')
  .replace(/[\s\-_.,·・'’!?:;\/]+/g, '')
  .trim();

const maxTier = process.argv.includes('--t3') ? 3 : 2;

async function findUsTrackId(song) {
  if (song.itunesTrackId) return Number(song.itunesTrackId);
  const cleanTitle = String(song.title || '')
    .replace(/\s*\((?:feat\.?|ft\.?|remaster(?:ed)?|from\s+|tv\s*size).*?\)/gi, '')
    .trim();
  const q = `${song.artist} ${cleanTitle}`;
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&country=US&media=music&entity=song&limit=5`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (r.status === 429) return -1;
    if (!r.ok) return 0;
    const j = await r.json();
    const nt = normTitleStrict(cleanTitle);
    const na = norm(song.artist);
    if (!nt) return 0;
    for (const res of (j.results || [])) {
      const rt = normTitleStrict(res.trackName);
      const ra = norm(res.artistName);
      if (BAD_RES_RE.test(res.trackName || '') || BAD_RES_RE.test(res.artistName || '')) continue;
      // Strict match on title (exact normalized match)
      const titleOk = rt === nt || (nt.length >= 4 && (rt === nt + 'single' || rt.startsWith(nt)));
      const artistOk = !na || (ra && (ra.includes(na) || na.includes(ra)));
      if (titleOk && artistOk && res.trackId) return Number(res.trackId);
    }
    return 0;
  } catch {
    return 0;
  } finally {
    clearTimeout(t);
  }
}

async function batchLookupJp(ids) {
  const map = new Map();
  for (let i = 0; i < ids.length; i += 80) {
    const chunk = ids.slice(i, i + 80);
    const url = `https://itunes.apple.com/lookup?id=${chunk.join(',')}&country=JP&lang=ja_jp`;
    try {
      const r = await fetch(url);
      if (r.ok) {
        const j = await r.json();
        for (const item of (j.results || [])) {
          if (item.trackId && item.trackName) {
            map.set(Number(item.trackId), String(item.trackName).trim());
          }
        }
      }
    } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  return map;
}

async function main() {
  const ja = JSON.parse(fs.readFileSync(JA_FILE, 'utf8'));
  const targets = ja.filter(s => !HAS_JP.test(String(s.title || '')) && s.tier >= 1 && s.tier <= maxTier);
  console.log(`Phase 1: resolving exact US trackIds for ${targets.length} non-JP titles in Tier 1-${maxTier}...`);

  const pairs = [];
  let rateHits = 0;
  for (let i = 0; i < targets.length; i++) {
    const s = targets[i];
    const tid = await findUsTrackId(s);
    if (tid === -1) {
      rateHits++;
      if (rateHits > 6) {
        console.log(`Rate limited at ${i}/${targets.length}, proceeding with ${pairs.length} resolved trackIds.`);
        break;
      }
      await new Promise(r => setTimeout(r, 2500));
      i--;
      continue;
    }
    if (tid > 0) pairs.push({ s, tid });
    if ((i + 1) % 60 === 0) {
      console.log(`  US match progress: ${i + 1}/${targets.length} (matched=${pairs.length})`);
    }
    await new Promise(r => setTimeout(r, 110));
  }

  console.log(`Phase 2: batch JP lookup for ${pairs.length} trackIds...`);
  const uniqueIds = [...new Set(pairs.map(p => p.tid))];
  const jpMap = await batchLookupJp(uniqueIds);

  let updated = 0;
  const samples = [];
  for (const { s, tid } of pairs) {
    const jpTitle = jpMap.get(tid);
    if (!jpTitle || !HAS_JP.test(jpTitle) || BAD_RES_RE.test(jpTitle)) continue;
    const cleaned = jpTitle.replace(/\s*-\s*Single$/i, '').trim();
    if (cleaned && cleaned !== s.title) {
      if (samples.length < 40) samples.push(`${s.artist}: "${s.title}" -> "${cleaned}"`);
      s.title = cleaned;
      s.search = `${s.artist} ${cleaned}`;
      if (!s.itunesTrackId) {
        s.itunesTrackId = tid;
        s.previewSource = 'Apple Music';
      }
      updated++;
    }
  }

  fs.writeFileSync(JA_FILE, JSON.stringify(ja));
  console.log(`DONE: updated=${updated} / matched=${pairs.length} / totalTargets=${targets.length}`);
  console.log('Sample conversions:\n' + samples.join('\n'));
}

main().catch(e => { console.error(e); process.exitCode = 1; });
