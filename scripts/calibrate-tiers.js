'use strict';
/* 歌庫深度清理＋四級難度重校準腳本
   1. 嚴格剔除唔屬於正規專輯／單曲／LP／EP 嘅雜曲：
      - Cover / 翻唱 / Tribute / 致敬 / Mashup / Bootleg / Rework
      - Remix / Mix / Extended / Dub / Club / Radio / Edit / Flip / VIP
      - 純音樂 / 伴奏 / 演奏 / 鋼琴版 / 卡拉OK / Instrumental / Off Vocal / Music Box / オルゴール / MR / 반주
      - 花絮 / 幕後 / 廣告 / 預告 / BGM / 鈴聲 / Live / 演唱會 / 現場 / 串燒 / Medley / 變奏曲
      - 非歌曲／過短無意義標題（如「tvb」、「主題」、「主題曲」、「OST」等）
   2. 按歌手分組重校準四級難度：
      - 輕度 (1)：前 15%（歌手最大熱主打）
      - 中度 (2)：15%–40%（排行榜前列）
      - 重度 (3)：40%–70%（唔太熱門／榜尾 side track）
      - 印度 (4)：後 30%（冷門 side track／真 fans 先識）
   用法：node scripts/calibrate-tiers.js [--dry-run] */
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '..', 'data', 'songs.json');
const DRY = process.argv.includes('--dry-run');
const songs = JSON.parse(fs.readFileSync(FILE, 'utf8'));

const JUNK_EXACT = /^(tvb|主題|主題曲|插曲|片尾曲|片頭曲|ost|main theme|theme|bgm|score|opening|ending|intro|outro|interlude|skit|finale|prologue|epilogue|overture|reprise|bonus|bonus track|untitled)$/i;

const JUNK_PATTERN = new RegExp([
  // English non-studio / cover / remix / instrumental / live / behind-the-scenes
  '\\b(instrumental|karaoke|off\\s*vocal|vocal\\s*off|minus\\s*one|backing\\s*track|play\\s*back|inst\\.)\\b',
  '\\b(remix|re-mix|remixed|club\\s*mix|radio\\s*mix|dub\\s*mix|extended\\s*mix|extended\\s*ver|vip\\s*mix|bootleg|mashup|rework|flip|edit)\\b',
  '\\b(cover|covered\\s*by|tribute|parody|karaoke\\s*ver|music\\s*box|lullaby|piano\\s*ver|guitar\\s*ver|violin\\s*ver|acoustic\\s*ver|orchestral|symphonic|string\\s*ver|lo-?fi\\s*ver|8-?bit)\\b',
  '\\b(live\\s*(at|in|from|on|version|ver|recording|session)?|concert|tour\\s*ver|unplugged|mtv\\s*unplugged|tiny\\s*desk|soundcheck|rehearsal|encore)\\b',
  '\\b(demo|rough\\s*mix|work\\s*in\\s*progress|outtake|behind\\s*the\\s*scenes|making\\s*of|making\\s*film|making|film|video\\s*clips?|music\\s*videos?|official\\s*videos?|\\bmv\\b|anime\\s*size|game\\s*size|short\\s*ver|teaser|trailer|commercial|jingle|ringtone|skit|interlude|commentary|comment\\s*\\d*|interview|speech|monologue|medley|megamix|sped\\s*up|slowed|reverb|nightcore|pitch|dj\\s*mix|mixtape|a\\s*cappella|acapella|bgm|sound\\s*effect|sfx)\\b',
  '\\b(backstage|photoshoot|photo\\s*shoot|jacket\\s*shoot|poster|digest|vcr|ment|greeting|message\\s*to|dvd|blu-?ray|side\\s*[ab]|bonus\\s*cd|special\\s*clip|dance\\s*practice|choreography|selfie\\s*cam|fancam|show\\s*case|talk\\s*show|radio\\s*show|voice\\s*memo)\\b',
  // Traditional & Simplified Chinese
  '純音樂|纯音乐|伴奏|純伴奏|纯伴奏|無人聲|无人声|卡拉OK|卡拉ok|演奏版|鋼琴版|钢琴版|結他版|吉他版|小提琴版|弦樂版|弦乐版|管弦樂|管弦乐|交響樂|交响乐|八音盒|水晶音樂|水晶音乐',
  '翻唱|致敬|改編版|改编版|串燒|串烧|組曲|组曲|變奏曲|变奏曲|電子歌劇|电子歌剧|差一劇的地老天荒',
  '花絮|幕後|幕后|宣傳曲|宣传曲|廣告曲|广告曲|預告|预告|鈴聲|铃声|配樂|配乐|純配樂|纯配乐|對話|对话|旁白|訪談|访谈|口白|訪問|访问|感言',
  '演唱會|演唱会|現場版|现场版|音樂會|音乐会|巡演|不插電|不插电|試聽|试听|未發行|未发行|混音|電音版|电音版',
  // Japanese
  'インスト|カラオケ|オフボーカル|オルゴール|ピアノ|ギター|カバー|リミックス|ライブ|メドレー|変奏曲|BGM|予告|メイキング|トーク|MC\\s*[:：]|サウンドトラック.*組曲',
  // Korean
  '반주|인스트|카라오케|리믹스|커버|라이브|피아노|오르골|메들리|예고|메이킹|인터뷰|토크|(\\(MR\\)|\\[MR\\]|\\bMR\\b)',
  // Trailing junk track numbers
  'track\\s*\\d+$',
].join('|'), 'i');

const HAS_KANA = /[\u3040-\u30ff]/;
const HAS_HANGUL = /[\uac00-\ud7af]/;
const HAS_CJK_ALL = /[\u3040-\u30ff\u4e00-\u9faf\uac00-\ud7af]/;

const removedSamples = [];
const cleaned = [];
for (const s of songs) {
  const t = String(s.title || '').trim();
  const a = String(s.artist || '').trim();
  const wrongScript =
    (s.language === 'ko' && HAS_KANA.test(t)) ||
    ((s.language === 'yue' || s.language === 'zh') && (HAS_KANA.test(t) || HAS_HANGUL.test(t))) ||
    (s.language === 'en' && HAS_CJK_ALL.test(t));
  const bad =
    !t ||
    wrongScript ||
    JUNK_EXACT.test(t) ||
    JUNK_PATTERN.test(t) ||
    /karaoke|tribute|music box|soundtracks? unlimited|lullaby|vitamin string|piano tribute|various artists/i.test(a);
  if (bad) {
    if (removedSamples.length < 15) removedSamples.push({ id: s.id, lang: s.language, artist: a, title: t });
    continue;
  }
  cleaned.push(s);
}
const removed = songs.length - cleaned.length;

// Group by language|artist and calibrate tiers honestly
const OBSCURE_TITLE = /\(.*\)|\[.*\]|pt\.?\s*\d|part\s*\d|reprise|bonus|hidden|〜|～|:/i;
const groups = new Map();
for (const s of cleaned) {
  const k = `${s.language}|${s.artist}`;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(s);
}

for (const list of groups.values()) {
  list.sort((a, b) => {
    const score = x =>
      (x.id <= 206 ? 100 : 0) +
      (x.previewSource ? 40 : 0) +
      (5 - (x.tier || 4)) * 15 +
      (OBSCURE_TITLE.test(x.title) ? -25 : 0) +
      (String(x.title).length <= 12 ? 8 : 0);
    return score(b) - score(a);
  });

  const n = list.length;
  // Cap per-artist counts so big-catalog artists don't dominate Easy (輕度) / Medium (中度)!
  // 輕度 (1): max 5 signature hits per artist
  // 中度 (2): max 12 songs per artist
  // 重度 (3): max 25 songs per artist
  // 印度 (4): remaining deep cuts / side tracks
  const t1Max = Math.min(5, Math.max(1, Math.ceil(n * 0.15)));
  const t2Max = t1Max + Math.min(12, Math.max(1, Math.ceil(n * 0.25)));
  const t3Max = t2Max + Math.min(25, Math.max(1, Math.ceil(n * 0.30)));
  list.forEach((s, i) => {
    if (n <= 4) {
      s.tier = s.id <= 206 ? Math.min(2, s.tier || 2) : Math.max(2, s.tier || 3);
      return;
    }
    if (i < t1Max) s.tier = 1;       // 輕度：最多 5 首大熱主打
    else if (i < t2Max) s.tier = 2;  // 中度：最多 12 首前列歌曲
    else if (i < t3Max) s.tier = 3;  // 重度：最多 25 首榜尾/side track
    else s.tier = 4;                 // 印度：其餘冷門 side track
  });
}

if (!DRY) fs.writeFileSync(FILE, JSON.stringify(cleaned, null, 1));
const byTier = { 1: 0, 2: 0, 3: 0, 4: 0 };
const byLang = {};
for (const s of cleaned) { byTier[s.tier]++; byLang[s.language] = (byLang[s.language] || 0) + 1; }
console.log(`${DRY ? '[DRY RUN] ' : ''}removed junk: ${removed}, remaining: ${cleaned.length}`);
console.log('sample removed:', removedSamples);
console.log('byLang:', byLang);
console.log('byTier:', byTier);
