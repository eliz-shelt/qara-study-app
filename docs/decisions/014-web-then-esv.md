# 014 — World English Bible now, ESV later

## Context

Crossway has not approved the ESV API key, so `plan.md` 4.2 cannot call the ESV API. The school build still needs Scripture text: leaders attach passages, and members read them. A comment stores character offsets into one wording. A session that later swapped in different words would highlight the wrong characters.

Verse numbers stay the ones in [decision 006](006-verse-identity.md). The World English Bible Classic is public domain. It uses those verse numbers except at three chapter endings.

## Options

1. **Recommended:** Seed the World English Bible. A session has one translation. Verse text is stored per translation, so ESV can be added for new sessions when the key arrives. WEB sessions stay on the World English Bible.
2. Wait for the ESV key. Session authoring stays blocked.
3. Store the World English Bible in the ESV cache and overwrite it later. Existing highlights would point at the wrong characters.

## Decision

Option 1, chosen by Elizabeth on Nov 8, 2026.

- `sessions.translation` is `web` or `esv`, default `web`. The client sets it on insert. Nothing updates it afterward.
- `scripture_verses` replaces `esv_verses`. One row is one verse of one translation. Primary key (`translation`, `verse_ref`). Clients have no policies on it. `session_verses` joins the session's translation.
- The seed is the World English Bible Classic from [eBible.org](https://ebible.org/Scriptures/details.php?id=eng-web), loaded from the helloao `eng_web` complete text. A paragraph or line break is stored at the end of the preceding verse. The reader joins the verses and trims the passage once, so that break appears only when the passage also includes the next verse. A break inside a verse stays with that verse.
- Romans 14:24–26 is stored as Romans 16:25–27. The source's footnote says the Textus Receptus numbers that doxology as 16:25–27. 3 John 14 is split at its paragraph break into 3 John 14 and 3 John 15.
- The Classic edition has no text for Luke 17:36, Acts 8:37, Acts 15:34, or Acts 24:7. A passage that covers one of those verses is saved, and `session_footnotes` returns "Some translations include Luke 17:36." (using that verse's citation). A range missing any other verse is still rejected.
- `add_passage(session_id, start_ref, end_ref)` inserts a passage for a leader of a `web` session. An `esv` session gets `translation_unavailable` until `plan.md` 4.5.
- The 500-verse and half-book caps apply only to rows with `translation = 'esv'`. The World English Bible is stored in full.
- The reader notice for a WEB session is: "Scripture quotations are from the World English Bible. Public domain."

## Consequences

- `plan.md` 4.2 seeds the text and adds `add_passage`. 4.3 and 4.4 use it. 4.5 adds ESV and is skipped until Elizabeth has the API key.
- `fixes.md` step 30 stays gated on that key and feeds 4.5.
- Decision 006 still owns verse numbers and unanchored interactions. `scripture_verses` replaces the `esv_verses` table described there.
- Anchors are offsets into the session's translation. A new session can choose ESV once 4.5 exists. A WEB session is not switched to ESV.
