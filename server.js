'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const ROOT = __dirname;
const PUB = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const SONGS_FILE = path.join(DATA_DIR, 'songs.json');
const zlib = require('zlib');
const fsStore = require('./firestore-store');
const LB_FILE = path.join(DATA_DIR, 'leaderboard.json');
const ROOMS_FILE = path.join(DATA_DIR, 'rooms.json');
const PORT = process.env.PORT || 3000;

const CAT_DIR = path.join(DATA_DIR, 'catalog');
let songs = [];
try {
  const catLangs = ['yue', 'zh', 'en', 'ja', 'ko'];
  if (fs.existsSync(path.join(CAT_DIR, 'yue.json'))) {
    for (const lang of catLangs) {
      const f = path.join(CAT_DIR, `${lang}.json`);
      if (!fs.existsSync(f)) continue;
      const list = JSON.parse(fs.readFileSync(f, 'utf8'));
      for (const s of list) {
        s.language = lang; // Enforce directory-level language isolation
        songs.push(s);
      }
    }
  } else {
    songs = JSON.parse(fs.readFileSync(SONGS_FILE, 'utf8'));
  }
} catch (e) { console.error('catalog load failed', e.message); }
let leaderboard = [];
try { leaderboard = JSON.parse(fs.readFileSync(LB_FILE, 'utf8')); } catch {}

const rooms = new Map();
const recent = new Map(); // playerKey -> [songIds]
try {
  const saved = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
  const cutoff = Date.now() - 6 * 60 * 60 * 1000;
  if (Array.isArray(saved)) {
    for (const r of saved) {
      if (r && r.code && r.updatedAt > cutoff && r.players && r.players.length > 0) {
        rooms.set(r.code, r);
      }
    }
  }
} catch {}

let roomsTimer = null;
function saveRooms() {
  clearTimeout(roomsTimer);
  roomsTimer = setTimeout(() => {
    try {
      const list = [...rooms.values()].filter(r => r.players && r.players.length > 0).slice(-200);
      fs.writeFile(ROOMS_FILE, JSON.stringify(list), () => {});
    } catch {}
  }, 400);
}

let songsTimer = null;
function saveSongs() {
  clearTimeout(songsTimer);
  songsTimer = setTimeout(() => {
    try { fs.writeFile(SONGS_FILE, JSON.stringify(songs, null, 1), () => {}); } catch {}
  }, 1500);
}

function saveLB() {
  fs.writeFile(LB_FILE, JSON.stringify(leaderboard, null, 1), () => {});
}

const LANGS = ['en', 'yue', 'zh', 'ja', 'ko'];
const MODES = ['classic', 'buzzer', 'survival', 'challenge'];
const HOT = /熱門|Hits|金曲/i;
const FALLBACK_NOTE = '主要試聽：Apple Music／Deezer／QQ Music（按語言智能排序；其餘平台暫無免授權原唱直連）';
const previewCache = new Map(); // songId -> { data, exp }
const inFlightPreviews = new Map(); // songId -> Promise<preview|null>
let appleBackoffUntil = 0; // Circuit breaker when iTunes Search returns 429/403
const PREVIEW_TTL_MS = 15 * 60 * 1000;
const ITUNES_COUNTRY = { yue: 'HK', zh: 'TW', ja: 'JP', ko: 'KR', en: 'US' };
const LANG_SOURCES = {
  yue: ['Apple Music', 'QQ Music', 'Deezer'],
  zh: ['Apple Music', 'QQ Music', 'Deezer'],
  en: ['Apple Music', 'Deezer', 'QQ Music'],
  ja: ['Apple Music', 'Deezer', 'QQ Music'],
  ko: ['Apple Music', 'Deezer', 'QQ Music'],
};

// Load vocal gender map (F / M / X) for gender-matched artist quiz distractors
const ARTIST_GENDER_FILE = path.join(DATA_DIR, 'artist-gender.json');
const ARTIST_GENDER = new Map();
try {
  const rawG = JSON.parse(fs.readFileSync(ARTIST_GENDER_FILE, 'utf8'));
  for (const [k, v] of Object.entries(rawG)) {
    if (k.startsWith('_')) continue;
    const norm = String(k).toLowerCase().replace(/[\s\-_.,·・]+/g, '').trim();
    if (norm) ARTIST_GENDER.set(norm, v);
    const noParen = String(k).toLowerCase().replace(/[\(\[（【].*?[\)\]）】]/g, '').replace(/[\s\-_.,·・]+/g, '').trim();
    if (noParen && !ARTIST_GENDER.has(noParen)) ARTIST_GENDER.set(noParen, v);
  }
} catch {}
function artistGenderOf(artist) {
  const raw = String(artist || '');
  const full = raw.toLowerCase().replace(/[\s\-_.,·・]+/g, '').trim();
  if (ARTIST_GENDER.has(full)) return ARTIST_GENDER.get(full);
  const noParen = raw.toLowerCase().replace(/[\(\[（【].*?[\)\]）】]/g, '').replace(/[\s\-_.,·・]+/g, '').trim();
  if (ARTIST_GENDER.has(noParen)) return ARTIST_GENDER.get(noParen);
  return null;
}
const id = () => crypto.randomBytes(6).toString('hex');
const code = () => {
  let c;
  do { c = String(Math.floor(1000 + Math.random() * 9000)); } while (rooms.has(c));
  return c;
};
const shuffle = a => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const songMap = new Map(songs.map(s => [s.id, s]));
const songsByLang = Object.fromEntries(LANGS.map(l => [l, songs.filter(s => s.language === l)]));

// Dedicated Artist-Mode catalog (data/catalog/artists/) — isolated single-tier pool per artist (maxPop > 90, >=20 tracks, up to 250)
const ARTIST_MODE_DIR = path.join(DATA_DIR, 'catalog', 'artists');
const ARTIST_MODE_GROUPS = ['zh_yue', 'en', 'ja', 'ko'];
let artistModeIndex = { totals: { artists: 0, tracks: 0 }, groups: {} };
const artistModePools = new Map(); // `${group}:${artist}` -> Track[]
const artistModeSongMap = new Map(); // id -> Track
try {
  artistModeIndex = JSON.parse(fs.readFileSync(path.join(ARTIST_MODE_DIR, 'index.json'), 'utf8'));
  for (const grp of ARTIST_MODE_GROUPS) {
    const grpObj = JSON.parse(fs.readFileSync(path.join(ARTIST_MODE_DIR, `${grp}.json`), 'utf8'));
    for (const [artName, list] of Object.entries((grpObj && grpObj.artists) || {})) {
      artistModePools.set(`${grp}:${artName}`, list);
      for (const t of list) {
        if (!songMap.has(t.id)) artistModeSongMap.set(t.id, t);
      }
    }
  }
} catch {}
function getArtistModePool(group, artist) {
  if (!artist) return [];
  if (group && artistModePools.has(`${group}:${artist}`)) return artistModePools.get(`${group}:${artist}`);
  for (const grp of ARTIST_MODE_GROUPS) {
    if (artistModePools.has(`${grp}:${artist}`)) return artistModePools.get(`${grp}:${artist}`);
  }
  return [];
}

// Dedicated Guess-Artist (估歌手) catalog (data/catalog/guess-artist/) — independent 5-tier artist-rank system
const GUESS_ARTIST_DIR = path.join(DATA_DIR, 'catalog', 'guess-artist');
let guessArtistSongs = [];
const guessArtistSongMap = new Map();
try {
  for (const lang of LANGS) {
    const arr = JSON.parse(fs.readFileSync(path.join(GUESS_ARTIST_DIR, `${lang}.json`), 'utf8'));
    for (const s of arr) {
      guessArtistSongs.push(s);
      if (!songMap.has(s.id) && !artistModeSongMap.has(s.id)) guessArtistSongMap.set(s.id, s);
    }
  }
} catch {}
if (!guessArtistSongs.length) guessArtistSongs = songs;

const songById = i => songMap.get(i) || artistModeSongMap.get(i) || guessArtistSongMap.get(i);

const META_FILE = path.join(DATA_DIR, 'catalog-meta.json');
let cachedMeta = null;
let cachedStatsBuf = null;
let cachedStatsGz = null;

function rebuildStatsCache() {
  if (!cachedMeta) {
    try {
      cachedMeta = JSON.parse(fs.readFileSync(META_FILE, 'utf8'));
    } catch {
      cachedMeta = {
        total: songs.length,
        previewTracked: songs.filter(s => s.previewSource).length,
        byLanguage: Object.fromEntries(LANGS.map(l => [l, (songsByLang[l] || []).length])),
        collections: Object.fromEntries(LANGS.map(l => [l, [...new Set((songsByLang[l] || []).map(s => s.collection))]])),
        genresByLanguage: Object.fromEntries(LANGS.map(l => {
          const counts = {};
          for (const s of (songsByLang[l] || [])) counts[s.genre] = (counts[s.genre] || 0) + 1;
          return [l, Object.entries(counts).filter(([, c]) => c >= 5).map(([g]) => g)];
        })),
      };
    }
  }
  const payload = {
    total: songs.length,
    previewTracked: songs.filter(s => s.previewSource).length,
    fallbackNote: FALLBACK_NOTE,
    byLanguage: cachedMeta.byLanguage,
    collections: cachedMeta.collections,
    genresByLanguage: cachedMeta.genresByLanguage,
  };
  cachedStatsBuf = Buffer.from(JSON.stringify(payload), 'utf8');
  cachedStatsGz = zlib.gzipSync(cachedStatsBuf);
}
rebuildStatsCache();

function parseLanguages(s = {}) {
  let arr = [];
  if (Array.isArray(s.languages)) {
    arr = s.languages;
  } else if (typeof s.languages === 'string' && s.languages.trim()) {
    arr = s.languages.split(',').map(x => x.trim());
  } else if (s.language) {
    arr = [s.language];
  }
  const clean = [...new Set(arr.filter(l => LANGS.includes(l)))];
  return clean.length ? clean : ['yue'];
}

function settings(s = {}) {
  const seg = s.segment === 'chorus' ? 'chorus' : 'intro';
  let yearFrom = Math.max(1990, Math.min(2026, +s.yearFrom || 1990));
  let yearTo = Math.max(1990, Math.min(2026, +s.yearTo || 2026));
  if (yearFrom > yearTo) [yearFrom, yearTo] = [yearTo, yearFrom];
  const languages = parseLanguages(s);
  const play = ['title', 'artist', 'artist_focus'].includes(s.play) ? s.play : 'title';
  const defaultFocusGroup = (languages[0] === 'yue' || languages[0] === 'zh') ? 'zh_yue' : languages[0];
  const focusGroup = ARTIST_MODE_GROUPS.includes(s.focusGroup) ? s.focusGroup : defaultFocusGroup;
  const focusArtist = String(s.focusArtist || '').trim().slice(0, 60);
  return {
    mode: MODES.includes(s.mode) ? s.mode : 'classic',
    play,
    focusGroup,
    focusArtist,
    language: languages[0],
    languages,
    tier: [1, 2, 3, 4].includes(+s.tier) ? +s.tier : 2,
    genre: s.genre || 'all',
    collection: s.collection || 'all',
    segment: 'intro',
    clipSeconds: [3, 5, 8, 10, 15, 20].includes(+s.clipSeconds) ? +s.clipSeconds : 10,
    seconds: [10, 15, 20, 30].includes(+s.seconds) ? +s.seconds : 15,
    questions: [5, 10, 15, 20].includes(+s.questions) ? +s.questions : 10,
    options: [4, 6, 8].includes(+s.options) ? +s.options : 8,
    yearFrom,
    yearTo,
  };
}

function matchesCollection(x, col) {
  if (!col || col === 'all') return true;
  if (x.collection === col) return true;
  // In Japan, mainstream J-POP Hits naturally include J-Drama themes & Anime hits
  if (x.language === 'ja' && col === 'J-POP Hits 熱播') {
    return x.collection === '日本經典日劇' || x.collection === '動漫歌曲';
  }
  return false;
}

const COVER_TRACK_RE = /(?:\bcover\s*(?:ver(?:sion)?|song|by)|\(cover\)|\[cover\]|翻唱|致敬|tribute|\bremake\b|originally\s+by|made\s+famous\s+by|in\s+the\s+style\s+of|原唱\s*[:：]|滾石撞樂隊|40團拚經典)/i;
function isCoverTrack(s) {
  return COVER_TRACK_RE.test(String((s && s.title) || '') + ' ' + String((s && s.artist) || ''));
}

function pool(st) {
  if (st.play === 'artist_focus') {
    return getArtistModePool(st.focusGroup, st.focusArtist);
  }
  const srcSongs = st.play === 'artist' ? guessArtistSongs : songs;
  const isHot = st.genre === 'tophits';
  const target = isHot ? 1 : st.tier;
  const need = totalQ(st);
  const langSet = new Set(st.languages || [st.language]);
  const base = srcSongs.filter(x =>
    langSet.has(x.language) &&
    x.year >= st.yearFrom &&
    x.year <= st.yearTo &&
    (st.genre === 'all' || st.genre === 'tophits' || x.genre === st.genre) &&
    matchesCollection(x, st.collection) &&
    (st.play !== 'artist' || !isCoverTrack(x))
  );
  // Each tier draws from its OWN difficulty band first; widen only when a narrow filter is short
  const orderByTier = {
    1: [1, 2, 3, 4, 5],
    2: [2, 1, 3, 4, 5],
    3: [3, 4, 2, 5, 1],
    4: [5, 4, 3, 2, 1],
  };
  const order = orderByTier[target] || [target, 2, 3, 1, 4, 5];
  const out = [];
  for (const t of order) {
    for (const s of base) {
      if (s.tier === t) out.push(s);
    }
    if (out.length >= need) return out;
  }
  return out;
}

function similar(song, st, n, used) {
  if (st.play === 'artist_focus') {
    const artistPool = getArtistModePool(st.focusGroup, st.focusArtist);
    const picked = [];
    const pickedIds = new Set([song.id]);
    const seen = new Set();
    for (const s of used) {
      seen.add(s);
      const tk = normTitleKey(s);
      if (tk) seen.add(tk);
    }
    for (const x of shuffle(artistPool)) {
      if (picked.length >= n) break;
      const lbl = cleanOptionTitle(x.title);
      const tk = normTitleKey(lbl);
      if (pickedIds.has(x.id) || seen.has(lbl) || (tk && seen.has(tk))) continue;
      picked.push(x);
      pickedIds.add(x.id);
      seen.add(lbl);
      if (tk) seen.add(tk);
    }
    return picked;
  }
  const srcSongs = st.play === 'artist' ? guessArtistSongs : songs;
  const val = x => st.play === 'artist' ? x.artist : x.title;
  const targetTier = st.tier || song.tier || 2;
  const base = srcSongs.filter(x => x.language === song.language && x.id !== song.id && !used.has(val(x)));

  // Tier-distance score: strongly reward matching tier and penalize big tier gaps
  const score = x =>
    (x.genre === song.genre ? 3 : 0) +
    (x.collection === song.collection ? 5 : 0) +
    (Math.abs(x.year - song.year) <= 5 ? 2 : 0) +
    (Math.abs(val(x).length - val(song).length) <= 2 ? 1 : 0) +
    (x.tier === song.tier ? 6 : -Math.abs((x.tier || 2) - targetTier) * 4);

  // Ordered candidate pools from strictest (same tier + collection/genre) to broadest fallback
  const inCol = st.collection && st.collection !== 'all'
    ? base.filter(x => matchesCollection(x, st.collection))
    : [];
  const inGen = st.genre && st.genre !== 'all' && st.genre !== 'tophits'
    ? base.filter(x => x.genre === st.genre)
    : [];
  const scopeBase = inCol.length >= n ? inCol : inGen.length >= n ? inGen : base;

  // Hard tier filtering rules so players cannot eliminate fake answers by fame gap
  const tierMatch = t => {
    if (targetTier === 4) return t >= 4;             // 印度：優先 Tier 4/5
    if (targetTier === 3) return t === 3;            // 重度：優先純 Tier 3
    if (targetTier === 2) return t === 2;            // 中度：優先純 Tier 2
    return t === 1;                                   // 輕度：優先純 Tier 1
  };
  const tierCompat = t => {
    if (targetTier === 4) return t >= 3;             // 印度：優先 Tier 3/4/5，唔出 Tier 1/2
    if (targetTier === 3) return t === 3 || t === 4; // 重度：優先 Tier 3/4，唔出 Tier 1
    if (targetTier === 2) return t === 1 || t === 2; // 中度：優先 Tier 1/2
    return t <= 2;                                    // 輕度：優先 Tier 1/2，唔出 Tier 3/4/5
  };
  const tierSafe = t => {
    if (targetTier >= 3) return t >= 2;              // 重度／印度最後防線仍唔出 Tier 1
    return t <= 3;                                    // 輕度／中度盡量唔出 Tier 4/5
  };

  const baseTiers = [
    scopeBase.filter(x => tierMatch(x.tier)),
    base.filter(x => tierMatch(x.tier)),
    scopeBase.filter(x => tierCompat(x.tier)),
    base.filter(x => tierCompat(x.tier)),
    base.filter(x => tierSafe(x.tier)),
    base,
  ];
  const songGender = st.play === 'artist' ? artistGenderOf(song.artist) : null;
  const tiers = songGender
    ? [
        ...baseTiers.map(arr => arr.filter(x => artistGenderOf(x.artist) === songGender)),
        // Only fall back to untagged artists if same-gender pool is somehow exhausted (still exclude opposite F/M!)
        ...baseTiers.map(arr => arr.filter(x => {
          const g = artistGenderOf(x.artist);
          return !g || g === songGender || g === 'X';
        })),
        base,
      ]
    : baseTiers;

  const normKeys = x => {
    if (st.play !== 'artist') {
      const tk = normTitleKey(x.title);
      return tk ? [tk] : [];
    }
    const raw = String(x.artist || '').toLowerCase();
    const out = new Set();
    const base = normArtistKey(raw);
    if (base) out.add(base);
    const re = /[\(\[（【]([^\)\]）】]+)[\)\]）】]/g;
    let m;
    while ((m = re.exec(raw))) {
      const inner = m[1].replace(/feat\.?.*$|ft\.?.*$/i, '').replace(/[\s\-_.,·・'’]+/g, '').trim();
      if (inner && inner.length >= 2) out.add(inner);
    }
    return [...out];
  };
  const labelKeys = s => {
    if (st.play !== 'artist') {
      const tk = normTitleKey(s);
      return tk ? [tk] : [];
    }
    return normKeys({ artist: s });
  };
  const picked = [];
  const pickedIds = new Set([song.id]);
  const seenLabels = new Set();
  for (const s of used) {
    seenLabels.add(s);
    for (const k of labelKeys(s)) seenLabels.add(k);
  }

  for (const cand of tiers) {
    if (picked.length >= n) break;
    const ranked = shuffle(cand).sort((a, b) => score(b) - score(a));
    for (const x of ranked) {
      if (picked.length >= n) break;
      const lbl = val(x);
      const keys = normKeys(x);
      if (pickedIds.has(x.id) || seenLabels.has(lbl) || keys.some(k => seenLabels.has(k))) continue;
      picked.push(x);
      pickedIds.add(x.id);
      seenLabels.add(lbl);
      for (const k of keys) seenLabels.add(k);
    }
  }
  return picked;
}

const OPTION_TAG_RE = /\s*[(\[（【](?:[^()\[\]（）【】]*?(?:主題曲|主题曲|插曲|片尾曲|片頭曲|廣告|宣传曲|宣傳曲|印象曲|印像曲|花絮|週年|周年|特別行政區|微電影|劇集|剧集|電影|电影|電視劇|电视剧|連續劇|连续剧|日劇|韓劇|TVBS?|ViuTV|Remaster|Live|Acoustic|Version|Ver\.?|Mix|Edit|Feat\.?|Ft\.?|with\s+|粵語|粤语|國語|国语|廣東話|廣東版|Mandarin|Cantonese|Original|Radio|Mono|Stereo|OST|Soundtrack|From\s+THE\s+FIRST\s+TAKE|Theme|Ending|Opening|歌曲|原聲|電影版|首唱會|音樂永續|音樂劇|競選|推廣|動畫|電視|網劇|台慶劇|舞台劇|合唱|獨唱|錄音|專輯|發行|宣傳|香港|ドラマ|アニメ|映画|主題歌|エンディング|オープニング|挿入歌|イメージソング|CM|주제가|삽입곡|홍보)[^()\[\]（）【】]*)[)\]）】]/gi;
const OPTION_INNER_TAG_RE = /\s*[(\[（][^()\[\]（）]*?[《「【][^》」】]*?[》」】][^()\[\]（）]*?(?:主題曲|主题曲|插曲|片尾曲|片頭曲|主題歌|宣傳|廣告|電影|電視|劇集|連續劇|日劇|韓劇|ドラマ|アニメ|映画|OST)[^()\[\]（）]*?[)\]）]/gi;
const OPTION_SUFFIX_RE = /\s*[-–—]\s*(?:《[^》]+》.*|(?:電影|电影|劇集|剧集|電視劇|电视剧|連續劇|日劇|韓劇|TVBS?|ViuTV|From\s+THE\s+FIRST\s+TAKE|OST|Soundtrack|Theme|ドラマ|アニメ|映画).*|(?:粵語|粤语|國語|国语|廣東|中文|日文|英文|Mandarin|Cantonese|Remaster|Live|Acoustic|Version).*)$/i;

function cleanOptionTitle(title) {
  const raw = String(title || '').trim();
  let cur = raw;
  for (let i = 0; i < 3; i++) {
    const next = cur
      .replace(OPTION_INNER_TAG_RE, '')
      .replace(OPTION_TAG_RE, '')
      .replace(OPTION_SUFFIX_RE, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (next === cur) break;
    cur = next;
  }
  return cur || raw;
}

function makeRound(room, song, idx) {
  const st = room.settings;
  const val = x => st.play === 'artist' ? x.artist : cleanOptionTitle(x.title);
  const opts = shuffle([song, ...similar(song, st, st.options - 1, new Set([val(song)]))]);
  const isFinal = !room.solo && st.mode !== 'buzzer' && room.players.length > 1 && idx === totalQ(st) - 1;
  return {
    songId: song.id,
    options: opts.map(x => ({ songId: x.id, label: val(x) })),
    startedAt: 0,
    countdownUntil: !room.solo ? Date.now() + 3000 : 0,
    deadline: 0,
    phase: 'waiting',
    answers: {},
    toolsUsed: {},
    extendsUsed: {},
    revealUntil: 0,
    preview: null,
    isFinal,
  };
}

function totalQ(st) {
  return st.mode === 'survival' ? 20 : st.mode === 'challenge' ? 15 : st.questions;
}

function normArtistKey(artist) {
  return String(artist || '')
    .toLowerCase()
    .replace(/[\(\[（【].*?[\)\]）】]/g, '')
    .replace(/feat\.?.*$|ft\.?.*$|&.*$/i, '')
    .replace(/[\s\-_.,·・]+/g, '')
    .trim() || String(artist || '').toLowerCase();
}

function normTitleKey(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]|（[^）]*）|【[^】]*】/g, '')
    .replace(/[\s\-_.,·・'"`!?！？]+/g, '')
    .trim();
}

function decadeOf(y) {
  return y < 2000 ? '1990s' : y < 2010 ? '2000s' : y < 2020 ? '2010s' : '2020s';
}

function pickDiverse(cand, need, seenIds, balanceDecades = false) {
  // Shuffle first, then push recently-seen songs to the back
  const ordered = shuffle(cand).sort((a, b) =>
    (seenIds.has(a.id) ? 1 : 0) - (seenIds.has(b.id) ? 1 : 0)
  );
  // Deduplicate normalized titles & limit artist repetition
  const unique = [];
  const usedTitles = new Set();
  for (const s of ordered) {
    const tk = normTitleKey(s.title);
    if (tk && usedTitles.has(tk)) continue;
    if (tk) usedTitles.add(tk);
    unique.push(s);
  }

  if (balanceDecades) {
    // Spread across 1990s / 2000s / 2010s / 2020s round-robin while still respecting artist diversity
    const byDec = new Map();
    for (const s of unique) {
      const d = decadeOf(s.year || 2020);
      if (!byDec.has(d)) byDec.set(d, []);
      byDec.get(d).push(s);
    }
    const decKeys = shuffle([...byDec.keys()]);
    const picked = [];
    const artistCount = new Map();
    let progressed = true;
    while (picked.length < need && progressed) {
      progressed = false;
      for (const d of decKeys) {
        if (picked.length >= need) break;
        const list = byDec.get(d);
        if (!list || !list.length) continue;
        // Prefer an artist not yet picked in this match
        let idx = list.findIndex(s => !artistCount.has(normArtistKey(s.artist)));
        if (idx === -1) idx = 0;
        const [s] = list.splice(idx, 1);
        const ak = normArtistKey(s.artist);
        artistCount.set(ak, (artistCount.get(ak) || 0) + 1);
        picked.push(s);
        progressed = true;
      }
    }
    return shuffle(picked);
  }

  const byArtist = new Map();
  for (const s of unique) {
    const k = normArtistKey(s.artist);
    if (!byArtist.has(k)) byArtist.set(k, []);
    byArtist.get(k).push(s);
  }
  const artistKeys = shuffle([...byArtist.keys()]);
  const picked = [];
  let pass = 0;
  while (picked.length < need) {
    let addedThisPass = 0;
    for (const k of artistKeys) {
      if (picked.length >= need) break;
      const list = byArtist.get(k);
      if (list && list[pass]) {
        picked.push(list[pass]);
        addedThisPass++;
      }
    }
    if (addedThisPass === 0) break;
    pass++;
  }
  return shuffle(picked);
}

// Rebalanced difficulty mixes: deep replayable pools + clear difficulty step-up across 輕 / 中 / 重 / 印度
const TIER_MIX = {
  1: [[1, 1.0]],                           // 輕度：100% Tier 1（後備順序 T2 → T3 → T4 → T5）
  2: [[2, 0.70], [1, 0.30]],               // 中度：70% Tier 2 + 30% Tier 1
  3: [[3, 0.75], [4, 0.25]],               // 重度：75% Tier 3 + 25% Tier 4
  4: [[5, 0.60], [4, 0.40]],               // 印度：60% Tier 5 + 40% Tier 4
};

function pickForLang(langBase, need, mix, seenIds, balanceDecades, chosenIds, chosenTitles) {
  const gotAll = [];
  for (const [tierVal, ratio] of mix) {
    const quota = Math.max(1, Math.round(need * ratio));
    const rem = need - gotAll.length;
    if (rem <= 0) break;
    const take = Math.min(quota, rem);
    const bucket = langBase.filter(x => x.tier === tierVal && !chosenIds.has(x.id) && !chosenTitles.has(normTitleKey(x.title)));
    for (const s of pickDiverse(bucket, take, seenIds, balanceDecades)) {
      gotAll.push(s);
      chosenIds.add(s.id);
      const tk = normTitleKey(s.title);
      if (tk) chosenTitles.add(tk);
    }
  }
  if (gotAll.length < need) {
    // Fall back strictly by nearest tier (across 1..5), preferring highest popularity
    const primaryTier = mix[0] ? mix[0][0] : 2;
    const tierOrder = [1, 2, 3, 4, 5].sort((a, b) => Math.abs(a - primaryTier) - Math.abs(b - primaryTier) || a - b);
    for (const t of tierOrder) {
      const rem = need - gotAll.length;
      if (rem <= 0) break;
      const remPool = langBase
        .filter(x => x.tier === t && !chosenIds.has(x.id) && !chosenTitles.has(normTitleKey(x.title)))
        .sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
      for (const s of pickDiverse(remPool.slice(0, Math.max(rem * 4, 24)), rem, seenIds, balanceDecades)) {
        gotAll.push(s);
        chosenIds.add(s.id);
        const tk = normTitleKey(s.title);
        if (tk) chosenTitles.add(tk);
      }
    }
  }
  return gotAll;
}

function pickByDifficulty(st, need, seenIds) {
  if (st.play === 'artist_focus') {
    const artistPool = getArtistModePool(st.focusGroup, st.focusArtist);
    if (artistPool.length < need) return [];
    return pickDiverse(artistPool, need, seenIds, false).slice(0, need);
  }
  const srcSongs = st.play === 'artist' ? guessArtistSongs : songs;
  const isHot = st.genre === 'tophits';
  const target = isHot ? 1 : st.tier;
  const balanceDecades = (st.yearTo - st.yearFrom) >= 20;
  const langs = (Array.isArray(st.languages) && st.languages.length) ? st.languages : [st.language];
  const langSet = new Set(langs);
  const base = srcSongs.filter(x =>
    langSet.has(x.language) &&
    x.year >= st.yearFrom &&
    x.year <= st.yearTo &&
    (st.genre === 'all' || st.genre === 'tophits' || x.genre === st.genre) &&
    matchesCollection(x, st.collection) &&
    (st.play !== 'artist' || !isCoverTrack(x))
  );
  if (base.length < need) return [];
  const mix = TIER_MIX[target] || [[target, 1.0]];
  const chosen = [];
  const chosenIds = new Set();
  const chosenTitles = new Set();

  if (langs.length > 1) {
    // Strictly even quotas across selected languages (e.g. 10/3 => 4,3,3; 10/2 => 5,5; 10/5 => 2,2,2,2,2)
    const order = shuffle(langs);
    const baseQuota = Math.floor(need / order.length);
    const extra = need % order.length;
    order.forEach((lang, idx) => {
      const q = baseQuota + (idx < extra ? 1 : 0);
      if (q <= 0) return;
      const langBase = base.filter(x => x.language === lang);
      chosen.push(...pickForLang(langBase, q, mix, seenIds, balanceDecades, chosenIds, chosenTitles));
    });
  } else {
    chosen.push(...pickForLang(base, need, mix, seenIds, balanceDecades, chosenIds, chosenTitles));
  }

  if (chosen.length < need) {
    const fallback = pool(st).filter(x => !chosenIds.has(x.id) && !chosenTitles.has(normTitleKey(x.title)));
    for (const s of pickDiverse(fallback, need - chosen.length, seenIds, balanceDecades)) {
      chosen.push(s);
      chosenIds.add(s.id);
    }
  }
  return shuffle(chosen).slice(0, need);
}

function publicRoom(room, playerId) {
  const r = room.rounds[room.current];
  const me = room.players.find(p => p.id === playerId);
  const reveal = r && (r.phase === 'reveal' || room.phase === 'finished');
  return {
    code: room.code,
    solo: room.solo,
    phase: room.phase,
    hostId: room.hostId,
    settings: room.settings,
    players: room.players.map(p => ({
      id: p.id, name: p.name, ready: p.ready, score: p.score,
      buzzWins: p.buzzWins || 0,
      lives: p.lives, alive: p.alive, streak: p.streak, bestStreak: p.bestStreak,
      correct: p.correct, answered: p.answered, totalMs: p.totalMs,
      isHost: p.id === room.hostId,
    })),
    current: room.current,
    total: room.rounds.length,
    round: r ? {
      phase: r.phase,
      startedAt: r.startedAt,
      countdownUntil: r.countdownUntil || 0,
      deadline: r.deadline,
      revealUntil: r.revealUntil,
      isFinal: !!r.isFinal,
      buzzWinner: reveal ? (r.buzzWinner || null) : null,
      options: r.options.map(o => ({ label: o.label })),
      correctIdx: reveal ? r.options.findIndex(o => o.songId === r.songId) : null,
      preview: r.preview,
      nextPreviewUrl: (room.rounds[room.current + 1] && room.rounds[room.current + 1].preview)
        ? room.rounds[room.current + 1].preview.url
        : null,
      myAnswer: me ? r.answers[me.id] || null : null,
      myExtends: me ? (r.extendsUsed && r.extendsUsed[me.id]) || 0 : 0,
      tools: room.solo && me ? me.tools : null,
      song: reveal ? songById(r.songId) : null,
      settlement: reveal
        ? room.players
          .map(p => ({
            playerId: p.id,
            name: p.name,
            totalScore: p.score,
            buzzWins: p.buzzWins || 0,
            ...(r.answers[p.id] || { choice: null, correct: false, ms: null, points: 0, breakdown: null, streak: 0, wonBuzz: false }),
          }))
          .sort((a, b) => room.settings.mode === 'buzzer'
            ? (b.points - a.points || ((b.wonBuzz ? 1 : 0) - (a.wonBuzz ? 1 : 0)) || b.totalScore - a.totalScore || ((a.ms == null ? 1e9 : a.ms) - (b.ms == null ? 1e9 : b.ms)))
            : (b.points - a.points || b.totalScore - a.totalScore))
        : null,
    } : null,
    history: room.history,
    fallbackNote: FALLBACK_NOTE,
  };
}

function touch(room) {
  room.updatedAt = Date.now();
  saveRooms();
}

function finish(room) {
  if (room.phase === 'finished') return;
  room.phase = 'finished';
  for (const p of room.players) {
    if (p.recorded) continue;
    p.recorded = true;
    const entry = {
      name: p.name,
      score: p.score,
      correct: p.correct,
      answered: p.answered,
      bestStreak: p.bestStreak,
      mode: room.settings.mode,
      language: room.settings.language,
      at: new Date().toISOString(),
    };
    leaderboard.push(entry);
  }
  leaderboard = leaderboard
    .sort((a, b) => b.score - a.score || String(b.at || '').localeCompare(String(a.at || '')))
    .slice(0, 10);
  saveLB();
  fsStore.saveLeaderboardTop10(leaderboard).catch(() => {});
  touch(room);
}

function nextRound(room) {
  const r = room.rounds[room.current];
  if (r && r.phase !== 'reveal') return;
  const alive = room.players.filter(p => p.alive);
  if (room.current + 1 >= room.rounds.length || (room.settings.mode === 'survival' && alive.length === 0)) {
    return finish(room);
  }
  if (room.settings.mode === 'challenge' && (room.current + 1) % 5 === 0) {
    const stageCorrect = room.history.slice(-5).reduce((a, h) => a + (h.anyCorrect ? 1 : 0), 0);
    if (stageCorrect < 3) return finish(room);
  }
  room.current++;
  const next = room.rounds[room.current];
  if (next && !room.solo) next.countdownUntil = Date.now() + 3000;
  prefetchRoomPreviews(room, room.current + 1, 2);
  touch(room);
}

function reveal(room) {
  const r = room.rounds[room.current];
  if (!r || r.phase === 'reveal') return;
  r.phase = 'reveal';
  r.revealUntil = Date.now() + (room.solo ? 8000 : 6000);
  // Immediately warm next 2 songs during the 6s reveal window (+ 3s next countdown = 9s total)
  prefetchRoomPreviews(room, room.current + 1, 2);
  const song = songById(r.songId);
  let any = false;
  for (const p of room.players) {
    const a = r.answers[p.id];
    if (!a) {
      p.streak = 0;
      r.answers[p.id] = { choice: null, correct: false, ms: null, points: 0, breakdown: null, streak: 0, wonBuzz: false };
      if (room.settings.mode === 'survival' && p.alive) {
        p.lives--;
        if (p.lives <= 0) p.alive = false;
      }
    } else if (a.correct) any = true;
    else if (room.settings.mode === 'survival' && p.alive) {
      p.lives--;
      if (p.lives <= 0) p.alive = false;
    }
  }
  room.history.push({
    song: { title: song.title, artist: song.artist, year: song.year },
    results: room.players.map(p => ({ name: p.name, ...r.answers[p.id] })),
    anyCorrect: any,
  });
  touch(room);
}

async function fetchJSON(url, ms = 4000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal, headers: { 'user-agent': 'jin-qu-cai-ge-wang-repo' } });
    if ((r.status === 429 || r.status === 403) && url.includes('itunes.apple.com')) {
      appleBackoffUntil = Date.now() + 45000;
    }
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

function buildPreviewSources(song) {
  const base = LANG_SOURCES[song.language] || ['Apple Music', 'Deezer', 'QQ Music'];
  if (song.previewSource && base.includes(song.previewSource)) {
    return [song.previewSource, ...base.filter(s => s !== song.previewSource)];
  }
  return base;
}

const ARTIST_ALIAS_GROUPS = [
  ['陳奕迅', '陈奕迅', 'Eason Chan'], ['張學友', '张学友', 'Jacky Cheung'], ['劉德華', '刘德华', 'Andy Lau'],
  ['郭富城', 'Aaron Kwok'], ['黎明', 'Leon Lai'], ['張國榮', '张国荣', 'Leslie Cheung'],
  ['張敬軒', '张敬轩', 'Hins Cheung'], ['林家謙', '林家谦', 'Terence Lam'], ['MC 張天賦', 'MC Cheung', '張天賦'],
  ['容祖兒', '容祖儿', 'Joey Yung'], ['楊千嬅', '杨千嬅', 'Miriam Yeung'], ['鄭秀文', '郑秀文', 'Sammi Cheng'],
  ['陳慧琳', '陈慧琳', 'Kelly Chen'], ['衛蘭', '卫兰', 'Janice Vidal'], ['謝安琪', '谢安琪', 'Kay Tse'],
  ['古巨基', 'Leo Ku'], ['李克勤', 'Hacken Lee'], ['許志安', '许志安', 'Andy Hui'], ['梁漢文', '梁汉文', 'Edmond Leung'],
  ['王菲', 'Faye Wong'], ['莫文蔚', 'Karen Mok'], ['林憶蓮', '林忆莲', 'Sandy Lam'], ['彭羚', 'Cass Phang'],
  ['陳蕾', '陈蕾', 'Panther Chan'], ['洪嘉豪', 'Kaho Hung'], ['姜濤', '姜涛', 'Keung To'], ['盧瀚霆', '卢瀚霆', 'Anson Lo'],
  ['馮允謙', '冯允谦', 'Jay Fung'], ['周國賢', '周国贤', 'Endy Chow'], ['陳柏宇', '陈柏宇', 'Jason Chan'],
  ['周柏豪', 'Pakho Chau'], ['陳小春', '陈小春', 'Jordan Chan'], ['鄭伊健', '郑伊健', 'Ekin Cheng'],
  ['周杰倫', '周杰伦', 'Jay Chou'], ['林俊傑', '林俊杰', 'JJ Lin'], ['鄧紫棋', '邓紫棋', 'G.E.M.', 'G.E.M.鄧紫棋'],
  ['五月天', 'Mayday'], ['告五人', 'Accusefive'], ['韋禮安', '韦礼安', 'WeiBird'], ['周興哲', '周兴哲', 'Eric Chou'],
  ['李榮浩', '李荣浩', 'Ronghao Li'], ['薛之謙', '薛之谦', 'Joker Xue'], ['毛不易', 'Mao Buyi'],
  ['徐佳瑩', '徐佳莹', 'LaLa Hsu'], ['田馥甄', 'Hebe Tien'], ['蔡依林', 'Jolin Tsai', 'JOLIN蔡依林'],
  ['蘇打綠', '苏打绿', 'Sodagreen'], ['張惠妹', '张惠妹', 'A-Mei', 'aMEI'], ['梁靜茹', '梁静茹', 'Fish Leong'],
  ['孫燕姿', '孙燕姿', 'Stefanie Sun'], ['林宥嘉', 'Yoga Lin'], ['陶喆', 'David Tao'], ['王力宏', 'Wang Leehom'],
  ['米津玄師', 'Kenshi Yonezu'], ['藤井風', 'Fujii Kaze'], ['宇多田ヒカル', 'Hikaru Utada'],
  ['あいみょん', 'Aimyon'], ['優里', 'Yuuri'], ['星野源', 'Gen Hoshino'], ['Official髭男dism', 'Official HIGE DANdism'],
  ['ヨルシカ', 'Yorushika'], ['ずっと真夜中でいいのに。', 'ZUTOMAYO'], ['緑黄色社会', 'Ryokuoushoku Shakai'],
  ['安室奈美恵', 'Namie Amuro'], ['浜崎あゆみ', 'Ayumi Hamasaki'], ['倖田來未', 'Koda Kumi'],
  ['中島美嘉', 'Mika Nakashima'], ['倉木麻衣', 'Mai Kuraki'], ['椎名林檎', 'Sheena Ringo'],
  ['スピッツ', 'Spitz'], ['サザンオールスターズ', 'Southern All Stars'], ['いきものがかり', 'Ikimonogakari'],
];
const ARTIST_ALIAS_MAP = new Map();
for (const grp of ARTIST_ALIAS_GROUPS) {
  const norms = grp.map(g => String(g).toLowerCase().replace(/[\(\[（【].*?[\)\]）】]/g, ' ').replace(/[\s\-_.,'"!?~、。！？·・&＆:：\/]+/g, '').trim()).filter(Boolean);
  for (const n of norms) {
    const prev = ARTIST_ALIAS_MAP.get(n) || new Set();
    for (const x of norms) prev.add(x);
    ARTIST_ALIAS_MAP.set(n, prev);
  }
}
const HAS_NATIVE_SCRIPT = /[\u3040-\u30ff\u4e00-\u9faf\uac00-\ud7af]/;

function buildSearchQueries(song) {
  const cleanArtist = String(song.artist || '').replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  const list = [
    song.search || `${song.artist} ${song.title}`,
    `${cleanArtist} ${song.title}`.trim(),
    song.title,
  ];
  return [...new Set(list.filter(Boolean))];
}

// ---- Strict artist + title matching so we never play the wrong song ----
function normText(t) {
  return String(t || '')
    .toLowerCase()
    .replace(/[\(\[（【].*?[\)\]）】]/g, ' ')
    .replace(/feat\.?.*$|ft\.?.*$/i, ' ')
    .replace(/[\s\-_.,'"!?~、。！？·・&＆:：\/]+/g, '')
    .trim();
}
function artistTokens(song) {
  const raw = String(song.artist || '');
  const tokens = new Set();
  tokens.add(normText(raw));
  const paren = raw.match(/[\(（]([^\)）]+)[\)）]/);
  if (paren) tokens.add(normText(paren[1]));
  tokens.add(normText(raw.replace(/[\(（].*?[\)）]/g, '')));
  // Query artist stored in `search` (e.g. "IVE 化かし愛" -> "IVE")
  if (song.search && song.title && song.search.endsWith(song.title)) {
    tokens.add(normText(song.search.slice(0, song.search.length - song.title.length)));
  }
  for (const tok of [...tokens]) {
    const aliases = ARTIST_ALIAS_MAP.get(tok);
    if (aliases) for (const a of aliases) tokens.add(a);
  }
  return [...tokens].filter(t => t && t.length >= 2);
}
const ZH_VER_RE = /[(（\[【\s](?:國|國語|國語版|mandarin(?:\s*version)?|中文版)[)）\]】\s$]|(?:國語版|Mandarin\s*Version|\(國\)|\(國語\))/i;
const YUE_VER_RE = /[(（\[【\s](?:粵|粵語|粵語版|cantonese(?:\s*version)?|廣東版|廣東話)[)）\]】\s$]|(?:粵語版|Cantonese\s*Version|\(粵\)|\(粵語\))/i;

function isMatch(song, resArtist, resTitle) {
  const rawTitle = String(resTitle || '');
  if (song.language === 'yue' && ZH_VER_RE.test(rawTitle)) return false;
  if (song.language === 'zh' && YUE_VER_RE.test(rawTitle)) return false;
  if (COVER_TRACK_RE.test(rawTitle + ' ' + String(resArtist || '')) && !isCoverTrack(song)) return false;
  const ra = normText(resArtist);
  const rt = normText(rawTitle);
  const st = normText(song.title);
  if (!ra || !rt || !st) return false;
  const artistOk = artistTokens(song).some(tok => ra.includes(tok) || tok.includes(ra));
  const titleOk = rt === st || (st.length >= 2 && (rt.includes(st) || st.includes(rt)));
  if (artistOk && titleOk) return true;
  // Allow exact native-script title match when Deezer/Apple returns romanized/English artist name for CJK/JP/KR song
  if (song.language !== 'en' && rt === st && st.length >= 2 && HAS_NATIVE_SCRIPT.test(song.title) && !HAS_NATIVE_SCRIPT.test(String(resArtist || ''))) {
    return true;
  }
  return false;
}

async function preview(song) {
  if (!song || !song.id) return null;
  const cached = previewCache.get(song.id);
  if (cached && cached.exp > Date.now()) return cached.data;
  if (inFlightPreviews.has(song.id)) return inFlightPreviews.get(song.id);
  const p = _resolvePreview(song).finally(() => inFlightPreviews.delete(song.id));
  inFlightPreviews.set(song.id, p);
  return p;
}

async function _resolvePreview(song) {
  const sources = buildPreviewSources(song);
  const queries = buildSearchQueries(song);
  const country = ITUNES_COUNTRY[song.language] || 'US';

  const remember = data => {
    previewCache.set(song.id, { data, exp: Date.now() + PREVIEW_TTL_MS });
    let dirty = false;
    if (song.previewSource !== data.platform) { song.previewSource = data.platform; dirty = true; }
    if (data.trackUrl && song.trackUrl !== data.trackUrl) { song.trackUrl = data.trackUrl; dirty = true; }
    if (data.itunesTrackId && song.itunesTrackId !== data.itunesTrackId) { song.itunesTrackId = data.itunesTrackId; dirty = true; }
    if (dirty) {
      saveSongs();
      fsStore.savePreviewCacheEntry(song.id, {
        previewSource: song.previewSource,
        itunesTrackId: song.itunesTrackId,
      }).catch(() => {});
    }
    return data;
  };

  // Exact lookup fast path when we already know the iTunes trackId (skip while Apple is rate-limited)
  if (song.itunesTrackId && Date.now() >= appleBackoffUntil) {
    const j = await fetchJSON(`https://itunes.apple.com/lookup?id=${encodeURIComponent(song.itunesTrackId)}&country=${country}`, 4000);
    const hit = (j && j.results && j.results.find(x => x.previewUrl && isMatch(song, x.artistName, x.trackName))) || null;
    if (j && !hit) {
      // Only drop stale id when Apple actually returned a valid JSON response (not on 429/timeout)
      delete song.itunesTrackId;
      saveSongs();
    }
    if (hit) {
      return remember({
        platform: 'Apple Music',
        url: hit.previewUrl,
        artwork: hit.artworkUrl100 || null,
        trackUrl: hit.trackViewUrl || null,
        itunesTrackId: hit.trackId || song.itunesTrackId,
      });
    }
  }

  const tryApple = async url => {
    if (Date.now() < appleBackoffUntil) throw new Error('backoff');
    const j = await fetchJSON(url, 4000);
    const hit = j && j.results && j.results.find(x => x.previewUrl && isMatch(song, x.artistName, x.trackName));
    if (!hit) throw new Error('miss');
    return {
      platform: 'Apple Music',
      url: hit.previewUrl,
      artwork: hit.artworkUrl100 || null,
      trackUrl: hit.trackViewUrl || null,
      itunesTrackId: hit.trackId || null,
    };
  };
  const tryDeezer = async url => {
    const j = await fetchJSON(url, 4000);
    const hit = j && j.data && j.data.find(x => x.preview && isMatch(song, x.artist && x.artist.name, x.title));
    if (!hit) throw new Error('miss');
    return {
      platform: 'Deezer',
      url: hit.preview,
      artwork: (hit.album && hit.album.cover_medium) || null,
      trackUrl: hit.link || null,
    };
  };
  const tryQQ = async rawQuery => {
    const qqPost = async payload => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 3000);
      try {
        const r = await fetch('https://u.y.qq.com/cgi-bin/musicu.fcg', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Referer: 'https://y.qq.com/',
            'User-Agent': 'Mozilla/5.0',
          },
          body: JSON.stringify(payload),
          signal: ctrl.signal,
        });
        if (!r.ok) return null;
        return await r.json();
      } catch {
        return null;
      } finally {
        clearTimeout(t);
      }
    };
    const j = await qqPost({
      req_1: {
        method: 'DoSearchForQQMusicDesktop',
        module: 'music.search.SearchCgiService',
        param: { num_per_page: 5, page_num: 1, query: rawQuery, search_type: 0 },
      },
    });
    const list = j && j.req_1 && j.req_1.data && j.req_1.data.body && j.req_1.data.body.song && j.req_1.data.body.song.list;
    const hit = Array.isArray(list) && list.find(x => isMatch(song, x.singer && x.singer[0] && x.singer[0].name, x.title || x.name || x.songname));
    const mid = hit && (hit.mid || hit.songmid);
    if (!mid) throw new Error('miss');
    const v = await qqPost({
      req: {
        module: 'vkey.GetVkeyServer',
        method: 'CgiGetVkey',
        param: { guid: '10000', songmid: [mid], songtype: [0], uin: '0', loginflag: 1, platform: '20' },
      },
    });
    const info = v && v.req && v.req.data && v.req.data.midurlinfo && v.req.data.midurlinfo[0];
    if (!info || !info.purl) throw new Error('miss');
    return {
      platform: 'QQ Music',
      url: 'https://ws.stream.qqmusic.qq.com/' + info.purl,
      artwork: null,
      trackUrl: `https://y.qq.com/n/ryqq/songDetail/${mid}`,
    };
  };

  for (let qi = 0; qi < queries.length; qi++) {
    const rawQ = queries[qi];
    const q = encodeURIComponent(rawQ);
    const tasks = [];
    if (sources.includes('Apple Music') && Date.now() >= appleBackoffUntil) {
      // Fire 1 Apple request per query (country-specific first, US only on fallback query) to halve rate-limit usage
      const cParam = qi === 0 ? `&country=${country}` : '';
      tasks.push(tryApple(`https://itunes.apple.com/search?term=${q}&media=music&entity=song&limit=15${cParam}`));
    }
    if (sources.includes('Deezer')) {
      tasks.push(tryDeezer(`https://api.deezer.com/search?q=${q}&limit=10`));
    }
    if (sources.includes('QQ Music')) {
      tasks.push(tryQQ(rawQ));
    }
    if (!tasks.length) continue;
    try {
      const winner = await Promise.any(tasks);
      if (winner) return remember(winner);
    } catch {}
  }
  return null;
}

function prefetchRoomPreviews(room, fromIdx = 0, count = 3) {
  if (!room || !Array.isArray(room.rounds)) return;
  for (let i = fromIdx; i < Math.min(room.rounds.length, fromIdx + count); i++) {
    const rd = room.rounds[i];
    if (!rd || rd.preview || rd._prefetching) continue;
    rd._prefetching = true;
    const s = songById(rd.songId);
    if (!s) continue;
    preview(s).then(pv => {
      if (pv && !rd.preview) rd.preview = pv;
    }).catch(() => {}).finally(() => { rd._prefetching = false; });
  }
}

function body(req) {
  return new Promise((res, rej) => {
    let d = '';
    let settled = false;
    const fail = (err) => { if (!settled) { settled = true; rej(err); } };
    req.on('data', c => {
      if (settled) return;
      d += c;
      if (d.length > 1e6) {
        const err = new Error('payload too large');
        err.status = 413;
        fail(err);
        req.destroy();
      }
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      try { res(d ? JSON.parse(d) : {}); } catch { res({}); }
    });
    req.on('error', fail);
  });
}

function send(res, status, obj) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function startRoom(room, me) {
  const st = room.settings;
  const cand = pool(st);
  const need = totalQ(st);
  if (cand.length < need) return { error: `呢個範圍得 ${cand.length} 首，唔夠 ${need} 題` };
  const seen = new Set(recent.get(me.name) || []);
  const picked = pickByDifficulty(st, need, seen);
  if (picked.length < need) return { error: `呢個範圍得 ${picked.length} 首，唔夠 ${need} 題` };
  recent.set(me.name, [...picked.map(x => x.id), ...(recent.get(me.name) || [])].slice(0, 100));
  room.rounds = picked.map((s, idx) => makeRound(room, s, idx));
  room.current = 0;
  room.history = [];
  room.phase = 'playing';
  for (const pl of room.players) {
    Object.assign(pl, {
      score: 0, buzzWins: 0, lives: 3, alive: true, streak: 0, bestStreak: 0,
      correct: 0, answered: 0, totalMs: 0,
      tools: { fifty: 1, extra: 1, double: 1 }, recorded: false,
    });
  }
  touch(room);
  prefetchRoomPreviews(room, 0, 3);
  return { ok: true };
}

const server = http.createServer(async (req, res) => {
  try {
    let u;
    try { u = new URL(req.url || '/', 'http://x'); }
    catch { return send(res, 400, { error: 'invalid url' }); }
    const p = u.pathname;
    if (p.startsWith('/api/')) {
      if (p === '/api/artist-mode/artists') {
        return send(res, 200, {
          totals: artistModeIndex.totals,
          groups: artistModeIndex.groups,
          rules: artistModeIndex.rules,
        });
      }
      if (p === '/api/stats') {
        const acceptGz = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
        if (acceptGz && cachedStatsGz) {
          res.writeHead(200, {
            'content-type': 'application/json; charset=utf-8',
            'content-encoding': 'gzip',
            'cache-control': 'public, max-age=300',
            'content-length': cachedStatsGz.length,
            'vary': 'Accept-Encoding',
          });
          return res.end(cachedStatsGz);
        }
        res.writeHead(200, {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'public, max-age=300',
          'content-length': cachedStatsBuf.length,
        });
        return res.end(cachedStatsBuf);
      }
      if (p === '/api/count') {
        const st = settings(Object.fromEntries(u.searchParams));
        return send(res, 200, { count: pool(st).length });
      }
      if (p === '/api/leaderboard') {
        return send(res, 200, { entries: leaderboard.slice(0, 10) });
      }
      if (p === '/api/report' && req.method === 'POST') {
        const b = await body(req);
        const VALID_REASONS = new Set(['wrong_lang', 'wrong_audio', 'wrong_tier', 'bad_option', 'other']);
        const reason = VALID_REASONS.has(b.reason) ? b.reason : 'other';
        const songId = Number(b.songId) || 0;
        const s = songId ? songById(songId) : null;
        const entry = {
          songId,
          title: String((s && s.title) || b.title || '').slice(0, 120),
          artist: String((s && s.artist) || b.artist || '').slice(0, 80),
          language: String((s && s.language) || b.language || '').slice(0, 8),
          tier: (s && s.tier) || Number(b.tier) || 0,
          reason,
          previewUrl: String(b.previewUrl || '').slice(0, 300),
          note: String(b.note || '').slice(0, 200),
          at: new Date().toISOString(),
        };
        const reportsFile = path.join(__dirname, 'data', 'reports.json');
        let list = [];
        try { list = JSON.parse(fs.readFileSync(reportsFile, 'utf8')); } catch {}
        if (!Array.isArray(list)) list = [];
        list.unshift(entry);
        list = list.slice(0, 500);
        try { fs.writeFileSync(reportsFile, JSON.stringify(list, null, 2)); } catch {}
        if (reason === 'wrong_audio' && s) {
          previewCache.delete(s.id);
          delete s.itunesTrackId;
        }
        return send(res, 200, { ok: true, count: list.length });
      }
      if (p === '/api/reports') {
        const reportsFile = path.join(__dirname, 'data', 'reports.json');
        let list = [];
        try { list = JSON.parse(fs.readFileSync(reportsFile, 'utf8')); } catch {}
        return send(res, 200, { reports: Array.isArray(list) ? list : [] });
      }
      if (p === '/api/solo/start' && req.method === 'POST') {
        const b = await body(req);
        const st = settings(b.settings);
        const name = String(b.name || '').trim().slice(0, 16) || '玩家';
        const cid = /^[a-z0-9]{8,32}$/.test(String(b.cid || '')) ? `solo:${b.cid}` : `name:${name}`;
        const cand = pool(st);
        const need = totalQ(st);
        if (cand.length < need) return send(res, 400, { error: `呢個範圍得 ${cand.length} 首，唔夠 ${need} 題` });
        const seen = new Set(recent.get(cid) || []);
        const picked = pickByDifficulty(st, need, seen);
        if (picked.length < need) return send(res, 400, { error: `呢個範圍得 ${picked.length} 首，唔夠 ${need} 題` });
        recent.set(cid, [...picked.map(x => x.id), ...(recent.get(cid) || [])].slice(0, 100));
        const dummyRoom = { solo: true, settings: st, rounds: picked };
        const rounds = picked.map((s, idx) => {
          const rd = makeRound(dummyRoom, s, idx);
          return {
            index: idx,
            songId: s.id,
            isFinal: !!rd.isFinal,
            options: rd.options.map(o => ({ label: o.label, isCorrect: o.songId === s.id })),
            song: { id: s.id, title: s.title, artist: s.artist, year: s.year, language: s.language, genre: s.genre, collection: s.collection, tier: s.tier },
            preview: null,
          };
        });
        // Prefetch first 3 previews in parallel so round 1 starts quickly
        await Promise.all(rounds.slice(0, 3).map(async rd => {
          try {
            const s = songById(rd.songId);
            if (s) rd.preview = await Promise.race([preview(s), new Promise(r => setTimeout(() => r(null), 4000))]);
          } catch {}
        }));
        return send(res, 200, { name, settings: st, rounds, fallbackNote: FALLBACK_NOTE });
      }
      if (p === '/api/solo/preview' && req.method === 'POST') {
        const b = await body(req);
        const s = songById(b.songId);
        if (!s) return send(res, 404, { error: '搵唔到呢首歌' });
        const pv = await preview(s);
        if (!pv) return send(res, 502, { error: `試聽播唔到，可免費換歌或跳過（${FALLBACK_NOTE}）` });
        return send(res, 200, { preview: pv });
      }
      if (p === '/api/solo/swap' && req.method === 'POST') {
        const b = await body(req);
        const st = settings(b.settings);
        const exclude = new Set(Array.isArray(b.excludeIds) ? b.excludeIds : []);
        const cid = /^[a-z0-9]{8,32}$/.test(String(b.cid || '')) ? `solo:${b.cid}` : '';
        const seen = new Set([...exclude, ...(cid ? (recent.get(cid) || []) : [])]);
        let candidates = pickByDifficulty(st, 3, seen);
        if (!candidates.length) candidates = pickByDifficulty(st, 3, exclude);
        if (!candidates.length) {
          const cand = shuffle(pool(st).filter(x => !exclude.has(x.id))).slice(0, 3);
          if (!cand.length) return send(res, 400, { error: '無更多歌可以換' });
          candidates = cand;
        }
        let s = candidates[0];
        let pv = null;
        for (const candSong of candidates) {
          const got = await Promise.race([preview(candSong), new Promise(r => setTimeout(() => r(null), 4000))]);
          if (got) { s = candSong; pv = got; break; }
        }
        if (cid) recent.set(cid, [s.id, ...(recent.get(cid) || [])].slice(0, 100));
        const dummyRoom = { solo: true, settings: st, rounds: [s] };
        const rd = makeRound(dummyRoom, s, 0);
        return send(res, 200, {
          round: {
            songId: s.id,
            options: rd.options.map(o => ({ label: o.label, isCorrect: o.songId === s.id })),
            song: { id: s.id, title: s.title, artist: s.artist, year: s.year, language: s.language, genre: s.genre, collection: s.collection, tier: s.tier },
            preview: pv || null,
          },
        });
      }
      if (p === '/api/solo/score' && req.method === 'POST') {
        const b = await body(req);
        const answered = Math.max(0, Math.min(200, Math.floor(+b.answered || 0)));
        if (answered <= 0) return send(res, 200, { saved: false, entries: leaderboard.slice(0, 10) });
        const score = Math.max(0, Math.min(50000, Math.round(+b.score || 0)));
        const correct = Math.max(0, Math.min(answered, Math.floor(+b.correct || 0)));
        const bestStreak = Math.max(0, Math.min(answered, Math.floor(+b.bestStreak || 0)));
        const mode = MODES.includes(b.mode) ? b.mode : 'classic';
        const language = (b.language === 'mix' || LANGS.includes(b.language)) ? b.language : 'yue';
        const name = String(b.name || '').trim().slice(0, 16) || '玩家';
        leaderboard.push({ name, score, correct, answered, bestStreak, mode, language, at: new Date().toISOString() });
        leaderboard = leaderboard
          .sort((a, b) => b.score - a.score || String(b.at || '').localeCompare(String(a.at || '')))
          .slice(0, 10);
        saveLB();
        let cloud = false;
        try {
          const ok = await Promise.race([
            fsStore.saveLeaderboardTop10(leaderboard).then(() => true).catch(() => false),
            new Promise(r => setTimeout(() => r(false), 4000)),
          ]);
          cloud = !!ok;
        } catch {}
        return send(res, 200, { saved: true, cloud, entries: leaderboard.slice(0, 10) });
      }
      if (p === '/api/rooms' && req.method === 'POST') {
        const b = await body(req);
        const solo = !!b.solo;
        const name = (b.name || '').trim();
        if (!solo && !name) return send(res, 400, { error: '多人一定要填名' });
        const st = settings(b.settings);
        if (!solo && !['classic', 'buzzer'].includes(st.mode)) st.mode = 'classic';
        const room = {
          code: code(),
          solo,
          hostId: null,
          players: [],
          settings: st,
          phase: 'lobby',
          rounds: [],
          current: 0,
          history: [],
          updatedAt: Date.now(),
        };
        const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim().replace(/^::ffff:/, '').slice(0, 64) || String(req.socket.remoteAddress || '').replace(/^::ffff:/, '').slice(0, 64);
        const cid = /^[a-z0-9]{8,32}$/.test(String(b.cid || '')) ? String(b.cid) : '';
        const player = {
          id: id(), name: name || '玩家', ready: solo, score: 0, buzzWins: 0, lives: 3, alive: true,
          streak: 0, bestStreak: 0, correct: 0, answered: 0, totalMs: 0,
          tools: { fifty: 1, extra: 1, double: 1 }, recorded: false, ip, cid,
        };
        room.players.push(player);
        room.hostId = player.id;
        if (solo) {
          const sr = startRoom(room, player);
          if (sr.error) return send(res, 400, { error: sr.error });
        }
        rooms.set(room.code, room);
        touch(room);
        return send(res, 200, { code: room.code, playerId: player.id, room: publicRoom(room, player.id) });
      }

      const m = p.match(/^\/api\/rooms\/(\d{4})(\/(\w+))?$/);
      if (m) {
        const room = rooms.get(m[1]);
        if (!room) return send(res, 404, { error: '房間唔存在' });
        const action = m[3] || 'state';
        const b = req.method === 'POST' ? await body(req) : {};
        const playerId = b.playerId || u.searchParams.get('playerId');
        const me = room.players.find(x => x.id === playerId);

        if (action === 'join') {
          const name = (b.name || '').trim().slice(0, 16);
          if (!name) return send(res, 400, { error: '多人一定要填名' });
          const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim().replace(/^::ffff:/, '').slice(0, 64) || String(req.socket.remoteAddress || '').replace(/^::ffff:/, '').slice(0, 64);
          const cid = /^[a-z0-9]{8,32}$/.test(String(b.cid || '')) ? String(b.cid) : '';
          const normName = name.toLowerCase();

          // Same browser/device rejoining (e.g. double-click or refresh) -> reuse existing player slot
          if (cid) {
            const sameDev = room.players.find(x => x.cid && x.cid === cid);
            if (sameDev) {
              if (room.phase === 'lobby' && sameDev.name !== name) {
                const nameTaken = room.players.some(x => x.id !== sameDev.id && x.name.trim().toLowerCase() === normName);
                if (!nameTaken) sameDev.name = name;
              }
              if (room.phase === 'playing') sameDev.ready = true;
              touch(room);
              return send(res, 200, { code: room.code, playerId: sameDev.id, rejoined: true, room: publicRoom(room, sameDev.id) });
            }
          }
          if (room.phase === 'finished') return send(res, 400, { error: '本局已結束，請等房主開新一局' });
          // Mid-game rejoin: same IP + same name, OR reclaiming an unready seat with 0 answers (e.g. Wi-Fi <-> 5G switch)
          if (room.phase === 'playing') {
            const matchSeat = (ip && room.players.find(x => x.ip && x.ip === ip && x.name.trim().toLowerCase() === normName))
              || room.players.find(x => !x.ready && x.answered === 0 && x.name.trim().toLowerCase() === normName);
            if (matchSeat) {
              if (cid) matchSeat.cid = cid;
              if (ip) matchSeat.ip = ip;
              matchSeat.ready = true;
              touch(room);
              return send(res, 200, { code: room.code, playerId: matchSeat.id, rejoined: true, room: publicRoom(room, matchSeat.id) });
            }
          }
          if (room.players.length >= 20) return send(res, 400, { error: '房間已滿（20人）' });
          if (ip && room.players.some(x => x.ip && x.ip === ip && x.name.trim().toLowerCase() === normName)) {
            return send(res, 409, { error: `同一 IP 已經有相同名稱玩家「${name}」，請勿重複加入或先改名` });
          }
          if (room.players.some(x => x.name.trim().toLowerCase() === normName)) {
            return send(res, 409, { error: `房間已經有叫「${name}」嘅玩家，請改名再加入` });
          }
          const player = {
            id: id(), name, ready: room.phase === 'playing', score: 0, buzzWins: 0, lives: 3, alive: true,
            streak: 0, bestStreak: 0, correct: 0, answered: 0, totalMs: 0,
            tools: { fifty: 1, extra: 1, double: 1 }, recorded: false, ip, cid,
          };
          room.players.push(player);
          touch(room);
          return send(res, 200, { code: room.code, playerId: player.id, joinedMidGame: room.phase === 'playing', room: publicRoom(room, player.id) });
        }

        if (!me) return send(res, 403, { error: '玩家唔存在' });
        const r = room.rounds[room.current];

        if (action === 'state') {
          if (r && r.phase === 'playing' && Date.now() > r.deadline) reveal(room);
          if (r && r.phase === 'reveal' && Date.now() > r.revealUntil) nextRound(room);
          return send(res, 200, { room: publicRoom(room, me.id) });
        }
        if (action === 'lobby') {
          if (room.phase !== 'finished') return send(res, 400, { error: '未完局，唔可以返回圍爐房' });
          if (me.id !== room.hostId) return send(res, 403, { error: '只有房主可以返回圍爐房' });
          room.phase = 'lobby';
          room.rounds = [];
          room.history = [];
          room.current = 0;
          for (const p of room.players) {
            p.ready = false;
            p.score = 0;
            p.buzzWins = 0;
            p.lives = 3;
            p.alive = true;
            p.streak = 0;
            p.bestStreak = 0;
            p.correct = 0;
            p.answered = 0;
            p.totalMs = 0;
            p.recorded = false;
          }
          touch(room);
          return send(res, 200, { room: publicRoom(room, me.id) });
        }
        if (action === 'ready') {
          if (room.phase !== 'lobby') return send(res, 400, { error: '遊戲已開始' });
          me.ready = !me.ready;
          touch(room);
          return send(res, 200, { room: publicRoom(room, me.id) });
        }
        if (action === 'settings') {
          if (room.phase !== 'lobby') return send(res, 400, { error: '遊戲已開始，唔可以改設定' });
          if (me.id !== room.hostId) return send(res, 403, { error: '只有房主可以改設定' });
          const patch = b.settings || {};
          const merged = { ...room.settings, ...patch };
          if (patch.language && !patch.languages) delete merged.languages;
          const nextSt = settings(merged);
          if (!room.solo && !['classic', 'buzzer'].includes(nextSt.mode)) nextSt.mode = 'classic';
          room.settings = nextSt;
          touch(room);
          return send(res, 200, { room: publicRoom(room, me.id) });
        }
        if (action === 'start') {
          if (room.phase !== 'lobby') return send(res, 400, { error: '遊戲已經開始咗' });
          if (me.id !== room.hostId) return send(res, 403, { error: '只有房主可以開始' });
          const sr = startRoom(room, me);
          if (sr.error) return send(res, 400, { error: sr.error });
          return send(res, 200, { room: publicRoom(room, me.id) });
        }
        if (action === 'preview') {
          if (!r) return send(res, 400, { error: '未開始' });
          if (!r.preview) {
            const s = songById(r.songId);
            if (!s) return send(res, 404, { error: '搵唔到呢首歌，請免費換歌或跳過' });
            r.preview = await preview(s);
          }
          if (!r.preview) return send(res, 502, { error: `試聽播唔到，可免費換歌或跳過（${FALLBACK_NOTE}）` });
          touch(room);
          return send(res, 200, { preview: r.preview });
        }
        if (action === 'begin') {
          if (r && r.phase === 'waiting') {
            if (!r.preview) {
              return send(res, 200, { waitingCountdown: true, noPreview: true, room: publicRoom(room, me.id) });
            }
            if (!room.solo && r.countdownUntil && Date.now() < r.countdownUntil - 200) {
              return send(res, 200, { waitingCountdown: true, room: publicRoom(room, me.id) });
            }
            r.phase = 'playing';
            r.startedAt = Date.now();
            r.countdownUntil = 0;
            const clip = room.settings.clipSeconds * 1000;
            const stage = room.settings.mode === 'challenge' ? Math.floor(room.current / 5) : 0;
            r.deadline = r.startedAt + Math.max(clip, room.settings.seconds * 1000 - stage * 3000);
            touch(room);
            prefetchRoomPreviews(room, room.current + 1, 2);
          }
          return send(res, 200, { room: publicRoom(room, me.id) });
        }
        if (action === 'extend') {
          if (!r || r.phase !== 'playing') return send(res, 400, { error: '未播放' });
          if (!r.extendsUsed) r.extendsUsed = {};
          r.extendsUsed[me.id] = (r.extendsUsed[me.id] || 0) + 1;
          touch(room);
          return send(res, 200, { extendsUsed: r.extendsUsed[me.id], room: publicRoom(room, me.id) });
        }
        if (action === 'answer') {
          if (!r || r.phase !== 'playing') return send(res, 400, { error: r && r.phase === 'reveal' ? '本題已開估' : '未播放，唔可以作答' });
          if (r.answers[me.id]) return send(res, 400, { error: '已經答咗' });
          if (!me.alive) return send(res, 400, { error: '已出局，觀戰中' });
          const choice = +b.choice;
          const opt = r.options[choice];
          if (!opt) return send(res, 400, { error: '選項唔啱' });
          const correct = opt.songId === r.songId;
          const ms = Math.max(0, Date.now() - r.startedAt);
          const stage = room.settings.mode === 'challenge' ? Math.floor(room.current / 5) : 0;
          const mult = [1, 1.5, 2][stage] || 1;
          const isBuzzer = room.settings.mode === 'buzzer';
          let breakdown = null, points = 0, wonBuzz = false;
          if (correct) {
            me.streak++;
            me.bestStreak = Math.max(me.bestStreak, me.streak);
            me.correct++;
            if (isBuzzer) {
              wonBuzz = !r.buzzWinner;
              if (wonBuzz) {
                me.buzzWins = (me.buzzWins || 0) + 1;
                r.buzzWinner = { id: me.id, name: me.name, ms };
                const streakCap = Math.min(me.streak, 3);
                const base = 100;
                const streakBonus = (streakCap - 1) * 20;
                points = base + streakBonus; // 100 -> 120 -> 140 (cap at 3)
                breakdown = { base, speed: 0, streakBonus, firstBonus: 0, mult: 1, double: 1, isFinal: false, discount: 1, buzzStreak: me.streak, buzzStreakCap: streakCap };
              }
            } else {
              const base = 100;
              const speed = Math.max(0, Math.round(100 * (1 - ms / Math.max(1000, r.deadline - r.startedAt))));
              const streakBonus = Math.min(50, (me.streak - 1) * 10);
              const isFirstCorrect = !room.solo && room.players.length > 1 && !Object.values(r.answers).some(a => a.correct);
              const firstBonus = isFirstCorrect ? 50 : 0;
              const usedTools = Array.isArray(r.toolsUsed[me.id]) ? r.toolsUsed[me.id] : [];
              const dbl = (usedTools.includes('double') ? 2 : 1) * (r.isFinal ? 2 : 1);
              const extCount = (r.extendsUsed && r.extendsUsed[me.id]) || 0;
              const extDiscount = extCount === 0 ? 1 : extCount === 1 ? 0.6 : 0.35;
              const discount = (usedTools.includes('fifty') ? 0.8 : 1) * extDiscount;
              points = Math.round((base + speed + streakBonus + firstBonus) * mult * dbl * discount);
              breakdown = { base, speed, streakBonus, firstBonus, mult, double: dbl, isFinal: !!r.isFinal, discount: Number(discount.toFixed(2)) };
            }
          } else {
            me.streak = 0;
          }
          me.answered++;
          me.totalMs += ms;
          me.score += points;
          r.answers[me.id] = { choice, choiceLabel: opt.label, correct, wonBuzz, ms, points, breakdown, streak: me.streak };
          const alive = room.players.filter(x => x.alive);
          if ((isBuzzer && wonBuzz) || alive.every(x => r.answers[x.id])) reveal(room);
          else touch(room);
          return send(res, 200, { room: publicRoom(room, me.id) });
        }
        if (action === 'tool') {
          if (room.settings.mode !== 'survival') return send(res, 400, { error: '道具只限生存模式' });
          if (!r || r.phase !== 'playing') return send(res, 400, { error: '播放後先用得道具' });
          const t = b.tool;
          if (!['fifty', 'extra', 'double'].includes(t)) return send(res, 400, { error: '未知道具' });
          if (!me.tools[t]) return send(res, 400, { error: '道具用晒' });
          me.tools[t]--;
          if (!Array.isArray(r.toolsUsed[me.id])) r.toolsUsed[me.id] = [];
          if (!r.toolsUsed[me.id].includes(t)) r.toolsUsed[me.id].push(t);
          let removed = [];
          if (t === 'fifty') {
            const wrong = r.options.map((o, i) => i).filter(i => r.options[i].songId !== r.songId);
            removed = shuffle(wrong).slice(0, Math.floor(wrong.length / 2));
          }
          if (t === 'extra') r.deadline += 5000;
          touch(room);
          return send(res, 200, { removed, room: publicRoom(room, me.id) });
        }
        if (action === 'swap' || action === 'skip') {
          if (!r || Object.keys(r.answers).length) return send(res, 400, { error: '有人答咗，唔可以換' });
          if (action === 'skip') {
            reveal(room);
          } else {
            const used = new Set(room.rounds.map(x => x.songId));
            let candidates = pickByDifficulty(room.settings, 3, used);
            if (!candidates.length) {
              candidates = shuffle(pool(room.settings).filter(x => !used.has(x.id))).slice(0, 3);
            }
            if (!candidates.length) return send(res, 400, { error: '冇其他歌可換' });
            let nextSong = candidates[0];
            let pv = null;
            for (const candSong of candidates) {
              const got = await Promise.race([preview(candSong), new Promise(r => setTimeout(() => r(null), 4000))]);
              if (got) { nextSong = candSong; pv = got; break; }
            }
            const nextRd = makeRound(room, nextSong, room.current);
            if (pv) nextRd.preview = pv;
            room.rounds[room.current] = nextRd;
            prefetchRoomPreviews(room, room.current + 1, 1);
            touch(room);
          }
          return send(res, 200, { room: publicRoom(room, me.id) });
        }
        if (action === 'advance') {
          if (!room.solo && r && r.phase === 'reveal' && Date.now() < r.revealUntil) {
            return send(res, 400, { error: '多人模式只會 6 秒後自動下一首' });
          }
          if (r && r.phase === 'reveal') nextRound(room);
          return send(res, 200, { room: publicRoom(room, me.id) });
        }
        if (action === 'quit') {
          if (b.record) finish(room);
          else {
            rooms.delete(room.code);
            saveRooms();
            return send(res, 200, { left: true });
          }
          return send(res, 200, { room: publicRoom(room, me.id) });
        }
        if (action === 'leave') {
          room.players = room.players.filter(x => x.id !== me.id);
          if (!room.players.length) rooms.delete(room.code);
          else if (room.hostId === me.id) room.hostId = room.players[0].id;
          saveRooms();
          return send(res, 200, { left: true });
        }
        return send(res, 404, { error: 'unknown action' });
      }
      return send(res, 404, { error: 'not found' });
    }

    // static (in-memory cache + gzip)
    const file = p === '/' ? 'index.html' : p.slice(1);
    const full = path.join(PUB, file);
    if (!(full === PUB || full.startsWith(PUB + path.sep))) {
      res.writeHead(404);
      return res.end('404');
    }
    let stat;
    try { stat = fs.statSync(full); } catch {
      res.writeHead(404);
      return res.end('404');
    }
    if (stat.isDirectory()) {
      res.writeHead(404);
      return res.end('404');
    }
    const ext = path.extname(full);
    let entry = staticCache.get(full);
    if (!entry || entry.mtimeMs !== stat.mtimeMs) {
      const raw = fs.readFileSync(full);
      const gz = zlib.gzipSync(raw);
      entry = { raw, gz, mtimeMs: stat.mtimeMs, mime: MIME[ext] || 'application/octet-stream' };
      staticCache.set(full, entry);
    }
    const acceptGz = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    const cacheCtrl = ext === '.html' ? 'no-cache' : 'public, max-age=3600';
    if (acceptGz) {
      res.writeHead(200, {
        'content-type': entry.mime,
        'content-encoding': 'gzip',
        'cache-control': cacheCtrl,
        'content-length': entry.gz.length,
        'vary': 'Accept-Encoding',
      });
      return res.end(entry.gz);
    }
    res.writeHead(200, {
      'content-type': entry.mime,
      'cache-control': cacheCtrl,
      'content-length': entry.raw.length,
      'vary': 'Accept-Encoding',
    });
    return res.end(entry.raw);
  } catch (e) {
    console.error(e);
    if (res.headersSent) {
      try { res.end(); } catch {}
    } else if (e && e.status === 413) {
      send(res, 413, { error: 'payload too large' });
    } else {
      send(res, 500, { error: 'server error' });
    }
  }
});

const staticCache = new Map();

async function hydrateFromFirestore() {
  try {
    const cacheMap = await fsStore.loadPreviewCache();
    let applied = 0;
    for (const s of songs) {
      const hit = cacheMap.get(s.id);
      if (!hit) continue;
      if (hit.previewSource && !s.previewSource) { s.previewSource = hit.previewSource; applied++; }
      if (hit.itunesTrackId && !s.itunesTrackId) s.itunesTrackId = hit.itunesTrackId;
    }
    const lb = await fsStore.loadLeaderboard();
    if (lb && lb.length) {
      leaderboard = lb;
    }
    if (applied || (lb && lb.length)) {
      console.log(`Firestore hydrated: previewCache=${cacheMap.size} (applied=${applied}), leaderboard=${lb ? lb.length : 0}`);
    }
  } catch (e) {
    console.warn('Firestore hydrate skipped:', e && e.message);
  }
}

if (require.main === module) {
  process.on('unhandledRejection', (err) => {
    console.error('Unhandled rejection:', err);
  });
  server.listen(PORT, () => {
    console.log(`無敵估歌仔 http://localhost:${PORT} songs=${songs.length}`);
    hydrateFromFirestore();
  });
}
module.exports = { server, rooms };
