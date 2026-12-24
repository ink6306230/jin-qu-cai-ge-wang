#!/usr/bin/env node
'use strict';

/**
 * Expand DISTINCT ARTIST COUNT for the dedicated Guess-Artist (估歌手) directory
 * (data/catalog/guess-artist/), focusing especially on Cantonese (yue) & K-POP (ko)
 * where artist diversity matters most for Tier 3-4.
 *
 * Adds 3-5 signature tracks per newly added artist (IDs >= 2000001),
 * completely isolated from the main 估歌名 catalog.
 */

const fs = require('fs');
const path = require('path');

const GA_DIR = path.join(__dirname, '..', 'data', 'catalog', 'guess-artist');
const HAS_KANA = /[\u3040-\u30fa\u30fc-\u30ff]/;
const HAS_HANGUL = /[\uac00-\ud7af]/;
const HAS_CJK = /[\u4e00-\u9faf]/;
const BAD_TITLE_RE = /\b(inst\.?|instrumental|karaoke|off vocal|remix|live|acoustic|demo|backing track|remake|cover|tribute|sped up|slowed|reverb|edit|radio edit|version|ver\.|concert|tour)\b|伴奏|純音樂|纯音乐|現場|现场|翻唱/i;

function normArtist(a) {
  return String(a || '')
    .toLowerCase()
    .replace(/[\(\[（【].*?[\)\]）】]/g, '')
    .replace(/[\s\-_.,·・'’]+/g, '')
    .trim() || String(a || '').toLowerCase();
}

function normTitle(t) {
  return String(t || '')
    .toLowerCase()
    .replace(/[\(\[（【].*?[\)\]）】]/g, '')
    .replace(/[\s\-_.,·・'’"!?！？:：\/]+/g, '')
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

async function deezerArtistTop(query, limit = 5) {
  const sj = await fetchJson(`https://api.deezer.com/search/artist?q=${encodeURIComponent(query)}&limit=5`);
  const qa = normArtist(query);
  const hit = sj && Array.isArray(sj.data) && sj.data.find(a => {
    const ha = normArtist(a.name);
    return ha && qa && (ha === qa || ha.includes(qa) || qa.includes(ha));
  });
  if (!hit || !hit.id) return [];
  const tj = await fetchJson(`https://api.deezer.com/artist/${hit.id}/top?limit=${limit}`);
  if (!tj || !Array.isArray(tj.data)) return [];
  return tj.data.map(t => ({
    title: String(t.title_short || t.title || '').trim(),
    rawArtist: String((t.artist && t.artist.name) || hit.name).trim(),
    rank: Number(t.rank) || 0,
  }));
}

// Curated expansion seeds focusing on boosting DISTINCT ARTIST COUNT (especially yue + ko)
const NEW_ARTISTS = {
  yue: [
    // Classic & 90s/00s/10s/20s HK Cantonese singers & bands often missing from main yue pool
    { q: 'Danny Chan', c: '陳百強' }, { q: 'Alan Tam', c: '譚詠麟' }, { q: 'Anita Mui', c: '梅艷芳' },
    { q: 'George Lam', c: '林子祥' }, { q: 'Sally Yeh', c: '葉蒨文' }, { q: 'Roman Tam', c: '羅文' },
    { q: 'Paula Tsui', c: '徐小鳳' }, { q: 'Sam Hui', c: '許冠傑' }, { q: 'Jenny Tseng', c: '甄妮' },
    { q: 'Priscilla Chan', c: '陳慧嫻' }, { q: 'Sandy Lam', c: '林憶蓮' }, { q: 'Shirley Kwan', c: '關淑怡' },
    { q: 'Vivian Chow', c: '周慧敏' }, { q: 'Cass Phang', c: '彭羚' }, { q: 'Winnie Lau', c: '劉小慧' },
    { q: 'Karen Tong', c: '湯寶如' }, { q: 'Vivian Lai', c: '黎瑞恩' }, { q: 'Linda Wong', c: '王馨平' },
    { q: 'Amanda Lee', c: '李蕙敏' }, { q: 'Gigi Leung', c: '梁詠琪' }, { q: 'Charlie Yeung', c: '楊采妮' },
    { q: 'Fiona Sit', c: '薛凱琪' }, { q: 'Stephy Tang', c: '鄧麗欣' }, { q: 'Kary Ng', c: '吳雨霏' },
    { q: 'Theresa Fu', c: '傅穎' }, { q: 'Miki Yeung', c: '楊愛瑾' }, { q: 'Ivana Wong', c: '王菀之' },
    { q: 'Denise Ho', c: '何韻詩' }, { q: 'Ella Koon', c: '官恩娜' }, { q: 'Vincy Chan', c: '泳兒' },
    { q: 'Mag Lam', c: '林欣彤' }, { q: 'Joyce Cheng', c: '鄭欣宜' }, { q: 'Shiga Lin', c: '連詩雅' },
    { q: 'AGA', c: 'AGA' }, { q: 'Gin Lee', c: 'Gin Lee' }, { q: 'Jace Chan', c: '陳凱詠' },
    { q: 'Cloud Wan', c: '雲浩影' }, { q: 'Chantel Yiu', c: '姚焯菲' }, { q: 'Yumi Chung', c: '鍾柔美' },
    { q: 'Windy Zhan', c: '詹天文' }, { q: 'Gigi Yim', c: '炎明熹' }, { q: 'Marf Yau', c: '邱彥筒' },
    { q: 'COLLAR', c: 'COLLAR' }, { q: 'Lolly Talk', c: 'Lolly Talk' }, { q: 'STRAYZ', c: 'STRAYZ' },
    { q: 'Kiri T', c: 'Kiri T' }, { q: 'moon tang', c: 'moon tang' }, { q: 'Nancy Kwai', c: 'Nancy Kwai' },
    { q: 'per se', c: 'per se' }, { q: 'The Hertz', c: 'The Hertz' }, { q: 'Nowhere Boys', c: 'Nowhere Boys' },
    { q: 'Pandora', c: 'Pandora' }, { q: 'Zpecial', c: 'Zpecial' }, { q: 'ToNick', c: 'ToNick' },
    { q: 'Kolor', c: 'Kolor' }, { q: 'LMF', c: 'LMF' }, { q: 'Fama', c: '農夫' },
    { q: 'Softhard', c: '軟硬天師' }, { q: 'C AllStar', c: 'C AllStar' }, { q: 'Shine', c: 'Shine' },
    { q: 'at17', c: 'at17' }, { q: 'Eman Lam', c: '林二汶' }, { q: 'Ellen Loo', c: '盧凱彤' },
    { q: 'Chet Lam', c: '林一峰' }, { q: 'Pong Nan', c: '藍奕邦' }, { q: 'Endy Chow', c: '周國賢' },
    { q: 'Justin Lo', c: '側田' }, { q: 'Hins Cheung', c: '張敬軒' }, { q: 'Khalil Fong', c: '方大同' },
    { q: 'Alfred Hui', c: '許廷鏗' }, { q: 'Hubert Wu', c: '胡鴻鈞' }, { q: 'James Ng', c: '吳業坤' },
    { q: 'Phil Lam', c: '林奕匡' }, { q: 'Jason Chan', c: '陳柏宇' }, { q: 'Pakho Chau', c: '周柏豪' },
    { q: 'Ken Hung', c: '洪卓立' }, { q: 'Kenny Kwan', c: '關智斌' }, { q: 'Steven Cheung', c: '張致恆' },
    { q: 'Alex Fong', c: '方力申' }, { q: 'Ronald Cheng', c: '鄭中基' }, { q: 'Juno Mak', c: '麥浚龍' },
    { q: 'Edmond Leung', c: '梁漢文' }, { q: 'William So', c: '蘇永康' }, { q: 'Andy Hui', c: '許志安' },
    { q: 'Dicky Cheung', c: '張衛健' }, { q: 'Alex To', c: '杜德偉' }, { q: 'Christopher Wong', c: '黃凱芹' },
    { q: 'Dave Wong', c: '王傑' }, { q: 'Tai Chi', c: '太極' }, { q: 'Tat Ming Pair', c: '達明一派' },
    { q: 'Grasshopper', c: '草蜢' }, { q: 'Ian Chan', c: '陳卓賢' }, { q: 'Edan Lui', c: '呂爵安' },
    { q: 'Jer Lau', c: '柳應廷' }, { q: 'Anson Kong', c: '江𤒹生' }, { q: 'Lokman Yeung', c: '楊樂文' },
    { q: 'Jeremy Lee', c: '李駿傑' }, { q: 'Stanley Yau', c: '邱士縉' }, { q: 'Tyson Yoshi', c: 'Tyson Yoshi' },
    { q: 'TIAB', c: 'TIAB' }, { q: 'Lewsz', c: 'Lewsz' }, { q: 'BYEJACK', c: 'BYEJACK' },
    { q: 'Novel Fergus', c: 'Novel Fergus' }, { q: 'JB', c: 'JB' }, { q: 'Dough-Boy', c: 'Dough-Boy' },
    { q: 'Mansonvibes', c: '張進翹' }, { q: 'YT Chau', c: '周殷廷' }, { q: 'CY Leo', c: '何卓彥' },
    { q: 'Jaime Cheung', c: '張天穎' }, { q: 'Sica', c: '何洛瑤' }, { q: 'Winka Chan', c: '陳泳伽' },
    { q: 'Gordon Flanders', c: 'Gordon Flanders' }, { q: 'Teddy Fan', c: '范梓謙' },
    { q: 'Kaho Hung', c: '洪嘉豪' }, { q: 'MC Cheung', c: 'MC 張天賦' }, { q: 'Terence Lam', c: '林家謙' },
    { q: 'Gareth.T', c: 'Gareth.T' }, { q: 'Serrini', c: 'Serrini' }, { q: 'Panther Chan', c: '陳蕾' },
    { q: 'Charmaine Fong', c: '方皓玟' }, { q: 'Janice Vidal', c: '衛蘭' }, { q: 'Jill Vidal', c: '衛詩' },
    { q: 'Cath Wong', c: '黃妍' }, { q: 'Mischa Ip', c: '葉巧琳' }, { q: 'Hana Kuk', c: '菊梓喬' },
    { q: 'Jinny Ng', c: '吳若希' }, { q: 'Stephanie Ho', c: '何雁詩' }, { q: 'Kayee Tam', c: '譚嘉儀' },
    { q: 'Fred Cheng', c: '鄭俊弘' }, { q: 'Deep Ng', c: '吳浩康' }, { q: 'Sherman Chung', c: '鍾舒漫' },
    { q: 'Angela Hui', c: '許靖韻' }, { q: 'Gladys Li', c: '李靖筠' }, { q: 'Ruco Chan', c: '陳展鵬' },
    { q: 'Raymond Lam', c: '林峯' }, { q: 'Bosco Wong', c: '黃宗澤' }, { q: 'Ron Ng', c: '吳卓羲' },
    { q: 'Chilam Cheung', c: '張智霖' }, { q: 'Jordan Chan', c: '陳小春' }, { q: 'Ekin Cheng', c: '鄭伊健' },
  ],
  ko: [
    { q: 'ZEROBASEONE', c: '제로베이스원 (ZEROBASEONE)' },
    { q: 'BOYNEXTDOOR', c: '보이넥스트도어 (BOYNEXTDOOR)' },
    { q: 'PLAVE', c: '플레이브 (PLAVE)' },
    { q: 'MEOVV', c: '미야오 (MEOVV)' },
    { q: 'izna', c: '이즈나 (izna)' },
    { q: 'Hearts2Hearts', c: '하츠투하츠 (Hearts2Hearts)' },
    { q: 'KiiiKiii', c: '키키 (KiiiKiii)' },
    { q: 'FIFTY FIFTY', c: '피프티피프티 (FIFTY FIFTY)' },
    { q: 'fromis_9', c: '프로미스나인 (fromis_9)' },
    { q: 'STAYC', c: '스테이씨 (STAYC)' },
    { q: 'Kep1er', c: '케플러 (Kep1er)' },
    { q: 'VIVIZ', c: '비비지 (VIVIZ)' },
    { q: 'Dreamcatcher', c: '드림캐쳐 (Dreamcatcher)' },
    { q: 'Billlie', c: '빌리 (Billlie)' },
    { q: 'LIGHTSUM', c: '라잇썸 (LIGHTSUM)' },
    { q: 'PURPLE KISS', c: '퍼플키스 (PURPLE KISS)' },
    { q: 'CRAVITY', c: '크래비티 (CRAVITY)' },
    { q: 'P1Harmony', c: '피원하모니 (P1Harmony)' },
    { q: 'xikers', c: '싸이커스 (xikers)' },
    { q: 'TEMPEST', c: '템페스트 (TEMPEST)' },
    { q: 'ONEUS', c: '원어스 (ONEUS)' },
    { q: 'VERIVERY', c: '베리베리 (VERIVERY)' },
    { q: 'AB6IX', c: '에이비식스 (AB6IX)' },
    { q: 'CIX', c: '씨아이엑스 (CIX)' },
    { q: 'WEi', c: '위아이 (WEi)' },
    { q: 'Xdinary Heroes', c: '엑스디너리 히어로즈 (Xdinary Heroes)' },
    { q: 'N.Flying', c: '엔플라잉 (N.Flying)' },
    { q: 'LUCY', c: '루시 (LUCY)' },
    { q: 'The Rose', c: '더로즈 (The Rose)' },
    { q: 'HYUKOH', c: '혁오 (HYUKOH)' },
    { q: '10CM', c: '십센치 (10CM)' },
    { q: 'MeloMance', c: '멜로망스 (MeloMance)' },
    { q: 'JANNABI', c: '잔나비 (JANNABI)' },
    { q: 'Car, the garden', c: '카더가든 (Car, the garden)' },
    { q: 'BIBI', c: '비비 (BIBI)' },
    { q: 'LeeHi', c: '이하이 (LeeHi)' },
    { q: 'CHUNG HA', c: '청하 (CHUNG HA)' },
    { q: 'SUNMI', c: '선미 (SUNMI)' },
    { q: 'JEON SOMI', c: '전소미 (JEON SOMI)' },
    { q: 'KWON EUNBI', c: '권은비 (KWON EUNBI)' },
    { q: 'YENA', c: '최예나 (YENA)' },
    { q: 'CHUU', c: '츄 (CHUU)' },
    { q: 'WOODZ', c: '우즈 (WOODZ)' },
    { q: 'B.I', c: '비아이 (B.I)' },
    { q: 'Lee Mujin', c: '이무진 (Lee Mujin)' },
    { q: 'Lim Young Woong', c: '임영웅 (Lim Young Woong)' },
    { q: 'BE\'O', c: '비오 (BE\'O)' },
    { q: 'ASH ISLAND', c: '애쉬 아일랜드 (ASH ISLAND)' },
    { q: 'CHANGMO', c: '창모 (CHANGMO)' },
    { q: 'pH-1', c: '피에이치원 (pH-1)' },
  ],
};

async function main() {
  let nextId = 2000001;
  const files = {};
  const existingArtists = {};

  for (const lang of ['yue', 'ko']) {
    const arr = JSON.parse(fs.readFileSync(path.join(GA_DIR, `${lang}.json`), 'utf8'));
    files[lang] = arr;
    existingArtists[lang] = new Set();
    for (const s of arr) {
      if ((s.id || 0) >= nextId) nextId = s.id + 1;
      existingArtists[lang].add(normArtist(s.artist));
    }
  }

  const stats = { yue: { newArtists: 0, tracks: 0 }, ko: { newArtists: 0, tracks: 0 } };

  for (const [lang, seeds] of Object.entries(NEW_ARTISTS)) {
    const missing = seeds.filter(s => !existingArtists[lang].has(normArtist(s.c)));
    console.log(`[${lang}] checking ${missing.length} candidate new artists via Deezer...`);
    for (const { q, c } of missing) {
      const tracks = await deezerArtistTop(q, 5);
      const qk = normArtist(q);
      const addedForArtist = [];
      const seenT = new Set();
      for (const tr of tracks) {
        const rk = normArtist(tr.rawArtist);
        if (!rk || (!rk.includes(qk) && !qk.includes(rk))) continue;
        if (!tr.title || tr.title.length > 60 || BAD_TITLE_RE.test(tr.title)) continue;
        if (lang === 'yue' && (!HAS_CJK.test(tr.title) || HAS_KANA.test(tr.title) || HAS_HANGUL.test(tr.title))) continue;
        if (lang === 'ko' && HAS_KANA.test(tr.title)) continue;
        const tk = normTitle(tr.title);
        if (!tk || seenT.has(tk)) continue;
        seenT.add(tk);
        addedForArtist.push({
          id: nextId++,
          title: tr.title,
          artist: c,
          year: 2020,
          language: lang,
          genre: 'pop',
          collection: 'all',
          search: `${c} ${tr.title}`,
          previewSource: 'Deezer',
          popularity: tr.rank >= 400000 ? 85 : tr.rank >= 150000 ? 78 : 70,
          decade: '2020s',
        });
      }
      if (addedForArtist.length > 0) {
        files[lang].push(...addedForArtist);
        existingArtists[lang].add(normArtist(c));
        stats[lang].newArtists++;
        stats[lang].tracks += addedForArtist.length;
      }
      await new Promise(r => setTimeout(r, 60));
    }
    fs.writeFileSync(path.join(GA_DIR, `${lang}.json`), JSON.stringify(files[lang]));
  }
  console.log('Guess-Artist expansion complete:', stats);
}

main().catch(e => { console.error(e); process.exitCode = 1; });
