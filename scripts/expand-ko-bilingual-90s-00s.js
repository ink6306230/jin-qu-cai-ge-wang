'use strict';
/* Bilingual (Korean Hangul + English) Dual-Region (JP + TW) Expansion for 1990–2009 K-Pop Groups
   Fixes the Apple Music US catalog blind spot by querying BOTH JP and TW storefronts
   with BOTH Hangul and English names, then canonicalizing & deduplicating into data/songs.json. */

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

const SKIP_TRACK = /\b(instrumental|karaoke|inst\.?|mr\.?|live|concert|remix|remake|demo|acoustic\s*ver|orchestra|off\s*vocal|bgm|medley|intro|outro|interlude|skit|commentary|narration)\b|カラオケ|伴奏|純音樂|演奏版|オフボーカル|インスト/i;

// [canonicalName, [queries: Hangul, English, aliases], collection, debutYear, cap]
const GROUPS = [
  // 1990s–2000s Boy Groups
  ['H.O.T.', ['H.O.T.'], 'K-Pop 男團精選', 1996, 35],
  ['SECHSKIES', ['젝스키스', 'SECHSKIES', 'Sechs Kies'], 'K-Pop 男團精選', 1997, 35],
  ['신화 (Shinhwa)', ['신화', 'Shinhwa'], 'K-Pop 男團精選', 1998, 40],
  ['g.o.d', ['지오디', 'g.o.d', 'god'], 'K-Pop 男團精選', 1999, 40],
  ['서태지와 아이들 (Seo Taiji and Boys)', ['서태지와 아이들', 'Seo Taiji and Boys', '서태지'], 'K-Pop 男團精選', 1992, 30],
  ['터보 (Turbo)', ['터보', 'Turbo'], 'K-Pop 男團精選', 1995, 35],
  ['클론 (Clon)', ['클론', 'Clon'], 'K-Pop 男團精選', 1996, 25],
  ['동방신기 (TVXQ!)', ['동방신기', 'TVXQ!', 'TVXQ', '東方神起'], 'K-Pop 男團精選', 2003, 45],
  ['슈퍼주니어 (Super Junior)', ['슈퍼주니어', 'Super Junior'], 'K-Pop 男團精選', 2005, 45],
  ['빅뱅 (BIGBANG)', ['빅뱅', 'BIGBANG'], 'K-Pop 男團精選', 2006, 40],
  ['SS501', ['SS501'], 'K-Pop 男團精選', 2005, 35],
  ['SHINee', ['샤이니', 'SHINee'], 'K-Pop 男團精選', 2008, 30],
  ['2PM', ['2PM'], 'K-Pop 男團精選', 2008, 30],
  ['2AM', ['2AM'], 'K-Pop 男團精選', 2008, 25],
  ['FTISLAND', ['FT아일랜드', 'FTISLAND', 'FTIsland'], 'K-Pop 男團精選', 2007, 35],
  ['HIGHLIGHT', ['비스트', 'BEAST', '하이라이트', 'HIGHLIGHT'], 'K-Pop 男團精選', 2009, 25],
  ['엠블랙 (MBLAQ)', ['엠블랙', 'MBLAQ'], 'K-Pop 男團精選', 2009, 25],
  ['클릭비 (Click-B)', ['클릭비', 'Click-B'], 'K-Pop 男團精選', 1999, 25],
  ['NRG', ['엔알지', 'NRG'], 'K-Pop 男團精選', 1997, 25],
  ['플라이 투 더 스카이 (Fly to the Sky)', ['플라이 투 더 스카이', 'Fly to the Sky'], 'K-Pop 男團精選', 1999, 35],

  // 1990s–2000s Girl Groups
  ['S.E.S.', ['S.E.S.'], 'K-Pop 女團精選', 1997, 40],
  ['Fin.K.L', ['핑클', 'Fin.K.L'], 'K-Pop 女團精選', 1998, 40],
  ['Baby V.O.X', ['베이비복스', 'Baby V.O.X'], 'K-Pop 女團精選', 1997, 35],
  ['디바 (Diva)', ['디바', 'DIVA', 'Diva'], 'K-Pop 女團精選', 1997, 30],
  ['샤크라 (Chakra)', ['샤크라', 'Chakra'], 'K-Pop 女團精選', 2000, 30],
  ['샵 (S#arp)', ['샵', 'S#arp', 'Sharp'], 'K-Pop 女團精選', 1998, 30],
  ['쥬얼리 (Jewelry)', ['쥬얼리', 'Jewelry'], 'K-Pop 女團精選', 2001, 35],
  ['슈가 (Sugar)', ['슈가', 'Sugar'], 'K-Pop 女團精選', 2001, 25],
  ['천상지희 더 그레이스 (CSJH)', ['천상지희', 'CSJH The Grace', '天上智喜'], 'K-Pop 女團精選', 2005, 28],
  ['소녀시대 (Girls\' Generation)', ['소녀시대', "Girls' Generation", 'SNSD', '少女時代'], 'K-Pop 女團精選', 2007, 35],
  ['원더걸스 (Wonder Girls)', ['원더걸스', 'Wonder Girls'], 'K-Pop 女團精選', 2007, 35],
  ['카라 (KARA)', ['카라', 'KARA'], 'K-Pop 女團精選', 2007, 35],
  ['2NE1', ['2NE1'], 'K-Pop 女團精選', 2009, 25],
  ['티아라 (T-ara)', ['티아라', 'T-ara'], 'K-Pop 女團精選', 2009, 30],
  ['포미닛 (4Minute)', ['포미닛', '4Minute'], 'K-Pop 女團精選', 2009, 25],
  ['에프엑스 (f(x))', ['에프엑스', 'f(x)'], 'K-Pop 女團精選', 2009, 25],
  ['애프터스쿨 (After School)', ['애프터스쿨', 'After School'], 'K-Pop 女團精選', 2009, 25],
  ['시크릿 (SECRET)', ['시크릿', 'SECRET'], 'K-Pop 女團精選', 2009, 25],
  ['레인보우 (Rainbow)', ['레인보우', 'Rainbow'], 'K-Pop 女團精選', 2009, 20],
  ['브라운아이드걸스 (Brown Eyed Girls)', ['브라운아이드걸스', 'Brown Eyed Girls'], 'K-Pop 女團精選', 2006, 35],
  ['다비치 (Davichi)', ['다비치', 'Davichi'], 'K-Pop 女團精選', 2008, 30],
  ['씨야 (SeeYa)', ['씨야', 'SeeYa'], 'K-Pop 女團精選', 2006, 30],
  ['파파야 (Papaya)', ['파파야', 'Papaya'], 'K-Pop 女團精選', 2000, 20],
  ['티티마 (T.T.Ma)', ['티티마', 'T.T.Ma'], 'K-Pop 女團精選', 1999, 20],
];

// Canonicalize existing duplicate names before adding new songs
let renamed = 0;
const aliasToCanonical = new Map();
for (const [canon, aliases] of GROUPS) {
  for (const a of aliases) aliasToCanonical.set(norm(a), canon);
  aliasToCanonical.set(norm(canon), canon);
}
for (const s of songs) {
  if (s.language !== 'ko') continue;
  const canon = aliasToCanonical.get(norm(s.artist));
  if (canon && s.artist !== canon) {
    s.artist = canon;
    renamed++;
  }
}
console.log(`Canonicalized existing KO bilingual artist names: ${renamed}`);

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

async function fetchStore(query, country, limit = 80) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&country=${country}&media=music&entity=song&limit=${limit}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) return [];
  const data = await res.json();
  return data.results || [];
}

(async () => {
  const bBoy = songs.filter(s => s.language === 'ko' && s.collection === 'K-Pop 男團精選' && s.year <= 2009).length;
  const bGirl = songs.filter(s => s.language === 'ko' && s.collection === 'K-Pop 女團精選' && s.year <= 2009).length;
  console.log(`Starting 1990-2009 K-Pop Groups: 男團=${bBoy}, 女團=${bGirl}`);

  let totalAdded = 0;
  let addedBoy = 0;
  let addedGirl = 0;

  for (let i = 0; i < GROUPS.length; i++) {
    const [canon, queries, collection, debut, cap] = GROUPS[i];
    let here = 0;
    // Query Hangul + English across BOTH JP and TW storefronts
    const searchPairs = [];
    for (const q of queries.slice(0, 2)) {
      searchPairs.push([q, 'JP']);
      searchPairs.push([q, 'TW']);
    }
    for (const [q, country] of searchPairs) {
      if (here >= cap) break;
      try {
        const results = await fetchStore(q, country);
        for (const r of results) {
          if (here >= cap) break;
          if (!r.previewUrl || !r.trackName || !r.artistName) continue;
          if (!artistMatches(r.artistName, queries)) continue;
          if (SKIP_TRACK.test(r.trackName)) continue;
          const year = Number((r.releaseDate || '').slice(0, 4));
          if (!year || year < Math.max(1990, debut - 1) || year > 2009) continue;
          const nt = norm(r.trackName);
          if (nt.length < 2) continue;
          const ck = `ko|${norm(canon)}|${nt}`;
          const rk = `ko|${norm(r.artistName)}|${nt}`;
          const tk = `ko|${nt}`;
          if (existingKey.has(ck) || existingKey.has(rk) || (nt.length >= 6 && existingTitle.has(tk))) continue;

          maxId++;
          songs.push({
            id: maxId,
            language: 'ko',
            title: r.trackName,
            artist: canon,
            year,
            genre: 'pop',
            collection,
            tier: 2,
            popularity: 60,
            itunesTrackId: r.trackId,
            previewSource: 'Apple Music',
          });
          existingKey.add(ck);
          existingKey.add(rk);
          if (nt.length >= 6) existingTitle.add(tk);
          here++;
          totalAdded++;
          if (collection === 'K-Pop 男團精選') addedBoy++;
          else addedGirl++;
        }
      } catch {}
      await new Promise(r => setTimeout(r, 180));
    }
    if (here > 0) console.log(`+ [${collection.includes('男') ? 'B' : 'G'}] ${canon}: ${here} tracks`);
    if ((i + 1) % 10 === 0 || i === GROUPS.length - 1) {
      fs.writeFileSync(FILE, JSON.stringify(songs), 'utf8');
      console.log(`Progress ${i + 1}/${GROUPS.length} | Added: ${totalAdded} (男+${addedBoy}, 女+${addedGirl}) | Total: ${songs.length}`);
    }
  }

  const aBoy = songs.filter(s => s.language === 'ko' && s.collection === 'K-Pop 男團精選' && s.year <= 2009).length;
  const aGirl = songs.filter(s => s.language === 'ko' && s.collection === 'K-Pop 女團精選' && s.year <= 2009).length;
  console.log(`\nDONE! Added ${totalAdded} bilingual JP+TW tracks (男+${addedBoy}, 女+${addedGirl}).`);
  console.log(`1990-2009 男團: ${bBoy} -> ${aBoy} | 1990-2009 女團: ${bGirl} -> ${aGirl}`);
  console.log(`Total catalog: ${songs.length}`);
})();
