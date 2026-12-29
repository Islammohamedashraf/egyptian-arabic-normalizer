/**
 * egyptian-arabic-normalizer
 *
 * Zero-dependency Egyptian Arabic text normalization for search and TTS.
 *
 * Two different jobs need two different kinds of normalization:
 *
 * - Search wants aggressive folding: إ/أ/آ → ا, ى → ي, ة → ه, diacritics and
 *   tatweel removed, Egyptian spelling variants (كدا/كدة) folded to one form,
 *   so that a query typed one way matches a document written another way.
 * - TTS wants the opposite for several of those: hamzas, ة and ى carry
 *   pronunciation, diacritics help, but digits must become spoken words and
 *   spelling variants should be canonicalized.
 *
 * `normalize()` defaults to the search-friendly folding, `searchKey()` goes
 * further (punctuation, hamza folding, Egyptian variants), and
 * `normalizeForTTS()` preserves pronunciation cues while expanding numbers.
 * Every step is individually switchable.
 *
 * MIT License — Copyright (c) 2026 Islam Shaaban
 */

// ---------------------------------------------------------------------------
// Character classes
// ---------------------------------------------------------------------------

// Arabic diacritics (tashkeel): fathatan..sukun, superscript alef, and the
// Quranic annotation marks. Tatweel (U+0640) is handled separately because
// callers often want to strip it while keeping diacritics, or vice versa.
const DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/g;
const TATWEEL_RE = /\u0640/g;

// Alef variants folded to bare alef: آ أ إ ٱ ٲ ٳ
const ALEF_RE = /[\u0622\u0623\u0625\u0671\u0672\u0673]/g;

// Arabic-Indic digits ٠-٩ (U+0660–U+0669) and Extended Arabic-Indic ۰-۹
// (U+06F0–U+06F9).
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const EXTENDED_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

// ---------------------------------------------------------------------------
// Egyptian spelling variants
// ---------------------------------------------------------------------------

/**
 * Common Egyptian Arabic spelling variants mapped to one canonical form.
 *
 * Canonical forms keep their hamzas / ة / ى (e.g. إزاي, عايزة, إمتى) so that
 * TTS output reads naturally; the character-folding steps of `normalize()`
 * then fold the canonical form consistently for search. Normalized spellings
 * (ازاي, عايزه, امتي) are also keys, which keeps normalization idempotent:
 * normalize(normalize(x)) === normalize(x).
 *
 * This is a spelling map, not a dialect translator: it does not rewrite
 * grammar, and ambiguous words (e.g. قوي "strong" vs أوي "very") are
 * deliberately left out.
 */
export const EGYPTIAN_VARIANTS = Object.freeze({
  // كده "like this"
  'كدا': 'كده',
  'كدة': 'كده',
  // عشان "because / so that"
  'علشان': 'عشان',
  // إزاي "how"
  'ازاي': 'إزاي',
  'ازاى': 'إزاي',
  'إزاى': 'إزاي',
  // إيه "what"
  'ايه': 'إيه',
  // دلوقتي "now"
  'دلوقت': 'دلوقتي',
  'دلوقتى': 'دلوقتي',
  // برضه "also / still"
  'برضو': 'برضه',
  'بردو': 'برضه',
  'برضك': 'برضه',
  // لسه "still / not yet"
  'لسا': 'لسه',
  'لسة': 'لسه',
  // عايز "want"
  'عاوز': 'عايز',
  'عاوزة': 'عايزة',
  'عاوزه': 'عايزة',
  'عايزه': 'عايزة',
  'عاوزين': 'عايزين',
  // demonstratives / pronouns
  'دا': 'ده',
  'دى': 'دي',
  'هوه': 'هو',
  'هيه': 'هي',
  'احنا': 'إحنا',
  'انت': 'إنت',
  'انتي': 'إنتي',
  'إنتى': 'إنتي',
  'انتو': 'إنتو',
  'فية': 'فيه',
  'اهو': 'أهو',
  'اهي': 'أهي',
  'اهوه': 'أهوه',
  'اهيه': 'أهيه',
  // أوي "very"
  'اوي': 'أوي',
  'اوى': 'أوي',
  'أوى': 'أوي',
  // إمتى "when"
  'امتا': 'إمتى',
  'امتى': 'إمتى',
  'امتي': 'إمتى',
  'إمتا': 'إمتى',
  // time words
  'بكره': 'بكرة',
  'إمبارح': 'امبارح',
  'النهارده': 'النهاردة',
  'انهارده': 'النهاردة',
  // misc everyday words
  'معليش': 'معلش',
  'ماشى': 'ماشي',
  'يعنى': 'يعني',
  'علطول': 'على طول',
  'ايوه': 'أيوه',
  'ايوا': 'أيوه',
  'أيوا': 'أيوه',
  'مافيش': 'مفيش',
  'شويه': 'شوية',
  'ازيك': 'إزيك',
  'ازيكم': 'إزيكم',
  'اهلا': 'أهلا',
});

// Longest keys first so e.g. علشان wins over any shorter overlapping key.
const VARIANT_KEYS = Object.keys(EGYPTIAN_VARIANTS).sort((a, b) => b.length - a.length);

// Optional diacritics/tatweel allowed between letters, so a vocalized
// كِدَه still matches the كده family even when diacritics are being kept.
const BETWEEN = '[\\u0640\\u064B-\\u065F\\u0670]*';
const ARABIC_LETTER = '\\u0621-\\u064A\\u066E-\\u06D3';

function variantPattern(key) {
  const body = [...key].map(escapeRegExp).join(BETWEEN);
  // Allow an attached conjunction و / ف (وكدا، فعاوز، ولسا) and keep it.
  // Other clitics (بـ، لـ، كـ) are not stripped: كانت، بدا etc. are real
  // words that a looser rule would corrupt.
  return new RegExp(`(?<![${ARABIC_LETTER}])([وف])?${body}(?![${ARABIC_LETTER}])`, 'g');
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ---------------------------------------------------------------------------
// Small standalone helpers
// ---------------------------------------------------------------------------

function assertString(value, name = 'text') {
  if (typeof value !== 'string') {
    throw new TypeError(`${name} must be a string, got ${value === null ? 'null' : typeof value}`);
  }
  return value;
}

/** Remove Arabic diacritics (tashkeel), keeping the letters. */
export function stripDiacritics(text) {
  return assertString(text).replace(DIACRITICS_RE, '');
}

/** Remove tatweel/kashida (ـ) elongation characters. */
export function stripTatweel(text) {
  return assertString(text).replace(TATWEEL_RE, '');
}

/**
 * Convert digits between Western (0123), Arabic-Indic (٠١٢٣) and Extended
 * Arabic-Indic (۰۱۲۳) forms.
 *
 * @param {string} text
 * @param {'western'|'arabic'} [to='western'] target digit set; 'arabic'
 *   produces Arabic-Indic digits (٠١٢٣).
 */
export function normalizeDigits(text, to = 'western') {
  assertString(text);
  if (to === 'western') {
    return text.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (ch) => {
      const code = ch.codePointAt(0);
      const base = code >= 0x06f0 ? 0x06f0 : 0x0660;
      return String(code - base);
    });
  }
  if (to === 'arabic') {
    return text.replace(/[0-9]/g, (ch) => ARABIC_DIGITS[Number(ch)]);
  }
  throw new RangeError(`normalizeDigits: "to" must be "western" or "arabic", got ${JSON.stringify(to)}`);
}

/**
 * Fold common Egyptian spelling variants to their canonical form
 * (كدا/كدة → كده, علشان → عشان, عاوز → عايز, …). Whole words only;
 * surrounding punctuation and spacing are preserved.
 */
export function applyEgyptianVariants(text) {
  let out = assertString(text);
  for (const key of VARIANT_KEYS) {
    const canonical = EGYPTIAN_VARIANTS[key];
    out = out.replace(variantPattern(key), (_match, prefix) => (prefix ?? '') + canonical);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Egyptian number-to-words (0–999,999)
// ---------------------------------------------------------------------------

const ONES = ['صفر', 'واحد', 'اتنين', 'تلاتة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'تمانية', 'تسعة'];
const TEENS = [
  'عشرة', 'حداشر', 'اتناشر', 'تلتاشر', 'أربعتاشر',
  'خمستاشر', 'ستاشر', 'سبعتاشر', 'تمنتاشر', 'تسعتاشر',
];
const TENS = ['', '', 'عشرين', 'تلاتين', 'أربعين', 'خمسين', 'ستين', 'سبعين', 'تمانين', 'تسعين'];
const HUNDREDS = [
  '', 'مية', 'ميتين', 'تلتمية', 'ربعمية',
  'خمسمية', 'ستمية', 'سبعمية', 'تمنمية', 'تسعمية',
];

function under100(n) {
  if (n < 10) return ONES[n];
  if (n < 20) return TEENS[n - 10];
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return ones === 0 ? TENS[tens] : `${ONES[ones]} و${TENS[tens]}`;
}

function under1000(n) {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  if (hundreds === 0) return under100(rest);
  return rest === 0 ? HUNDREDS[hundreds] : `${HUNDREDS[hundreds]} و${under100(rest)}`;
}

/**
 * Spell an integer the Egyptian way: 21 → واحد وعشرين, 115 → مية وخمستاشر,
 * 2000 → ألفين, 1234 → ألف وميتين وأربعة وتلاتين.
 *
 * @param {number} n integer between 0 and 999999 inclusive.
 * @returns {string}
 * @throws {TypeError} if n is not an integer.
 * @throws {RangeError} if n is outside 0–999999.
 */
export function numberToWords(n) {
  if (typeof n !== 'number' || !Number.isInteger(n)) {
    throw new TypeError(`numberToWords: expected an integer, got ${JSON.stringify(n)}`);
  }
  if (n < 0 || n > 999999) {
    throw new RangeError(`numberToWords: ${n} is outside the supported range 0–999999`);
  }
  if (n === 0) return ONES[0];
  if (n < 1000) return under1000(n);

  const thousands = Math.floor(n / 1000);
  const rest = n % 1000;
  let head;
  if (thousands === 1) head = 'ألف';
  else if (thousands === 2) head = 'ألفين';
  else if (thousands < 10) head = `${ONES[thousands]} آلاف`;
  else if (thousands === 10) head = 'عشرة آلاف';
  else head = `${under1000(thousands)} ألف`;
  return rest === 0 ? head : `${head} و${under1000(rest)}`;
}

// Short feminine-ish forms used before قروش (تلات قروش, أربع قروش, …).
const SHORT_ONES = ['', 'واحد', 'اتنين', 'تلات', 'أربع', 'خمس', 'ست', 'سبع', 'تمن', 'تسع', 'عشر'];

function poundsWords(p) {
  if (p === 1) return 'جنيه واحد';
  if (p === 2) return 'جنيهين';
  return `${numberToWords(p)} جنيه`;
}

function piastresWords(p) {
  if (p === 1) return 'قرش واحد';
  if (p === 2) return 'قرشين';
  if (p <= 10) return `${SHORT_ONES[p]} قروش`;
  return `${numberToWords(p)} قرش`;
}

/**
 * Spell an amount of Egyptian money: جنيه / قرش.
 *
 * Accepts a number (12.5), a numeric string ("12.50"), an object
 * ({ pounds: 12, piastres: 50 }), or two arguments (12, 50). Amounts are
 * rounded to the nearest قرش.
 *
 * @example
 * moneyToWords(1)        // "جنيه واحد"
 * moneyToWords(2)        // "جنيهين"
 * moneyToWords(12.5)     // "اتناشر جنيه وخمسين قرش"
 * moneyToWords(0.25)     // "خمسة وعشرين قرش"
 * moneyToWords(3, 5)     // "تلاتة جنيه وخمس قروش"
 *
 * @throws {TypeError} on non-numeric input.
 * @throws {RangeError} on negative amounts or amounts over 999,999.99 جنيه.
 */
export function moneyToWords(amount, piastresArg) {
  let pounds;
  let piastres;

  if (amount !== null && typeof amount === 'object') {
    pounds = amount.pounds ?? 0;
    piastres = amount.piastres ?? 0;
  } else if (piastresArg !== undefined) {
    pounds = amount;
    piastres = piastresArg;
  } else if (typeof amount === 'string') {
    const cleaned = normalizeDigits(amount.trim()).replace(/,/g, '');
    if (!/^\d+(\.\d+)?$/.test(cleaned)) {
      throw new TypeError(`moneyToWords: cannot parse amount ${JSON.stringify(amount)}`);
    }
    const total = Math.round(Number(cleaned) * 100);
    pounds = Math.floor(total / 100);
    piastres = total % 100;
  } else if (typeof amount === 'number') {
    if (!Number.isFinite(amount)) {
      throw new TypeError(`moneyToWords: expected a finite number, got ${amount}`);
    }
    const total = Math.round(amount * 100);
    pounds = Math.floor(total / 100);
    piastres = total % 100;
  } else {
    throw new TypeError(`moneyToWords: unsupported amount ${JSON.stringify(amount)}`);
  }

  if (!Number.isInteger(pounds) || !Number.isInteger(piastres)) {
    throw new TypeError('moneyToWords: pounds and piastres must be integers');
  }
  // Allow piastres >= 100 by carrying into pounds.
  if (piastres >= 100) {
    pounds += Math.floor(piastres / 100);
    piastres %= 100;
  }
  if (pounds < 0 || piastres < 0) {
    throw new RangeError('moneyToWords: negative amounts are not supported');
  }
  if (pounds > 999999) {
    throw new RangeError('moneyToWords: amount exceeds 999,999.99 جنيه');
  }

  if (pounds === 0 && piastres === 0) return 'صفر جنيه';
  if (piastres === 0) return poundsWords(pounds);
  if (pounds === 0) return piastresWords(piastres);
  return `${poundsWords(pounds)} و${piastresWords(piastres)}`;
}

// ---------------------------------------------------------------------------
// Number expansion (for TTS)
// ---------------------------------------------------------------------------

function decimalToWords(intPart, fracPart) {
  const head = numberToWords(Number(intPart));
  // 12.05 reads digit-by-digit after the point (فاصلة صفر خمسة);
  // 12.50 / 3.14 read the fraction as a number (فاصلة خمسين / أربعتاشر).
  const tail = fracPart.startsWith('0')
    ? [...fracPart].map((d) => ONES[Number(d)]).join(' ')
    : numberToWords(Number(fracPart));
  return `${head} فاصلة ${tail}`;
}

/**
 * Replace digit sequences with Egyptian spoken words. Handles money
 * ("12.50 جنيه" → اتناشر جنيه وخمسين قرش, also ج.م / EGP), percentages
 * ("50%" / "٥٠٪" → خمسين في المية), decimals (فاصلة) and plain integers.
 * Numbers above 999,999 are left as digits.
 */
export function expandNumbers(text) {
  let out = normalizeDigits(assertString(text));

  // Money first, so the currency word is consumed with the amount.
  out = out.replace(
    /(\d+(?:[.,]\d{1,2})?)\s*(?:جنيه|ج\.م\.?|EGP)/gi,
    (match, num) => {
      const value = Number(num.replace(',', '.'));
      return value <= 999999.99 ? moneyToWords(value) : match;
    },
  );

  // Percentages: 50% / 50٪
  out = out.replace(/(\d+)\s*[%٪]/g, (match, num) =>
    Number(num) <= 999999 ? `${numberToWords(Number(num))} في المية` : match,
  );

  // Decimals
  out = out.replace(/(\d+)[.,](\d+)/g, (match, intPart, fracPart) =>
    Number(intPart) <= 999999 && Number(fracPart) <= 999999
      ? decimalToWords(intPart, fracPart)
      : match,
  );

  // Plain integers
  out = out.replace(/\d+/g, (match) =>
    Number(match) <= 999999 ? numberToWords(Number(match)) : match,
  );

  return out;
}

// ---------------------------------------------------------------------------
// Main normalization pipeline
// ---------------------------------------------------------------------------

/**
 * @typedef {object} NormalizeOptions
 * @property {boolean} [alef=true] Fold آ أ إ ٱ to ا.
 * @property {boolean|'ya'} [ya=true] Fold alef maqsura ى to ي.
 * @property {'ha'|'ta'|'keep'|boolean} [taMarbuta='ha'] ة → ه ('ha'),
 *   ة → ت ('ta'), or leave it ('keep'). true = 'ha', false = 'keep'.
 * @property {boolean} [hamza=false] Fold ؤ → و, ئ → ي and drop standalone ء
 *   (مسؤول → مسوول, سائل → سايل). Aggressive; mainly for search keys.
 * @property {boolean} [diacritics=true] Strip tashkeel.
 * @property {boolean} [tatweel=true] Strip tatweel/kashida (ـ).
 * @property {boolean} [egyptianWords=false] Fold Egyptian spelling variants
 *   (كدا → كده, علشان → عشان, عاوز → عايز).
 * @property {'western'|'arabic'|'keep'} [digits='western'] Digit conversion.
 * @property {boolean} [expandNumbers=false] Spell numbers out in Egyptian
 *   words (see expandNumbers). Runs before digit conversion of any
 *   remaining (out-of-range) digits.
 * @property {'keep'|'strip'|'space'} [punctuation='keep'] Punctuation handling.
 * @property {boolean} [lowercase=false] Lowercase Latin letters.
 * @property {boolean} [collapseWhitespace=true] Collapse runs of whitespace
 *   to single spaces and trim the ends.
 */

const DEFAULTS = {
  alef: true,
  ya: true,
  taMarbuta: 'ha',
  hamza: false,
  diacritics: true,
  tatweel: true,
  egyptianWords: false,
  digits: 'western',
  expandNumbers: false,
  punctuation: 'keep',
  lowercase: false,
  collapseWhitespace: true,
};

/**
 * Normalize Egyptian Arabic text. Defaults are search-friendly folding;
 * pass options to preserve pronunciation cues for TTS, or use
 * normalizeForTTS() which presets those.
 *
 * @param {string} text
 * @param {NormalizeOptions} [options]
 * @returns {string}
 */
export function normalize(text, options = {}) {
  assertString(text);
  const opts = { ...DEFAULTS, ...options };
  let out = text;

  if (opts.tatweel) out = stripTatweel(out);
  if (opts.diacritics) out = stripDiacritics(out);

  if (opts.expandNumbers) out = expandNumbers(out);
  if (opts.egyptianWords) out = applyEgyptianVariants(out);

  if (opts.alef) out = out.replace(ALEF_RE, 'ا');
  if (opts.ya === true || opts.ya === 'ya') out = out.replace(/ى/g, 'ي');

  const taMarbuta = opts.taMarbuta === true ? 'ha' : opts.taMarbuta === false ? 'keep' : opts.taMarbuta;
  if (taMarbuta === 'ha') out = out.replace(/ة/g, 'ه');
  else if (taMarbuta === 'ta') out = out.replace(/ة/g, 'ت');
  else if (taMarbuta !== 'keep') {
    throw new RangeError(`normalize: taMarbuta must be "ha", "ta" or "keep", got ${JSON.stringify(opts.taMarbuta)}`);
  }

  if (opts.hamza) {
    out = out.replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '');
  }

  if (opts.digits === 'western' || opts.digits === 'arabic') {
    out = normalizeDigits(out, opts.digits);
  } else if (opts.digits !== 'keep') {
    throw new RangeError(`normalize: digits must be "western", "arabic" or "keep", got ${JSON.stringify(opts.digits)}`);
  }

  if (opts.punctuation === 'strip') {
    out = out.replace(/[^\p{L}\p{N}\s]/gu, '');
  } else if (opts.punctuation === 'space') {
    out = out.replace(/[^\p{L}\p{N}\s]/gu, ' ');
  } else if (opts.punctuation !== 'keep') {
    throw new RangeError(`normalize: punctuation must be "keep", "strip" or "space", got ${JSON.stringify(opts.punctuation)}`);
  }

  if (opts.lowercase) out = out.toLowerCase();
  if (opts.collapseWhitespace) out = out.replace(/\s+/g, ' ').trim();

  return out;
}

// Words that start with ال but must never lose it.
const AL_EXCEPTIONS = new Set([
  'الله', 'اللي', 'الذي', 'التي', 'الذين', 'الان', 'الآن', 'الى', 'إلى', 'الا', 'إلا',
]);

/**
 * Build an aggressive search key: everything normalize() does, plus
 * Egyptian variant folding, hamza folding, punctuation removal and
 * lowercasing. Index documents and queries with the same function and
 * spelling differences (إسلام/اسلام, كدا/كده, مدرسة/مدرسه, ٥/5) stop
 * mattering.
 *
 * @param {string} text
 * @param {NormalizeOptions & {removeDefiniteArticle?: boolean}} [options]
 *   removeDefiniteArticle additionally strips a leading ال from words of
 *   5+ letters (الكتاب → كتاب), with exceptions like الله/اللي. Off by
 *   default: it helps recall but can merge distinct words.
 */
export function searchKey(text, options = {}) {
  const { removeDefiniteArticle = false, ...rest } = options;
  let out = normalize(text, {
    egyptianWords: true,
    hamza: true,
    punctuation: 'space',
    lowercase: true,
    ...rest,
  });
  if (removeDefiniteArticle) {
    out = out
      .split(' ')
      .map((word) =>
        word.length >= 5 && word.startsWith('ال') && !AL_EXCEPTIONS.has(word)
          ? word.slice(2)
          : word,
      )
      .join(' ');
  }
  return out.replace(/\s+/g, ' ').trim();
}

/** Alias for searchKey(). */
export const normalizeForSearch = searchKey;

/**
 * Normalize text for Egyptian Arabic TTS: canonicalize spelling variants,
 * spell numbers/money/percentages out, strip tatweel — but keep hamzas,
 * ة, ى and diacritics, which carry pronunciation.
 *
 * @example
 * normalizeForTTS('عاوز ٥ كتب بسعر 12.50 جنيه')
 * // "عايز خمسة كتب بسعر اتناشر جنيه وخمسين قرش"
 */
export function normalizeForTTS(text, options = {}) {
  return normalize(text, {
    alef: false,
    ya: false,
    taMarbuta: 'keep',
    hamza: false,
    diacritics: false,
    tatweel: true,
    egyptianWords: true,
    digits: 'keep',
    expandNumbers: true,
    punctuation: 'keep',
    lowercase: false,
    ...options,
  });
}

export default {
  normalize,
  searchKey,
  normalizeForSearch,
  normalizeForTTS,
  numberToWords,
  moneyToWords,
  expandNumbers,
  applyEgyptianVariants,
  stripDiacritics,
  stripTatweel,
  normalizeDigits,
  EGYPTIAN_VARIANTS,
};
