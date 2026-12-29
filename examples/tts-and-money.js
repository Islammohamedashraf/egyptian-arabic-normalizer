// TTS preparation + Egyptian number/money words.
// Run: node examples/tts-and-money.js
import { normalizeForTTS, numberToWords, moneyToWords } from '../src/index.js';

// Variants canonicalized, numbers spoken, hamzas/ة/ى preserved:
console.log(normalizeForTTS('عاوز ٥ كتب بسعر 12.50 جنيه علشان المدرسة'));
// عايز خمسة كتب بسعر اتناشر جنيه وخمسين قرش عشان المدرسة

console.log(normalizeForTTS('خصم 50% النهاردة بس، والطول 3.14 متر'));
// خصم خمسين في المية النهاردة بس، والطول تلاتة فاصلة أربعتاشر متر

for (const n of [0, 1, 2, 11, 21, 100, 115, 1000, 2000, 1234, 999999]) {
  console.log(n, '→', numberToWords(n));
}
// 0 → صفر
// 1 → واحد
// 2 → اتنين
// 11 → حداشر
// 21 → واحد وعشرين
// 100 → مية
// 115 → مية وخمستاشر
// 1000 → ألف
// 2000 → ألفين
// 1234 → ألف وميتين وأربعة وتلاتين
// 999999 → تسعمية وتسعة وتسعين ألف وتسعمية وتسعة وتسعين

for (const amount of [0, 1, 2, 3, 0.01, 0.02, 0.05, 0.25, 12.5, 100]) {
  console.log(amount, '→', moneyToWords(amount));
}
// 0 → صفر جنيه
// 1 → جنيه واحد
// 2 → جنيهين
// 3 → تلاتة جنيه
// 0.01 → قرش واحد
// 0.02 → قرشين
// 0.05 → خمس قروش
// 0.25 → خمسة وعشرين قرش
// 12.5 → اتناشر جنيه وخمسين قرش
// 100 → مية جنيه

console.log(moneyToWords({ pounds: 2, piastres: 50 })); // جنيهين وخمسين قرش
console.log(moneyToWords('١٢.٥٠')); // اتناشر جنيه وخمسين قرش
