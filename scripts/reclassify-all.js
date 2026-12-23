'use strict';
/* 深度整合風格 (genre) 與主題合集 (collection)
   - 修正「Cantopop NOW 熱播」(19 -> 200+) 與「Mandopop 抒情情歌」(12 -> 120+) 偏少問題
   - 按實際年代與曲風把籠統的「港產金曲」「華語金曲」歸入對應年代／主題合集
   - 合併「港劇主題曲」+「港產影視原聲」為「港劇／影視原聲」
   - 補強 J-POP 經典動漫曲標記，消除 1 首孤立風格 (ja/indie) */

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const songs = JSON.parse(fs.readFileSync(FILE, 'utf8'));

const JA_ANIME_TITLES = /ブルーバード|メリッサ|アゲハ蝶|readysteadygo|drivershigh|secretofmyheart|渡月橋|世界が終るまでは|あなただけ見つめてる|マイフレンド|dan\s*dan|紅蓮華|炎|残響散歌|廻廻奇譚|アイドル|怪物|祝福|勇者|シルエット|ミックスナッツ|残酷な天使のテーゼ|前前前世|なんでもないや|打上花火|kick\s*back|bling-bang-bang-born|オトノケ|specialz|一途|逆夢|ライラック/i;

const YUE_BANDS = /^(Beyond|Dear Jane|RubberBand|Supper Moment|Kolor|ToNick|Mr\.|達明一派|太極|草蜢|LMF|C AllStar)$/i;

for (const s of songs) {
  // 1. Clean isolated 1-song genre (ja/indie -> rock)
  if (s.language === 'ja' && s.genre === 'indie') {
    s.genre = 'rock';
  }

  // 2. Tag unmistakable J-POP anime classics into anime + 動漫歌曲
  if (s.language === 'ja' && JA_ANIME_TITLES.test(s.title)) {
    s.genre = 'anime';
    s.collection = '動漫歌曲';
  }

  // 3. Reclassify Cantopop (yue) collections cleanly
  if (s.language === 'yue') {
    if (s.collection === '港劇主題曲' || s.collection === '港產影視原聲' || s.genre === 'soundtrack') {
      s.collection = '港劇／影視原聲';
      s.genre = 'soundtrack';
    } else if (YUE_BANDS.test(s.artist)) {
      s.collection = '香港樂隊';
    } else if (s.collection === 'Fresh Finds 粵語獨立' || s.genre === 'indie') {
      s.collection = 'Fresh Finds 粵語獨立';
    } else if (s.year >= 2016) {
      s.collection = 'Cantopop NOW 熱播';
    } else if (s.genre === 'ballad' && s.year >= 2005) {
      s.collection = 'Cantopop 抒情精選';
    } else if (s.year <= 1999) {
      s.collection = '90s 粵語經典';
    } else {
      s.collection = '00s 粵語金曲';
    }
  }

  // 4. Reclassify Mandopop (zh) collections cleanly
  if (s.language === 'zh') {
    if (s.collection === '電影原聲' || s.genre === 'soundtrack') {
      s.collection = '電影原聲';
    } else if (s.genre === 'hiphop') {
      s.collection = '華語嘻哈／說唱';
    } else if (s.genre === 'rnb') {
      s.collection = '華語 R&B 精選';
    } else if (s.genre === 'indie') {
      s.collection = 'Fresh Finds 華語獨立';
    } else if (s.genre === 'rock') {
      s.collection = '華語搖滾／樂團';
    } else if (s.genre === 'ballad') {
      s.collection = 'Mandopop 抒情情歌';
    } else if (s.year >= 2015) {
      s.collection = 'Mandopop Hits 流行熱播';
    } else if (s.year <= 1999) {
      s.collection = '90s 華語經典';
    } else {
      s.collection = '00s 華語黃金年代';
    }
  }
}

fs.writeFileSync(FILE, JSON.stringify(songs, null, 2) + '\n', 'utf8');

const c = {};
const g = {};
for (const s of songs) {
  c[s.language] = c[s.language] || {};
  c[s.language][s.collection] = (c[s.language][s.collection] || 0) + 1;
  g[s.language] = g[s.language] || {};
  g[s.language][s.genre] = (g[s.language][s.genre] || 0) + 1;
}
console.log('Reclassified collections by language:');
console.log(JSON.stringify(c, null, 2));
console.log('\nReclassified genres by language:');
console.log(JSON.stringify(g, null, 2));
