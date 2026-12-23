'use strict';
/* Zero-dependency Firestore REST helper for Cloud Run (uses metadata server ADC token).
   Falls back silently to no-op when running locally without GCP metadata server. */

const PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT || process.env.FIRESTORE_PROJECT || 'lunar-truck-04flp';
const DATABASE_ID = process.env.FIRESTORE_DATABASE || 'jinqu-quiz-db';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;

let tokenCache = { token: null, exp: 0 };
let disabled = false;

async function getAccessToken() {
  if (disabled) return null;
  if (tokenCache.token && Date.now() < tokenCache.exp) return tokenCache.token;
  if (process.env.FIRESTORE_ACCESS_TOKEN) {
    return process.env.FIRESTORE_ACCESS_TOKEN;
  }
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 1500);
  try {
    const r = await fetch(
      'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
      { headers: { 'Metadata-Flavor': 'Google' }, signal: c.signal }
    );
    if (!r.ok) { disabled = true; return null; }
    const j = await r.json();
    if (!j.access_token) { disabled = true; return null; }
    tokenCache = {
      token: j.access_token,
      exp: Date.now() + Math.max(60, (j.expires_in || 300) - 60) * 1000,
    };
    return tokenCache.token;
  } catch {
    disabled = true;
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function fsFetch(url, opts = {}) {
  const token = await getAccessToken();
  if (!token) return null;
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 4000);
  try {
    const r = await fetch(url, {
      ...opts,
      signal: c.signal,
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        ...(opts.headers || {}),
      },
    });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

function toValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  return { stringValue: String(v) };
}

function fromFields(fields = {}) {
  const out = {};
  for (const [k, val] of Object.entries(fields)) {
    if ('stringValue' in val) out[k] = val.stringValue;
    else if ('integerValue' in val) out[k] = Number(val.integerValue);
    else if ('doubleValue' in val) out[k] = Number(val.doubleValue);
    else if ('booleanValue' in val) out[k] = val.booleanValue;
    else if ('nullValue' in val) out[k] = null;
  }
  return out;
}

async function loadPreviewCache() {
  const map = new Map();
  let pageToken = '';
  for (let page = 0; page < 10; page++) {
    const url = `${BASE}/preview_cache?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const j = await fsFetch(url);
    if (!j || !Array.isArray(j.documents)) break;
    for (const doc of j.documents) {
      const idStr = doc.name.split('/').pop();
      const id = Number(idStr);
      if (Number.isFinite(id)) map.set(id, fromFields(doc.fields));
    }
    if (!j.nextPageToken) break;
    pageToken = j.nextPageToken;
  }
  return map;
}

async function savePreviewCacheEntry(songId, info) {
  if (!songId || !info) return;
  const fields = {
    previewSource: toValue(info.previewSource || ''),
    updatedAt: toValue(Date.now()),
  };
  if (info.itunesTrackId) fields.itunesTrackId = toValue(Number(info.itunesTrackId));
  await fsFetch(`${BASE}/preview_cache/${encodeURIComponent(songId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields }),
  });
}

async function loadLeaderboard() {
  const doc = await fsFetch(`${BASE}/leaderboard/top10`);
  if (doc && doc.fields && doc.fields.entriesJson && doc.fields.entriesJson.stringValue) {
    try {
      const parsed = JSON.parse(doc.fields.entriesJson.stringValue);
      if (Array.isArray(parsed)) {
        return parsed
          .filter(e => e && typeof e.score === 'number')
          .sort((a, b) => b.score - a.score || String(b.at || '').localeCompare(String(a.at || '')))
          .slice(0, 10);
      }
    } catch {}
  }
  return [];
}

async function saveLeaderboardTop10(entries) {
  const top10 = (Array.isArray(entries) ? entries : [])
    .filter(e => e && typeof e.score === 'number')
    .sort((a, b) => b.score - a.score || String(b.at || '').localeCompare(String(a.at || '')))
    .slice(0, 10);
  await fsFetch(`${BASE}/leaderboard/top10`, {
    method: 'PATCH',
    body: JSON.stringify({
      fields: {
        entriesJson: toValue(JSON.stringify(top10)),
        updatedAt: toValue(Date.now()),
      },
    }),
  });
}

module.exports = {
  loadPreviewCache,
  savePreviewCacheEntry,
  loadLeaderboard,
  saveLeaderboardTop10,
};
