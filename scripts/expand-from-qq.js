#!/usr/bin/env node
'use strict';

/**
 * Expand song catalog using the keyless QQ Music musicu.fcg API
 * (charts + artist search), converting Simplified -> Traditional Chinese
 * for yue/zh tracks (via opencc-js when available in /tmp/s2t) and
 * mapping chart ranks into popularity scores aligned with the
 * maxPop 95/90/75/70 5-tier system.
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

const BAD_TITLE_RE = /\b(inst\.?|instrumental|karaoke|off vocal|remix|live|acoustic|demo|backing track|remake|cover|tribute|sped up|slowed|reverb|edit|radio edit|version|ver\.|tv size|movie size|commentary|skit|interlude|intro|outro|dj版|伴奏|純音樂|纯音乐|現場|现场|合唱版|翻唱|試聽|试听|鈴聲|铃声|片段)\b|主題曲|主题曲|插曲|片頭曲|片头曲|片尾曲|國語版|国语版|粵語版|粤语版/i;

let toHK = s => s;
try {
  const OpenCC = require('/tmp/s2t/node_modules/opencc-js');
  toHK = OpenCC.Converter({ from: 'cn', to: 'hk' });
} catch {
  console.warn('Note: /tmp/s2t opencc-js not found; Chinese text will not be converted S->T.');
}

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
    .replace(/\s*\((?:feat\.?|ft\.?|with\s+|prod\.?)[^)]*\)/gi, '')
    .replace(/\s*（(?:.*?主題曲|.*?插曲|.*?片頭曲|.*?片尾曲|.*?電影.*?|.*?劇集.*?|.*?電視劇.*?|.*?電視.*?|.*?動畫.*?)）/g, '')
    .replace(/\s*-\s*from\s+.*$/i, '')
    .replace(/\s*-\s*remaster(?:ed)?(?:\s+\d{4})?$/i, '')
    .trim();
}

function chartRankToPop(idx) {
  if (idx < 10) return 96;
  if (idx < 25) return 93;
  if (idx < 50) return 89;
  if (idx < 80) return 84;
  return 78;
}

function getDecade(year) {
  const y = Number(year) || 2024;
  if (y < 2000) return '1990s';
  if (y < 2010) return '2000s';
  if (y < 2020) return '2010s';
  return '2020s';
}

async function qqMusicu(body, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch('https://u.y.qq.com/cgi-bin/musicu.fcg', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Referer: 'https://y.qq.com/',
        'User-Agent': 'Mozilla/5.0',
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function fetchToplist(topId, num = 100) {
  const j = await qqMusicu({
    detail: {
      module: 'musicToplist.ToplistInfoServer',
      method: 'GetDetail',
      param: { topId, offset: 0, num },
    },
  });
  const list = j && j.detail && j.detail.data && j.detail.data.songInfoList;
  return Array.isArray(list) ? list : [];
}

async function searchQQArtist(query, num = 20) {
  const j = await qqMusicu({
    req_1: {
      method: 'DoSearchForQQMusicDesktop',
      module: 'music.search.SearchCgiService',
      param: { num_per_page: num, page_num: 1, query, search_type: 0 },
    },
  });
  const list = j && j.req_1 && j.req_1.data && j.req_1.data.body && j.req_1.data.body.song && j.req_1.data.body.song.list;
  return Array.isArray(list) ? list : [];
}

async function main() {
  const catalogs = {};
  let maxId = 0;
  const existingKeys = new Set();
  const artistToLang = new Map(); // normArtistKey -> Set of langs
  const artistCanonical = new Map(); // lang:normArtistKey -> canonical display name
  const zhYueKey = new Map(); // normArtistKey:normTitle -> lang

  for (const l of LANGS) {
    const arr = JSON.parse(fs.readFileSync(path.join(CAT_DIR, `${l}.json`), 'utf8'));
    catalogs[l] = arr;
    for (const s of arr) {
      if ((s.id || 0) > maxId) maxId = s.id;
      const ak = normArtistKey(s.artist);
      const tk = normKey(s.title);
      existingKeys.add(`${l}:${ak}:${tk}`);
      if (!artistToLang.has(ak)) artistToLang.set(ak, new Set());
      artistToLang.get(ak).add(l);
      if (!artistCanonical.has(`${l}:${ak}`)) artistCanonical.set(`${l}:${ak}`, s.artist);
      if (l === 'yue' || l === 'zh') zhYueKey.set(`${ak}:${tk}`, l);
    }
  }

  const added = { yue: 0, zh: 0, en: 0, ja: 0, ko: 0 };
  const samples = { yue: [], zh: [], en: [], ja: [], ko: [] };

  function pickChineseLang(normAk, defaultLang) {
    const langs = artistToLang.get(normAk);
    if (!langs) return defaultLang;
    if (langs.has('yue') && !langs.has('zh')) return 'yue';
    if (langs.has('zh') && !langs.has('yue')) return 'zh';
    return defaultLang;
  }

  function tryAdd(lang, rawTitle, rawArtist, pubDate, pop, canonicalArtistOverride) {
    if (!rawTitle || !rawArtist) return false;

    let title = cleanTitle(rawTitle);
    let artist = canonicalArtistOverride || String(rawArtist).trim();

    if (lang === 'yue' || lang === 'zh') {
      title = toHK(title);
      if (!canonicalArtistOverride) {
        artist = toHK(artist);
        const mapped = artistCanonical.get(`${lang}:${normArtistKey(artist)}`);
        if (mapped) artist = mapped;
      }
    }

    if (!title || !artist || title.length > 60) return false;
    if (BAD_TITLE_RE.test(title) || BAD_TITLE_RE.test(rawTitle)) return false;

    // Script / language purity checks
    if (lang === 'en' && (HAS_CJK.test(title) || HAS_HANGUL.test(title) || HAS_KANA.test(title))) return false;
    if (lang === 'en' && (HAS_CJK.test(artist) || HAS_HANGUL.test(artist) || HAS_KANA.test(artist))) return false;
    if (lang === 'ko' && HAS_KANA.test(title)) return false;
    if ((lang === 'yue' || lang === 'zh') && (HAS_KANA.test(title) || HAS_HANGUL.test(title))) return false;
    if ((lang === 'yue' || lang === 'zh') && !HAS_CJK.test(title)) return false;
    if (lang === 'zh' && /粵語|廣東話/.test(title)) return false;
    if (lang === 'yue' && /國語|Mandarin/i.test(title)) return false;

    // Avoid adding J-POP/K-POP tracks where QQ returned a bilingual "JP - EN" weird concatenation when it's super long
    const ak = normArtistKey(artist);
    const tk = normKey(title);
    if (!tk || !ak) return false;

    // For ja, reject titles that are pure Chinese (no kana) unless artist is known Japanese
    if (lang === 'ja' && HAS_CJK.test(title) && !HAS_KANA.test(title) && !artistToLang.get(ak)?.has('ja')) return false;

    // Deduplicate within language
    const k = `${lang}:${ak}:${tk}`;
    if (existingKeys.has(k)) return false;

    // Cross-language dedup for yue <-> zh
    if (lang === 'yue' || lang === 'zh') {
      const other = lang === 'yue' ? 'zh' : 'yue';
      if (zhYueKey.get(`${ak}:${tk}`) === other) return false;
      if (existingKeys.has(`${other}:${ak}:${tk}`)) return false;
    }

    const yrRaw = Number(String(pubDate || '').slice(0, 4));
    const year = yrRaw >= 1990 && yrRaw <= 2026 ? yrRaw : 2024;
    const clampedPop = Math.max(66, Math.min(96, Math.round(pop)));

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
      previewSource: 'QQ Music',
      popularity: clampedPop,
      decade: getDecade(year),
    });
    existingKeys.add(k);
    if (lang === 'yue' || lang === 'zh') zhYueKey.set(`${ak}:${tk}`, lang);
    added[lang]++;
    if (samples[lang].length < 8) samples[lang].push(`${artist} - ${title} (${year}, pop:${clampedPop})`);
    return true;
  }

  // 1. Live QQ Music charts
  const CHARTS = [
    { id: 59, name: '香港地區榜', lang: 'yue', num: 100 },
    { id: 127, name: '台灣KKBOX榜', lang: 'zh', num: 100 },
    { id: 26, name: '熱歌榜', lang: 'zh', smartZhYue: true, num: 100 },
    { id: 4, name: '流行指數榜', lang: 'zh', smartZhYue: true, num: 80 },
    { id: 129, name: '韓國Melon榜', lang: 'ko', num: 100 },
    { id: 16, name: '韓國榜', lang: 'ko', num: 80 },
    { id: 17, name: '日本榜', lang: 'ja', num: 80 },
    { id: 108, name: '美國公告牌榜', lang: 'en', num: 80 },
    { id: 3, name: '歐美榜', lang: 'en', num: 80 },
  ];

  for (const ch of CHARTS) {
    console.log(`Fetching QQ Music chart ${ch.id} (${ch.name})...`);
    const list = await fetchToplist(ch.id, ch.num);
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const title = s.title || s.name || '';
      const singers = Array.isArray(s.singer) ? s.singer : [];
      const rawArtist = singers[0] ? singers[0].name : '';
      if (!title || !rawArtist) continue;
      let targetLang = ch.lang;
      if (ch.smartZhYue) {
        const tradArtist = toHK(rawArtist);
        targetLang = pickChineseLang(normArtistKey(tradArtist), 'zh');
      }
      // If a chart has non-matching script tracks (e.g. English song on Melon/KKBOX/HK chart), skip rather than misclassify
      if (targetLang === 'yue' || targetLang === 'zh') {
        if (!HAS_CJK.test(title) || HAS_KANA.test(title) || HAS_HANGUL.test(title)) continue;
      } else if (targetLang === 'ko') {
        // Keep Korean/English K-pop tracks only from known Korean artists or Hangul titles
        if (!HAS_HANGUL.test(title) && !HAS_HANGUL.test(rawArtist) && !artistToLang.get(normArtistKey(rawArtist))?.has('ko')) continue;
      } else if (targetLang === 'ja') {
        if (!HAS_KANA.test(title) && !HAS_KANA.test(rawArtist) && !artistToLang.get(normArtistKey(rawArtist))?.has('ja')) continue;
      }
      // Respect QQ Music official singer order; try canonical match
      const tradArtist = (targetLang === 'yue' || targetLang === 'zh') ? toHK(rawArtist) : rawArtist;
      const canon = artistCanonical.get(`${targetLang}:${normArtistKey(tradArtist)}`) || tradArtist;
      tryAdd(targetLang, title, rawArtist, s.time_public, chartRankToPop(i), canon);
    }
    await new Promise(r => setTimeout(r, 150));
  }

  // 2. Targeted artist search for high-value Cantonese & Mandarin catalogs (QQ Music's strongest edge!)
  const ARTIST_SEEDS = [
    // Cantonese (yue)
    { lang: 'yue', q: '陳奕迅', c: '陳奕迅' },
    { lang: 'yue', q: '張敬軒', c: '張敬軒' },
    { lang: 'yue', q: '林家謙', c: '林家謙' },
    { lang: 'yue', q: 'MC 張天賦', c: 'MC 張天賦' },
    { lang: 'yue', q: '謝安琪', c: '謝安琪' },
    { lang: 'yue', q: '陳蕾', c: '陳蕾' },
    { lang: 'yue', q: '洪嘉豪', c: '洪嘉豪' },
    { lang: 'yue', q: '姜濤', c: '姜濤' },
    { lang: 'yue', q: '盧瀚霆', c: '盧瀚霆' },
    { lang: 'yue', q: '衛蘭', c: '衛蘭' },
    { lang: 'yue', q: '容祖兒', c: '容祖兒' },
    { lang: 'yue', q: '楊千嬅', c: '楊千嬅' },
    { lang: 'yue', q: '古巨基', c: '古巨基' },
    { lang: 'yue', q: '周國賢', c: '周國賢' },
    { lang: 'yue', q: '馮允謙', c: '馮允謙' },
    { lang: 'yue', q: '李克勤', c: '李克勤' },
    { lang: 'yue', q: '許志安', c: '許志安' },
    { lang: 'yue', q: '梁漢文', c: '梁漢文' },
    { lang: 'yue', q: 'Dear Jane', c: 'Dear Jane' },
    { lang: 'yue', q: 'RubberBand', c: 'RubberBand' },
    { lang: 'yue', q: 'Supper Moment', c: 'Supper Moment' },
    { lang: 'yue', q: '側田', c: '側田' },
    { lang: 'yue', q: '方大同', c: '方大同' },
    { lang: 'yue', q: '陳小春', c: '陳小春' },
    { lang: 'yue', q: '鄭伊健', c: '鄭伊健' },
    { lang: 'yue', q: '張學友', c: '張學友' },
    { lang: 'yue', q: '劉德華', c: '劉德華' },
    { lang: 'yue', q: '郭富城', c: '郭富城' },
    { lang: 'yue', q: '黎明', c: '黎明' },
    { lang: 'yue', q: '王菲', c: '王菲' },
    // Mandarin (zh)
    { lang: 'zh', q: '周杰倫', c: '周杰倫' },
    { lang: 'zh', q: '林俊傑', c: '林俊傑' },
    { lang: 'zh', q: '鄧紫棋', c: '鄧紫棋' },
    { lang: 'zh', q: '五月天', c: '五月天' },
    { lang: 'zh', q: '告五人', c: '告五人' },
    { lang: 'zh', q: '韋禮安', c: '韋禮安' },
    { lang: 'zh', q: '周興哲', c: '周興哲' },
    { lang: 'zh', q: '李榮浩', c: '李榮浩' },
    { lang: 'zh', q: '薛之謙', c: '薛之謙' },
    { lang: 'zh', q: '毛不易', c: '毛不易' },
    { lang: 'zh', q: '徐佳瑩', c: '徐佳瑩' },
    { lang: 'zh', q: '田馥甄', c: '田馥甄' },
    { lang: 'zh', q: '蔡依林', c: '蔡依林' },
    { lang: 'zh', q: '蘇打綠', c: '蘇打綠' },
    { lang: 'zh', q: '張惠妹', c: '張惠妹' },
    { lang: 'zh', q: '梁靜茹', c: '梁靜茹' },
    { lang: 'zh', q: '孫燕姿', c: '孫燕姿' },
    { lang: 'zh', q: '林宥嘉', c: '林宥嘉' },
    { lang: 'zh', q: '陶喆', c: '陶喆' },
    { lang: 'zh', q: '王力宏', c: '王力宏' },
    { lang: 'zh', q: '汪蘇瀧', c: '汪蘇瀧' },
    { lang: 'zh', q: '華晨宇', c: '華晨宇' },
    { lang: 'zh', q: '周深', c: '周深' },
    { lang: 'zh', q: '許嵩', c: '許嵩' },
    { lang: 'zh', q: '單依純', c: '單依純' },
    { lang: 'zh', q: '蔡健雅', c: '蔡健雅' },
    { lang: 'zh', q: '王心凌', c: '王心凌' },
    { lang: 'zh', q: '張韶涵', c: '張韶涵' },
    { lang: 'zh', q: '楊丞琳', c: '楊丞琳' },
    { lang: 'zh', q: 'A-Lin', c: 'A-Lin' },
  ];

  console.log(`Searching QQ Music for ${ARTIST_SEEDS.length} HK/TW/CN artists...`);
  for (const seed of ARTIST_SEEDS) {
    const list = await searchQQArtist(seed.q, 20);
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const title = s.title || s.name || '';
      const singers = Array.isArray(s.singer) ? s.singer : [];
      const primaryRaw = singers[0] ? singers[0].name : '';
      if (!primaryRaw) continue;
      // Ensure primary singer matches seed (don't add random covers/other singers!)
      const tradPrimary = toHK(primaryRaw);
      const pk = normArtistKey(tradPrimary);
      const sk = normArtistKey(seed.c);
      if (!pk || !sk || (!pk.includes(sk) && !sk.includes(pk))) continue;

      const pop = i < 5 ? 95 : i < 12 ? 90 : 83;
      tryAdd(seed.lang, title, primaryRaw, s.time_public, pop, seed.c);
    }
    await new Promise(r => setTimeout(r, 120));
  }

  for (const l of LANGS) {
    fs.writeFileSync(path.join(CAT_DIR, `${l}.json`), JSON.stringify(catalogs[l]));
  }
  console.log('QQ Music expansion added:', added, 'total added:', Object.values(added).reduce((a, b) => a + b, 0));
  for (const l of LANGS) {
    if (samples[l].length) console.log(`  [${l} samples]`, samples[l].join(' | '));
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
