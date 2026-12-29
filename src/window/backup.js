/*!
 * Pure Spoiler Blocker — the window: a backup file and a code of the lists. Everything that comes in is checked field by field.
 * Nothing is sent by us: the person copies or posts it. `w` is the window itself (popup.js): its settings and small helpers.
 */
(function (g) {
  'use strict';
  const SS = g.SS; const t = SS.t; const $ = (id) => document.getElementById(id);
  g.SS_WINDOW = g.SS_WINDOW || {};
  g.SS_WINDOW.backup = function (w) {
    /* ---------- backup and list code. Everything that comes in from a file or a pasted code is checked field by field (border of trust) ---------- */
    const DAY = /^\d{4}-\d{2}-\d{2}$/;
    const optDay = (d) => (DAY.test(d || '') ? d : undefined);
    /** One shield from outside → a clean one, or null. `withWords`: backups keep the right-click words, shared codes do not. */
    function cleanShield(x, withWords) {
      if (!x || typeof x !== 'object') return null;
      const preset = typeof x.preset === 'string' && SS.LIBRARY.some((p) => p.id === x.preset) ? x.preset : '';
      if (!preset && typeof x.title !== 'string' && !(withWords && typeof x.words === 'string')) return null;
      const id = preset || (typeof x.id === 'string' && /^[\w-]{1,60}$/.test(x.id) ? x.id : 'own-' + Math.random().toString(36).slice(2, 9));
      const up = parseInt(x.upTo, 10); const se = parseInt(x.season, 10);
      return { id, preset: preset || undefined, title: preset ? undefined : String(x.title || '').slice(0, 2000), names: preset ? undefined : String(x.names || '').slice(0, 5000),
        words: preset || !withWords ? undefined : String(x.words || '').slice(0, 5000), label: !preset && x.label ? String(x.label).slice(0, 60) : undefined,
        mode: SS.level(x.mode), action: x.action === 'remove' ? 'remove' : 'blur', on: x.on !== false, upTo: up > 0 && up < 100000 ? up : undefined, release: optDay(x.release), until: optDay(x.until),
        season: se > 0 && se < 100 ? se : undefined, done: optDay(x.done), allow: Array.isArray(x.allow) ? SS.ALLOW_KINDS.filter((k) => x.allow.includes(k)) : undefined,
        allowWords: withWords && typeof x.allowWords === 'string' ? x.allowWords.slice(0, 1300) : undefined };
    }
    function exportShields() {
      const data = { app: 'Pure Spoiler Shield', v: 1, shields: w.shields(), trusted: w.settings().trusted || '' };
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = 'spoiler-shield-backup.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
    async function importShields() {
      const f = $('importFile').files && $('importFile').files[0];
      $('importFile').value = '';
      if (!f || f.size > 200000) return w.note('backupNote', t('backup_bad'));
      try {
        const d = JSON.parse(await f.text());
        const list = (Array.isArray(d && d.shields) ? d.shields : []).map((x) => cleanShield(x, true)).filter(Boolean).slice(0, SS.MAX_SHIELDS);
        const seen = new Set(); for (let i = list.length - 1; i >= 0; i--) { const k = list[i].preset || list[i].id; if (seen.has(k)) list.splice(i, 1); else seen.add(k); }   // a backup may not hold the same list or id twice
        if (!list.length) return w.note('backupNote', t('backup_bad'));
        await w.save({ shields: list, trusted: typeof d.trusted === 'string' ? d.trusted.slice(0, 5000) : (w.settings().trusted || '') });
        w.note('backupNote', t('backup_done'));
      } catch (e) { w.note('backupNote', t('backup_bad')); }
    }
    /** Code of my lists: PSS1.<base64url of JSON>. Only ready lists and own titles with their names — never right-click words, dates or channels. */
    const CODE_MAX = 40000;   // the same limit is checked when a code is loaded
    function makeCode() {
      let code = '';
      for (const nameCap of [1500, 200, 0]) {   // very long name lists are shortened so that our own code can always be loaded again
        const s = w.shields().map((x) => (x.preset ? { p: x.preset, m: SS.level(x.mode), a: x.action === 'remove' ? 'remove' : 'blur' }
          : { t: String(x.title || '').slice(0, 300), n: String(x.names || '').slice(0, nameCap), m: SS.level(x.mode), a: x.action === 'remove' ? 'remove' : 'blur' })).filter((x) => x.p || x.t);
        code = 'PSS1.' + SS.b64(new TextEncoder().encode(JSON.stringify({ v: 1, s })));
        if (code.length <= CODE_MAX) break;
      }
      return code;
    }
    async function loadCode() {
      const raw = $('codeIn').value.replace(/\s+/g, '');
      if (!/^PSS1\.[A-Za-z0-9_-]{4,40000}$/.test(raw)) return w.note('codeNote', t('code_bad'));
      try {
        const u = raw.slice(5).replace(/-/g, '+').replace(/_/g, '/'); const bin = atob(u + '==='.slice((u.length + 3) % 4));
        const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
        if (!d || d.v !== 1 || !Array.isArray(d.s)) return w.note('codeNote', t('code_bad'));
        const ownKey = (x) => String(x.title || '').toLowerCase().replace(/\s+/g, ' ').trim();
        const have = new Set(w.shields().map((x) => (x.preset ? 'p:' + x.preset : 'o:' + ownKey(x))));   // the same code twice must not double the titles
        const fresh = []; let parsed = 0;
        for (const x of d.s.slice(0, SS.MAX_SHIELDS)) {
          if (!x || typeof x !== 'object') continue;
          const c = cleanShield(x.p ? { preset: x.p, mode: x.m, action: x.a } : { title: x.t, names: x.n, mode: x.m, action: x.a }, false);
          if (!c) continue;
          parsed++;
          const k = c.preset ? 'p:' + c.preset : 'o:' + ownKey(c);
          if (have.has(k)) continue;
          have.add(k);
          fresh.push(c);
        }
        if (!parsed) return w.note('codeNote', t('code_bad'));
        if (!fresh.length) return w.note('codeNote', t('code_have'));
        const room = Math.max(0, SS.MAX_SHIELDS - w.shields().length);
        if (!room) return w.note('codeNote', t('shields_max'));
        await w.save({ shields: w.shields().concat(fresh.slice(0, room)) });
        $('codeIn').value = '';
        w.note('codeNote', t('code_done', fresh.slice(0, room).length));
      } catch (e) { w.note('codeNote', t('code_bad')); }
    }
      $('exportBtn').addEventListener('click', exportShields);
      /* 1.5.0: in Firefox the file picker closes the small window before the file is read, so the import opens in a tab there. */
      $('importBtn').addEventListener('click', () => {
        if (w.isFirefox && !w.inTab) { w.api.tabs.create({ url: w.api.runtime.getURL('popup.html?tab=1#backup') }).catch(() => {}); window.close(); return; }
        $('importFile').click();
      });
      $('importFile').addEventListener('change', importShields);
      $('codeCopy').addEventListener('click', async () => w.note('codeNote', (await w.toClipboard(makeCode())) ? t('code_copied') : t('code_bad')));
      $('codeLoad').addEventListener('click', loadCode);
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
