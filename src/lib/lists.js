/*!
 * Pure Spoiler Blocker — the person's lists: names, kinds, the search over ready lists, new entries (1.6: shared by the window and
 * the welcome page). No drawing here.
 */
(function (g) {
  'use strict';
  const SS = g.SS || (g.SS = {});
  SS.MAX_SHIELDS = 100;   // 1.5.0: all ready lists + room for own titles
  const ready = (id) => SS.LIBRARY.find((x) => x.id === id);
  SS.listName = function (sh) {
    if (sh.preset) { const p = ready(sh.preset); return p ? p.label : sh.preset; }
    const first = String(sh.title || '').split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean)[0];
    return sh.label || first || SS.t('my_words');
  };
  SS.listKind = (sh) => { const p = sh.preset && ready(sh.preset); return p ? p.kind : 'custom'; };
  /** Ready lists for what the person typed, the best match first: exact name, beginning, a word inside, then names in other languages. */
  SS.searchLists = function (text, max) {
    const q = SS.normalize(text, true).trim(); if (!q) return [];
    const score = (p) => {
      const n = SS.normalize(p.label, true).trim();
      return n === q ? 0 : n.startsWith(q) ? 1 : (' ' + n).includes(' ' + q) ? 2 : n.includes(q) || p.id.includes(q) ? 3 : (q.length >= 3 && SS.presetNamed(p.id, q)) ? 4 : 9;
    };
    return SS.LIBRARY.map((p) => ({ p, s: score(p) })).filter((x) => x.s < 9).sort((a, b) => a.s - b.s || a.p.label.localeCompare(b.p.label)).slice(0, max || 6).map((x) => x.p);
  };
  /** A season of a show or an anime is spoiled by almost any news about it: everything is hidden by default (1.1). */
  SS.newReady = (p) => ({ id: p.id, preset: p.id, mode: p.kind === 'anime' || p.kind === 'show' ? 'everything' : 'spoilers', action: 'blur', on: true });
  SS.newOwn = (title) => ({ id: 'own-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), title: String(title).slice(0, 2000), names: '', words: '', mode: 'spoilers', action: 'blur', on: true });
  /** The nearest releases from the package that the person does not follow yet: [{ p, days }]. */
  SS.nextReleases = function (shields, max, now) {
    const have = new Set((shields || []).map((x) => x.preset).filter(Boolean)); const out = [];
    for (const id of Object.keys(SS.RELEASES || {})) {
      const p = !have.has(id) && ready(id); const days = p ? SS.daysUntil(SS.RELEASES[id].date, now) : null;
      if (days !== null && days >= 0) out.push({ p, days });
    }
    return out.sort((a, b) => a.days - b.days).slice(0, max);
  };
  /** "tomorrow", "in 8 days" in the language of the texts. */
  SS.inDays = function (days) { try { return new Intl.RelativeTimeFormat(SS.t('pl_lang'), { numeric: 'auto' }).format(days, 'day'); } catch (e) { return days + ' d'; } };
  SS.kindLine = function (sh) {
    const days = SS.daysUntil(SS.releaseDay(sh)); const kind = SS.t('kind_' + SS.listKind(sh));
    return days !== null && days >= 0 ? kind + ' · ' + SS.t('pl_out', SS.inDays(days)) : kind;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
