import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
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
} from '../src/index.js';

// --- alef / ya / ta marbuta ------------------------------------------------

test('alef variants fold to bare alef by default', () => {
  assert.equal(normalize('إسلام أحمد آدم'), 'اسلام احمد ادم');
  assert.equal(normalize('ٱلسلام'), 'السلام');
});

test('alef folding can be switched off (TTS keeps hamzas)', () => {
  assert.equal(normalize('إسلام', { alef: false }), 'إسلام');
});

test('alef maqsura folds to ya by default, and can be kept', () => {
  assert.equal(normalize('على موسى'), 'علي موسي');
  assert.equal(normalize('على موسى', { ya: false }), 'على موسى');
});

test('ta marbuta: ha / ta / keep options', () => {
  assert.equal(normalize('مدرسة'), 'مدرسه'); // default 'ha'
  assert.equal(normalize('مدرسة', { taMarbuta: 'ta' }), 'مدرست');
  assert.equal(normalize('مدرسة', { taMarbuta: 'keep' }), 'مدرسة');
  assert.equal(normalize('مدرسة', { taMarbuta: false }), 'مدرسة');
  assert.throws(() => normalize('مدرسة', { taMarbuta: 'nope' }), RangeError);
});

// --- tatweel / diacritics ---------------------------------------------------

test('tatweel is stripped by default and can be kept', () => {
  assert.equal(normalize('الســـلام'), 'السلام');
  assert.equal(normalize('الســـلام', { tatweel: false }), 'الســـلام');
  assert.equal(stripTatweel('جمــيل'), 'جميل');
});

test('diacritics are stripped by default and can be kept', () => {
  assert.equal(normalize('السَّلَامُ عَلَيْكُمْ'), 'السلام عليكم');
  assert.equal(
    normalize('السَّلَامُ', { diacritics: false, alef: false }),
    'السَّلَامُ',
  );
  assert.equal(stripDiacritics('كِتَابٌ'), 'كتاب');
});

// --- digits -----------------------------------------------------------------

test('Arabic-Indic digits convert to Western by default', () => {
  assert.equal(normalize('عندي ٥ كتب و٣ أقلام'), 'عندي 5 كتب و3 اقلام');
  assert.equal(normalizeDigits('۰۱۲۳'), '0123'); // Extended Arabic-Indic
});

test('digits can be converted to Arabic-Indic or kept', () => {
  assert.equal(normalize('عندي 5 كتب', { digits: 'arabic' }), 'عندي ٥ كتب');
  assert.equal(normalize('عندي ٥ كتب', { digits: 'keep' }), 'عندي ٥ كتب');
  assert.throws(() => normalizeDigits('5', 'roman'), RangeError);
});

// --- Egyptian variants ------------------------------------------------------

test('Egyptian variants fold to one canonical form', () => {
  assert.equal(applyEgyptianVariants('كدا كدة كده'), 'كده كده كده');
  assert.equal(applyEgyptianVariants('علشان عاوز يروح'), 'عشان عايز يروح');
  assert.equal(applyEgyptianVariants('ازاي الحال؟'), 'إزاي الحال؟');
  assert.equal(applyEgyptianVariants('دلوقت ولسا برضو'), 'دلوقتي ولسه برضه');
});

test('variant folding is whole-word only and keeps punctuation', () => {
  // كداب (liar) contains كدا but is a different word — must not be touched.
  assert.equal(applyEgyptianVariants('هو كداب، مش كدا!'), 'هو كداب، مش كده!');
  // Attached conjunctions و/ف are kept, the variant still folds.
  assert.equal(applyEgyptianVariants('وكدا فعاوز يمشي'), 'وكده فعايز يمشي');
  // But كانت / بدا are real words, not clitic + variant.
  assert.equal(applyEgyptianVariants('كانت هنا وبدا الشغل'), 'كانت هنا وبدا الشغل');
});

test('variant folding is opt-in for normalize, on for searchKey', () => {
  assert.equal(normalize('كدا'), 'كدا');
  assert.equal(normalize('كدا', { egyptianWords: true }), 'كده');
  assert.equal(searchKey('كدا'), 'كده');
});

test('vocalized variants still match when diacritics are kept', () => {
  assert.equal(normalizeForTTS('كِدَا تمام'), 'كده تمام');
  assert.equal(normalizeForTTS('عَلَشَان كده'), 'عشان كده');
});

test('EGYPTIAN_VARIANTS map is exported and frozen', () => {
  assert.equal(EGYPTIAN_VARIANTS['كدا'], 'كده');
  assert.ok(Object.isFrozen(EGYPTIAN_VARIANTS));
});

// --- search keys ------------------------------------------------------------

test('searchKey makes spelling variants collide', () => {
  assert.equal(searchKey('إسلام في المدرسة'), searchKey('اسلام في المدرسه'));
  assert.equal(searchKey('عاوز كده'), searchKey('عايز كدا'));
  assert.equal(searchKey('٥ كتب'), searchKey('5 كتب'));
});

test('searchKey strips punctuation and lowercases Latin', () => {
  assert.equal(searchKey('Hello, إزاي؟!'), 'hello ازاي');
});

test('searchKey folds hamza carriers', () => {
  assert.equal(searchKey('مسؤول سائل'), 'مسوول سايل');
  // …but plain normalize does not, unless asked.
  assert.equal(normalize('مسؤول'), 'مسؤول');
  assert.equal(normalize('مسؤول', { hamza: true }), 'مسوول');
});

test('searchKey can strip the definite article, with exceptions', () => {
  assert.equal(searchKey('الكتاب والشمس'), 'الكتاب والشمس'); // off by default
  assert.equal(
    searchKey('الكتاب في الشمس', { removeDefiniteArticle: true }),
    'كتاب في شمس',
  );
  assert.equal(searchKey('الله اللي', { removeDefiniteArticle: true }), 'الله اللي');
});

test('normalizeForSearch is an alias of searchKey', () => {
  assert.equal(normalizeForSearch('كدا'), searchKey('كدا'));
});

test('normalization is idempotent', () => {
  const samples = ['إزاي كدة يا إسلام؟', 'عاوزة ٥ كتب في المدرسة', 'السَّلَامُ عَلَيْكُمْ'];
  for (const s of samples) {
    assert.equal(normalize(normalize(s)), normalize(s));
    assert.equal(searchKey(searchKey(s)), searchKey(s));
    assert.equal(normalizeForTTS(normalizeForTTS(s)), normalizeForTTS(s));
  }
});

// --- number to words --------------------------------------------------------

test('numberToWords: 0–19 Egyptian forms', () => {
  const expected = [
    'صفر', 'واحد', 'اتنين', 'تلاتة', 'أربعة', 'خمسة', 'ستة', 'سبعة',
    'تمانية', 'تسعة', 'عشرة', 'حداشر', 'اتناشر', 'تلتاشر', 'أربعتاشر',
    'خمستاشر', 'ستاشر', 'سبعتاشر', 'تمنتاشر', 'تسعتاشر',
  ];
  expected.forEach((words, n) => assert.equal(numberToWords(n), words, `n=${n}`));
});

test('numberToWords: tens and compounds', () => {
  assert.equal(numberToWords(20), 'عشرين');
  assert.equal(numberToWords(21), 'واحد وعشرين');
  assert.equal(numberToWords(42), 'اتنين وأربعين');
  assert.equal(numberToWords(99), 'تسعة وتسعين');
});

test('numberToWords: hundreds', () => {
  assert.equal(numberToWords(100), 'مية');
  assert.equal(numberToWords(200), 'ميتين');
  assert.equal(numberToWords(300), 'تلتمية');
  assert.equal(numberToWords(115), 'مية وخمستاشر');
  assert.equal(numberToWords(786), 'سبعمية وستة وتمانين');
});

test('numberToWords: thousands up to 999,999', () => {
  assert.equal(numberToWords(1000), 'ألف');
  assert.equal(numberToWords(2000), 'ألفين');
  assert.equal(numberToWords(3000), 'تلاتة آلاف');
  assert.equal(numberToWords(10000), 'عشرة آلاف');
  assert.equal(numberToWords(11000), 'حداشر ألف');
  assert.equal(numberToWords(100000), 'مية ألف');
  assert.equal(numberToWords(1234), 'ألف وميتين وأربعة وتلاتين');
  assert.equal(
    numberToWords(999999),
    'تسعمية وتسعة وتسعين ألف وتسعمية وتسعة وتسعين',
  );
});

test('numberToWords rejects non-integers and out-of-range values', () => {
  assert.throws(() => numberToWords(1.5), TypeError);
  assert.throws(() => numberToWords('5'), TypeError);
  assert.throws(() => numberToWords(-1), RangeError);
  assert.throws(() => numberToWords(1000000), RangeError);
});

// --- money ------------------------------------------------------------------

test('moneyToWords: جنيه forms', () => {
  assert.equal(moneyToWords(0), 'صفر جنيه');
  assert.equal(moneyToWords(1), 'جنيه واحد');
  assert.equal(moneyToWords(2), 'جنيهين');
  assert.equal(moneyToWords(3), 'تلاتة جنيه');
  assert.equal(moneyToWords(11), 'حداشر جنيه');
  assert.equal(moneyToWords(100), 'مية جنيه');
});

test('moneyToWords: قرش forms', () => {
  assert.equal(moneyToWords(0.01), 'قرش واحد');
  assert.equal(moneyToWords(0.02), 'قرشين');
  assert.equal(moneyToWords(0.05), 'خمس قروش');
  assert.equal(moneyToWords(0.25), 'خمسة وعشرين قرش');
  assert.equal(moneyToWords(0.5), 'خمسين قرش');
});

test('moneyToWords: combined amounts and input forms', () => {
  assert.equal(moneyToWords(12.5), 'اتناشر جنيه وخمسين قرش');
  assert.equal(moneyToWords('12.50'), 'اتناشر جنيه وخمسين قرش');
  assert.equal(moneyToWords('١٢.٥٠'), 'اتناشر جنيه وخمسين قرش');
  assert.equal(moneyToWords(3, 5), 'تلاتة جنيه وخمس قروش');
  assert.equal(moneyToWords({ pounds: 2, piastres: 50 }), 'جنيهين وخمسين قرش');
  assert.equal(moneyToWords(1, 150), 'جنيهين وخمسين قرش'); // piastres carry
});

test('moneyToWords rejects bad input', () => {
  assert.throws(() => moneyToWords(-5), RangeError);
  assert.throws(() => moneyToWords('abc'), TypeError);
  assert.throws(() => moneyToWords(1000000), RangeError);
});

// --- TTS / number expansion -------------------------------------------------

test('expandNumbers spells integers, decimals and percentages', () => {
  assert.equal(expandNumbers('عندي ٥ كتب'), 'عندي خمسة كتب');
  assert.equal(expandNumbers('النسبة 50%'), 'النسبة خمسين في المية');
  assert.equal(expandNumbers('النسبة ٥٠٪'), 'النسبة خمسين في المية');
  assert.equal(expandNumbers('الطول 3.14 متر'), 'الطول تلاتة فاصلة أربعتاشر متر');
  assert.equal(expandNumbers('الوزن 12.05'), 'الوزن اتناشر فاصلة صفر خمسة');
});

test('expandNumbers handles money with جنيه / ج.م / EGP', () => {
  assert.equal(expandNumbers('السعر 12.50 جنيه'), 'السعر اتناشر جنيه وخمسين قرش');
  assert.equal(expandNumbers('السعر 5 ج.م'), 'السعر خمسة جنيه');
  assert.equal(expandNumbers('السعر 2 EGP'), 'السعر جنيهين');
});

test('expandNumbers leaves out-of-range numbers as digits', () => {
  assert.equal(expandNumbers('رقم 1000000'), 'رقم 1000000');
});

test('normalizeForTTS canonicalizes variants and expands numbers', () => {
  assert.equal(
    normalizeForTTS('عاوز ٥ كتب بسعر 12.50 جنيه'),
    'عايز خمسة كتب بسعر اتناشر جنيه وخمسين قرش',
  );
});

test('normalizeForTTS preserves hamzas, ة, ى and diacritics', () => {
  assert.equal(normalizeForTTS('إسلام في المدرسة على'), 'إسلام في المدرسة على');
  assert.equal(normalizeForTTS('السَّلَامُ'), 'السَّلَامُ');
  assert.equal(normalizeForTTS('الســلام'), 'السلام'); // tatweel still stripped
});

// --- misc pipeline behaviour ------------------------------------------------

test('whitespace is collapsed and trimmed by default', () => {
  assert.equal(normalize('  أهلا   بالعالم \n '), 'اهلا بالعالم');
  assert.equal(normalize('  أهلا  ', { collapseWhitespace: false }), '  اهلا  ');
});

test('punctuation options: keep / strip / space', () => {
  assert.equal(normalize('أهلا، بالعالم!'), 'اهلا، بالعالم!');
  assert.equal(normalize('أهلا، بالعالم!', { punctuation: 'strip' }), 'اهلا بالعالم');
  assert.equal(normalize('أهلا،بالعالم', { punctuation: 'space' }), 'اهلا بالعالم');
});

test('non-string input throws TypeError', () => {
  assert.throws(() => normalize(null), TypeError);
  assert.throws(() => normalize(42), TypeError);
  assert.throws(() => searchKey(undefined), TypeError);
});
