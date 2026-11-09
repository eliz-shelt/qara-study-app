# 006 — Verse identity and the ESV cache

Verse numbers in this record stay in force. [Decision 014](014-web-then-esv.md) replaces the `esv_verses` table with `scripture_verses` and seeds the World English Bible until the ESV API key exists.

## Context

`plan.md` 4.1 keyed `verse_cache` by `passage_id` (`fixes.md` step 17, finding D1):

- A verse in two sessions was stored twice, so the table was not normalized.
- Crossway's cap (at most 500 verses, and less than half of any book) applies to everything the app stores. 4.2 checked only each request.
- `spec.md` §8.1 lets leaders edit the passages of a published session and requires interactions on removed verses to appear as "unanchored." Anchors that point at passage-owned cache rows would be deleted with the passage.

## Options

Passage shape:

1. **Recommended:** a passage stays within one chapter (`book`, `chapter`, `verse_start`, `verse_end`).
2. A passage may cross chapters within one book.

Editing the passages of a published session (`spec.md` §8.1, not in the §13 acceptance loop):

1. Defer it. Passages lock at publish; resources stay editable.
2. Keep it, with the "unanchored" list.

Versification data, once passages may cross chapters:

1. **Recommended:** include per-chapter verse counts, so refs and range sizes are checked before any ESV call.
2. Book totals only; count verses in the ESV response and refuse to cache when over the cap.

## Decision

Chosen by Elizabeth on Oct 25, 2026: passages may cross chapters within one book (option 2), editing published passages is kept (option 2), and versification includes per-chapter verse counts (option 1).

**Verse identity.** A `verse_ref` is an integer `BBCCCVVV`: book number in Protestant canon order, chapter, verse. John 1:1 = `43001001`. Inside a book, integer order is reading order, so "verse is in passage" is `start_ref <= verse_ref <= end_ref`, including across chapter breaks.

**Versification module.** `supabase/functions/_shared/bible/` holds the 66 books with per-chapter verse counts and pure encode, decode, validate, and count functions. It lives under `supabase/functions/` because Edge Functions deploy only that directory. `src/lib/bible/index.ts` re-exports it for the app. Counts follow ESV versification and are spot-checked against the ESV API.

**Tables.** `plan.md` 4.1 proposes the full schema with the `database-schema.mdc` template. The direction:

| Table        | Columns                                                 | Notes                                                              |
| ------------ | ------------------------------------------------------- | ------------------------------------------------------------------ |
| `esv_verses` | `verse_ref` (PK), `text`, `fetched_at`                  | One row per verse for the whole app. No client read policy.        |
| `passages`   | `id`, `session_id`, `start_ref`, `end_ref`, `sort`      | CHECK: same book, `start_ref <= end_ref`. May cross chapters.      |
| Interactions | `session_id`, `verse_ref` (plus offsets for text spans) | Anchors never reference `passages` or `esv_verses` by foreign key. |

**Reading verses.** Members read verse text only through `session_verses(session_id)`, a security-definer function that checks membership and draft visibility and returns the verses the session's passages cover.

**Writing verses.** `fetch-passage` checks the request and the global cap with the versification module, calls ESV, and then, with the service role, calls `add_passage_with_verses`, which upserts `esv_verses` and inserts the passage in one transaction. It refuses a fetch that would exceed the cap. It does not evict (school version, `fixes.md` step 17).

**Unanchored interactions.** An interaction is unanchored when no passage of its session covers its `verse_ref` (for a text span, its start or end ref). Nothing is deleted when a passage is removed. If a leader restores the range, the interaction is anchored again.

## Consequences

- `plan.md` 4.0 adds the versification module. 4.1 creates `esv_verses`, range-based `passages`, and `session_verses`. 4.2 enforces the global cap.
- Phase 5 anchors store `session_id` plus `verse_ref`. 5.2 and 5.5 show an "Unanchored" list. Reactions on uncovered verses are kept but not shown, and count again if the verse returns.
- Verses of a removed passage stay in `esv_verses` and count toward the 500-verse cap, because the function does not evict. If the cap is reached in practice, add eviction of verses no passage covers. It is a single `delete`, deferred for the school version.
- A passage cannot span two books. A session that needs two books uses two passages.
