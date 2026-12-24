'use strict';
/* Dedicated 1990s–2020s J-Pop Anime (Anisong) Expansion
   Searches ~90 dedicated anisong singers, voice actors, bands, and classic OP/ED artists
   on Apple Music Japan (country=JP) with strict artist match, previewUrl verification,
   and aggressive filtering against off-vocal / TV-size / instrumental / live tracks. */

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

const SKIP_TRACK = /\b(off\s*vocal|instrumental|inst\.?|karaoke|tv\s*size|tv\s*ver|movie\s*size|anime\s*size|short\s*ver|live|concert|remix|demo|drama|talk|bgm|medley|intro|outro|interlude|commentary|narration|karaoke)\b|カラオケ|伴奏|純音樂|演奏版|オフボーカル|インスト/i;

// Dedicated 1990s–2020s Anisong artists (query, aliases, maxYearCap, perArtistCap)
const TARGETS = [
  // === 1990s Anisong Legends ===
  ['林原めぐみ', ['林原めぐみ', 'Megumi Hayashibara'], 2010, 28],
  ['坂本真綾', ['坂本真綾', 'Maaya Sakamoto'], 2026, 25],
  ['高橋洋子', ['高橋洋子', 'Yoko Takahashi'], 2026, 20],
  ['影山ヒロノブ', ['影山ヒロノブ', 'Hironobu Kageyama'], 2026, 22],
  ['森口博子', ['森口博子', 'Hiroko Moriguchi'], 2026, 18],
  ['和田光司', ['和田光司', 'Koji Wada'], 2016, 20],
  ['松本梨香', ['松本梨香', 'Rica Matsumoto'], 2026, 18],
  ['奥井雅美', ['奥井雅美', 'Masami Okui'], 2026, 22],
  ['米倉千尋', ['米倉千尋', 'Chihiro Yonekura'], 2026, 20],
  ['きただにひろし', ['きただにひろし', 'Hiroshi Kitadani'], 2026, 18],
  ['FIELD OF VIEW', ['FIELD OF VIEW'], 2005, 18],
  ['小松未歩', ['小松未歩', 'Miho Komatsu'], 2010, 20],
  ['GARNET CROW', ['GARNET CROW'], 2014, 22],
  ['愛内里菜', ['愛内里菜', 'Rina Aiuchi'], 2015, 18],
  ['三枝夕夏 IN db', ['三枝夕夏', 'U-ka saegusa'], 2010, 16],
  ['Do As Infinity', ['Do As Infinity'], 2015, 20],
  ['T.M.Revolution', ['T.M.Revolution', 'TM Revolution'], 2020, 22],

  // === 2000s Anisong Pioneers ===
  ['水樹奈々', ['水樹奈々', 'Nana Mizuki'], 2026, 28],
  ['堀江由衣', ['堀江由衣', 'Yui Horie'], 2026, 20],
  ['田村ゆかり', ['田村ゆかり', 'Yukari Tamura'], 2026, 20],
  ['茅原実里', ['茅原実里', 'Minori Chihara'], 2026, 20],
  ['KOTOKO', ['KOTOKO'], 2026, 22],
  ['川田まみ', ['川田まみ', 'Mami Kawada'], 2020, 20],
  ['栗林みな実', ['栗林みな実', 'Minami Kuribayashi'], 2026, 18],
  ['angela', ['angela'], 2026, 22],
  ['fripSide', ['fripSide'], 2026, 22],
  ['JAM Project', ['JAM Project'], 2026, 22],
  ['GRANRODEO', ['GRANRODEO'], 2026, 22],
  ['ALI PROJECT', ['ALI PROJECT'], 2026, 18],
  ['いとうかなこ', ['いとうかなこ', 'Kanako Ito'], 2026, 18],
  ['中川翔子', ['中川翔子', 'Shoko Nakagawa'], 2026, 18],
  ['May\'n', ["May'n", 'Mayn'], 2026, 20],
  ['Kalafina', ['Kalafina'], 2020, 24],
  ['FictionJunction', ['FictionJunction'], 2026, 18],
  ['HOME MADE 家族', ['HOME MADE 家族'], 2018, 16],
  ['HIGH and MIGHTY COLOR', ['HIGH and MIGHTY COLOR'], 2012, 16],
  ['ステレオポニー', ['ステレオポニー', 'Stereopony'], 2015, 16],
  ['Janne Da Arc', ['Janne Da Arc'], 2010, 18],
  ['ナイトメア', ['ナイトメア', 'NIGHTMARE'], 2026, 16],
  ['FLOW', ['FLOW'], 2026, 20],
  ['Aqua Timez', ['Aqua Timez'], 2026, 18],
  ['シド', ['シド', 'SID'], 2026, 18],

  // === 2010s Anisong Boom ===
  ['藍井エイル', ['藍井エイル', 'Eir Aoi'], 2026, 24],
  ['ClariS', ['ClariS'], 2026, 24],
  ['EGOIST', ['EGOIST'], 2026, 22],
  ['supercell', ['supercell'], 2020, 18],
  ['鈴木このみ', ['鈴木このみ', 'Konomi Suzuki'], 2026, 22],
  ['GARNiDELiA', ['GARNiDELiA'], 2026, 22],
  ['fhána', ['fhána', 'fhana'], 2026, 20],
  ['MYTH & ROID', ['MYTH & ROID'], 2026, 22],
  ['OxT', ['OxT'], 2026, 20],
  ['オーイシマサヨシ', ['オーイシマサヨシ', '大石昌良', 'Masayoshi Oishi'], 2026, 22],
  ['ZAQ', ['ZAQ'], 2026, 20],
  ['TRUE', ['TRUE', '唐沢美帆'], 2026, 20],
  ['nano', ['nano', 'ナノ'], 2026, 18],
  ['TrySail', ['TrySail'], 2026, 20],
  ['CHiCO with HoneyWorks', ['CHiCO with HoneyWorks'], 2026, 22],
  ['花澤香菜', ['花澤香菜', 'Kana Hanazawa'], 2026, 20],
  ['宮野真守', ['宮野真守', 'Mamoru Miyano'], 2026, 20],
  ['OLDCODEX', ['OLDCODEX'], 2024, 18],
  ['Linked Horizon', ['Linked Horizon'], 2026, 18],
  ['SawanoHiroyuki[nZk]', ['SawanoHiroyuki[nZk]', '澤野弘之'], 2026, 22],
  ['BURNOUT SYNDROMES', ['BURNOUT SYNDROMES'], 2026, 18],
  ['BLUE ENCOUNT', ['BLUE ENCOUNT'], 2026, 18],
  ['UNISON SQUARE GARDEN', ['UNISON SQUARE GARDEN'], 2026, 20],
  ['SPYAIR', ['SPYAIR'], 2026, 20],
  ['KANA-BOON', ['KANA-BOON'], 2026, 18],
  ['μ\'s', ["μ's"], 2020, 24],
  ['Aqours', ['Aqours'], 2026, 24],
  ['Roselia', ['Roselia'], 2026, 22],
  ['Poppin\'Party', ["Poppin'Party"], 2026, 20],
  ['ORESAMA', ['ORESAMA'], 2026, 16],
  ['春奈るな', ['春奈るな', 'Luna Haruna'], 2026, 18],
  ['綾野ましろ', ['綾野ましろ', 'Mashiro Ayano'], 2026, 16],
  ['ヤバイTシャツ屋さん', ['ヤバイTシャツ屋さん'], 2026, 14],

  // === 2020s Anisong Wave ===
  ['ReoNa', ['ReoNa'], 2026, 24],
  ['ASCA', ['ASCA'], 2026, 22],
  ['亜咲花', ['亜咲花', 'Asaka'], 2026, 18],
  ['水瀬いのり', ['水瀬いのり', 'Inori Minase'], 2026, 20],
  ['悠木碧', ['悠木碧', 'Aoi Yuuki'], 2026, 16],
  ['蒼井翔太', ['蒼井翔太', 'Shota Aoi'], 2026, 16],
  ['結束バンド', ['結束バンド', 'kessoku band'], 2026, 20],
  ['キタニタツヤ', ['キタニタツヤ', 'Tatsuya Kitani'], 2026, 16],
  ['羊文学', ['羊文学', 'Hitsujibungaku'], 2026, 14],
  ['SiM', ['SiM'], 2026, 16],
  ['AliA', ['AliA'], 2026, 14],
  ['トゲナシトゲアリ', ['トゲナシトゲアリ'], 2026, 18],
  ['SennaRin', ['SennaRin'], 2026, 16],
  ['Who-ya Extended', ['Who-ya Extended'], 2026, 16],
  ['sajou no hana', ['sajou no hana'], 2026, 16],
  ['Cö shu Nie', ['Cö shu Nie', 'Co shu Nie'], 2026, 16],
  ['halca', ['halca'], 2026, 18],
  ['早見沙織', ['早見沙織', 'Saori Hayami'], 2026, 16],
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

async function fetchItunes(query, limit = 80) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&country=JP&media=music&entity=song&limit=${limit}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(11000) });
  if (!res.ok) return [];
  const data = await res.json();
  return data.results || [];
}

(async () => {
  const before = songs.filter(s => s.language === 'ja' && s.collection === '動漫歌曲').length;
  console.log(`Starting ja 動漫歌曲 count: ${before} (target: 2,000+)`);
  let totalAdded = 0;

  for (let i = 0; i < TARGETS.length; i++) {
    const [query, aliases, maxYear, cap] = TARGETS[i];
    try {
      const results = await fetchItunes(query);
      let here = 0;
      for (const r of results) {
        if (here >= cap) break;
        if (!r.previewUrl || !r.trackName || !r.artistName) continue;
        if (!artistMatches(r.artistName, aliases)) continue;
        if (SKIP_TRACK.test(r.trackName)) continue;
        const year = Number((r.releaseDate || '').slice(0, 4));
        if (!year || year < 1990 || year > maxYear) continue;
        const nt = norm(r.trackName);
        if (nt.length < 2) continue;
        const k = `ja|${norm(r.artistName)}|${nt}`;
        const ck = `ja|${norm(aliases[0])}|${nt}`;
        const tk = `ja|${nt}`;
        if (existingKey.has(k) || existingKey.has(ck) || (nt.length >= 6 && existingTitle.has(tk))) continue;

        maxId++;
        songs.push({
          id: maxId,
          language: 'ja',
          title: r.trackName,
          artist: aliases[0],
          year,
          genre: 'anime',
          collection: '動漫歌曲',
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
      }
      if (here > 0) console.log(`+ ${query}: ${here} tracks`);
    } catch {}
    if ((i + 1) % 20 === 0 || i === TARGETS.length - 1) {
      fs.writeFileSync(FILE, JSON.stringify(songs), 'utf8');
      const cur = songs.filter(s => s.language === 'ja' && s.collection === '動漫歌曲').length;
      console.log(`Progress ${i + 1}/${TARGETS.length} | Added: ${totalAdded} | ja 動漫歌曲: ${cur} | Total: ${songs.length}`);
    }
    await new Promise(r => setTimeout(r, 260));
  }

  const after = songs.filter(s => s.language === 'ja' && s.collection === '動漫歌曲').length;
  console.log(`\nDONE! Added ${totalAdded} verified anime tracks. ja 動漫歌曲: ${before} -> ${after}. Total catalog: ${songs.length}`);
})();
