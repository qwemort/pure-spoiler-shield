/*!
 * Pure Spoiler Blocker — what the page script remembers about blocks (1.6: taken out of shield.js).
 *  - opened: what the person opened with two clicks stays open on this page;
 *  - "not a spoiler": what the person marked as harmless is never covered again. Kept on this device only and only as short
 *    codes (a hash of the post's own number, or of its text): no text and no address is written down. One mark opens one post:
 *    never its neighbours, the next episode of the same series or the video the comment stands under.
 */
(function (g) {
  'use strict';
  const SS = g.SS;
  const MAX = 500;
  // The number of one video / post inside its address. Links to authors, playlists, tags give nothing.
  const ITEM = {
    youtube: [/[?&]lc=([\w.-]{10,60})/, /^(?!.*[?&]index=).*[?&]list=([\w-]{10,60})/, /[?&]v=([\w-]{6,20})/, /\/shorts\/([\w-]{6,20})/, /\/post\/([\w-]{10,60})/],      // a comment's own number stands before the video's; a playlist card is not the video it starts with reddit: [/\/comments\/(\w{4,12})(?:\/[^/]*\/(\w{4,12}))?/], x: [/\/status\/(\d{5,25})/],
    tiktok: [/\/(?:video|photo)\/(\d{5,25})/], instagram: [/\/(?:p|reel|reels)\/([\w-]{5,20})/],
  };
  const COMMENT = { youtube: 'ytd-comment-view-model, ytd-comment-renderer, ytm-comment-renderer' };        // its links also lead to the video: they are not its number
  // Numbers that change on their own ("2 days ago", "1.2M views"): not a part of what a post says. The rest ("episode 1191") stays.
  const LIVE = / \d+(?: \d+)* ?(?:k|m|b|mln|tys|mio|bn|тыс|тис|млн|views?|view|likes?|comments?|replies|reply|points?|votes?|upvotes?|sec|secs|seconds?|min|mins|minutes?|h|hr|hrs|hours?|d|days?|w|weeks?|mo|months?|y|yr|years?|ago|просмотр\S*|перегляд\S*|лаик\S*|вподоб\S*|комментар\S*|коментар\S*|ответ\S*|відповід\S*|сек\S*|мин\S*|хв\S*|час|часа|часов|год|годин\S*|дн\S*|день|дні|недел\S*|тижн\S*|месяц\S*|місяц\S*|года|лет|рок\S*|назад|тому|wyswietl\S*|godzin\S*|dni|dzien|tygodni\S*|miesi\S*|lat|temu|aufrufe|std|stunden?|tagen?|wochen?|monaten?|jahren?|vues|heures?|jours?|semaines?|mois|ans|visualiza\S*|visualizz\S*|vistas|horas?|dias?|semanas?|mes|meses|anos?|ore|ora|giorn\S*|settiman\S*|mesi|anni|goruntuleme|saat|dakika|gun|hafta|ay|yil|once)(?= )/g;
  function hash(s) {                 // cyrb53: 53 bits are enough to tell 500 posts apart
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  /** site: 'youtube' | … ; textOf(el, max) → the block's text. */
  g.SS_MEMORY = function (site, textOf) {
    let opened = new WeakMap(); let harmless = new Set();
    const linkOf = (el) => { const a = el.matches && el.matches('a[href]') ? el : (el.querySelector ? el.querySelector('a[href]') : null); return a ? String(a.getAttribute('href') || '').split('#')[0].slice(0, 200) : ''; };
    const headOf = (el) => SS.normalize(textOf(el, 300)).slice(0, 40);
    function itemIn(address) {
      for (const re of ITEM[site] || []) { const m = re.exec(address || ''); if (m) return 'i:' + hash(site + ':' + (m[2] || m[1])); }
      return '';
    }
    /** The code of a block: its own post number; without one (or with several posts inside) — its text. '' when there is nothing to tell it by. */
    function codeOf(el) {
      const items = new Set(); let first = ''; const c = COMMENT[site] && el.closest(COMMENT[site]);
      if (c) { const a = c.querySelector('a[href*="lc="]'); const k = a ? itemIn(a.getAttribute('href')) : ''; if (k) return k; } else if (ITEM[site]) for (const a of [el, ...el.querySelectorAll('a[href]')]) {
        const h = a.matches('a[href]') ? a.getAttribute('href') : ''; const k = h ? itemIn(h) : ''; if (!k) continue;
        items.add(k); first = first || k; if (items.size > 1) break;
      }
      if (items.size === 1) return first;
      const text = SS.normalize(textOf(el, 1200), true).replace(LIVE, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
      return text.length >= 12 ? 't:' + hash(site + ':' + text) : '';
    }
    const this_ = {
      forgetOpened() { opened = new WeakMap(); },
      open(el) { const id = linkOf(el); opened.set(el, { url: location.href, id, head: id ? '' : headOf(el) }); },
      close(el) { opened.delete(el); },
      /** Opened here and still showing the same thing (a site reuses its blocks for new content). */
      isOpen(el) {
        const o = opened.get(el); if (!o) return false;
        if (o.url !== location.href || (o.id ? linkOf(el) !== o.id : headOf(el) !== o.head)) { opened.delete(el); return false; }
        return true;
      },
      load(list) { harmless = new Set(Array.isArray(list) ? list.filter((x) => typeof x === 'string' && /^[it]:[a-z0-9]{1,14}$/.test(x)).slice(-MAX) : []); },
      codeOf, pageCode: () => itemIn(location.href.replace(/([?&])(?:lc|list)=[^&#]*/g, '$1')), any: () => harmless.size > 0, knows: (code) => !!code && harmless.has(code),
      isHarmless: (el) => harmless.size > 0 && harmless.has(codeOf(el)),
      isPageHarmless: () => harmless.size > 0 && harmless.has(this_.pageCode()),
      /** The list to save after adding these codes: the newest at the end, not more than MAX. */
      with(codes) { for (const k of codes) { harmless.delete(k); if (k) harmless.add(k); } const l = Array.from(harmless).slice(-MAX); harmless = new Set(l); return l; },
    };
    return this_;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
