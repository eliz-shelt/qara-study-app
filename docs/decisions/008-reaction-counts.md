# 008 — Reaction counts without identity

## Context

`plan.md` 5.6 exposed reaction counts through a view (`fixes.md` step 19, finding S5):

- A plain view runs with its owner's privileges and bypasses RLS, so counts for every study would reach any signed-in user.
- With `security_invoker = true`, RLS hides other users' rows, so each member's counts would include only their own reactions.

`plan.md` 5.7 also forbade showing "you," but a member must see their own choice to change or clear it.

## Options

1. **Chosen:** a security-definer function returns counts after checking membership. The only SELECT policy on `reactions` returns the caller's own rows.
2. A `security_invoker` view. Rejected: counts would be wrong for everyone.
3. A plain view. Rejected: counts leak across studies.

## Decision

- No view over `reactions`.
- `reaction_counts(session_id)` is `stable security definer` with `set search_path = ''`. It raises unless the caller is a member of the session's study and the session is published. It returns only `verse_ref`, `type`, and `count`, for verses the session covers. It never returns `user_id`.
- One SELECT policy: `user_id = (select auth.uid())`. The UI reads the caller's own rows to highlight their choice.
- UI copy may highlight the caller's own selection. It never combines that with others, as in "you and 3 others."

## Consequences

- `plan.md` 5.6 tests that a non-member gets nothing from `reaction_counts`, that `select * from reactions` returns only the caller's rows, and that the function's result has no `user_id` column.
- The facilitation summary (`plan.md` 7.1) reads totals from the same kind of function, never from reaction rows.
- **Accepted risk.** In a very small study, a member who watches counts change, or knows who was online when a count rose, may guess who reacted. P0 does not mitigate this: there is no delay, batching, or minimum group size before counts appear. Reactions stay anonymous in every query, export, and summary; the residual risk is inference from timing and small numbers.
