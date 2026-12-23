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

function normKey(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]|（[^）]*）|【[^】]*】|〈[^〉]*〉/g, '')
    .replace(/[\s\-_.'’"“”`!?！？,，、。・:：;；/／&＆×x＋+~〜～★☆●]+/g, '')
    .trim();
}

// Unmistakable Japanese anime song titles (safe to match by normalized substring/exact for ja)
const JA_ANIME_TITLES = [
  // 1990s
  '残酷な天使のテーゼ', '魂のルフラン', '君が好きだと叫びたい', '世界が終るまでは', 'あなただけ見つめてる',
  'マイフレンド', '煌めく瞬間に捕われて', 'ぜったいに誰も', 'chalaheadchala', 'wegottapower',
  'dandan心魅かれてく', 'ムーンライト伝説', '乙女のポリシー', '微笑みの爆弾', 'アンバランスなkissをして',
  '運命のルーレット廻して', 'ギリギリchop', '光と影のロマン', '願い事ひとつだけ', '氷の上に立つように',
  'そばかす', '13の純情な感情', 'heartofsword', 'catchyoucatchme', '扉をあけて', 'プラチナ',
  'めざせポケモンマスター', 'ウィーアー', 'butterfly', 'gamblerumble', 'aroundtheworld', 'fourthavenuecafe',
  // 2000s
  'secretofmyheart', 'timeaftertime', 'winterbells', '恋はスリルショックサスペンス', 'growingofmyheart',
  '星のかがやきよ', '愛は暗闇の中で', 'メリッサ', 'リライト', '扉の向こうへ', 'ホログラム',
  'ゴールデンタイムラバー', '遥か彼方', '悲しみをやさしさに', '青春狂騒曲', 'ノーボーイノークライ',
  '波風サテライト', 'ブルーバード', 'ホタルノヒカリ', '透明だった世界', 'アスタリスク', 'dtecnolife',
  '一輪の花', 'rollingstar', 'アフターダーク', 'chubura', 'velonica', 'アニマロッサ', '乱舞のメロディ',
  'ヒカリヘ', 'ココロのちず', 'brandnewworld', 'crazyrainbow', 'sharetheworld', '風をさがして',
  '解読不能', '瞳ノ翼', 'theworld', 'whatsuppeople', 'アルミナ', '絶望ビリー',
  '遠い匂い', '銀色の空', 'かさなる影', '曇天', 'アナタmagic', 'stairwaygeneration',
  '桃源郷エイリアン', 'サムライハート', 'あんなに一緒だったのに', 'daybreaksbell', 'ashlikessnow',
  '儚くも永久のカナシ', '泪のムコウ', 'beautifulworld', '桜流し', '冒険でしょでしょ', 'ハレ晴レユカイ',
  'godknows', '君の知らない物語', '恋愛サーキュレーション', 'dontsaylazy', 'cagayakegirls',
  '星間飛行', 'changetheworld', 'onedayonedream', '深い森', 'papermoon', '空色デイズ',
  'readysteadygo', 'drivershigh', 'アゲハ蝶',
  // 2010s
  '紅蓮の弓矢', '自由の翼', '心臓を捧げよ', 'redswan', '憧憬と屍の道',
  'crossingfield', 'adamas', 'resister', '紅蓮華', '残響散歌', '明け星', '絆ノ奇跡', '夢幻',
  'unravel', '季節は次々死んでいく', 'asphyxia', 'katharsis',
  'ピースサイン', '空に歌えば', 'oddfuture', 'makemystory', 'ポラリス', 'ひたむき', '誰我為', 'カーテンコール',
  'シルエット', 'カラノココロ', 'ブラッドサーキュレーター',
  'イマジネーション', 'アイムアビリーバー', 'flyhigh', 'ヒカリアレ',
  '前前前世', 'スパークル', 'なんでもないや', '夢灯籠', '愛にできることはまだあるかい', 'グランドエスケープ',
  'oathsign', 'tothebeginning', 'idealwhite', 'braveshine', 'laststardust', '花の唄', 'ibegyou', '春はゆく',
  'departure', '表裏一体', 'blackrover', 'blackcatcher', 'hackingtothegate', 'abnormalize', '名前のない怪物',
  'outofcontrol', 'ラブドラマティック', 'daddydaddydo', '打上花火', 'historymaker', 'コネクト',
  'mysoulyourbeats', '光るなら', '午夜の待ち合わせ', '狂乱heykids', 'corepride', 'inmyworld',
  '熱情のスペクトラム', 'sevendeadlysins', 'bloodystream', 'standproud', 'crazynoisybizarretown', 'fightinggold',
  'インフェルノ', 'sparkagain', 'goodmorningworld', '渡月橋',
  // 2020s
  '廻廻奇譚', 'vividvice', '一途', '逆夢', '青のすみか', 'specialz', 'morethanwords', 'ファタール',
  'アイドル', 'メフィスト', 'ミックスナッツ', 'souvenir', 'クラクラ',
  'kickback', 'chainsawblood', '刃渡り2億センチ', 'ちゅ多様性', 'ファイトソング',
  '僕の戦争', 'therumbling', '悪魔の子', '二千年若しくは二万年後の君へ', '最後の巨人',
  '青春コンプレックス', '星座になれたら', 'ギターと孤独と蒼い惑星',
  '勇者', 'anytimeanywhere', 'redbirthmark', 'blingbangbangborn', 'オトノケ', 'taidada',
  '新時代', '私は最強', 'ウタカタララバイ', 'totmusica', '世界のつづき', '風のゆくえ',
  'overthetop', '最高到達点', 'あーーっす', 'カオスが極まる', '裸の勇者', '花の塔',
  '絶対零度', 'ライラック', '燦々デイズ', 'カナタハルカ', '第ゼロ感', 'loverockets',
  'クロノスタシス', '美しい鰭', '相思相愛', '花になって', 'アンビバレント', 'brokengames',
  'onelastkiss', '祝福', '怪物', '残機', '零zero',
].map(normKey);

const JA_ANIME_TITLE_SET = new Set(JA_ANIME_TITLES);

// Shorter/ambiguous titles that are anime tie-ins ONLY for specific Japanese artists
const JA_ANIME_BY_ARTIST = [
  { artists: ['lisa', 'リサ'], titles: ['炎', 'anima', 'rising hope', 'rally go round', 'ash', 'unlasting', 'dawn', 'shouted serene', 'reawaker'] },
  { artists: ['yoasobi'], titles: ['怪物', '優しい彗星', '祝福', 'アイドル', '勇者', 'undead'] },
  { artists: ['aimer'], titles: ['残響散歌', '朝が来る', 'brave shine', 'last stardust', 'ninelie', 'i beg you', '春はゆく', '花の唄', 're:i am', 'starringchild', 'sparkles', 'escalate'] },
  { artists: ['米津玄師', 'kenshi yonezu'], titles: ['ピースサイン', 'kick back', '海の幽霊', '地球儀', 'plazma', 'bow and arrow', 'iris out'] },
  { artists: ['official髭男dism', 'official hige dandism', 'hige dandism'], titles: ['cry baby', 'ミックスナッツ', 'souvenir', 'white noise', 'same blue'] },
  { artists: ['king gnu'], titles: ['一途', '逆夢', 'specialz', 'boy', 'prayer x', 'twilight!!!', 'aizo'] },
  { artists: ['aina the end', 'アイナ・ジ・エンド'], titles: ['革命道中', 'on the way', 'red:birthmark'] },
  { artists: ['mrs. green apple', 'mrs green apple'], titles: ['インフェルノ', 'ライラック'] },
  { artists: ['vaundy'], titles: ['裸の勇者', 'chainsaw blood', 'タイムパラドックス', 'ホムンクルス'] },
  { artists: ['eve'], titles: ['廻廻奇譚', '闇夜', '蒼のワルツ', '心海', 'ファイトソング', 'ティーンエイジブルー'] },
  { artists: ['ado'], titles: ['新時代', '私は最強', '逆光', 'ウタカタララバイ', 'tot musica', '世界のつづき', '風のゆくえ', 'クラクラ', 'ルル'] },
  { artists: ['creepy nuts'], titles: ['bling-bang-bang-born', 'オトノケ', 'よふかしのうた', '堕天'] },
  { artists: ['radwimps'], titles: ['前前前世', 'スパークル', 'なんでもないや', '夢灯籠', '愛にできることはまだあるかい', 'グランドエスケープ', 'すずめ', 'カナタハルカ'] },
  { artists: ['bump of chicken'], titles: ['karma', 'カルマ', 'アンサー', 'ファイター', 'アカシア', 'souvenir', 'クロノスタシス', 'sleep walking orchestra'] },
  { artists: ['asian kung-fu generation'], titles: ['遥か彼方', 'リライト', 'アフターダーク', 'ブラッドサーキュレーター', '荒野を歩け', 'dororo'] },
  { artists: ['flow'], titles: ['go!!!', 'colors', 'sign', 're:member', 'world end', 'days', '風ノ唄', 'burn'] },
  { artists: ['yui'], titles: ['rolling star', 'life', 'again'] },
  { artists: ['uverworld'], titles: ['d-tecnolife', '儚くも永久のカナシ', 'core pride', 'odd future', 'touch off', 'eye’s sentry', 'colors of the heart'] },
  { artists: ['spyair'], titles: ['サムライハート', 'イマジネーション', '現状ディストラクション', 'アイム・ア・ビリーバー', 'サクラミツツキ', 'オレンジ'] },
  { artists: ['kana-boon'], titles: ['シルエット', 'ダイバー', 'バトンロード', 'スターマーカー', 'ソングオブザデッド'] },
  { artists: ['porno graffitti', 'ポルノグラフィティ'], titles: ['メリッサ', 'アゲハ蝶', 'オー!リバル', 'the day', 'ブレス'] },
  { artists: ['l\'arc-en-ciel', 'larc-en-ciel', 'ラルク'], titles: ['driver\'s high', 'ready steady go', '虹', 'daybreak\'s bell', 'shine', 'blurry eyes'] },
  { artists: ['倉木麻衣', 'mai kuraki'], titles: ['secret of my heart', 'start in my life', 'always', 'winter bells', 'time after time', 'growing of my heart', '渡月橋', 'きみと恋のままで終われない'] },
  { artists: ['zard'], titles: ['マイ フレンド', 'don\'t you see!', '運命のルーレット廻して', '星のかがやきよ', '愛は暗闇の中で', '夏を待つセイル', '翼を広げて'] },
  { artists: ['wands'], titles: ['世界が終るまでは', '真っ赤なlip', 'yura yura', 'raise insight'] },
  { artists: ['b\'z', 'bz'], titles: ['ギリギリchop', '衝動', 'don\'t wanna lie', '世界はあなたの色になる', 'ピルグリム', 'one'] },
  { artists: ['宇多田ヒカル', 'utada hikaru'], titles: ['beautiful world', '桜流し', 'one last kiss'] },
  { artists: ['unison square garden'], titles: ['オリオンをなぞる', 'シュガーソングとビターステップ', 'カオスが極まる', '10% roll, 10% romance'] },
  { artists: ['man with a mission'], titles: ['database', 'raise your flag', 'my hero', '絆ノ奇跡', 'dark crowded'] },
  { artists: ['milet'], titles: ['anytime anywhere', 'コイコガレ', 'prover', 'tell me'] },
  { artists: ['ヨルシカ', 'yorushika'], titles: ['晴る', '花に亡霊', '嘘月', 'アポリア'] },
  { artists: ['ずっと真夜中でいいのに', 'zutomayo'], titles: ['残機', '暗く黒く', 'taidada'] },
  { artists: ['緑黄色社会'], titles: ['shout baby', '花になって', 'キャラクター'] },
  { artists: ['スピッツ', 'spitz'], titles: ['美しい鰭'] },
  { artists: ['aiko'], titles: ['相思相愛'] },
  { artists: ['supercell', 'egoist'], titles: ['君の知らない物語', '名前のない怪物', 'the everlasting guilty crown', 'all alone with you'] },
  { artists: ['claris'], titles: ['コネクト', 'irony', 'colorful', 'alive', 'hitorigoto'] },
  { artists: ['t.m.revolution'], titles: ['invoke', 'ignited', 'vestige', 'resonance', 'heart of sword'] },
  { artists: ['tk from 凛として時雨'], titles: ['unravel', 'katharsis', '誰我為'] },
  { artists: ['linked horizon'], titles: ['紅蓮の弓矢', '自由の翼', '心臓を捧げよ', '憧憬と屍の道', '最後の巨人'] },
  { artists: ['sid', 'シド'], titles: ['モノクロのキス', '嘘', 'レイン', '乱舞のメロディ'] },
  { artists: ['scandal'], titles: ['少女s', '瞬間センチメンタル', 'harukaze', 'テイクミーアウト'] },
  { artists: ['sekai no owari'], titles: ['最高到達点'] },
  { artists: ['東方神起', 'tvxq'], titles: ['share the world', 'ウィーアー', '明日は来るから'] },
  { artists: ['安室奈美恵', 'namie amuro'], titles: ['fight together', 'hope', 'four seasons'] },
  { artists: ['浜崎あゆみ', 'ayumi hamasaki'], titles: ['no more words', 'dearest'] },
  { artists: ['いきものがかり', 'ikimonogakari'], titles: ['ブルーバード', 'ホタルノヒカリ', 'hanabi', '熱情のスペクトラム', 'baker', '青のなかで'] },
  { artists: ['coda', 'kazusou oda'], titles: ['bloody stream'] },
  { artists: ['キタニタツヤ', 'tatsuya kitani'], titles: ['青のすみか', 'ファタール', 'スカー'] },
  { artists: ['羊文学', 'hitsujibungaku'], titles: ['more than words', 'burning'] },
  { artists: ['幾田りら', 'lilas ikuta'], titles: ['百花繚乱'] },
  { artists: ['ado', '椎名林檎'], titles: ['w●rk'] },
  { artists: ['aqua timez'], titles: ['alones', 'velonica', 'mask'] },
  { artists: ['miwa'], titles: ['change', 'restart'] },
  { artists: ['goose house'], titles: ['光るなら'] },
  { artists: ['sim'], titles: ['the rumbling', 'under the tree'] },
  { artists: ['10-feet'], titles: ['第ゼロ感'] },
  { artists: ['結束バンド', 'kessoku band'], titles: ['青春コンプレックス', '星座になれたら', 'ギターと孤独と蒼い惑星', 'あのバンド', '忘れてやらない'] },
].map(g => ({
  artists: g.artists.map(normKey),
  titles: new Set(g.titles.map(normKey)),
}));

function isJaAnimeSong(s) {
  if (s.language !== 'ja') return false;
  if (s.genre === 'anime' || s.collection === '動漫歌曲') return true;
  const nt = normKey(s.title);
  const na = normKey(s.artist);
  if (!nt) return false;
  if (JA_ANIME_TITLE_SET.has(nt)) return true;
  for (const t of JA_ANIME_TITLES) {
    if (t.length >= 4 && nt.includes(t)) return true;
  }
  for (const g of JA_ANIME_BY_ARTIST) {
    if (g.artists.some(a => a && (na === a || na.includes(a)))) {
      if (g.titles.has(nt)) return true;
      for (const gt of g.titles) {
        if (gt.length >= 5 && nt.includes(gt)) return true;
      }
    }
  }
  return false;
}

const YUE_BANDS = /^(Beyond|Dear Jane|RubberBand|Supper Moment|Kolor|ToNick|Mr\.|達明一派|太極|草蜢|LMF|C AllStar)$/i;

for (const s of songs) {
  // 1. Clean isolated 1-song genre (ja/indie -> rock)
  if (s.language === 'ja' && s.genre === 'indie') {
    s.genre = 'rock';
  }

  // 2. Tag unmistakable J-POP anime tie-in songs (even when released inside mainstream albums/singles/EPs)
  if (isJaAnimeSong(s)) {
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
