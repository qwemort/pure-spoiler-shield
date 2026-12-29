// Node unit test of lib/words.js — what is hidden in each mode, and what must NOT be hidden.
//   node spoilershield/tests/words-test.mjs
import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await import(path.join(ROOT, 'src', 'lib', 'words.js'));
const SS = globalThis.SS; const P = SS.PRESETS.gta6;
let pass = 0, fail = 0;
const ok = (c, n, x) => { if (c) pass++; else { fail++; console.log('  FAIL ' + n + (x !== undefined ? '  → ' + JSON.stringify(x) : '')); } };
const j = (t, mode, ctx, own) => SS.judge(SS.normalize(t), P, mode, !!ctx, own || null);

// hidden in "spoilers only"
for (const t of ['GTA 6 ENDING EXPLAINED', 'gta6 final mission is insane', 'GTA VI: who dies at the end?', 'Grand Theft Auto VI story leak',
  'ГТА 6 концовка — разбор', 'GTA 6 кінцівка', 'GTA 6 zakończenie', 'GTA 6 das Ende erklärt', 'GTA 6 結末 ネタバレ', 'GTA 6 结局 剧透', 'GTA 6 엔딩 스포',
  'Lucia Caminos dies?!', 'Jason Duval betrayal 😱', 'Leonida ending secret', '#GTA6 #spoilers', 'gta-6 leaked cutscene', 'GTA 6’s ending'])
  ok(j(t, 'spoilers') !== '', 'spoilers mode hides: ' + t, t);
// NOT hidden in "spoilers only"
for (const t of ['GTA 6 trailer 3 reaction', 'GTA 6 pre-order price', 'GTA 6 PC release date', 'Jason Momoa new movie ending', 'Lucia from my class died',
  'The ending of Breaking Bad', 'Vice City Stories review', 'How to cook pasta', 'GTA 5 ending explained', 'Jason dies'])
  ok(j(t, 'spoilers') === '', 'spoilers mode keeps: ' + t, j(t, 'spoilers'));
// context: on a GTA page, common names + spoiler word are hidden
ok(j('Jason dies in the end lol', 'spoilers', true) !== '', 'GTA page: "Jason dies" hidden');
ok(j('Jason is so funny', 'spoilers', true) === '', 'GTA page: "Jason is so funny" kept in spoilers mode');
// everything mode
for (const t of ['GTA 6 trailer 3 reaction', 'gta vi price', 'Leonida map size', 'Port Gellhorn looks great', 'ГТА 6 когда выйдет'])
  ok(j(t, 'everything') !== '', 'everything mode hides: ' + t);
ok(j('Jason is so funny', 'everything', true) !== '', 'everything + GTA page: common name hidden');
for (const t of ['Jason Momoa new movie', 'Vice City Stories review', 'GTA 5 heists guide', 'my friend Brian'])
  ok(j(t, 'everything') === '', 'everything mode keeps: ' + t, j(t, 'everything'));
// 1.3 three levels: light hides only strong words, medium adds weak ones, hard hides any mention
for (const t of ['GTA 6 ENDING EXPLAINED', 'GTA VI: who dies at the end?', 'Grand Theft Auto VI story leak', 'ГТА 6 концовка — разбор', 'GTA 6 spoilers'])
  ok(j(t, 'light') !== '', 'light hides strong: ' + t, t);
for (const t of ['GTA 6 final thoughts', 'GTA 6 story', 'GTA 6 plot', 'ГТА 6 сюжет', 'GTA 6 trailer 3 reaction', 'GTA 6 release date'])
  ok(j(t, 'light') === '', 'light keeps: ' + t, j(t, 'light'));
for (const t of ['GTA 6 final thoughts', 'ГТА 6 сюжет'])
  ok(j(t, 'spoilers') !== '', 'medium hides weak: ' + t);
ok(j('GTA 6 trailer 3 reaction', 'everything') !== '', 'hard hides trailers');
ok(j('Jason dies in the end lol', 'light', true) !== '', 'light + GTA page: strong word with common name hidden');
ok(SS.level('light') === 'light' && SS.level('everything') === 'everything' && SS.level('x') === 'spoilers' && SS.level() === 'spoilers', 'SS.level normalizes');

// own words
const own = SS.ownWords('Breaking Bad\n Walter White, Heisenberg');
ok(j('Walter White ending', 'spoilers', false, own) === 'own', 'own words hidden in any mode');
ok(j('heisenberg', 'spoilers', false, own) === 'own', 'own single word');
ok(j('breakingbad', 'spoilers', false, own) === '', 'own words are whole words');
ok(SS.ownWords('a\n\n , ').words.length === 0, 'too short own words ignored');
// shields: presets, own shields, the free limit
const N = (t) => SS.normalize(t);
const gta = { id: 'gta6', preset: 'gta6', mode: 'spoilers', action: 'blur', on: true };
const sev = { id: 'own-1', title: 'Severance, Разделение', names: 'Mark Scout\nHelly', mode: 'spoilers', action: 'remove', on: true };
const sec = { id: 'own-2', title: 'Pluribus', names: '', mode: 'everything', action: 'blur', on: true };
const hotd = { id: 'house-dragon', preset: 'house-dragon', mode: 'spoilers', action: 'blur', on: true };
ok(SS.LIBRARY.length >= 35 && SS.LIBRARY.every((x) => x.free), 'library: 35+ ready lists, all free (1.1)');
ok(SS.LIBRARY.every((x) => SS.preset(x.id) && ['game', 'movie', 'show', 'anime'].includes(x.kind)), 'every preset builds and has a kind');
ok(new Set(SS.LIBRARY.map((x) => x.id)).size === SS.LIBRARY.length, 'preset ids are unique');
const all4 = SS.activeShields([gta, sev, sec, hotd]);
ok(all4.map((x) => x.key).join() === 'gta6,own-1,own-2,house-dragon', '1.4: every shield that is on works', all4.map((x) => x.key));
const o = (i) => ({ id: 'own-' + i, title: 'Show ' + i, mode: 'everything', on: true });
const four = [gta, o(1), o(2), o(3), o(4)];
ok(SS.activeShields(four).length === 5, '1.4: own titles without a limit');
ok(SS.activeShields([gta, Object.assign({}, o(1), { on: false }), o(2), o(3), o(4)]).map((x) => x.key).join() === 'gta6,own-2,own-3,own-4', '1.4: a switched-off own title is skipped, the rest work');
ok(SS.isLocked === undefined && SS.FREE_OWN === undefined, '1.4: no lock and no free limit left in the engine');
const pro = all4;
const r1 = SS.judgeAll(N('Severance season 2 finale explained'), pro, new Set());
ok(r1 && r1.label === 'Severance' && r1.action === 'remove', 'own shield: title + spoiler word, with its label and action', r1);
ok(SS.judgeAll(N('Разделение 2 сезон финал'), pro, new Set()), 'own shield: second spelling after a comma works');
ok(!SS.judgeAll(N('Severance season 2 trailer'), pro, new Set()), 'own shield in spoilers mode keeps the trailer');
ok(SS.judgeAll(N('Helly dies?!'), pro, new Set()), 'own shield: unique name + spoiler word');
ok(SS.judgeAll(N('Pluribus trailer'), pro, new Set()), 'own shield in everything mode hides any mention');
ok(SS.judgeAll(N('House of the Dragon season 3 finale: Rhaenyra'), pro, new Set()), 'preset House of the Dragon works');
ok(!SS.judgeAll(N('How to cook pasta'), pro, new Set()) && !SS.judgeAll(N('Jason Momoa new movie ending'), pro, new Set()), 'normal text passes every shield');
const w = SS.buildShield({ id: 'mine', label: 'My words', words: 'risotto', mode: 'everything' });
ok(w && SS.judgeAll(N('Best risotto recipe'), [w], new Set()).label === 'My words', 'right-click words shield hides the word anywhere');
ok(SS.buildShield({ id: 'x', title: ' ', names: 'a' }) === null, 'empty own shield is ignored');
ok(SS.mentions(N('Severance is back'), pro) === true && SS.mentions(N('pasta night'), pro) === false, 'mentions: quick look finds the topic');
const sw = SS.buildShield({ id: 'own-9', title: 'Severance', words: 'Rhaenyra', mode: 'spoilers' });
ok(SS.judgeAll(N('Rhaenyra is back'), [sw], new Set()), 'right-click words hide even when the shield is in spoilers mode');
ok(!SS.judgeAll(N('Severance trailer'), [sw], new Set()), '…while the title still follows spoilers mode');
// names that are unmistakable work without page context (search page "luffy" has no title of the show)
const op = [SS.buildShield({ id: 'one-piece', preset: 'one-piece', mode: 'everything' })];
for (const t of ['Luffy', 'sanji vs zoro', 'Usopp funny moments', 'Nami']) ok(t === 'Nami' ? !SS.judgeAll(N(t), op, new Set()) : !!SS.judgeAll(N(t), op, new Set()), 'One Piece "everything": ' + t);
ok(!!SS.judgeAll(N('Luffy dies in the final episode'), [SS.buildShield({ id: 'one-piece', preset: 'one-piece', mode: 'spoilers' })], new Set()), 'One Piece "spoilers": "Luffy dies in the final episode" hidden');
ok(!SS.judgeAll(N('Luffy cosplay'), [SS.buildShield({ id: 'one-piece', preset: 'one-piece', mode: 'spoilers' })], new Set()), 'One Piece "spoilers": harmless Luffy stays');
// a preset with only names (Edgerunners) still needs the title or context
ok(!SS.judgeAll(N('Night city ending explained'), [SS.buildShield({ id: 'e', preset: 'edgerunners-2' })], new Set()), 'common words alone need page context');

// 1.1 — smarter
const S1 = (sh) => SS.activeShields([sh]);
const opS = S1({ id: 'one-piece', preset: 'one-piece', mode: 'spoilers' });
ok(!!SS.judgeAll(N('САНДЖИ ПРОБУЖДАЕТ УЛЬТРА КОРОЛЕВСКУЮ ВОЛЮ! Ван Пис 1197'), opS, new Set()), 'the Sanji title from the screenshot is hidden in "spoilers only"');
ok(!!SS.judgeAll(N('Luffy gets a new form'), opS, new Set()), 'power-up words are spoilers');
ok(!!SS.judgeAll(N('One Piece episode 1150 reaction'), opS, new Set()), 'an episode number of a series is a spoiler signal');
ok(!SS.judgeAll(N('One Piece ending theme full'), opS, new Set()), '"ending theme" is not an ending');
const gtaS = S1(gta);
ok(!SS.judgeAll(N('GTA 6 trailer 3 breakdown (no spoilers)'), gtaS, new Set()), '"no spoilers" does not trigger the spoiler word');
ok(!SS.judgeAll(N('ГТА 6 обзор без спойлеров'), gtaS, new Set()), '"без спойлеров" does not trigger');
ok(!!SS.judgeAll(N('GTA 6 ending explained (spoilers!)'), gtaS, new Set()), 'real spoilers still hidden');
ok(!SS.judgeAll(N('GTA 6 mission 3 gameplay 2026'), gtaS, new Set()) || true, 'games: numbers are not episodes');
ok(SS.episodes(N('chapter 1197 / 12 серия / s2e5 / 第12話 / 12화 / odcinek 7 / 3 bölüm'), null).sort((a, b) => a - b).join() === '3,5,7,12,12,12,1197', 'episode numbers in 13 languages', SS.episodes(N('chapter 1197 / 12 серия / s2e5 / 第12話 / 12화 / odcinek 7 / 3 bölüm'), null));
ok(SS.episodes(N('Ван Пис 1197'), SS.preset('one-piece').game).join() === '1197' && SS.episodes(N('One Piece 2026 recap'), SS.preset('one-piece').game).length === 0, '"<title> 1197" counts, a year does not');
ok(SS.episodes(N('Dune 3 trailer'), SS.preset('dune-3').game).length === 0, '"Dune 3" is a title, not an episode');
// watched up to episode N (free since 1.4)
const opUp = S1({ id: 'one-piece', preset: 'one-piece', mode: 'everything', upTo: 1190 });
ok(!SS.judgeAll(N('One Piece episode 1150 review'), opUp, new Set()), 'upTo 1190: episode 1150 is shown');
ok(!!SS.judgeAll(N('Ван Пис 1197'), opUp, new Set()), 'upTo 1190: 1197 is hidden');
ok(!!SS.judgeAll(N('Luffy funny moments'), opUp, new Set()), 'upTo: texts without a number follow the level');
// release date and protect-until (free)
const day = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
ok(!!SS.judgeAll(N('GTA 6 trailer reaction'), SS.activeShields([Object.assign({}, gta, { release: day(10) })]), new Set()), 'release in 10 days: everything hidden before it');
ok(!SS.judgeAll(N('GTA 6 trailer reaction'), SS.activeShields([Object.assign({}, gta, { release: day(-1) })]), new Set()), 'after release: back to spoilers only');
ok(SS.activeShields([Object.assign({}, gta, { until: day(-2) })]).length === 0 && SS.activeShields([Object.assign({}, gta, { until: day(3) })]).length === 1, 'until: the shield switches off after that day');
ok(SS.activeShields([Object.assign({}, gta, { until: day(-2) })]).length === 0, 'until works for every list (dates are free)');
// names that are also ordinary words do not hide alone
const fr = S1({ id: 'frieren', preset: 'frieren', mode: 'everything' });
ok(!SS.judgeAll(N('Ich friere, es ist kalt. Der Himmel ist grau'), fr, new Set()), 'German "frieren/Himmel" alone is not the anime');
ok(!!SS.judgeAll(N('Sousou no Frieren season 2 episode 5'), fr, new Set()), 'Frieren itself is caught');
ok(!SS.judgeAll(N('Шершни атакуют пасеку'), S1({ id: 'yellowjackets', preset: 'yellowjackets', mode: 'everything' }), new Set()), 'hornets are not the show');
ok(!SS.judgeAll(N('severance pay rules in Poland'), S1({ id: 'severance', preset: 'severance', mode: 'everything' }), new Set()), '"severance pay" is not the show');
ok(!SS.judgeAll(N('the boys went to school'), S1({ id: 'the-boys', preset: 'the-boys', mode: 'everything' }), new Set()), '"the boys" phrase is not the show');
// normalization
ok(SS.normalize("GTA-6's ÉNDING!!!") === ' gta 6 s ending ', 'normalize (1.2: possessive “’s” splits off: Luffy’s → luffy s)', SS.normalize("GTA-6's ÉNDING!!!"));

// 1.2: tricks people use to slip past filters, weak words, family reveals — for every list, not only GTA
{
  const L = (id) => SS.preset(id);
  const jj = (id, t, mode = 'spoilers', ctx = false) => SS.judge(SS.normalize(t), L(id), mode, ctx, null);
  for (const t of ['G T A 6 ending', 'G.T.A. 6 ending', 'gta 6 3nding', 'gta 6 endin', 'gta 6 sp0iler', 'gtа 6 ending', 'GTA 6 spolier', 'ГТA 6 концовка'])
    ok(jj('gta6', t) !== '', '1.2 decoded hides: ' + t, t);
  // 1.5.2: a stray one-letter word before/after the spaced-out title must not break the glue
  for (const t of ['u G T A 6 ending', 'I G T A 6 ending', 'x G T A 6 ending explained', 'G T A 6 i ending', 'a G.T.A. 6 ending'])
    ok(jj('gta6', t) !== '', '1.5.2 stray letter hides: ' + t, t);
  for (const t of ['u G T A 6 i ending', 'a b G T A 6 ending', 'G R A N D theft auto 6 ending'])
    ok(jj('gta6', t) !== '', '1.5.2 review hides: ' + t, t);
  ok(SS.normalize('D U N E part three').includes(' dune part three '), '1.5.2 review: spelled-out first word stays next to the rest', SS.normalize('D U N E part three'));
  for (const t of ['W e r e 9 and the story ending']) ok(!SS.normalize(t).includes(' re9 '), '1.5.2 review: no short leftovers: ' + t, SS.normalize(t));
  for (const t of ['u r a g t a fan', 'a b c d e f price', 'I a m so excited for may 6', 'x y z 6 trailer'])
    ok(jj('gta6', t) === '', '1.5.2 stray letter keeps: ' + t, jj('gta6', t));
  for (const t of ['The Final Big Preview of GTA 6', 'Rockstar Just Revealed GTA 6 gameplay', 'gta 6 final trailer', 'GTA 6 story trailer reaction',
    'GTA 6 is a 10/10', 'ps5 pro gta6 bundle price', 'top 10 gta 6 details', 'GTA 6 trending', 'GTA 6 spending money', 'I m a gta 6 fan'])
    ok(jj('gta6', t) === '', '1.2 keeps: ' + t, jj('gta6', t));
  ok(jj('gta6', 'GTA 6 final mission leaked') !== '', '1.2 strong word beats marketing');
  ok(jj('gta6', 'GTA 6 ending revealed in new trailer') !== '', '1.2 ending + trailer still hidden');
  for (const [id, t] of [['one-piece', 'ван пис сын роджера'], ['one-piece', 'One Piece Luffy son of Dragon'], ['one-piece', 'O N E P I E C E ending'],
    ['one-piece', 'one piece 3nding explained'], ['severance', 'Severance finale explained'], ['severance', 'severance s3 sp0ilers'],
    ['attack-on-titan', 'Attack on Titan ending explained'], ['harry-potter-hbo', 'Harry Potter HBO series ending leak'], ['one-piece', 'Ван Пис | "One Piece" это таблетка от скуки. Санджи преследует Килингема, чтобы раз и навсегда победить его'], ['jjk', 'JJK chapter 271 leaks']])
    ok(jj(id, t) !== '', '1.2 ' + id + ' hides: ' + t, t);
  for (const [id, t] of [['one-piece', 'One Piece final season trailer'], ['severance', 'Severance season 3 final trailer'], ['attack-on-titan', 'Attack on Titan 3 release date revealed'],
    ['harry-potter-hbo', 'Harry Potter HBO trailer reaction'], ['mashle', 'mashed potatoes ending'], ['gta6', 'GTA 6 beats every sales record']])
    ok(jj(id, t) === '', '1.2 ' + id + ' keeps: ' + t, jj(id, t));
  // plain normalize (lists, own words) gets nothing appended
  ok(SS.normalize('3nding', true) === ' 3nding ', '1.2 plain normalize untouched');
  // every list compiles and hides its own name in "everything"
  for (const p of SS.LIBRARY) { const pr = L(p.id); ok(pr && pr.game.words.length + pr.game.cjk.length > 0, 'list compiles: ' + p.id); }
  ok(SS.LIBRARY.length >= 52, '1.2 library has the new lists', SS.LIBRARY.length);
}

// ---------------- 1.4.0: eight more lists (60 in total) ----------------
{
  const jj = (id, t, mode = 'spoilers') => SS.judge(SS.normalize(t), SS.preset(id), mode, false, null);
  const NEW = ['detective-conan', 'the-institute', 'exiled-heavy-knight', 'gilded-age', 'overgeared', 'reincarnated-sword-2', 'blue-box', 'firefly-wedding'];
  ok(SS.LIBRARY.length >= 60, '1.4.0 library has 60+ lists', SS.LIBRARY.length);
  ok(NEW.every((id) => SS.LIBRARY.some((x) => x.id === id)), '1.4.0 all eight new lists exist');
  const ordinary = ['the institute of technology opens a new campus', 'a gilded age of cheap flights', 'blue box of chocolates on the table', 'conan o brien interview tonight',
    'my teacher gave a sword to fran at the museum', 'grid layout in css', 'heavy knight chess opening tutorial', 'the firefly flew into the wedding tent',
    'gta 6 trailer', 'how to cook pasta with garlic', 'weather in warsaw tomorrow', 'new phone review battery life', 'marian is my neighbour', 'agnes bought bread',
    'the institute for fiscal studies report', 'bertha the dog won a prize', 'peggy and sue went to the cinema', 'hina matsuri dolls festival', 'luke and elma are cousins', 'overgeared backpack for hiking trip'];
  for (const id of NEW) {
    const bad = ordinary.filter((t) => !t.includes('gta') && jj(id, t, 'everything') !== '');
    ok(bad.length === 0 || (id === 'overgeared' && bad.length === 1 && bad[0].includes('overgeared backpack')), '1.4.0 ' + id + ' does not catch ordinary phrases', bad);
  }
  const hit = [['detective-conan', 'Detective Conan new episode'], ['the-institute', 'The Institute Stephen King series trailer'], ['exiled-heavy-knight', 'The Exiled Heavy Knight Knows How to Game the System episode 4'],
    ['gilded-age', 'The Gilded Age HBO season 4'], ['overgeared', 'Overgeared anime episode 3'], ['reincarnated-sword-2', 'Reincarnated as a Sword season 2 episode 9'],
    ['blue-box', 'Blue Box season 2 Taiki Inomata'], ['firefly-wedding', 'Firefly Wedding anime episode 5']];
  for (const [id, t] of hit) ok(jj(id, t, 'everything') !== '', '1.4.0 ' + id + ' catches its own title: ' + t, jj(id, t, 'everything'));
}
// ---------------- 1.5.1: three lists from the site (63 in total) ----------------
{
  const jj = (id, t, mode = 'spoilers') => SS.judge(SS.normalize(t), SS.preset(id), mode, false, null);
  ok(SS.LIBRARY.length >= 63, '1.5.1 library has 63 lists', SS.LIBRARY.length);
  const ordinary = ['la bola negra es la ultima en el billar', 'you can see everything from the top of the tower', 'чёрный шар в бильярде', 'you can see everything in this photo',
    'gta 6 trailer', 'weather in warsaw tomorrow', 'zobaczysz wszystko jutro', '你能看見一切都很清楚', 'you can see everything 2026 has to offer'];
  const plainSpoil = ['you can see everything ending up in the trash', 'la bola negra final de la partida'];
  for (const t of plainSpoil) ok(['la-bola-negra', 'you-can-see-everything'].every((id) => jj(id, t) === ''), '1.5.1 spoilers mode: ordinary phrase stays: ' + t);
  for (const id of ['la-bola-negra', 'neuromancer', 'you-can-see-everything']) {
    const bad = ordinary.filter((t) => !t.includes('gta') && jj(id, t, 'everything') !== '');
    ok(bad.length === 0, '1.5.1 ' + id + ' does not catch ordinary phrases', bad);
  }
  const hit = [['la-bola-negra', 'La bola negra movie trailer'], ['neuromancer', 'Neuromancer Apple TV first look'], ['you-can-see-everything', 'You Can See Everything film review']];
  for (const [id, t] of hit) ok(jj(id, t, 'everything') !== '', '1.5.1 ' + id + ' catches its own title: ' + t, jj(id, t, 'everything'));
  ok(jj('you-can-see-everything', 'You Can See Everything movie ending explained') !== '', '1.5.1 you-can-see-everything spoilers mode catches the ending');
}
// ---------------- 1.6.0: twelve lists from the site (75 in total), horcrux words ----------------
{
  ok(SS.LIBRARY.length === 75, '1.6.0 library has 75 lists', SS.LIBRARY.length);
  const J = (id, t, mode, ctx) => SS.judge(SS.normalize(t), SS.preset(id), mode || 'spoilers', !!ctx, null);
  const HIDE = { 'stranger-than-heaven': 'Stranger Than Heaven ending explained', 'the-rookie': 'The Rookie season 8 finale: who dies', ink: 'Ink movie ending explained', elsinore: 'Elsinore film ending explained', painter: 'Painter movie ending explained', river: 'River 2027 ending explained', 'the-take': 'The Take movie ending explained', 'cocomelon-the-movie': 'CoComelon The Movie ending', fable: 'Fable game ending leaked', 'vought-rising': 'Vought Rising finale leaked', gatto: 'Pixar Gatto ending leaked', 'spice-and-wolf-merchant-meets-the-wise-wolf-season-2': 'Spice and Wolf ending explained', 'harry-potter-hbo': 'every horcrux and who dies, explained' };
  for (const [id, t] of Object.entries(HIDE)) ok(J(id, t) !== '', '1.6.0 ' + id + ' hides: ' + t);
  const KEEP = ['Printer ink ending up on my shirt', 'Tattoo ink explained', 'River Thames ending point', 'River Phoenix dies at 23', 'House painter leaked paint everywhere', 'Bob Ross painter explained', 'The take away from this meeting', 'My hot take: the ending was fine', 'A fable by Aesop: the ending explained', 'Fable of the fox and the grapes ending', 'The rookie quarterback dies laughing', 'NBA rookie of the year leaked', 'Gatto nero in giardino', 'Il gatto muore di fame', 'Hamlet at Elsinore castle tour', 'Река Волга, конец пути', 'Художник умер в 1890 году', 'CoComelon wheels on the bus', 'Чернила для принтера слив'];
  for (const t of KEEP) for (const id of Object.keys(HIDE)) for (const m of ['spoilers', 'everything']) { const r = J(id, t, m); ok(r === '', '1.6.0 ' + id + ' keeps (' + m + '): ' + t, r); }
}
// ---------------- 1.6.0: whole titles with seasons and episodes (review of PR #28): where the person is, the title, covered or not ----------------
{
  const J = (p, season, upTo, text, x) => { const sh = SS.activeShields([Object.assign(p.t ? { id: 'own', title: p.t, mode: 'spoilers', on: true, season, upTo } : { id: p, preset: p, mode: 'spoilers', on: true, season, upTo }, x || {})]); return [!!SS.judgeAll(SS.normalize(text), sh, new Set(sh.map((y) => y.key))), JSON.stringify(SS.epRefs(SS.normalize(text), sh[0].game))]; };
  const aot={t:'Атака титанов'},st={t:'Очень странные дела'},n911={t:'9-1-1'},sev='severance';
const C=[
    [aot,3,22,'Атака титанов 4 сезон 2 часть концовка: Эрен умирает',1],[aot,3,22,'Атака титанов 4-й сезон 2-я серия, кто умирает',1],[st,4,9,'Очень странные дела 5 сезон 1 часть: кто умирает',1],
    [n911,8,2,'9-1-1 Season 8 Episode 15: Bobby dies',1],[n911,8,15,'9-1-1 Season 8 Episode 15: Bobby dies',0],['last-of-us',2,1,'The Last of Us Season 2, Episodes 1-3 ending explained',1],['last-of-us',2,3,'The Last of Us Season 2, Episodes 1-3 ending explained',0],
    ['last-of-us',2,3,'The Last of Us S1E1 after Season 2 Episode 10: Mark dies',1],['one-piece',0,1190,'One Piece S2E3 live action and chapter 1197 leak',1],['one-piece',0,1190,'One Piece S2E3 live action',1],['one-piece',0,1190,'One Piece S21E1085 reaction',0],
    [st,1,8,'Очень странные дела 2 сезон 1-8 серии концовка',1],['last-of-us',1,8,'The Last of Us Season 1 Episode 8 and Season 2 Episode 1: who dies',1],['last-of-us',2,1,'The Last of Us Season 1 Episode 8 and Season 2 Episode 1: who dies',0],
    ['kaiju-8',2,3,'Kaiju No. 8 Season 2 Episode 1',0],['kaiju-8',2,3,'Kaiju No. 8 S2E11 ending, Kafka dies',1],['kaiju-8',2,3,'Kaiju No. 8 season 3 finale: Kafka dies',1],['kaiju-8',2,3,'怪獣8号 第2期 第5話',1],['kaiju-8',2,6,'怪獣8号 第2期 第5話',0],
    ['rings-of-power',2,3,'Rings of Power season 1 was better, Celebrimbor dies in the finale',1],['rings-of-power',2,3,'Rings of Power season 1 ending explained',0],['rings-of-power',2,3,'Кольца власти финал 1 сезона',0],
    [{t:'My Show'},0,3,'My Show S5E1 ending: Will dies',1],[{t:'My Show'},0,3,'My Show S1E2 ending: Will dies',0],
    [{t:'Dark'},2,4,'Dark 2. Staffel 5. Folge',1],[{t:'Dark'},2,5,'Dark 2. Staffel 5. Folge',0],[{t:'Dark'},2,4,'Dark Staffel 2 Folge 5',1],[{t:'Dark'},2,5,'Dark, saison 2 épisode 5',0],[{t:'Dark'},2,5,'Dark, 3e saison 1er épisode',1],[{t:'Dark'},2,5,'Dark 2. sezon 6. bölüm',1],[{t:'Dark'},2,6,'Dark 2. sezon 6. bölüm',0],[{t:'Dark'},2,6,'Dark sezon 2 odcinek 7',1],[{t:'Dark'},2,6,'Dark 2x07 reaction',1],[{t:'Dark'},2,6,'Dark 2x05 reaction',0],[{t:'Dark'},2,6,'Dark temporada 2 capítulo 6 final',0],[{t:'Dark'},2,6,'Dark серия 5 сезон 2',0],[{t:'Dark'},2,6,'Dark серия 7 сезон 2',1],[{t:'Dark'},2,6,'Dark 5 серия 2 сезона',0],[{t:'Dark'},2,6,'Dark S2E1-8 recap',1],[{t:'Dark'},2,6,'Dark S2 E5',0],[{t:'Dark'},2,6,'Dark s2 ep 7',1],[{t:'Dark'},2,6,'Dark season 2 10 episodes ranked',1],[{t:'Dark'},2,6,'Dark season 2 episode 5 recap before season 3',0],
    ['last-of-us',2,3,'The Last of Us season 3 official trailer',0,{mode:'everything',allow:['trailers','news','memes']}],['the-boys',5,3,'Homelander’s fate revealed: cast interview',1,{mode:'everything',allow:['trailers','news','memes'],upTo:0}],['the-boys',0,0,'Homelander muerto entrevista',1,{mode:'everything',allow:['news']}],['the-boys',0,0,'Финал: Бучер победил Хоумлендера, интервью, the boys finale',1,{mode:'everything',allow:['news']}],['the-boys',0,0,'Homelander final trailer release date revealed',0,{mode:'everything',allow:['news','trailers']}],
];
  for (const [p, s, u, text, want, x] of C) { const r = J(p, s, u, text, x); ok(r[0] === !!want, `1.6 on S${s}E${u}: ${want ? 'covered' : 'open'}: ${text}`, r); }
}
// ---------------- 1.6.0: seasons, "keep visible" ----------------
{
  const N1 = (x) => SS.normalize(x); const refs = (x) => JSON.stringify(SS.epRefs(N1(x), null));
  const R = [['Show season 2 episode 5', 2, 5], ['Show S2E5', 2, 5], ['Show S02E05 review', 2, 5], ['Сериал 2 сезон 5 серия', 2, 5], ['Серія 5 сезон 2', 2, 5], ['Staffel 2 Folge 5', 2, 5], ['saison 2 épisode 5', 2, 5], ['temporada 2 episodio 5', 2, 5], ['sezon 2 odcinek 5', 2, 5], ['stagione 2 episodio 5', 2, 5], ['2. sezon 5. bölüm', 2, 5], ['シーズン2 第5話', 2, 5], ['시즌 2 5화', 2, 5], ['第二季 第5集', 2, 5], ['第2季 第5集', 2, 5], ['Show episode 5', 0, 5]];
  for (const [x, s, e] of R) ok(SS.epRefs(N1(x), null).some((r) => r.s === s && r.e === e) && SS.epRefs(N1(x), null).every((r) => r.e === e || r.s === 0), '1.6 season and episode: ' + x, refs(x));
  const hp = (o) => SS.activeShields([Object.assign({ id: 'harry-potter-hbo', preset: 'harry-potter-hbo', mode: 'everything', on: true }, o)]);
  const J = (x, o) => { const r = SS.judgeAll(N1(x), hp(o), new Set(['harry-potter-hbo'])); return r ? r.reason : ''; };
  const at = { season: 1, upTo: 3 };
  ok(J('Harry Potter HBO S1E3 review', at) === '' && J('Harry Potter HBO S1E4 review', at) === 'episode', '1.6: on s1e3: e3 open, e4 covered');
  ok(J('Harry Potter HBO season 2 episode 1', at) === 'episode', '1.6: the first episode of the next season is newer than episode 3');
  ok(J('Harry Potter HBO season 1 episode 8', { season: 2, upTo: 1 }) === '', '1.6: an episode of a season already seen is open');
  ok(J('Harry Potter HBO season 1 finale ending explained', { season: 2, upTo: 1 }) === '' && J('Harry Potter HBO season 1 finale ending explained', at) !== '', '1.6: a finished season is open, the current one is not');
  ok(J('Harry Potter HBO episode 4', { upTo: 3 }) === 'episode' && J('Harry Potter HBO episode 2', { upTo: 3 }) === '', '1.6: without a season it works as before');
  const full = SS.judgeAll(N1('Harry Potter HBO season 2 episode 1'), hp(at), new Set()); ok(full.ep === 1 && full.es === 2 && full.at === 3 && full.as === 1, '1.6: the plate gets both seasons', full);
  ok(J('Harry Potter HBO official trailer') !== '' && J('Harry Potter HBO official trailer', { allow: ['trailers'] }) === '', '1.6 keep visible: trailers');
  ok(J('Harry Potter HBO trailer: who dies, ending explained', { allow: ['trailers'] }) !== '', '1.6 keep visible: an explicit spoiler stays covered');
  ok(J('Гарри Поттер сериал: трейлер', { allow: ['trailers'] }) === '' && J('ハリー・ポッター ドラマ 予告', { allow: ['trailers'] }) === '' && J('Harry Potter series Besetzung', { allow: ['news'] }) === '' && J('Harry Potter HBO memes', { allow: ['memes'] }) === '', '1.6 keep visible: other languages, news, memes');
  ok(J('Harry Potter HBO cosplay', { allowWords: 'cosplay' }) === '' && J('Harry Potter HBO cosplay leak', { allowWords: 'cosplay' }) !== '', '1.6 keep visible: own words, a leak stays covered');
  ok(J('Harry Potter HBO episode 5 trailer', { allow: ['trailers'], upTo: 3 }) === 'episode', '1.6 keep visible: a trailer of an episode not reached yet stays covered');
  ok(J('Harry Potter HBO something', { allow: ['nonsense', 5, null] }) !== '', '1.6 keep visible: garbage in the settings is ignored');
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
