// Search keys: index documents and queries with searchKey() so spelling
// differences (إسلام/اسلام, كدا/كده, مدرسة/مدرسه, ٥/5) stop mattering.
// Run: node examples/search.js
import { searchKey } from '../src/index.js';

const documents = [
  'إسلام راح المدرسة بدري',
  'عاوز أشتري ٥ كتب كده على طول',
  'المسؤول عن المشروع وصل',
  'إزاي أروح المحطة؟',
];

// Build a tiny index: search key -> document
// removeDefiniteArticle: الكتاب/كتاب and المسؤول/مسوول also collide.
const index = documents.map((doc) => ({
  doc,
  key: searchKey(doc, { removeDefiniteArticle: true }),
}));
console.log(index.map((entry) => entry.key));
// [
//   'اسلام راح مدرسه بدري',
//   'عايز اشتري 5 كتب كده علي طول',
//   'مسوول عن مشروع وصل',
//   'ازاي اروح محطه'
// ]

function search(query) {
  const tokens = searchKey(query, { removeDefiniteArticle: true }).split(' ');
  return index
    .filter((entry) => tokens.every((token) => entry.key.split(' ').includes(token)))
    .map((entry) => entry.doc);
}

console.log(search('اسلام المدرسه')); // ['إسلام راح المدرسة بدري']
console.log(search('عايز 5 كتب كدا')); // ['عاوز أشتري ٥ كتب كده على طول']
console.log(search('مسوول')); // ['المسؤول عن المشروع وصل']
console.log(search('ازاي المحطه')); // ['إزاي أروح المحطة؟']

console.log(searchKey('الكتاب في الشمس', { removeDefiniteArticle: true }));
// كتاب في شمس
