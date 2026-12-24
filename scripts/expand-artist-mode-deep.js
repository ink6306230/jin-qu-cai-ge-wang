#!/usr/bin/env node
'use strict';

/**
 * Deep discography expander for the dedicated Artist-Mode catalog
 * (data/catalog/artists/) — brings all 492 qualifying artists closer to
 * the 250-track cap using Deezer /top + studio /albums + /album/:id/tracks.
 *
 * - Completely isolated inside data/catalog/artists/ (zero impact on main 5-tier catalog).
 * - Preserves all existing tracks (zero deletions).
 * - Filters out Live / Concert / Karaoke / Instrumental / Remix / Intro / Outro.
 * - Strict script purity (zh_yue requires CJK, ja requires Kana/Kanji, ko excludes Kana, en excludes CJK/Kana/Hangul).
 */

const fs = require('fs');
const path = require('path');

const ART_DIR = path.join(__dirname, '..', 'data', 'catalog', 'artists');
const MAX_PER_ARTIST = 250;
const CONCURRENCY = 6;

const HAS_KANA = /[\u3040-\u30fa\u30fc-\u30ff]/;
const HAS_HANGUL = /[\uac00-\ud7af]/;
const HAS_CJK = /[\u4e00-\u9faf]/;

const BAD_TITLE_RE = /\b(inst\.?|instrumental|karaoke|off vocal|remix|live|acoustic|demo|backing track|remake|cover|tribute|sped up|slowed|reverb|edit|radio edit|tv size|movie size|commentary|skit|interlude|intro|outro|overture|orchestra|concert|tour|medley|bonus track|voice memo)\b|伴奏|純音樂|纯音乐|現場|现场|演唱會|演唱会|翻唱|試聽|试听|串燒|组曲|組曲/i;
const BAD_ALBUM_RE = /\b(live|concert|tour|karaoke|instrumental|remix|tribute|karaoke|unplugged|symphonic)\b|演唱會|演唱会|現場|现场|精選Live/i;

// High-yield English/romanized query aliases for Deezer artist search
const DEEZER_QUERY_ALIAS = {
  '陳奕迅': 'Eason Chan', '張學友': 'Jacky Cheung', '劉德華': 'Andy Lau', '郭富城': 'Aaron Kwok',
  '黎明': 'Leon Lai', '張國榮': 'Leslie Cheung', '梅艷芳': 'Anita Mui', '譚詠麟': 'Alan Tam',
  '張敬軒': 'Hins Cheung', '林家謙': 'Terence Lam', 'MC 張天賦': 'MC Cheung', '容祖兒': 'Joey Yung',
  '楊千嬅': 'Miriam Yeung', '鄭秀文': 'Sammi Cheng', '陳慧琳': 'Kelly Chen', '衛蘭': 'Janice Vidal',
  '謝安琪': 'Kay Tse', '古巨基': 'Leo Ku', '李克勤': 'Hacken Lee', '許志安': 'Andy Hui',
  '梁漢文': 'Edmond Leung', '王菲': 'Faye Wong', '莫文蔚': 'Karen Mok', '林憶蓮': 'Sandy Lam',
  '彭羚': 'Cass Phang', '陳蕾': 'Panther Chan', '洪嘉豪': 'Kaho Hung', '姜濤': 'Keung To',
  '盧瀚霆': 'Anson Lo', '馮允謙': 'Jay Fung', '周國賢': 'Endy Chow', '陳柏宇': 'Jason Chan',
  '周柏豪': 'Pakho Chau', '陳小春': 'Jordan Chan', '鄭伊健': 'Ekin Cheng', '鄭中基': 'Ronald Cheng',
  '側田': 'Justin Lo', '方大同': 'Khalil Fong', '蘇永康': 'William So', '林子祥': 'George Lam',
  '葉蒨文': 'Sally Yeh', '陳慧嫻': 'Priscilla Chan', '關淑怡': 'Shirley Kwan', '周慧敏': 'Vivian Chow',
  '梁詠琪': 'Gigi Leung', '薛凱琪': 'Fiona Sit', '王菀之': 'Ivana Wong', '盧巧音': 'Candy Lo',
  '陳百強': 'Danny Chan', '林奕匡': 'Phil Lam', '許廷鏗': 'Alfred Hui', '麥浚龍': 'Juno Mak',
  '連詩雅': 'Shiga Lin', '方皓玟': 'Charmaine Fong', '吳雨霏': 'Kary Ng', '鄧麗欣': 'Stephy Tang',
  '周杰倫': 'Jay Chou', '林俊傑': 'JJ Lin', '鄧紫棋': 'G.E.M.', '五月天': 'Mayday',
  '告五人': 'Accusefive', '韋禮安': 'WeiBird', '周興哲': 'Eric Chou', '李榮浩': 'Ronghao Li',
  '薛之謙': 'Joker Xue', '毛不易': 'Mao Buyi', '徐佳瑩': 'LaLa Hsu', '田馥甄': 'Hebe Tien',
  '蔡依林': 'Jolin Tsai', '蘇打綠': 'Sodagreen', '張惠妹': 'A-Mei', '梁靜茹': 'Fish Leong',
  '孫燕姿': 'Stefanie Sun', '林宥嘉': 'Yoga Lin', '陶喆': 'David Tao', '王力宏': 'Wang Leehom',
  '蕭敬騰': 'Jam Hsiao', '吳青峰': 'Wu Qing Feng', '伍佰': 'Wu Bai', '任賢齊': 'Richie Jen',
  '周華健': 'Wakin Chau', '張信哲': 'Jeff Chang', '光良': 'Michael Wong', '品冠': 'Victor Wong',
  '劉若英': 'Rene Liu', '王心凌': 'Cyndi Wang', '張韶涵': 'Angela Zhang', '楊丞琳': 'Rainie Yang',
  '許茹芸': 'Valen Hsu', '戴佩妮': 'Penny Tai', '范曉萱': 'Mavis Fan', '那英': 'Na Ying',
  '辛曉琪': 'Winnie Hsin', '蘇慧倫': 'Tarcy Su', '徐懷鈺': 'Yuki Hsu', '陳綺貞': 'Cheer Chen',
  '蔡健雅': 'Tanya Chua', '盧廣仲': 'Crowd Lu', '張震嶽': 'Chang Chen-Yue', '潘瑋柏': 'Will Pan',
  '羅志祥': 'Show Lo', '李宗盛': 'Jonathan Lee', '動力火車': 'Power Station', '周傳雄': 'Steve Chou',
  '張宇': 'Phil Chang', '林志炫': 'Terry Lin', '米津玄師': 'Kenshi Yonezu', '藤井風': 'Fujii Kaze',
  '宇多田ヒカル': 'Hikaru Utada', 'あいみょん': 'Aimyon', '優里': 'Yuuri', '星野源': 'Gen Hoshino',
  'Official髭男dism': 'Official HIGE DANdism', 'ヨルシカ': 'Yorushika',
  'ずっと真夜中でいいのに。': 'ZUTOMAYO', '緑黄色社会': 'Ryokuoushoku Shakai',
  '安室奈美恵': 'Namie Amuro', '浜崎あゆみ': 'Ayumi Hamasaki', '倖田來未': 'Koda Kumi',
  '中島美嘉': 'Mika Nakashima', '倉木麻衣': 'Mai Kuraki', '椎名林檎': 'Sheena Ringo',
  'スピッツ': 'Spitz', 'サザンオールスターズ': 'Southern All Stars', 'いきものがかり': 'Ikimonogakari',
  '大塚愛': 'Ai Otsuka', '水樹奈々': 'Nana Mizuki', '西野カナ': 'Kana Nishino',
  '槇原敬之': 'Noriyuki Makihara', '平井堅': 'Ken Hirai', '福山雅治': 'Masaharu Fukuyama',
  '小田和正': 'Kazumasa Oda', '山下達郎': 'Tatsuro Yamashita', '竹内まりや': 'Mariya Takeuchi',
  '桑田佳祐': 'Keisuke Kuwata', '嵐': 'Arashi', 'ゆず': 'Yuzu', 'コブクロ': 'Kobukuro',
  'ポルノグラフィティ': 'Porno Graffitti', 'サカナクション': 'Sakanaction', 'マカロニえんぴつ': 'Macaroni Empitsu',
};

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
    .replace(/\s*-\s*remaster(?:ed)?(?:\s+\d{4})?$/i, '')
    .trim();
}

async function fetchJson(url, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) return null;
    const j = await r.json();
    if (j && j.error && j.error.code === 4) {
      // Deezer quota limit: brief backoff & retry once
      await new Promise(res => setTimeout(res, 1200));
      const r2 = await fetch(url);
      return r2.ok ? await r2.json() : null;
    }
    return j;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function findDeezerArtist(artistName, grp) {
  const candidates = [];
  if (DEEZER_QUERY_ALIAS[artistName]) candidates.push(DEEZER_QUERY_ALIAS[artistName]);
  if (grp === 'ko') {
    const paren = artistName.match(/\(([^)]+)\)/);
    if (paren) candidates.push(paren[1]);
  }
  candidates.push(artistName);

  for (const q of [...new Set(candidates)]) {
    const sj = await fetchJson(`https://api.deezer.com/search/artist?q=${encodeURIComponent(q)}&limit=5`);
    if (!sj || !Array.isArray(sj.data) || !sj.data.length) continue;
    const qk = normArtist(q);
    const ak = normArtist(artistName);
    const hit = sj.data.find(a => {
      const ha = normArtist(a.name);
      return ha && ((qk && (ha === qk || ha.includes(qk) || qk.includes(ha))) || (ak && (ha === ak || ha.includes(ak) || ak.includes(ha))));
    });
    if (hit && hit.id) return hit;
  }
  return null;
}

async function runPool(items, worker, concurrency = CONCURRENCY) {
  let idx = 0;
  const runners = Array.from({ length: concurrency }, async () => {
    while (idx < items.length) {
      const cur = items[idx++];
      await worker(cur);
    }
  });
  await Promise.all(runners);
}

async function main() {
  const index = JSON.parse(fs.readFileSync(path.join(ART_DIR, 'index.json'), 'utf8'));
  let nextId = 1000001;
  const groupFiles = {};
  for (const grp of ['zh_yue', 'en', 'ja', 'ko']) {
    const obj = JSON.parse(fs.readFileSync(path.join(ART_DIR, `${grp}.json`), 'utf8'));
    groupFiles[grp] = obj;
    for (const list of Object.values(obj.artists)) {
      for (const t of list) if ((t.id || 0) >= nextId) nextId = t.id + 1;
    }
  }

  const added = { zh_yue: 0, en: 0, ja: 0, ko: 0 };

  function pushTrack(grp, artistName, seenSet, title, year, lang) {
    const list = groupFiles[grp].artists[artistName];
    if (!list || list.length >= MAX_PER_ARTIST) return false;
    const ct = cleanTitle(title);
    if (!ct || ct.length > 60 || BAD_TITLE_RE.test(ct)) return false;
    if (grp === 'zh_yue' && (!HAS_CJK.test(ct) || HAS_KANA.test(ct) || HAS_HANGUL.test(ct))) return false;
    if (grp === 'ja' && !HAS_KANA.test(ct) && !HAS_CJK.test(ct)) return false;
    if (grp === 'ko' && HAS_KANA.test(ct)) return false;
    if (grp === 'en' && (HAS_CJK.test(ct) || HAS_HANGUL.test(ct) || HAS_KANA.test(ct))) return false;
    const tk = normTitle(ct);
    if (!tk || seenSet.has(tk)) return false;
    seenSet.add(tk);
    list.push({
      id: nextId++,
      title: ct,
      artist: artistName,
      year: year >= 1985 && year <= 2026 ? year : 2020,
      language: lang,
      search: `${artistName} ${ct}`,
      previewSource: 'Deezer',
      popularity: 60,
      tier: 1,
    });
    added[grp]++;
    return true;
  }

  const jobs = [];
  for (const grp of ['zh_yue', 'en', 'ja', 'ko']) {
    for (const a of (index.groups[grp]?.artists || [])) {
      if (a.count < MAX_PER_ARTIST) jobs.push({ grp, a });
    }
  }
  console.log(`Deep-expanding ${jobs.length} artists toward ${MAX_PER_ARTIST} tracks/artist via Deezer discographies...`);

  let done = 0;
  await runPool(jobs, async ({ grp, a }) => {
    const list = groupFiles[grp].artists[a.artist];
    if (!list || list.length >= MAX_PER_ARTIST) return;
    const seen = new Set(list.map(t => normTitle(t.title)));
    const defaultLang = grp === 'zh_yue' ? (a.langs.includes('yue') && !a.langs.includes('zh') ? 'yue' : 'zh') : grp;

    const hit = await findDeezerArtist(a.artist, grp);
    if (hit) {
      // 1. Top tracks (up to 100)
      const top = await fetchJson(`https://api.deezer.com/artist/${hit.id}/top?limit=100`);
      if (top && Array.isArray(top.data)) {
        for (const tr of top.data) {
          if (list.length >= MAX_PER_ARTIST) break;
          pushTrack(grp, a.artist, seen, tr.title_short || tr.title, 2020, defaultLang);
        }
      }
      // 2. Studio albums & EPs (up to 18 albums) to reach 100-250 tracks!
      if (list.length < MAX_PER_ARTIST) {
        const albs = await fetchJson(`https://api.deezer.com/artist/${hit.id}/albums?limit=35`);
        if (albs && Array.isArray(albs.data)) {
          const studio = albs.data
            .filter(al => !BAD_ALBUM_RE.test(al.title || '') && (al.record_type === 'album' || al.record_type === 'ep' || al.record_type === 'single'))
            .sort((x, y) => (x.record_type === 'album' ? 0 : x.record_type === 'ep' ? 1 : 2) - (y.record_type === 'album' ? 0 : y.record_type === 'ep' ? 1 : 2))
            .slice(0, 18);
          for (const al of studio) {
            if (list.length >= MAX_PER_ARTIST) break;
            const yr = Number(String(al.release_date || '').slice(0, 4)) || 2020;
            const trs = await fetchJson(`https://api.deezer.com/album/${al.id}/tracks?limit=50`);
            if (trs && Array.isArray(trs.data)) {
              for (const tr of trs.data) {
                if (list.length >= MAX_PER_ARTIST) break;
                pushTrack(grp, a.artist, seen, tr.title_short || tr.title, yr, defaultLang);
              }
            }
          }
        }
      }
    }
    done++;
    if (done % 50 === 0 || done === jobs.length) {
      console.log(`Progress: ${done}/${jobs.length} | added so far:`, added);
    }
  });

  for (const grp of ['zh_yue', 'en', 'ja', 'ko']) {
    fs.writeFileSync(path.join(ART_DIR, `${grp}.json`), JSON.stringify(groupFiles[grp]));
  }
  console.log('Deep Artist-Mode expansion finished:', added, 'total added:', Object.values(added).reduce((a, b) => a + b, 0));
}

main().catch(e => { console.error(e); process.exitCode = 1; });
