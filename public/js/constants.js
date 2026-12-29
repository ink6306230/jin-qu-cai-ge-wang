'use strict';

/**
 * Game mode, language, genre, and difficulty constants.
 */

export const VALID_MODES = new Set(['classic', 'buzzer', 'survival', 'challenge']);
export const VALID_PLAYS = new Set(['title', 'artist', 'artist_focus']);
export const VALID_LANGS = new Set(['yue', 'zh', 'en', 'ja', 'ko']);
export const VALID_FOCUS_GROUPS = new Set(['zh_yue', 'en', 'ja', 'ko']);

export const ARTIST_GROUP_LABELS = {
  zh_yue: '中文（粵＋華）',
  en: '英語',
  ja: 'J-POP',
  ko: 'K-POP',
};

export const MODE_LABELS = {
  classic: '經典模式',
  buzzer: '搶答模式',
  survival: '生存模式',
  challenge: '闖關模式',
};

export const PLAY_LABELS = {
  title: '估歌名',
  artist: '估歌手',
  artist_focus: '🎤 歌手專場',
};

export const LANG_LABELS = {
  yue: '粵語',
  zh: '華語',
  en: '英語',
  ja: 'J-POP',
  ko: 'K-POP',
};

export const TIER_LABELS = {
  1: '輕度',
  2: '中度',
  3: '重度',
  4: '印度',
};

export const TIER_DESC = {
  1: '輕度：主流 Top 50 歌手（maxPop≥95）首 1–10 首主打。',
  2: '中度：主流 Top 100 歌手（90–94）／或 Top 50 第 11–20 首。',
  3: '重度：任意榜單 Top 150 歌手（75–89）首 1–10 首。',
  4: '印度：任意榜單（70–74 或第 11–25 首）及第 25 首打後冷門深水曲。',
};

export const GENRES = [
  ['all', '全部風格'], ['tophits', '熱門精選 (Top Hits)'], ['pop', '流行 (Pop)'],
  ['rock', '搖滾／樂隊 (Rock)'], ['hiphop', '嘻哈／說唱 (Hip-Hop)'],
  ['rnb', '節奏藍調 (R&B / Soul)'], ['electronic', '電子舞曲 (Electronic / Dance)'],
  ['ballad', '抒情慢歌 (Ballad / Chill)'], ['soundtrack', '影視原聲 (OST / Soundtrack)'],
  ['anime', '動畫音樂 (Anime / Anisong)'], ['citypop', '復古／City Pop'],
];

export const ALL_LANG_KEYS = Object.keys(LANG_LABELS);
