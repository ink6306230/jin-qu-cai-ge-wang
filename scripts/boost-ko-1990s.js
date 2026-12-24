'use strict';
/* Boost K-POP 1990-1999 from 451 -> 700+ verified playable tracks (Scheme A)
   Uses iTunes Search API (country=US) with strict artist match, year 1990-1999,
   playable previewUrl, and no live/remix/instrumental pollution. */

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const songs = JSON.parse(fs.readFileSync(FILE, 'utf8'));

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]|（[^）]*）|【[^】]*】/g, '')
    .replace(/[\s\-_.'’"“”`!?！？,，、。・:：;；/／&＆×x＋+]+/g, '')
    .trim();
}

const existingKey = new Set(songs.map(s => `${s.language}|${norm(s.artist)}|${norm(s.title)}`));
const existingTitle = new Set(songs.map(s => `${s.language}|${norm(s.title)}`));
let maxId = songs.reduce((m, s) => Math.max(m, s.id || 0), 0);

const SKIP_TRACK = /\b(instrumental|karaoke|inst\.?|mr\.?|live|concert|remix|demo|acoustic\s*ver|orchestra|off\s*vocal|bgm|medley|intro|outro|interlude|skit|commentary|narration)\b|伴奏|純音樂|演奏版/i;

// Mix of fresh 90s Korean legends + deeper album cuts from existing 90s icons
const TARGETS = [
  // New 1990s Korean legends & groups
  ['Seo Taiji', ['Seo Taiji', '서태지', 'Seo Taiji and Boys'], 'rock', 'K-Pop 男團精選', 25],
  ['Kim Kwang Seok', ['Kim Kwang Seok', '김광석'], 'ballad', 'K-Ballad 韓式抒情', 25],
  ['Lee Moon Sae', ['Lee Moon Sae', '이문세'], 'ballad', 'K-Ballad 韓式抒情', 20],
  ['Exhibition', ['Exhibition', '전람회', 'Kim Dong Ryul'], 'ballad', 'K-Ballad 韓式抒情', 20],
  ['Kim Dong Ryul', ['Kim Dong Ryul', '김동률'], 'ballad', 'K-Ballad 韓式抒情', 20],
  ['Lee Juck', ['Lee Juck', '이적', 'Panic'], 'rock', 'K-Ballad 韓式抒情', 20],
  ['Panic', ['Panic', '패닉'], 'rock', 'K-Ballad 韓式抒情', 18],
  ['Yoo Jae Ha', ['Yoo Jae Ha', '유재하'], 'ballad', 'K-Ballad 韓式抒情', 12],
  ['Byun Jin Sub', ['Byun Jin Sub', '변진섭'], 'ballad', 'K-Ballad 韓式抒情', 18],
  ['Cho Yong Pil', ['Cho Yong Pil', '조용필'], 'pop', 'K-Pop Daebak 熱播', 18],
  ['015B', ['015B'], 'pop', 'K-Pop 男團精選', 20],
  ['Light & Salt', ['Light & Salt', '빛과 소금'], 'rnb', 'K-R&B / K-Hip-Hop', 18],
  ['Two Two', ['Two Two', '투투'], 'pop', 'K-Pop Daebak 熱播', 18],
  ['UP', ['UP'], 'pop', 'K-Pop Daebak 熱播', 15],
  ['ZAM', ['ZAM', '잼'], 'pop', 'K-Pop Daebak 熱播', 15],
  ['Noise', ['Noise', '노이즈'], 'pop', 'K-Pop 男團精選', 18],
  ['Hyun Jin Young', ['Hyun Jin Young', '현진영'], 'hiphop', 'K-R&B / K-Hip-Hop', 18],
  ['Kim Won Jun', ['Kim Won Jun', '김원준'], 'pop', 'K-Pop 男團精選', 18],
  ['Park Mi Kyung', ['Park Mi Kyung', '박미경'], 'pop', 'K-Pop 女團精選', 18],
  ['Kang Susie', ['Kang Susie', '강수지'], 'ballad', 'K-Ballad 韓式抒情', 18],
  ['Ha Soo Bin', ['Ha Soo Bin', '하수빈'], 'ballad', 'K-Ballad 韓式抒情', 15],
  ['Lee Sang Eun', ['Lee Sang Eun', '이상은'], 'ballad', 'K-Ballad 韓式抒情', 18],
  ['Kim Min Jong', ['Kim Min Jong', '김민종'], 'ballad', 'K-Ballad 韓式抒情', 18],
  ['The Blue', ['The Blue', '더 블루'], 'ballad', 'K-Pop 男團精選', 15],
  ['S#arp', ['S#arp', 'Sharp', '샵'], 'pop', 'K-Pop 女團精選', 18],
  ['Koyote', ['Koyote', '코요태'], 'pop', 'K-Pop Daebak 熱播', 18],
  ['Chakra', ['Chakra', '샤크라'], 'pop', 'K-Pop 女團精選', 18],
  ['Space A', ['Space A', '스페이스 A'], 'pop', 'K-Pop Daebak 熱播', 15],
  ['Tashannie', ['Tashannie', '타샤니'], 'hiphop', 'K-R&B / K-Hip-Hop', 15],
  ['Yoon Mi Rae', ['Yoon Mi Rae', '윤미래', 'Tasha', 't'], 'hiphop', 'K-R&B / K-Hip-Hop', 18],
  ['CB Mass', ['CB Mass'], 'hiphop', 'K-R&B / K-Hip-Hop', 15],
  ['Jaurim', ['Jaurim', '자우림'], 'rock', 'K-Ballad 韓式抒情', 20],
  ['Crying Nut', ['Crying Nut', '크라잉넛'], 'rock', 'K-Ballad 韓式抒情', 18],
  ['No Brain', ['No Brain', '노브레인'], 'rock', 'K-Ballad 韓式抒情', 15],
  ['Roller Coaster', ['Roller Coaster', '롤러코스터'], 'rnb', 'K-R&B / K-Hip-Hop', 18],
  ['W&Whale', ['W'], 'pop', 'K-Pop Daebak 熱播', 10],
  ['Kim Jang Hoon', ['Kim Jang Hoon', '김장훈'], 'rock', 'K-Ballad 韓式抒情', 15],
  ['Ryu Si Won', ['Ryu Si Won', '류시원'], 'ballad', '韓劇OST', 15],
  ['Jo Kwan Woo', ['Jo Kwan Woo', '조관우'], 'ballad', 'K-Ballad 韓式抒情', 18],
  ['Shin Hae Chul', ['Shin Hae Chul', '신해철', 'N.EX.T'], 'rock', 'K-Ballad 韓式抒情', 22],
  ['N.EX.T', ['N.EX.T', '넥스트'], 'rock', 'K-Ballad 韓式抒情', 20],
  ['Sinawe', ['Sinawe', '시나위'], 'rock', 'K-Ballad 韓式抒情', 15],
  ['Boohwal', ['Boohwal', '부활'], 'rock', 'K-Ballad 韓式抒情', 18],
  ['Sanulrim', ['Sanulrim', '산울림'], 'rock', 'K-Ballad 韓式抒情', 12],
  ['Park Sang Min', ['Park Sang Min', '박상민'], 'ballad', 'K-Ballad 韓式抒情', 18],
  ['Lee Eun Mi', ['Lee Eun Mi', '이은미'], 'ballad', 'K-Ballad 韓式抒情', 18],
  ['Jang Hye Jin', ['Jang Hye Jin', '장혜진'], 'ballad', 'K-Ballad 韓式抒情', 18],
  ['Park Hwa Yobi', ['Park Hwa Yobi', '화요비'], 'rnb', 'K-R&B / K-Hip-Hop', 18],
  ['Ann', ['Ann'], 'rnb', 'K-R&B / K-Hip-Hop', 12],
  ['J', ['J.ae', 'J'], 'rnb', 'K-R&B / K-Hip-Hop', 15],
  ['As One', ['As One', '애즈원'], 'rnb', 'K-R&B / K-Hip-Hop', 18],
  ['Tae Jin Ah', ['Tae Jin Ah', '태진아'], 'pop', 'K-Pop Daebak 熱播', 10],
  ['Kim Jung Min', ['Kim Jung Min', '김정민'], 'rock', 'K-Ballad 韓式抒情', 18],
  ['Y2K', ['Y2K'], 'rock', 'K-Pop 男團精選', 15],
  ['Click-B', ['Click-B', '클릭비'], 'pop', 'K-Pop 男團精選', 15],
  ['TaesaJa', ['TaesaJa', '태사자'], 'pop', 'K-Pop 男團精選', 15],
  ['NRG', ['NRG', '엔알지'], 'pop', 'K-Pop 男團精選', 18],
  ['O-24', ['O-24'], 'pop', 'K-Pop 女團精選', 12],
  ['Papaya', ['Papaya', '파파야'], 'pop', 'K-Pop 女團精選', 12],
  ['Circle', ['Circle'], 'pop', 'K-Pop 女團精選', 12],
  ['T.T.Ma', ['T.T.Ma', '티티마'], 'pop', 'K-Pop 女團精選', 12],
  // Extra deeper catalog pull for core 90s icons already in DB
  ['H.O.T.', ['H.O.T.'], 'pop', 'K-Pop 男團精選', 35],
  ['SECHSKIES', ['SECHSKIES', 'Sechs Kies', '젝스키스'], 'pop', 'K-Pop 男團精選', 35],
  ['S.E.S.', ['S.E.S.'], 'pop', 'K-Pop 女團精選', 35],
  ['Fin.K.L', ['Fin.K.L', '핑클'], 'pop', 'K-Pop 女團精選', 35],
  ['Baby V.O.X', ['Baby V.O.X', '베이비복스'], 'pop', 'K-Pop 女團精選', 30],
  ['Shinhwa', ['Shinhwa', '신화'], 'pop', 'K-Pop 男團精選', 30],
  ['Turbo', ['Turbo', '터보'], 'pop', 'K-Pop 男團精選', 30],
  ['Cool', ['Cool', '쿨'], 'pop', 'K-Pop Daebak 熱播', 30],
  ['Kim Gun Mo', ['Kim Gun Mo', '김건모'], 'ballad', 'K-Ballad 韓式抒情', 30],
  ['Shin Seung Hun', ['Shin Seung Hun', '신승훈'], 'ballad', 'K-Ballad 韓式抒情', 30],
  ['Uhm Jung Hwa', ['Uhm Jung Hwa', '엄정화'], 'pop', 'K-Pop 女團精選', 30],
  ['Im Chang Jung', ['Im Chang Jung', '임창정'], 'ballad', 'K-Ballad 韓式抒情', 25],
  ['Jo Sung Mo', ['Jo Sung Mo', '조성모'], 'ballad', 'K-Ballad 韓式抒情', 25],
  ['DJ DOC', ['DJ DOC'], 'hiphop', 'K-R&B / K-Hip-Hop', 25],
  ['Toy', ['Toy', '토이'], 'ballad', 'K-Ballad 韓式抒情', 25],
];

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

async function fetchItunes(query, limit = 150) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&country=US&media=music&entity=song&limit=${limit}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(11000) });
  if (!res.ok) return [];
  const data = await res.json();
  return data.results || [];
}

(async () => {
  const beforeKo90 = songs.filter(s => s.language === 'ko' && s.year >= 1990 && s.year <= 1999).length;
  console.log(`Starting K-POP 1990-1999 count: ${beforeKo90} (target: >= 700)`);
  let totalAdded = 0;

  for (let i = 0; i < TARGETS.length; i++) {
    const [query, aliases, genre, collection, cap] = TARGETS[i];
    try {
      const results = await fetchItunes(query);
      let here = 0;
      for (const r of results) {
        if (here >= cap) break;
        if (!r.previewUrl || !r.trackName || !r.artistName) continue;
        if (!artistMatches(r.artistName, aliases)) continue;
        if (SKIP_TRACK.test(r.trackName)) continue;
        const year = Number((r.releaseDate || '').slice(0, 4));
        if (!year || year < 1990 || year > 1999) continue;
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
          genre,
          collection,
          tier: 3,
          popularity: 52,
          itunesTrackId: r.trackId,
          previewSource: 'Apple Music',
        });
        existingKey.add(k);
        existingKey.add(ck);
        if (nt.length >= 6) existingTitle.add(tk);
        here++;
        totalAdded++;
      }
      if (here > 0) console.log(`+ ${query}: ${here} tracks`);
    } catch {}
    if ((i + 1) % 20 === 0 || i === TARGETS.length - 1) {
      fs.writeFileSync(FILE, JSON.stringify(songs), 'utf8');
      const curKo90 = songs.filter(s => s.language === 'ko' && s.year >= 1990 && s.year <= 1999).length;
      console.log(`Progress ${i + 1}/${TARGETS.length} | Added: ${totalAdded} | ko 1990s: ${curKo90} | Total: ${songs.length}`);
    }
    await new Promise(r => setTimeout(r, 250));
  }

  const afterKo90 = songs.filter(s => s.language === 'ko' && s.year >= 1990 && s.year <= 1999).length;
  console.log(`\nDONE! Added ${totalAdded} tracks. K-POP 1990-1999: ${beforeKo90} -> ${afterKo90}. Total: ${songs.length}`);
})();
