# Contributing

Thanks for helping improve Egyptian Arabic text normalization!

## Ground rules

- **Zero dependencies** — runtime and dev. Tests use the built-in `node:test`
  runner; please don't add packages.
- **Spelling, not translation.** The variant map folds common Egyptian
  spellings to one canonical form. It does not rewrite grammar, convert
  dialect ↔ MSA, or fold ambiguous words (قوي "strong" must not become
  أوي "very"). If a proposed variant could corrupt a real word
  (كانت، بدا، كداب), it needs a test proving it doesn't.
- **Idempotence is an invariant:** `normalize(normalize(x)) === normalize(x)`
  (same for `searchKey` and `normalizeForTTS`). New variant entries usually
  need their normalized spelling added as a key too — see how `عايزه` maps
  back to canonical `عايزة`.
- **Canonical forms keep hamzas/ة/ى** (إزاي، عايزة، إمتى) so TTS output reads
  naturally; search folding handles the rest.

## Adding an Egyptian variant

1. Add the entry to `EGYPTIAN_VARIANTS` in `src/index.js`, grouped with its
   family and a short comment.
2. Add the already-normalized spelling as a key if it differs
   (e.g. both `عاوزة` and `عايزه` → `عايزة`).
3. Add a test in `test/normalizer.test.js`, including a whole-word safety
   case if the variant is a substring of a common word.

## Adding number/money forms

Egyptian spoken forms vary by region and register. If you propose a change
(e.g. تلتمية vs تلاتمية), open an issue with examples of real usage first —
consistency of the existing forms matters more than any single spelling.

## Running tests

```sh
npm test
npm run example
```

Node ≥ 18. Please make sure both pass before opening a pull request, and
update the README (English and Arabic sections) when behavior changes.
