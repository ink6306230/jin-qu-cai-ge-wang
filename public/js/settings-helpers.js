'use strict';

/**
 * Pure helpers for language selection, summaries, and per-device client ID.
 */

import {
  ALL_LANG_KEYS,
  ARTIST_GROUP_LABELS,
  LANG_LABELS,
  MODE_LABELS,
  PLAY_LABELS,
  TIER_LABELS,
} from './constants.js?v=20261229a';

export function getSelectedLangs(st) {
  if (st && Array.isArray(st.languages) && st.languages.length) return st.languages;
  return st && st.language ? [st.language] : ['yue'];
}

export function formatLangs(st) {
  if (st && st.play === 'artist_focus') {
    return `${ARTIST_GROUP_LABELS[st.focusGroup] || '歌手專場'}${st.focusArtist ? ` · ${st.focusArtist}` : ''}`;
  }
  const ls = getSelectedLangs(st);
  if (ls.length >= ALL_LANG_KEYS.length) return '全部語言';
  return ls.map((l) => LANG_LABELS[l] || l).join('＋');
}

export function getUnionGenres(stats, langs) {
  if (!stats || !stats.genresByLanguage) return null;
  const set = new Set();
  for (const l of langs) {
    const arr = stats.genresByLanguage[l] || [];
    for (const g of arr) set.add(g);
  }
  return [...set];
}

export function getUnionCollections(stats, langs) {
  const set = new Set();
  for (const l of langs) {
    const arr = (stats && stats.collections && stats.collections[l]) || [];
    for (const c of arr) set.add(c);
  }
  return [...set];
}

export function summarizeSettings(st) {
  const q = st.mode === 'survival' ? '最多20題' : st.mode === 'challenge' ? '3關×5題' : `${st.questions}題`;
  if (st.play === 'artist_focus') {
    return `${MODE_LABELS[st.mode] || st.mode} · ${q} · 🎤 歌手專場 · ${st.focusArtist || '未揀歌手'} · 播${st.clipSeconds}秒 · ${st.seconds}秒/題 · ${st.options}選1`;
  }
  return `${MODE_LABELS[st.mode] || st.mode} · ${q} · ${PLAY_LABELS[st.play] || st.play} · ${formatLangs(st)} · ${TIER_LABELS[st.tier] || st.tier} · 播${st.clipSeconds}秒 · ${st.seconds}秒/題 · ${st.options}選1 · ${st.yearFrom}–${st.yearTo}`;
}

export function clientId() {
  try {
    let id = localStorage.getItem('gq_cid');
    if (!id || !/^[a-z0-9]{8,32}$/.test(id)) {
      id = (Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 20);
      localStorage.setItem('gq_cid', id);
    }
    return id;
  } catch {
    return '';
  }
}
