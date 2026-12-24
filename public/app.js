'use strict';
const $ = s => document.querySelector(s);
const audio = $('#audio');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function api(path, body) {
  const r = await fetch(path, body ? {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  } : {});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || r.status);
  return j;
}

let toastTimer = null;
function toast(msg) {
  const t = $('#toast');
  if (!t) return;
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
}

// Volume popover (default 100%, remembered)
const rawVol = localStorage.getItem('vol');
let vol = rawVol === null ? 1 : parseFloat(rawVol);
if (isNaN(vol)) vol = 1;
let muted = localStorage.getItem('muted') === '1';
let volOpen = false;

function renderVol() {
  audio.volume = vol;
  audio.muted = muted;
  const pct = Math.round(vol * 100);
  $('#vol').innerHTML = `
    <button id="volToggle" class="vol-btn">${muted ? '🔇' : '🔊'} ${muted ? '靜音' : pct + '%'}</button>
    <div id="volPop" class="vol-pop" ${volOpen ? '' : 'hidden'}>
      <div class="row" style="justify-content:space-between">
        <span class="muted small" style="margin:0">遊戲音量 ${pct}%</span>
        <button id="muteBtn">${muted ? '解除靜音' : '靜音'}</button>
      </div>
      <input id="vslider" type="range" min="0" max="100" value="${pct}">
      <div class="row nowrap" style="justify-content:space-between">
        <button id="vdn">−10%</button>
        <button id="testBeep">🔊 測試音</button>
        <button id="vup">+10%</button>
      </div>
    </div>`;
  $('#volToggle').onclick = e => {
    e.stopPropagation();
    volOpen = !volOpen;
    $('#volPop').hidden = !volOpen;
  };
  $('#volPop').onclick = e => e.stopPropagation();
  const setV = v => { vol = Math.max(0, Math.min(1, v)); localStorage.setItem('vol', String(vol)); renderVol(); };
  $('#muteBtn').onclick = () => { muted = !muted; localStorage.setItem('muted', muted ? '1' : '0'); renderVol(); };
  $('#vdn').onclick = () => setV(vol - 0.1);
  $('#vup').onclick = () => setV(vol + 0.1);
  $('#vslider').oninput = e => { vol = e.target.value / 100; localStorage.setItem('vol', String(vol)); audio.volume = vol; $('#volToggle').textContent = `${muted ? '🔇' : '🔊'} ${muted ? '靜音' : Math.round(vol * 100) + '%'}`; };
  $('#testBeep').onclick = playTestBeep;
}
document.addEventListener('click', () => { if (volOpen) { volOpen = false; const p = $('#volPop'); if (p) p.hidden = true; } });
renderVol();

function playTestBeep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    gain.gain.setValueAtTime(muted ? 0 : Math.max(0.05, vol * 0.2), ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
    toast('已播放測試音');
  } catch {
    toast('此瀏覽器唔支援測試音');
  }
}

// Settings state (persisted in localStorage)
const S = {
  mode: 'classic', play: 'title', focusGroup: 'zh_yue', focusArtist: '',
  language: 'yue', languages: ['yue'], tier: 2,
  genre: 'all', collection: 'all', segment: 'intro', clipSeconds: 10,
  seconds: 15, questions: 10, options: 8, yearFrom: 1990, yearTo: 2026,
};
const VALID_MODES = new Set(['classic', 'buzzer', 'survival', 'challenge']);
const VALID_PLAYS = new Set(['title', 'artist', 'artist_focus']);
const VALID_LANGS = new Set(['yue', 'zh', 'en', 'ja', 'ko']);
const VALID_FOCUS_GROUPS = new Set(['zh_yue', 'en', 'ja', 'ko']);
const ARTIST_GROUP_LABELS = { zh_yue: '中文（粵＋華）', en: '英語', ja: 'J-POP', ko: 'K-POP' };
let artistModeData = { totals: { artists: 0, tracks: 0 }, groups: {} };
let artistSearchText = '';

function getArtistList(grp) {
  return (artistModeData && artistModeData.groups && artistModeData.groups[grp] && artistModeData.groups[grp].artists) || [];
}
function ensureFocusArtist(st) {
  const grp = VALID_FOCUS_GROUPS.has(st.focusGroup) ? st.focusGroup : 'zh_yue';
  st.focusGroup = grp;
  const list = getArtistList(grp);
  if (list.length && (!st.focusArtist || !list.some(a => a.artist === st.focusArtist))) {
    st.focusArtist = list[0].artist;
  }
}

function loadSavedSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem('gq_settings') || 'null');
    if (raw && typeof raw === 'object') {
      if (VALID_MODES.has(raw.mode)) S.mode = raw.mode;
      if (VALID_PLAYS.has(raw.play)) S.play = raw.play;
      if (VALID_FOCUS_GROUPS.has(raw.focusGroup)) S.focusGroup = raw.focusGroup;
      if (typeof raw.focusArtist === 'string') S.focusArtist = raw.focusArtist.trim().slice(0, 60);
      if (Array.isArray(raw.languages)) {
        const clean = [...new Set(raw.languages.filter(l => VALID_LANGS.has(l)))];
        if (clean.length) { S.languages = clean; S.language = clean[0]; }
      } else if (VALID_LANGS.has(raw.language)) {
        S.language = raw.language;
        S.languages = [raw.language];
      }
      if ([1, 2, 3, 4].includes(+raw.tier)) S.tier = +raw.tier;
      if (typeof raw.genre === 'string' && raw.genre) S.genre = raw.genre;
      if (typeof raw.collection === 'string' && raw.collection) S.collection = raw.collection;
      if ([3, 5, 8, 10, 15].includes(+raw.clipSeconds)) S.clipSeconds = +raw.clipSeconds;
      if ([10, 15, 20, 30].includes(+raw.seconds)) S.seconds = +raw.seconds;
      if ([5, 10, 15, 20].includes(+raw.questions)) S.questions = +raw.questions;
      if ([4, 6, 8].includes(+raw.options)) S.options = +raw.options;
      if (+raw.yearFrom >= 1990 && +raw.yearFrom <= 2026) S.yearFrom = +raw.yearFrom;
      if (+raw.yearTo >= S.yearFrom && +raw.yearTo <= 2026) S.yearTo = +raw.yearTo;
    }
    const savedName = localStorage.getItem('gq_name');
    const nm = $('#name');
    if (savedName && nm && !nm.value) nm.value = savedName;
  } catch {}
}
function saveSettings() {
  try { localStorage.setItem('gq_settings', JSON.stringify(S)); } catch {}
}
loadSavedSettings();
const nameInputEl = $('#name');
if (nameInputEl) {
  nameInputEl.addEventListener('input', () => {
    try { localStorage.setItem('gq_name', nameInputEl.value.trim().slice(0, 16)); } catch {}
  });
}
let stats = { total: 0, previewTracked: 0, fallbackNote: '', collections: {} };

const MODE_LABELS = { classic: '經典模式', buzzer: '搶答模式', survival: '生存模式', challenge: '闖關模式' };
const PLAY_LABELS = { title: '估歌名', artist: '估歌手', artist_focus: '🎤 歌手專場' };
const LANG_LABELS = { yue: '粵語', zh: '華語', en: '英語', ja: 'J-POP', ko: 'K-POP' };
const TIER_LABELS = { 1: '輕度', 2: '中度', 3: '重度', 4: '印度' };
const GENRES = [
  ['all', '全部風格'], ['tophits', '熱門精選 (Top Hits)'], ['pop', '流行 (Pop)'],
  ['rock', '搖滾／樂隊 (Rock)'], ['hiphop', '嘻哈／說唱 (Hip-Hop)'],
  ['rnb', '節奏藍調 (R&B / Soul)'], ['electronic', '電子舞曲 (Electronic / Dance)'],
  ['ballad', '抒情慢歌 (Ballad / Chill)'], ['soundtrack', '影視原聲 (OST / Soundtrack)'],
  ['anime', '動畫音樂 (Anime / Anisong)'], ['citypop', '復古／City Pop'],
];

const ALL_LANG_KEYS = Object.keys(LANG_LABELS);
function getSelectedLangs(st) {
  if (st && Array.isArray(st.languages) && st.languages.length) return st.languages;
  return st && st.language ? [st.language] : ['yue'];
}
function formatLangs(st) {
  if (st && st.play === 'artist_focus') {
    return `${ARTIST_GROUP_LABELS[st.focusGroup] || '歌手專場'}${st.focusArtist ? ` · ${st.focusArtist}` : ''}`;
  }
  const ls = getSelectedLangs(st);
  if (ls.length >= ALL_LANG_KEYS.length) return '全部語言';
  return ls.map(l => LANG_LABELS[l] || l).join('＋');
}
function getUnionGenres(langs) {
  if (!stats.genresByLanguage) return null;
  const set = new Set();
  for (const l of langs) {
    const arr = stats.genresByLanguage[l] || [];
    for (const g of arr) set.add(g);
  }
  return [...set];
}
function getUnionCollections(langs) {
  const set = new Set();
  for (const l of langs) {
    const arr = (stats.collections && stats.collections[l]) || [];
    for (const c of arr) set.add(c);
  }
  return [...set];
}

function summarizeSettings(st) {
  const q = st.mode === 'survival' ? '最多20題' : st.mode === 'challenge' ? '3關×5題' : `${st.questions}題`;
  if (st.play === 'artist_focus') {
    return `${MODE_LABELS[st.mode] || st.mode} · ${q} · 🎤 歌手專場 · ${st.focusArtist || '未揀歌手'} · 播${st.clipSeconds}秒 · ${st.seconds}秒/題 · ${st.options}選1`;
  }
  return `${MODE_LABELS[st.mode] || st.mode} · ${q} · ${PLAY_LABELS[st.play] || st.play} · ${formatLangs(st)} · ${TIER_LABELS[st.tier] || st.tier} · 播${st.clipSeconds}秒 · ${st.seconds}秒/題 · ${st.options}選1 · ${st.yearFrom}–${st.yearTo}`;
}

function chips(el, items, key, after) {
  el.innerHTML = items.map(([v, l, tag]) =>
    `<button data-v="${v}" class="${String(S[key]) === String(v) ? 'sel' : ''}"><span>${l}</span>${tag ? `<span class="tag">${tag}</span>` : ''}</button>`
  ).join('');
  el.querySelectorAll('button').forEach(b => b.onclick = () => {
    S[key] = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v;
    if (after) after();
    renderSettings();
  });
}

let friendSelected = false;
function renderSettings() {
  const modeItems = [
    ['classic', '🎧 經典模式', '照題數計分', '照揀題數打完計分，輕鬆開局。'],
    ['buzzer', '⚡ 搶答模式', '連搶加成計分', '鬥快搶答！答中即刻完題，100→120→140 分（連搶上限 3 題）。'],
    ['survival', '❤️ 生存模式', '3 條命', '答錯扣 1 命，最多 20 題。'],
    ['challenge', '🔥 闖關模式', '3 關 × 5 題', '每關答啱 3 題過關，越後越高分。'],
  ];
  const modeEl = $('#mode');
  modeEl.innerHTML = modeItems.map(([v, l, tag, desc]) =>
    `<button type="button" data-v="${v}" class="mode-card-lg ${!friendSelected && S.mode === v ? 'sel' : ''}">
      <div class="mc-top"><span class="mc-title">${l}</span><span class="mc-tag">${tag}</span></div>
      <div class="mc-desc">${desc}</div>
    </button>`
  ).join('');
  modeEl.querySelectorAll('button').forEach(b => b.onclick = () => {
    friendSelected = false;
    S.mode = b.dataset.v;
    renderSettings();
  });
  const mf = $('#modeFriendBtn');
  if (mf) {
    mf.classList.toggle('sel', friendSelected);
    mf.onclick = () => { friendSelected = true; renderSettings(); };
  }
  const fp = $('#friendPanel');
  if (fp) fp.hidden = !friendSelected;
  $('#modeDesc').textContent = friendSelected ? '填寫暱稱後即可建立房間或輸入房號加入。' : '';
  chips($('#play'), [['title', '估歌名'], ['artist', '估歌手'], ['artist_focus', '🎤 歌手專場']], 'play', () => {
    if (S.play === 'artist_focus') ensureFocusArtist(S);
  });
  const isArtistFocus = S.play === 'artist_focus';
  const normBox = $('#normalScopeFields');
  const artBox = $('#artistModeBox');
  if (normBox) normBox.hidden = isArtistFocus;
  if (artBox) {
    artBox.hidden = !isArtistFocus;
    if (isArtistFocus) {
      ensureFocusArtist(S);
      const grpBar = $('#artistGroupBar');
      if (grpBar) {
        grpBar.innerHTML = Object.entries(ARTIST_GROUP_LABELS).map(([k, v]) => {
          const cnt = getArtistList(k).length;
          return `<button type="button" data-ag="${k}" class="${S.focusGroup === k ? 'sel' : ''}"><span>${v}${cnt ? ` (${cnt})` : ''}</span></button>`;
        }).join('');
        grpBar.querySelectorAll('[data-ag]').forEach(b => b.onclick = () => {
          S.focusGroup = b.dataset.ag;
          artistSearchText = '';
          const si = $('#artistSearch'); if (si) si.value = '';
          ensureFocusArtist(S);
          renderSettings();
        });
      }
      const renderHomeArtistChips = () => {
        const chipsEl = $('#artistChips');
        if (!chipsEl) return;
        const q = artistSearchText.trim().toLowerCase();
        const list = getArtistList(S.focusGroup).filter(a => !q || a.artist.toLowerCase().includes(q));
        if (!list.length) {
          chipsEl.innerHTML = `<p class="muted tiny" style="margin:6px 4px">${artistModeData.totals.artists ? '搵唔到呢位歌手' : '載入歌手名單中…'}</p>`;
          return;
        }
        chipsEl.innerHTML = list.map(a =>
          `<button type="button" data-fa="${esc(a.artist)}" class="${S.focusArtist === a.artist ? 'sel' : ''}"><span>${esc(a.artist)}</span><span class="ac-cnt">${a.count}首</span></button>`
        ).join('');
        chipsEl.querySelectorAll('[data-fa]').forEach(b => b.onclick = () => {
          S.focusArtist = b.dataset.fa;
          renderSettings();
        });
      };
      const si = $('#artistSearch');
      if (si) {
        if (si.value !== artistSearchText) si.value = artistSearchText;
        si.oninput = () => { artistSearchText = si.value; renderHomeArtistChips(); };
      }
      renderHomeArtistChips();
    }
  }
  const langEl = $('#language');
  if (langEl) {
    const selLangs = getSelectedLangs(S);
    const allSel = selLangs.length >= ALL_LANG_KEYS.length;
    langEl.innerHTML =
      Object.entries(LANG_LABELS).map(([k, v]) =>
        `<button type="button" data-lang="${k}" class="${selLangs.includes(k) ? 'sel' : ''}"><span>${v}</span></button>`
      ).join('') +
      `<button type="button" data-lang-all="1" class="${allSel ? 'sel' : ''}"><span>全選</span></button>`;
    const afterLangChange = () => {
      S.language = S.languages[0];
      const uCols = getUnionCollections(S.languages);
      if (S.collection !== 'all' && !uCols.includes(S.collection)) S.collection = 'all';
      const uGen = getUnionGenres(S.languages);
      if (uGen && S.genre !== 'all' && S.genre !== 'tophits' && !uGen.includes(S.genre)) S.genre = 'all';
      renderSettings();
    };
    langEl.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => {
      const k = b.dataset.lang;
      const cur = getSelectedLangs(S);
      if (cur.includes(k)) {
        if (cur.length <= 1) return toast('最少揀 1 種歌曲語言');
        S.languages = cur.filter(x => x !== k);
      } else {
        S.languages = [...cur, k];
      }
      afterLangChange();
    });
    const allBtn = langEl.querySelector('[data-lang-all]');
    if (allBtn) allBtn.onclick = () => {
      S.languages = [...ALL_LANG_KEYS];
      afterLangChange();
    };
  }
const TIER_DESC = {
  1: '輕度：主流 Top 50 歌手（maxPop≥95）首 1–10 首主打。',
  2: '中度：主流 Top 100 歌手（90–94）／或 Top 50 第 11–20 首。',
  3: '重度：任意榜單 Top 150 歌手（75–89）首 1–10 首。',
  4: '印度：任意榜單（70–74 或第 11–25 首）及第 25 首打後冷門深水曲。',
};
  chips($('#tier'), [[1, '輕度'], [2, '中度'], [3, '重度'], [4, '印度']], 'tier');
  const tdEl = $('#tierDesc');
  if (tdEl) tdEl.textContent = TIER_DESC[S.tier] || '';
  chips($('#questions'), [5, 10, 15, 20].map(n => [n, n + '題']), 'questions');
  chips($('#clip'), [3, 5, 8, 10, 15].map(n => [n, n + '秒']), 'clipSeconds');
  chips($('#seconds'), [10, 15, 20, 30].map(n => [n, n + '秒']), 'seconds');
  chips($('#options'), [4, 6, 8].map(n => [n, n + '個']), 'options');
  const curLangs = getSelectedLangs(S);
  const availGenres = getUnionGenres(curLangs);
  const visibleGenres = availGenres
    ? GENRES.filter(([v]) => v === 'all' || v === 'tophits' || availGenres.includes(v))
    : GENRES;
  const gEl = $('#genre');
  if (gEl) gEl.innerHTML = visibleGenres.map(([v, l]) => `<option value="${v}" ${S.genre === v ? 'selected' : ''}>${l}</option>`).join('');
  const cols = getUnionCollections(curLangs);
  $('#collection').innerHTML = `<option value="all">全部合集</option>` + cols.map(c =>
    `<option ${S.collection === c ? 'selected' : ''}>${esc(c)}</option>`).join('');
  const YEAR_PRESETS = [
    ['全部', 1990, 2026],
    ['1990s', 1990, 1999],
    ['2000s', 2000, 2009],
    ['2010s', 2010, 2019],
    ['2020s', 2020, 2026],
  ];
  const yp = $('#yearPresets');
  if (yp) {
    yp.innerHTML = YEAR_PRESETS.map(([lbl, a, b]) =>
      `<button type="button" data-a="${a}" data-b="${b}" class="${S.yearFrom === a && S.yearTo === b ? 'sel' : ''}">${lbl}</button>`
    ).join('');
    yp.querySelectorAll('button').forEach(btn => btn.onclick = () => {
      S.yearFrom = +btn.dataset.a;
      S.yearTo = +btn.dataset.b;
      syncYearSlider();
      renderSettings();
    });
  }
  syncYearSlider();
  saveSettings();
  updateCount();
}

function syncYearSlider() {
  const min = 1990, max = 2026;
  const yf = $('#yearFrom'), yt = $('#yearTo'), fill = $('#yearFill'), lbl = $('#yearRangeLabel');
  if (yf) yf.value = String(S.yearFrom);
  if (yt) yt.value = String(S.yearTo);
  if (lbl) lbl.textContent = `${S.yearFrom} – ${S.yearTo} 年`;
  if (fill) {
    const left = ((S.yearFrom - min) / (max - min)) * 100;
    const right = ((S.yearTo - min) / (max - min)) * 100;
    fill.style.left = `${left}%`;
    fill.style.width = `${Math.max(0, right - left)}%`;
  }
  const yp = $('#yearPresets');
  if (yp) {
    yp.querySelectorAll('button').forEach(btn => {
      btn.classList.toggle('sel', S.yearFrom === +btn.dataset.a && S.yearTo === +btn.dataset.b);
    });
  }
}

if ($('#genre')) $('#genre').onchange = e => { S.genre = e.target.value; saveSettings(); updateCount(); };
$('#collection').onchange = e => { S.collection = e.target.value; saveSettings(); updateCount(); };
$('#yearFrom').oninput = e => {
  S.yearFrom = Math.min(parseInt(e.target.value, 10), S.yearTo);
  syncYearSlider();
  saveSettings();
  updateCount();
};
$('#yearTo').oninput = e => {
  S.yearTo = Math.max(parseInt(e.target.value, 10), S.yearFrom);
  syncYearSlider();
  saveSettings();
  updateCount();
};

async function updateCount() {
  try {
    const q = new URLSearchParams({ ...S, languages: getSelectedLangs(S).join(',') });
    const { count } = await api('/api/count?' + q);
    const need = S.mode === 'survival' ? 20 : S.mode === 'challenge' ? 15 : S.questions;
    $('#count').textContent = `共 ${count} 首`;
    const barSum = $('#barSummary');
    if (barSum) barSum.textContent = `${friendSelected ? '多人圍爐' : MODE_LABELS[S.mode]} · ${formatLangs(S)} · ${need} 題 · ${S.options} 選 1 · ${count} 首`;
    const soloBtn = $('#solo');
    if (soloBtn) soloBtn.textContent = friendSelected ? '▶ 建立多人圍爐房' : `▶ 開始 · ${MODE_LABELS[S.mode]}`;
    const warnEl = $('#warn');
    if (count < need) {
      const btns = [];
      if (S.yearFrom > 1990 || S.yearTo < 2026) btns.push('<button type="button" id="widenYear" class="btn-accent" style="padding:3px 9px;font-size:12px;margin-left:6px">放寬至全部年代</button>');
      if (S.collection !== 'all') btns.push('<button type="button" id="widenCol" class="btn-accent" style="padding:3px 9px;font-size:12px;margin-left:6px">全部合集</button>');
      warnEl.innerHTML = `⚠️ 呢個細範圍得 ${count} 首，唔夠 ${need} 題。${btns.join('')}`;
      const wy = $('#widenYear');
      if (wy) wy.onclick = () => {
        S.yearFrom = 1990; S.yearTo = 2026;
        if ($('#yearFrom')) $('#yearFrom').value = '1990';
        if ($('#yearTo')) $('#yearTo').value = '2026';
        syncYearSlider(); updateCount();
      };
      const wc = $('#widenCol');
      if (wc) wc.onclick = () => {
        S.collection = 'all';
        if ($('#collection')) $('#collection').value = 'all';
        updateCount();
      };
    } else {
      warnEl.textContent = '';
    }
    $('#solo').disabled = $('#create').disabled = count < need;
  } catch {}
}

async function loadLB() {
  const { entries } = await api('/api/leaderboard');
  const medal = i => i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`;
  $('#lb').innerHTML = entries.length
    ? entries.slice(0, 10).map((e, i) => `<li><span>${medal(i)} ${esc(e.name)} <span class="muted tiny">（${e.correct}/${e.answered}）</span></span><strong>${e.score} 分</strong></li>`).join('')
    : '<li class="muted" style="justify-content:center">未有紀錄，開一局搶頭位！</li>';
}

// Check ?room=XXXX invite link
const urlParams = new URLSearchParams(location.search);
const inviteRoom = urlParams.get('room');
if (inviteRoom && /^\d{4}$/.test(inviteRoom)) {
  $('#home').hidden = true;
  const inv = $('#invite');
  inv.hidden = false;
  const savedName = localStorage.getItem('gq_name') || '';
  inv.innerHTML = `
    <div class="card invite-card">
      <div class="side-label">收到多人圍爐邀請</div>
      <div class="code">${esc(inviteRoom)}</div>
      <p class="muted small">輸入暱稱即刻加入房間</p>
      <label class="field" style="text-align:left;margin-top:14px">
        <span>你個名</span>
        <input id="invName" maxlength="16" placeholder="輸入暱稱" value="${esc(savedName)}" autofocus>
      </label>
      <button id="invJoin" class="btn-primary big">加入房間 ${esc(inviteRoom)}</button>
      <button id="invHome" class="btn-ghost big">回到首頁</button>
    </div>`;
  let invBusy = false;
  const doInvJoin = async () => {
    if (invBusy) return;
    const name = $('#invName').value.trim();
    if (!name) return toast('一定要填暱稱');
    invBusy = true;
    const btn = $('#invJoin');
    if (btn) btn.disabled = true;
    try {
      localStorage.setItem('gq_name', name);
      const j = await api(`/api/rooms/${inviteRoom}/join`, { name, cid: clientId() });
      inv.hidden = true;
      enter(j);
      if (j.rejoined) toast('已重新加入原位繼續遊戲 🎉');
      else if (j.joinedMidGame) toast('已中途加入遊戲，一齊玩啦！');
    } catch (e) { toast(e.message); }
    finally { invBusy = false; if (btn) btn.disabled = false; }
  };
  $('#invJoin').onclick = doInvJoin;
  $('#invName').onkeydown = e => { if (e.key === 'Enter') doInvJoin(); };
  $('#invHome').onclick = () => { location.href = '/'; };
  // Auto-rejoin seamlessly if this tab was already inside this room (e.g. accidental refresh)
  try {
    const savedRoom = sessionStorage.getItem('gq_mp_room');
    const savedPid = sessionStorage.getItem('gq_mp_pid');
    if (savedRoom === inviteRoom && savedPid) {
      api(`/api/rooms/${inviteRoom}?playerId=${savedPid}`).then(j => {
        if (j && j.room) {
          inv.hidden = true;
          enter({ code: inviteRoom, playerId: savedPid, room: j.room });
          toast('已自動返到原本房間繼續玩 🎉');
        }
      }).catch(() => {});
    }
  } catch {}
}

(async () => {
  try {
    const [stRes, amRes] = await Promise.all([
      api('/api/stats'),
      api('/api/artist-mode/artists').catch(() => null),
    ]);
    stats = stRes;
    if (amRes && amRes.groups) {
      artistModeData = amRes;
      if (S.play === 'artist_focus') ensureFocusArtist(S);
    }
    $('#totalBadge').textContent = `${stats.total} 首 · Apple / Deezer / QQ`;
    $('#sourceNote').textContent = stats.fallbackNote || '';
    const curLangs = getSelectedLangs(S);
    const cols = getUnionCollections(curLangs);
    if (S.collection !== 'all' && !cols.includes(S.collection)) S.collection = 'all';
    const avail = getUnionGenres(curLangs);
    if (avail && S.genre !== 'all' && S.genre !== 'tophits' && !avail.includes(S.genre)) S.genre = 'all';
  } catch {}
  renderSettings();
  loadLB();
})();

// Room state
let code = null, playerId = null, room = null, poll = null;
let soloMode = null; // non-null when playing true roomless solo mode
let removed = new Set(), playedRound = -1, clipTimer = null, clipStartedAt = 0, clipDurationMs = 0;
let countdownTimer = null, autoPlayedCountdownRound = -1, autoPlayAttemptedRound = -1;
let audioUnlocked = false;

function unlockAudio() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      const ctx = new Ctx();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    }
    // Only do a silent unlock tap when nothing is loaded/playing yet, and never restore stale muted state
    if (!playInFlight && !audio.src) {
      audio.muted = true;
      const p = audio.play();
      if (p && p.then) {
        p.then(() => {
          if (!playInFlight) audio.pause();
          audio.muted = muted;
          audio.volume = vol;
        }).catch(() => {
          audio.muted = muted;
          audio.volume = vol;
        });
      } else {
        audio.muted = muted;
        audio.volume = vol;
      }
    }
  } catch {}
}
document.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
document.addEventListener('click', unlockAudio, { once: true, passive: true });

// ---- True Roomless Solo Engine (100% client-side gameplay, zero polling) ----
function clientId() {
  try {
    let id = localStorage.getItem('gq_cid');
    if (!id || !/^[a-z0-9]{8,32}$/.test(id)) {
      id = (Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 20);
      localStorage.setItem('gq_cid', id);
    }
    return id;
  } catch { return ''; }
}
function soloPrefetchUpcoming() {
  if (!soloMode || !room) return;
  for (let offset = 1; offset <= 2; offset++) {
    const idx = room.current + offset;
    const rd = soloMode.rounds[idx];
    if (!rd || rd.preview || rd._fetching) continue;
    rd._fetching = true;
    api('/api/solo/preview', { songId: rd.songId }).then(j => {
      if (j && j.preview && j.preview.url) {
        rd.preview = j.preview;
        if (idx === room.current + 1) preloadNextSong(j.preview.url);
      }
    }).catch(() => {}).finally(() => { rd._fetching = false; });
  }
  const nxt = soloMode.rounds[room.current + 1];
  if (nxt && nxt.preview && nxt.preview.url) preloadNextSong(nxt.preview.url);
}

function soloSyncRoundView() {
  if (!soloMode || !room) return;
  const rd = soloMode.rounds[room.current];
  const me = room.players[0];
  const isReveal = rd.phase === 'reveal' || room.phase === 'finished';
  room.total = soloMode.rounds.length;
  room.round = {
    phase: rd.phase,
    startedAt: rd.startedAt || 0,
    countdownUntil: rd.countdownUntil || 0,
    deadline: rd.deadline || 0,
    revealUntil: rd.revealUntil || 0,
    isFinal: !!rd.isFinal,
    buzzWinner: isReveal ? (rd.buzzWinner || null) : null,
    options: rd.options.map(o => ({ label: o.label })),
    correctIdx: isReveal ? rd.options.findIndex(o => o.isCorrect) : null,
    preview: rd.preview || null,
    nextPreviewUrl: (soloMode.rounds[room.current + 1] && soloMode.rounds[room.current + 1].preview)
      ? soloMode.rounds[room.current + 1].preview.url
      : null,
    myAnswer: rd.myAnswer || null,
    myExtends: rd.myExtends || 0,
    tools: me.tools,
    song: isReveal ? rd.song : null,
    settlement: isReveal ? [{
      playerId: me.id,
      name: me.name,
      totalScore: me.score,
      buzzWins: me.buzzWins || 0,
      ...(rd.myAnswer || { choice: null, choiceLabel: null, correct: false, wonBuzz: false, ms: null, points: 0, breakdown: null, streak: 0 }),
    }] : null,
  };
}

function updateCloudStatusUI() {
  const el = $('#cloudUploadStatus');
  if (!el || !soloMode) return;
  const st = soloMode.uploadStatus;
  if (st === 'uploading') el.textContent = '☁️ 正在上傳分數到雲端排行榜…';
  else if (st === 'ok') el.textContent = '☁️ 分數已上傳雲端排行榜';
  else if (st === 'fail') el.textContent = '⚠️ 暫時未能上傳雲端，已保留本機結算';
  else el.textContent = '';
}

function soloSubmitScore() {
  if (!soloMode || soloMode.scoreSubmitted || !room) return Promise.resolve();
  const me = room.players[0];
  if (!me || me.answered <= 0) return Promise.resolve();
  soloMode.scoreSubmitted = true;
  soloMode.uploadStatus = 'uploading';
  updateCloudStatusUI();
  const payload = {
    name: me.name,
    score: me.score,
    correct: me.correct,
    answered: me.answered,
    bestStreak: me.bestStreak,
    mode: room.settings.mode,
    language: getSelectedLangs(room.settings).length > 1 ? 'mix' : getSelectedLangs(room.settings)[0],
  };
  const sendScore = () => fetch('/api/solo/score', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  }).then(r => {
    if (!r.ok) throw new Error('upload failed');
    return r.json().catch(() => ({}));
  });
  return sendScore()
    .catch(() => new Promise(r => setTimeout(r, 1000)).then(sendScore))
    .then(j => {
      if (soloMode) soloMode.uploadStatus = (j && j.saved !== false) ? 'ok' : 'fail';
      updateCloudStatusUI();
    })
    .catch(() => {
      if (soloMode) soloMode.uploadStatus = 'fail';
      updateCloudStatusUI();
    });
}

function soloReveal() {
  if (!soloMode || !room) return;
  const rd = soloMode.rounds[room.current];
  if (!rd || rd.phase === 'reveal') return;
  rd.phase = 'reveal';
  rd.revealUntil = Date.now() + 10000; // 2s pause + 8s reveal clip
  const me = room.players[0];
  if (!rd.myAnswer) {
    rd.myAnswer = { choice: null, choiceLabel: null, correct: false, ms: null, points: 0, breakdown: null, streak: 0 };
    if (room.settings.mode === 'survival' && me.alive) {
      me.lives--;
      if (me.lives <= 0) me.alive = false;
    }
  } else if (!rd.myAnswer.correct && room.settings.mode === 'survival' && me.alive) {
    me.lives--;
    if (me.lives <= 0) me.alive = false;
  }
  room.history.push({
    song: { title: rd.song.title, artist: rd.song.artist, year: rd.song.year },
    results: [{ name: me.name, ...rd.myAnswer }],
    anyCorrect: !!rd.myAnswer.correct,
  });
  soloSyncRoundView();
}

function soloFinish() {
  if (!soloMode || !room || room.phase === 'finished') return;
  room.phase = 'finished';
  soloSubmitScore();
  soloSyncRoundView();
}

function soloAdvance(manual = false) {
  if (!soloMode || !room) return;
  const rd = soloMode.rounds[room.current];
  if (rd && rd.phase !== 'reveal') return;
  const me = room.players[0];
  if (room.current + 1 >= soloMode.rounds.length || (room.settings.mode === 'survival' && !me.alive)) {
    return soloFinish();
  }
  if (room.settings.mode === 'challenge' && (room.current + 1) % 5 === 0) {
    const stageCorrect = room.history.slice(-5).reduce((a, h) => a + (h.anyCorrect ? 1 : 0), 0);
    if (stageCorrect < 3) return soloFinish();
  }
  room.current++;
  const nextRd = soloMode.rounds[room.current];
  if (nextRd) nextRd.countdownUntil = manual ? Date.now() + 1500 : 0;
  clearTimeout(countdownTimer);
  clearTimeout(revealPlayTimer);
  removed = new Set();
  stopClip();
  autoPlayAttemptedRound = -1;
  autoPlayedCountdownRound = -1;
  prefetchingRounds.delete(room.current);
  autoSwapTries.delete(room.current);
  soloSyncRoundView();
  soloPrefetchUpcoming();
}

function showStartLoader(preloadFn, minMs = 3000, maxMs = 4500) {
  const existing = document.querySelector('.start-loader');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.className = 'start-loader';
  el.innerHTML = `
    <div class="start-loader-card">
      <div class="start-loader-disc" aria-hidden="true"></div>
      <div class="start-loader-title">正在加載曲庫</div>
      <div class="start-loader-sub" id="slSub">正在為你準備題目…</div>
      <div class="start-loader-pct" id="slPct">0%</div>
      <div class="start-loader-bar"><div class="start-loader-fill" id="slFill"></div></div>
    </div>`;
  document.body.appendChild(el);
  const fill = el.querySelector('#slFill');
  const pctEl = el.querySelector('#slPct');
  const subEl = el.querySelector('#slSub');

  let taskDone = false;
  let taskErr = null;
  const taskPromise = Promise.resolve()
    .then(() => preloadFn && preloadFn())
    .catch(err => { taskErr = err; })
    .finally(() => { taskDone = true; });

  const start = performance.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      const elapsed = performance.now() - start;
      const basePct = Math.min(92, (elapsed / minMs) * 92);
      const displayPct = Math.min(taskDone ? 99 : 92, Math.max(0, Math.round(
        taskDone && elapsed < minMs ? basePct : (elapsed >= minMs && !taskDone ? 92 + Math.min(6, ((elapsed - minMs) / 1500) * 6) : basePct)
      )));
      if (fill) fill.style.width = `${displayPct}%`;
      if (pctEl) pctEl.textContent = `${displayPct}%`;
      if (subEl) {
        if (displayPct < 35) subEl.textContent = '正在為你篩選題庫及選項…';
        else if (displayPct < 75) subEl.textContent = '正在連接試聽音源 API…';
        else subEl.textContent = '緩衝首歌曲軌中，就快開始！';
      }

      const timedOut = elapsed >= maxMs;
      if ((elapsed >= minMs && taskDone) || timedOut) {
        if (fill) fill.style.width = '100%';
        if (pctEl) pctEl.textContent = '100%';
        if (subEl) subEl.textContent = '準備完成！';
        setTimeout(() => {
          el.classList.add('is-leaving');
          setTimeout(() => {
            el.remove();
            if (taskErr) reject(taskErr);
            else resolve();
          }, 220);
        }, 120);
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

async function preloadFirstRound() {
  for (let tries = 0; tries < 3; tries++) {
    if (!room || !room.round) return;
    try {
      const pv = await fetchRoundPreview(0);
      if (pv && pv.url && room && room.round) {
        room.round.preview = pv;
        if (!playInFlight && audio.src !== pv.url) {
          audio.src = pv.url;
          audio.load();
        }
        if (soloMode) soloPrefetchUpcoming();
        return;
      }
    } catch {
      if (soloMode && room && room.current === 0) {
        prefetchingRounds.delete(0);
        previewPromises.delete(0);
        try { await soloAct('swap'); } catch { return; }
      } else {
        return;
      }
    }
  }
}

function startSoloLocal(data, deferStart = false) {
  soloMode = {
    rounds: data.rounds.map(rd => ({
      ...rd,
      phase: 'waiting',
      startedAt: 0,
      deadline: 0,
      revealUntil: 0,
      myAnswer: null,
      myExtends: 0,
      toolsUsed: [],
    })),
    fallbackNote: data.fallbackNote || '',
    scoreSubmitted: false,
  };
  code = 'SOLO';
  playerId = 'solo';
  room = {
    code: 'SOLO',
    solo: true,
    phase: 'playing',
    hostId: 'solo',
    settings: data.settings,
    players: [{
      id: 'solo', name: data.name || '玩家', ready: true, score: 0, buzzWins: 0, lives: 3, alive: true,
      streak: 0, bestStreak: 0, correct: 0, answered: 0, totalMs: 0,
      tools: { fifty: 1, extra: 1, double: 1 }, isHost: true,
    }],
    current: 0,
    total: soloMode.rounds.length,
    round: null,
    history: [],
    fallbackNote: soloMode.fallbackNote,
  };
  soloSyncRoundView();
  resetAudioFlow();
  soloPrefetchUpcoming();
  if (deferStart) return;
  $('#home').hidden = true; $('#invite').hidden = true; $('#room').hidden = false;
  history.replaceState(null, '', '/');
  renderRoom();
  clearInterval(poll);
  poll = setInterval(soloTick, 250);
}

function soloTick() {
  if (!soloMode || !room || room.phase !== 'playing') return;
  const rd = soloMode.rounds[room.current];
  if (!rd) return;
  if (rd.phase === 'playing' && Date.now() >= rd.deadline) {
    soloReveal();
    renderRoom();
    return;
  }
  if (rd.phase === 'reveal' && Date.now() >= rd.revealUntil) {
    soloAdvance();
    renderRoom();
    return;
  }
  updateLiveGameHUD();
}

async function soloAct(action, extra = {}) {
  if (!soloMode || !room) return null;
  const rd = soloMode.rounds[room.current];
  const me = room.players[0];

  if (action === 'begin') {
    if (rd && rd.phase === 'waiting') {
      rd.phase = 'playing';
      rd.countdownUntil = 0;
      rd.startedAt = Date.now();
      const clip = room.settings.clipSeconds * 1000;
      const stage = room.settings.mode === 'challenge' ? Math.floor(room.current / 5) : 0;
      rd.deadline = rd.startedAt + Math.max(clip, room.settings.seconds * 1000 - stage * 3000);
      soloSyncRoundView();
      soloPrefetchUpcoming();
    }
    renderRoom();
    return { room };
  }
  if (action === 'extend') {
    if (!rd || rd.phase !== 'playing') throw new Error('未播放');
    rd.myExtends = (rd.myExtends || 0) + 1;
    soloSyncRoundView();
    renderRoom();
    return { extendsUsed: rd.myExtends, room };
  }
  if (action === 'answer') {
    if (!rd || rd.phase !== 'playing') throw new Error('未播放，唔可以作答');
    if (rd.myAnswer) throw new Error('已經答咗');
    const choice = +extra.choice;
    const opt = rd.options[choice];
    if (!opt) throw new Error('選項唔啱');
    const correct = !!opt.isCorrect;
    const ms = Math.max(0, Date.now() - rd.startedAt);
    const stage = room.settings.mode === 'challenge' ? Math.floor(room.current / 5) : 0;
    const mult = [1, 1.5, 2][stage] || 1;
    const isBuzzer = room.settings.mode === 'buzzer';
    let breakdown = null, points = 0, wonBuzz = false;
    if (correct) {
      me.streak++;
      me.bestStreak = Math.max(me.bestStreak, me.streak);
      me.correct++;
      if (isBuzzer) {
        wonBuzz = true;
        me.buzzWins = (me.buzzWins || 0) + 1;
        rd.buzzWinner = { id: me.id, name: me.name, ms };
        const streakCap = Math.min(me.streak, 3);
        const base = 100;
        const streakBonus = (streakCap - 1) * 20;
        points = base + streakBonus; // 100 -> 120 -> 140 (cap at 3)
        breakdown = { base, speed: 0, streakBonus, firstBonus: 0, mult: 1, double: 1, isFinal: false, discount: 1, buzzStreak: me.streak, buzzStreakCap: streakCap };
      } else {
        const base = 100;
        const speed = Math.max(0, Math.round(100 * (1 - ms / Math.max(1000, rd.deadline - rd.startedAt))));
        const streakBonus = Math.min(50, (me.streak - 1) * 10);
        const dbl = (rd.toolsUsed.includes('double') ? 2 : 1) * (rd.isFinal ? 2 : 1);
        const extCount = rd.myExtends || 0;
        const extDiscount = extCount === 0 ? 1 : extCount === 1 ? 0.6 : 0.35;
        const discount = (rd.toolsUsed.includes('fifty') ? 0.8 : 1) * extDiscount;
        points = Math.round((base + speed + streakBonus) * mult * dbl * discount);
        breakdown = { base, speed, streakBonus, firstBonus: 0, mult, double: dbl, isFinal: !!rd.isFinal, discount: Number(discount.toFixed(2)) };
      }
    } else {
      me.streak = 0;
    }
    me.answered++;
    me.totalMs += ms;
    me.score += points;
    rd.myAnswer = { choice, choiceLabel: opt.label, correct, wonBuzz, ms, points, breakdown, streak: me.streak };
    soloReveal();
    renderRoom();
    return { room };
  }
  if (action === 'tool') {
    if (room.settings.mode !== 'survival') throw new Error('道具只限生存模式');
    if (!rd || rd.phase !== 'playing') throw new Error('播放後先用得道具');
    const t = extra.tool;
    if (!['fifty', 'extra', 'double'].includes(t)) throw new Error('未知道具');
    if (!me.tools[t]) throw new Error('道具用晒');
    me.tools[t]--;
    if (!rd.toolsUsed.includes(t)) rd.toolsUsed.push(t);
    let rem = [];
    if (t === 'fifty') {
      const wrong = rd.options.map((o, i) => i).filter(i => !rd.options[i].isCorrect);
      rem = wrong.sort(() => Math.random() - 0.5).slice(0, Math.floor(wrong.length / 2));
    }
    if (t === 'extra') rd.deadline += 5000;
    soloSyncRoundView();
    renderRoom();
    return { removed: rem, room };
  }
  if (action === 'skip') {
    if (!rd || rd.phase === 'reveal') return { room };
    soloReveal();
    renderRoom();
    return { room };
  }
  if (action === 'swap') {
    if (!rd || rd.phase === 'reveal' || rd.myAnswer) throw new Error('已經開估，唔可以換');
    const excludeIds = soloMode.rounds.map(x => x.songId);
    const j = await api('/api/solo/swap', { settings: room.settings, excludeIds, cid: clientId() });
    if (!soloMode || !room || soloMode.rounds[room.current] !== rd || rd.phase === 'reveal' || rd.myAnswer) return { room };
    if (j && j.round) {
      soloMode.rounds[room.current] = {
        ...j.round,
        index: room.current,
        isFinal: rd.isFinal,
        phase: 'waiting',
        startedAt: 0,
        deadline: 0,
        revealUntil: 0,
        myAnswer: null,
        myExtends: 0,
        toolsUsed: [],
      };
      removed = new Set();
      stopClip();
      autoPlayAttemptedRound = -1;
      autoPlayedCountdownRound = -1;
      previewPromises.delete(room.current);
      prefetchingRounds.delete(room.current);
      soloSyncRoundView();
      renderRoom();
    }
    return { room };
  }
  if (action === 'advance') {
    soloAdvance(!!extra.manual);
    renderRoom();
    return { room };
  }
  if (action === 'quit' || action === 'leave') {
    if (extra.record) await Promise.race([soloSubmitScore(), new Promise(r => setTimeout(r, 1500))]);
    forceExitToHome();
    return { left: true };
  }
  return { room };
}

let lastLobbySig = '';
function lobbySig(rm) {
  if (!rm || rm.phase !== 'lobby') return '';
  return JSON.stringify({
    hostId: rm.hostId,
    settings: rm.settings,
    players: (rm.players || []).map(p => [p.id, p.name, !!p.ready, !!p.isHost]),
  });
}

async function enter(j) {
  soloMode = null;
  code = j.code; playerId = j.playerId; room = j.room;
  try {
    if (!room.solo) {
      sessionStorage.setItem('gq_mp_room', code);
      sessionStorage.setItem('gq_mp_pid', playerId);
    }
  } catch {}
  lastLobbySig = lobbySig(room);
  $('#home').hidden = true; $('#invite').hidden = true; $('#room').hidden = false;
  history.replaceState(null, '', room.solo ? '/' : `/?room=${code}`);
  renderRoom();
  clearInterval(poll);
  poll = setInterval(refresh, 1000);
}

let pollErrors = 0;
async function refresh() {
  if (!code || soloMode) return;
  try {
    const j = await api(`/api/rooms/${code}?playerId=${playerId}`);
    pollErrors = 0;
    const before = room && room.current;
    const beforePhase = room && room.round && room.round.phase;
    const beforeOptsSig = room && room.round && room.round.options ? room.round.options.map(o => o.label).join('|') : '';
    room = j.room;
    const afterOptsSig = room && room.round && room.round.options ? room.round.options.map(o => o.label).join('|') : '';
    const sameRoundSwapped = before === room.current && beforeOptsSig && afterOptsSig && beforeOptsSig !== afterOptsSig;
    if (room.round && room.round.nextPreviewUrl) preloadNextSong(room.round.nextPreviewUrl);
    if (before !== room.current || sameRoundSwapped) {
      removed = new Set();
      stopClip();
      autoPlayAttemptedRound = -1;
      autoPlayedCountdownRound = -1;
      prefetchingRounds.delete(room.current);
      previewPromises.delete(room.current);
      if (before !== room.current) autoSwapTries.delete(room.current);
    }
    if (room.phase === 'lobby' && $('#room .mp-lobby')) {
      // Only skip re-render while host is actively using a <select> or <input> slider
      const ae = document.activeElement;
      if (ae && ae.closest('#hostSettings') && (ae.tagName === 'SELECT' || ae.tagName === 'INPUT')) return;
      const sig = lobbySig(room);
      if (sig === lastLobbySig) return;
      lastLobbySig = sig;
      renderRoom();
      return;
    }
    lastLobbySig = '';
    if (sameRoundSwapped || beforePhase !== (room.round && room.round.phase) || room.phase !== 'playing' || !$('#room .game-wrap')) {
      renderRoom();
    } else {
      updateLiveGameHUD();
    }
  } catch (e) {
    if (e && /房間唔存在|房間不存在|404/.test(String(e.message || ''))) {
      handleRoomLost();
    } else {
      pollErrors++;
      if (pollErrors >= 12) {
        clearInterval(poll);
        toast('連線中斷，請重新整理或重開房間');
      }
    }
  }
}

let roomLostShown = false;
function handleRoomLost() {
  if (roomLostShown) return;
  roomLostShown = true;
  clearInterval(poll);
  resetAudioFlow();
  document.body.classList.remove('in-game');
  toast('伺服器啱啱更新咗或連線中斷，請重新開局 🙏');
  const el = $('#room');
  if (el) {
    el.hidden = false;
    el.innerHTML = `
      <div class="card invite-card">
        <div class="side-label">連線已重設</div>
        <h2 style="margin:8px 0">房間已過期或伺服器啱啱更新</h2>
        <p class="muted small">剛才伺服器進行更新重啟，所以舊圍爐房暫時被重設。唔好意思，撳下面即可重新開始！</p>
        <button class="btn-primary big" id="lostBackHome">返回主選單</button>
      </div>`;
    const btn = $('#lostBackHome');
    if (btn) btn.onclick = forceExitToHome;
  }
}

function stopClip() {
  playGen++;
  playInFlight = false;
  clearTimeout(clipTimer);
  clipDurationMs = 0;
  audio.pause();
}

$('#solo').onclick = async () => {
  unlockAudio();
  if (friendSelected) {
    const nm = $('#name');
    if (!nm.value.trim()) { nm.focus(); return toast('多人一定要填暱稱'); }
    try { resetAudioFlow(); enter(await api('/api/rooms', { name: nm.value.trim(), settings: S, cid: clientId() })); } catch (e) { toast(e.message); }
    return;
  }
  try {
    await showStartLoader(async () => {
      const j = await api('/api/solo/start', { name: $('#name').value, settings: S, cid: clientId() });
      startSoloLocal(j, true);
      await preloadFirstRound();
    }, 3000, 4500);
    if (soloMode && room) {
      const rd0 = soloMode.rounds[0];
      if (rd0) rd0.countdownUntil = Date.now() + 1500;
      soloSyncRoundView();
      $('#home').hidden = true; $('#invite').hidden = true; $('#room').hidden = false;
      history.replaceState(null, '', '/');
      renderRoom();
      clearInterval(poll);
      poll = setInterval(soloTick, 250);
    }
  } catch (e) { toast(e.message); }
};
let roomActionBusy = false;
$('#create').onclick = async () => {
  if (roomActionBusy) return;
  const name = $('#name').value.trim();
  if (!name) return toast('多人一定要填名');
  roomActionBusy = true;
  const btn = $('#create'); if (btn) btn.disabled = true;
  try { enter(await api('/api/rooms', { name, settings: S, cid: clientId() })); } catch (e) { toast(e.message); }
  finally { roomActionBusy = false; if (btn) btn.disabled = false; }
};
$('#join').onclick = async () => {
  if (roomActionBusy) return;
  const name = $('#name').value.trim();
  if (!name) return toast('多人一定要填名');
  const jc = $('#joinCode').value.trim();
  if (!/^\d{4}$/.test(jc)) return toast('請輸入 4 位房間碼');
  roomActionBusy = true;
  const btn = $('#join'); if (btn) btn.disabled = true;
  try {
    const j = await api(`/api/rooms/${jc}/join`, { name, cid: clientId() });
    enter(j);
    if (j.rejoined) toast('已重新加入原位繼續遊戲 🎉');
    else if (j.joinedMidGame) toast('已中途加入遊戲，一齊玩啦！');
  } catch (e) { toast(e.message); }
  finally { roomActionBusy = false; if (btn) btn.disabled = false; }
};

async function act(action, extra = {}) {
  if (soloMode) return soloAct(action, extra);
  try {
    const j = await api(`/api/rooms/${code}/${action}`, { playerId, ...extra });
    if (j.room) room = j.room;
    if (j.left) { forceExitToHome(); return j; }
    lastLobbySig = lobbySig(room);
    renderRoom();
    return j;
  } catch (e) {
    if (e && /房間唔存在|房間不存在|404/.test(String(e.message || ''))) {
      handleRoomLost();
      return null;
    }
    throw e;
  }
}

function forceExitToHome() {
  clearInterval(poll);
  resetAudioFlow();
  try { sessionStorage.removeItem('gq_mp_room'); sessionStorage.removeItem('gq_mp_pid'); } catch {}
  roomLostShown = false;
  soloMode = null;
  code = null;
  playerId = null;
  room = null;
  location.href = '/';
}

async function leaveRoomSafely(action = 'leave', extra = {}) {
  if (soloMode) {
    if (extra.record) await Promise.race([soloSubmitScore(), new Promise(r => setTimeout(r, 1500))]);
    forceExitToHome();
    return;
  }
  clearInterval(poll);
  resetAudioFlow();
  document.body.classList.remove('in-game');
  try {
    if (code && playerId) {
      await Promise.race([
        api(`/api/rooms/${code}/${action}`, { playerId, ...extra }),
        new Promise(resolve => setTimeout(resolve, 2000)),
      ]);
    }
  } catch {}
  forceExitToHome();
}

const PRAISE = s => s >= 8 ? '大癲' : s >= 6 ? '橄欖firm' : s >= 4 ? 'Legendary' : s >= 3 ? 'Godlike' : s >= 2 ? 'Excellent' : '';

function renderHostSettingsHTML(st) {
  const curLangs = getSelectedLangs(st);
  const allSel = curLangs.length >= ALL_LANG_KEYS.length;
  const cols = getUnionCollections(curLangs);
  const YEAR_PRESETS = [
    ['全部', 1990, 2026],
    ['1990s', 1990, 1999],
    ['2000s', 2000, 2009],
    ['2010s', 2010, 2019],
    ['2020s', 2020, 2026],
  ];
  const isAF = st.play === 'artist_focus';
  const afGroup = VALID_FOCUS_GROUPS.has(st.focusGroup) ? st.focusGroup : 'zh_yue';
  const afList = getArtistList(afGroup);
  return `
    <div id="hostSettings" class="mp-settings-stack">
      <section class="layer-card layer-2">
        <div class="l2-head">
          <div class="step-head md"><span class="step-num">02</span><span>出題範圍</span></div>
          <div id="mpCount" class="count-pill">— 首</div>
        </div>
        ${isAF ? `
          <p class="muted tiny" style="margin:0 0 8px">🎤 歌手專場：無難度分級，從指定歌手專屬曲庫（1–250 首，中文合併粵＋華）隨機出題。</p>
          <div class="lang-bar">
            ${Object.entries(ARTIST_GROUP_LABELS).map(([k, v]) => {
              const cnt = getArtistList(k).length;
              return `<button type="button" data-hs-af-group="${k}" class="${afGroup === k ? 'sel' : ''}"><span>${v}${cnt ? ` (${cnt})` : ''}</span></button>`;
            }).join('')}
          </div>
          <div class="sub-field" style="margin-top:12px">
            <h3>指定歌手</h3>
            <select data-hs="focusArtist">
              ${afList.map(a => `<option value="${esc(a.artist)}" ${st.focusArtist === a.artist ? 'selected' : ''}>${esc(a.artist)}（${a.count} 首）</option>`).join('')}
            </select>
          </div>
          <div class="sub-field" style="margin-top:14px">
            <h3>模式</h3>
            <div class="seg-row">
              ${[['classic', '經典模式'], ['buzzer', '⚡ 搶答模式']].map(([k, v]) =>
                `<button type="button" data-hs-btn="mode" data-v="${k}" class="${st.mode === k ? 'sel' : ''}"><span>${v}</span></button>`
              ).join('')}
            </div>
          </div>
        ` : `
          <div class="lang-bar">
            ${Object.entries(LANG_LABELS).map(([k, v]) =>
              `<button type="button" data-hs-lang="${k}" class="${curLangs.includes(k) ? 'sel' : ''}"><span>${v}</span></button>`
            ).join('')}
            <button type="button" data-hs-lang-all="1" class="${allSel ? 'sel' : ''}"><span>全選</span></button>
          </div>
          <div class="sub-field" style="margin-top:14px">
            <h3>模式</h3>
            <div class="seg-row">
              ${[['classic', '經典模式'], ['buzzer', '⚡ 搶答模式']].map(([k, v]) =>
                `<button type="button" data-hs-btn="mode" data-v="${k}" class="${st.mode === k ? 'sel' : ''}"><span>${v}</span></button>`
              ).join('')}
            </div>
          </div>
          <div class="two-col" style="margin-top:14px;gap:16px">
            <div class="sub-field">
              <h3>難度</h3>
              <div class="row">
                ${Object.entries(TIER_LABELS).map(([k, v]) =>
                  `<button type="button" data-hs-btn="tier" data-v="${k}" class="${String(st.tier) === k ? 'sel' : ''}"><span>${v}</span></button>`
                ).join('')}
              </div>
            </div>
            <div class="sub-field">
              <h3>年代範圍</h3>
              <div class="year-presets">
                ${YEAR_PRESETS.map(([lbl, a, b]) =>
                  `<button type="button" data-hs-yr="${a}-${b}" class="${st.yearFrom === a && st.yearTo === b ? 'sel' : ''}">${lbl}</button>`
                ).join('')}
              </div>
              <div id="mpYearLabel" class="year-label-big">${st.yearFrom} – ${st.yearTo} 年</div>
              <div class="dual-slider">
                <div class="dual-track"><div id="mpYearFill" class="dual-fill" style="left:${((st.yearFrom - 1990) / 36) * 100}%;width:${Math.max(0, ((st.yearTo - st.yearFrom) / 36) * 100)}%"></div></div>
                <input id="mpYearFrom" type="range" min="1990" max="2026" value="${st.yearFrom}" aria-label="開始年份">
                <input id="mpYearTo" type="range" min="1990" max="2026" value="${st.yearTo}" aria-label="結束年份">
              </div>
            </div>
          </div>
          <div class="sub-field" style="margin-top:14px">
            <h3>主題合集</h3>
            <select data-hs="collection">
              <option value="all" ${st.collection === 'all' ? 'selected' : ''}>全部合集</option>
              ${cols.map(c => `<option value="${esc(c)}" ${st.collection === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
          </div>
        `}
        <p id="mpWarn" class="warn" style="margin-top:8px"></p>
      </section>

      <section class="layer-card layer-3">
        <div class="step-head sm"><span class="step-num">03</span><span>答題設定</span></div>
        <div class="l3-grid" style="gap:14px">
          <div class="sub-field">
            <h3>玩法</h3>
            <div class="seg-row">
              ${Object.entries(PLAY_LABELS).map(([k, v]) =>
                `<button type="button" data-hs-btn="play" data-v="${k}" class="${st.play === k ? 'sel' : ''}"><span>${v}</span></button>`
              ).join('')}
            </div>
          </div>
          <div class="sub-field">
            <h3>題數</h3>
            <div class="seg-row">
              ${[5, 10, 15, 20].map(n =>
                `<button type="button" data-hs-btn="questions" data-v="${n}" class="${st.questions === n ? 'sel' : ''}"><span>${n}題</span></button>`
              ).join('')}
            </div>
          </div>
          <div class="sub-field">
            <h3>選項數</h3>
            <div class="seg-row">
              ${[4, 6, 8].map(n =>
                `<button type="button" data-hs-btn="options" data-v="${n}" class="${st.options === n ? 'sel' : ''}"><span>${n}個</span></button>`
              ).join('')}
            </div>
          </div>
          <div class="sub-field">
            <h3>每題秒數</h3>
            <div class="seg-row">
              ${[10, 15, 20, 30].map(n =>
                `<button type="button" data-hs-btn="seconds" data-v="${n}" class="${st.seconds === n ? 'sel' : ''}"><span>${n}秒</span></button>`
              ).join('')}
            </div>
          </div>
        </div>
        <div class="sub-field" style="margin-top:14px">
          <h3>片段長度</h3>
          <div class="seg-row">
            ${[3, 5, 8, 10, 15].map(n =>
              `<button type="button" data-hs-btn="clipSeconds" data-v="${n}" class="${st.clipSeconds === n ? 'sel' : ''}"><span>${n}秒</span></button>`
            ).join('')}
          </div>
        </div>
      </section>
    </div>`;
}

async function updateLobbyCount(st) {
  const el = $('#mpCount');
  const warn = $('#mpWarn');
  const stBtn = $('#start');
  if (!el || !st) return;
  try {
    const q = new URLSearchParams({ ...st, languages: getSelectedLangs(st).join(',') });
    const { count } = await api('/api/count?' + q);
    const need = st.questions;
    el.textContent = `共 ${count} 首`;
    el.classList.toggle('is-low', count < need);
    if (warn) warn.textContent = count < need ? `⚠️ 呢個範圍只得 ${count} 首，唔夠 ${need} 題，請放寬設定` : '';
    if (stBtn) stBtn.disabled = count < need;
  } catch {}
}

function updateLiveGameHUD() {
  if (!room || !room.round) return;
  const r = room.round;
  const statusEl = $('#gameStatus');
  if (r.phase === 'waiting' && r.countdownUntil > Date.now()) {
    const leftMs = r.countdownUntil - Date.now();
    const sec = Math.max(1, Math.ceil(leftMs / 1000));
    const dc = $('#disc .disc-center');
    if (dc && !r.song) dc.textContent = String(sec);
    if (statusEl) statusEl.textContent = room.solo ? `準備好！${(leftMs / 1000).toFixed(1)} 秒後開播` : `準備好！${sec} 秒後大家一齊開播`;
  } else if (r.phase === 'playing') {
    const remain = Math.max(0, (r.deadline - Date.now()) / 1000);
    const bar = $('#room .bar i');
    if (bar) bar.style.width = `${Math.min(100, (remain / room.settings.seconds) * 100)}%`;
    if (statusEl) statusEl.innerHTML = `<span class="eq"><i></i><i></i><i></i></span>剩 ${remain.toFixed(1)} 秒`;
  } else if (r.phase === 'reveal') {
    const leftSec = Math.max(0, Math.ceil((r.revealUntil - Date.now()) / 1000));
    const nx = $('#next');
    if (nx) nx.textContent = `下一首（${leftSec}）`;
    const nxc = $('#nextCountdown');
    if (nxc) nxc.textContent = `⏱ 自動進入下一首（${leftSec} 秒）`;
  }
  const ring = $('#ringFg');
  if (ring && clipDurationMs > 0) {
    const circ = 2 * Math.PI * 92;
    const p = Math.min(1, (Date.now() - clipStartedAt) / clipDurationMs);
    ring.style.strokeDashoffset = String(circ * (1 - p));
    if (p >= 1) ring.style.strokeDashoffset = String(circ);
  }
}

function renderRoom() {
  if (!room) return;
  document.body.classList.toggle('in-game', room.phase === 'playing');
  const el = $('#room');
  const me = room.players.find(p => p.id === playerId);
  const isHost = room.hostId === playerId;
  const helpWasOpen = Boolean($('#audioHelp') && $('#audioHelp').open);

  if (room.phase === 'lobby') {
    const inviteUrl = `${location.origin}/?room=${room.code}`;
    const shareText = `嚟一齊玩《無敵估歌仔》！房號 ${room.code}，撳連結即刻入場：`;
    const readyCount = room.players.filter(p => p.ready).length;
    const readyPct = room.players.length ? Math.round((readyCount / room.players.length) * 100) : 0;
    const st = room.settings;
    const genreLabel = (GENRES.find(([k]) => k === st.genre) || [st.genre, st.genre])[1];
    el.innerHTML = `
      <div class="mp-lobby">
        <div class="card mp-hero">
          <div class="mp-hero-top">
            <div class="mp-room-id">
              <div class="side-label" style="margin:0">多人圍爐房間</div>
              <div class="mp-code-row">
                <span class="code">${room.code}</span>
                <span class="mp-online-pill"><i class="mp-dot"></i>在線 ${room.players.length}/20</span>
              </div>
            </div>
            <div class="row">
              <button id="shareInvite" class="btn-primary">📤 分享俾朋友</button>
              <button id="copyInvite" class="btn-accent">🔗 複製連結</button>
              <button id="leave" class="btn-ghost">✕ 離開</button>
            </div>
          </div>
          <div class="mp-link-row">
            <input id="inviteLinkInput" type="text" readonly value="${esc(inviteUrl)}" aria-label="邀請連結">
          </div>
        </div>

        <div class="mp-workspace">
          <div class="card mp-players-card">
            <div class="mp-card-head">
              <div class="side-label" style="margin:0">👥 在線玩家（${room.players.length}/20）</div>
              <span class="mp-ready-stat">${readyCount}/${room.players.length} 已準備</span>
            </div>
            <div class="mp-ready-bar"><i style="width:${readyPct}%"></i></div>
            <div class="mp-player-list">
              ${room.players.map(p => {
                const initial = esc((p.name || '?').trim().charAt(0).toUpperCase());
                return `
                  <div class="mp-player ${p.ready ? 'is-ready' : ''} ${p.id === playerId ? 'is-me' : ''}">
                    <div class="mp-avatar ${p.isHost ? 'is-host' : ''}">${p.isHost ? '👑' : initial}<i class="mp-pdot"></i></div>
                    <div class="mp-pmeta">
                      <div class="mp-pname">
                        <span>${esc(p.name)}</span>
                        ${p.isHost ? '<span class="mp-badge is-host">房主</span>' : ''}
                        ${p.id === playerId ? '<span class="mp-badge is-me">你</span>' : ''}
                      </div>
                      <div class="mp-pstatus">${p.ready ? '在線 · 已準備就緒' : '在線 · 準備中'}</div>
                    </div>
                    <span class="mp-state-pill ${p.ready ? 'is-ready' : ''}">${p.ready ? '✅ 已準備' : '⏳ 未準備'}</span>
                  </div>`;
              }).join('')}
            </div>
            <div class="mp-actions">
              <button class="big" id="ready">${me.ready ? '取消準備' : '✅ 準備'}</button>
              ${isHost
                ? `<button class="btn-primary big" id="start">${room.players.length > 1 ? `▶ 開始圍爐 · ${room.players.length} 人` : '▶ 開始試玩（等朋友入房）'}</button>`
                : '<p class="muted small" style="text-align:center;margin:8px 0 0">等房主調整設定及按開始…</p>'}
            </div>
          </div>

          ${isHost ? renderHostSettingsHTML(st) : `
            <div class="card mp-settings-card">
              <div class="mp-card-head">
                <div class="side-label" style="margin:0">📋 本局設定（房主即時同步）</div>
                <span class="mp-count-pill">觀看模式</span>
              </div>
              <div class="mp-readonly-grid">
                <div><span>模式</span><strong>${esc(MODE_LABELS[st.mode] || st.mode)}</strong></div>
                <div><span>玩法</span><strong>${esc(PLAY_LABELS[st.play] || st.play)}</strong></div>
                <div><span>歌曲語言</span><strong>${esc(formatLangs(st))}</strong></div>
                <div><span>難度</span><strong>${esc(TIER_LABELS[st.tier] || st.tier)}</strong></div>
                <div><span>歌曲風格</span><strong>${esc(genreLabel)}</strong></div>
                <div><span>精選合集</span><strong>${esc(st.collection === 'all' ? '全部合集' : st.collection)}</strong></div>
                <div><span>發行年份</span><strong>${st.yearFrom} – ${st.yearTo} 年</strong></div>
                <div><span>題數 / 選項</span><strong>${st.mode === 'survival' ? '最多20題' : st.mode === 'challenge' ? '3關×5題' : st.questions + '題'} · ${st.options}選1</strong></div>
                <div><span>片段 / 秒數</span><strong>播 ${st.clipSeconds} 秒 · ${st.seconds} 秒/題</strong></div>
              </div>
              <div class="mp-sec" style="margin-top:12px">
                <div class="mp-sec-title">圍爐規則</div>
                <p class="muted small" style="margin:4px 0">• 每題開始前 3 秒同步倒數，大家一齊聽。</p>
                <p class="muted small" style="margin:4px 0">• 速度＋連擊加分，最快答啱額外 +50 分。</p>
                <p class="muted small" style="margin:4px 0">• 多人最後一題雙倍分！</p>
                <p class="muted small" style="margin:4px 0">• 聽長一點會有分數折扣（×0.6／×0.35）。</p>
              </div>
            </div>`}
        </div>
      </div>`;
    if (isHost) updateLobbyCount(room.settings);
    const linkInput = $('#inviteLinkInput');
    if (linkInput) linkInput.onclick = () => linkInput.select();
    $('#shareInvite').onclick = async () => {
      if (navigator.share) {
        try {
          await navigator.share({ title: '無敵估歌仔 · 多人圍爐', text: shareText, url: inviteUrl });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      try { await navigator.clipboard.writeText(`${shareText} ${inviteUrl}`); toast('已複製邀請訊息同連結，直接貼上就得！'); }
      catch { prompt('複製呢條連結俾朋友：', inviteUrl); }
    };
    $('#copyInvite').onclick = async () => {
      try { await navigator.clipboard.writeText(inviteUrl); toast('已複製邀請連結！'); }
      catch { prompt('複製呢條連結俾朋友：', inviteUrl); }
    };
    $('#ready').onclick = () => act('ready');
    $('#leave').onclick = () => leaveRoomSafely('leave');
    const stBtn = $('#start');
    if (stBtn) stBtn.onclick = async () => {
      unlockAudio();
      resetAudioFlow();
      try {
        await showStartLoader(async () => {
          await act('start');
          await preloadFirstRound();
        }, 3000, 4500);
        if (room && room.round && room.round.phase === 'waiting') {
          room.round.countdownUntil = Math.max(room.round.countdownUntil || 0, Date.now() + 1500);
          autoPlayedCountdownRound = -1;
          autoPlayAttemptedRound = -1;
        }
        if (room) renderRoom();
      } catch (e) { toast(e.message); }
    };
    if (isHost) {
      el.querySelectorAll('[data-hs]').forEach(sel => {
        sel.onchange = async () => {
          const k = sel.dataset.hs;
          const v = ['tier', 'questions', 'options', 'seconds', 'clipSeconds', 'yearFrom', 'yearTo'].includes(k) ? +sel.value : sel.value;
          const patch = { [k]: v };
          try { await act('settings', { settings: patch }); toast('已同步設定'); }
          catch (e) { toast(e.message); }
        };
      });
      el.querySelectorAll('[data-hs-btn]').forEach(btn => {
        btn.onclick = async () => {
          const k = btn.dataset.hsBtn;
          const raw = btn.dataset.v;
          const v = ['tier', 'questions', 'options', 'seconds', 'clipSeconds'].includes(k) ? +raw : raw;
          const patch = { [k]: v };
          if (k === 'play' && v === 'artist_focus') {
            const grp = VALID_FOCUS_GROUPS.has(room.settings.focusGroup) ? room.settings.focusGroup : 'zh_yue';
            const list = getArtistList(grp);
            patch.focusGroup = grp;
            if (!room.settings.focusArtist || !list.some(a => a.artist === room.settings.focusArtist)) {
              patch.focusArtist = list[0] ? list[0].artist : '';
            }
          }
          try { await act('settings', { settings: patch }); toast('已同步設定'); }
          catch (e) { toast(e.message); }
        };
      });
      el.querySelectorAll('[data-hs-af-group]').forEach(btn => {
        btn.onclick = async () => {
          const grp = btn.dataset.hsAfGroup;
          const list = getArtistList(grp);
          const nextArtist = list[0] ? list[0].artist : '';
          try { await act('settings', { settings: { focusGroup: grp, focusArtist: nextArtist } }); toast('已同步歌手專場語言'); }
          catch (e) { toast(e.message); }
        };
      });
      const syncLangs = async next => {
        const patch = { languages: next, language: next[0] };
        const uCols = getUnionCollections(next);
        if (room.settings.collection !== 'all' && !uCols.includes(room.settings.collection)) patch.collection = 'all';
        const uGen = getUnionGenres(next);
        if (uGen && room.settings.genre !== 'all' && room.settings.genre !== 'tophits' && !uGen.includes(room.settings.genre)) patch.genre = 'all';
        try { await act('settings', { settings: patch }); toast('已同步語言設定'); }
        catch (e) { toast(e.message); }
      };
      el.querySelectorAll('[data-hs-lang]').forEach(btn => {
        btn.onclick = () => {
          const k = btn.dataset.hsLang;
          const cur = getSelectedLangs(room.settings);
          if (cur.includes(k)) {
            if (cur.length <= 1) return toast('最少揀 1 種歌曲語言');
            syncLangs(cur.filter(x => x !== k));
          } else {
            syncLangs([...cur, k]);
          }
        };
      });
      const hsAll = el.querySelector('[data-hs-lang-all]');
      if (hsAll) hsAll.onclick = () => syncLangs([...ALL_LANG_KEYS]);
      el.querySelectorAll('[data-hs-yr]').forEach(btn => {
        btn.onclick = async () => {
          const [a, b] = btn.dataset.hsYr.split('-').map(Number);
          try { await act('settings', { settings: { yearFrom: a, yearTo: b } }); toast('已同步年份範圍'); }
          catch (e) { toast(e.message); }
        };
      });
      const mpYF = $('#mpYearFrom'), mpYT = $('#mpYearTo'), mpFill = $('#mpYearFill'), mpLbl = $('#mpYearLabel');
      const syncMpYearUI = () => {
        if (!mpYF || !mpYT) return;
        const a = Math.min(+mpYF.value, +mpYT.value);
        const b = Math.max(+mpYF.value, +mpYT.value);
        if (mpLbl) mpLbl.textContent = `${a} – ${b} 年`;
        if (mpFill) {
          const left = ((a - 1990) / 36) * 100;
          const right = ((b - 1990) / 36) * 100;
          mpFill.style.left = `${left}%`;
          mpFill.style.width = `${Math.max(0, right - left)}%`;
        }
        el.querySelectorAll('[data-hs-yr]').forEach(btn => {
          const [pa, pb] = btn.dataset.hsYr.split('-').map(Number);
          btn.classList.toggle('sel', a === pa && b === pb);
        });
      };
      if (mpYF && mpYT) {
        mpYF.oninput = () => { if (+mpYF.value > +mpYT.value) mpYF.value = mpYT.value; syncMpYearUI(); };
        mpYT.oninput = () => { if (+mpYT.value < +mpYF.value) mpYT.value = mpYF.value; syncMpYearUI(); };
        const commitMpYears = async () => {
          const a = Math.min(+mpYF.value, +mpYT.value);
          const b = Math.max(+mpYF.value, +mpYT.value);
          try { await act('settings', { settings: { yearFrom: a, yearTo: b } }); toast('已同步年份範圍'); }
          catch (e) { toast(e.message); }
        };
        mpYF.onchange = commitMpYears;
        mpYT.onchange = commitMpYears;
      }
    }
    return;
  }

  const isBuzzer = room.settings.mode === 'buzzer';
  const sortPlayers = (a, b) => isBuzzer
    ? (b.score - a.score || (b.buzzWins || 0) - (a.buzzWins || 0) || ((a.answered ? a.totalMs / a.answered : Infinity) - (b.answered ? b.totalMs / b.answered : Infinity)) || (b.correct - a.correct))
    : (b.score - a.score);

  if (room.phase === 'finished') {
    stopClip();
    el.innerHTML = `
      <div class="card" style="max-width:760px;margin:0 auto">
        <div class="side-label">🏆 最終結算${isBuzzer ? ' · ⚡ 搶答模式' : ''}</div>
        ${room.solo ? '<p id="cloudUploadStatus" class="muted tiny" style="margin:6px 0 8px"></p>' : ''}
        <table>
          <tr><th>排名</th><th>玩家</th><th>稱號</th><th>總分</th>${isBuzzer ? '<th>搶答</th>' : ''}<th>答對</th><th>最佳連擊</th><th>平均用時</th></tr>
          ${[...room.players].sort(sortPlayers).map((p, idx) => `
            <tr>
              <td>${idx + 1}</td>
              <td>${esc(p.name)}</td>
              <td>${p.correct >= 8 ? '金曲之王' : p.correct >= 5 ? '耳熟能詳' : p.correct >= 3 ? '有啲料' : '再接再厲'}</td>
              <td><strong>${p.score}</strong></td>
              ${isBuzzer ? `<td>${p.buzzWins || 0} 題</td>` : ''}
              <td>${p.correct}/${p.answered}</td>
              <td>${p.bestStreak}</td>
              <td>${p.answered ? (p.totalMs / p.answered / 1000).toFixed(1) + '秒' : '-'}</td>
            </tr>`).join('')}
        </table>
        <h3 style="margin-top:16px;font-size:14px;color:var(--gold)">逐題回顧</h3>
        ${room.history.map((h, i) => `<p class="small" style="margin:5px 0">${i + 1}. ${h.results.some(x => x.correct) ? '✅' : '❌'} ${esc(h.song.title)} — ${esc(h.song.artist)}（${h.song.year}）</p>`).join('')}
        ${!room.solo ? `
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:14px">
            ${room.hostId === playerId
              ? `<button class="btn-primary big" id="backLobby">🔄 返原房再玩一局</button>`
              : `<p class="muted small" style="text-align:center;margin:4px 0">等待房主返回圍爐房…（留係度唔洗重開）</p>`}
            <button class="btn-ghost big" id="backHome">回主選單</button>
          </div>`
        : `<button class="btn-primary big" id="backHome">回主選單</button>`}
      </div>`;
    const bl = $('#backLobby');
    if (bl) bl.onclick = () => act('lobby').catch(e => toast(e.message));
    $('#backHome').onclick = () => {
      try { sessionStorage.removeItem('gq_mp_room'); sessionStorage.removeItem('gq_mp_pid'); } catch {}
      location.href = '/';
    };
    updateCloudStatusUI();
    return;
  }

  const r = room.round;
  const song = r.song;
  const remain = r.phase === 'playing' ? Math.max(0, (r.deadline - Date.now()) / 1000) : room.settings.seconds;
  const circ = 2 * Math.PI * 92;
  const extDisc = r.myExtends === 0 ? '×0.6' : '×0.35';
  const isCounting = r.phase === 'waiting' && r.countdownUntil > Date.now();
  const countSec = isCounting ? Math.max(1, Math.ceil((r.countdownUntil - Date.now()) / 1000)) : 0;
  const isReveal = r.phase === 'reveal';
  const myCorrect = isReveal && !!(r.myAnswer && r.myAnswer.correct);
  const myWrong = isReveal && !!(r.myAnswer && r.myAnswer.choice != null && !r.myAnswer.correct);
  const myTimeout = isReveal && (!r.myAnswer || r.myAnswer.choice == null);
  const iWonBuzz = isBuzzer && isReveal && !!(r.buzzWinner && r.buzzWinner.id === playerId);
  const outcomeCls = isBuzzer
    ? (iWonBuzz ? 'is-right' : myWrong ? 'is-wrong' : isReveal ? 'is-timeout' : '')
    : (myCorrect ? 'is-right' : myWrong ? 'is-wrong' : myTimeout ? 'is-timeout' : '');
  const statusHTML = isCounting
    ? (room.solo ? `準備好！${((r.countdownUntil - Date.now()) / 1000).toFixed(1)} 秒後開播` : `準備好！${countSec} 秒後大家一齊開播`)
    : r.phase === 'waiting' ? '自動開播中…（或撳黑膠）'
    : r.phase === 'playing' ? `<span class="eq"><i></i><i></i><i></i></span>剩 ${remain.toFixed(1)} 秒`
    : isBuzzer
      ? (r.buzzWinner
          ? (iWonBuzz
              ? `<span class="result-pill is-right">⚡ 你搶答成功！+${r.myAnswer.points} 分${me.streak >= 2 ? ` · 🔥 ${me.streak} 連搶${me.streak >= 3 ? '（上限）' : ''}` : ''}</span>`
              : `<span class="result-pill is-timeout">⚡ ${esc(r.buzzWinner.name)} 搶答成功！（${(r.buzzWinner.ms / 1000).toFixed(1)} 秒）</span>`)
          : `<span class="result-pill is-timeout">⏱ 無人搶中！</span>`)
    : myCorrect ? `<span class="result-pill is-right">✅ 答中！+${r.myAnswer.points} 分${me.streak >= 2 ? ` · 🔥 ${me.streak} 連擊` : ''}</span>`
    : myWrong ? `<span class="result-pill is-wrong">❌ 答錯咗…</span>`
    : `<span class="result-pill is-timeout">⏱ 時間到！</span>`;

  el.innerHTML = `
    <div class="game-wrap ${isReveal ? 'is-reveal ' + outcomeCls : ''}">
      <div class="game-hud">
        <button id="quit" class="btn-ghost">✕ 離開</button>
        ${!room.solo ? `<button id="hudRoomCode" class="btn-ghost" title="撳一下複製邀請連結">房 ${esc(room.code)}</button>` : ''}
        <span>第 <strong>${room.current + 1}/${room.total}</strong> 題</span>
        ${r.isFinal ? '<span class="final-badge">尾題雙倍</span>' : ''}
        <span>分數 <strong>${me.score}</strong></span>
        ${isBuzzer
          ? `<span>連搶 ${me.streak}${me.streak >= 3 ? '（上限）' : ''} · 搶中 ${me.buzzWins || 0}</span>`
          : `<span>連擊 ${me.streak} ${PRAISE(me.streak)}</span>`}
        ${room.settings.mode === 'survival' ? `<span class="hud-lives ${isReveal && (myWrong || myTimeout) ? 'life-lost' : ''}">❤️ ${me.lives}</span>` : ''}
      </div>
      <div class="bar"><i style="width:${r.phase === 'playing' ? Math.min(100, (remain / room.settings.seconds) * 100) : 100}%"></i></div>
      <div class="game-split">
        <div class="game-stage-col">
          <p id="gameStatus" class="muted small" style="text-align:center">${statusHTML}</p>

          <div class="disc-stage">
            <svg class="disc-ring" viewBox="0 0 196 196">
              <circle class="bg" cx="98" cy="98" r="92"></circle>
              <circle id="ringFg" class="fg" cx="98" cy="98" r="92" stroke-dasharray="${circ}" stroke-dashoffset="${circ}"></circle>
            </svg>
            <div class="disc ${r.phase === 'playing' ? 'spin' : ''}" id="disc">
              ${song && r.preview && r.preview.artwork ? `<img class="art-disc" src="${r.preview.artwork}" alt="">` : `<span class="disc-center">${isCounting ? countSec : '?'}</span>`}
            </div>
          </div>

          ${song ? `
            <div class="reveal-meta">
              <h2>《${esc(song.title)}》</h2>
              <p class="muted" style="margin:2px 0 6px">${esc(song.artist)}（${song.year}）</p>
              ${r.preview && r.preview.trackUrl ? `<a href="${esc(r.preview.trackUrl)}" target="_blank" rel="noopener">${esc(r.preview.platform)} 聽完整版 ↗</a>` : ''}
            </div>` : ''}

          <p class="muted tiny" style="text-align:center">
            ${r.preview ? `試聽來源：${esc(r.preview.platform)}` : '試聽來源：Apple Music / Deezer / QQ Music'} · 其他平台：後備
          </p>

          <div class="helper-row">
            <button id="replayBtn" class="btn-ghost">↺ 重播</button>
            ${r.phase === 'playing' && !r.myAnswer ? `<button id="extendBtn" class="btn-ghost">＋ 聽長一點（${extDisc}）</button>` : ''}
            ${isReveal && song ? `<button id="reportBtn" class="btn-ghost">🚩 報錯</button>` : ''}
          </div>
          ${isReveal && song ? `
            <div id="reportMenu" class="report-menu" hidden>
              <div class="muted tiny" style="width:100%;text-align:center;margin-bottom:4px">揀問題類型（一撳即送）：</div>
              <button type="button" data-rr="wrong_lang">錯語言（粵/華）</button>
              <button type="button" data-rr="wrong_audio">播錯歌／封面</button>
              <button type="button" data-rr="wrong_tier">難度唔啱／太冷門</button>
              <button type="button" data-rr="bad_option">重複／標題有問題</button>
            </div>` : ''}
          <div class="kbd-hint">快捷鍵：<kbd>Space</kbd> 重播 · <kbd>1–8</kbd> 作答 · <kbd>E</kbd> 聽長 · <kbd>Enter</kbd> 下一首</div>
        </div>

        <div class="game-deck-col">
          <div class="opts">${r.options.map((o, i) => {
            let cls = removed.has(i) ? 'removed' : '';
            if (song) {
              const right = (r.correctIdx != null && r.correctIdx >= 0)
                ? i === r.correctIdx
                : (room.settings.play === 'artist' ? o.label === song.artist : o.label === song.title);
              if (right) cls = 'right';
              else if (r.myAnswer && r.myAnswer.choice === i) cls = 'wrong';
              else cls = 'dim';
            }
            return `<button data-i="${i}" class="${cls}" ${r.phase !== 'playing' || r.myAnswer || removed.has(i) ? 'disabled' : ''}><span class="opt-num">${i + 1}</span><span>${esc(o.label)}</span></button>`;
          }).join('')}</div>

          ${r.phase === 'playing' && !r.myAnswer && room.solo && room.settings.mode === 'survival' ? `
            <div class="helper-row">
              <button id="toolFifty" ${!r.tools.fifty ? 'disabled' : ''}>✂ 刪錯一半（${r.tools.fifty}）</button>
              <button id="toolExtra" ${!r.tools.extra ? 'disabled' : ''}>⏱ 加時 5 秒（${r.tools.extra}）</button>
              <button id="toolDouble" ${!r.tools.double ? 'disabled' : ''}>×2 雙倍分（${r.tools.double}）</button>
            </div>` : ''}

          <details id="audioHelp">
            <summary>播唔到／沒聲音？</summary>
            <div class="helper-row" style="margin-top:8px">
              <button id="retry">重試播放</button>
              <button id="diagBeep">播放測試音</button>
              <button id="swap">免費換一首</button>
              <button id="skip">跳過開估</button>
            </div>
            <div class="diag-box">
              來源：${r.preview ? esc(r.preview.platform) : '未載入'} ｜ 音量：${Math.round(vol * 100)}%（${muted ? '已靜音' : '未靜音'}） ｜ 狀態：readyState=${audio.readyState} ｜ 位置：${audio.currentTime.toFixed(1)}s<br>
              ${esc(room.fallbackNote || '')}
            </div>
          </details>

          ${r.settlement ? `
            <div class="card">
              <div class="side-label">本題結算</div>
              <table>
                ${isBuzzer
                  ? `<tr><th>#</th><th>玩家</th><th>搶答</th><th>秒數</th><th>揀咗</th><th>加分</th></tr>
                     ${r.settlement.map((s, i) => `
                       <tr>
                         <td>${i + 1}</td>
                         <td>${esc(s.name)}</td>
                         <td>${s.wonBuzz ? `⚡ 搶中${s.streak >= 2 ? ` (${s.streak}連)` : ''}` : s.choiceLabel && !s.correct ? '❌' : s.choiceLabel ? '—' : '冇答'}</td>
                         <td>${s.ms == null ? '-' : (s.ms / 1000).toFixed(1)}</td>
                         <td>${esc(s.choiceLabel || '冇答')}</td>
                         <td>+${s.points}${s.breakdown ? `<br><small class="muted">基${s.breakdown.base}${s.breakdown.streakBonus ? `+連${s.breakdown.streakBonus}` : ''}${s.streak >= 3 ? '（上限）' : ''}</small>` : ''}</td>
                       </tr>`).join('')}`
                  : `<tr><th>#</th><th>玩家</th><th>啱錯</th><th>秒數</th><th>揀咗</th><th>加分</th></tr>
                     ${r.settlement.map((s, i) => `
                       <tr>
                         <td>${i + 1}</td>
                         <td>${esc(s.name)}</td>
                         <td>${s.correct ? '✅' : '❌'} ${PRAISE(s.streak || 0)}</td>
                         <td>${s.ms == null ? '-' : (s.ms / 1000).toFixed(1)}</td>
                         <td>${esc(s.choiceLabel || '冇答')}</td>
                         <td>+${s.points}${s.breakdown ? `<br><small class="muted">基${s.breakdown.base}+速${s.breakdown.speed}+連${s.breakdown.streakBonus}${s.breakdown.firstBonus ? `+搶${s.breakdown.firstBonus}` : ''}${s.breakdown.double > 1 ? ` ×${s.breakdown.double}` : ''}${s.breakdown.discount < 1 ? ` ×${s.breakdown.discount}` : ''}</small>` : ''}</td>
                       </tr>`).join('')}`}
              </table>
              ${room.solo
                ? `<button class="btn-primary big" id="next">下一首（${Math.max(0, Math.ceil((r.revealUntil - Date.now()) / 1000))}）</button>`
                : `<div class="muted small" id="nextCountdown" style="text-align:center;margin-top:12px;font-weight:700">⏱ 自動進入下一首（${Math.max(0, Math.ceil((r.revealUntil - Date.now()) / 1000))} 秒）</div>`}
            </div>` : ''}

          ${!room.solo ? `
            <div class="card">
              <div class="side-label">玩家排名</div>
              ${[...room.players].sort(sortPlayers).map((p, i) => `<p class="small" style="margin:4px 0">${i + 1}. ${p.isHost ? '👑 ' : ''}${esc(p.name)} — <strong>${p.score}</strong> 分${isBuzzer ? `（搶中 ${p.buzzWins || 0} 題${p.streak >= 2 ? ` · 🔥${p.streak}連` : ''}）` : ''}</p>`).join('')}
            </div>` : ''}
        </div>
      </div>
    </div>`;

  if (helpWasOpen) { const h = $('#audioHelp'); if (h) h.open = true; }

  const hrc = $('#hudRoomCode');
  if (hrc) hrc.onclick = async () => {
    const inviteUrl = `${location.origin}/?room=${room.code}`;
    try { await navigator.clipboard.writeText(inviteUrl); toast(`已複製房號 ${room.code} 邀請連結`); }
    catch { prompt('複製呢條連結俾朋友：', inviteUrl); }
  };
  $('#quit').onclick = async () => {
    if (room.solo) {
      let record = false;
      try { record = confirm('結束並計分入排行榜？\n取消＝離開唔計分'); } catch {}
      await leaveRoomSafely('quit', { record });
    } else {
      await leaveRoomSafely('leave');
    }
  };
  el.querySelectorAll('.opts button').forEach(b => b.onclick = async () => {
    try { await act('answer', { choice: +b.dataset.i }); } catch (e) { toast(e.message); }
  });

  const setStatus = msg => { const el = $('#gameStatus'); if (el) el.textContent = msg; };
  let abortRetries = 0;
  const showRecoveryControls = (msg) => {
    setStatus(msg);
    const h = $('#audioHelp');
    if (h) h.open = true;
  };
  const triggerAutoSwap = (targetIdx) => {
    if (!room || room.current !== targetIdx || !room.round || room.round.phase !== 'waiting' || room.round.myAnswer) return;
    const tries = (autoSwapTries.get(targetIdx) || 0) + 1;
    autoSwapTries.set(targetIdx, tries);
    if (tries <= 5) {
      setStatus(`搵唔到試聽，自動換歌中（${tries}/5）…`);
      stopClip();
      prefetchingRounds.delete(targetIdx);
      previewPromises.delete(targetIdx);
      autoPlayAttemptedRound = -1;
      autoPlayedCountdownRound = -1;
      setTimeout(() => {
        if (!room || room.current !== targetIdx || !room.round || room.round.phase !== 'waiting' || room.round.myAnswer) return;
        act('swap').catch(() => {
          showRecoveryControls('搵唔到試聽，請撳下面「免費換一首」或「跳過開估」');
        });
      }, 350);
    } else {
      showRecoveryControls('連續 5 首搵唔到試聽，請撳下面「免費換一首」或「跳過開估」');
      toast('連續 5 首搵唔到試聽，已展開「免費換一首／跳過開估」按鈕');
    }
  };
  const armAutoResume = (targetIdx) => {
    const resume = () => {
      if (!room || room.current !== targetIdx || !room.round || room.round.phase === 'reveal') return;
      if (audio.paused) play();
    };
    document.addEventListener('pointerdown', resume, { once: true, passive: true });
    document.addEventListener('keydown', resume, { once: true });
  };
  const play = () => playClip().catch(err => {
    if (err && err.name === 'NotAllowedError') {
      setStatus('撳一下黑膠唱片開始播放 🎵');
      armAutoResume(room && room.current);
    } else if (err && err.name === 'AbortError') {
      // Harmless interruption from rapid swap/load; schedule clean retry
      autoPlayAttemptedRound = -1;
      const retryIdx = room && room.current;
      if (abortRetries < 2 && room && room.round && room.round.phase !== 'reveal') {
        abortRetries++;
        setTimeout(() => {
          if (room && room.current === retryIdx && room.round && room.round.phase !== 'reveal' && audio.paused && !playInFlight) {
            autoPlayAttemptedRound = retryIdx;
            play();
          }
        }, 220);
      }
      return;
    } else {
      if (room && room.round && room.round.phase === 'waiting' && !room.round.myAnswer) {
        triggerAutoSwap(room.current);
      } else {
        showRecoveryControls('試聽載入失敗，可撳黑膠重試、「免費換一首」或「跳過開估」');
      }
    }
  });
  $('#disc').onclick = play;
  $('#replayBtn').onclick = play;
  $('#retry').onclick = play;
  const rpBtn = $('#reportBtn');
  const rpMenu = $('#reportMenu');
  if (rpBtn && rpMenu && song) {
    rpBtn.onclick = () => { rpMenu.hidden = !rpMenu.hidden; };
    rpMenu.querySelectorAll('[data-rr]').forEach(btn => {
      btn.onclick = async () => {
        rpMenu.hidden = true;
        rpBtn.disabled = true;
        rpBtn.textContent = '✓ 已回報';
        try {
          await api('/api/report', {
            songId: song.id,
            title: song.title,
            artist: song.artist,
            language: song.language,
            tier: song.tier,
            reason: btn.dataset.rr,
            previewUrl: (r.preview && r.preview.trackUrl) || '',
          });
          toast('多謝回報！已記錄，我哋會自動更新 🙏');
        } catch (e) {
          rpBtn.disabled = false;
          rpBtn.textContent = '🚩 報錯';
          toast('回報失敗：' + e.message);
        }
      };
    });
  }
  $('#diagBeep').onclick = playTestBeep;
  $('#swap').onclick = () => {
    stopClip();
    autoSwapTries.delete(room.current);
    prefetchingRounds.delete(room.current);
    previewPromises.delete(room.current);
    autoPlayAttemptedRound = -1;
    autoPlayedCountdownRound = -1;
    setStatus('換歌載入中…');
    act('swap').catch(e => {
      toast(e.message);
      showRecoveryControls('換歌失敗，請再試或撳「跳過開估」');
    });
  };
  $('#skip').onclick = () => {
    stopClip();
    autoSwapTries.delete(room.current);
    act('skip').catch(e => toast(e.message));
  };
  const ext = $('#extendBtn');
  if (ext) ext.onclick = async () => {
    try {
      const j = await act('extend');
      if (!j) return;
      await playClip((room.settings.clipSeconds + j.extendsUsed * 3) * 1000);
    } catch (e) { toast(e.message); }
  };
  const nx = $('#next');
  if (nx) nx.onclick = () => { stopClip(); act('advance', { manual: true }).catch(e => toast(e.message)); };
  const tf = $('#toolFifty');
  if (tf) tf.onclick = async () => {
    try {
      const j = await act('tool', { tool: 'fifty' });
      removed = new Set((j && j.removed) || []);
      renderRoom();
    } catch (e) { toast(e.message); }
  };
  const te = $('#toolExtra');
  if (te) te.onclick = () => act('tool', { tool: 'extra' }).catch(e => toast(e.message));
  const td = $('#toolDouble');
  if (td) td.onclick = () => act('tool', { tool: 'double' }).catch(e => toast(e.message));

  // Single-flight preview prefetch so clicking disc or auto-play never races on audio.load()
  const roundIdx = room.current;
  if (r.phase === 'waiting' && !r.preview && !prefetchingRounds.has(roundIdx)) {
    prefetchingRounds.add(roundIdx);
    fetchRoundPreview(roundIdx).then(pv => {
      if (!room || room.current !== roundIdx || !room.round) return;
      if (!room.round.preview) room.round.preview = pv;
      const stillCounting = (room.round.countdownUntil || 0) > Date.now();
      const shouldAutoPlay = (room.round.phase === 'waiting' && !stillCounting) || room.round.phase === 'playing';
      if (shouldAutoPlay && autoPlayAttemptedRound !== roundIdx) {
        // Call play() directly so playClip() handles audio.src without a redundant audio.load() race
        const kick = () => {
          if (!room || room.current !== roundIdx || !room.round || room.round.phase === 'reveal') return;
          if (playInFlight) { setTimeout(kick, 120); return; }
          if (autoPlayAttemptedRound === roundIdx && !audio.paused) return;
          autoPlayAttemptedRound = roundIdx;
          play();
        };
        kick();
      } else if (!playInFlight && audio.src !== pv.url) {
        // Still counting down: quietly preload audio.src without interrupting play
        audio.src = pv.url;
        audio.load();
      }
    }).catch(() => triggerAutoSwap(roundIdx));
  }

  // Auto-play immediately in solo (no manual click needed) and after countdown in multiplayer
  if (r.phase === 'waiting' && !isCounting && r.preview && autoPlayAttemptedRound !== roundIdx) {
    autoPlayAttemptedRound = roundIdx;
    play();
  } else if (isCounting && autoPlayedCountdownRound !== roundIdx) {
    autoPlayedCountdownRound = roundIdx;
    clearTimeout(countdownTimer);
    countdownTimer = setTimeout(() => {
      if (room && room.round && room.round.phase === 'waiting' && room.current === roundIdx) {
        if (!room.round.preview) {
          // Preview still not ready when countdown ends: fetch and auto-swap on failure
          fetchRoundPreview(roundIdx).then(pv => {
            if (!room || room.current !== roundIdx || !room.round) return;
            room.round.preview = pv;
            autoPlayAttemptedRound = roundIdx;
            play();
          }).catch(() => triggerAutoSwap(roundIdx));
        } else {
          autoPlayAttemptedRound = roundIdx;
          play();
        }
      }
    }, Math.max(200, r.countdownUntil - Date.now()));
  }
  if (r.phase === 'reveal' && playedRound !== roundIdx) {
    playedRound = roundIdx;
    if (myCorrect && (me.streak >= 3 || r.isFinal)) {
      spawnConfetti();
    }
    clearTimeout(revealPlayTimer);
    if (room.solo) {
      stopClip();
      revealPlayTimer = setTimeout(() => {
        if (room && room.round && room.round.phase === 'reveal' && room.current === roundIdx) {
          playClip(8000).catch(() => {});
        }
      }, 2000);
    } else {
      playClip(8000).catch(() => {});
    }
  }
  if (r.nextPreviewUrl) preloadNextSong(r.nextPreviewUrl);
}

function spawnConfetti() {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const stage = $('.disc-stage');
  if (!stage) return;
  const colors = ['#4df3c9', '#32d583', '#ffd166', '#38bdf8', '#f472b6', '#ffffff'];
  const wrap = document.createElement('div');
  wrap.className = 'confetti-burst';
  wrap.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 18; i++) {
    const p = document.createElement('i');
    const angle = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.35;
    const dist = 70 + Math.random() * 80;
    const tx = Math.cos(angle) * dist;
    const ty = Math.sin(angle) * dist - 18;
    const rot = Math.round((Math.random() - 0.5) * 480);
    p.className = 'confetti-piece';
    p.style.background = colors[i % colors.length];
    p.style.setProperty('--tx', `${tx.toFixed(1)}px`);
    p.style.setProperty('--ty', `${ty.toFixed(1)}px`);
    p.style.setProperty('--rot', `${rot}deg`);
    p.style.animationDelay = `${(Math.random() * 0.12).toFixed(2)}s`;
    wrap.appendChild(p);
  }
  stage.appendChild(wrap);
  setTimeout(() => { wrap.remove(); }, 1200);
}

const prefetchingRounds = new Set();
const autoSwapTries = new Map();
const previewPromises = new Map();
let playInFlight = false;
let playGen = 0;
let revealPlayTimer = null;
const preloadAudio = new Audio();
preloadAudio.preload = 'auto';
let lastPreloadedUrl = '';

function preloadNextSong(url) {
  if (!url || url === lastPreloadedUrl) return;
  lastPreloadedUrl = url;
  try {
    preloadAudio.src = url;
    preloadAudio.load();
  } catch {}
}

function resetAudioFlow() {
  prefetchingRounds.clear();
  autoSwapTries.clear();
  previewPromises.clear();
  autoPlayAttemptedRound = -1;
  autoPlayedCountdownRound = -1;
  playedRound = -1;
  playInFlight = false;
  clearTimeout(countdownTimer);
  clearTimeout(revealPlayTimer);
  stopClip();
}

function fetchRoundPreview(roundIdx) {
  if (soloMode) {
    const rd = soloMode.rounds[roundIdx];
    if (rd && rd.preview && rd.preview.url) return Promise.resolve(rd.preview);
  }
  if (previewPromises.has(roundIdx)) return previewPromises.get(roundIdx);
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('preview timeout')), 10000);
  });
  const req = soloMode
    ? api('/api/solo/preview', { songId: soloMode.rounds[roundIdx] && soloMode.rounds[roundIdx].songId })
    : api(`/api/rooms/${code}/preview`, { playerId });
  const p = Promise.race([
    req.then(j => {
      if (!j || !j.preview || !j.preview.url) throw new Error('no preview');
      if (soloMode && soloMode.rounds[roundIdx]) soloMode.rounds[roundIdx].preview = j.preview;
      return j.preview;
    }),
    timeout,
  ]).finally(() => {
    clearTimeout(timer);
  }).catch(err => {
    previewPromises.delete(roundIdx);
    throw err;
  });
  previewPromises.set(roundIdx, p);
  return p;
}

function primeAudio() {
  try {
    audio.muted = muted;
    audio.volume = vol;
    if (audio.paused && audio.src) {
      const p = audio.play();
      if (p && p.then) p.catch(() => {});
    }
  } catch {}
}

async function seekAudio(targetTime) {
  if (targetTime <= 0) return;
  if (audio.readyState >= 1) { try { audio.currentTime = targetTime; } catch {} return; }
  await new Promise(resolve => {
    const done = () => { audio.removeEventListener('loadedmetadata', done); audio.removeEventListener('error', done); resolve(); };
    audio.addEventListener('loadedmetadata', done, { once: true });
    audio.addEventListener('error', done, { once: true });
    setTimeout(done, 2500);
  });
  try { audio.currentTime = targetTime; } catch {}
}

async function playClip(ms) {
  const myGen = ++playGen;
  playInFlight = true;
  const targetRound = room && room.current;
  try {
    if (muted || vol === 0) toast('提醒：依家係靜音／音量 0%，撳右上角調高音量');
    const r = room && room.round;
    if (!r) return;
    let pv = r.preview;
    if (!pv) {
      pv = await fetchRoundPreview(targetRound);
      if (myGen !== playGen || !room || room.current !== targetRound || !room.round) return;
      room.round.preview = pv;
    }
    audio.volume = vol;
    audio.muted = muted;
    if (audio.src !== pv.url) {
      audio.src = pv.url;
      audio.load();
    }
    const isArtistQuiz = room.settings.play === 'artist';
    const targetClipSec = (ms || room.settings.clipSeconds * 1000) / 1000;
    const getVocalOffset = () => {
      if (!isArtistQuiz) return 0;
      const dur = (audio.duration && isFinite(audio.duration) && audio.duration > 5) ? audio.duration : 30;
      let off = Math.max(0, Math.min(8, Math.floor(dur - targetClipSec - 1)));
      if (audio.seekable && audio.seekable.length > 0) {
        const maxSeek = Math.max(0, audio.seekable.end(audio.seekable.length - 1) - 1);
        off = Math.min(off, maxSeek);
      }
      return off;
    };
    if (audio.readyState >= 2) {
      const off = getVocalOffset();
      if (off > 0 || audio.currentTime > 0.2) {
        try { audio.currentTime = off; } catch {}
      }
    } else if (isArtistQuiz) {
      const onReady = () => {
        if (myGen !== playGen) return;
        const off = getVocalOffset();
        if (off > 0) { try { audio.currentTime = off; } catch {} }
      };
      audio.addEventListener('canplay', onReady, { once: true });
    }
    const posBefore = audio.currentTime || 0;
    try {
      await audio.play();
    } catch (err) {
      if (myGen !== playGen) return;
      if (err && err.name === 'NotAllowedError') {
        toast('瀏覽器擋咗自動播放，請再撳一下黑膠唱片 🎵');
      } else if (!(err && err.name === 'AbortError')) {
        toast('播放失敗，已展開「播唔到？」');
      }
      throw err;
    }
    // Strictly wait until real audio playback advances (currentTime moves) before starting the countdown timer!
    if (!audio.error && (audio.paused || audio.currentTime <= posBefore + 0.05)) {
      await new Promise((resolve, reject) => {
        const cleanup = () => {
          audio.removeEventListener('timeupdate', check);
          audio.removeEventListener('error', onErr);
          clearInterval(pollId);
          clearTimeout(timer);
        };
        const check = () => {
          if (myGen !== playGen) { cleanup(); resolve(); return; }
          if (audio.error) { cleanup(); reject(new Error('Audio load failed')); return; }
          if (!audio.paused && audio.readyState >= 2 && audio.currentTime > posBefore + 0.05) {
            cleanup();
            resolve();
          }
        };
        const onErr = () => { cleanup(); reject(new Error('Audio load failed')); };
        const pollId = setInterval(check, 60);
        const timer = setTimeout(() => {
          cleanup();
          if (!audio.paused && !audio.error && audio.readyState >= 2 && audio.currentTime > posBefore) resolve();
          else {
            try { audio.pause(); } catch {}
            reject(new Error('Audio did not start playing'));
          }
        }, 5000);
        audio.addEventListener('timeupdate', check);
        audio.addEventListener('error', onErr, { once: true });
      });
    }
    if (audio.error) throw new Error('Audio decode error');
    if (myGen !== playGen || !room || room.current !== targetRound || !room.round || room.phase === 'finished') {
      try { audio.pause(); } catch {}
      return;
    }
    if (audio.paused) return;
    if (room.round.phase === 'waiting') {
      const beginRes = await act('begin');
      if (myGen !== playGen || !room || room.current !== targetRound || !room.round) return;
      if (beginRes && beginRes.waitingCountdown) {
        try { audio.pause(); } catch {}
        return;
      }
    }
    clipStartedAt = Date.now();
    clipDurationMs = ms || room.settings.clipSeconds * 1000;
    clearTimeout(clipTimer);
    clipTimer = setTimeout(() => { audio.pause(); clipDurationMs = 0; }, clipDurationMs);
  } finally {
    if (myGen === playGen) playInFlight = false;
  }
}

// Defensive player listeners: always keep volume/mute in sync and flag silent stalls/errors
audio.addEventListener('playing', () => {
  audio.muted = muted;
  audio.volume = vol;
});
audio.addEventListener('waiting', () => {
  if (!room || !room.round || room.round.phase !== 'playing') return;
  const st = $('#gameStatus');
  if (st) st.textContent = '音軌緩衝中…';
});
audio.addEventListener('error', () => {
  if (!audio.src || !room || room.phase !== 'playing' || !room.round) return;
  const r = room.round;
  // Never let a failed audio stream keep counting down to "時間到"!
  if (room.solo && soloMode && r.phase === 'playing' && !r.myAnswer && audio.currentTime < 0.8) {
    const rd = soloMode.rounds[room.current];
    if (rd && rd.phase === 'playing' && !rd.myAnswer) {
      rd.phase = 'waiting';
      rd.startedAt = 0;
      rd.deadline = 0;
      soloSyncRoundView();
      renderRoom();
    }
  }
  const h = $('#audioHelp');
  if (h) h.open = true;
  const st = $('#gameStatus');
  if (st) st.textContent = '呢首歌試聽檔出錯（已暫停計時），請撳「免費換一首」或「跳過開估」';
});

// Keyboard shortcuts (use e.code so shortcuts work under Chinese IME, CapsLock & Numpad)
document.addEventListener('keydown', e => {
  if (!room || room.phase !== 'playing' || !room.round) return;
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = document.activeElement && document.activeElement.tagName;
  if (tag && ['INPUT', 'SELECT', 'TEXTAREA'].includes(tag)) return;
  const r = room.round;
  if (e.code === 'Space') {
    e.preventDefault();
    const b = $('#replayBtn'); if (b) b.click();
  } else if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.key === 'Enter') && r.phase === 'reveal' && room.solo) {
    e.preventDefault();
    const b = $('#next'); if (b) b.click();
  } else if ((e.code === 'KeyE' || e.key === 'e' || e.key === 'E') && r.phase === 'playing') {
    e.preventDefault();
    const b = $('#extendBtn'); if (b) b.click();
  } else if (r.phase === 'playing' && !r.myAnswer) {
    let idx = -1;
    if (/^Digit[1-8]$/.test(e.code)) idx = +e.code.slice(5) - 1;
    else if (/^Numpad[1-8]$/.test(e.code)) idx = +e.code.slice(6) - 1;
    else if (/^[1-8]$/.test(e.key)) idx = +e.key - 1;
    if (idx >= 0) {
      e.preventDefault();
      const btn = document.querySelector(`.opts button[data-i="${idx}"]`);
      if (btn && !btn.disabled) btn.click();
    }
  }
});

setInterval(updateLiveGameHUD, 150);
