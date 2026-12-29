// Pure Spoiler Shield — end-to-end test in a real Chromium with the extension loaded.
//   python3 spoilershield/tools/build.py && node spoilershield/tests/ss-test.mjs
// Test pages copy the structure of YouTube / Reddit / X / Google (tests/site); hosts *.test point to a local server.
// The test build runs the page script on *.test and has access to all sites (a headless browser cannot answer
// permission prompts). The store package keeps the real sites only (build.py checks that).
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'tests', 'site');
const EXT = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-ext-'));
fs.cpSync(path.join(ROOT, 'release', 'chrome'), EXT, { recursive: true });
const man = JSON.parse(fs.readFileSync(path.join(EXT, 'manifest.json'), 'utf8'));
man.content_scripts[0].matches = ['*://*.youtube.test/*', '*://*.reddit.test/*', '*://*.x.test/*'];
man.host_permissions.push('<all_urls>');
fs.writeFileSync(path.join(EXT, 'manifest.json'), JSON.stringify(man));

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://' + req.headers.host); const h = u.hostname;
  let f = 'news.html';
  if (h.includes('youtube')) f = u.pathname.startsWith('/watch') ? (u.searchParams.get('v') === '9' ? 'yt-watch-normal.html' : 'yt-watch.html') : 'yt-home.html';
  else if (h.includes('reddit')) f = u.pathname.includes('/comments/') ? 'reddit-post.html' : 'reddit.html';
  else if (h.includes('x.test')) f = 'x.html';
  else if (h.includes('google')) f = 'google.html';
  else if (h.includes('tiktok')) f = u.pathname.includes('/video/') ? 'tiktok-video.html' : 'tiktok-search.html';
  else if (h.includes('instagram')) f = 'instagram.html';
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(fs.readFileSync(path.join(SITE, f)));
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const P = server.address().port;
const url = (host, p = '/') => `http://${host}:${P}${p}`;

let pass = 0, fail = 0;
const ok = (c, n, x) => { if (c) { pass++; console.log('  ok  ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? '  → ' + JSON.stringify(x).slice(0, 300) : '')); } };

const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'ss-p-')), {
  channel: 'chromium', headless: true, viewport: { width: 1100, height: 900 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--host-resolver-rules=MAP *.test 127.0.0.1']
});
const errors = [];
const netFromExtension = [];   // 1.4: the extension itself must not make a single network request
ctx.on('request', (r) => { const u = r.url(); let fromExt = false; try { fromExt = !!r.serviceWorker() || (r.frame() && r.frame().url().startsWith('chrome-extension://')); } catch (e) { fromExt = false; } if (fromExt && /^(https?|wss?|ftp):/.test(u)) netFromExtension.push(u); });
ctx.on('page', (pg) => pg.on('pageerror', (e) => errors.push(pg.url().slice(0, 60) + ': ' + e.message)));
let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); for (let i = 0; i < 50 && !(await sw.evaluate(() => !!(globalThis.chrome && chrome.storage))); i++) await new Promise((r) => setTimeout(r, 100));   // the worker is a module since 1.6: give it a moment to start
const ID = sw.url().split('/')[2];
await new Promise((r) => setTimeout(r, 800));
let welcome;
for (let i = 0; i < 40 && !welcome; i++) { welcome = ctx.pages().find((p) => p.url().includes('welcome.html')); if (!welcome) await new Promise((r) => setTimeout(r, 200)); }
ok(!!welcome, 'welcome page opens on install');
{ // 1.6: the practice plate and the first choice
  const W = welcome; await W.waitForSelector('#pick .w-tile'); const st = () => W.evaluate(() => chrome.storage.local.get('settings').then((r) => r.settings)); const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  ok(await W.locator('#pick .w-tile').count() === 8 && await W.evaluate(() => !!document.querySelector('#try > pss-plate')), 'welcome: eight titles and a covered practice block');
  await W.click('#try'); ok(await W.evaluate(() => document.querySelector('#try > pss-plate').shadowRoot.querySelector('.in').dataset.state) === 'armed', 'welcome: first click asks'); await W.click('#try'); await pause(1000);
  ok(await W.evaluate(() => !document.querySelector('#try > pss-plate') && !!document.querySelector('#try > pss-undo')), 'welcome: second click opens it');
  await W.click('.w-tile[data-id="severance"]'); await pause(150); ok((await st()).shields.some((x) => x.preset === 'severance' && x.on), 'welcome: one press adds a list');
  await W.fill('#own', 'fri'); await W.locator('#found button').first().click(); await pause(150); await W.fill('#own', 'My Show'); await W.press('#own', 'Enter'); await pause(150);
  { const sh = (await st()).shields; ok(sh.some((x) => x.preset === 'frieren') && sh.some((x) => x.title === 'My Show') && (await W.locator('#sum').textContent()).includes('My Show'), 'welcome: the field finds a list and takes an own title', sh.map((x) => x.id)); }
  for (const x of ['severance', 'frieren']) { await W.click(`.w-tile[data-id="${x}"]`); await pause(120); }
  { const sh = (await st()).shields; const own = sh.find((x) => x.title === 'My Show'); await W.click(`.w-tile[data-id="${own.id}"]`); await pause(150); const left = (await st()).shields; ok(left.length === 1 && left[0].id === 'gta6', 'welcome: a second press takes it back', left); }
}
const ext = await ctx.newPage(); await ext.goto(`chrome-extension://${ID}/popup.html`);
const setSettings = (patch) => ext.evaluate(async (p) => { const { settings } = await chrome.storage.local.get('settings'); await chrome.storage.local.set({ settings: Object.assign({}, settings, p) }); }, patch);
const GTA = (p) => Object.assign({ id: 'gta6', preset: 'gta6', mode: 'spoilers', action: 'blur', on: true }, p || {});
const setShields = (list) => setSettings({ shields: list });
const getSettings = async () => (await ext.evaluate(() => chrome.storage.local.get('settings'))).settings;
const veiled = (page, sel) => page.$eval(sel, (e) => e.classList.contains('pss-veil')).catch(() => 'missing');
const gone = (page, sel) => page.$eval(sel, (e) => getComputedStyle(e).display === 'none');
const label = (page, sel) => page.$eval(sel, (e) => e.dataset.pssLabel || '');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

console.log('1. YouTube home, "spoilers only"');
const yt = await ctx.newPage(); await yt.goto(url('www.youtube.test')); await wait(700);
ok(await veiled(yt, '#v1') === true, 'GTA 6 ENDING EXPLAINED is hidden');
ok(await veiled(yt, '#v2') === false, 'GTA 6 trailer reaction stays (spoilers only)');
ok(await veiled(yt, '#v3') === false, 'pasta stays');
ok(await veiled(yt, '#v4') === false, '"Jason Momoa … ending" stays (not the game)');
ok(await veiled(yt, '#v5') === true, '"gta6 leaked cutscene" split over spans is hidden');
ok(await veiled(yt, '#v7') === true, 'spoiler only in the thumbnail label (aria-label) is hidden');
ok(await veiled(yt, '#v6') === true, 'card added later (infinite scroll) is hidden');
ok((await label(yt, '#v1')).includes('Hidden by list: GTA VI'), 'caption names the list', await label(yt, '#v1'));
{ const cap = [await label(yt, '#v1'), await label(yt, '#v5')].join(' ').toLowerCase(); ok(!/leak|ending|cutscene|spoiler|dies|plot/.test(cap), '1.4: a caption never shows the word that matched (the word itself may be a spoiler)', cap); }
ok(await yt.$eval('#v1', (e) => e.getAttribute('aria-hidden')) === 'true', 'veiled card is hidden from screen readers too');
ok(await gone(yt, '#s1') === true && await gone(yt, '#s2') === true && await gone(yt, '#s3') === false, '1.2: search suggestions naming the title hidden (any), "pasta recipe" stays');
const cover = await yt.$eval('#v1', (e) => { const c = getComputedStyle(e, '::after'); return [c.backgroundColor, c.backdropFilter]; });
ok(['rgb(21, 26, 33)', 'rgb(243, 244, 241)'].includes(cover[0]) && cover[1] === 'none', '1.6: the cover under the plate is solid (no glass: text cannot be read through it)', cover);
// link under the veil must not open; first click arms, second shows
await yt.click('#v1'); await wait(100);
ok(yt.url() === url('www.youtube.test'), 'click on the veil does not open the video');
ok((await label(yt, '#v1')).startsWith('Click again'), 'first click asks to confirm', await label(yt, '#v1'));
await yt.click('#v1'); await wait(100);
ok(await veiled(yt, '#v1') === false, 'second click shows it');
await yt.evaluate(() => window.recycle()); await wait(300);
ok(await veiled(yt, '#v1') === false, 'recycled card with new harmless content stays visible');
await yt.evaluate(() => { const a = document.querySelector('#v3 #video-title'); a.textContent = 'GTA VI who dies at the end'; }); await wait(300);
ok(await veiled(yt, '#v3') === true, 'card whose text changes into a spoiler gets hidden');

console.log('2. "Everything about GTA VI" and own words');
await setShields([GTA({ mode: 'everything' })]); await wait(500);
ok(await veiled(yt, '#v2') === true, 'everything mode: trailer reaction hidden too');
ok(await gone(yt, '#s2') === true, 'everything mode: "gta 6 release date pc" suggestion hidden');
ok(await veiled(yt, '#v4') === false, 'everything mode: Jason Momoa still fine');
await setShields([GTA()]); await wait(500);
ok(await veiled(yt, '#v2') === false, 'back to spoilers only: trailer visible again');
ok(await yt.$eval('#v2', (e) => e.getAttribute('aria-hidden')) !== 'true', 'shown again: screen-reader state restored');

console.log('2b. Own shields, free limit, right-click words, "hide completely"');
const setTitle = (sel, text) => yt.evaluate(([q, v]) => { document.querySelector(q + ' #video-title').textContent = v; }, [sel, text]);
await setTitle('#v3', 'Severance season 2 finale explained'); await wait(300);
ok(await veiled(yt, '#v3') === false, 'without a shield, Severance finale stays');
await setShields([GTA(), { id: 'own-1', title: 'Severance, Разделение', names: 'Helly', mode: 'spoilers', action: 'blur', on: true }]); await wait(500);
ok(await veiled(yt, '#v3') === true && (await label(yt, '#v3')).includes('Severance') && (await label(yt, '#v3')).includes('Hidden by your title'), 'own shield hides "Severance … finale", caption names the person\'s own title', await label(yt, '#v3'));
const OWN = (i, title) => ({ id: 'own-' + i, title, names: '', mode: 'everything', action: 'blur', on: true });
await setTitle('#v3', 'Pluribus episode 5 trailer'); await wait(300);
await setShields([GTA(), OWN(1, 'Severance'), OWN(2, 'Pluribus')]); await wait(500);
ok(await veiled(yt, '#v3') === true, 'free 1.1: second own title works');
await setTitle('#v3', 'Andor rewatch'); await wait(300);
await setShields([GTA(), OWN(1, 'Severance'), OWN(2, 'Pluribus'), OWN(3, 'Silo'), OWN(4, 'Andor')]); await wait(500);
ok(await veiled(yt, '#v3') === true, '1.4: the 4th own title works too (no limit)');
await setTitle('#v3', 'House of the Dragon season 3 finale: Rhaenyra'); await wait(300);
await setShields([GTA(), { id: 'house-dragon', preset: 'house-dragon', mode: 'spoilers', action: 'blur', on: true }]); await wait(500);
ok(await veiled(yt, '#v3') === true, 'ready lists work');
ok(await veiled(yt, '#v8') === true, 'spoiler from any channel is hidden (trusted list is empty)');
await setShields([GTA()]); await wait(300);
await setTitle('#v3', 'Best risotto in town'); await wait(300);
const aw = await ext.evaluate(() => chrome.runtime.sendMessage({ type: 'pss:addWords', text: 'risotto' }));
await wait(500);
const sAfter = await getSettings();
ok(aw && aw.ok && sAfter.shields.some((x) => !x.preset && /risotto/.test(x.words)), 'right-click "Hide as spoiler" adds the word to an own shield', [aw, sAfter.shields]);
ok(await veiled(yt, '#v3') === true, 'the right-click word is hidden at once');
await setTitle('#v3', 'How to cook pasta in 10 minutes');
await setShields([GTA({ action: 'remove' })]); await wait(500);
ok(await gone(yt, '#v1') === false, 'a card you already opened is not removed');
await setTitle('#v2', 'GTA 6 ending leaked'); await wait(400);
ok(await gone(yt, '#v2') === true, '"hide completely": spoiler card removed from the page');
await setTitle('#v2', 'GTA 6 trailer 3 reaction'); await wait(400);
ok(await gone(yt, '#v2') === false, 'removed card comes back when its text becomes harmless');
await setShields([GTA()]); await wait(400);

console.log('3. Pause, off on this site, main switch');
await setSettings({ pausedUntil: Date.now() + 600000 }); await wait(400);
ok((await yt.$$('.pss-veil')).length === 0, 'pause: everything visible');
await setSettings({ pausedUntil: 0 }); await wait(400);
ok(await veiled(yt, '#v5') === true, 'resume: hidden again');
await setSettings({ offSites: ['youtube'] }); await wait(400);
ok((await yt.$$('.pss-veil')).length === 0, 'off on YouTube: nothing hidden there');
await setSettings({ offSites: [] }); await setSettings({ enabled: false }); await wait(400);
ok((await yt.$$('.pss-veil, .pss-gone')).length === 0, 'main switch off: nothing hidden');
await setSettings({ enabled: true }); await wait(400);

console.log('4. YouTube watch page: player, title, comments');
const w = await ctx.newPage(); await w.goto(url('www.youtube.test', '/watch?v=1')); await wait(700);
ok(await veiled(w, '#player-container-outer') === true, 'spoiler video: player hidden');
ok((await label(w, '#player-container-outer')).includes('This video may spoil'), 'player label');
ok(await veiled(w, 'ytd-watch-metadata') === true, 'title hidden too');
ok(await w.$eval('#comments', (e) => e.classList.contains('pss-fold')), 'comments folded on a GTA video');
ok(await w.$eval('#c2', (e) => e.getClientRects().length === 0), 'folded comments are not shown');
await w.click('#comments'); await w.click('#comments'); await wait(200);
ok(!(await w.$eval('#comments', (e) => e.classList.contains('pss-fold'))), 'two clicks open the comments');
ok(await veiled(w, '#c1') === true, 'but "Jason dies at the end" is still hidden (GTA page context)');
ok(await veiled(w, '#c2') === false, 'normal comment visible');
await w.click('#player-container-outer'); await w.click('#player-container-outer'); await wait(200);
ok(await veiled(w, '#player-container-outer') === false && await veiled(w, 'ytd-watch-metadata') === false, 'two clicks show the video and title');
const n = await ctx.newPage(); await n.goto(url('www.youtube.test', '/watch?v=9')); await wait(600);
ok(await veiled(n, '#player-container-outer') === false, 'normal video: player visible');
ok(!(await n.$eval('#comments', (e) => e.classList.contains('pss-fold'))), 'normal video: comments not folded');
ok(await veiled(n, '#c2') === true, 'normal video: a GTA spoiler comment is still hidden');
// 1.5.0: end screen of a finished video (review 22.11): the new grid tile and the "Up next" card are covered where they sit
ok(await veiled(n, '#ew1') === true && await veiled(n, '#ew2') === false, 'end screen: GTA tile hidden, other tile shown (1.5.0)');
ok(await veiled(n, '#upn') === true, 'end screen: "Up next" card with GTA hidden (1.5.0)');
ok(await n.$eval('#ew1', (e) => { const r = e.getBoundingClientRect(); const p = document.getElementById('movie_player').getBoundingClientRect(); return getComputedStyle(e).position === 'absolute' && Math.round(r.left - p.left) === 330 && Math.round(r.top - p.top) === 200; }), 'end screen: a covered tile stays in its place (absolute kept, 1.5.0)');
await setSettings({ comments: false }); await w.reload(); await wait(600);
ok(!(await w.$eval('#comments', (e) => e.classList.contains('pss-fold'))), 'setting off: comments not folded');
await setSettings({ comments: true });

console.log('5. Reddit and X');
const r = await ctx.newPage(); await r.goto(url('www.reddit.test')); await wait(600);
ok(await veiled(r, '#p1') === true && await veiled(r, '#p2') === false, 'Reddit: spoiler post hidden, other stays');
await setSettings({ media: true }); await wait(400);
ok(await veiled(yt, '#logo') === false && await yt.$eval('#logoimg', (e) => !e.closest('.pss-veil')), 'pictures on: the site logo is never covered (1.1)');
await setSettings({ media: false }); await wait(300);
ok(await veiled(r, '#p3') === true, 'Reddit: Russian "ГТА 6 концовка" hidden');
const rp = await ctx.newPage(); await rp.goto(url('www.reddit.test', '/r/GTA6/comments/9/')); await wait(600);
ok(await rp.$eval('#tree', (e) => e.classList.contains('pss-fold')), 'Reddit post about the game: comment tree folded');
await rp.click('#tree'); await rp.click('#tree'); await wait(200);
ok(await veiled(rp, '#c1 [slot="comment"]') === true && await veiled(rp, '#c2 [slot="comment"]') === false, 'Reddit: "who betrays Jason" hidden after opening, "looks great" visible');
const x = await ctx.newPage(); await x.goto(url('x.test', '/home')); await wait(600);
ok(await veiled(x, '#t1') === true && await veiled(x, '#t2') === false, 'X: spoiler post hidden, other stays');
ok(await gone(x, '#tr1') === true && await gone(x, '#tr2') === false, 'X: trend "GTA 6 ending" removed, other trend stays');

await setSettings({ media: true }); await wait(300);
await rp.evaluate(() => { const p = document.createElement('shreddit-post'); p.setAttribute('post-title', 'Look at this screenshot'); const a = document.createElement('a'); a.id = 'pic'; a.href = '#'; const i = document.createElement('img'); i.width = 200; i.height = 120; i.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='; a.appendChild(i); p.appendChild(a); document.body.appendChild(p);
  const b = document.createElement('a'); b.id = 'pic2'; b.href = '#'; const j = document.createElement('img'); j.width = 200; j.height = 120; j.src = i.src; b.appendChild(j); document.body.appendChild(b); }); await wait(400);
await rp.bringToFront(); await wait(300);   // a page in the background draws its frames late
ok(await veiled(rp, '#pic') === true, 'pictures toggle: a post picture on a page about the game is blurred');
ok(await veiled(rp, '#pic2') === false, '1.2: a picture outside posts (menus, panels) stays');
await setSettings({ media: false });

console.log('6. Counter');
await wait(600);
const total = (await ext.evaluate(() => chrome.storage.local.get('stats'))).stats.total;
ok(total >= 10, 'total counter counts hidden blocks', total);
const tabs = await ext.evaluate(async () => (await chrome.tabs.query({})).map((t) => [t.id, t.url]));
const ytId = tabs.find((t) => t[1] === url('www.youtube.test'))[0];
const badge = await ext.evaluate((id) => chrome.action.getBadgeText({ tabId: id }), ytId);
ok(Number(badge) > 0, 'badge on the YouTube tab shows a number', badge);

console.log('7. Every site: free since 1.4, after the person allows it');
await setSettings({ everywhere: false });
await ext.evaluate(() => chrome.runtime.sendMessage({ type: 'pss:sync' })); await wait(300);
const g = await ctx.newPage(); await g.goto(url('www.google.test', '/search?q=gta+6')); await wait(500);
ok((await g.$$('.pss-veil, .pss-gone')).length === 0, 'every-site switch off: Google is not touched');
await setSettings({ everywhere: true }); await wait(300);
const old = await ext.evaluate(() => chrome.runtime.sendMessage({ type: 'pss:activate', key: 'PSPOIL-DEV9-2026-TEST' })).catch(() => null);
ok(!old || old.ok === false, '1.4: the license messages are gone');
const info0 = await ext.evaluate(() => chrome.runtime.sendMessage({ type: 'pss:info' }));
ok(info0.pro === undefined && info0.everywhereGranted === true && typeof info0.week === 'number', 'info has no Pro, has the week counter', info0);
await setTitle('#v3', 'House of the Dragon season 3 finale: Rhaenyra');
await setShields([GTA(), { id: 'own-1', title: 'Severance', names: '', mode: 'spoilers', action: 'blur', on: true }, { id: 'own-2', title: 'Pluribus', names: '', mode: 'everything', action: 'blur', on: true }, { id: 'house-dragon', preset: 'house-dragon', mode: 'spoilers', action: 'blur', on: true }]); await wait(600);
ok(await veiled(yt, '#v3') === true, 'ready list House of the Dragon works');
await setShields([GTA(), OWN(1, 'Severance'), OWN(2, 'Pluribus'), OWN(3, 'Silo'), OWN(4, 'Andor')]); await setTitle('#v3', 'Andor rewatch'); await wait(500);
ok(await veiled(yt, '#v3') === true, 'the 4th own title works');
await setSettings({ trusted: '@TrustedGuy' }); await wait(500);
ok(await veiled(yt, '#v8') === false && await veiled(yt, '#v5') === true, 'trusted: a channel you trust is not hidden, others are');
await setSettings({ trusted: '' }); await wait(400);
ok(await veiled(yt, '#v8') === true, 'trusted list emptied: hidden again');
await setTitle('#v3', 'One Piece episode 1150 review');
await setShields([GTA(), { id: 'one-piece', preset: 'one-piece', mode: 'everything', action: 'blur', on: true, upTo: 1190 }]); await wait(500);
ok(await veiled(yt, '#v3') === false, '"watched up to 1190": episode 1150 shown');
await setTitle('#v3', 'Ван Пис 1197 — разбор'); await wait(400);
ok(await veiled(yt, '#v3') === true, '"watched up to 1190": 1197 hidden');
await setTitle('#v3', 'How to cook pasta in 10 minutes'); await setShields([GTA()]); await wait(300);
await setSettings({ everywhere: true }); await ext.evaluate(() => chrome.runtime.sendMessage({ type: 'pss:sync' })); await wait(300);
const reg = await ext.evaluate(() => chrome.scripting.getRegisteredContentScripts());
ok(reg.some((x) => x.id === 'pss-everywhere' && x.matches[0] === '<all_urls>'), 'permission granted: page script registered for every site', reg.map((x) => x.id));
await g.reload(); await wait(700);
ok(await veiled(g, '#r1') === true && await veiled(g, '#r2') === false, 'Google result with spoiler hidden, price guide stays');
ok(await veiled(g, '#r3') === false && await veiled(g, '#r3a') === true && await veiled(g, '#r3b') === false, 'a box of several results is not covered whole — only the spoiler inside');
ok(await veiled(g, '#r4') === false, '"(no spoilers)" result stays');
ok(await veiled(g, '#ai1') === true, 'the AI Overview about the game is hidden');
await setSettings({ hideAI: false }); await wait(500);
ok(await veiled(g, '#ai1') === false, 'AI summaries switch off: shown');
await setSettings({ hideAI: true });
ok(await gone(g, '#gs1') === true && await gone(g, '#gs2') === true, 'Google suggestions naming the title removed (1.2)');
const news = await ctx.newPage(); await news.goto(url('news.test')); await wait(700);
ok(await veiled(news, '#a1') === true && await veiled(news, '#a2') === false, 'any site — article about the ending hidden, football stays');
ok(await veiled(news, '#cm1') === true && await veiled(news, '#cm2') === false, 'any site — spoiler comment hidden');
await setSettings({ protectUntil: '2020-01-01' }); await wait(500);
ok((await news.$$('.pss-veil')).length === 0, '"protect until" date passed: protection off');
await setSettings({ protectUntil: '' }); await wait(400);
await setSettings({ everywhere: false }); await ext.evaluate(() => chrome.runtime.sendMessage({ type: 'pss:sync' })); await wait(300);
const reg2 = await ext.evaluate(() => chrome.scripting.getRegisteredContentScripts());
ok(!reg2.some((x) => x.id === 'pss-everywhere') && reg2.some((x) => x.id === 'pss-more'), 'every-site switch off: the every-site script is removed (Google/TikTok/Instagram script stays)', reg2.map((x) => x.id));

console.log('8. Popup');
await ext.reload(); await wait(400);
ok(Number(((await ext.locator('#weekLine').textContent()).match(/all time: ([\d\s,.\u00a0]+)/) || [0, '0'])[1].replace(/\D/g, '')) >= 10, 'popup shows the all-time total and the week in one line', await ext.locator('#weekLine').textContent());
ok(['Open YouTube, Reddit or X.', 'spoilers dodged on this page', 'spoiler dodged on this page', 'No spoilers on this page.'].includes(await ext.locator('#totalLabel').textContent()), 'top line is one of the known voices', await ext.locator('#totalLabel').textContent());
const R = (i) => ext.locator('.ss-shield').nth(i);
ok(await ext.locator('.ss-shield').count() === 1 && (await ext.locator('.ss-shield-name').first().textContent()) === 'GTA VI', 'popup lists the GTA VI shield');
ok(await R(0).locator('.ss-seg').count() === 0 && await ext.locator('.ss-more').count() === 0, '1.6: a list is one row, its settings are folded');
ok(await ext.locator('#pauseBtn').isVisible() && !(await ext.locator('#adv').evaluate((d) => d.open)), '1.6: pause is at the top, rare settings are folded');
ok(await ext.evaluate(() => !!document.getElementById('face').shadowRoot.querySelector('svg[data-mood]')), '1.6: MUTE is in the window');
await R(0).locator('.ss-chev').click(); await wait(100);
await R(0).locator('.ss-seg button').nth(0).click(); await wait(200);
ok((await getSettings()).shields[0].mode === 'light', 'popup: light level saves');
ok((await R(0).locator('.ss-hint').first().textContent()).length > 10, 'popup: level has a plain-words caption');
await R(0).locator('.ss-seg button').nth(2).click(); await wait(200);
ok((await getSettings()).shields[0].mode === 'everything', 'popup: shield mode saves');
await R(0).locator('.ss-seg').nth(1).locator('button').nth(1).click(); await wait(200);
ok((await getSettings()).shields[0].action === 'remove', 'popup: shield action saves');
ok(await R(0).locator('input[type="number"]').count() === 0, 'a game has no "watched up to" field');
await R(0).locator('.ss-chip', { hasText: 'Trailers' }).click(); await wait(150); await R(0).locator('.ss-keep-own').fill('soundtrack'); await R(0).locator('.ss-keep-own').press('Enter'); await wait(200);
{ const g = (await getSettings()).shields[0]; ok(JSON.stringify(g.allow) === '["trailers"]' && g.allowWords === 'soundtrack' && await R(0).locator('.ss-chip[aria-pressed="true"]').count() === 2, '1.6 keep visible: trailers and an own word are saved and shown', g); }
await R(0).locator('.ss-chip', { hasText: 'soundtrack' }).click(); await wait(150); ok((await getSettings()).shields[0].allowWords === '', '1.6 keep visible: a second press removes the word');
await setShields([GTA()]); await ext.reload(); await wait(400);
await ext.fill('#libSearch', 'fri'); await wait(100);
ok(await ext.locator('#libList button[data-id]').count() === 1 && (await ext.locator('#libList button').first().textContent()).includes('Frieren') && (await ext.locator('.ss-lib-own').textContent()).includes('fri'), '1.6: one field: finds Frieren and offers to add the text as it is');
await ext.locator('#libList button').first().click(); await wait(150);
let sh = (await getSettings()).shields;
ok(sh.length === 2 && sh[1].preset === 'frieren' && sh[1].mode === 'everything' && !(await ext.locator('#libList').isVisible()), 'free: ready list added; anime starts at "everything"; the field is empty again', sh);
await ext.fill('#libSearch', 'frieren'); await wait(80); ok(await ext.locator('#libList button[data-id="frieren"]').isDisabled(), 'added ready list shows as added');
await ext.fill('#libSearch', 'гарри поттер'); await wait(80); ok(await ext.locator('#libList button[data-id="harry-potter-hbo"]').count() === 1, '1.6: a list is found by its name in another language');
for (const tt of ['Pluribus', 'Silo', 'Andor']) { await ext.fill('#libSearch', tt); await ext.locator('.ss-lib-own').click(); await wait(150); }
sh = (await getSettings()).shields;
ok(sh.filter((x) => !x.preset).length === 3 && sh[2].title === 'Pluribus' && !(await ext.locator('#addErr').isVisible()), 'popup: own titles are added from the same field, no limit', sh);
ok(await ext.locator('#justAdded').isVisible() && (await ext.locator('#ytCheck').getAttribute('href')).startsWith('https://www.youtube.com/results?search_query=Andor'), 'popup: after adding a title, "Check on YouTube" is a plain link with the title');
await R(4).locator('.ss-chev').click(); await wait(100); await R(4).locator('.ss-x').click();
ok((await R(4).locator('.ss-x').textContent()) === 'Sure?', 'delete asks first');
await R(4).locator('.ss-x').click(); await wait(200);
ok((await getSettings()).shields.length === 4, 'popup: delete asks once, then removes the shield');
ok(await ext.locator('#media').count() === 1, 'popup: pictures toggle exists');
await ext.click('#pauseBtn'); await wait(150);
{ const pu = (await ext.evaluate(() => chrome.storage.local.get('settings'))).settings.pausedUntil; ok(pu > Date.now() && pu - Date.now() <= 5 * 60000 + 3000, 'pause button works: 5 minutes'); }
ok((await ext.locator('#pauseBtn').textContent()) === 'Turn back on' && (await ext.locator('#total').textContent()).startsWith('Paused until'), 'pause button turns into "Turn back on"');
ok(await ext.evaluate(() => document.getElementById('face').shadowRoot.querySelector('svg').dataset.mood) === 'pause', '1.6: MUTE closes his eyes on pause');
await ext.click('#pauseBtn');
ok(await ext.locator('#proBox, #key, #buyBtn, #activate, #removeLic').count() === 0 && !/\bPro\b|\bPRO\b|Gumroad|licen[sc]e/.test(await ext.locator('body').innerText()), '1.4: no Pro, key, buy or license anywhere in the window');
await setShields([GTA(), { id: 'one-piece', preset: 'one-piece', mode: 'everything', action: 'blur', on: true }, { id: 'severance', preset: 'severance', mode: 'everything', action: 'blur', on: true }]); await ext.reload(); await wait(400);
await R(1).locator('.ss-mark').click(); await wait(100);
ok(await ext.evaluate(() => document.activeElement.dataset.key) === 'upTo', '1.6: "Set episode" opens the row and puts the cursor into the episode');
await ext.keyboard.type('1190'); await ext.keyboard.press('Tab'); await wait(200);
{ const o = (await getSettings()).shields[1]; ok(o.upTo === 1190 && !o.season, '"watched up to" saves; an anime needs no season', o); }
await R(1).locator('.ss-plus').click(); await wait(150); ok((await getSettings()).shields[1].upTo === 1191 && (await R(1).locator('.ss-shield-sub').textContent()) === 'Episode 1191', '1.6: +1 on the row');
await R(2).locator('.ss-mark').click(); await wait(100); await ext.keyboard.type('4'); await ext.keyboard.press('Tab'); await wait(200);
{ const o = (await getSettings()).shields[2]; ok(o.upTo === 4 && o.season === 1 && (await R(2).locator('.ss-shield-sub').textContent()) === 'Season 1, episode 4', '1.6: a show gets season 1 by itself', o); }
await ext.evaluate(() => chrome.storage.local.get('stats').then(({ stats }) => chrome.storage.local.set({ stats: Object.assign({}, stats, { by: { gta6: 43 } }) }))); await ext.reload(); await wait(400);
await R(0).locator('.ss-finish').click(); await wait(200);
{ const g = (await getSettings()).shields[0]; const b = await ext.locator('.ss-bye').innerText(); ok(g.on === false && /^\d{4}-\d{2}-\d{2}$/.test(g.done) && b.includes('43') && b.includes('You can see everything now'), '1.6: "Finished": the list is off, MUTE tells how many he hid', [g, b]); }
await ext.locator('.ss-bye .ss-link').first().click(); await wait(200); { const g = (await getSettings()).shields[0]; ok(g.on === true && !g.done, '1.6: "Bring back" turns it on again', g); }
await R(0).locator('.ss-finish').click(); await wait(150); await ext.reload(); await wait(400);
ok(await ext.locator('.ss-bye').count() === 0 && await ext.locator('.ss-shield').count() === 2 && (await ext.locator('#doneTitle').textContent()) === 'Finished: 1', '1.6: next time a finished title waits in its own fold');
await ext.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
await ext.locator('.ss-done-row .ss-link').first().click(); await wait(150); ok((await getSettings()).shields[0].on === true, '1.6: and can be brought back from there');
ok(await ext.locator('#news').isHidden(), '1.6: no "what is new" after a first install');
await ext.evaluate(() => chrome.storage.local.set({ fresh: { v: SS.NEWS.version, seen: false, off: [] } })); await ext.reload(); await wait(400);
ok(await ext.locator('#news').isVisible() && await ext.locator('#newsList li').count() === 3, '1.6: after an update the window tells what is new');
await ext.click('#newsOk'); await wait(100); await ext.reload(); await wait(400); ok(await ext.locator('#news').isHidden(), '1.6: once');
await R(0).locator('.ss-chev').click(); ok(await R(0).locator('.ss-tag').count() === 1, '1.6: a new place carries NEW'); await R(0).locator('.ss-chip').first().click(); await wait(150); ok(await R(0).locator('.ss-tag').count() === 0, '1.6: until it is used');
await ext.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
await ext.locator('#trusted').fill('@TrustedGuy\nr/anime'); await wait(600);
ok((await getSettings()).trusted.includes('r/anime'), 'trusted list saves');
ok(await ext.locator('#hideAI').isChecked() && await ext.locator('#exportBtn').isVisible() && await ext.locator('#importBtn').isVisible(), 'AI toggle on by default, backup buttons shown');
await ext.locator('#importFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'Pure Spoiler Shield', v: 1, shields: [GTA(), { id: 'frieren', preset: 'frieren', mode: 'everything' }, { id: 'evil', preset: 'nope' }], trusted: '@a' })) }); await wait(400);
sh = (await getSettings()).shields;
ok(sh.length === 2 && sh[1].preset === 'frieren' && (await getSettings()).trusted === '@a' && (await ext.locator('#backupNote').textContent()) === 'Loaded.', 'backup file loads (bad entries dropped)', sh);
await ext.locator('#importFile').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('not json') }); await wait(300);
ok((await ext.locator('#backupNote').textContent()).includes('not a Spoiler Blocker backup') && (await getSettings()).shields.length === 2, 'a broken file changes nothing');
ok(!(await ext.locator('#permWarn').isVisible()), 'no permission warning when access is granted');
await ext.evaluate(() => chrome.storage.local.set({ reviewShows: 0 })); await ext.reload(); await wait(400);   // earlier steps opened the window many times
ok(await ext.locator('#review').isVisible(), 'review card after 15+ hidden (1.5.0)');
ok((await ext.locator('#reviewMissed').getAttribute('href')).includes('missed%20spoiler') && !(await ext.locator('#reviewMissed').getAttribute('href')).includes('youtube'), 'review card: "report a missed spoiler" goes to a fixed form without page text (1.5.0)');
// 1.5.0: shown in at most 2 openings of the window
await ext.evaluate(() => chrome.storage.local.set({ reviewDone: false, reviewShows: 0 }));
for (let i = 0; i < 2; i++) { await ext.reload(); await wait(400); }
ok((await ext.evaluate(() => chrome.storage.local.get('reviewShows'))).reviewShows === 2, 'review card: each opening counts once (1.5.0)');
await ext.reload(); await wait(400);
ok(!(await ext.locator('#review').isVisible()), 'review card: not shown a third time (1.5.0)');
// "next up": the nearest big releases, one click each. Counted from the dates in the package, so the test does not go stale with time
await setShields([GTA()]); await ext.reload(); await wait(400);
const relayN = await ext.locator('#relayList .ss-relay-btn').count();
const ahead = await ext.evaluate(() => Math.min(5, Object.values(SS.RELEASES).filter((r) => SS.daysUntil(r.date) >= 0).length));
ok(relayN === ahead && await ext.locator('#relay').isVisible() === (ahead > 0), 'next up: up to five nearest releases, hidden when there are none', [relayN, ahead]);
if (ahead) { const firstRelay = await ext.locator('#relayList .ss-relay-name').first().textContent(); await ext.locator('#relayList .ss-relay-btn').first().click(); await wait(400);
  const shAfter = (await getSettings()).shields; ok(shAfter.length === 2 && shAfter[1].preset && !(await ext.locator('#relayList').innerText()).includes(firstRelay), 'next up: one click adds the list and takes it out of the row', [firstRelay, shAfter]); }
await ext.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
ok(await ext.locator('#copyReport2').isVisible(), 'problem report can be copied any time, from the footer (1.5.0)');
ok(fs.readdirSync(path.join(EXT, '_locales')).length === 13, '13 languages packed');

console.log('9. 1.2: TikTok and Instagram (free after allowing), media only in previews, video muted, smooth reveal');
{
  const reg = await sw.evaluate(async () => (await chrome.scripting.getRegisteredContentScripts()).map((x) => x.id + ':' + x.matches.length));
  ok(reg.some((x) => x.startsWith('pss-more:')), 'Google/TikTok/Instagram script registered once access is there', reg);
  // the test build reaches *.test only: register the same files there (the real build uses tiktok.com / instagram.com)
  await sw.evaluate(async () => { await chrome.scripting.registerContentScripts([{ id: 'pss-test-more', matches: ['*://*.tiktok.test/*', '*://*.instagram.test/*'], js: ['lib/words.js', 'lib/releases.js', 'lib/settings.js', 'content/sites.js', 'content/plate.js', 'content/memory.js', 'content/shield.js'], css: ['content/shield.css'], runAt: 'document_start' }]); });
  await setSettings({ media: true, shields: [{ id: 'one-piece', preset: 'one-piece', mode: 'spoilers', action: 'blur', on: true }] });
  const tt = await ctx.newPage(); await tt.goto(url('www.tiktok.test', '/search?q=one+piece')); await wait(900);
  ok(await veiled(tt, '#t1') === true, 'TikTok: "One Piece 1198 ending explained" — the whole item (preview + caption) is covered');
  ok(await tt.$eval('#t1u', (e) => e.classList.contains('pss-keep')), 'TikTok: the author stays visible above the veil');
  ok(await veiled(tt, '#t3') === true, 'TikTok: "Luffy’s New Form: Gear 6" covered');
  ok(await veiled(tt, '#t2') === false && await veiled(tt, '#t2a') === true, 'TikTok: a preview without spoiler words is covered only as a picture (page about the title)');
  ok(await veiled(tt, '#t4') === false, 'TikTok: a block with an editor (draft) is never covered');
  ok(await veiled(tt, '#c1') === true && await veiled(tt, '#c2') === false, 'TikTok: spoiler comment covered, harmless one stays');
  ok(await gone(tt, '#sg1') === true && await gone(tt, '#sg2') === false, 'TikTok: suggestion "one piece son of roger" removed, "pasta recipe" stays');
  const inbox = await tt.evaluate(() => ['#av1', '#nth', '#av2'].map((s) => !!document.querySelector(s).closest('.pss-veil')));
  ok(inbox.every((x) => !x), 'TikTok: avatars and thumbnails in notifications are never covered', inbox);
  const narrow = await tt.evaluate(() => Array.from(document.querySelectorAll('.pss-veil')).map((e) => Math.round(e.getBoundingClientRect().width)).filter((w) => w < 100));
  ok(narrow.length === 0, 'TikTok: no thin veil strips', narrow);
  await tt.$eval('#t1', (e) => { e.style.width = '120px'; }); await wait(250);
  ok(await tt.$eval('#t1', (e) => e.classList.contains('pss-tiny')), 'a veil that becomes narrow switches to the small shield (resize)');
  await tt.click('#t3'); await tt.click('#t3');
  ok(await veiled(tt, '#t3') === false && await tt.$eval('#t3', (e) => e.classList.contains('pss-leaving') && getComputedStyle(e, '::after').content === 'none'), 'shown on purpose: shown at once, only MUTE is still leaving');
  await wait(6500);
  ok(await tt.$eval('#t3', (e) => !e.classList.contains('pss-leaving') && !e.querySelector('pss-plate, pss-undo')), 'and nothing of ours is left on the block');
  const tv = await ctx.newPage(); await tv.goto(url('www.tiktok.test', '/@logposeee/video/123')); await wait(900);
  ok(await veiled(tv, '#pl') === true && await tv.$eval('#pl', (e) => e.classList.contains('pss-video')), 'TikTok video page: spoiler video covered with the thick veil');
  ok(await tv.$eval('#vid', (v) => v.muted === true && v.paused === true), 'TikTok video page: video paused and muted');
  const ig = await ctx.newPage(); await ig.goto(url('www.instagram.test')); await wait(900);
  ok(await veiled(ig, '#p1') === true, 'Instagram: spoiler post covered', await ig.$eval('#p1', (e) => e.className));
  ok(await ig.$eval('#p1u', (e) => !!e.closest('.pss-keep')), 'Instagram: author visible above the veil');
  ok(await veiled(ig, '#p2') === false, 'Instagram: "Pasta night" stays');
  const health = await ext.evaluate(async (u) => { const [t] = await chrome.tabs.query({ url: u }); return chrome.tabs.sendMessage(t.id, { type: 'pss:pageCount' }); }, url('www.tiktok.test', '/search?q=one+piece'));
  ok(health && health.items > 0 && health.changed === false, 'self-check: items found, "site changed" not shown', health);
  for (const pg of [tt, tv, ig]) await pg.close();
  await setSettings({ media: false, shields: [GTA()] });
}

console.log('10. 1.2: speed — a feed of 500 cards');
{
  const yt2 = await ctx.newPage(); await yt2.goto(url('www.youtube.test')); await wait(500);
  const ms = await yt2.evaluate(async () => {
    const box = document.createElement('div'); document.body.appendChild(box);
    const t0 = performance.now();
    for (let i = 0; i < 500; i++) { const c = document.createElement('ytd-rich-item-renderer'); c.innerHTML = '<a id="video-title" title="' + (i % 10 === 0 ? 'GTA 6 ending explained ' + i : 'Cooking video number ' + i) + '">' + 'Video ' + i + '</a><img width="320" height="180">'; box.appendChild(c); }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return { ms: performance.now() - t0, hidden: box.querySelectorAll('.pss-veil').length };
  });
  console.log('     500 cards: ' + Math.round(ms.ms) + ' ms, hidden ' + ms.hidden);
  ok(ms.hidden === 50, '500 cards: exactly the 50 spoiler cards hidden', ms);
  ok(ms.ms < 600, '500 cards handled in under 0.6 s (headless, two frames included)', ms);
  await yt2.close();
}
ok(errors.length === 0, 'no page errors', errors);
ok(netFromExtension.length === 0, '1.4: the extension made zero network requests during the whole run', netFromExtension);
await ctx.close(); server.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
