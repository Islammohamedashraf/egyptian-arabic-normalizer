# egyptian-arabic-normalizer

Zero-dependency Egyptian Arabic (Masri) text normalization for **search** and
**TTS** — in one small ES module, with TypeScript types included.

Search and TTS need opposite kinds of normalization. Search wants aggressive
folding so `إسلام` matches `اسلام` and `كدا` matches `كده`. TTS wants hamzas,
ة and ى preserved because they carry pronunciation — but digits turned into
spoken words. This package does both, with every step individually switchable.

- **Alef variants** آ أ إ ٱ → ا · **alef maqsura** ى → ي · **ta marbuta** ة → ه / ت / keep
- **Tatweel** (ـ) and **diacritics** (tashkeel) stripping — each optional
- **Egyptian spelling variants**: كدا/كدة → كده، علشان → عشان، عاوز → عايز، ازاي → إزاي، دلوقت → دلوقتي، برضو → برضه، لسه/لسا، and more
- **Search keys**: punctuation removal, hamza folding (مسؤول → مسوول), optional definite-article stripping (الكتاب → كتاب)
- **Egyptian number-to-words** 0–999,999: 21 → واحد وعشرين، 115 → مية وخمستاشر، 2000 → ألفين
- **Money helper** جنيه/قرش: 12.50 → اتناشر جنيه وخمسين قرش
- **TTS preparation**: canonical variants + spoken numbers, money and percentages, pronunciation cues kept
- Digits ٠١٢٣ ↔ 0123, idempotent output, whole-word variant matching (كداب is never touched)

## Install

```sh
npm install egyptian-arabic-normalizer
```

Requires Node ≥ 18 (or any modern browser / bundler — it's plain ESM with no
dependencies). Not yet published to npm? Install from the repository folder:
`npm install ./egyptian-arabic-normalizer`.

## Quick start

```js
import { normalize, searchKey, normalizeForTTS, numberToWords, moneyToWords }
  from 'egyptian-arabic-normalizer';

normalize('إسلام أحمد في المدرسة على البحر');
// 'اسلام احمد في المدرسه علي البحر'

normalize('السَّلَامُ عَلَيْكُمْ');            // 'السلام عليكم'
normalize('كدا علشان عاوز', { egyptianWords: true }); // 'كده عشان عايز'

// Index and query with the same key — spelling differences disappear:
searchKey('إسلام في المدرسة') === searchKey('اسلام في المدرسه'); // true
searchKey('عاوز ٥ كتب كدا'); // 'عايز 5 كتب كده'

// TTS: variants canonicalized, numbers spoken, hamzas/ة/ى kept:
normalizeForTTS('عاوز ٥ كتب بسعر 12.50 جنيه علشان المدرسة');
// 'عايز خمسة كتب بسعر اتناشر جنيه وخمسين قرش عشان المدرسة'

numberToWords(1234);   // 'ألف وميتين وأربعة وتلاتين'
moneyToWords(12.5);    // 'اتناشر جنيه وخمسين قرش'
moneyToWords(0.25);    // 'خمسة وعشرين قرش'
```

Runnable versions live in [`examples/`](examples/): `basic.js`, `search.js`,
`tts-and-money.js` (`npm run example`).

## API

### `normalize(text, options?)`

The main pipeline. Defaults are search-friendly folding; override any step:

| Option | Default | Meaning |
|---|---|---|
| `alef` | `true` | Fold آ أ إ ٱ → ا |
| `ya` | `true` | Fold ى → ي |
| `taMarbuta` | `'ha'` | ة → ه (`'ha'`), ة → ت (`'ta'`), or `'keep'` |
| `hamza` | `false` | ؤ → و, ئ → ي, drop ء (مسؤول → مسوول) |
| `diacritics` | `true` | Strip tashkeel |
| `tatweel` | `true` | Strip tatweel/kashida (ـ) |
| `egyptianWords` | `false` | Fold Egyptian variants (كدا → كده) |
| `digits` | `'western'` | `'western'` (0123), `'arabic'` (٠١٢٣), or `'keep'` |
| `expandNumbers` | `false` | Spell numbers out (see `expandNumbers`) |
| `punctuation` | `'keep'` | `'keep'`, `'strip'`, or `'space'` |
| `lowercase` | `false` | Lowercase Latin letters |
| `collapseWhitespace` | `true` | Collapse whitespace runs, trim ends |

### `searchKey(text, options?)` · alias `normalizeForSearch`

Everything `normalize` does, plus `egyptianWords`, `hamza`,
`punctuation: 'space'` and `lowercase`. Extra option
`removeDefiniteArticle: true` strips a leading ال from words of 5+ letters
(الكتاب → كتاب, الشمس → شمس; الله/اللي are exempt). It improves recall but can
merge distinct words, so it is off by default. Use the same options for
indexing and querying.

### `normalizeForTTS(text, options?)`

Presets for speech: variants canonicalized and numbers/money/percentages
spelled out, tatweel stripped — but hamzas, ة, ى and diacritics kept.

```js
normalizeForTTS('خصم 50% النهاردة بس');
// 'خصم خمسين في المية النهاردة بس'
```

### `numberToWords(n)`

Egyptian spoken form of an integer 0–999,999. Throws `TypeError` for
non-integers, `RangeError` outside the range.

| n | words | n | words |
|---|---|---|---|
| 0 | صفر | 100 | مية |
| 2 | اتنين | 115 | مية وخمستاشر |
| 11 | حداشر | 1000 | ألف |
| 21 | واحد وعشرين | 2000 | ألفين |
| 42 | اتنين وأربعين | 999999 | تسعمية وتسعة وتسعين ألف وتسعمية وتسعة وتسعين |

### `moneyToWords(amount)` / `moneyToWords(pounds, piastres)`

Egyptian money in words. Accepts a number (`12.5`), a string (`"12.50"`,
Arabic-Indic digits OK), an object (`{ pounds: 2, piastres: 50 }`), or two
arguments. Rounds to the nearest قرش; piastres ≥ 100 carry into pounds.

```js
moneyToWords(1);     // 'جنيه واحد'
moneyToWords(2);     // 'جنيهين'
moneyToWords(3, 5);  // 'تلاتة جنيه وخمس قروش'
moneyToWords(0.02);  // 'قرشين'
```

### Helpers

- `expandNumbers(text)` — digits → spoken words, including money
  (`12.50 جنيه` / `5 ج.م` / `2 EGP`), percentages (`50%`, `٥٠٪` → خمسين في المية)
  and decimals (`3.14` → تلاتة فاصلة أربعتاشر). Numbers above 999,999 stay as digits.
- `applyEgyptianVariants(text)` — variant folding only, whole words,
  attached و/ف kept (وكدا → وكده; كانت and كداب untouched).
- `stripDiacritics(text)`, `stripTatweel(text)`,
  `normalizeDigits(text, 'western' | 'arabic')`
- `EGYPTIAN_VARIANTS` — the frozen variant → canonical map, if you want to
  inspect or extend it in your own code.

## Design notes & limits

- **Spelling, not translation.** The variant map folds common Egyptian
  spellings to one canonical form; it does not rewrite grammar or convert
  between dialect and MSA. Ambiguous words are deliberately excluded
  (قوي "strong" is not folded to أوي "very").
- **Canonical forms keep hamzas** (إزاي, عايزة, إمتى) so TTS output reads
  naturally; search folding then normalizes them consistently. Output is
  idempotent: `normalize(normalize(x)) === normalize(x)`.
- **Numbers** are capped at 999,999 (and 999,999.99 جنيه) — enough for
  prices, counts and most TTS text; larger numbers are left as digits by
  `expandNumbers` rather than guessed.
- Feminine number agreement (تلات كتب vs تلاتة كتب) is context-dependent and
  out of scope; `numberToWords` returns the standalone masculine/default form,
  with the قروش forms (تلات قروش) handled inside `moneyToWords`.

## Development

```sh
npm test        # node:test suite (36 tests)
npm run example # run all examples
```

Zero dependencies, including for development — tests use the built-in
`node:test` runner.

---

<div dir="rtl" lang="ar">

# بالعربي

مكتبة جافاسكريبت صغيرة **بدون أي اعتماديات** لتطبيع النص العربي المصري
(العامية المصرية) لأغراض **البحث** و**تحويل النص إلى كلام (TTS)**.

البحث والنطق محتاجين تطبيع عكس بعض: البحث عايز يوحّد الإملاءات عشان
«إسلام» تلاقي «اسلام» و«كدا» تلاقي «كده»، أما النطق فمحتاج الهمزات والتاء
المربوطة والألف المقصورة لأنها بتأثر في النطق — لكن الأرقام لازم تتحول
لكلمات منطوقة. المكتبة بتعمل الاتنين، وكل خطوة قابلة للتشغيل والإيقاف لوحدها.

## أهم الإمكانيات

- توحيد الألفات (آ أ إ ٱ ← ا)، والألف المقصورة (ى ← ي)، والتاء المربوطة (ة ← ه أو ت أو تفضل زي ما هي)
- حذف التطويل (ـ) والتشكيل — كل واحدة اختيارية لوحدها
- توحيد إملاءات مصرية شائعة: كدا/كدة ← كده، علشان ← عشان، عاوز ← عايز، ازاي ← إزاي، دلوقت ← دلوقتي، برضو ← برضه، لسا ← لسه
- مفاتيح بحث: حذف علامات الترقيم، توحيد الهمزات (مسؤول ← مسوول)، وحذف «ال» التعريف اختياريًا (الكتاب ← كتاب)
- تحويل الأرقام لكلمات بالمصري من 0 لـ 999,999: ‏21 ← واحد وعشرين، ‏115 ← مية وخمستاشر، ‏2000 ← ألفين
- تحويل الفلوس لكلمات: ‏12.50 ← اتناشر جنيه وخمسين قرش
- تجهيز النص للنطق: توحيد الإملاءات ونطق الأرقام والفلوس والنسب المئوية مع الحفاظ على الهمزات وة وى
- تحويل الأرقام ٠١٢٣ ↔ 0123، والناتج ثابت لو طبّعته مرتين

## أمثلة

```js
import { normalize, searchKey, normalizeForTTS, moneyToWords }
  from 'egyptian-arabic-normalizer';

normalize('إسلام أحمد في المدرسة على البحر');
// 'اسلام احمد في المدرسه علي البحر'

searchKey('عاوز ٥ كتب كدا'); // 'عايز 5 كتب كده'

normalizeForTTS('عاوز ٥ كتب بسعر 12.50 جنيه علشان المدرسة');
// 'عايز خمسة كتب بسعر اتناشر جنيه وخمسين قرش عشان المدرسة'

moneyToWords(0.25); // 'خمسة وعشرين قرش'
```

## ملحوظات

- دي مكتبة **توحيد إملاء** مش ترجمة لهجات: مش بتعيد صياغة الجمل ولا بتحوّل
  بين العامية والفصحى، والكلمات الملتبسة (زي «قوي» بمعنى شديد) مش بتتلمس.
- الصيغ الموحّدة بتحتفظ بالهمزات (إزاي، عايزة، إمتى) عشان النطق يبقى طبيعي،
  وتطبيع البحث بيوحّدها بعد كده بشكل متسق.
- الأرقام لحد 999,999 (والفلوس لحد 999,999.99 جنيه)؛ اللي أكبر من كده
  بيفضل أرقام زي ما هو بدل ما نخمّن.

</div>

## License

MIT © Islam Shaaban — see [LICENSE](LICENSE).
