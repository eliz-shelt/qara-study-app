# 007 — Posts model and replies

## Context

`plan.md` 5.3 said replies "belong to a comment (and later a question)," 5.8 let reports target either, and 6.1 already assumed one `{interaction_id}` (`fixes.md` step 18, finding D2). Comments and questions differ only by visibility. Two tables would force replies, reports, and voice paths to point at "either of two tables," which no foreign key can enforce.

## Options

1. **Recommended:** one `posts` table with `kind` (`comment` | `question`) and `visibility` (`public` | `private`), plus a CHECK that comments are public. `replies.post_id` and `reports.post_id` are plain foreign keys.
2. Separate `comments` and `questions` tables. `replies` and `reports` carry two nullable foreign keys with a CHECK that exactly one is set. This doubles policies and tests.

## Decision

Option 1, chosen by Elizabeth on Oct 25, 2026. On Nov 9, 2026, she replaced the `visibility` text column with a boolean `is_public` (default true).

| Table     | Key columns                                                                                         | Notes                                        |
| --------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `posts`   | `id`, `session_id`, `author_id`, `kind`, `is_public`, `body`, `audio_path`, anchor refs and offsets | CHECK: `kind = 'comment'` implies `is_public` |
| `replies` | `id`, `post_id`, `parent_reply_id`, `author_id`, `body`, `audio_path`, `deleted_at` | May nest under another reply on the same post. Visibility comes from the post. |
| `reports` | `id`, `post_id`, `reporter_id`, `reason`                                                             | Public posts only. Leaders of the study read them.        |

- **Visibility.** `private.can_read_post(post_id)` decides who reads a post: members for public posts; the asker and the study's leaders for private questions. Replies, voice objects, and reports reuse it, so a reply to a private question is as private as the question.
- **Public to private.** A `before update` trigger on `posts` raises when `is_public` changes from true to false. RLS `WITH CHECK` sees only the new row, so it cannot enforce this. Private to public is allowed.
- **Voice paths.** Objects live at `{study_id}/{session_id}/{post_or_reply_id}.{ext}`. A trigger rejects an insert whose id already names a post or reply, so one id segment names exactly one row.
- **Voice order.** On Nov 12, 2026, Elizabeth chose client-chosen ids for voice. The client generates the row's UUID and inserts `id` and `audio_path` together, so a voice-only row satisfies the "text or voice" check. RLS requires `audio_path` to be exactly the row's own path and the author to be an adult. The client then uploads the object; if the upload fails, it deletes the row.
- **Authors.** `author_id` is nullable with `on delete set null` ([decision 009](009-deletion-semantics.md)). The UI shows "Former member" for a null author. A tombstone shows no name.
- **Nesting.** On Nov 9, 2026, Elizabeth allowed replies to nest. `parent_reply_id` references another reply on the same post. The thread stays on the post's anchor.
- **Deleted threads.** On Nov 9, 2026, Elizabeth chose a tombstone when a post or reply that still has replies is deleted. `deleted_at` is set, and `author_id`, `body`, and `audio_path` are cleared. The reader shows "This comment has been deleted" in italics and no username. A post or reply with nothing under it is removed. Deleting a session or study still cascades.

## Consequences

- `plan.md` 5.1 creates `posts` with comment policies. 5.3 adds `replies`. 5.4 adds the private-question rule and the trigger. 5.8 adds `reports`. 6.1 matches voice objects to posts and replies.
- Facilitation (7.1) counts comments and questions by filtering one table on `kind`.
- Adding a third kind later means a new `kind` value and its policy, not a new table.
