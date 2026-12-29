/*!
 * Pure Spoiler Shield — popup: settings, the counters, sharing. Everything is free (1.4); the window never uses the network.
 */
(function () {
  'use strict';
  const api = globalThis.browser && globalThis.browser.runtime ? globalThis.browser : globalThis.chrome;
  const t = SS.t;
  const $ = (id) => document.getElementById(id);
  const version = api.runtime.getManifest().version;
  const MAIN = ['*://*.youtube.com/*', '*://*.reddit.com/*', '*://*.x.com/*', '*://*.twitter.com/*'];
  const EVERYWHERE = { origins: ['<all_urls>'] };
  const ua = navigator.userAgent;
  const IS_FF = /\bFirefox\//.test(ua); 
  const FIREFOX_SLUG = 'pure-mute';   // 1.5.1: AMO address changed with 1.5.0 (the old one is 404)
  const ISSUES = 'https://github.com/qwemort/pure-spoiler-shield/issues/new';
  const REVIEW_AFTER = 15;   // 1.5.0: spoilers hidden before the review card (the "it worked" moment)
  const REVIEW_SHOWS = 2;    // 1.5.0: the card is shown in at most 2 openings of the window, ever
  const RELAY_MAX = 5;       // 1.5.0: how many upcoming releases the "next up" card offers
  const PAUSE_MIN = 5;
  const FP = SS_PLATE;
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  let openTune = '';   // id of the shield whose extra settings are open
  let bye = '';        // id of the title just finished: MUTE says goodbye in its row
  let popped = '';     // id of the row whose second line has just changed (a short bounce)
  let fresh = null;    // after an update: { v, seen, off: [] } — what still carries the NEW tag
  let added = null;    // { name } of the shield just added: offers "Check on YouTube" once
  let S = SS.settingsOf(null); let info = {}; let tab = null; let page = null;
  let reviewCounted = false;
  let reviewHidden = false;    // "report a missed spoiler" pressed: the card stays away while this window is open   // this opening of the window already counted as one show of the review card
  const IN_TAB = /[?&]tab=1/.test(location.search);   // 1.5.0: the window opened in a tab (Firefox: picking a file closes the small window)
  const send = (m) => api.runtime.sendMessage(m);
  const lang = () => t('pl_lang');   // the language of the texts really shown (a browser in Dutch shows English texts: dates in English too)
  const num = (n) => { try { return new Intl.NumberFormat(lang()).format(n); } catch (e) { return String(n); } };

  /* Shield is not in the Edge store: people who installed it from the Chrome Web Store in Edge go back to that page. */
  function storeUrl() {
    if (IS_FF) return 'https://addons.mozilla.org/firefox/addon/' + FIREFOX_SLUG + '/';
    return 'https://chromewebstore.google.com/detail/' + api.runtime.id;
  }
  function reviewUrl() {
    if (IS_FF) return 'https://addons.mozilla.org/firefox/addon/' + FIREFOX_SLUG + '/reviews/';
    return 'https://chromewebstore.google.com/detail/' + api.runtime.id + '/reviews';
  }
  const shareUrl = () => storeUrl() + (storeUrl().includes('?') ? '&' : '?') + 'utm_source=share';
  /* The settings are also written by the pages ("already watched") and by the right-click menu. What comes from there is always
     taken into S at once, even while the person is typing here; only our own writes coming back are passed over. */
  const sent = [];
  const plain = (v) => (Array.isArray(v) ? '[' + v.map(plain).join() + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => k + ':' + plain(v[k])).join() + '}' : String(JSON.stringify(v)));
  function write() { sent.push(plain(S)); if (sent.length > 20) sent.shift(); return api.storage.local.set({ settings: S }); }
  function isOwnEcho(v) { const i = sent.indexOf(plain(v)); if (i >= 0) sent.splice(0, i + 1); return i >= 0; }
  async function save(patch, soon) {
    S = Object.assign({}, S, patch);
    if (soon) setTimeout(render);          // a field was left with Tab: the browser moves to the next field first
    await write();
    if (!soon) render();
  }
  function plural(base, n) {
    let cat = 'other';
    try { cat = new Intl.PluralRules(lang()).select(n); } catch (e) { /* ignore */ }
    const m = api.i18n.getMessage(base + '_' + cat) || api.i18n.getMessage(base + '_other');
    return (m || base).replace('{0}', num(n));
  }
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const passed = (day) => DAY.test(day || '') && Date.now() > Date.parse(day + 'T23:59:59');

  /* ---------- Google, TikTok, Instagram: free, the browser asks for access once, when the person presses the button ---------- */
  let more = { sites: {}, origins: {} };
  async function refreshMore() { more = await send({ type: 'pss:moreStatus' }).catch(() => more) || more; }
  function renderMore() {
    const names = { google: 'Google', tiktok: 'TikTok', instagram: 'Instagram' };
    const on = Object.keys(names).filter((k) => more.sites && more.sites[k]);
    const allOn = on.length === Object.keys(names).length;
    $('moreLine').textContent = on.length ? t('more_sites_on', on.map((k) => names[k]).join(', ')) + (allOn ? '' : ' ' + t('more_sites_hint')) : t('more_sites_hint');
    $('moreBtn').hidden = allOn;
  }

  /* ---------- the main screen ---------- */
  /* MUTE in the corner shows what is going on: something was covered — he looks at you; nothing here — he sleeps; switched off — eyes closed. */
  let restMood = 'guard'; let moodTimer = 0; let faceSvg = null;
  function drawFace() {
    const box = $('face'); const root = box.attachShadow({ mode: 'open' }); const w = el('div', 'm'); faceSvg = FP.mute('guard'); w.appendChild(faceSvg); root.appendChild(w);
    FP.dress(root, ':host { display: block; } .m, svg { display: block; width: 100%; height: 100%; overflow: visible; }\n' + FP.FACE_CSS);
    document.addEventListener('pointermove', (e) => {
      if (restMood !== 'look' && restMood !== 'guard') return;
      const r = faceSvg.getBoundingClientRect(); const x = e.clientX - (r.left + r.width / 2); const y = e.clientY - (r.top + r.height * .43); const d = Math.hypot(x, y) || 1; const k = Math.min(1, d / 60);
      faceSvg.style.setProperty('--px', (x / d * k).toFixed(2)); faceSvg.style.setProperty('--py', (y / d * k).toFixed(2));
    });
  }
  function setMood(m) { restMood = m; if (!moodTimer) faceSvg.dataset.mood = m; }
  function react(m) { clearTimeout(moodTimer); faceSvg.dataset.mood = m; moodTimer = setTimeout(() => { moodTimer = 0; faceSvg.dataset.mood = restMood; }, 900); }
  function miniFace(m) {
    const w = el('div', 'ss-mini-face'); const root = w.attachShadow({ mode: 'open' }); root.appendChild(FP.mute(m));
    FP.dress(root, ':host { display: block; } svg { display: block; width: 100%; height: 100%; overflow: visible; }\n' + FP.FACE_CSS); return w;
  }

  function render() {
    $('enabled').checked = !!S.enabled;
    const paused = SS.isPaused(S);
    const siteOff = page && (S.offSites || []).includes(page.site);
    const off = !S.enabled || paused || siteOff;
    const total = info.total || 0;
    const n = page ? page.count || 0 : 0;
    let big; let line; let mood = 'pause';
    if (!S.enabled) { big = t('h_off'); line = t('h_off_s'); }
    else if (paused) { big = t('h_paused', new Date(S.pausedUntil).toLocaleTimeString(lang(), { hour: '2-digit', minute: '2-digit' })); line = t('h_paused_s'); }
    else if (siteOff) { big = t('h_site'); line = t('h_site_s', page.site); }
    else if (!page) { big = t('h_none'); line = t('st_not_here'); mood = 'guard'; }
    else if (n) { big = num(n); line = plural('dodged', n); mood = 'look'; }
    else { big = t('st_empty_title'); line = t('h_clean_s'); mood = 'sleep'; }
    $('total').textContent = big; $('total').classList.toggle('ss-words', !(page && n && !off)); $('totalLabel').textContent = line; setMood(mood);
    $('onBtn').hidden = !!S.enabled;
    $('pauseBtn').hidden = !S.enabled || !!siteOff;
    $('pauseBtn').textContent = paused ? t('btn_resume') : t('btn_pause'); $('pauseBtn').classList.toggle('ss-btn-main', !!paused);
    $('siteBtn').hidden = !page || !S.enabled || !!paused;
    if (page) { $('siteBtn').textContent = siteOff ? t('btn_site_on') : t('btn_site_off'); $('siteBtn').title = page.site; $('siteBtn').classList.toggle('ss-btn-main', !!siteOff); }
    $('changedLine').hidden = !(page && page.changed && !off);
    $('weekLine').textContent = t('week_line', num(info.week || 0), num(total));
    $('cardBtn').hidden = !(info.week > 0);   // an empty picture says nothing: offered once something was covered this week
    renderMore();
    renderNews();

    renderShields();
    $('comments').checked = !!S.comments;
    $('media').checked = !!S.media;
    $('everywhere').checked = S.everywhere !== false && !!info.everywhereGranted;
    $('grantBtn').hidden = !!info.everywhereGranted || S.everywhere === false;
    $('until').value = S.protectUntil || '';
    $('hideAI').checked = S.hideAI !== false;
    $('brand').checked = S.brand !== false;
    if (document.activeElement !== $('trusted')) $('trusted').value = S.trusted || '';
    if (document.activeElement !== $('blocked')) $('blocked').value = S.blocked || '';
    $('notBox').hidden = !info.harmless; $('notLine').textContent = t('not_list', num(info.harmless || 0));
    const untilPassed = passed(S.protectUntil);
    $('untilNote').hidden = !untilPassed;
    if (untilPassed) $('untilNote').textContent = t('until_passed');

    // 1.5.0: the review card after the "it worked" moment (15 covered) or when a "protect until" date has run out; shown in
    // at most 2 openings of the window, ever; never to someone who is switching things off. Next to it: report a missed spoiler.
    const ended = untilPassed || shields().some((x) => x.on !== false && passed(x.until));
    const switchingOff = off || shields().some((x) => x.on === false && !x.done);      // a finished title is not "switched off"
    const showReview = !info.reviewDone && !reviewHidden && !bye && $('news').hidden && (reviewCounted || (info.reviewShows || 0) < REVIEW_SHOWS) && !switchingOff && (total >= REVIEW_AFTER || ended);
    $('review').hidden = !showReview;
    if (showReview && !reviewCounted) { reviewCounted = true; info.reviewShows = (info.reviewShows || 0) + 1; api.storage.local.set({ reviewShows: info.reviewShows }); }
    $('reviewTitle').textContent = t(ended ? 'review_title_end' : 'review_title');
    renderRelay();
    $('justAdded').hidden = !added;
    if (added) { $('justAddedText').textContent = t('yt_added', added.name); $('ytCheck').href = ytSearch(added.name); }
  }

  /* 1.6: what is new in this version — once after an update (the background leaves a note), never after a first install. */
  function renderNews() {
    const show = !!fresh && fresh.v === SS.NEWS.version && !fresh.seen;
    $('news').hidden = !show; if (!show) return;
    $('newsTitle').textContent = t('news_title', SS.NEWS.version);
    const ul = $('newsList'); ul.textContent = ''; for (const k of SS.NEWS.lines) ul.appendChild(el('li', '', t(k)));
  }
  const saveFresh = () => api.storage.local.set({ fresh });
  const newTag = () => el('span', 'ss-tag', 'NEW');
  const markIsNew = (k) => !!fresh && fresh.v === SS.NEWS.version && SS.NEWS.marks.includes(k) && !(fresh.off || []).includes(k);
  function markUsed(k) { if (markIsNew(k)) { fresh.off = (fresh.off || []).concat(k); saveFresh(); } }
  const ytSearch = (q) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(String(q).slice(0, 120));

  async function refreshPage() {
    page = null;
    try {
      [tab] = await api.tabs.query({ active: true, currentWindow: true });
      if (tab && tab.id != null) page = await api.tabs.sendMessage(tab.id, { type: 'pss:pageCount' });
    } catch (e) { page = null; }
  }
  async function refreshInfo() {
    info = await send({ type: 'pss:info' }).catch(() => ({}));
    const r = await api.storage.local.get({ reviewDone: false, reviewShows: 0, fresh: null, notSpoilers: [] });
    info.harmless = Array.isArray(r.notSpoilers) ? r.notSpoilers.length : 0;
    if (!fresh && r.fresh && typeof r.fresh === 'object') fresh = Object.assign({}, r.fresh, { off: Array.isArray(r.fresh.off) ? r.fresh.off : [] });
    info.reviewDone = r.reviewDone; info.reviewShows = r.reviewShows;
  }
  async function checkPermission() {
    let ok = true;
    try { ok = await api.permissions.contains({ origins: MAIN }); } catch (e) { ok = true; }
    $('permWarn').hidden = ok;
  }
  const note = (id, text) => { $(id).textContent = text; $(id).hidden = !text; };
  async function toClipboard(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; }
  }

  function wire() {
    $('enabled').addEventListener('change', () => save({ enabled: $('enabled').checked }));
    $('comments').addEventListener('change', () => save({ comments: $('comments').checked }));
    $('media').addEventListener('change', () => save({ media: $('media').checked }));
    $('onBtn').addEventListener('click', () => { save({ enabled: true }); react('wink'); });
    $('newsOk').addEventListener('click', () => { fresh.seen = true; saveFresh(); render(); react('wink'); });
    wireShields();
    $('pauseBtn').addEventListener('click', () => {
      const paused = SS.isPaused(S);
      save({ pausedUntil: paused ? 0 : Date.now() + PAUSE_MIN * 60000 });
      if (paused) react('wink');
    });
    $('siteBtn').addEventListener('click', () => {
      if (!page) return;
      const list = new Set(S.offSites || []);
      if (list.has(page.site)) list.delete(page.site); else list.add(page.site);
      save({ offSites: Array.from(list) });
    });
    $('permBtn').addEventListener('click', async () => {
      try { await api.permissions.request({ origins: MAIN }); } catch (e) { /* the person closed the question */ }
      checkPermission();
    });
    $('everywhere').addEventListener('change', async () => {
      const want = $('everywhere').checked;
      if (want && !info.everywhereGranted) {
        let granted = false;
        try { granted = await api.permissions.request(EVERYWHERE); } catch (e) { granted = false; }
        if (!granted) { $('everywhere').checked = false; return; }
      }
      await save({ everywhere: want });
      const r = (await send({ type: 'pss:sync' }).catch(() => null)) || { ok: false };
      await refreshInfo(); render();
      note('everyNote', r.ok === false ? t('site_fail') : '');
    });
    $('grantBtn').addEventListener('click', async () => {
      let granted = false;
      try { granted = await api.permissions.request(EVERYWHERE); } catch (e) { granted = false; }
      if (granted) { await save({ everywhere: true }); const r = (await send({ type: 'pss:sync' }).catch(() => null)) || { ok: false }; await refreshInfo(); render(); note('everyNote', r.ok === false ? t('site_fail') : ''); }
    });
    $('until').addEventListener('change', () => save({ protectUntil: DAY.test($('until').value) ? $('until').value : '' }));
    $('hideAI').addEventListener('change', () => save({ hideAI: $('hideAI').checked }));
    $('brand').addEventListener('change', () => save({ brand: $('brand').checked }));
    $('notClear').addEventListener('click', () => { info.harmless = 0; api.storage.local.set({ notSpoilers: [] }); render(); });
    let trTimer = 0;
    const trusted = () => { clearTimeout(trTimer); save({ trusted: $('trusted').value.slice(0, 5000) }); }; $('trusted').addEventListener('change', trusted);
    $('trusted').addEventListener('input', () => { clearTimeout(trTimer); trTimer = setTimeout(trusted, 400); });
    let blTimer = 0;
    const blocked = () => { clearTimeout(blTimer); save({ blocked: $('blocked').value.slice(0, 5000) }); }; $('blocked').addEventListener('change', blocked);
    $('blocked').addEventListener('input', () => { clearTimeout(blTimer); blTimer = setTimeout(blocked, 400); });
    $('moreBtn').addEventListener('click', async () => {
      // the browser asks the person once; nothing is asked at install (optional permission)
      const origins = [].concat(...Object.values(more.origins || {}));
      let granted = false;
      try { granted = origins.length ? await api.permissions.request({ origins }) : false; } catch (e) { granted = false; }
      let r = { ok: true };
      if (granted) { r = (await send({ type: 'pss:syncMore' }).catch(() => null)) || { ok: false }; }
      await refreshMore(); render(); if (granted && r.ok !== false) react('happy');
      note('moreNote', r.ok === false ? t('site_fail') : '');
    });
    $('copyReport').addEventListener('click', () => copyReport($('copyReport')));
    const w = { api, isFirefox: IS_FF, inTab: IN_TAB, shields, save, note, num, toClipboard, shareUrl, info: () => info, settings: () => S };
    SS_WINDOW.share(w); SS_WINDOW.backup(w);
    const done = () => { api.storage.local.set({ reviewDone: true }); info.reviewDone = true; render(); };
    $('reviewBtn').href = reviewUrl(); $('reviewBtn').addEventListener('click', done);
    // a missed spoiler goes to a fixed GitHub form: a fixed title and hint, never any text of a page
    $('missedLink').href = $('reviewMissed').href = ISSUES + '?title=' + encodeURIComponent('[missed spoiler] report') + '&body=' + encodeURIComponent('Write here: the site, the list name and the title that was NOT hidden. Please do not paste the spoiler itself in the title.');
    $('reviewMissed').addEventListener('click', () => { reviewHidden = true; render(); });
    $('copyReport2').addEventListener('click', () => copyReport($('copyReport2')));
    $('reviewLink').href = reviewUrl();
    $('mailLink').href = 'mailto:papana44444@gmail.com?subject=' + encodeURIComponent('Pure Spoiler Blocker ' + version + ' — problem');
  }

  /* 1.5.0: a problem report anyone can copy at any time (not only when a site changed). Numbers only, never text of a page;
     "days" = whole days since the install, counted on this device (to see if people get stuck before the first use). */
  async function copyReport(btn) {
    const days = info.installedAt ? Math.max(0, Math.floor((Date.now() - info.installedAt) / 86400000)) : '?';
    const r = ['Pure Spoiler Blocker ' + version, 'site: ' + (page && page.site), 'cards: ' + (page && page.cards), 'items: ' + (page && page.items),
      'links: ' + (page && page.probe), 'hidden: ' + (page && page.count), 'hidden all time: ' + (info.total || 0), 'days since install: ' + days,
      'lists on: ' + shields().filter((x) => x.on !== false).length,
      'browser: ' + navigator.userAgent.replace(/^.*?(Chrome|Firefox|Edg)\/(\d+).*$/, '$1 $2')].join(' | ');
    btn.textContent = (await toClipboard(r)) ? t('report_copied') : r;
  }

  /* "Next up": the nearest big releases shipped in this version (dates with a source, from mutespoilers.com), one click each. */
  function renderRelay() {
    const picks = SS.nextReleases(shields(), RELAY_MAX);
    const show = !!S.enabled && picks.length > 0;       // 1.6: a short row, always there (before: only when no list waited for a release)
    $('relay').hidden = !show;
    const box = $('relayList'); box.textContent = '';
    if (!show) return;
    for (const { p, days } of picks) {
      const b = el('button', 'ss-relay-btn'); b.type = 'button';
      b.appendChild(el('span', 'ss-relay-name', p.label));
      b.appendChild(el('span', 'ss-relay-when', SS.inDays(days)));
      b.addEventListener('click', () => addPreset(p));
      box.appendChild(b);
    }
  }

  /* ---------- shields: what is protected ---------- */
  const shields = () => S.shields;
  const shieldName = SS.listName; const shieldKind = SS.listKind;
  const now = (sh) => shields().find((x) => x.id === sh.id) || sh;        // a row may be a moment older than the settings
  function setShield(id, patch, soon) {
    save({ shields: shields().map((x) => (x.id === id ? Object.assign({}, x, patch) : x)) }, soon);
  }
  function segment(options, value, onChange, label) {
    const box = el('div', 'ss-seg'); box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', label);
    for (const [v, k] of options) {
      const b = el('button', '', t(k)); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(v === value));
      b.addEventListener('click', () => { if (v !== value) onChange(v); });
      box.appendChild(b);
    }
    return box;
  }
  const button = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const isSeries = (sh) => ['show', 'anime', 'custom'].includes(shieldKind(sh));
  /** Second line of a row: where the person is, or when it comes out, or what it is. */
  function subLine(sh) {
    if (isSeries(sh) && sh.upTo) return sh.season ? t('sub_se', sh.season, sh.upTo) : t('sub_ep', sh.upTo);
    return SS.kindLine(sh);
  }
  function finish(sh) { bye = sh.id; openTune = ''; setShield(sh.id, { on: false, done: new Date().toISOString().slice(0, 10) }); react('happy'); }
  const comeBack = (sh) => { if (bye === sh.id) bye = ''; setShield(sh.id, { on: true, done: undefined }); };
  /* The rows are drawn anew after every change. A half-typed field is never touched: the rows wait until it is left; the keyboard
     focus comes back to the same control of the same row. */
  let rowsLate = false; let down = false;        // down: a button is pressed and not let go yet; new rows now would take the press away
  addEventListener('pointerdown', () => { down = true; }, true);
  const up = () => { if (down) { down = false; if (rowsLate) setTimeout(render); } };
  for (const e of ['pointerup', 'pointercancel', 'keydown']) addEventListener(e, up, true);
  addEventListener('pointermove', (e) => { if (!e.buttons) up(); }, true);        // let go over a calendar of the browser: we are not told
  const inRow = () => { const a = document.activeElement; return a && a.closest && a.closest('.ss-shield') ? a : null; };
  const halfTyped = () => { const a = inRow(); return !!a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.dataset.was !== undefined && a.value !== a.dataset.was; };
  const controlKey = (e) => e.dataset.key || e.tagName + (e.getAttribute('aria-label') || e.textContent);
  function renderShields() {
    if (halfTyped() || down) { rowsLate = true; renderLibrary(); return; }
    rowsLate = false; const a = inRow(); const at = a && { id: a.closest('.ss-shield').dataset.id, key: controlKey(a) };
    drawRows();
    if (!at || inRow()) return;
    const card = Array.from(document.querySelectorAll('.ss-shield')).find((x) => x.dataset.id === at.id); if (!card) return;
    const same = Array.from(card.querySelectorAll('button, input, textarea, a')).find((x) => controlKey(x) === at.key) || card.querySelector('.ss-shield-main'); if (same) same.focus({ preventScroll: true });
  }
  function drawRows() {
    const list = $('shieldList'); const all = shields();
    list.textContent = '';
    const live = all.filter((x) => !x.done || x.id === bye); const done = all.filter((x) => x.done && x.id !== bye);
    if (!live.length) list.appendChild(el('div', 'ss-empty ss-hint', t('shields_none')));
    for (const sh of live) list.appendChild(sh.id === bye ? goodbye(sh) : row(sh));
    popped = '';
    $('doneBox').hidden = !done.length; $('doneTitle').textContent = t('done_box', num(done.length));
    const dl = $('doneList'); dl.textContent = '';
    for (const sh of done) { const r = el('div', 'ss-done-row'); r.append(el('span', 'ss-grow', shieldName(sh)), button('ss-link', t('btn_return'), () => comeBack(sh)), button('ss-link', t('shield_delete'), () => save({ shields: shields().filter((x) => x.id !== sh.id) }))); dl.appendChild(r); }
    renderLibrary();
  }
  /** "Finished it": MUTE says goodbye and tells how many spoilers of this title he hid (counted on this device). */
  function goodbye(sh) {
    const box = el('div', 'ss-bye'); box.dataset.id = sh.id; const n = Number((info.by || {})[sh.id]) || 0;
    const tx = el('div', 'ss-bye-text'); tx.setAttribute('role', 'status');
    tx.append(el('b', '', t('bye_t')), el('span', '', n ? t('bye_n', num(n)).replace(' ' + num(n), '\u00a0' + num(n)) : shieldName(sh)));
    const a = el('div', 'ss-bye-acts'); a.appendChild(button('ss-link', t('btn_return'), () => comeBack(sh)));
    if (n && !info.reviewDone) { const l = el('a', 'ss-link', t('review_btn')); l.href = reviewUrl(); l.target = '_blank'; l.rel = 'noopener noreferrer'; l.addEventListener('click', () => { api.storage.local.set({ reviewDone: true }); info.reviewDone = true; }); a.appendChild(l); }
    tx.appendChild(a); box.append(miniFace('salute'), tx); return box;
  }
  function row(sh) {
    const open = openTune === sh.id; const on = sh.on !== false; const name = shieldName(sh);
    const card = el('div', 'ss-shield' + (open ? ' ss-open' : '') + (on ? '' : ' ss-off')); card.dataset.id = sh.id;
    const head = el('div', 'ss-shield-head');
    const toggle = () => { openTune = open ? '' : sh.id; render(); };
    const nm = button('ss-shield-main', null, toggle); nm.title = name; nm.setAttribute('aria-expanded', String(open));
    const tl = el('span', 'ss-shield-title'); tl.appendChild(el('span', 'ss-shield-name', name)); if (sh.preset && SS.NEWS.lists.includes(sh.preset)) tl.appendChild(newTag());
    nm.append(tl, el('span', 'ss-shield-sub' + (popped === sh.id ? ' ss-pop' : ''), subLine(sh))); head.appendChild(nm);
    if (!on) head.appendChild(button('ss-btn', t('turn_on'), () => { setShield(sh.id, { on: true }); react('wink'); }));
    else if (isSeries(sh)) {
      if (sh.upTo) { const b = button('ss-btn ss-btn-main ss-plus', '+1', () => { popped = sh.id; setShield(sh.id, { upTo: Math.min(99999, (now(sh).upTo || 0) + 1) }); react('wink'); }); b.title = t('plus_title'); b.setAttribute('aria-label', name + ': ' + t('plus_title')); head.appendChild(b); }
      else if (shieldKind(sh) !== 'custom') head.appendChild(button('ss-btn ss-mark', t('btn_mark'), () => { openTune = sh.id; render(); const f = document.querySelector('.ss-open input[data-key="upTo"]'); if (f) f.focus(); }));
    } else {
      const days = SS.daysUntil(SS.releaseDay(sh));
      if (days === null || days < 0) head.appendChild(button('ss-btn ss-finish', t(shieldKind(sh) === 'game' ? 'btn_played' : 'btn_done'), () => finish(sh)));
    }
    const ch = button('ss-chev', null, toggle); ch.setAttribute('aria-label', t('card_tune') + ': ' + name); ch.setAttribute('aria-expanded', String(open)); head.appendChild(ch);
    card.appendChild(head);
    if (open) card.appendChild(tune(sh));
    return card;
  }
  function field(sh, key, type, label, attrs) {
    const lab = el('label', 'ss-field'); lab.appendChild(el('span', '', label));
    const f = el('input'); f.type = type; f.value = sh[key] || ''; f.dataset.key = key; f.dataset.was = f.value; Object.assign(f, attrs || {});
    f.addEventListener('change', () => {
      f.dataset.was = f.value;
      const n = parseInt(f.value, 10); const v = type === 'number' ? (n > 0 ? Math.min(n, +f.max || 99999) : undefined) : (DAY.test(f.value) ? f.value : '');
      const patch = { [key]: v };
      if (key === 'upTo' && v && !now(sh).season && shieldKind(sh) === 'show') patch.season = 1;       // a show always has a season: the first one if not said
      if (key === 'upTo') popped = sh.id;
      setShield(sh.id, patch, true);
    });
    lab.appendChild(f); return lab;
  }
  const HINT = { light: 'lv_light', spoilers: 'lv_spoilers', everything: 'lv_everything' };
  /** Everything about one title, under its row. */
  function tune(sh) {
    const box = el('div', 'ss-more'); const lv = SS.level(sh.mode);
    const g1 = el('div', 'ss-group'); g1.append(segment([['light', 'opt_light'], ['spoilers', 'opt_spoilers'], ['everything', 'opt_everything']], lv, (v) => setShield(sh.id, { mode: v }), t('level')), el('div', 'ss-hint', t(HINT[lv]))); box.appendChild(g1);
    if (isSeries(sh)) {
      const g = el('div', 'ss-group'); const two = el('div', 'ss-two'); two.append(field(sh, 'season', 'number', t('f_season'), { min: 1, max: 99, placeholder: '1' }), field(sh, 'upTo', 'number', t('f_episode'), { min: 0, max: 99999, placeholder: shieldKind(sh) === 'anime' ? '1190' : '3' }));
      g.append(el('div', 'ss-label', t('seen_to')), two); box.appendChild(g);
    }
    box.appendChild(keepVisible(sh));
    const g3 = el('div', 'ss-group'); g3.append(segment([['blur', 'opt_blur'], ['remove', 'opt_remove']], sh.action === 'remove' ? 'remove' : 'blur', (v) => setShield(sh.id, { action: v }), t('opt_action')));
    const dates = el('div', 'ss-two'); dates.append(field(sh, 'release', 'date', t('more_release')), field(sh, 'until', 'date', t('more_until'))); g3.appendChild(dates); box.appendChild(g3);
    if (!sh.preset) box.appendChild(editor(sh));
    const end = el('div', 'ss-ends');
    if (sh.on !== false) end.appendChild(button('ss-link', t('turn_off'), () => { openTune = ''; setShield(sh.id, { on: false }); }));
    if (isSeries(sh) && sh.on !== false) end.appendChild(button('ss-link ss-finish', t('btn_done'), () => finish(sh)));
    const yt = el('a', 'ss-link', t('yt_check')); yt.href = ytSearch(shieldName(sh)); yt.target = '_blank'; yt.rel = 'noopener noreferrer'; end.appendChild(yt);
    const del = button('ss-link ss-x', t('shield_delete'), () => {
      if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = t('shield_delete_sure'); del.classList.add('ss-sure'); return; }
      openTune = ''; save({ shields: shields().filter((x) => x.id !== sh.id) });
    });
    end.appendChild(del); box.appendChild(end); return box;
  }
  const KEEP = { trailers: 'keep_trailers', news: 'keep_news', memes: 'keep_memes' };
  /** 1.6 "keep visible": trailers, news, memes, own words. An explicit spoiler next to them stays covered (lib/words.js). */
  function keepVisible(sh) {
    const g = el('div', 'ss-group'); const lab = el('div', 'ss-label', t('keep_title')); if (markIsNew('keep')) lab.appendChild(newTag()); g.appendChild(lab);
    const chips = el('div', 'ss-chips'); const on = Array.isArray(sh.allow) ? sh.allow : [];
    const chip = (text, pressed, fn) => { const b = button('ss-chip', text, () => { markUsed('keep'); fn(); }); b.setAttribute('aria-pressed', String(pressed)); chips.appendChild(b); };
    for (const k of SS.ALLOW_KINDS) chip(t(KEEP[k]), on.includes(k), () => { const a = now(sh).allow || []; setShield(sh.id, { allow: on.includes(k) ? a.filter((x) => x !== k) : a.filter((x) => x !== k).concat(k) }); });
    const own = (x) => String(x.allowWords || '').split(/[\n,;]+/).map((y) => y.trim()).filter(Boolean); const words = own(sh);
    for (const w of words) chip(w, true, () => setShield(sh.id, { allowWords: own(now(sh)).filter((x) => x !== w).join('\n') }));
    const f = el('input'); f.type = 'text'; f.maxLength = 40; f.placeholder = t('keep_ph'); f.setAttribute('aria-label', t('keep_title') + ': ' + t('keep_ph')); f.className = 'ss-keep-own'; f.dataset.key = 'keep-own'; f.dataset.was = '';
    const put = () => { const v = f.value.replace(/[\n,;]+/g, ' ').trim(); if (!v || words.includes(v) || words.length >= 30) return; f.value = ''; markUsed('keep'); setShield(sh.id, { allowWords: own(now(sh)).concat(v).join('\n') }, true); };
    f.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); put(); } }); f.addEventListener('change', put);
    chips.appendChild(f); g.append(chips, el('div', 'ss-hint', t('keep_hint'))); return g;
  }
  function editor(sh) {
    const box = el('div', 'ss-group ss-edit');
    const fields = [['title', 'shield_edit', 1], ['names', 'custom_names_ph', 3]];
    if (sh.words) fields.push(['words', 'custom_words_ph', 2]);
    for (const [k, ph, rows] of fields) {
      const f = rows === 1 ? el('input') : el('textarea');
      if (rows > 1) f.rows = rows; else f.type = 'text';
      f.placeholder = t(ph); f.value = sh[k] || ''; f.dataset.key = k; f.dataset.was = f.value; f.spellcheck = false; f.setAttribute('aria-label', t(ph));
      let timer = 0;
      const keep = () => { clearTimeout(timer); timer = 0; f.dataset.was = f.value; saveQuiet(sh.id, { [k]: f.value.slice(0, 5000) }); };
      f.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(keep, 400); }); f.addEventListener('change', keep);        // left before the pause is over: saved at once
      box.appendChild(f);
    }
    box.appendChild(el('div', 'ss-hint', t('custom_names_hint')));
    return box;
  }
  /** Saves while the person is typing, without drawing the row again (the cursor would jump out). */
  function saveQuiet(id, patch) { S = Object.assign({}, S, { shields: shields().map((x) => (x.id === id ? Object.assign({}, x, patch) : x)) }); write(); }
  /** One field for everything: type a name, pick a ready list or add your own. */
  function renderLibrary() {
    const raw = $('libSearch').value.trim(); const list = $('libList'); list.textContent = ''; list.hidden = !raw;
    if (!raw) return;
    const have = new Set(shields().map((x) => x.preset).filter(Boolean));
    for (const p of SS.searchLists(raw)) {
      const b = button('', null, () => addPreset(p)); b.dataset.id = p.id;
      b.appendChild(el('span', 'ss-lib-name', p.label)); if (SS.NEWS.lists.includes(p.id)) b.appendChild(newTag());
      b.appendChild(el('span', 'ss-kind', have.has(p.id) ? t('lib_added') : t('kind_' + p.kind))); b.disabled = have.has(p.id);
      list.appendChild(b);
    }
    const own = button('ss-lib-own', null, () => addCustom(raw)); own.append(el('span', 'ss-lib-name', t('add_own', raw)), el('span', 'ss-kind', t('kind_custom'))); list.appendChild(own);
  }
  function addErr(text) { $('addErr').textContent = text; $('addErr').hidden = !text; }
  function addPreset(p) {
    if (shields().length >= SS.MAX_SHIELDS) { addErr(t('shields_max')); return; }
    addErr('');
    added = { name: p.label }; $('libSearch').value = '';
    save({ shields: shields().concat([SS.newReady(p)]) }); react('happy');
  }
  function addCustom(title) {
    if (shields().length >= SS.MAX_SHIELDS) { addErr(t('shields_max')); return; }
    addErr(''); added = { name: title.slice(0, 120) }; $('libSearch').value = '';
    save({ shields: shields().concat([SS.newOwn(title)]) }); react('happy');
  }
  function wireShields() {
    $('shieldList').addEventListener('focusout', () => setTimeout(() => { if (rowsLate) render(); }));
    $('libSearch').addEventListener('input', () => { addErr(''); renderLibrary(); if (!$('libList').hidden) $('addBox').scrollIntoView({ block: 'start' }); });   // the results are below the field: make room for them
    $('libSearch').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const b = $('libList').querySelector('button:not([disabled])'); if (b) b.click(); } });
  }

  async function start() {
    if (/Android/i.test(navigator.userAgent)) document.body.classList.add('ss-mobile');   // 1.5.1: narrow layout only on a phone, not by window width; first, before any await
    SS.applyI18n(document);
    document.documentElement.lang = (lang() || 'en').split('-')[0];
    const r = await api.storage.local.get({ settings: {} });
    S = SS.settingsOf(r.settings);
    drawFace(); wire();
    if (IN_TAB) { document.body.classList.add('ss-in-tab'); if (location.hash === '#backup') { $('adv').open = true; $('importBtn').scrollIntoView({ block: 'center' }); } }
    await Promise.all([refreshInfo(), refreshPage(), checkPermission(), refreshMore()]);
    render();
    api.storage.onChanged.addListener(async (c, area) => {
      if (area !== 'local') return;
      if (c.settings && c.settings.newValue && !isOwnEcho(c.settings.newValue)) { S = SS.settingsOf(c.settings.newValue); render(); }
      if (c.stats) { await refreshInfo(); render(); }
    });
  }
  start();
})();
