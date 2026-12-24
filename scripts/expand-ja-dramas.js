'use strict';
/* Classic 1990s–2020s J-Drama Theme Songs Expansion & Reclassification
   1. Reclassifies existing J-Drama theme songs already in data/songs.json into 日本經典日劇
   2. Fetches missing iconic J-Drama themes from Apple Music Japan (country=JP) */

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

// Curated 1990s–2020s J-Drama theme songs: [artistAliases, title]
const DRAMAS = [
  // 1990s
  [['小田和正'], 'ラブ・ストーリーは突然に'],
  [['CHAGE and ASKA'], 'SAY YES'],
  [['米米CLUB'], '君がいるだけで'],
  [['中島みゆき'], '空と君のあいだに'],
  [['中島みゆき'], '糸'],
  [['中島みゆき'], '浅い眠り'],
  [['松任谷由実'], '春よ、来い'],
  [['松任谷由実'], 'Hello, my friend'],
  [['久保田利伸'], 'LA・LA・LA LOVE SONG'],
  [['Mr.Children'], 'Tomorrow never knows'],
  [['Mr.Children'], 'innocent world'],
  [['Mr.Children'], '名もなき詩'],
  [['スピッツ'], '空も飛べるはず'],
  [['スピッツ'], 'チェリー'],
  [['スピッツ'], 'ロビンソン'],
  [['安室奈美恵'], 'CAN YOU CELEBRATE?'],
  [['宇多田ヒカル'], 'First Love'],
  [['今井美樹'], 'PRIDE'],
  [['福山雅治'], 'IT\'S ONLY LOVE'],
  [['福山雅治'], '桜坂'],
  [['反町隆史'], 'POISON'],
  [['Every Little Thing'], 'Time goes by'],
  [['My Little Lover'], 'Hello, Again'],
  [['DREAMS COME TRUE'], 'LOVE LOVE LOVE'],
  [['竹内まりや'], 'カムフラージュ'],
  [['槙原敬之', '槇原敬之'], '世界に一つだけの花'],
  [['GLAY'], 'HOWEVER'],
  [['サザンオールスターズ'], '涙のキッス'],
  [['サザンオールスターズ'], 'TSUNAMI'],
  [['ZARD'], '負けないで'],
  [['ZARD'], '揺れる想い'],

  // 2000s
  [['宇多田ヒカル'], 'Flavor Of Life'],
  [['宇多田ヒカル'], 'Prisoner Of Love'],
  [['Mr.Children'], 'HANABI'],
  [['Mr.Children'], 'しるし'],
  [['Mr.Children'], 'Sign'],
  [['MONGOL800'], '小さな恋のうた'],
  [['GReeeeN'], 'キセキ'],
  [['GReeeeN'], '愛唄'],
  [['中島美嘉'], '雪の華'],
  [['中島美嘉'], 'ORION'],
  [['中島みゆき'], '銀の龍の背に乗って'],
  [['HY'], '366日'],
  [['桑田佳祐'], '明日晴れるかな'],
  [['大塚愛'], 'プラネタリウム'],
  [['柴咲コウ'], '月のしずく'],
  [['柴咲コウ'], 'かたち あるもの'],
  [['コブクロ'], '蕾'],
  [['コブクロ'], '流星'],
  [['BUMP OF CHICKEN'], '天体観測'],
  [['B\'z'], 'OCEAN'],
  [['B\'z'], 'イチブトゼンブ'],
  [['福山雅治'], '虹'],
  [['福山雅治'], 'Milk tea'],
  [['福山雅治'], '最愛'],
  [['絢香'], '三日月'],
  [['絢香'], 'I believe'],
  [['YUI'], 'CHE.R.RY'],
  [['YUI'], 'Good-bye days'],
  [['レミオロメン'], '粉雪'],
  [['レミオロメン'], '3月9日'],
  [['aiko'], 'カブトムシ'],
  [['平井堅'], '瞳をとじて'],
  [['平井堅'], '大きな古時計'],
  [['スキマスイッチ'], '奏'],
  [['浜崎あゆみ'], 'SEASONS'],
  [['浜崎あゆみ'], 'M'],
  [['Superfly'], '愛をこめて花束を'],
  [['木村カエラ'], 'Butterfly'],
  [['EXILE'], 'Lovers Again'],
  [['EXILE'], 'Ti Amo'],
  [['MISIA'], 'Everything'],
  [['MISIA'], '逢いたくていま'],
  [['一青窈'], 'ハナミズキ'],
  [['JUJU'], '明日がくるなら'],
  [['倖田來未'], '愛のうた'],

  // 2010s
  [['星野源'], '恋'],
  [['星野源'], 'アイデア'],
  [['米津玄師'], 'Lemon'],
  [['米津玄師'], '馬と鹿'],
  [['米津玄師'], '感電'],
  [['back number'], 'クリスマスソング'],
  [['back number'], 'ハッピーエンド'],
  [['back number'], '瞬き'],
  [['Official髭男dism'], 'Pretender'],
  [['Official髭男dism'], 'I LOVE...'],
  [['King Gnu'], '白日'],
  [['あいみょん'], 'マリーゴールド'],
  [['あいみょん'], '今夜このまま'],
  [['菅田将暉'], 'さよならエレジー'],
  [['菅田将暉'], 'まちがいさがし'],
  [['Uru'], 'あなたがいることで'],
  [['Uru'], 'プロローグ'],
  [['LiSA'], '明け星'],
  [['milet'], 'inside you'],
  [['家入レオ'], 'Silly'],
  [['西野カナ'], 'トリセツ'],
  [['西野カナ'], '会いたくて 会いたくて'],
  [['斉藤和義'], 'やさしくなりたい'],
  [['手嶌葵'], '明日への手紙'],
  [['秦基博'], 'ひまわりの約束'],
  [['DREAMS COME TRUE'], 'あなたとトゥラッタッタ♪'],
  [['ゆず'], '栄光の架橋'],
  [['宇多田ヒカル'], '花束を君に'],
  [['宇多田ヒカル'], '初恋'],
  [['BUMP OF CHICKEN'], 'Happy'],
  [['椎名林檎'], '長く短い祭'],
  [['SEKAI NO OWARI'], 'サザンカ'],

  // 2020s
  [['Official髭男dism'], 'Subtitle'],
  [['Vaundy'], '怪獣の花唄'],
  [['藤井風'], '満ちてゆく'],
  [['藤井風'], 'きらり'],
  [['藤井風'], '旅路'],
  [['宇多田ヒカル'], '君に夢中'],
  [['宇多田ヒカル'], '何色でもない花'],
  [['back number'], 'アイラブユー'],
  [['back number'], '新しい恋人達に'],
  [['あいみょん'], '愛の花'],
  [['あいみょん'], 'ハート'],
  [['Ado'], '向日葵'],
  [['Ado'], '唱'],
  [['Mrs. GREEN APPLE'], 'ケセラセラ'],
  [['Mrs. GREEN APPLE'], 'Soranji'],
  [['優里'], 'ベテルギウス'],
  [['優里'], 'ドライフラワー'],
  [['DISH//'], '猫'],
  [['緑黄色社会'], 'Mela!'],
  [['King Gnu'], 'カメレオン'],
  [['King Gnu'], '三文小説'],
  [['milet'], 'Ordinary days'],
  [['Aimer'], 'オアイコ'],
  [['Saucy Dog'], 'シンデレラボーイ'],
  [['米津玄師'], 'さよーならまたいつか!'],
  [['米津玄師'], 'Pale Blue'],
  [['tuki.'], '晩餐歌'],
  [['Omoinotake'], '幾億光年'],
  [['Creepy Nuts'], '二度寝'],
  [['ヨルシカ'], 'ただ君に晴れ'],
  [['MY FIRST STORY'], 'I\'m a mess'],
];

// Step 1: Reclassify existing songs in catalog
let reclassified = 0;
const matchedSet = new Set();

for (const s of songs) {
  if (s.language !== 'ja') continue;
  const na = norm(s.artist);
  const nt = norm(s.title);
  for (let i = 0; i < DRAMAS.length; i++) {
    const [aliases, title] = DRAMAS[i];
    const dt = norm(title);
    if (nt === dt && aliases.some(a => na.includes(norm(a)) || norm(a).includes(na))) {
      if (s.collection !== '動漫歌曲' && s.collection !== '日本經典日劇') {
        s.collection = '日本經典日劇';
        s.genre = 'soundtrack';
        reclassified++;
      }
      matchedSet.add(i);
      break;
    }
  }
}

console.log(`Reclassified existing J-Drama themes into 日本經典日劇: ${reclassified}`);

let maxId = songs.reduce((m, s) => Math.max(m, s.id || 0), 0);
const existingKey = new Set(songs.map(s => `${s.language}|${norm(s.artist)}|${norm(s.title)}`));

async function searchItunes(artist, title) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(`${artist} ${title}`)}&country=JP&media=music&entity=song&limit=8`;
  const res = await fetch(url, { signal: AbortSignal.timeout(9000) });
  if (!res.ok) return null;
  const data = await res.json();
  const nt = norm(title);
  const na = norm(artist);
  for (const r of (data.results || [])) {
    if (!r.previewUrl || !r.trackName || !r.artistName) continue;
    const rt = norm(r.trackName);
    const ra = norm(r.artistName);
    if ((rt === nt || rt.includes(nt)) && (ra.includes(na) || na.includes(ra))) {
      return r;
    }
  }
  return null;
}

(async () => {
  let added = 0;
  for (let i = 0; i < DRAMAS.length; i++) {
    if (matchedSet.has(i)) continue;
    const [aliases, title] = DRAMAS[i];
    try {
      const hit = await searchItunes(aliases[0], title);
      if (hit) {
        const year = Number((hit.releaseDate || '').slice(0, 4)) || 2010;
        const k = `ja|${norm(hit.artistName)}|${norm(hit.trackName)}`;
        if (year >= 1990 && year <= 2026 && !existingKey.has(k)) {
          maxId++;
          songs.push({
            id: maxId,
            language: 'ja',
            title: hit.trackName,
            artist: aliases[0],
            year,
            genre: 'soundtrack',
            collection: '日本經典日劇',
            tier: 1,
            popularity: 86,
            itunesTrackId: hit.trackId,
            previewSource: 'Apple Music',
          });
          existingKey.add(k);
          added++;
          console.log(`+ [DRAMA] ${aliases[0]} - ${hit.trackName} (${year})`);
        }
      }
    } catch {}
    await new Promise(r => setTimeout(r, 250));
  }

  fs.writeFileSync(FILE, JSON.stringify(songs), 'utf8');
  const totalDrama = songs.filter(s => s.language === 'ja' && s.collection === '日本經典日劇').length;
  console.log(`\nDONE! Reclassified: ${reclassified}, Added: ${added}, Total 日本經典日劇: ${totalDrama}, Catalog: ${songs.length}`);
})();
