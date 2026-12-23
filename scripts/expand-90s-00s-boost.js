'use strict';
/* Targeted 1990s–2000s Expansion Boost
   Focus: K-Pop 1990s (was 131) & 2000s (was 513), Mandopop 1990s (was 524),
   and J-Pop 2000s essentials from Spotify / YouTube Music / Melon / Music Magazine lists.
   Strict artist matching + playable previewUrl + year <= 2009 filter. */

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
const perArtistDecade = new Map();
for (const s of songs) {
  const dec = s.year < 2000 ? '90s' : s.year < 2010 ? '00s' : 'other';
  const k = `${s.language}|${norm(s.artist)}|${dec}`;
  perArtistDecade.set(k, (perArtistDecade.get(k) || 0) + 1);
}
let maxId = songs.reduce((m, s) => Math.max(m, s.id || 0), 0);

const SKIP_TRACK = /\b(instrumental|karaoke|inst\.?|mr\.?|live|concert|remix|remake|demo|acoustic\s*ver|ver\.\s*\(inst|orchestra|karaoke|off\s*vocal|bgm|medley|intro|outro|interlude|skit|commentary|narration)\b/i;

const TARGETS = [
  // === K-POP 1990s & 2000s (country=US for reliable iTunes catalog) ===
  ...([
    ['Seo Taiji and Boys', ['Seo Taiji and Boys', '서태지와 아이들'], 'hiphop', 'K-Pop 男團精選', 1992],
    ['H.O.T.', ['H.O.T.'], 'pop', 'K-Pop 男團精選', 1996],
    ['Sechs Kies', ['SECHSKIES', 'Sechs Kies', '젝스키스'], 'pop', 'K-Pop 男團精選', 1997],
    ['S.E.S.', ['S.E.S.'], 'pop', 'K-Pop 女團精選', 1997],
    ['Fin.K.L', ['Fin.K.L', '핑클'], 'pop', 'K-Pop 女團精選', 1998],
    ['Baby V.O.X', ['Baby V.O.X', '베이비복스'], 'pop', 'K-Pop 女團精選', 1997],
    ['g.o.d', ['god', 'g.o.d'], 'pop', 'K-Pop 男團精選', 1999],
    ['Shinhwa', ['Shinhwa', '신화'], 'pop', 'K-Pop 男團精選', 1998],
    ['1TYM', ['1TYM', '원타임'], 'hiphop', 'K-R&B / K-Hip-Hop', 1998],
    ['Jinusean', ['JINUSEAN', '지누션'], 'hiphop', 'K-R&B / K-Hip-Hop', 1997],
    ['DEUX', ['DEUX', '듀스'], 'hiphop', 'K-R&B / K-Hip-Hop', 1993],
    ['Turbo', ['Turbo', '터보'], 'pop', 'K-Pop 男團精選', 1995],
    ['DJ DOC', ['DJ DOC'], 'hiphop', 'K-R&B / K-Hip-Hop', 1994],
    ['Clon', ['Clon', '클론'], 'pop', 'K-Pop 男團精選', 1996],
    ['Cool', ['Cool', '쿨'], 'pop', 'K-Pop Daebak 熱播', 1994],
    ['Uhm Jung Hwa', ['Uhm Jung Hwa', '엄정화'], 'pop', 'K-Pop 女團精選', 1993],
    ['Park Ji Yoon', ['Park Ji Yoon', '박지윤'], 'pop', 'K-Pop 女團精選', 1997],
    ['Kim Gun Mo', ['Kim Gun Mo', '김건모'], 'ballad', 'K-Ballad 韓式抒情', 1992],
    ['Shin Seung Hun', ['Shin Seung Hun', '신승훈'], 'ballad', 'K-Ballad 韓式抒情', 1990],
    ['Lee Seung Hwan', ['Lee Seung Hwan', '이승환'], 'rock', 'K-Ballad 韓式抒情', 1989],
    ['Lee Moon Sae', ['Lee Moon Sae', '이문세'], 'ballad', 'K-Ballad 韓式抒情', 1985],
    ['Solid', ['Solid', '솔리드'], 'rnb', 'K-R&B / K-Hip-Hop', 1993],
    ['RooRa', ["Roo'Ra", 'RooRa', '룰라'], 'pop', 'K-Pop Daebak 熱播', 1994],
    ['Diva', ['DIVA', 'Diva', '디바'], 'pop', 'K-Pop 女團精選', 1997],
    ['NRG', ['NRG', '엔알지'], 'pop', 'K-Pop 男團精選', 1997],
    ['Toy', ['Toy', '토이'], 'ballad', 'K-Ballad 韓式抒情', 1994],
    ['So Chan Whee', ['So Chan Whee', '소찬휘'], 'rock', 'K-Ballad 韓式抒情', 1996],
    ['Im Chang Jung', ['Im Chang Jung', '임창정'], 'ballad', 'K-Ballad 韓式抒情', 1995],
    ['Jo Sung Mo', ['Jo Sung Mo', '조성모'], 'ballad', 'K-Ballad 韓式抒情', 1998],
    ['Koyote', ['Koyote', '코요태'], 'pop', 'K-Pop Daebak 熱播', 1998],
    ['Fly to the Sky', ['Fly To The Sky', '플라이 투 더 스카이'], 'rnb', 'K-R&B / K-Hip-Hop', 1999],
    ['Kim Bum Soo', ['Kim Bum Soo', '김범수'], 'ballad', 'K-Ballad 韓式抒情', 1999],
    ['Park Hyo Shin', ['Park Hyo Shin', '박효신'], 'ballad', 'K-Ballad 韓式抒情', 1999],
    ['Sung Si Kyung', ['Sung Si Kyung', '성시경'], 'ballad', 'K-Ballad 韓式抒情', 2000],
    ['Jewelry', ['Jewelry', '쥬얼리'], 'pop', 'K-Pop 女團精選', 2001],
    ['Brown Eyes', ['Brown Eyes', '브라운 아이즈'], 'rnb', 'K-R&B / K-Hip-Hop', 2001],
    ['Brown Eyed Soul', ['Brown Eyed Soul', '브라운 아이드 소울'], 'rnb', 'K-R&B / K-Hip-Hop', 2003],
    ['Vibe', ['Vibe', '바이브'], 'ballad', 'K-Ballad 韓式抒情', 2002],
    ['SG Wannabe', ['SG Wannabe', 'SG워너비'], 'ballad', 'K-Ballad 韓式抒情', 2004],
    ['Wheesung', ['Wheesung', '휘성'], 'rnb', 'K-R&B / K-Hip-Hop', 2002],
    ['Gummy', ['Gummy', '거미'], 'rnb', 'K-R&B / K-Hip-Hop', 2003],
    ['Lee Hyori', ['Lee Hyori', '이효리'], 'pop', 'K-Pop 女團精選', 2003],
    ['Rain', ['Rain', '비'], 'pop', 'K-Pop 男團精選', 2002],
    ['Se7en', ['SE7EN', 'Se7en', '세븐'], 'pop', 'K-Pop 男團精選', 2003],
    ['Kim Jong Kook', ['Kim Jong Kook', '김종국'], 'ballad', 'K-Ballad 韓式抒情', 1995],
    ['Buzz', ['BUZZ', 'Buzz', '버즈'], 'rock', 'K-Ballad 韓式抒情', 2003],
    ['YB', ['YB', '윤도현밴드'], 'rock', 'K-Ballad 韓式抒情', 1995],
    ['Nell', ['NELL', 'Nell', '넬'], 'rock', 'K-Ballad 韓式抒情', 2001],
    ['Baek Z Young', ['Baek Z Young', 'Baek Ji Young', '백지영'], 'ballad', 'K-Ballad 韓式抒情', 1999],
    ['Drunken Tiger', ['Drunken Tiger', '드렁큰 타이거'], 'hiphop', 'K-R&B / K-Hip-Hop', 1999],
    ['MC Mong', ['MC Mong', 'MC몽'], 'hiphop', 'K-R&B / K-Hip-Hop', 2004],
    ['SS501', ['SS501'], 'pop', 'K-Pop 男團精選', 2005],
    ['FTISLAND', ['FTISLAND', 'FTIsland'], 'rock', 'K-Pop 男團精選', 2007],
    ['Brown Eyed Girls', ['Brown Eyed Girls', '브라운 아이드 걸스'], 'pop', 'K-Pop 女團精選', 2006],
    ['Lee Soo Young', ['Lee Soo Young', '이수영'], 'ballad', 'K-Ballad 韓式抒情', 1999],
    ['Lim Jae Beum', ['Lim Jae Beum', 'Yim Jae Beom', '임재범'], 'ballad', 'K-Ballad 韓式抒情', 1986],
    ['Jang Nara', ['Jang Nara', '장나라'], 'pop', 'K-Ballad 韓式抒情', 2001],
    ['Younha', ['Younha', '윤하'], 'ballad', 'K-Ballad 韓式抒情', 2004],
  ].map(([query, aliases, genre, collection, debut]) => ({ lang: 'ko', country: 'US', query, aliases, genre, collection, debut, maxYear: 2009, minAdd: 12 }))),

  // === MANDOPOP 1990s (country=TW) ===
  ...([
    ['張雨生', ['張雨生', 'Chang Yu-Sheng'], 'rock', '90s 華語經典', 1988],
    ['黃鶯鶯', ['黃鶯鶯', 'Tracy Huang'], 'ballad', '90s 華語經典', 1980],
    ['王傑', ['王傑', 'Dave Wang'], 'ballad', '90s 華語經典', 1987],
    ['趙傳', ['趙傳', 'Chief Zhao'], 'rock', '90s 華語經典', 1988],
    ['巫啟賢', ['巫啟賢', 'Eric Moo'], 'ballad', '90s 華語經典', 1985],
    ['陳淑樺', ['陳淑樺', 'Sarah Chen'], 'ballad', '90s 華語經典', 1980],
    ['萬芳', ['萬芳', 'Wanfang'], 'ballad', '90s 華語經典', 1990],
    ['辛曉琪', ['辛曉琪', 'Winnie Hsin'], 'ballad', '90s 華語經典', 1986],
    ['蘇慧倫', ['蘇慧倫', 'Tarcy Su'], 'pop', '90s 華語經典', 1990],
    ['許茹芸', ['許茹芸', 'Valen Hsu'], 'ballad', '90s 華語經典', 1995],
    ['許美靜', ['許美靜', 'Mavis Hee'], 'ballad', '90s 華語經典', 1994],
    ['彭佳慧', ['彭佳慧', 'Julia Peng'], 'ballad', '90s 華語經典', 1996],
    ['李翊君', ['李翊君', 'E-Jun Lee'], 'ballad', '90s 華語經典', 1987],
    ['孟庭葦', ['孟庭葦', 'Mai Meng'], 'ballad', '90s 華語經典', 1990],
    ['熊天平', ['熊天平', 'Panda Hsiung'], 'ballad', '90s 華語經典', 1997],
    ['齊秦', ['齊秦', 'Chyi Chin'], 'ballad', '90s 華語經典', 1981],
    ['童安格', ['童安格', 'Angus Tung'], 'ballad', '90s 華語經典', 1985],
    ['優客李林', ['優客李林', 'Ukulele'], 'ballad', '90s 華語經典', 1991],
    ['小虎隊', ['小虎隊', 'Little Tigers'], 'pop', '90s 華語經典', 1989],
    ['動力火車', ['動力火車', 'Power Station'], 'rock', '90s 華語經典', 1997],
    ['張宇', ['張宇', 'Phil Chang'], 'ballad', '90s 華語經典', 1993],
    ['游鴻明', ['游鴻明', 'Chris Yu'], 'ballad', '90s 華語經典', 1993],
    ['陳曉東', ['陳曉東', 'Daniel Chan'], 'pop', '90s 華語經典', 1995],
    ['徐懷鈺', ['徐懷鈺', 'Yuki Hsu'], 'pop', '90s 華語經典', 1998],
    ['無印良品', ['無印良品', '品冠', '光良'], 'ballad', '90s 華語經典', 1995],
    ['周華健', ['周華健', 'Wakin Chau'], 'pop', '90s 華語經典', 1984],
    ['李宗盛', ['李宗盛', 'Jonathan Lee'], 'ballad', '90s 華語經典', 1982],
    ['任賢齊', ['任賢齊', 'Richie Jen'], 'pop', '90s 華語經典', 1990],
    ['張信哲', ['張信哲', 'Jeff Chang'], 'ballad', '90s 華語經典', 1989],
    ['伍佰', ['伍佰', 'Wu Bai'], 'rock', '華語搖滾／樂團', 1992],
  ].map(([query, aliases, genre, collection, debut]) => ({ lang: 'zh', country: 'TW', query, aliases, genre, collection, debut, maxYear: 1999, minAdd: 12 }))),

  // === J-POP 2000s Essentials (country=JP) ===
  ...([
    ['m-flo', ['m-flo'], 'hiphop', 'J-POP Hits 熱播', 1999],
    ['Perfume', ['Perfume'], 'electronic', 'J-POP Hits 熱播', 2002],
    ['くるり', ['くるり', 'Quruli'], 'rock', 'J-Rock 日本搖滾', 1996],
    ['チャットモンチー', ['チャットモンチー', 'Chatmonchy'], 'rock', 'J-Rock 日本搖滾', 2000],
    ['モーニング娘。', ['モーニング娘', 'Morning Musume'], 'pop', 'J-POP Hits 熱播', 1997],
    ['フジファブリック', ['フジファブリック', 'Fujifabric'], 'rock', 'J-Rock 日本搖滾', 2000],
    ['YUKI', ['YUKI'], 'pop', 'J-POP Hits 熱播', 2002],
    ['BONNIE PINK', ['BONNIE PINK'], 'pop', 'J-POP Hits 熱播', 1995],
    ['RIP SLYME', ['RIP SLYME'], 'hiphop', 'J-POP Hits 熱播', 1994],
    ['ORANGE RANGE', ['ORANGE RANGE'], 'rock', 'J-Rock 日本搖滾', 2001],
    ['MONGOL800', ['MONGOL800'], 'rock', 'J-Rock 日本搖滾', 1998],
    ['ケツメイシ', ['ケツメイシ', 'Ketsumeishi'], 'hiphop', 'J-POP Hits 熱播', 1993],
    ['倖田來未', ['倖田來未', 'Kumi Koda', 'Koda Kumi'], 'pop', 'J-POP Hits 熱播', 2000],
    ['レミオロメン', ['レミオロメン', 'Remioromen'], 'rock', 'J-Rock 日本搖滾', 2000],
    ['スキマスイッチ', ['スキマスイッチ', 'Sukima Switch'], 'pop', 'J-POP 抒情／治癒', 1999],
  ].map(([query, aliases, genre, collection, debut]) => ({ lang: 'ja', country: 'JP', query, aliases, genre, collection, debut, maxYear: 2009, minAdd: 10 }))),
];

async function fetchArtistSongs(t) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(t.query)}&country=${t.country}&media=music&entity=song&limit=60`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) return [];
  const data = await res.json();
  return data.results || [];
}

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

(async () => {
  const addedByLang = { yue: 0, zh: 0, en: 0, ja: 0, ko: 0 };
  let totalAdded = 0;

  for (let i = 0; i < TARGETS.length; i++) {
    const t = TARGETS[i];
    try {
      const results = await fetchArtistSongs(t);
      let addedHere = 0;
      for (const r of results) {
        if (addedHere >= t.minAdd) break;
        if (!r.previewUrl || !r.trackName || !r.artistName) continue;
        if (!artistMatches(r.artistName, t.aliases)) continue;
        if (SKIP_TRACK.test(r.trackName)) continue;
        const year = Number((r.releaseDate || '').slice(0, 4));
        if (!year || year < t.debut - 1 || year > t.maxYear) continue;
        const nt = norm(r.trackName);
        if (nt.length < 2) continue;
        const k = `${t.lang}|${norm(r.artistName)}|${nt}`;
        const tk = `${t.lang}|${nt}`;
        if (existingKey.has(k) || (nt.length >= 6 && existingTitle.has(tk))) continue;

        maxId++;
        songs.push({
          id: maxId,
          language: t.lang,
          title: r.trackName,
          artist: t.aliases[0], // canonical artist name
          year,
          genre: t.genre,
          collection: t.collection,
          tier: 3,
          popularity: 55,
          itunesTrackId: r.trackId,
          previewSource: 'Apple Music',
        });
        existingKey.add(k);
        existingKey.add(`${t.lang}|${norm(t.aliases[0])}|${nt}`);
        if (nt.length >= 6) existingTitle.add(tk);
        addedHere++;
        totalAdded++;
        addedByLang[t.lang]++;
      }
    } catch {}
    if ((i + 1) % 20 === 0 || i === TARGETS.length - 1) {
      fs.writeFileSync(FILE, JSON.stringify(songs), 'utf8');
      console.log(`Progress ${i + 1}/${TARGETS.length} | Added: ${totalAdded} (${JSON.stringify(addedByLang)}) | Total: ${songs.length}`);
    }
    await new Promise(r => setTimeout(r, 250));
  }

  console.log(`\nDONE! Added ${totalAdded} verified 1990s-2000s tracks. Total: ${songs.length}`);
  console.log('Added by language:', addedByLang);
})();
