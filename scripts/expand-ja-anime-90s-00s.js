'use strict';
/* Deep 1990s & 2000s J-Pop Anime (Anisong) Expansion
   Strictly targets year 1990–2009 on Apple Music Japan (country=JP)
   using 65+ classic 90s/00s anime singers, bands, voice actors & units. */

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

const SKIP_TRACK = /\b(off\s*vocal|instrumental|inst\.?|karaoke|tv\s*size|tv\s*ver|movie\s*size|anime\s*size|short\s*ver|live|concert|remix|demo|drama|talk|bgm|medley|intro|outro|interlude|commentary|narration)\b|カラオケ|伴奏|純音樂|演奏版|オフボーカル|インスト/i;

// Format: [query, aliases, minYear, maxYear, cap]
const TARGETS = [
  // 1990s anime specialists
  ['TWO-MIX', ['TWO-MIX'], 1995, 2009, 30],
  ['m.o.v.e', ['m.o.v.e', 'move'], 1997, 2009, 28],
  ['SIAM SHADE', ['SIAM SHADE'], 1993, 2005, 20],
  ['access', ['access'], 1992, 2005, 18],
  ['LINDBERG', ['LINDBERG'], 1990, 2002, 20],
  ['TM NETWORK', ['TM NETWORK', 'TMN'], 1990, 2000, 18],
  ['川本真琴', ['川本真琴', 'Makoto Kawamoto'], 1996, 2005, 16],
  ['Hysteric Blue', ['Hysteric Blue'], 1998, 2004, 15],
  ['Whiteberry', ['Whiteberry'], 1999, 2004, 12],
  ['Folder5', ['Folder5'], 2000, 2005, 12],
  ['影山ヒロノブ', ['影山ヒロノブ', 'Hironobu Kageyama'], 1990, 2009, 30],
  ['遠藤正明', ['遠藤正明', 'Masaaki Endoh'], 1995, 2009, 25],
  ['きただにひろし', ['きただにひろし', 'Hiroshi Kitadani'], 1994, 2009, 20],
  ['奥井雅美', ['奥井雅美', 'Masami Okui'], 1993, 2009, 30],
  ['林原めぐみ', ['林原めぐみ', 'Megumi Hayashibara'], 1990, 2009, 35],
  ['坂本真綾', ['坂本真綾', 'Maaya Sakamoto'], 1996, 2009, 30],
  ['米倉千尋', ['米倉千尋', 'Chihiro Yonekura'], 1996, 2009, 25],
  ['石田燿子', ['石田燿子', 'Yoko Ishida'], 1993, 2009, 22],
  ['下川みくに', ['下川みくに', 'Mikuni Shimokawa'], 1999, 2009, 22],
  ['森口博子', ['森口博子', 'Hiroko Moriguchi'], 1990, 2009, 22],
  ['松本梨香', ['松本梨香', 'Rica Matsumoto'], 1990, 2009, 20],
  ['緒方恵美', ['緒方恵美', 'Megumi Ogata'], 1994, 2009, 18],
  ['椎名へきる', ['椎名へきる', 'Hekiru Shiina'], 1994, 2009, 20],
  ['國府田マリ子', ['國府田マリ子', 'Mariko Kouda'], 1994, 2009, 18],
  ['丹下桜', ['丹下桜', 'Sakura Tange'], 1995, 2005, 18],
  ['久川綾', ['久川綾', 'Aya Hisakawa'], 1992, 2005, 16],
  ['岡崎律子', ['岡崎律子', 'Ritsuko Okazaki'], 1993, 2004, 22],
  ['メロキュア', ['メロキュア', 'Melocure'], 2002, 2005, 12],
  ['See-Saw', ['See-Saw'], 1993, 2005, 18],
  ['新居昭乃', ['新居昭乃', 'Akino Arai'], 1990, 2009, 22],
  ['菅野よう子', ['菅野よう子', 'Yoko Kanno'], 1994, 2009, 18],
  ['WANDS', ['WANDS'], 1991, 2000, 15],
  ['DEEN', ['DEEN'], 1993, 2005, 15],
  ['ZARD', ['ZARD'], 1991, 2005, 15],
  ['B\'z', ["B'z"], 1990, 2009, 12],
  ['L\'Arc-en-Ciel', ["L'Arc-en-Ciel", "L'Arc~en~Ciel"], 1993, 2009, 12],

  // 2000s anime specialists
  ['水樹奈々', ['水樹奈々', 'Nana Mizuki'], 2000, 2009, 30],
  ['堀江由衣', ['堀江由衣', 'Yui Horie'], 2000, 2009, 25],
  ['田村ゆかり', ['田村ゆかり', 'Yukari Tamura'], 2000, 2009, 25],
  ['茅原実里', ['茅原実里', 'Minori Chihara'], 2004, 2009, 22],
  ['平野綾', ['平野綾', 'Aya Hirano'], 2006, 2009, 18],
  ['牧野由依', ['牧野由依', 'Yui Makino'], 2005, 2009, 18],
  ['石川智晶', ['石川智晶', 'Chiaki Ishikawa'], 2005, 2009, 18],
  ['南里侑香', ['南里侑香', 'Yuuka Nanri'], 2003, 2009, 15],
  ['玉置成実', ['玉置成実', 'Nami Tamaki'], 2003, 2009, 22],
  ['高橋瞳', ['高橋瞳', 'Hitomi Takahashi'], 2005, 2009, 18],
  ['savage genius', ['savage genius'], 2005, 2009, 18],
  ['eufonius', ['eufonius'], 2004, 2009, 20],
  ['CooRie', ['CooRie'], 2003, 2009, 20],
  ['yozuca*', ['yozuca*'], 2002, 2009, 20],
  ['Lia', ['Lia'], 2001, 2009, 20],
  ['RURUTIA', ['RURUTIA'], 2001, 2009, 18],
  ['Suara', ['Suara'], 2005, 2009, 20],
  ['分島花音', ['分島花音', 'Kanon Wakeshima'], 2008, 2009, 12],
  ['ROUND TABLE', ['ROUND TABLE'], 2000, 2009, 18],
  ['SOUL\'d OUT', ["SOUL'd OUT"], 2003, 2009, 18],
  ['BEAT CRUSADERS', ['BEAT CRUSADERS'], 2000, 2009, 20],
  ['サンボマスター', ['サンボマスター', 'Sambomaster'], 2003, 2009, 16],
  ['nobodyknows+', ['nobodyknows+'], 2003, 2009, 16],
  ['SEAMO', ['SEAMO'], 2005, 2009, 16],
  ['abingdon boys school', ['abingdon boys school'], 2006, 2009, 18],
  ['GACKT', ['GACKT', 'Gackt'], 1999, 2009, 16],
  ['CHEMISTRY', ['CHEMISTRY'], 2001, 2009, 16],
  ['伊藤由奈', ['伊藤由奈', 'Yuna Ito'], 2005, 2009, 15],
  ['Base Ball Bear', ['Base Ball Bear'], 2006, 2009, 15],
  ['monobright', ['monobright'], 2007, 2009, 14],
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

async function fetchItunes(query, limit = 100) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&country=JP&media=music&entity=song&limit=${limit}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(11000) });
  if (!res.ok) return [];
  const data = await res.json();
  return data.results || [];
}

(async () => {
  const b90 = songs.filter(s => s.language === 'ja' && s.collection === '動漫歌曲' && s.year >= 1990 && s.year <= 1999).length;
  const b00 = songs.filter(s => s.language === 'ja' && s.collection === '動漫歌曲' && s.year >= 2000 && s.year <= 2009).length;
  console.log(`Starting ja 動漫歌曲: 1990s=${b90}, 2000s=${b00}`);
  let totalAdded = 0;

  for (let i = 0; i < TARGETS.length; i++) {
    const [query, aliases, minY, maxY, cap] = TARGETS[i];
    try {
      const results = await fetchItunes(query);
      let here = 0;
      for (const r of results) {
        if (here >= cap) break;
        if (!r.previewUrl || !r.trackName || !r.artistName) continue;
        if (!artistMatches(r.artistName, aliases)) continue;
        if (SKIP_TRACK.test(r.trackName)) continue;
        const year = Number((r.releaseDate || '').slice(0, 4));
        if (!year || year < minY || year > maxY) continue;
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
          popularity: 60,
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
      const c90 = songs.filter(s => s.language === 'ja' && s.collection === '動漫歌曲' && s.year >= 1990 && s.year <= 1999).length;
      const c00 = songs.filter(s => s.language === 'ja' && s.collection === '動漫歌曲' && s.year >= 2000 && s.year <= 2009).length;
      console.log(`Progress ${i + 1}/${TARGETS.length} | Added: ${totalAdded} | 90s=${c90}, 00s=${c00} | Total: ${songs.length}`);
    }
    await new Promise(r => setTimeout(r, 250));
  }

  const a90 = songs.filter(s => s.language === 'ja' && s.collection === '動漫歌曲' && s.year >= 1990 && s.year <= 1999).length;
  const a00 = songs.filter(s => s.language === 'ja' && s.collection === '動漫歌曲' && s.year >= 2000 && s.year <= 2009).length;
  console.log(`\nDONE! Added ${totalAdded}. ja 動漫歌曲 1990s: ${b90} -> ${a90}, 2000s: ${b00} -> ${a00}. Total: ${songs.length}`);
})();
