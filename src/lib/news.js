/*!
 * Pure Spoiler Blocker — what is new in this version (1.6). The window shows it once after an update; new lists carry the NEW tag
 * until the next version. tools/build.py stops the build when this file does not match the version, so it cannot be forgotten.
 *   lines — keys of translated texts (3 at most);  lists — ids of lists added in this version;  marks — new places in the window.
 */
(function (g) {
  'use strict';
  const SS = g.SS || (g.SS = {});
  SS.NEWS = {
    version: '1.6',
    lines: ['news_mute', 'news_episode', 'news_keep'],
    lists: ['stranger-than-heaven', 'the-rookie', 'ink', 'elsinore', 'spice-and-wolf-merchant-meets-the-wise-wolf-season-2', 'painter', 'river', 'the-take', 'cocomelon-the-movie', 'fable', 'vought-rising', 'gatto'],
    marks: ['keep'],
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
