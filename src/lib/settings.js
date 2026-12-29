/*!
 * Pure Spoiler Blocker — the settings and their default values, in one place (1.6; before, four files kept their own copies).
 * Used by the page script, the window, the welcome page and the background.
 */
(function (g) {
  'use strict';
  const SS = g.SS || (g.SS = {});
  /** A fresh copy every time: nobody can change the defaults by accident. */
  SS.defaults = () => ({
    enabled: true, comments: true, media: false, hideAI: true, brand: true, everywhere: true,
    pausedUntil: 0, protectUntil: '', offSites: [], trusted: '', blocked: '',
    shields: [{ id: 'gta6', preset: 'gta6', mode: 'spoilers', action: 'blur', on: true }],
  });
  /** What is saved, with the defaults for everything that is missing or broken. */
  SS.settingsOf = function (saved) {
    const s = Object.assign(SS.defaults(), saved && typeof saved === 'object' ? saved : {});
    s.shields = Array.isArray(s.shields) ? s.shields.filter((x) => x && typeof x === 'object') : SS.defaults().shields;
    if (!Array.isArray(s.offSites)) s.offSites = [];
    return s;
  };
  SS.isPaused = (s, now) => !!s.pausedUntil && (now || Date.now()) < s.pausedUntil;
})(typeof globalThis !== 'undefined' ? globalThis : this);
