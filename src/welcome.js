/*!
 * Pure Spoiler Blocker — the first page after the install (1.6): the person opens a practice plate and picks what to watch over.
 * Every press is saved at once; there is no "finish" button to forget.
 */
(function () {
  'use strict';
  const api = globalThis.browser && globalThis.browser.runtime ? globalThis.browser : globalThis.chrome;
  const t = SS.t; const PL = SS_PLATE; const $ = (id) => document.getElementById(id);
  // well-known titles for the first look; the nearest releases of this version stand before them
  const KNOWN = ['harry-potter-hbo', 'avengers-doomsday', 'gta6', 'one-piece', 'severance', 'last-of-us', 'jjk', 'dune-3'];
  const TILES = 8;
  let S = SS.settingsOf(null); let shown = [];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const isOn = (x) => x.on !== false && !x.done;
  SS.applyI18n(document);
  document.documentElement.lang = t('pl_lang');

  /* The practice plate: the same plate and the same two clicks as on the sites. */
  function practice() {
    const box = $('try'); let closed = false; let armed = 0;
    const words = { title: t('w_secret'), full: t('pl_show'), short: t('pl_show_s'), seen: '', sure: t('pl_sure'), sureS: t('pl_sure_s'), again: t('pl_again') };
    const cover = () => { closed = true; PL.mount([{ el: box, rect: box.getBoundingClientRect(), o: words }]); };
    const calm = () => { clearTimeout(armed); armed = 0; PL.state(box, false); };
    box.addEventListener('click', (e) => {
      if (e.composedPath().some((x) => x.localName === 'pss-undo')) { PL.back(box); return; }
      if (!closed) return;
      if (!armed) { PL.state(box, true); armed = setTimeout(calm, 4000); return; }
      clearTimeout(armed); armed = 0; closed = false; PL.open(box, 'cover'); PL.undo(box, t('pl_back'), false, cover);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && armed) calm(); });
    cover();
  }

  let queue = Promise.resolve();         // one change after another: three quick presses are three changes
  const change = (edit) => (queue = queue.then(() => apply(edit)).catch(() => {}));
  async function apply(edit) {          // always on top of what is saved now: the window may be open next to this page
    S = SS.settingsOf((await api.storage.local.get({ settings: {} })).settings);
    S = Object.assign({}, S, { shields: edit(S.shields) }); await api.storage.local.set({ settings: S }); render();
  }
  const add = (sh) => change((all) => (all.length >= SS.MAX_SHIELDS || all.some((x) => x.preset && x.preset === sh.preset) ? all.map((x) => (x.preset && x.preset === sh.preset ? Object.assign({}, x, { on: true, done: undefined }) : x)) : all.concat(sh)));
  const remove = (id) => change((all) => all.filter((x) => x.id !== id));
  function pickTiles() {
    const ids = SS.nextReleases([], 3).map((x) => x.p.id).concat(KNOWN).filter((id, i, a) => a.indexOf(id) === i && SS.LIBRARY.some((p) => p.id === id));
    return ids.slice(0, TILES);
  }
  function tile(sh, on) {
    const b = el('button', 'w-tile'); b.type = 'button'; b.dataset.id = sh.id; b.setAttribute('aria-pressed', String(on)); b.append(el('b', '', SS.listName(sh)), el('span', '', SS.kindLine(sh)));
    b.addEventListener('click', () => (on ? remove(sh.id) : add(sh))); return b;
  }
  function render() {
    const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.id : '';
    const live = S.shields.filter(isOn); const box = $('pick'); box.textContent = '';
    for (const id of shown) { const mine = live.find((x) => x.preset === id); box.appendChild(tile(mine || SS.newReady(SS.LIBRARY.find((p) => p.id === id)), !!mine)); }
    for (const sh of live) if (!shown.includes(sh.preset)) box.appendChild(tile(sh, true));
    const again = focus && box.querySelector(`[data-id="${CSS.escape(focus)}"]`); if (again) again.focus();
    $('sum').textContent = live.length ? t('w_sum', live.map(SS.listName).join(', ')) : '';
  }
  function search() {
    const raw = $('own').value.trim(); const list = $('found'); list.textContent = ''; list.hidden = !raw; if (!raw) return;
    const have = new Set(S.shields.filter(isOn).map((x) => x.preset));
    const row = (name, kind, off, fn) => { const b = el('button'); b.type = 'button'; b.disabled = off; b.append(el('span', 'ss-lib-name', name), el('span', 'ss-kind', kind)); b.addEventListener('click', () => { $('own').value = ''; search(); fn(); }); list.appendChild(b); };
    for (const p of SS.searchLists(raw, 4)) row(p.label, have.has(p.id) ? t('lib_added') : t('kind_' + p.kind), have.has(p.id), () => add(SS.newReady(p)));
    row(t('add_own', raw), t('kind_custom'), false, () => add(SS.newOwn(raw)));
  }
  (async () => {
    S = SS.settingsOf((await api.storage.local.get({ settings: {} })).settings); shown = pickTiles(); render(); practice();
    $('own').addEventListener('input', search);
    $('own').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const b = $('found').querySelector('button:not([disabled])'); if (b) b.click(); } });
    api.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.settings) { S = SS.settingsOf(c.settings.newValue); render(); } });
  })();
})();
