export interface NormalizeOptions {
  /** Fold آ أ إ ٱ to ا. Default: true */
  alef?: boolean;
  /** Fold alef maqsura ى to ي. Default: true */
  ya?: boolean | 'ya';
  /** ة → ه ('ha'), ة → ت ('ta'), or leave it ('keep'). Default: 'ha' */
  taMarbuta?: 'ha' | 'ta' | 'keep' | boolean;
  /** Fold ؤ → و, ئ → ي, drop standalone ء. Default: false */
  hamza?: boolean;
  /** Strip tashkeel. Default: true */
  diacritics?: boolean;
  /** Strip tatweel/kashida (ـ). Default: true */
  tatweel?: boolean;
  /** Fold Egyptian spelling variants (كدا → كده). Default: false */
  egyptianWords?: boolean;
  /** Digit conversion. Default: 'western' */
  digits?: 'western' | 'arabic' | 'keep';
  /** Spell numbers out in Egyptian words. Default: false */
  expandNumbers?: boolean;
  /** Punctuation handling. Default: 'keep' */
  punctuation?: 'keep' | 'strip' | 'space';
  /** Lowercase Latin letters. Default: false */
  lowercase?: boolean;
  /** Collapse whitespace runs and trim. Default: true */
  collapseWhitespace?: boolean;
}

export interface SearchKeyOptions extends NormalizeOptions {
  /** Strip leading ال from words of 5+ letters (الكتاب → كتاب). Default: false */
  removeDefiniteArticle?: boolean;
}

export declare const EGYPTIAN_VARIANTS: Readonly<Record<string, string>>;

export declare function normalize(text: string, options?: NormalizeOptions): string;
export declare function searchKey(text: string, options?: SearchKeyOptions): string;
export declare const normalizeForSearch: typeof searchKey;
export declare function normalizeForTTS(text: string, options?: NormalizeOptions): string;

/** Spell an integer (0–999999) the Egyptian way: 21 → واحد وعشرين. */
export declare function numberToWords(n: number): string;

/** Spell an amount of Egyptian money (جنيه/قرش). */
export declare function moneyToWords(
  amount: number | string | { pounds?: number; piastres?: number },
  piastres?: number,
): string;

/** Replace digits with Egyptian spoken words (money, %, decimals, integers). */
export declare function expandNumbers(text: string): string;

export declare function applyEgyptianVariants(text: string): string;
export declare function stripDiacritics(text: string): string;
export declare function stripTatweel(text: string): string;
export declare function normalizeDigits(text: string, to?: 'western' | 'arabic'): string;

declare const _default: {
  normalize: typeof normalize;
  searchKey: typeof searchKey;
  normalizeForSearch: typeof normalizeForSearch;
  normalizeForTTS: typeof normalizeForTTS;
  numberToWords: typeof numberToWords;
  moneyToWords: typeof moneyToWords;
  expandNumbers: typeof expandNumbers;
  applyEgyptianVariants: typeof applyEgyptianVariants;
  stripDiacritics: typeof stripDiacritics;
  stripTatweel: typeof stripTatweel;
  normalizeDigits: typeof normalizeDigits;
  EGYPTIAN_VARIANTS: typeof EGYPTIAN_VARIANTS;
};
export default _default;
