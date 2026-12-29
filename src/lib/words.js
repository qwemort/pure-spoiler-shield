/*!
 * Pure Spoiler Shield — word lists and the matcher (pure functions; also used by the Node tests).
 *
 * How a block of text is judged:
 *   GAME   = the game is named (GTA 6 / GTA VI / Grand Theft Auto VI / ГТА 6 / #GTA6 …)
 *   UNIQUE = a name that only exists in this game (Jason Duval, Lucia Caminos, Leonida, Port Gellhorn …)
 *   COMMON = a name that is also an everyday word or name (Jason, Lucia, Cal, Vice City, Ambrosia …)
 *   SPOIL  = a spoiler word in 13 languages (ending, dies, final mission, leak, концовка, zakończenie, 结局 …)
 *   context = the page itself is about the game (watch page / post / thread title names it)
 *
 *   "Spoilers only"  : (GAME or UNIQUE or (COMMON and context)) and SPOIL
 *   "Everything"     : GAME or UNIQUE or (COMMON and context)
 *   Own words        : always
 *
 * The lists hold no real story spoilers: only the game's public names and general spoiler words.
 */
(function (g) {
  'use strict';
  const SS = g.SS || (g.SS = {});

  /** Lower case, accents removed, every non-letter/digit becomes one space. CJK stays as it is. */
  function plainNorm(s) {
    return ' ' + String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .replace(/([\p{L}\p{N}])[’'`´]s(?![\p{L}\p{N}])/gu, '$1 s').replace(/[’'`´]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim() + ' ';
  }
  /**
   * Lower case, accents removed, every non-letter/digit becomes one space. CJK stays as it is.
   * 1.2: text to judge also gets the "decoded" forms of tricks people use to slip past filters, appended at the end
   * (the original words stay where they were, so episode numbers and phrases still work):
   *   "G T A 6", "G.T.A. 6" → gta6;  "3nding", "sp0iler" → ending, spoiler;  a Cyrillic letter inside a Latin word
   *   ("gtа" with a Russian а) and the other way round;  one typo in a strong spoiler word ("endin", "spolier").
   * plain = true: only the cleaning (word lists, own words, search box).
   */
  SS.normalize = function (s, plain) {
    const n = plainNorm(plain ? s : String(s || '').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/(\d)[.,]\d{1,2}(?=\s?(?:[kmb](?![a-z])|тыс|тис|млн|mln|mio|tys))/gi, '$1'));        // "Episode 1,195" is one number, "1.2M views" too
    if (plain) return n;
    const out = n + decoded(n); keepSigns(String(s || ''), out); return out;
  };
  /* The cleaned text has no signs, but "1-3" is a range and "24:10" is the length of a video: what stood between the numbers is kept
     aside for the reading of episodes (only for the last few hundred texts with such signs). */
  const signs = new Map();
  function keepSigns(raw, norm) {
    if (!/\d\s*[-–—~〜～&+/]\s*\d|\d:\d\d|#\d/.test(raw)) { if (signs.size) signs.delete(norm); return; }
    const row = new Set(); const clock = new Set(); const hash = new Set(); for (const m of raw.matchAll(/#(\d{1,4})(?!\d)/g)) hash.add(+m[1]);
    for (const m of raw.matchAll(/(\d{1,5})(?=\s*[-–—~〜～&+/]\s*(\d{1,5}))/g)) row.add(+m[1] + ' ' + +m[2]);
    for (const m of raw.matchAll(/(?<![\d:])\d{1,2}:\d\d(?::\d\d)?(?![\d:])/g)) clock.add(m[0].replace(/:/g, ' '));
    signs.delete(norm); signs.set(norm, { row, clock, hash }); if (signs.size > 300) signs.delete(signs.keys().next().value);
  }
  const CJK = /[぀-ヿ㐀-鿿가-힯ᄀ-ᇿ㄰-㆏]/;   // Hangul syllables become jamo after NFKD — those count as CJK too (Korean particles stick to words)

  // Cyrillic letters that look like Latin ones (and back): "gtа 6" typed with a Russian а, "спойлeр" with a Latin e
  const CYR2LAT = { 'а': 'a', 'в': 'b', 'е': 'e', 'к': 'k', 'м': 'm', 'н': 'h', 'о': 'o', 'р': 'p', 'с': 'c', 'т': 't', 'у': 'y', 'х': 'x', 'і': 'i', 'ј': 'j', 'ѕ': 's' };
  const LAT2CYR = { a: 'а', e: 'е', o: 'о', p: 'р', c: 'с', y: 'у', x: 'х', k: 'к', m: 'м', t: 'т', h: 'н', b: 'в', i: 'і' };
  const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' };
  // strong spoiler words that get one typo forgiven (≥5 letters, same first letter; "finale" is not here — "finals")
  const TYPO = ['ending', 'endings', 'spoiler', 'spoilers', 'leaked', 'betrayal', 'cutscene', 'epilogue', 'walkthrough', 'explained',
    'концовка', 'концовку', 'спойлер', 'спойлеры', 'кінцівка', 'спойлери', 'zakonczenie'];
  const TYPO_SET = new Set(TYPO);
  function oneEdit(a, b) {          // a ≠ b, true when one letter is changed, missing, extra or two neighbours are swapped
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > 1 || a[0] !== b[0]) return false;
    let i = 0; while (i < la && i < lb && a[i] === b[i]) i++;
    if (la === lb) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
    return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  }
  const LAT = /[a-z]/, CYR = /[а-яёіїєґ]/;
  function decoded(n) {
    const toks = n.trim().split(' ');
    if (toks.length > 400) return '';                    // long texts: only the plain words (speed)
    const alt = []; let changed = false; let run = [];
    // 1.5.2: a stray one-letter word right before or after ("u G T A 6", "G T A 6 i") glues onto the title. Each entry
    // is [letters left apart at the start, at the end]; every one is a whole copy of the text, so the words around the
    // title stay next to it ("G T A VI", "D U N E part three"). The first, plain gluing is never changed.
    const TRIMS = [[1, 0], [2, 0], [0, 1], [1, 1]];
    const stray = TRIMS.map(() => ({ out: [], used: false }));
    const put = (x) => { alt.push(x); for (const v of stray) v.out.push(x); };
    const flush = () => {
      if (run.length >= 3 && run.filter((x) => !/\d/.test(x)).length >= 2) {
        alt.push(run.join('')); changed = true;
        TRIMS.forEach(([a, b], i) => {
          const part = run.slice(a, run.length - b);
          // 4+ signs: shorter leftovers ("re9", "cal") matched ordinary spelled-out words
          if (part.length >= 4 && part.filter((x) => !/\d/.test(x)).length >= 2) {
            stray[i].out.push(...run.slice(0, a), part.join(''), ...run.slice(run.length - b)); stray[i].used = true;
          } else stray[i].out.push(run.join(''));
        });
      } else for (const x of run) put(x);
      run = [];
    };
    for (const t of toks) {
      if (t.length === 1 && !CJK.test(t)) { run.push(t); continue; }
      flush();
      let x = t;
      if (t.length >= 2 && t.length <= 24 && !CJK.test(t)) {
        if (LAT.test(t) && CYR.test(t)) {                  // mixed alphabets inside one word → the alphabet most letters use
          const lat = (t.match(/[a-z]/g) || []).length, cyr = (t.match(/[а-яёіїєґ]/g) || []).length;
          x = lat >= cyr ? t.replace(/./g, (c) => CYR2LAT[c] || c) : t.replace(/./g, (c) => LAT2CYR[c] || c);
        }
        if (/[a-z]/.test(x) && /[013457]/.test(x) && !/^s\d|^e\d|^ep\d|^\d+[a-z]{1,2}$|^[a-z]{1,4}\d+$/.test(x)) {
          const l = x.replace(/[013457]/g, (c) => LEET[c]); if (/^[a-z]+$/.test(l) && l.length >= 4) x = l;
        }
        if (x.length >= 5 && x.length <= 12 && !TYPO_SET.has(x)) {
          for (const w of TYPO) if (oneEdit(x, w)) { x = w; break; }
        }
      }
      if (x !== t) changed = true;
      put(x);
    }
    flush();
    return changed ? [alt, ...stray.filter((v) => v.used).map((v) => v.out)].map((v) => v.join(' ') + ' ').join('') : '';
  }

  function compile(list) {
    const words = []; const cjk = [];
    for (const raw of list) {
      const w = SS.normalize(raw, true).trim();
      if (!w) continue;
      if (CJK.test(w)) cjk.push(w); else words.push(w);
    }
    return { words: Array.from(new Set(words)), cjk: Array.from(new Set(cjk)) };
  }
  /*
   * 1.6: a list is searched by the words of the TEXT, not by every entry of the list: each set has an index
   * "first word → its entries", so a title is checked in the time of its own length, however many lists are on.
   */
  function indexOf(words) {
    const idx = new Map();
    for (const w of words) { const k = w.split(' ', 1)[0]; const e = idx.get(k); if (e) e.push(w); else idx.set(k, [w]); }
    return idx;
  }
  let lastNorm = null; let lastTokens = null; let lastCJK = false;       // one text is checked against many lists in a row: its words are cut once
  function read(norm) { if (norm !== lastNorm) { lastNorm = norm; lastTokens = Array.from(new Set(norm.split(' '))); lastCJK = CJK.test(norm); } }
  /** A matching entry, or ''. Latin/Cyrillic entries match whole words; CJK entries match anywhere. */
  function find(set, norm) {
    read(norm);
    if (set.words.length) {
      const idx = set.idx || (set.idx = indexOf(set.words));
      for (const t of lastTokens) {
        const e = t && idx.get(t);
        if (e) for (const w of e) if (w === t || norm.includes(' ' + w + ' ')) return w;
      }
    }
    if (lastCJK) for (const w of set.cjk) if (norm.includes(w)) return w;      // a CJK entry cannot be in a text without such letters
    return '';
  }
  SS.compile = compile;
  SS.find = find;

  /* ------------------------------------------------------------------ the GTA VI set */
  const GAME = [
    'gta 6', 'gta6', 'gta vi', 'gtavi', 'gta 6s', 'gta6s', 'grand theft auto 6', 'grand theft auto vi',
    'гта 6', 'гта6', 'гта vi', 'гта 6го', 'гта 6ой', 'гта шесть', 'гта 6ку',
    'グランドセフトオート6', 'gta６', '侠盗猎车手6', '俠盜獵車手6', '그랜드 테프트 오토 6', '그타6', '그타 6'
  ];
  const UNIQUE = [
    'leonida', 'leonida keys', 'port gellhorn', 'grassrivers', 'mount kalaga',
    'jason duval', 'lucia caminos', 'cal hampton', 'boobie ike', 'dre quan priest', 'drequan priest',
    'real dimez', 'bae luxe', 'raul bautista', 'brian heder',
    'cyberleek', 'extended leek',
    'леонида', 'леоніда', 'люсия каминос', 'лусия каминос', 'люсія камінос', 'джейсон дюваль', 'джейсон дюваль',
    'порт гелхорн', 'порт геллхорн'
  ];
  const COMMON = [
    'jason', 'lucia', 'cal', 'boobie', 'raul', 'brian', 'roxy', 'dimez', 'vice city', 'ambrosia', 'little cuba',
    'ocean beach', 'rockstar', 'kortz', 'вайс сити', 'вайс-сити', 'вайс сіті', 'джейсон', 'люсия', 'лусия', 'люсія', 'рокстар'
  ];
  const SPOIL = [
    // English
    'ending', 'endings', 'ending explained', 'the end', 'final mission', 'last mission', 'final boss', 'final chapter',
    'finale', 'epilogue', 'post credits', 'credits scene', 'credits', 'secret ending', 'true ending', 'bad ending', 'good ending',
    'dies', 'died', 'death', 'dead', 'killed', 'kills', 'kill', 'murdered', 'betrays', 'betrayed', 'betrayal', 'traitor',
    'twist', 'plot twist', 'plot', 'story', 'storyline', 'full story', 'spoiler', 'spoilers', 'spoils',
    'cutscene', 'cutscenes', 'leak', 'leaks', 'leaked', 'leaker', 'story leak', 'gameplay leak', 'walkthrough', 'full game',
    'last scene', 'final scene', 'who dies', 'is dead', 'reveal', 'revealed', 'mission 1', 'chapter',
    // Русский
    'концовка', 'концовки', 'концовку', 'финал', 'финала', 'финальная миссия', 'последняя миссия', 'эпилог', 'титры',
    'умирает', 'умрет', 'умер', 'умерла', 'погибает', 'погиб', 'погибла', 'смерть', 'убил', 'убила', 'убили', 'убивают', 'убьют',
    'предательство', 'предал', 'предала', 'сюжет', 'сюжета', 'спойлер', 'спойлеры', 'спойлеров', 'слив', 'слили', 'утечка',
    'катсцена', 'катсцены', 'прохождение', 'чем закончится', 'чем закончилась', 'поворот',
    // Українська
    'кінцівка', 'кінцівки', 'кінцівку', 'фінал', 'фіналу', 'фінальна місія', 'остання місія', 'епілог', 'титри',
    'помирає', 'помре', 'помер', 'померла', 'гине', 'загинув', 'загинула', 'смерть', 'вбив', 'вбила', 'вбили', 'вбивають',
    'зрада', 'зрадив', 'зрадила', 'сюжет', 'сюжету', 'спойлер', 'спойлери', 'злив', 'злили', 'витік', 'катсцена', 'проходження',
    // Polski
    'zakonczenie', 'zakończenie', 'koniec gry', 'final', 'finał', 'ostatnia misja', 'epilog', 'napisy koncowe',
    'umiera', 'umrze', 'zginie', 'zginal', 'zginęła', 'smierc', 'śmierć', 'zabija', 'zabil', 'zabity', 'zdrada', 'zdradza',
    'fabula', 'fabuła', 'spoiler', 'spojler', 'spoilery', 'wyciek', 'przeciek', 'przerywnik', 'przejscie gry',
    // Deutsch
    'ende', 'das ende', 'finale', 'letzte mission', 'abspann', 'stirbt', 'gestorben', 'tod', 'getotet', 'getötet', 'verrat',
    'verrater', 'handlung', 'geschichte', 'wendung', 'spoiler', 'leak', 'geleakt', 'zwischensequenz', 'komplettlosung',
    // Español / Português
    'final', 'el final', 'ultima mision', 'última misión', 'muere', 'murio', 'murió', 'muerte', 'mata', 'traicion', 'traición',
    'trama', 'giro', 'filtracion', 'filtración', 'filtrado', 'cinematica', 'morre', 'morreu', 'morte', 'traicao', 'traição',
    'enredo', 'reviravolta', 'vazamento', 'vazou', 'ultima missao', 'última missão',
    // Français / Italiano
    'fin', 'la fin', 'derniere mission', 'dernière mission', 'meurt', 'mort', 'tue', 'trahison', 'intrigue', 'rebondissement',
    'fuite', 'muore', 'morto', 'morte', 'uccide', 'tradimento', 'trama', 'colpo di scena', 'ultima missione', 'finale',
    // Türkçe
    'son', 'oyunun sonu', 'son gorev', 'son görev', 'oluyor', 'ölüyor', 'oldu', 'öldü', 'olum', 'ölüm', 'ihanet', 'hikaye', 'sizinti', 'sızıntı',
    // 日本語 / 中文 / 한국어
    'エンディング', '結末', 'ラスボス', '最終ミッション', '死亡', '死ぬ', 'ネタバレ', 'リーク', '流出',
    '结局', '結局', '剧透', '劇透', '最终任务', '死亡', '泄露', '泄漏', '剧情',
    '엔딩', '결말', '스포', '스포일러', '사망', '죽음', '유출', '마지막 미션'
  ];

  SPOIL.push('season finale', 'series finale', 'finale episode', 'post credit', 'post credits scene', 'mid credits', 'mid credit scene',
    'manga spoilers', 'novel spoilers', 'book spoilers', 'leaked chapter', 'raw scans', 'raws', 'who survives', 'ending scene', 'last episode',
    'финал сезона', 'последняя серия', 'сцена после титров', 'фінал сезону', 'остання серія', 'scena po napisach', 'ostatni odcinek');
  // 1.1: how anime and series get spoiled — power-ups, new forms, comebacks (13 languages)
  SPOIL.push('awakens', 'awakening', 'awakened', 'new form', 'final form', 'true form', 'transformation', 'transforms', 'power up', 'powers up', 'new power',
    'true identity', 'identity revealed', 'resurrected', 'revived', 'comes back to life', 'is alive', 'survives',
    'пробуждает', 'пробуждение', 'пробудил', 'пробудила', 'новая форма', 'финальная форма', 'истинная форма', 'трансформация', 'превращается',
    'новая сила', 'получил силу', 'воскрес', 'воскресла', 'воскрешение', 'выжил', 'выжила', 'настоящая личность', 'раскрыта личность',
    'пробуджує', 'пробудження', 'нова форма', 'справжня форма', 'трансформація', 'нова сила', 'воскрес', 'воскресла', 'вижив', 'вижила',
    'przebudzenie', 'nowa forma', 'prawdziwa forma', 'transformacja', 'nowa moc', 'wskrzeszony', 'przezyl', 'przeżył',
    'erwacht', 'erwachen', 'neue form', 'wahre form', 'verwandlung', 'neue kraft', 'wiederbelebt', 'uberlebt', 'überlebt',
    'eveil', 'éveil', 'nouvelle forme', 'vraie forme', 'nouveau pouvoir', 'ressuscite', 'survit',
    'despierta', 'despertar', 'nueva forma', 'forma final', 'transformacion', 'transformación', 'nuevo poder', 'resucita', 'sobrevive',
    'desperta', 'nova forma', 'transformacao', 'transformação', 'novo poder', 'ressuscita', 'sobrevive',
    'risveglio', 'si risveglia', 'nuova forma', 'vera forma', 'trasformazione', 'nuovo potere', 'resuscita', 'sopravvive',
    'uyanis', 'uyanış', 'yeni form', 'gercek form', 'gerçek form', 'donusum', 'dönüşüm', 'yeni guc', 'yeni güç', 'diriliyor',
    '覚醒', '新形態', '真の姿', '復活', '觉醒', '新形态', '真身', '复活', '각성', '새로운 형태', '부활');
  // 1.2: family reveals — "son of Roger", "Luffy's father", "ван пис сын роджера" (Антон 06.11)
  SPOIL.push('son of', 'daughter of', 'father of', 'mother of', 'is the son', 'is the father', 'real father', 'true father', 'real mother',
    'his father', 'her father', 'related to', 'сын', 'сына', 'сыном', 'дочь', 'дочери', 'настоящий отец', 'отец луффи', 'син', 'сина', 'донька',
    'справжній батько', 'syn', 'syna', 'córka', 'corka', 'prawdziwy ojciec', 'sohn von', 'tochter von', 'hijo de', 'hija de', 'fils de', 'figlio di',
    '息子', '父親', '儿子', '父亲', '아들', '아버지');
  // 1.2: plot retold in a search snippet — "Санджи … чтобы раз и навсегда победить его … появляется Ника" (Антон 06.11)
  SPOIL.push('defeats', 'defeated', 'finally defeats', 'is defeated', 'wins against', 'победить', 'победил', 'победила', 'побеждает', 'побеждён', 'побежден',
    'одолел', 'одолела', 'раз и навсегда', 'перемагає', 'переміг', 'перемогла', 'pokonuje', 'pokonal', 'pokonał', 'besiegt', 'vence a', 'derrota a', 'vainc', 'sconfigge',
    '倒す', '倒した', '打败', '击败', '이긴다', '쓰러뜨린다');
  const SPOIL_SET = compile(SPOIL);

  /*
   * 1.2: weak spoiler words. Alone they mean nothing ("The Final Big Preview", "Rockstar Just Revealed … gameplay",
   * "final trailer", "story trailer"): they count only when the text is not about a trailer/preview/release/price/news.
   * Strong words (ending, dies, leak, spoiler …) count always. Same rule for every list.
   */
  const WEAK = ['final', 'reveal', 'revealed', 'story', 'storyline', 'full story', 'plot', 'chapter', 'credits', 'the end', 'fin', 'la fin',
    'son', 'ende', 'das ende', 'el final', 'finał', 'finał', 'trama', 'giro', 'enredo', 'hikaye', 'geschichte', 'handlung', 'intrigue',
    'tue', 'mata', 'full game', 'сюжет', 'сюжета', 'сюжету', 'финал', 'финала', 'фінал', 'фіналу', 'fabula', 'fabuła', '剧情'];
  const MARKETING = ['trailer', 'trailers', 'teaser', 'teasers', 'preview', 'previews', 'gameplay', 'release', 'release date', 'released',
    'launch', 'launches', 'price', 'prices', 'pre order', 'preorder', 'pre orders', 'details', 'news', 'update', 'showcase', 'map', 'graphics',
    'edition', 'reaction', 'reacts', 'review', 'reviews', 'screenshot', 'screenshots', 'announcement', 'announced', 'confirmed', 'rumor',
    'rumors', 'rumour', 'rumours', 'everything we know', 'missed', 'tráiler', 'avance', 'precio', 'jugabilidad', 'vorschau', 'preis',
    'трейлер', 'трейлера', 'тизер', 'геймплей', 'дата выхода', 'цена', 'обзор', 'новости', 'превью', 'анонс', 'реакция', 'графика', 'карта',
    'дата виходу', 'ціна', 'огляд', 'новини', 'реакція', 'zwiastun', 'recenzja', 'cena', 'premiera', 'data premiery', 'zapowiedz', 'zapowiedź',
    'rozgrywka', 'bande annonce', '予告', 'トレーラー', '発売日', '预告', '发售日', '예고편', '트레일러'];
  const WEAK_N = new Set(WEAK.map((x) => SS.normalize(x, true).trim()));
  const STRONG_SET = compile(SPOIL.filter((x) => !WEAK_N.has(SS.normalize(x, true).trim())));
  const WEAK_SET = compile(WEAK);
  const MARKETING_SET = compile(MARKETING);
  /** Is there a spoiler word? Strong — always; weak — only when the text is not about trailers, release, price, news. */
  SS.hasSpoiler = function (norm, strongOnly) {
    if (find(STRONG_SET, norm)) return true;
    if (strongOnly) return false;                    // 1.3 "light" level: only the strong words
    return !!find(WEAK_SET, norm) && !find(MARKETING_SET, norm);
  };
  /** 1.3: three free levels. light = strong spoiler words only; spoilers (medium) = strong + weak; everything (hard) = any mention. */
  SS.level = function (m) { return m === 'everything' ? 'everything' : m === 'light' ? 'light' : 'spoilers'; };

  /*
   * Phrases that say the opposite: "no spoilers", "spoiler-free review", "ending theme". They are cut out before the
   * spoiler words are looked for (only in "spoilers only": "everything" still hides any mention).
   */
  const SAFE = ['no spoilers', 'no spoiler', 'spoiler free', 'spoilerfree', 'spoilers free', 'without spoilers', 'non spoiler', 'zero spoilers',
    'ending theme', 'ending song', 'opening and ending', 'opening ending', 'ending full', 'never ending', 'neverending',
    'без спойлеров', 'без спойлера', 'без спойлерів', 'без спойлеру', 'bez spoilerow', 'bez spoilerów', 'bez spojlerow',
    'ohne spoiler', 'spoilerfrei', 'sans spoiler', 'sans spoilers', 'sin spoilers', 'sin spoiler', 'sem spoilers', 'sem spoiler',
    'senza spoiler', 'spoilersiz', 'spoiler yok', 'ネタバレなし', 'ネタバレ無し', 'ネタバレ無', '无剧透', '無劇透', '不剧透', '스포 없음', '스포없음', '노스포'];
  const SAFE_NORM = SAFE.map((x) => SS.normalize(x, true).trim()).filter(Boolean);
  SS.stripSafe = function (norm) {
    let s = norm;
    for (const p of SAFE_NORM) {
      if (CJK.test(p)) s = s.split(p).join(' ');
      else s = s.split(' ' + p + ' ').join('  ');
    }
    return s;
  };

  /*
   * Episode and chapter numbers in a text: "episode 12", "ep 12", "chapter 1197", "серия 12", "1197 глава", "s2e5",
   * "第12話", "12화", and "<title> 1197" (anime titles are often followed by the chapter number).
   */
  const EP_WORDS = 'episodes?|eps?|chapters?|chap|ch|серия|серии|серию|эпизод|эпизода|эпизоде|глава|главы|главе|главу|серія|серії|серію|епізод|епізоду|розділ|розділу|odcinek|odcinka|odc|rozdział|rozdzial|rozdziału|rozdzialu|folge|kapitel|chapitre|episode|capitulo|capítulo|episodio|capitolo|puntata|bolum|bolumu|bölüm|bölümü';
  const EP_AFTER = new RegExp(' (?:' + EP_WORDS + ') (?:no |nr |n )?(\\d{1,5})(?= )', 'g');
  const EP_BEFORE = new RegExp(' (\\d{1,5}) (?:' + EP_WORDS + ')(?= )', 'g');
  const EP_SE = / s\d{1,2} ?e(\d{1,4})(?= )/g;
  // Hangul is decomposed by normalize() (NFKD), so the Korean suffixes are decomposed here too
  const EP_CJK = new RegExp('第\\s?(\\d{1,5})\\s?[話话集章回]|(\\d{1,5})\\s?(?:話|话|集|章|' + ['화', '편', '회'].map((x) => x.normalize('NFKD')).join('|') + ')|(?:' + plainNorm('エピソード').trim() + '|' + '에피소드'.normalize('NFKD') + ') ?(\\d{1,4})|第 ?([一二三四五六七八九十]{1,3}) ?[話话集回]', 'g');
  /** 三 → 3, 十二 → 12, 二十四 → 24. */
  function cnNumber(x) { if (!x) return 0; const d = '〇一二三四五六七八九'; const [a, b] = x.split('十'); return b === undefined ? d.indexOf(x) : (a ? d.indexOf(a) : 1) * 10 + (b ? d.indexOf(b) : 0); }
  SS.episodes = function (norm, titles) {
    const out = [];
    const add = (x) => { const n = parseInt(x, 10); if (n > 0 && n < 100000) out.push(n); };
    for (const re of [EP_AFTER, EP_BEFORE, EP_SE]) { re.lastIndex = 0; for (let m = re.exec(norm); m; m = re.exec(norm)) add(m[1]); }
    EP_CJK.lastIndex = 0; for (let m = EP_CJK.exec(norm); m; m = EP_CJK.exec(norm)) add(m[1] || m[2] || m[3] || cnNumber(m[4]));
    return out.concat(afterTitle(norm, titles));
  };
  /** "<title> 1197": the number right after a title. */
  function afterTitle(norm, titles) {
    const out = [];
    for (const w of titles ? titles.words : []) {
      if (/\d$/.test(w)) continue;                         // "gta 6", "dune 3": the number is the title
      const at = norm.indexOf(' ' + w + ' '); if (at < 0) continue;
      const m = /^ (\d{2,5}) /.exec(norm.slice(at + w.length + 1)); const n = m ? +m[1] : 0;
      if (n && (n < 1900 || n > 2100)) out.push(n);         // not a year
    }
    return out;
  }

  /*
   * 1.6: seasons. "season 2 episode 5", "s2e5", "2x05", "2 сезон 1-8 серии", "2. Staffel 5. Folge", "second season", "Season II", "2期", "시즌 2".
   * Read by the whole text, not word by word: in one text numbers stand either after their words ("season 2 episode 5") or before
   * them ("2 сезон 5 серия"); the way that gives a number to more words wins, a tie goes to the habit of the language.
   *   readEpisodes(norm, titles) → { refs: [{ s, e, u, doubt }], seasons, sure }
   *     s = 0: the text does not say the season; u: it says "new season" without a number; doubt: a number next to the word that may
   *     be something else; seasons: every season the text may name, sure: those it names for certain.
   * What stays unclear is read both ways: a doubt covers, it never opens. Lengths and views ("24 minutes", "24:10") are not episodes.
   */
  const words1 = (l) => new Set(l.map((x) => plainNorm(x).trim()));
  const SE_AFTER = words1(['season', 'seasons', 'staffel', 'staffeln', 'saison', 'saisons', 'temporada', 'temporadas', 'stagione', 'stagioni']);
  const SE_BEFORE = words1(['сезон', 'сезона', 'сезоне', 'сезону', 'сезоны', 'сезонов', 'сезони', 'сезоні', 'сезонів', 'sezon', 'sezonu', 'sezonie', 'sezona', 'sezony', 'sezonun']);
  const isSe = (x) => SE_AFTER.has(x) || SE_BEFORE.has(x);
  const EP_MANY = 'episodes|eps|chapters|folgen|odcinki|episodi|episodios|capitulos|caps|kapiteln';        // "10 episodes" is a count, "episodes 1-3" are numbers
  const MANY = new RegExp('^(?:' + EP_MANY + ')$'); const EP_WORD = new RegExp('^(?:' + plainNorm(EP_WORDS.replace(/\?/g, '')).trim().split(' ').join('|') + '|episode|eps|ep|chapter|серий|серій|серию|серией|cap|lepisode|lepisodio|' + EP_MANY + ')$');
  const EP_BEFORE_W = /^(?:сер|эпиз|епіз|глав|розд|bolum)/;
  const SE_CJK = new RegExp('(?:' + plainNorm('シーズン').trim() + '|' + plainNorm('시즌').trim() + ') ?(\\d{1,2})|第 ?(\\d{1,2}|[一二三四五六七八九]) ?[季期]|(\\d{1,2}) ?(?:[季期]|' + '기'.normalize('NFKD') + '(?= ))', 'g');
  const SE_CN = '〇一二三四五六七八九'; const JOIN = new Set(['and', 'и', 'та', 'i', 'y', 'e', 'et', 'und', 've', 'to', 'по', 'до', 'do', 'bis', 'a']);
  // "second season", "третий сезон", "Season II", "season two"
  const SAID = new Map(); [
    'first one i первый первая первого перший перша першого pierwszy pierwszego pierwsza erste ersten premiere premier primera primeira prima primo birinci ilk',
    'second two ii второй вторая второго другий друга другого drugi drugiego druga zweite zweiten deuxieme seconde segunda seconda secondo ikinci',
    'third three iii третий третья третьего третій третя третього trzeci trzeciego trzecia dritte dritten troisieme tercera terceira terza terzo ucuncu',
    'fourth four iv четвертый четвёртый четвертая четвертого четвертий четверта czwarty czwartego czwarta vierte vierten quatrieme cuarta quarta quarto dorduncu',
    'fifth five v пятый пятая пятого п’ятий п’ята п’ятого piąty piątego piąta fünfte fünften cinquieme quinta quinto besinci',
    'sixth six vi шестой шестая шестого шостий шоста шостого szósty szóstego szósta sechste sechsten sixieme sexta sesta sesto altinci',
    'seventh seven vii седьмой седьмая седьмого сьомий сьома сьомого siódmy siódmego siódma siebte siebten septieme septima setima settima yedinci',
    'eighth eight viii восьмой восьмая восьмого восьмий восьма ósmy ósmego ósma achte achten huitieme octava oitava ottava sekizinci',
    'ninth nine ix девятый девятая девятого дев’ятий дев’ята dziewiąty dziewiątego neunte neunten neuvieme novena nona dokuzuncu',
    'tenth ten x десятый десятая десятого десятий десята dziesiąty dziesiątego zehnte zehnten dixieme decima onuncu',
  ].forEach((l, i) => { for (const x of l.split(' ')) SAID.set(plainNorm(x).trim(), i + 1); });
  const PART = words1(['part', 'pt', 'vol', 'volume', 'volumen', 'book', 'часть', 'части', 'частина', 'том', 'czesc', 'część', 'teil', 'partie', 'parte', 'tom', 'kisim']);
  const AFTER_WORD = /^(?:i|ii|iii|iv|v|vi|vii|viii|ix|x|one|two|three|four|five|six|seven|eight|nine|ten|dos|tres)$/;      // "Season II", "season two"; before the word only "II сезон"
  const NEW_ONE = words1(['new', 'final', 'last', 'next', 'latest', 'upcoming', 'новый', 'нового', 'новом', 'последний', 'последнего', 'финальный', 'финального', 'следующий', 'следующего', 'новий', 'останній', 'останнього', 'фінальний', 'наступний', 'nowy', 'nowego', 'ostatni', 'ostatniego', 'finałowy', 'neue', 'neuen', 'letzte', 'letzten', 'finale', 'nouvelle', 'derniere', 'nueva', 'ultima', 'nova', 'nuova', 'yeni', 'son']);
  // lengths, views, ages: numbers of the site, not of the story
  const UNIT = new RegExp(' \\d+[kmb]? (?:k |m |mln |mio |тыс |тис |млн |tys )?(?:' + ['views?', 'viewers', 'likes?', 'comments?', 'replies', 'points?', 'votes?', 'upvotes?', 'subscribers', 'sec(?:ond)?s?', 'min(?:ute)?s?', 'hrs?', 'hours?', 'days?', 'weeks?', 'months?', 'years?',
    'просмотр\\S*', 'перегляд\\S*', 'лайк\\S*', 'лаик\\S*', 'комментар\\S*', 'коментар\\S*', 'сек(?:унд\\S{0,2})?', 'мин(?:ут\\S{0,2})?', 'хв(?:илин\\S{0,2})?', 'час(?:а|ов)?', 'года?', 'годин\\S{0,2}', 'дн(?:я|еи|еи|і|ів|ів)', 'день', 'недел\\S*', 'тижн\\S*', 'месяц\\S*', 'місяц\\S*', 'лет', 'рок\\S{0,2}',
    'wyswietl\\S*', 'sekund\\S*', 'minut\\S*', 'godzin\\S*', 'dni', 'tygodni\\S*', 'miesiec\\S*', 'miesiac\\S*', 'lat', 'aufrufe', 'stunden?', 'tagen?', 'wochen?', 'monaten?', 'jahren?', 'vues', 'secondes?', 'heures?', 'jours?', 'semaines?', 'mois', 'ans', 'visualiza\\S*', 'visualizz\\S*', 'segundos', 'secondi', 'horas?', 'ore', 'dias?', 'semanas?', 'meses', 'anos?', 'giorn[oi]', 'settiman[ae]', 'mesi', 'anni', 'goruntuleme', 'saniye', 'dakika', 'saat', 'hafta', 'yil'].join('|') + ')(?= )', 'g');
  const ORD = 'st|nd|rd|th|a|e|и|го|му|ша|га|та|я|ая|ои|ий|о|er|eme|ere'; const NUM = new RegExp('^(\\d{1,5})(' + ORD + ')?$'); const NTH = new RegExp('^\\d{1,3}(?:' + ORD + ')$'); const ORD_GAP = new RegExp(' (\\d{1,5}) (и|го|му|ша|га|та|я|ая|ои|о|st|nd|rd|th)(?= )', 'g');
  const num = (x) => { const m = NUM.exec(x || ''); const n = m ? +m[1] : 0; return n >= 1900 && n <= 2100 ? 0 : n; };      // 2026 is a year
  const numbered = new WeakMap();
  /** "Kaiju No. 8", "9-1-1", "Edgerunners 2": the number is the title's own. "The Boys season 5" stays: that one is a season. */
  function cutTitles(norm, titles) {
    if (!titles) return norm;
    let l = numbered.get(titles);
    if (!l) { l = { words: titles.words.filter((w) => /\d/.test(w) && !w.split(' ').some((x) => /^s\d+$/.test(x) || isSe(x) || EP_WORD.test(x))).sort((a, b) => b.length - a.length), cjk: titles.cjk.filter((w) => /\d/.test(w) && !/[季期]/.test(w)) }; numbered.set(titles, l); }
    for (const w of l.words) if (norm.includes(' ' + w + ' ')) norm = norm.split(' ' + w + ' ').join(' ~ ');
    for (const w of l.cjk) if (norm.includes(w)) norm = norm.split(w).join(' ~ ');
    return norm;
  }
  /** The numbers next to word i on one side: { at: [places], v: [values] }. More than one only for a range or a list: "1-3", "5 and 6", "1, 2, 3". */
  function rowAt(w, i, d, row) {
    const at = []; const v = [];
    for (let k = i + d; k >= 0 && k < w.length; k += d) {
      if (d > 0 && !v.length && k === i + 1 && /^(?:no|nr|n|num)$/.test(w[k])) continue;
      if (d > 0 && !v.length && NTH.test(w[k]) && (isSe(w[k + 1]) || EP_WORD.test(w[k + 1] || ''))) break;        // "3rd season 1st episode": the first belongs to the episode
      const joined = v.length && JOIN.has(w[k]) && num(w[k + d]); if (joined) k += d;
      const n = num(w[k]); if (!n) break;
      if (v.length) { const a = d > 0 ? v[v.length - 1] : n; const b = d > 0 ? n : v[v.length - 1]; if (b <= a || !(joined || b === a + 1 || (row && row.has(a + ' ' + b)))) break; }
      at.push(k); v.push(n);
    }
    return { at, v };
  }
  let seNorm = null; let seTitles = null; let seOut = null;
  function readEpisodes(norm, titles) {
    if (norm === seNorm && titles === seTitles) return seOut;
    const sign = signs.get(norm); let text = norm;
    if (/\d/.test(text)) { if (sign) for (const c of sign.clock) text = text.split(' ' + c + ' ').join(' ~ '); text = text.replace(UNIT, ' ~').replace(UNIT, ' ~'); }
    text = cutTitles(text, titles).replace(ORD_GAP, ' $1$2'); const w = text.trim().split(' '); const row = sign && sign.row;
    w.forEach((x, i) => {
      if (!isSe(x) && !EP_WORD.test(x)) return;
      const behind = SE_BEFORE.has(x) || EP_BEFORE_W.test(x); const l = SAID.get(w[i - 1]);
      if (l && (!AFTER_WORD.test(w[i - 1]) || (behind && /^[ivx]{2,}$/.test(w[i - 1])))) w[i - 1] = l + 'th';
      else if (SAID.has(w[i + 1]) && (behind || AFTER_WORD.test(w[i + 1]))) w[i + 1] = String(SAID.get(w[i + 1]));
    });
    const marks = []; const maybe = new Set(); const all = []; const taken = new Map(); let unnamed = false;        // marks: { i, s: seasons } or { i, e: episodes }, in the order of the text
    w.forEach((x, i) => {
      const m = /^s(\d{1,2})(?:(?:ep?|b)(\d{1,4}))?$/.exec(x) || /^(\d{1,2})[xх](\d{1,3})$/.exec(x) || /^t(\d{1,2})(?:ep?|cap)(\d{1,4})$/.exec(x) || /^с(\d{1,2})[эс](\d{1,4})$/.exec(x) || /^(\d{1,2})с(\d{1,4})с?$/.exec(x)
        || (/^(?:cap|ep?\d*)$/.test(w[i + 1] || '') ? /^t(\d{1,2})$/.exec(x) : null);
      if (m && +m[1]) {
        const next = !m[2] && /^ep?(\d{1,4})$/.exec(w[i + 1] || ''); const no = num(w[i + 1]); const e = +(m[2] || (next && next[1]) || (sign && no && sign.hash.has(no) ? no : 0)); marks.push({ i, s: [+m[1]] });        // "S2 #1"
        if (e) { const at = next || !m[2] ? i + 1 : i; const n = num(w[at + 1]); const e2 = /^e(\d{1,4})$/.exec(w[at + 1] || ''); marks.push({ i: i + .5, e: [e, ...(n > e && row && row.has(e + ' ' + n) ? [n] : []), ...(e2 ? [+e2[1]] : [])], own: +m[1] }); }
      } else if (isSe(x) || (num(w[i + 1]) && (x === 'series' || x === 'temp' || (x === 'st' && EP_WORD.test(w[i + 2] || ''))))) {
        all.push({ i, season: true, left: SE_BEFORE.has(x) }); if (NEW_ONE.has(w[i - 1]) || (NEW_ONE.has(w[i + 1]) && x !== 'season' && x !== 'saison')) unnamed = true;
      } else if (EP_WORD.test(x)) all.push({ i, season: false, left: EP_BEFORE_W.test(x), many: MANY.test(x) });
      else { const e = /^ep(\d{1,4})$/.exec(x); if (e && !/^s\d{1,2}$/.test(w[i - 1] || '')) marks.push({ i, e: [+e[1]] }); }
    });
    // "Stranger Things 5 Episode 8": a single digit right after the title of a series may be its season
    let at5 = -1; for (const t of titles ? titles.words : []) { if (/\d$/.test(t)) continue; const at = text.indexOf(' ' + t + ' '); if (at < 0) continue; const k = (at ? text.slice(0, at).trim().split(' ').filter(Boolean).length : 0) + t.split(' ').length; if (/^[2-9]$/.test(w[k] || '')) { at5 = k; break; } }
    if (all.length) {
      const L = all.map((x) => (x.many ? { at: [], v: [] } : rowAt(w, x.i, -1, row))); const R = all.map((x) => rowAt(w, x.i, 1, row));
      const l = L.filter((x) => x.v.length).length; const r = R.filter((x) => x.v.length).length; const habit = all.filter((x) => x.left).length * 2;
      const first = !!L[0].v.length - !!R[0].v.length;
      const leftFirst = l !== r ? l > r : first ? first > 0 : (habit !== all.length ? habit > all.length : all[0].left);
      const take = (k, o) => { for (const a of o.at) taken.set(a, k); all[k].v = o.v; all[k].at = o.at; };
      const free = (o) => { const c = o.at.findIndex((a) => taken.has(a)); return c < 0 ? o : { at: o.at.slice(0, c), v: o.v.slice(0, c) }; };
      all.forEach((x, k) => { const o = (leftFirst || NTH.test(w[x.i - 1] || '') ? L : R)[k]; if (o.v.length) take(k, o); });        // "5a temporada": an ordinal always belongs to the word after it
      all.forEach((x, k) => {
        const o = (leftFirst ? R : L)[k]; const f = free(o);
        if (!x.v && f.v.length) take(k, f);
        else if (!x.v && o.v.length > 1) {                      // "season 2 10 episodes": one row between two words — each takes its side
          const y = all[taken.get(o.at[0])]; if (y && y.v && y.v.length > 1) { const p = y.at.indexOf(o.at[0]); x.v = [y.v[p]]; y.v = y.v.filter((n, q) => q !== p); }
        } else if (x.v && x.v.length === 1 && f.v.length && f.at[0] !== at5 && !PART.has(w[f.at[0] - 1]) && !NTH.test(w[x.at ? x.at[0] : -1] || '') && !(leftFirst ? R : L).some((y, q) => q !== k && !all[q].v)) x.other = f.v;     // a second number next to the same word: it may be the real one
      });
      for (const x of all) if (x.many && !x.v && !all.some((y) => !y.season && y.v) && !marks.some((y) => y.e)) { const o = free(rowAt(w, x.i, -1, row)); if (o.v.length) x.other = o.v; }        // "10 episodes ranked": all ten may be in it
      for (const x of all) {
        const v = (x.v || []).filter((n) => !x.season || n < 100); const o = x.other || [];
        if (x.season) { if (v.length) marks.push({ i: x.i, s: v }); for (const n of o) if (n < 100) maybe.add(n); } else if (v.length || o.length) marks.push({ i: x.i, e: v, other: o });
      }
    }
    SE_CJK.lastIndex = 0; for (let m = SE_CJK.exec(text); m; m = SE_CJK.exec(text)) { const n = +(m[1] || m[3] || 0) || +m[2] || (m[2] ? SE_CN.indexOf(m[2]) : 0); if (n > 0) { marks.push({ i: 1000 + m.index, s: [n] }); const e = /^ ?(?:ep ?)?(\d{1,3})(?= )/.exec(text.slice(m.index + m[0].length)); if (e) marks.push({ i: 1000.5 + m.index, e: [+e[1]], own: n }); } }
    marks.sort((a, b) => a.i - b.i);
    const S = marks.filter((x) => x.s); const E = marks.filter((x) => x.e); const sure = Array.from(new Set(S.flatMap((x) => x.s)));
    const guess = at5 >= 0 && !taken.has(at5) ? +w[at5] : 0; if (guess) maybe.add(guess);
    const lone = !S.length && guess ? guess : 0; const u = !S.length && !lone && unnamed;
    const before = !!S.length && (!E.length || S[0].i < E[0].i);        // "season 2 episode 5" or "5 серия 2 сезона": which season an episode belongs to
    const refs = []; const add = (s, e, doubt) => { if (e > 0 && !refs.some((r) => r.s === s && r.e === e)) refs.push(Object.assign({ s, e }, u ? { u } : null, doubt ? { doubt } : null)); };
    for (const x of E) {
      const near = before ? S.filter((y) => y.i < x.i).pop() || S.find((y) => y.i > x.i) : S.find((y) => y.i > x.i) || S.filter((y) => y.i < x.i).pop();
      const s = x.own || (near ? near.s[near.s.length - 1] : lone); for (const e of x.e) add(s, e); for (const e of x.other || []) add(s, e, true);
    }
    const one = sure.length === 1 ? sure[0] : lone;
    EP_CJK.lastIndex = 0; for (let m = EP_CJK.exec(text); m; m = EP_CJK.exec(text)) add(one, +(m[1] || m[2] || m[3]) || cnNumber(m[4]));
    const used = new Set(refs.map((r) => r.e).concat(sure));
    for (const n of afterTitle(text, titles)) if (!used.has(n)) add(E.length ? 0 : one, n, E.length > 0);
    seNorm = norm; seTitles = titles; seOut = { refs, sure, seasons: Array.from(new Set(sure.concat(Array.from(maybe)))) };
    return seOut;
  }
  SS.seasons = (norm, titles) => readEpisodes(norm, titles).seasons;
  SS.epRefs = (norm, titles) => readEpisodes(norm, titles).refs;
  /** The season a person is in: a show without a season is watched from the first one. */
  const mySeason = (p) => p.season || (p.kind === 'show' || p.kind === 'custom' ? 1 : 0);
  const THROUGH = 60;        // no season is this long: such a number is counted through the whole series ("S21E1085")
  /** Is this episode later than what the person has seen? An anime without a season is counted through: season 2 and up is then unclear. */
  function later(r, my, upTo) {
    if (r.u) return true;
    if (my && r.s) return r.s > my || (r.s === my && r.e > upTo);
    return r.e > upTo || (!my && r.s > 1 && r.e < THROUGH);
  }
  const ENDS = words1(['ending', 'endings', 'finale', 'final', 'end', 'финал', 'финала', 'финале', 'концовка', 'концовку', 'концовки', 'фінал', 'фіналу', 'кінцівка', 'кінцівку', 'finał', 'finału', 'zakończenie', 'zakończenia', 'ende', 'fin', 'finał', 'fine', 'finali', 'finali', 'sonu', 'finali']);
  const LINK = words1(['of', 'the', 'del', 'de', 'la', 'da', 'do', 'della', 'der', 'von']);
  /** The text without what is said about a season it names: "season 1 ending explained", "финал 1 сезона" → nothing left to spoil. */
  function awayFromSeasons(norm) {
    const w = norm.trim().split(' '); const cut = new Set();
    w.forEach((x, i) => {
      const own = /^s\d{1,2}$/.test(x); if (!own && !isSe(x)) return;
      let a = i; let b = i; if (!own) { if (num(w[i - 1]) || SAID.has(w[i - 1])) a--; if (num(w[i + 1]) || SAID.has(w[i + 1])) b++; }
      for (let k = a; k <= b + 3; k++) cut.add(k);
      let k = a - 1; while (LINK.has(w[k])) k--; if (ENDS.has(w[k])) for (; k < a; k++) cut.add(k);
    });
    return ' ' + w.filter((x, i) => !cut.has(i)).join(' ') + ' ';
  }

  /*
   * 1.6: "keep visible": trailers, news, memes and the person's own words. They let a mention through; they never let an
   * explicit spoiler through ("trailer … ending explained" stays covered), nor an episode the person has not reached.
   */
  const ALLOW = {
    trailers: ['trailer', 'trailers', 'teaser', 'teasers', 'official clip', 'promo', 'трейлер', 'трейлера', 'трейлеры', 'трейлери', 'тизер', 'тизеры', 'тизери', 'промо', 'zwiastun', 'zwiastuny', 'bande annonce', 'bandes annonces', 'avance', 'fragman', 'fragmani', '予告', 'トレーラー', 'ティザー', '예고편', '트레일러', '티저', '预告', '預告'],
    news: ['cast', 'casting', 'casts', 'release date', 'premiere date', 'release window', 'announced', 'announcement', 'renewed', 'interview', 'box office', 'filming', 'дата выхода', 'дата премьеры', 'каст', 'актеры', 'актёры', 'интервью', 'продлили', 'анонс', 'съемки', 'дата виходу', 'дата прем єри', 'актори', 'інтерв ю', 'продовжили', 'зйомки', 'obsada', 'data premiery', 'wywiad', 'zapowiedz', 'besetzung', 'starttermin', 'date de sortie', 'distribution', 'fecha de estreno', 'reparto', 'entrevista', 'data de estreia', 'elenco', 'data di uscita', 'intervista', 'oyuncu kadrosu', 'cikis tarihi', 'roportaj', 'キャスト', '公開日', 'インタビュー', '캐스팅', '출연진', '공개일', '인터뷰', '演员', '上映日期', '定档', '采访'],
    memes: ['meme', 'memes', 'мем', 'мемы', 'мема', 'меми', 'memy', 'mem', 'shitpost', 'ミーム', '밈', '梗图', '表情包'],
  };
  SS.ALLOW_KINDS = Object.keys(ALLOW);
  const ALLOW_SETS = {}; for (const k of SS.ALLOW_KINDS) ALLOW_SETS[k] = compile(ALLOW[k]);
  /* Words that are weak elsewhere, but next to "cast interview" still tell how it ends. "Release date revealed" and "final trailer" do not. */
  const OUTCOME = compile(['revealed', 'reveals', 'fate', 'финал', 'финала', 'финале', 'фінал', 'фіналу', 'фіналі', 'finał', 'finału', 'finale', 'судьба', 'доля', 'muerto', 'muerta', 'muertos', 'morto', 'morta', 'tot', 'mort', 'ölü', 'nie żyje', 'мертв', 'мертва', 'мертвий', 'schicksal', 'destino', 'destin', '運命', '命运']);
  const NEWS_REVEAL = /(?:date|trailer|teaser|cast|title|poster|logo|gameplay|details|casting|first look|images?|photos?|release|dates|window) (?:has been |is |was |officially |finally )?reveal(?:ed|s)/g;
  const tellsOutcome = (norm) => !!find(OUTCOME, norm.replace(NEWS_REVEAL, ' '));
  function allowSet(sh) {
    const kinds = Array.isArray(sh.allow) ? sh.allow.filter((k) => ALLOW_SETS[k]) : []; const own = lines(sh.allowWords);
    if (!kinds.length && !own.length) return null;
    const o = compile(own); return { words: kinds.reduce((a, k) => a.concat(ALLOW_SETS[k].words), o.words), cjk: kinds.reduce((a, k) => a.concat(ALLOW_SETS[k].cjk), o.cjk) };
  }

  /*
   * Ready-made shields (all free since 1.1). Only names that were public in trailers / announcements or long-known
   * source material — never story details. kind: game | movie | show | anime.
   *   game   — titles (any spelling, any language): enough on their own in "everything"
   *   unique — names that point only to this title (Luffy, Rhaenyra): enough on their own in "everything"
   *   common — names that are also ordinary words or other people (Nami, Thor): only on a page about the title
   * Titles that are ordinary phrases ("the boys", "severance") are given only in unambiguous forms.
   */
  const LIB = [
    // ---------------------------------------------------------------- games
    { id: 'gta6', label: 'GTA VI', kind: 'game', game: GAME, unique: UNIQUE, common: COMMON },
    { id: 'wolverine', label: 'Marvel’s Wolverine', kind: 'game', game: ['marvels wolverine', 'marvel s wolverine', 'wolverine ps5', 'wolverine game', 'insomniac wolverine', 'росомаха игра', 'росомаха ps5', 'росомаха гра'], unique: [], common: ['wolverine', 'logan', 'росомаха', 'логан'] },
    { id: 're-requiem', label: 'Resident Evil Requiem', kind: 'game', game: ['resident evil requiem', 're requiem', 'resident evil 9', 're9', 'biohazard requiem', 'резидент эвил реквием', 'резидент ивел реквием', 'обитель зла реквием', 'バイオハザード レクイエム', '生化危机 安魂曲', '레지던트 이블 레퀴엠'], unique: ['grace ashcroft', 'грейс эшкрофт'], common: ['grace', 'raccoon city', 'leon kennedy', 'leon', 'раккун сити', 'леон'] },
    { id: 'gears-eday', label: 'Gears of War: E-Day', kind: 'game', game: ['gears of war e day', 'gears e day', 'gears of war eday', 'gow e day', 'gears of war 6', 'gears 6', 'gears of war день е'], unique: ['marcus fenix', 'dom santiago', 'dominic santiago', 'маркус феникс'], common: ['marcus', 'locust', 'emergence day', 'маркус'] },
    { id: 'ghost-yotei', label: 'Ghost of Yōtei', kind: 'game', game: ['ghost of yotei', 'ghost of yōtei', 'призрак ётэй', 'призрак йотей', 'привид йотей', 'ゴースト・オブ・ヨウテイ', '羊蹄山之魂', '고스트 오브 요테이'], unique: ['yotei six', 'шестерка йотей'], common: ['atsu', 'ezo', 'ацу'] },
    // ---------------------------------------------------------------- movies
    { id: 'avengers-doomsday', label: 'Avengers: Doomsday', kind: 'movie', game: ['avengers doomsday', 'avengers 5', 'мстители судный день', 'мстители 5', 'месники судний день', 'месники 5', 'avengers doomsday trailer', 'アベンジャーズ ドゥームズデイ', '复仇者联盟 毁灭日', '어벤져스 둠스데이'], unique: ['victor von doom', 'doctor doom', 'dr doom', 'доктор дум', 'доктор думм', 'віктор фон дум'], common: ['doom', 'thor', 'loki', 'captain america', 'steve rogers', 'fantastic four', 'x men', 'thunderbolts', 'mcu', 'тор', 'локи', 'капитан америка', 'фантастическая четверка', 'люди икс'] },
    { id: 'dune-3', label: 'Dune: Part Three', kind: 'movie', game: ['dune part three', 'dune part 3', 'dune 3', 'dune messiah', 'дюна часть третья', 'дюна часть 3', 'дюна 3', 'дюна мессия', 'дюна частина третя', 'diuna czesc trzecia', 'デューン 砂の惑星 part3', '沙丘3', '듄 파트 3'], unique: ['paul atreides', 'muad dib', 'muaddib', 'leto ii', 'alia atreides', 'пол атрейдес', 'муад диб', 'атрейдес', 'atreides', 'arrakis', 'арракис', 'fremen', 'фремены'], common: ['paul', 'chani', 'alia', 'irulan', 'чани', 'алия', 'пол'] },
    { id: 'hunger-games-reaping', label: 'The Hunger Games: Sunrise on the Reaping', kind: 'movie', game: ['sunrise on the reaping', 'hunger games sunrise', 'голодные игры рассвет жатвы', 'голодные игры восход', 'голодні ігри світанок жнив', 'голодні ігри'], unique: ['haymitch abernathy', 'lenore dove', 'maysilee donner', 'хеймитч эбернети', 'хеймитч'], common: ['haymitch', 'snow', 'panem', 'district 12', 'сноу', 'панем', 'дистрикт 12'] },
    { id: 'godzilla-minus-zero', label: 'Godzilla Minus Zero', kind: 'movie', game: ['godzilla minus zero', 'godzilla 0 0', 'godzilla minus 0', 'годзилла минус ноль', 'ґодзілла мінус нуль', 'годзілла мінус нуль', 'ゴジラ 0 0', 'ゴジラマイナスゼロ', '哥斯拉 负零'], unique: ['koichi shikishima', 'коити сикисима'], common: ['godzilla', 'годзилла', 'годзілла', 'ゴジラ', '哥斯拉'] },
    { id: 'spider-man-bnd', label: 'Spider-Man: Brand New Day', kind: 'movie', game: ['spider man brand new day', 'spiderman brand new day', 'spider man 4', 'spiderman 4', 'человек паук совершенно новый день', 'человек паук новый день', 'человек паук 4', 'людина павук новий день', 'людина павук 4', 'スパイダーマン ブランニューデイ', '蜘蛛侠 全新的一天'], unique: ['peter parker', 'питер паркер', 'пітер паркер'], common: ['spider man', 'spiderman', 'человек паук', 'людина павук', 'mj', 'punisher', 'hulk', 'каратель', 'халк'] },
    // ---------------------------------------------------------------- shows
    { id: 'rings-of-power', label: 'The Rings of Power', kind: 'show', game: ['rings of power', 'кольца власти', 'персні влади', 'pierscienie wladzy', 'die ringe der macht', 'les anneaux de pouvoir', 'los anillos de poder', 'os aneis de poder', 'gli anelli del potere', 'güç yüzükleri', '力の指輪', '力量之戒', '힘의 반지'], unique: ['annatar', 'celebrimbor', 'galadriel', 'elrond', 'isildur', 'sauron', 'saruman', 'mordor', 'numenor', 'аннатар', 'келебримбор', 'галадриэль', 'элронд', 'исильдур', 'саурон', 'саруман', 'мордор', 'нуменор'], common: ['durin', 'the stranger', 'adar', 'дурин', 'адар'] },
    { id: 'percy-jackson', label: 'Percy Jackson and the Olympians', kind: 'show', game: ['percy jackson', 'перси джексон', 'персі джексон', 'percy jackson season 3', 'パーシー・ジャクソン', '波西杰克逊'], unique: ['annabeth chase', 'grover underwood', 'luke castellan', 'thalia grace', 'annabeth', 'camp half blood', 'аннабет', 'лагерь полукровок', 'табір напівкровок'], common: ['percy', 'grover', 'thalia', 'luke', 'kronos', 'tyson', 'перси', 'гровер', 'талия', 'кронос'] },
    { id: 'yellowjackets', label: 'Yellowjackets', kind: 'show', game: ['yellowjackets', 'шершни сериал', 'шершні серіал', 'yellowjackets season 4'], unique: ['shauna shipman', 'taissa turner', 'misty quigley', 'lottie matthews', 'natalie scatorccio', 'van palmer', 'шона шипман', 'мисти куигли'], common: ['shauna', 'taissa', 'misty', 'lottie', 'natalie', 'van', 'jackie', 'шона', 'тайсса', 'мисти', 'лотти'] },
    { id: 'house-dragon', label: 'House of the Dragon', kind: 'show', game: ['house of the dragon', 'дом дракона', 'дім дракона', 'rod smoka', 'ród smoka', 'hotd', 'haus des drachen', 'la maison du dragon', 'la casa del dragon', 'a casa do dragao', 'ハウス・オブ・ザ・ドラゴン', '龙之家族', '하우스 오브 드래곤'], unique: ['rhaenyra', 'aemond', 'alicent hightower', 'alicent', 'daemon targaryen', 'aegon ii', 'targaryen', 'dragonstone', 'рейнира', 'эймонд', 'алисента', 'деймон таргариен', 'таргариен', 'таргарієн', 'драконий камень'], common: ['daemon', 'aegon', 'criston cole', 'otto hightower', 'деймон', 'эйгон', 'кристон коль'] },
    { id: 'last-of-us', label: 'The Last of Us', kind: 'show', game: ['the last of us', 'tlou', 'tlou2', 'одни из нас', 'одні з нас', 'last of us part ii', 'last of us season 3', 'ラスト・オブ・アス', '最后生还者', '라스트 오브 어스'], unique: ['abby anderson', 'ellie williams', 'joel miller', 'seraphites', 'серафиты'], common: ['ellie', 'abby', 'joel', 'dina', 'lev', 'wlf', 'fireflies', 'элли', 'эбби', 'джоэл', 'дина', 'цикады'] },
    { id: 'black-doves', label: 'Black Doves', kind: 'show', game: ['black doves', 'черные голуби', 'чорні голуби', 'czarne golebie', 'ブラック・ダブス'], unique: ['helen webb', 'хелен уэбб'], common: ['helen', 'sam young', 'reed', 'хелен'] },
    { id: 'the-boys', label: 'The Boys', kind: 'show', game: ['the boys season 5', 'the boys s5', 'the boys final season', 'the boys finale', 'the boys amazon', 'пацаны 5 сезон', 'пацаны сериал', 'хлопаки 5 сезон', 'хлопаки серіал', 'ザ・ボーイズ', '黑袍纠察队'], unique: ['homelander', 'billy butcher', 'hughie campbell', 'soldier boy', 'хоумлендер', 'билли бучер', 'хьюи кэмпбелл'], common: ['butcher', 'солдатик', 'hughie', 'starlight', 'a train', 'the deep', 'vought', 'kimiko', 'бучер', 'хьюи', 'старлайт', 'воут'] },
    { id: 'severance', label: 'Severance', kind: 'show', game: ['severance season', 'severance s2', 'severance s3', 'severance finale', 'severance apple tv', 'разделение сериал', 'разделение 3 сезон', 'розділення серіал', 'セヴェランス', '人生切割术'], unique: ['lumon', 'helly r', 'mark scout', 'helena eagan', 'mark s', 'люмон', 'хелли'], common: ['mark', 'helly', 'irving', 'dylan', 'milchick', 'cobel', 'kier', 'марк', 'ирвинг', 'дилан'] },
    // ---------------------------------------------------------------- anime
    { id: 'one-piece', label: 'One Piece', kind: 'anime', game: ['one piece', 'onepiece', 'ван пис', 'ван піс', 'ванпис', 'ワンピース', '海贼王', '航海王', '원피스'], unique: ['monkey d luffy', 'luffy', 'roronoa zoro', 'zoro', 'sanji', 'usopp', 'tony tony chopper', 'nico robin', 'shanks', 'straw hats', 'straw hat pirates', 'joy boy', 'imu', 'imu sama', 'marshall d teach', 'gear 5', 'gear fifth', 'sun god nika', 'elbaph', 'vegapunk', 'gorosei', 'луффи', 'монки д луффи', 'зоро', 'ророноа зоро', 'санджи', 'усопп', 'нико робин', 'шанкс', 'соломенные шляпы', 'джой бой', 'имму', 'гир 5', 'вегапанк', 'эльбаф', 'ルフィ', 'ゾロ', 'サンジ', 'シャンクス', '路飞', '索隆', '香吉士', '루피', '조로'], common: ['nami', 'chopper', 'egghead', 'чоппер', 'franky', 'brook', 'jinbe', 'blackbeard', 'garp', 'kizaru', 'robin', 'нами', 'фрэнки', 'брук', 'джимбей', 'черная борода', 'гарп', 'кизару'] },
    { id: 'jjk', label: 'Jujutsu Kaisen', kind: 'anime', game: ['jujutsu kaisen', 'jjk', 'магическая битва', 'магічна битва', '呪術廻戦', '咒术回战', '주술회전'], unique: ['yuji itadori', 'itadori', 'satoru gojo', 'gojo satoru', 'gojo', 'ryomen sukuna', 'sukuna', 'megumi fushiguro', 'nobara kugisaki', 'nobara', 'kenjaku', 'yuta okkotsu', 'culling game', 'юдзи итадори', 'итадори', 'годзё', 'годзе', 'годжо', 'сатору годзё', 'сукуна', 'мэгуми фусигуро', 'нобара', 'кэндзяку', 'юта оккоцу', '虎杖', '五条悟', '宿儺', '宿傩'], common: ['megumi', 'yuta', 'toji', 'maki', 'мэгуми', 'юта', 'тодзи', 'маки'] },
    { id: 'chainsaw-man', label: 'Chainsaw Man', kind: 'anime', game: ['chainsaw man', 'человек бензопила', 'людина бензопила', 'チェンソーマン', '电锯人', '체인소 맨'], unique: ['denji', 'makima', 'aki hayakawa', 'asa mitaka', 'yoru', 'reze', 'pochita', 'дэндзи', 'денджи', 'макима', 'аки хаякава', 'аса митака', 'резе', 'почита'], common: ['power', 'aki', 'asa', 'kobeni', 'пауэр', 'аки', 'кобени'] },
    { id: 'frieren', label: 'Frieren', kind: 'anime', game: ['sousou no frieren', 'frieren anime', 'frieren season', 'frieren staffel', 'frieren episode', 'frieren beyond journeys end', 'фрирен', 'фрірен', 'провожающая в последний путь фрирен', '葬送のフリーレン', '葬送的芙莉莲', '장송의 프리렌'], unique: ['химмель', 'айзен', 'хайтер', 'махт', 'фрирен'], common: ['himmel', 'eisen', 'heiter', 'macht', 'serie', 'ubel', 'fern', 'stark', 'sein', 'frieren', 'ферн', 'штарк'] },
    { id: 'solo-leveling', label: 'Solo Leveling', kind: 'anime', game: ['solo leveling', 'поднятие уровня в одиночку', 'соло левелинг', 'поднятие уровня', 'підняття рівня наодинці', '俺だけレベルアップな件', '我独自升级', '나 혼자만 레벨업'], unique: ['sung jinwoo', 'sung jin woo', 'jinwoo', 'jin woo', 'cha hae in', 'shadow monarch', 'beru', 'igris', 'сон джин ву', 'сун джину', 'джину', 'монарх теней', 'беру', 'игрис'], common: ['monarch', 'architect', 'монарх', 'архитектор'] },
    { id: 'demon-slayer', label: 'Demon Slayer', kind: 'anime', game: ['demon slayer', 'kimetsu no yaiba', 'infinity castle', 'клинок рассекающий демонов', 'истребитель демонов', 'клинок що розтинає демонів', 'бескрайний замок', '鬼滅の刃', '鬼灭之刃', '귀멸의 칼날'], unique: ['tanjiro kamado', 'tanjiro', 'nezuko kamado', 'nezuko', 'muzan kibutsuji', 'muzan', 'kokushibo', 'douma', 'akaza', 'zenitsu', 'inosuke', 'giyu', 'hashira', 'танджиро', 'тандзиро', 'нэдзуко', 'незуко', 'музан', 'кокушибо', 'кокусибо', 'доума', 'аказа', 'зеницу', 'иноске', 'гию', 'хаширы', '炭治郎', '禰豆子', '無惨'], common: ['shinobu', 'rengoku', 'tengen', 'шинобу', 'ренгоку'] },
    { id: 'apothecary', label: 'The Apothecary Diaries', kind: 'anime', game: ['apothecary diaries', 'kusuriya no hitorigoto', 'монолог фармацевта', 'монолог травницы', 'монолог фармацевтки', '薬屋のひとりごと', '药屋少女的呢喃', '약사의 혼잣말'], unique: ['maomao', 'jinshi', 'маомао', 'жэньши', 'дзинси', '猫猫', '壬氏'], common: ['gaoshun', 'lakan', 'гаошунь', 'лакан'] },
    { id: 'edgerunners-2', label: 'Cyberpunk: Edgerunners 2', kind: 'anime', game: ['edgerunners 2', 'cyberpunk edgerunners 2', 'киберпанк бегущие по краю 2', 'кіберпанк ті що біжать по краю 2', 'サイバーパンク エッジランナーズ 2', '赛博朋克 边缘行者 2'], unique: [], common: ['night city', 'edgerunners', 'найт сити'] },
    { id: 'jojo-sbr', label: 'JoJo: Steel Ball Run', kind: 'anime', game: ['steel ball run', 'jojo part 7', 'jojos bizarre adventure', 'jojo bizarre adventure', 'стил бол ран', 'невероятные приключения джоджо', 'ジョジョ', 'スティール・ボール・ラン', '飙马野郎'], unique: ['johnny joestar', 'gyro zeppeli', 'funny valentine', 'diego brando', 'джонни джостар', 'джайро цеппели', 'фанни валентайн'], common: ['johnny', 'gyro', 'valentine', 'diego', 'jojo', 'джоджо', 'джайро'] },
    { id: 'black-clover', label: 'Black Clover', kind: 'anime', game: ['black clover', 'черный клевер', 'чёрный клевер', 'чорна конюшина', 'ブラッククローバー', '黑色五叶草', '블랙 클로버'], unique: ['asta', 'yuno grinberryall', 'yami sukehiro', 'noelle silva', 'julius novachrono', 'lucius zogratis', 'black bulls', 'аста', 'юно', 'ями сукэхиро', 'ноэль сильва', 'черные быки'], common: ['yuno', 'yami', 'noelle', 'lucius', 'liebe', 'ями', 'ноэль'] },
    { id: 'sakamoto-days', label: 'Sakamoto Days', kind: 'anime', game: ['sakamoto days', 'дни сакамото', 'сакамото дейз', 'サカモトデイズ', '坂本日常', '사카모토 데이즈'], unique: ['taro sakamoto', 'shin asakura', 'lu xiaotang', 'nagumo', 'таро сакамото', 'синь асакура', 'нагумо'], common: ['sakamoto', 'shin', 'slur', 'order', 'сакамото', 'шин'] },
    { id: 'one-punch-man', label: 'One-Punch Man', kind: 'anime', game: ['one punch man', 'onepunch man', 'ванпанчмен', 'ван панч мен', 'ванпачмен', 'ワンパンマン', '一拳超人', '원펀맨'], unique: ['saitama', 'genos', 'garou', 'tatsumaki', 'сайтама', 'генос', 'гароу', 'тацумаки', 'サイタマ'], common: ['king', 'bang', 'fubuki', 'sonic', 'blast', 'кинг', 'фубуки'] },
    { id: 'dragon-ball', label: 'Dragon Ball', kind: 'anime', game: ['dragon ball super', 'dragon ball daima', 'dragon ball', 'драгонболл', 'драгон болл', 'жемчуг дракона', 'перли дракона', 'ドラゴンボール', '龙珠', '七龙珠', '드래곤볼'], unique: ['son goku', 'goku', 'vegeta', 'beerus', 'whis', 'gohan', 'frieza', 'гоку', 'сон гоку', 'вегета', 'бирус', 'вис', 'гохан', 'фриза', '悟空', 'ベジータ'], common: ['piccolo', 'trunks', 'broly', 'goten', 'пикколо', 'транкс', 'броли'] },
    { id: 'tokyo-revengers', label: 'Tokyo Revengers', kind: 'anime', game: ['tokyo revengers', 'токийские мстители', 'токійські месники', '東京リベンジャーズ', '东京复仇者', '도쿄 리벤저스'], unique: ['takemichi hanagaki', 'manjiro sano', 'mikey sano', 'draken', 'keisuke baji', 'hinata tachibana', 'tokyo manji', 'такемичи', 'дракен', 'тосва'], common: ['mikey', 'майки', 'takemichi', 'toman', 'baji', 'chifuyu', 'хината'] },
    { id: 'golden-kamuy', label: 'Golden Kamuy', kind: 'anime', game: ['golden kamuy', 'золотое божество', 'золотий камуй', 'ゴールデンカムイ', '黄金神威', '골든 카무이'], unique: ['saichi sugimoto', 'asirpa', 'tokushiro tsurumi', 'hijikata toshizo', 'асирпа', 'сугимото', 'цуруми'], common: ['sugimoto', 'shiraishi', 'ogata', 'tsurumi', 'огата', 'сираиси'] },
    { id: 'boruto', label: 'Boruto: Two Blue Vortex', kind: 'anime', game: ['boruto two blue vortex', 'boruto', 'боруто', 'ボルト', '博人传', '보루토'], unique: ['boruto uzumaki', 'kawaki', 'sarada uchiha', 'eida', 'каваки', 'сарада', 'эйда'], common: ['naruto', 'sasuke', 'himawari', 'code', 'kara', 'наруто', 'саске', 'химавари'] },
    { id: 'kaiju-8', label: 'Kaiju No. 8', kind: 'anime', game: ['kaiju no 8', 'kaiju number 8', 'kaiju n8', 'kaiju 8', 'кайдзю номер восемь', 'кайдзю 8', 'кайдзю номер 8', '怪獣8号', '怪兽8号', '괴수 8호'], unique: ['kafka hibino', 'mina ashiro', 'kikoru shinomiya', 'reno ichikawa', 'кафка хибино', 'мина асиро', 'кикору'], common: ['kafka', 'kikoru', 'narumi', 'reno', 'кафка', 'наруми'] },
    // 1.2 (06.11.2026): new ready lists
    { id: 'harry-potter-hbo', label: 'Harry Potter (HBO series)', kind: 'show', game: ['harry potter hbo', 'hbo harry potter', 'harry potter series', 'harry potter tv series', 'harry potter and the philosophers stone series', 'harry potter 2026', 'harry potter max', 'гарри поттер сериал', 'гарри поттер hbo', 'гаррі поттер серіал', 'harry potter serial', 'ハリー・ポッター ドラマ', '哈利波特 剧集'], unique: ['dominic mclaughlin', 'alastair stout', 'arabella stanton', 'john lithgow dumbledore', 'paapa essiedu', 'janet mcteer', 'nick frost hagrid', 'доминик маклафлин', 'пааппа эссиеду', 'ник фрост хагрид', 'horcrux', 'horcruxes', 'крестраж', 'крестражи', 'крестража', 'крестражей', 'крестражах', 'горокракс', 'горокракси', 'горокраксів', 'horkruks', 'horkruksy', 'horkruksow', 'horrocrux', 'horrocruxes', 'horkrux', 'horkruxe', 'hortkuluk', '分霊箱', '호크룩스', '魂器'], common: ['harry potter', 'hermione', 'dumbledore', 'snape', 'hagrid', 'hogwarts', 'voldemort', 'mcgonagall', 'ron weasley', 'гарри поттер', 'гермиона', 'дамблдор', 'снейп', 'хагрид', 'хогвартс', 'волан-де-морт', 'воландеморт', 'гаррі поттер', 'герміона', 'дамблдор', 'снейп', 'гоґвортс'] },
    { id: 'blade-runner-2099', label: 'Blade Runner 2099', kind: 'show', game: ['blade runner 2099', 'бегущий по лезвию 2099', 'той, хто біжить по лезу 2099', 'blade runner prime video', 'блейд раннер 2099'], unique: ['olwen blade runner', 'cora blade runner', 'michelle yeoh blade runner', 'hunter schafer blade runner', 'dimitri abold', 'lewis gribben'], common: ['olwen', 'cora', 'replicant', 'replicants', 'blade runner', 'репликант', 'репликанты', 'репліканти', 'michelle yeoh', 'hunter schafer'] },
    { id: 'only-murders', label: 'Only Murders in the Building', kind: 'show', game: ['only murders in the building season 6', 'only murders season 6', 'only murders s6', 'omitb season 6', 'omitb s6', 'only murders in the building', 'убийства в одном здании 6 сезон', 'убийства в одном здании', 'вбивства в одній будівлі'], unique: ['charles haden savage', 'oliver putnam', 'mabel mora', 'loretta durkin', 'чарльз хейден сэвидж', 'оливер патнэм', 'мэйбл мора'], common: ['charles', 'oliver', 'mabel', 'steve martin', 'martin short', 'selena gomez', 'arconia', 'аркония', 'чарльз', 'оливер', 'мэйбл', 'мейбл', 'cinda canning', 'howard morris'] },
    { id: 'bad-monkey', label: 'Bad Monkey', kind: 'show', game: ['bad monkey season 2', 'bad monkey s2', 'bad monkey apple tv', 'bad monkey series', 'плохая обезьяна сериал', 'погана мавпа серіал'], unique: ['andrew yancy', 'rosa campesino', 'evan shook', 'neville stafford', 'vince vaughn bad monkey', 'эндрю янси', 'роза кампесино'], common: ['yancy', 'rogelio', 'caitlin', 'spencer', 'delaney', 'dragon queen', 'john malkovich', 'yvonne strahovski', 'янси'] },
    { id: 'hunting-wives', label: 'The Hunting Wives', kind: 'show', game: ['the hunting wives season 2', 'hunting wives season 2', 'hunting wives s2', 'the hunting wives', 'hunting wives netflix', 'жены охотников сериал', 'мисливські дружини'], unique: ['sophie oneil', 'margo banks', 'jed banks', 'deputy walter flynn', 'wanda salazar', 'софи онил', 'марго бэнкс'], common: ['sophie', 'margo', 'jed', 'graham', 'callie', 'starr', 'brad', 'brittany snow', 'malin akerman', 'софи', 'марго'] },
    { id: 'dune-prophecy', label: 'Dune: Prophecy', kind: 'show', game: ['dune prophecy season 2', 'dune prophecy s2', 'dune prophecy', 'дюна пророчество 2 сезон', 'дюна пророчество', 'дюна пророцтво'], unique: ['valya harkonnen', 'tula harkonnen', 'desmond hart', 'emily watson dune', 'валя харконнен', 'тула харконнен'], common: ['valya', 'tula', 'desmond', 'harkonnen', 'sisterhood', 'сестринство', 'харконнен', 'валя'] },
    { id: 'pride-prejudice-netflix', label: 'Pride and Prejudice (Netflix)', kind: 'show', game: ['pride and prejudice netflix', 'pride and prejudice series', 'pride and prejudice 2026', 'гордость и предубеждение сериал', 'гордість і упередження серіал'], unique: ['elizabeth bennet netflix', 'mr darcy netflix', 'netflix darcy', 'netflix elizabeth bennet'], common: ['darcy', 'elizabeth bennet', 'wickham', 'bingley', 'mr bennet', 'longbourn', 'pemberley', 'дарси', 'элизабет беннет', 'уикхем', 'бингли'] },
    { id: 'the-chosen', label: 'The Chosen', kind: 'show', game: ['the chosen season 6', 'the chosen s6', 'the chosen series', 'избранные 6 сезон', 'вибрані 6 сезон'], unique: ['jonathan roumie', 'dallas jenkins', 'jonathan roumie jesus', 'джонатан руми'], common: ['the chosen', 'избранные', 'вибрані'] },
    { id: 'attack-on-titan', label: 'Attack on Titan', kind: 'anime', game: ['attack on titan', 'attack on titan 3', 'attack on titan game', 'shingeki no kyojin', 'aot', 'вторжение титанов', 'атака титанов', 'атака титанів', 'вторгнення титанів', 'ataque a los titanes', 'l attaque des titans', 'attacco dei giganti', 'atak tytanow', 'attack on titan final season', '進撃の巨人', '进击的巨人', '진격의 거인'], unique: ['eren yeager', 'eren jaeger', 'mikasa ackerman', 'armin arlert', 'levi ackerman', 'reiner braun', 'zeke yeager', 'historia reiss', 'erwin smith', 'annie leonhart', 'jean kirstein', 'connie springer', 'sasha blouse', 'bertholdt hoover', 'эрен йегер', 'микаса аккерман', 'армин арлерт', 'леви аккерман', 'райнер браун', 'зик йегер', 'хистория райс', 'эрвин смит', 'ерен єгер', 'мікаса аккерман', 'арміну арлерт', 'леві аккерман', '艾伦', 'エレン・イェーガー', 'ミカサ・アッカーマン', 'リヴァイ'], common: ['eren', 'mikasa', 'armin', 'levi', 'reiner', 'zeke', 'historia', 'erwin', 'annie', 'jean', 'titan', 'titans', 'paradis', 'marley', 'эрен', 'микаса', 'армин', 'леви', 'райнер', 'зик', 'титан', 'титаны', 'титани', 'парадиз'] },
    { id: 'shangri-la-frontier', label: 'Shangri-La Frontier', kind: 'anime', game: ['shangri la frontier', 'shangri-la frontier season 3', 'shangri la frontier s3', 'slf season 3', 'shangri la frontier 3', 'фронтир шангри-ла', 'шангри ла фронтир', 'シャングリラ・フロンティア', '香格里拉·开拓异境'], unique: ['sunraku', 'rakurou hizutome', 'oikatzo', 'sunraku arthur', 'arthur pencilgon', 'санраку', 'оикаццо'], common: ['sunraku', 'vorpal bunny', 'pencilgon'] },
    { id: 'mashle', label: 'Mashle', kind: 'anime', game: ['mashle', 'mashle season 3', 'mashle final exam', 'mashle magic and muscles', 'мэшл', 'машл', 'мэшл магия и мускулы', 'マッシュル', '白魔法师'], unique: ['mash burnedead', 'lance crown', 'finn ames', 'dot barrett', 'lemon irvine', 'abel walker', 'mash burnedead', 'мэш бёрндэд', 'лэнс краун', 'финн эймс'], common: ['mash', 'finn', 'dot', 'lemon', 'lance', 'abel', 'мэш', 'финн', 'лемон', 'лэнс'] },
    { id: 'sekiro-no-defeat', label: 'Sekiro: No Defeat', kind: 'anime', game: ['sekiro no defeat', 'sekiro anime', 'sekiro: no defeat', 'sekiro: shadows die twice anime', 'секиро аниме', 'секіро аніме', 'sekiro no defeat anime', 'sekiro shadows die twice', 'секиро тени умирают дважды', 'sekiro', 'секиро', 'sekiro 隻狼', '隻狼'], unique: ['genichiro ashina', 'isshin ashina', 'owl sekiro', 'divine child kuro', 'emma sekiro', 'lady butterfly', 'гэничиро', 'иссин асина', 'гэнитиро', 'исин'], common: ['wolf', 'owl', 'kuro', 'emma', 'ashina', 'genichiro', 'isshin', 'волк', 'сова', 'куро', 'эмма', 'асина'] },
    { id: 'gundam-seed-freedom-zero', label: 'Gundam SEED Freedom Zero', kind: 'anime', game: ['gundam seed freedom zero', 'gundam seed freedom', 'seed freedom zero', 'mobile suit gundam seed freedom zero', 'гандам сид фридом зеро', '機動戦士ガンダムSEED FREEDOM ZERO', '機動戦士ガンダムSEED FREEDOM'], unique: ['kira yamato', 'lacus clyne', 'athrun zala', 'cagalli yula athha', 'киры ямато', 'лакус клайн', 'атрун зала', 'キラ・ヤマト', 'ラクス・クライン', 'アスラン・ザラ'], common: ['kira', 'lacus', 'athrun', 'cagalli', 'cosmic era', 'kira yamato', 'zaft', 'zaft', 'кира', 'лакус', 'атрун'] },
    { id: 'professor-layton-nws', label: 'Professor Layton and the New World of Steam', kind: 'game', game: ['professor layton and the new world of steam', 'layton new world of steam', 'layton and the new world of steam', 'professor layton new world of steam', 'layton new world', 'профессор лейтон новый мир пара', 'професор лейтон новий світ пари', 'レイトン教授と蒸気の新世界', '雷顿教授与蒸汽新世界'], unique: [], common: ['layton', 'luke triton', 'emmy altava', 'hershel layton', 'professor layton', 'лейтон', 'лейтона', 'профессор лейтон', 'професор лейтон'] },
    { id: 'metaphor-refantazio', label: 'Metaphor: ReFantazio', kind: 'game', game: ['metaphor refantazio', 'metaphor: refantazio', 'metaphor refantazio switch 2', 'metaphor refantazio ending', 'метафор рефантазио', 'метафора рефантазио', 'メタファー：リファンタジオ', 'メタファー リファンタジオ', '暗喻幻想', '메타포 리판타지오'], unique: ['hulkenberg', 'strohl', 'grius', 'eupha', 'junah', 'heismay', 'louis guiabern', 'basilio', 'forden', 'euchronia', 'hulkenberg metaphor', 'strohl metaphor', 'eupha metaphor', 'хулькенберг', 'ойфа', 'строл', 'гриус', 'евхрония', 'юхрония'], common: ['grius', 'junah', 'neuras', 'heismay', 'strohl', 'hulkenberg'] },
    { id: 'xenoblade-3', label: 'Xenoblade Chronicles 3', kind: 'game', game: ['xenoblade chronicles 3', 'xenoblade 3', 'xenoblade chronicles 3 switch 2', 'xenoblade 3 switch 2 edition', 'xenoblade chronicles 3 ending', 'ксеноблэйд хроники 3', 'ксеноблейд 3', 'ゼノブレイド3', '异度神剑3', '제노블레이드3'], unique: ['noah and mio', 'noah mio eunie', 'mio xenoblade', 'eunie xenoblade', 'taion xenoblade', 'lanz xenoblade', 'sena xenoblade', 'cammuravi', 'xenoblade future redeemed', 'ноа и мио', 'эуни', 'тайон', 'ланц', 'сена', 'камурави', 'ノア', 'ミオ'], common: ['noah', 'mio', 'eunie', 'taion', 'lanz', 'sena', 'ethel', 'cammuravi', 'aionios', 'moebius', 'nopon', 'ноа', 'мио', 'эуни', 'тайон', 'ланц', 'аионис', 'мебиус'] },
    { id: 'zelda-oot-remake', label: 'Zelda: Ocarina of Time (remake)', kind: 'game', game: ['zelda ocarina of time remake', 'ocarina of time remake', 'the legend of zelda ocarina of time remake', 'zelda oot remake', 'ocarina of time switch 2', 'зельда окарина времени ремейк', 'ocarina of time 2026', 'ゼルダの伝説 時のオカリナ リメイク', '塞尔达传说 时之笛 重制'], unique: ['ocarina of time remake', 'oot remake', 'ocarina remake', 'ocarina switch 2', 'окарина времени ремейк', 'окарина времени'], common: ['ganondorf', 'sheik', 'hyrule', 'navi', 'zelda', 'link', 'ocarina', 'ganon', 'ганондорф', 'хайрул', 'нави', 'зельда', 'линк', 'окарина', 'шейк'] },
    // ---------------------------------------------------------------- 1.4.0: eight more (names from announcements / long-known source material only)
    { id: 'detective-conan', label: 'Detective Conan', kind: 'anime', not: ['conan doyle', 'конан дойл', 'конан дойла', 'конан дойлу', 'конан дойлом', 'конан дойле', 'конан дойль', 'конан дойля', 'конан дойлю', 'конан дойлем', 'конан дойлі', 'конан дойла', 'conan the barbarian', 'conan obrien', 'conan o brien', 'конан варвар'], game: ['detective conan', 'case closed anime', 'meitantei conan', 'детектив конан', 'детектив конан аниме', 'детектив конан серия', 'детектив конан сезон', 'детектив конан эпизод', 'детектив конан фильм', '名探偵コナン', '名侦探柯南', '명탐정 코난'], unique: ['conan edogawa', 'shinichi kudo', 'ran mouri', 'kogoro mouri', 'ai haibara', 'heiji hattori', 'kaito kid', 'конан эдогава', 'синъити кудо', 'синити кудо', 'ран мори'], common: ['conan', 'haibara', 'heiji', 'kogoro', 'конан'] },
    { id: 'the-institute', label: 'The Institute', kind: 'show', game: ['the institute stephen king', 'the institute series', 'the institute mgm', 'institute stephen king', 'институт стивена кинга', 'институт стивен кинг', 'інститут стівена кінга'], unique: ['luke ellis', 'mrs sigsby', 'ms sigsby', 'kalisha', 'тим джеймисон'], common: ['the institute', 'sigsby', 'avery', 'avery dixon', 'институт'] },
    { id: 'exiled-heavy-knight', label: 'The Exiled Heavy Knight Knows How to Game the System', kind: 'anime', game: ['the exiled heavy knight knows how to game the system', 'exiled heavy knight knows how to game the system', 'exiled heavy knight', 'heavy knight game the system', 'tsuihou sareta tensei juu kishi', 'tsuihō sareta tensei jū kishi', '追放された転生重騎士はゲーム知識で無双する', '追放された転生重騎士'], unique: ['elma edvan', 'luce rubis', 'maris edvan'], common: ['elma', 'luce', 'maris'] },
    { id: 'gilded-age', label: 'The Gilded Age', kind: 'show', game: ['the gilded age hbo', 'gilded age hbo', 'the gilded age season', 'gilded age season', 'the gilded age series', 'the gilded age tv', 'позолоченный век сериал', 'позолоченный век hbo', 'позолочений вік серіал'], unique: ['bertha russell', 'agnes van rhijn', 'marian brook', 'peggy scott', 'ada brook', 'берта рассел', 'агнес ван райн', 'мэриан брук'], common: ['bertha', 'agnes', 'marian', 'peggy', 'berta', 'george russell'] },
    { id: 'overgeared', label: 'Overgeared', kind: 'anime', game: ['overgeared anime', 'overgeared season', 'overgeared manhwa', 'overgeared webtoon', 'overgeared web novel', 'overgeared novel', 'overgeared episode', 'оверджиред', '템빨'], unique: ['shin youngwoo', 'pagma', 'pagmas descendant'], common: ['grid', 'youngwoo'] },
    { id: 'reincarnated-sword-2', label: 'Reincarnated as a Sword', kind: 'anime', game: ['reincarnated as a sword', 'tensei shitara ken deshita', 'tensei shitara ken', 'tenken anime', 'reincarnated as a sword season 2', 'перерождение в меч', 'переродился мечом', '転生したら剣でした'], unique: ['fran and teacher', 'black cat beastman fran'], common: ['fran', 'shishou'] },
    { id: 'blue-box', label: 'Blue Box', kind: 'anime', game: ['blue box anime', 'blue box season', 'blue box manga', 'blue box s2', 'blue box 2nd season', 'ao no hako', 'アオのハコ', '블루 박스 애니'], unique: ['taiki inomata', 'chinatsu kano', 'hina chono', 'inomata taiki', 'kano chinatsu', 'chono hina'], common: ['taiki', 'chinatsu', 'hina', 'inomata'] },
    { id: 'firefly-wedding', label: 'Firefly Wedding', kind: 'anime', game: ['firefly wedding anime', 'firefly wedding movie', 'firefly wedding film', 'hotaru no yomeiri', 'ホタルの嫁入り'], unique: ['satoko kirigaya', 'shinpei goto', 'kentaro ogawa'], common: ['satoko', 'shinpei', 'mitsueda'] },
    // 1.5.1: three titles from mutespoilers.com (63 lists). Before release — only names of the title, no characters (they can be spoilers themselves).
    // Ordinary-phrase titles only with movie/film: no '<title> ending/final' (they hide plain text in spoilers mode), no bare CJK phrase.
    { id: 'la-bola-negra', label: 'La bola negra', kind: 'movie', game: ['la bola negra movie', 'la bola negra film', 'la bola negra pelicula', 'la bola negra trailer', 'чёрный шар фильм', 'черный шар фильм', 'чорна куля фільм', 'czarna kula film'], unique: [], common: [] },
    { id: 'neuromancer', label: 'Neuromancer', kind: 'show', game: ['neuromancer', 'neuromancer series', 'neuromancer apple tv', 'нейромант', 'нейромант сериал', 'ニューロマンサー', '神經喚術士', '神经漫游者'], unique: [], common: [] },
    { id: 'you-can-see-everything', label: 'You Can See Everything', kind: 'movie', game: ['you can see everything movie', 'you can see everything film', 'you can see everything trailer', 'увидеть всё фильм', 'увидеть все фильм', 'ти можеш побачити все фільм', 'zobaczysz wszystko film', 'puedes verlo todo pelicula', 'tudo pode ser visto filme', 'her şey ortada film'], unique: [], common: [] },
    // 1.6.0 (28.12.2026): new pages of mutespoilers.com; everyday words (ink, river, painter, the take) only together with "movie", "film" or the year
    { id: 'stranger-than-heaven', label: 'Stranger Than Heaven', kind: 'game', game: ['stranger than heaven', 'страннее чем рай', '異於天堂', '异于天堂'], unique: [], common: [] },
    { id: 'the-rookie', label: 'The Rookie', kind: 'show', game: ['the rookie season 9', 'the rookie s9', 'the rookie season 8', 'the rookie s8', 'the rookie abc', 'the rookie series', 'the rookie tv show', 'the rookie nolan', 'the rookie chenford', 'новобранец сериал', 'новобранець серіал', 'rekrut serial', 'the rookie serial', 'the rookie serie', 'the rookie dizi', 'the rookie le flic de los angeles', 'ザ・ルーキー', '菜鸟老警'], unique: ['chenford', 'john nolan rookie', 'lucy chen rookie', 'tim bradford rookie', 'nathan fillion rookie'], common: ['the rookie', 'новобранец', 'новобранець'] },
    { id: 'ink', label: 'Ink (2027 film)', kind: 'movie', game: ['ink movie', 'ink film', 'ink 2027', 'ink danny boyle', 'ink trailer', 'чернила фильм', 'чорнила фільм', 'ink pelicula', 'ink filme', 'ink der film'], unique: [], common: [] },
    { id: 'elsinore', label: 'Elsinore', kind: 'movie', game: ['elsinore movie', 'elsinore film', 'elsinore filme', 'elsinore pelicula', 'elsinore trailer', 'simon stone elsinore', 'эльсинор фильм', 'ostatni hamlet', '엘시노어 영화'], unique: [], common: ['elsinore'] },
    { id: 'spice-and-wolf-merchant-meets-the-wise-wolf-season-2', label: 'Spice and Wolf', kind: 'anime', game: ['spice and wolf', 'ookami to koushinryou', 'spice wolf anime', 'волчица и пряности', 'вовчиця та прянощі', '狼と香辛料', '狼与香辛料', '늑대와 향신료'], unique: ['kraft lawrence', 'holo the wise wolf', 'wise wolf holo'], common: ['holo', 'lawrence'] },
    { id: 'painter', label: 'Painter (2027 film)', kind: 'movie', game: ['painter movie', 'painter 2027', 'painter film 2027', 'painter trailer 2027', 'художник фильм 2027', 'художник фільм 2027'], unique: [], common: [] },
    { id: 'river', label: 'River (2027 film)', kind: 'movie', game: ['river movie 2027', 'river film 2027', 'river 2027', 'river kein entkommen', 'река фильм 2027'], unique: [], common: [] },
    { id: 'the-take', label: 'The Take (2027 film)', kind: 'movie', game: ['the take movie', 'the take film', 'the take 2027', 'the take trailer', 'нажива фильм', 'насувається потоп'], unique: [], common: [] },
    { id: 'cocomelon-the-movie', label: 'CoComelon: The Movie', kind: 'movie', game: ['cocomelon the movie', 'cocomelon movie', 'cocomelon film', 'cocomelon o filme', 'cocomelon la pelicula', 'cocomelon der film', 'кокомелон фильм', 'кокомелон у кіно'], unique: [], common: [] },
    { id: 'fable', label: 'Fable (2027)', kind: 'game', game: ['fable 2027', 'fable game', 'fable xbox', 'fable playground games', 'fable reboot', 'fable 4', 'fable gameplay', 'fable trailer', 'fable игра', 'fable гра', 'fable gra', 'fable jeu', 'fable juego', 'fable spiel', 'fable gioco'], unique: [], common: ['fable', 'albion'] },
    { id: 'vought-rising', label: 'Vought Rising', kind: 'show', game: ['vought rising', 'vought a origem', 'рассвет vought', '沃特崛起'], unique: ['the boys prequel', 'boys prequel series'], common: [] },
    { id: 'gatto', label: 'Gatto (Pixar)', kind: 'movie', game: ['gatto pixar', 'pixar gatto', 'gatto movie', 'gatto film', 'gatto trailer', 'gatto 2027', 'девять жизней кота нерона', 'ґатто дев ять життів неро', 'nero chat noir', '水の都のネロ'], unique: [], common: ['gatto'] },
  ];
  SS.LIBRARY = LIB.map((x) => ({ id: x.id, label: x.label, kind: x.kind, free: true }));
  const compiled = {};
  function preset(id) {
    if (compiled[id]) return compiled[id];
    const x = LIB.find((p) => p.id === id);
    if (!x) return null;
    const joined = x.game.filter((w) => /^[a-z0-9 ]+$/.test(w) && w.includes(' ') && w.replace(/ /g, '').length >= 6).map((w) => w.replace(/ /g, ''));   // 1.2: "O N E P I E C E" → onepiece
    return (compiled[id] = { id: x.id, label: x.label, kind: x.kind, game: compile(x.game.concat(joined)), not: compile(x.not || []), unique: compile(x.unique), common: compile(x.common), spoil: SPOIL_SET });
  }
  SS.preset = preset;
  /** Search box: is this list known under that name in another language ("гарри поттер", "進撃")? q is already normalized. */
  SS.presetNamed = function (id, q) { const x = LIB.find((p) => p.id === id); return !!x && x.game.some((w) => plainNorm(w).includes(' ' + q)); };
  SS.PRESETS = { gta6: preset('gta6') };   // kept for older code and tests

  const lines = (text) => String(text || '').split(/[\n,;]+/).map((x) => x.trim()).filter((x) => x.length >= 2).slice(0, 300);
  /** Own words as a plain list (old setting; still used by tests). */
  SS.ownWords = function (text) { return compile(lines(text)); };

  /**
   * A shield from the settings -> matcher. Custom shield: the title (and its spellings, comma-separated) works like
   * a game name, every listed name like a name unique to it — the person chose them.
   */
  SS.buildShield = function (sh) {
    if (!sh) return null;
    if (sh.preset) {
      const p = preset(sh.preset);
      return p ? Object.assign({}, p, { key: sh.id, mode: SS.level(sh.mode), action: sh.action === 'remove' ? 'remove' : 'blur' }, shieldOptions(sh)) : null;
    }
    const titles = lines(sh.title);
    const words = lines(sh.words);      // words added with the right-click menu: hidden whenever they appear
    if (!titles.length && !words.length) return null;
    return { id: 'custom', key: sh.id, label: String(sh.label || titles[0] || words[0]).slice(0, 60), kind: 'custom', game: compile(titles), own: words.length ? compile(words) : null, unique: compile(lines(sh.names)), common: compile([]), spoil: SPOIL_SET,
      mode: SS.level(sh.mode), action: sh.action === 'remove' ? 'remove' : 'blur', ...shieldOptions(sh) };
  };
  const dayEnd = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? Date.parse(d + 'T23:59:59') : 0);
  const dayStart = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? Date.parse(d + 'T00:00:00') : 0);
  /** Options of a shield (all free since 1.4): upTo — "I watched up to episode N"; release — until that day
   *  everything about it is hidden; until — after that day the shield is off. */
  function shieldOptions(sh) {
    const n = parseInt(sh.upTo, 10);
    const s = parseInt(sh.season, 10);
    return { upTo: n > 0 && n < 100000 ? n : 0, season: s > 0 && s < 100 ? s : 0, allowed: allowSet(sh), release: sh.release || '', releaseAt: dayStart(sh.release), untilAt: dayEnd(sh.until) };
  }

  /** Which shields work: every one that is switched on (all free since 1.4, own titles without a limit). */
  SS.activeShields = function (shields, now) {
    const out = []; const t = now || Date.now();
    for (const sh of shields || []) {
      if (sh.on === false || sh.done) continue;
      const b = SS.buildShield(sh);
      if (!b) continue;
      if (b.untilAt && t > b.untilAt) continue;                              // "protect until": done
      b.everything = b.mode === 'everything' || (b.releaseAt > 0 && t < b.releaseAt);   // until release, hide all
      out.push(b);
    }
    return out;
  };

  /** Does this text name the game (or a name unique to it)? Used to decide the page context. */
  /* Phrases that only look like this title ("Conan Doyle") are cut out; the rest of the text is still judged,
     so "Detective Conan movie ending: the Conan Doyle easter egg" stays hidden. */
  function cutNot(norm, preset) {
    if (preset.not) for (const w of preset.not.words) if (norm.includes(' ' + w + ' ')) norm = norm.split(' ' + w + ' ').join(' ');
    return norm;
  }
  SS.isAbout = function (norm, preset) {
    norm = cutNot(norm, preset);
    return !!(find(preset.game, norm) || find(preset.unique, norm));
  };

  /**
   * Judge one block against one shield. Returns '' (fine) or a short reason ('game', 'name', 'own').
   *   mode: 'light' | 'spoilers' | 'everything';  context: the page is about it;  own: compiled own words or null (old API)
   */
  const NOTHING = { refs: [], sure: [], seasons: [] };
  SS.judge = function (norm, preset, mode, context, own) {
    if (own && (own.words.length || own.cjk.length) && find(own, norm)) return 'own';
    norm = cutNot(norm, preset);
    const game = !!find(preset.game, norm);
    const unique = !!find(preset.unique, norm);
    const common = !!find(preset.common, norm);
    if (!(game || unique || (common && context))) return '';
    const why = game ? 'game' : 'name';
    // "I watched up to episode N": a text with episode numbers is judged by the numbers only
    const series = preset.kind === 'anime' || preset.kind === 'show' || preset.kind === 'custom';
    const p = series || preset.upTo ? readEpisodes(norm, preset.game) : NOTHING; const eps = p.refs;
    if (preset.upTo) {
      const my = mySeason(preset);
      if (eps.some((r) => later(r, my, preset.upTo))) return 'episode';
      if (eps.some((r) => !r.doubt) && !(my && p.seasons.some((s) => s > my))) return '';       // seen; but if a later season is named too, judged as any other text
      // "season 1 finale" when season 2 is being watched: already seen — unless a spoiler stands away from those words
      if (preset.season && p.sure.length && p.seasons.every((s) => s < my) && !SS.hasSpoiler(SS.stripSafe(awayFromSeasons(norm)), true)) return '';
    }
    // "keep visible": explicit spoiler words still win
    if (preset.allowed && find(preset.allowed, norm)) { const s = SS.stripSafe(norm); if (!SS.hasSpoiler(s, true) && !tellsOutcome(s)) return ''; }
    if (mode === 'everything') return why;
    if (SS.hasSpoiler(SS.stripSafe(norm), mode === 'light')) return why;
    if (series && !preset.upTo && mode !== 'light' && eps.some((r) => !r.doubt)) return 'episode';      // "Sanji … One Piece 1197": a fresh episode is a spoiler too
    return '';
  };

  /*
   * 1.6: one index over ALL lists that are on: "first word → [entry, number of its list]". A text is read once and says at once
   * which lists it touches at all; only those are judged (most titles touch none).
   */
  const gates = new WeakMap(); let lastGate = null; let lastText = null; let lastHit = null;
  function touched(norm, shields) {
    let g = gates.get(shields);
    if (!g) {
      g = { idx: new Map(), cjk: [], always: [] };
      shields.forEach((sh, i) => {
        if (sh.not && sh.not.words.length) g.always.push(i);      // phrases are cut out of the text first: judge it in full
        for (const set of [sh.game, sh.unique, sh.common, sh.own]) if (set) {
          for (const w of set.words) { const k = w.split(' ', 1)[0]; const e = g.idx.get(k); if (e) e.push([w, i]); else g.idx.set(k, [[w, i]]); }
          for (const w of set.cjk) g.cjk.push([w, i]);
        }
      });
      gates.set(shields, g);
    }
    if (g === lastGate && norm === lastText) return lastHit;
    read(norm); const hit = new Set();
    for (const t of lastTokens) { const e = t && g.idx.get(t); if (e) for (const [w, i] of e) if (!hit.has(i) && (w === t || norm.includes(' ' + w + ' '))) hit.add(i); }
    if (lastCJK) for (const [w, i] of g.cjk) if (!hit.has(i) && norm.includes(w)) hit.add(i);
    lastGate = g; lastText = norm; lastHit = { hit, any: hit.size > 0 || g.always.some((i) => mentionsOne(norm, shields[i])) };
    for (const i of g.always) hit.add(i);
    return lastHit;
  }
  const mentionsOne = (norm, sh) => !!(find(sh.game, norm) || find(sh.unique, norm) || find(sh.common, norm) || (sh.own && find(sh.own, norm)));

  /** Judge against every active shield; contexts = Set of shield keys the page is about. First match wins. */
  SS.judgeAll = function (norm, shields, contexts, force) {
    const { hit } = touched(norm, shields); if (!hit.size) return null;
    for (const [i, sh] of shields.entries()) {
      if (!hit.has(i)) continue;
      const r = SS.judge(norm, sh, force || (sh.everything ? 'everything' : sh.mode), contexts.has(sh.key), sh.own || null);   // right-click words: hidden in any mode
      if (r) {
        const out = { reason: r, label: sh.label, action: sh.action, key: sh.key, own: sh.kind === 'custom', day: SS.releaseDay ? SS.releaseDay({ preset: sh.kind === 'custom' ? '' : sh.id, release: sh.release }) : '' };
        if (r === 'episode' && sh.upTo) {              // the plate: "Episode 4. You are on 3" — only a number the text says for certain
          const my = mySeason(sh); const l = readEpisodes(cutNot(norm, sh), sh.game).refs.filter((x) => !x.u && !x.doubt && later(x, my, sh.upTo));
          if (l.length) { const top = l.reduce((a, b) => (b.s > a.s || (b.s === a.s && b.e > a.e) ? b : a)); out.ep = top.e; out.es = !my && top.e >= THROUGH ? 0 : top.s; out.at = sh.upTo; out.as = sh.season; }
        }
        return out;
      }
    }
    return null;
  };
  /** Cheap first look: does this text mention anything any shield cares about? */
  SS.mentions = function (norm, shields) {
    return touched(norm, shields).any;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
