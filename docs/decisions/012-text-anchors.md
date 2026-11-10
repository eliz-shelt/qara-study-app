# 012 — Text anchors

## Context

`plan.md` 5.2 lets a member comment on a span of verse text. The anchor is `{ startRef, startOffset, endRef, endOffset }`: verse refs (decision 006) and character offsets into each verse's plain text, with `endOffset` exclusive. React Native `<Text selectable>` lets people copy text, but iOS and Android do not report the selected range to the app (`fixes.md` step 28, finding S8).

The spike on branch `spike/text-anchors` rendered John 1:1–5 (World English Bible) three ways. Elizabeth tested each on web and iOS Expo Go on Oct 30, 2026. Android was not tested.

| Option                                                                    | Web   | iOS Expo Go                 |
| ------------------------------------------------------------------------- | ----- | --------------------------- |
| A. Tap a start word, then an end word                                     | Works | Works                       |
| B. Long-press `<Text selectable>` (control)                               | Works | No anchor; app gets no range |
| C. Read-only multiline `TextInput` with `onSelectionChange`               | Works | Long-press and drag fail    |

## Options

1. **Recommended:** tap a start word, then an end word, on every platform.
2. Native drag selection on web and word taps on native. Two interactions to build, test, and explain.
3. A native selection module. Needs a library or a development build, and Expo Go cannot load it.

## Decision

Option 1, the only interaction that works on both tested platforms.

- **Words.** A verse splits into word tokens: runs of non-whitespace characters. Punctuation stays with its word, so `Word,` is one token.
- **Taps.** The first tap selects that word. Tapping it again clears the selection. A tap on a different word sets the end of the span. A tap after a finished span starts a new one. Words tapped in reverse order are put in reading order.
- **Anchor.** `startOffset` is the start of the first word. `endOffset` is the end of the last word. A span may cross verses within the passages shown.
- **Highlight.** A word is highlighted when it lies wholly inside the anchor.
- **Code.** The spike's pure model, `src/features/interaction/model/text-anchor.ts` (`tokenizeVerse`, `selectTappedWord`, `anchorFromTapSelection`, `isTokenInAnchor`, `anchorText`), and its tests may be copied from the spike branch in `plan.md` 5.2. Drop the joined-range helpers, which only option C used.
- **Libraries.** None.

## Consequences

- `plan.md` 5.1 stores anchors at word boundaries, but its CHECKs stay character-based, so a later finer-grained interaction needs no migration.
- `plan.md` 5.2 builds the tap interaction and verifies it on web and Expo Go.
- Every word in the reader is pressable. Each needs an accessible role, so screen readers can select spans the same way.
- Android is untested. Verify the tap interaction on Android before an evaluator uses it.
