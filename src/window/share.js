/*!
 * Pure Spoiler Blocker — the window: sharing. A link to the store, a picture of the week, a spoiler link.
 * Nothing is sent by us: the person copies or posts it. `w` is the window itself (popup.js): its settings and small helpers.
 */
(function (g) {
  'use strict';
  const SS = g.SS; const t = SS.t; const $ = (id) => document.getElementById(id);
  g.SS_WINDOW = g.SS_WINDOW || {};
  g.SS_WINDOW.share = function (w) {
    /* ---------- sharing: a link to the store, a picture of the week, a spoiler link, a list code. Nothing is sent by us: the person copies or posts it ---------- */
    function wireShare() {
      $('shareBtn').addEventListener('click', async () => {
        const text = t('share_text');
        /* Copy first: on some systems the share sheet takes focus and closes this window, and then nothing after it would run. */
        const copied = await w.toClipboard(text + ' ' + w.shareUrl());
        w.note('shareNote', copied ? t('share_copied') : '');
        try { if (navigator.share) await navigator.share({ title: 'Pure Spoiler Blocker', text, url: w.shareUrl() }); } catch (e) { /* closed or not allowed: the text is already copied */ }
      });
      $('cardBtn').addEventListener('click', shareCard);
      $('slCopy').addEventListener('click', copySpoilerLink);
    }
    /** The picture is drawn here on a canvas from numbers on this device; it goes to the clipboard (or a file), not to a server. */
    async function drawCard() {
      try { await document.fonts.load('700 120px Archivo'); } catch (e) { /* the system font is fine */ }
      const c = document.createElement('canvas'); c.width = 1200; c.height = 630;
      const g = c.getContext('2d');
      const css = getComputedStyle(document.documentElement); const col = (v) => css.getPropertyValue(v).trim();
      const n = w.num(w.info().week || 0); const rw = SS.releaseWeek(w.shields(), SS.listName);
      g.fillStyle = col('--signal'); g.fillRect(0, 0, 1200, 630); g.fillStyle = '#0D1117';
      g.save(); g.translate(20, 250); g.rotate(-.1); g.scale(3.7, 3.7); drawMute(g); g.restore();
      g.textBaseline = 'alphabetic'; let size = 230; do { g.font = `700 ${size}px Archivo, system-ui, sans-serif`; size -= 10; } while (g.measureText(n).width > 600 && size > 60);
      g.fillText(n, 520, 270);
      wrap(g, rw ? t('card_title_release', rw.label) : t('card_title'), 526, 350, 620, 58, '700 50px Archivo, system-ui, sans-serif', 3);
      wrap(g, 'Spoiler Blocker', 526, 534, 640, 34, '700 28px system-ui, sans-serif', 1); wrap(g, t('card_foot'), 526, 572, 640, 32, '500 26px system-ui, sans-serif', 1);
      return c;
    }
    /** MUTE on a canvas: the same shapes as on the plate (content/plate.js), 120 × 120. */
    function drawMute(g) {
      const line = (d, w) => { g.lineWidth = w; g.strokeStyle = '#1C0502'; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
      const fill = (d, c) => { g.fillStyle = c; g.fill(new Path2D(d)); };
      fill('M36 4h48l32 32v48l-32 32H36L4 84V36z', '#B81C08'); line('M36 4h48l32 32v48l-32 32H36L4 84V36z', 2.5); fill('M40 13h40l27 27v40l-27 27H40L13 80V40z', '#FF3B1F');
      for (const x of [41, 79]) {
        const oval = (cx, cy, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.fill(); };
        oval(x, 51, 14, 16, '#fff'); g.lineWidth = 2; g.strokeStyle = '#1C0502'; g.stroke(); oval(x + 1.5, 52, 7.2, 8.4, '#0B0506'); oval(x + 4, 48.5, 2.1, 2.1, '#fff');
      }
      line('M29 27l23 -2', 7); line('M68 25l23 2', 7); fill('M41 79q19 5 38 0q-3 20 -19 20t-19 -20z', '#3A0503'); line('M41 79q19 5 38 0q-3 20 -19 20t-19 -20z', 4);
    }
    /** Text in lines no wider than `width`; what does not fit into `max` lines is cut with "…". */
    function wrap(g, text, x, y, width, step, font, max) {
      g.font = font; const words = /\s/.test(text) ? text.split(' ') : Array.from(text); const glue = /\s/.test(text) ? ' ' : ''; const lines = [''];
      for (const q of words) { const now = lines[lines.length - 1]; const next = now ? now + glue + q : q; if (now && g.measureText(next).width > width) lines.push(q); else lines[lines.length - 1] = next; }
      if (lines.length > max) { lines.length = max; lines[max - 1] = lines[max - 1].replace(/.{2}$/u, '…'); }
      lines.forEach((l, i) => g.fillText(l, x, y + i * step, width));
    }
    async function shareCard() {
      w.note('shareNote', '');
      const c = await drawCard();
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      if (!blob) return;
      try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); w.note('shareNote', t('card_copied')); return; } catch (e) { /* no image clipboard here: save a file instead */ }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'spoiler-shield-week.png';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      w.note('shareNote', t('card_saved'));
    }

    /* Spoiler link: the text goes into the part of the address after "#" (deflate + base64url, format of the page /s/). Only text we make ourselves. */
    async function deflate(u8) {
      const st = new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(st).arrayBuffer());
    }
    async function copySpoilerLink() {
      const about = $('slAbout').value.replace(/\s+/g, ' ').trim().slice(0, 80);
      const text = $('slText').value.trim().slice(0, 2000);
      if (!text) { w.note('slNote', t('sl_need')); $('slText').focus(); return; }
      const u = new TextEncoder().encode(JSON.stringify({ a: about, s: text }));
      let code = '1p' + SS.b64(u);
      if (typeof CompressionStream === 'function') { try { const z = await deflate(u); if (z.length < u.length) code = '1z' + SS.b64(z); } catch (e) { /* plain is fine */ } }
      w.note('slNote', (await w.toClipboard('https://mutespoilers.com/s/' + '#' + code)) ? t('sl_copied') : t('sl_hint'));
    }
    wireShare();
  };
  /** base64url: the format of spoiler links and list codes. */
  SS.b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
})(typeof globalThis !== 'undefined' ? globalThis : this);
