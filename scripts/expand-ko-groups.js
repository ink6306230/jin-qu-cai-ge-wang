'use strict';
/* Deep K-Pop Boy & Girl Groups Expansion
   1. Lifts the old 36-song cap on long-running legendary groups (BTS, TWICE, SNSD, Red Velvet, EXO, etc.)
   2. Adds missing 2nd–5th gen boy & girl groups via iTunes Search API (country=US)
   Strict artist matching, previewUrl verification, no instrumental/live/remix pollution. */

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const songs = JSON.parse(fs.readFileSync(FILE, 'utf8'));

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]|（[^）]*）|【[^】]*】/g, '')
    .replace(/[\s\-_.'’"“”`!?！？,，、。・:：;；/／&＆×x＋+~〜～]+/g, '')
    .trim();
}

const existingKey = new Set(songs.map(s => `${s.language}|${norm(s.artist)}|${norm(s.title)}`));
const existingTitle = new Set(songs.map(s => `${s.language}|${norm(s.title)}`));
let maxId = songs.reduce((m, s) => Math.max(m, s.id || 0), 0);

const SKIP_TRACK = /\b(instrumental|karaoke|inst\.?|mr\.?|live|concert|remix|remake|demo|acoustic\s*ver|japanese\s*ver|jpn\s*ver|chinese\s*ver|chn\s*ver|orchestra|off\s*vocal|bgm|medley|intro|outro|interlude|skit|commentary|narration)\b|カラオケ|伴奏|純音樂|演奏版/i;

// Format: [query, aliases, collection, minDebutYear, perGroupAddCap]
const BOY_GROUPS = [
  ['BTS', ['BTS', '방탄소년단'], 'K-Pop 男團精選', 2013, 80],
  ['EXO', ['EXO', '엑소'], 'K-Pop 男團精選', 2012, 60],
  ['TVXQ!', ['TVXQ!', 'TVXQ', '동방신기', 'DBSK'], 'K-Pop 男團精選', 2003, 55],
  ['2PM', ['2PM'], 'K-Pop 男團精選', 2008, 45],
  ['INFINITE', ['INFINITE', '인피니트'], 'K-Pop 男團精選', 2010, 45],
  ['BTOB', ['BTOB', '비투비'], 'K-Pop 男團精選', 2012, 45],
  ['CNBLUE', ['CNBLUE', '씨엔블루'], 'K-Pop 男團精選', 2010, 40],
  ['HIGHLIGHT', ['HIGHLIGHT', 'BEAST', '하이라이트', '비스트'], 'K-Pop 男團精選', 2009, 40],
  ['MONSTA X', ['MONSTA X', '몬스타엑스'], 'K-Pop 男團精選', 2015, 45],
  ['GOT7', ['GOT7', '갓세븐'], 'K-Pop 男團精選', 2014, 45],
  ['WINNER', ['WINNER', '위너'], 'K-Pop 男團精選', 2014, 40],
  ['iKON', ['iKON', '아이콘'], 'K-Pop 男團精選', 2015, 40],
  ['TREASURE', ['TREASURE', '트레저'], 'K-Pop 男團精選', 2020, 40],
  ['THE BOYZ', ['THE BOYZ', '더보이즈'], 'K-Pop 男團精選', 2017, 45],
  ['VIXX', ['VIXX', '빅스'], 'K-Pop 男團精選', 2012, 40],
  ['ASTRO', ['ASTRO', '아스트로'], 'K-Pop 男團精選', 2016, 40],
  ['SF9', ['SF9'], 'K-Pop 男團精選', 2016, 40],
  ['PENTAGON', ['PENTAGON', '펜타곤'], 'K-Pop 男團精選', 2016, 38],
  ['B1A4', ['B1A4'], 'K-Pop 男團精選', 2011, 35],
  ['Block B', ['Block B', '블락비'], 'K-Pop 男團精選', 2011, 35],
  ["NU'EST", ["NU'EST", '뉴이스트'], 'K-Pop 男團精選', 2012, 35],
  ['MBLAQ', ['MBLAQ', '엠블랙'], 'K-Pop 男團精選', 2009, 30],
  ['B.A.P', ['B.A.P'], 'K-Pop 男團精選', 2012, 35],
  ['RIIZE', ['RIIZE', '라이즈'], 'K-Pop 男團精選', 2023, 35],
  ['ZEROBASEONE', ['ZEROBASEONE', 'ZB1'], 'K-Pop 男團精選', 2023, 35],
  ['BOYNEXTDOOR', ['BOYNEXTDOOR'], 'K-Pop 男團精選', 2023, 35],
  ['TWS', ['TWS'], 'K-Pop 男團精選', 2024, 30],
  ['ONF', ['ONF', '온앤오프'], 'K-Pop 男團精選', 2017, 35],
  ['AB6IX', ['AB6IX'], 'K-Pop 男團精選', 2019, 35],
  ['P1Harmony', ['P1Harmony'], 'K-Pop 男團精選', 2020, 35],
  ['ONEUS', ['ONEUS', '원어스'], 'K-Pop 男團精選', 2019, 35],
  ['CRAVITY', ['CRAVITY'], 'K-Pop 男團精選', 2020, 35],
  ['CIX', ['CIX'], 'K-Pop 男團精選', 2019, 30],
  ['Golden Child', ['Golden Child'], 'K-Pop 男團精選', 2017, 30],
  ['VERIVERY', ['VERIVERY'], 'K-Pop 男團精選', 2019, 30],
  ['xikers', ['xikers'], 'K-Pop 男團精選', 2023, 25],
  ['TEMPEST', ['TEMPEST'], 'K-Pop 男團精選', 2022, 25],
  ['Stray Kids', ['Stray Kids', '스트레이 키즈'], 'K-Pop 男團精選', 2018, 60],
  ['SHINee', ['SHINee', '샤이니'], 'K-Pop 男團精選', 2008, 55],
  ['WayV', ['WayV'], 'K-Pop 男團精選', 2019, 30],
];

const GIRL_GROUPS = [
  ["Girls' Generation", ["Girls' Generation", 'SNSD', '소녀시대'], 'K-Pop 女團精選', 2007, 65],
  ['TWICE', ['TWICE', '트와이스'], 'K-Pop 女團精選', 2015, 70],
  ['Red Velvet', ['Red Velvet', '레드벨벳'], 'K-Pop 女團精選', 2014, 65],
  ['BLACKPINK', ['BLACKPINK', '블랙핑크'], 'K-Pop 女團精選', 2016, 40],
  ['f(x)', ['f(x)', 'fx'], 'K-Pop 女團精選', 2009, 45],
  ['KARA', ['KARA', '카라'], 'K-Pop 女團精選', 2007, 45],
  ['SISTAR', ['SISTAR', '씨스타'], 'K-Pop 女團精選', 2010, 40],
  ['miss A', ['miss A', '미쓰에이'], 'K-Pop 女團精選', 2010, 35],
  ['Apink', ['Apink', '에이핑크'], 'K-Pop 女團精選', 2011, 45],
  ['GFRIEND', ['GFRIEND', '여자친구'], 'K-Pop 女團精選', 2015, 45],
  ['MAMAMOO', ['MAMAMOO', '마마무'], 'K-Pop 女團精選', 2014, 45],
  ['EXID', ['EXID'], 'K-Pop 女團精選', 2012, 35],
  ['AOA', ['AOA'], 'K-Pop 女團精選', 2012, 35],
  ["Girl's Day", ["Girl's Day", '걸스데이'], 'K-Pop 女團精選', 2010, 35],
  ['OH MY GIRL', ['OH MY GIRL', '오마이걸'], 'K-Pop 女團精選', 2015, 45],
  ['WJSN', ['WJSN', '우주소녀', 'Cosmic Girls'], 'K-Pop 女團精選', 2016, 40],
  ['Lovelyz', ['Lovelyz', '러블리즈'], 'K-Pop 女團精選', 2014, 38],
  ['Dreamcatcher', ['Dreamcatcher', '드림캐쳐'], 'K-Pop 女團精選', 2017, 45],
  ['fromis_9', ['fromis_9', '프로미스나인'], 'K-Pop 女團精選', 2018, 40],
  ['LOONA', ['LOONA', '이달의 소녀'], 'K-Pop 女團精選', 2016, 40],
  ['IZ*ONE', ['IZ*ONE', '아이즈원'], 'K-Pop 女團精選', 2018, 38],
  ['I.O.I', ['I.O.I'], 'K-Pop 女團精選', 2016, 18],
  ['Kep1er', ['Kep1er'], 'K-Pop 女團精選', 2022, 35],
  ['VIVIZ', ['VIVIZ'], 'K-Pop 女團精選', 2022, 30],
  ['NMIXX', ['NMIXX', '엔믹스'], 'K-Pop 女團精選', 2022, 35],
  ['BABYMONSTER', ['BABYMONSTER'], 'K-Pop 女團精選', 2023, 30],
  ['KISS OF LIFE', ['KISS OF LIFE'], 'K-Pop 女團精選', 2023, 30],
  ['(G)I-DLE', ['(G)I-DLE', 'i-dle', '여자아이들'], 'K-Pop 女團精選', 2018, 45],
  ['SECRET', ['SECRET', '시크릿'], 'K-Pop 女團精選', 2009, 30],
  ['After School', ['After School'], 'K-Pop 女團精選', 2009, 30],
  ['Orange Caramel', ['Orange Caramel'], 'K-Pop 女團精選', 2010, 22],
  ['Rainbow', ['Rainbow', '레인보우'], 'K-Pop 女團精選', 2009, 25],
  ['9MUSES', ['9MUSES', 'Nine Muses'], 'K-Pop 女團精選', 2010, 28],
  ['Dal Shabet', ['Dal Shabet', 'Dalshabet'], 'K-Pop 女團精選', 2011, 25],
  ['Brave Girls', ['Brave Girls', 'BBGIRLS'], 'K-Pop 女團精選', 2011, 25],
  ['FIFTY FIFTY', ['FIFTY FIFTY'], 'K-Pop 女團精選', 2022, 25],
  ['tripleS', ['tripleS'], 'K-Pop 女團精選', 2022, 35],
  ['Billlie', ['Billlie'], 'K-Pop 女團精選', 2021, 30],
  ['H1-KEY', ['H1-KEY'], 'K-Pop 女團精選', 2022, 22],
  ['QWER', ['QWER'], 'K-Pop 女團精選', 2023, 25],
  ['MEOVV', ['MEOVV'], 'K-Pop 女團精選', 2024, 15],
  ['Hearts2Hearts', ['Hearts2Hearts'], 'K-Pop 女團精選', 2025, 15],
  ['KiiiKiii', ['KiiiKiii'], 'K-Pop 女團精選', 2025, 15],
  ['RESCENE', ['RESCENE'], 'K-Pop 女團精選', 2024, 20],
  ['YOUNG POSSE', ['YOUNG POSSE'], 'K-Pop 女團精選', 2023, 20],
  ['NewJeans', ['NewJeans', '뉴진스'], 'K-Pop 女團精選', 2022, 30],
  ['T-ara', ['T-ara', '티아라'], 'K-Pop 女團精選', 2009, 45],
  ['Wonder Girls', ['Wonder Girls', '원더걸스'], 'K-Pop 女團精選', 2007, 40],
];

const TARGETS = [...BOY_GROUPS, ...GIRL_GROUPS];

function artistMatches(rawArtist, aliases) {
  const ra = norm(rawArtist);
  if (!ra) return false;
  return aliases.some(al => {
    const na = norm(al);
    if (!na) return false;
    if (na.length <= 3) return ra === na || rawArtist.toLowerCase().trim() === al.toLowerCase().trim();
    return ra === na || ra.includes(na) || na.includes(ra);
  });
}

async function fetchItunes(query, limit = 120) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&country=US&media=music&entity=song&limit=${limit}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(11000) });
  if (!res.ok) return [];
  const data = await res.json();
  return data.results || [];
}

(async () => {
  const beforeBoy = songs.filter(s => s.language === 'ko' && s.collection === 'K-Pop 男團精選').length;
  const beforeGirl = songs.filter(s => s.language === 'ko' && s.collection === 'K-Pop 女團精選').length;
  console.log(`Starting K-Pop groups: 男團=${beforeBoy}, 女團=${beforeGirl}, sum=${beforeBoy + beforeGirl}`);

  let totalAdded = 0;
  let addedBoy = 0;
  let addedGirl = 0;

  for (let i = 0; i < TARGETS.length; i++) {
    const [query, aliases, collection, minYear, cap] = TARGETS[i];
    try {
      const results = await fetchItunes(query);
      let here = 0;
      for (const r of results) {
        if (here >= cap) break;
        if (!r.previewUrl || !r.trackName || !r.artistName) continue;
        if (!artistMatches(r.artistName, aliases)) continue;
        if (SKIP_TRACK.test(r.trackName)) continue;
        const year = Number((r.releaseDate || '').slice(0, 4));
        if (!year || year < minYear - 1 || year > 2026) continue;
        const nt = norm(r.trackName);
        if (nt.length < 2) continue;
        const k = `ko|${norm(r.artistName)}|${nt}`;
        const ck = `ko|${norm(aliases[0])}|${nt}`;
        const tk = `ko|${nt}`;
        if (existingKey.has(k) || existingKey.has(ck) || (nt.length >= 6 && existingTitle.has(tk))) continue;

        maxId++;
        songs.push({
          id: maxId,
          language: 'ko',
          title: r.trackName,
          artist: aliases[0],
          year,
          genre: 'pop',
          collection,
          tier: 2,
          popularity: 62,
          itunesTrackId: r.trackId,
          previewSource: 'Apple Music',
        });
        existingKey.add(k);
        existingKey.add(ck);
        if (nt.length >= 6) existingTitle.add(tk);
        here++;
        totalAdded++;
        if (collection === 'K-Pop 男團精選') addedBoy++;
        else addedGirl++;
      }
      if (here > 0) console.log(`+ [${collection.includes('男') ? 'B' : 'G'}] ${query}: ${here} tracks`);
    } catch {}
    if ((i + 1) % 20 === 0 || i === TARGETS.length - 1) {
      fs.writeFileSync(FILE, JSON.stringify(songs), 'utf8');
      console.log(`Progress ${i + 1}/${TARGETS.length} | Added: ${totalAdded} (男+${addedBoy}, 女+${addedGirl}) | Total: ${songs.length}`);
    }
    await new Promise(r => setTimeout(r, 240));
  }

  const afterBoy = songs.filter(s => s.language === 'ko' && s.collection === 'K-Pop 男團精選').length;
  const afterGirl = songs.filter(s => s.language === 'ko' && s.collection === 'K-Pop 女團精選').length;
  console.log(`\nDONE! Added ${totalAdded} tracks (男+${addedBoy}, 女+${addedGirl}).`);
  console.log(`K-Pop 男團精選: ${beforeBoy} -> ${afterBoy} | 女團精選: ${beforeGirl} -> ${afterGirl} | Sum: ${afterBoy + afterGirl}`);
  console.log(`Total catalog: ${songs.length}`);
})();
