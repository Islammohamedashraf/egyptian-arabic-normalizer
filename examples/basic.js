// Basic normalization: search-friendly folding by default, every step optional.
// Run: node examples/basic.js
import { normalize, stripDiacritics, normalizeDigits } from '../src/index.js';

console.log(normalize('إسلام أحمد في المدرسة على البحر'));
// اسلام احمد في المدرسه علي البحر

console.log(normalize('السَّلَامُ عَلَيْكُمْ ورحمة الله'));
// السلام عليكم ورحمه الله

console.log(normalize('جمـــيل أوي', { egyptianWords: true }));
// جميل اوي

// Keep pronunciation cues, only strip tatweel:
console.log(normalize('إسلام في المدرسة', { alef: false, taMarbuta: 'keep' }));
// إسلام في المدرسة

// ة → ت instead of ه:
console.log(normalize('مدرسة كبيرة', { taMarbuta: 'ta' }));
// مدرست كبيرت

console.log(stripDiacritics('كِتَابٌ جَدِيدٌ')); // كتاب جديد
console.log(normalizeDigits('عندي ٥ كتب')); // عندي 5 كتب
console.log(normalizeDigits('عندي 5 كتب', 'arabic')); // عندي ٥ كتب
