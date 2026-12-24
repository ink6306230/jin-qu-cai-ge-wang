#!/usr/bin/env node
'use strict';

/**
 * Expand song catalog using the keyless Deezer API (api.deezer.com),
 * assigning popularity scores mapped from Deezer `rank` (0..1M) so tracks
 * integrate cleanly into the current maxPop 95/90/75/70 5-tier system.
 *
 * ZERO deletions of existing songs.
 */

const fs = require('fs');
const path = require('path');

const CAT_DIR = path.join(__dirname, '..', 'data', 'catalog');
const LANGS = ['yue', 'zh', 'en', 'ja', 'ko'];

const HAS_KANA = /[\u3040-\u30fa\u30fc-\u30ff]/;
const HAS_HANGUL = /[\uac00-\ud7af]/;
const HAS_CJK = /[\u4e00-\u9faf]/;

const BAD_TITLE_RE = /\b(inst\.?|instrumental|karaoke|off vocal|remix|live|acoustic|demo|backing track|remake|cover|tribute|sped up|slowed|reverb|edit|radio edit|version|ver\.|tv size|movie size|commentary|skit|interlude|intro|outro|orchestra|symphonic|piano ver|ballad ver|concert|tour)\b|主題曲|插曲|片頭曲|片尾曲|國語版|粵語版|純音樂|伴奏|現場/i;

function normKey(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[\(\[（【].*?[\)\]）】]/g, '')
    .replace(/feat\.?.*$|ft\.?.*$|&.*$/i, '')
    .replace(/[\s\-_.,·・'’!?:;\/]+/g, '')
    .trim();
}

function normArtistKey(a) {
  return String(a || '')
    .toLowerCase()
    .replace(/[\(\[（【].*?[\)\]）】]/g, '')
    .replace(/feat\.?.*$|ft\.?.*$|&.*$/i, '')
    .replace(/[\s\-_.,·・'’]+/g, '')
    .trim() || String(a || '').toLowerCase();
}

function cleanTitle(t) {
  return String(t || '')
    .replace(/\s*\((?:feat\.?|ft\.?|with\s+)[^)]*\)/gi, '')
    .replace(/\s*-\s*from\s+.*$/i, '')
    .replace(/\s*-\s*remaster(?:ed)?(?:\s+\d{4})?$/i, '')
    .trim();
}

function rankToPop(rank) {
  const r = Number(rank) || 0;
  if (r >= 850000) return 96;
  if (r >= 700000) return 93;
  if (r >= 550000) return 90;
  if (r >= 400000) return 86;
  if (r >= 280000) return 82;
  if (r >= 180000) return 78;
  if (r >= 100000) return 73;
  return 66;
}

function getDecade(year) {
  const y = Number(year) || 2020;
  if (y < 2000) return '1990s';
  if (y < 2010) return '2000s';
  if (y < 2020) return '2010s';
  return '2020s';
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

async function searchArtistTopTracks(artistQuery, limit = 20) {
  const sj = await fetchJson(`https://api.deezer.com/search/artist?q=${encodeURIComponent(artistQuery)}&limit=5`);
  const qa = normArtistKey(artistQuery);
  const hit = sj && Array.isArray(sj.data) && sj.data.find(a => {
    const ha = normArtistKey(a.name);
    return ha && qa && (ha === qa || ha.includes(qa) || qa.includes(ha));
  });
  if (!hit || !hit.id) return [];
  const tj = await fetchJson(`https://api.deezer.com/artist/${hit.id}/top?limit=${limit}`);
  if (!tj || !Array.isArray(tj.data)) return [];
  return tj.data.map(t => ({
    title: cleanTitle(t.title_short || t.title),
    rawArtist: String((t.artist && t.artist.name) || hit.name || artistQuery).trim(),
    rank: Number(t.rank) || 0,
    albumId: t.album && t.album.id,
  }));
}

async function main() {
  const catalogs = {};
  let maxId = 0;
  const existingKeys = new Set();
  const zhYueTitleArtist = new Map(); // normArtist:normTitle -> lang

  for (const l of LANGS) {
    const arr = JSON.parse(fs.readFileSync(path.join(CAT_DIR, `${l}.json`), 'utf8'));
    catalogs[l] = arr;
    for (const s of arr) {
      if ((s.id || 0) > maxId) maxId = s.id;
      const ak = normArtistKey(s.artist);
      const tk = normKey(s.title);
      existingKeys.add(`${l}:${ak}:${tk}`);
      if (l === 'yue' || l === 'zh') {
        zhYueTitleArtist.set(`${ak}:${tk}`, l);
        // Also track by title-only for exact cross-script CJK collisions
        if (tk.length >= 2 && HAS_CJK.test(s.title)) {
          zhYueTitleArtist.set(`TITLE:${tk}`, l);
        }
      }
    }
  }

  const added = { yue: 0, zh: 0, en: 0, ja: 0, ko: 0 };
  const samples = { yue: [], zh: [], en: [], ja: [], ko: [] };
  const albumYearCache = new Map();

  async function resolveYear(albumId) {
    if (!albumId) return 2023;
    if (albumYearCache.has(albumId)) return albumYearCache.get(albumId);
    const aj = await fetchJson(`https://api.deezer.com/album/${albumId}`);
    const yr = Number(String((aj && aj.release_date) || '').slice(0, 4)) || 2023;
    const clamped = Math.max(1990, Math.min(2026, yr));
    albumYearCache.set(albumId, clamped);
    return clamped;
  }

  async function tryAdd(lang, item, canonicalArtist, queryName) {
    const title = item.title;
    const artist = canonicalArtist || item.rawArtist;
    if (!title || !artist || title.length > 60) return false;
    if (BAD_TITLE_RE.test(title)) return false;

    // Verify Deezer's actual track artist matches the queried artist (prevent false hits!)
    if (queryName) {
      const qa = normArtistKey(queryName);
      const ia = normArtistKey(item.rawArtist);
      if (!qa || !ia || (!ia.includes(qa) && !qa.includes(ia))) return false;
    }

    // Language purity guards
    if (lang === 'en' && (HAS_CJK.test(title) || HAS_HANGUL.test(title) || HAS_KANA.test(title))) return false;
    if (lang === 'ko' && HAS_KANA.test(title)) return false;
    if (lang === 'ja' && !HAS_KANA.test(title) && !HAS_CJK.test(title)) return false; // avoid romaji titles from Deezer
    if ((lang === 'yue' || lang === 'zh') && (HAS_KANA.test(title) || HAS_HANGUL.test(title))) return false;
    if ((lang === 'yue' || lang === 'zh') && !HAS_CJK.test(title)) return false; // skip pure-English/romanized titles from Deezer for yue/zh
    if (lang === 'zh' && /粵語|廣東話/.test(title)) return false;
    if (lang === 'yue' && /國語|Mandarin/i.test(title)) return false;

    const ak = normArtistKey(artist);
    const tk = normKey(title);
    if (!tk) return false;

    const k = `${lang}:${ak}:${tk}`;
    if (existingKeys.has(k)) return false;

    // Prevent yue <-> zh cross-contamination
    if (lang === 'yue' || lang === 'zh') {
      const other = lang === 'yue' ? 'zh' : 'yue';
      if (zhYueTitleArtist.get(`${ak}:${tk}`) === other) return false;
      if (existingKeys.has(`${other}:${ak}:${tk}`)) return false;
    }

    const year = await resolveYear(item.albumId);
    const pop = rankToPop(item.rank);
    maxId++;
    catalogs[lang].push({
      id: maxId,
      title,
      artist,
      year,
      language: lang,
      tier: 2, // Re-tiered immediately by build-tier5-decades.js
      genre: 'pop',
      collection: 'all',
      search: `${artist} ${title}`,
      previewSource: 'Deezer',
      popularity: pop,
      decade: getDecade(year),
    });
    existingKeys.add(k);
    if (lang === 'yue' || lang === 'zh') zhYueTitleArtist.set(`${ak}:${tk}`, lang);
    added[lang]++;
    if (samples[lang].length < 8) samples[lang].push(`${artist} - ${title} (${year}, pop:${pop})`);
    return true;
  }

  // Targeted seeds across all 5 languages mapped to existing canonical names
  const SEEDS = {
    en: [
      'Sabrina Carpenter', 'Chappell Roan', 'Billie Eilish', 'Bruno Mars', 'The Weeknd',
      'Taylor Swift', 'Dua Lipa', 'Olivia Rodrigo', 'SZA', 'Ariana Grande',
      'Kendrick Lamar', 'Drake', 'Post Malone', 'Charli XCX', 'Gracie Abrams',
      'Tate McRae', 'Benson Boone', 'Teddy Swims', 'Hozier', 'Lady Gaga',
      'Ed Sheeran', 'Coldplay', 'Imagine Dragons', 'Maroon 5', 'Justin Bieber',
      'Harry Styles', 'Rihanna', 'Beyoncé', 'Katy Perry', 'Adele',
      'Sam Smith', 'Miley Cyrus', 'Selena Gomez', 'Shawn Mendes', 'Charlie Puth',
      'Troye Sivan', 'Laufey', 'Beabadoobee', 'Conan Gray', 'Noah Kahan',
    ].map(n => ({ q: n, c: n })),
    ja: [
      { q: 'Mrs. GREEN APPLE', c: 'Mrs. GREEN APPLE' },
      { q: 'Vaundy', c: 'Vaundy' },
      { q: 'Creepy Nuts', c: 'Creepy Nuts' },
      { q: 'YOASOBI', c: 'YOASOBI' },
      { q: 'Ado', c: 'Ado' },
      { q: 'Fujii Kaze', c: '藤井風' },
      { q: 'Kenshi Yonezu', c: '米津玄師' },
      { q: 'Official HIGE DANdism', c: 'Official髭男dism' },
      { q: 'back number', c: 'back number' },
      { q: 'Aimyon', c: 'あいみょん' },
      { q: 'King Gnu', c: 'King Gnu' },
      { q: 'Yuuri', c: '優里' },
      { q: 'imase', c: 'imase' },
      { q: 'tuki.', c: 'tuki.' },
      { q: 'Aimer', c: 'Aimer' },
      { q: 'Hikaru Utada', c: '宇多田ヒカル' },
      { q: 'RADWIMPS', c: 'RADWIMPS' },
      { q: 'LiSA', c: 'LiSA' },
      { q: 'SEKAI NO OWARI', c: 'SEKAI NO OWARI' },
      { q: 'Yorushika', c: 'ヨルシカ' },
      { q: 'ZUTOMAYO', c: 'ずっと真夜中でいいのに。' },
      { q: 'Gen Hoshino', c: '星野源' },
      { q: 'Ryokuoushoku Shakai', c: '緑黄色社会' },
      { q: 'SPYAIR', c: 'SPYAIR' },
      { q: 'KANA-BOON', c: 'KANA-BOON' },
    ],
    ko: [
      { q: 'NewJeans', c: '뉴진스 (NewJeans)' },
      { q: 'IVE', c: '아이브 (IVE)' },
      { q: 'aespa', c: 'aespa' },
      { q: 'LE SSERAFIM', c: '르세라핌 (LE SSERAFIM)' },
      { q: 'SEVENTEEN', c: '세븐틴 (SEVENTEEN)' },
      { q: 'Stray Kids', c: '스트레이 키즈 (Stray Kids)' },
      { q: 'BLACKPINK', c: '블랙핑크 (BLACKPINK)' },
      { q: 'BTS', c: '방탄소년단 (BTS)' },
      { q: 'IU', c: '아이유 (IU)' },
      { q: 'DAY6', c: 'DAY6' },
      { q: 'ILLIT', c: 'ILLIT' },
      { q: 'TWS', c: 'TWS' },
      { q: 'RIIZE', c: 'RIIZE' },
      { q: 'KISS OF LIFE', c: 'KISS OF LIFE' },
      { q: 'QWER', c: 'QWER' },
      { q: 'TWICE', c: '트와이스 (TWICE)' },
      { q: 'BIGBANG', c: '빅뱅 (BIGBANG)' },
      { q: 'EXO', c: '엑소 (EXO)' },
      { q: 'Red Velvet', c: '레드벨벳 (Red Velvet)' },
      { q: '(G)I-DLE', c: '(여자)아이들 ((G)I-DLE)' },
      { q: 'ITZY', c: '있지 (ITZY)' },
      { q: 'ENHYPEN', c: 'ENHYPEN' },
      { q: 'TOMORROW X TOGETHER', c: '투모로우바이투게더 (TXT)' },
      { q: 'ATEEZ', c: 'ATEEZ' },
      { q: 'SHINee', c: 'SHINee' },
    ],
    yue: [
      { q: 'Eason Chan', c: '陳奕迅' },
      { q: 'Hins Cheung', c: '張敬軒' },
      { q: 'Terence Lam', c: '林家謙' },
      { q: 'MC Cheung', c: 'MC 張天賦' },
      { q: 'Dear Jane', c: 'Dear Jane' },
      { q: 'RubberBand', c: 'RubberBand' },
      { q: 'Janice Vidal', c: '衛蘭' },
      { q: 'Kay Tse', c: '謝安琪' },
      { q: 'Joey Yung', c: '容祖兒' },
      { q: 'Panther Chan', c: '陳蕾' },
      { q: 'Gareth.T', c: 'Gareth.T' },
      { q: 'Serrini', c: 'Serrini' },
      { q: 'Kaho Hung', c: '洪嘉豪' },
      { q: 'Keung To', c: '姜濤' },
      { q: 'Anson Lo', c: '盧瀚霆' },
      { q: 'Jay Fung', c: '馮允謙' },
      { q: 'Endy Chow', c: '周國賢' },
      { q: 'Miriam Yeung', c: '楊千嬅' },
      { q: 'Leo Ku', c: '古巨基' },
      { q: 'Jacky Cheung', c: '張學友' },
    ],
    zh: [
      { q: 'Jay Chou', c: '周杰倫' },
      { q: 'JJ Lin', c: '林俊傑' },
      { q: 'G.E.M.', c: '鄧紫棋' },
      { q: 'Mayday', c: '五月天' },
      { q: 'Accusefive', c: '告五人' },
      { q: 'WeiBird', c: '韋禮安' },
      { q: 'Eric Chou', c: '周興哲' },
      { q: 'Ronghao Li', c: '李榮浩' },
      { q: 'Joker Xue', c: '薛之謙' },
      { q: 'Mao Buyi', c: '毛不易' },
      { q: 'LaLa Hsu', c: '徐佳瑩' },
      { q: 'Hebe Tien', c: '田馥甄' },
      { q: 'Jolin Tsai', c: '蔡依林' },
      { q: 'Sodagreen', c: '蘇打綠' },
      { q: 'A-Mei', c: '張惠妹' },
      { q: 'Fish Leong', c: '梁靜茹' },
      { q: 'Stefanie Sun', c: '孫燕姿' },
      { q: 'Yoga Lin', c: '林宥嘉' },
      { q: 'David Tao', c: '陶喆' },
      { q: 'Wang Leehom', c: '王力宏' },
    ],
  };

  for (const [lang, artists] of Object.entries(SEEDS)) {
    console.log(`Fetching Deezer top tracks for ${lang} (${artists.length} artists)...`);
    for (const { q, c } of artists) {
      const tracks = await searchArtistTopTracks(q, 20);
      for (const tr of tracks) {
        await tryAdd(lang, tr, c, q);
      }
      await new Promise(r => setTimeout(r, 60));
    }
  }

  // Also pull Deezer global chart top 100 for English/global fresh hits
  console.log('Fetching Deezer global chart top 100...');
  const dzChart = await fetchJson('https://api.deezer.com/chart/0/tracks?limit=100');
  if (dzChart && Array.isArray(dzChart.data)) {
    for (const t of dzChart.data) {
      const title = cleanTitle(t.title_short || t.title);
      const rawArtist = String((t.artist && t.artist.name) || '').trim();
      if (!HAS_CJK.test(title) && !HAS_HANGUL.test(title) && !HAS_KANA.test(title)) {
        await tryAdd('en', { title, rawArtist, rank: Number(t.rank) || 600000, albumId: t.album && t.album.id }, rawArtist);
      }
    }
  }

  for (const l of LANGS) {
    fs.writeFileSync(path.join(CAT_DIR, `${l}.json`), JSON.stringify(catalogs[l]));
  }
  console.log('Deezer expansion added:', added, 'total added:', Object.values(added).reduce((a, b) => a + b, 0));
  for (const l of LANGS) {
    if (samples[l].length) console.log(`  [${l} samples]`, samples[l].join(' | '));
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
