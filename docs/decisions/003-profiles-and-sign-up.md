# 003 — Profiles and sign-up

## Context

`plan.md` 2.1 granted "user reads/updates own row only" on a single `profiles` table (`fixes.md` step 12, findings S2, S3, S4):

- A teen could update their own `birthdate` and become an adult. Anyone could clear or forge `social_contract_accepted_at`.
- Phase 5 shows display names to co-members (`spec.md` §11.1). Widening SELECT on the same table would expose minors' birthdates to every co-member.
- `plan.md` 2.2 created the Auth user and then the profile in two client calls. With email confirmation off, a failed profile insert left a live session with no profile or contract acceptance, and the email address was taken.

## Options

1. **Recommended:** split into `profiles` (`id`, `display_name`), readable by users who share a study, and `profile_private` (`birthdate`, `social_contract_accepted_at`), readable only by its owner.
2. One table, plus a security-definer view or RPC that returns only `id` and `display_name` to co-members.

## Decision

Option 1, chosen by Elizabeth on Oct 25, 2026. Each table has one simple read rule, so no future policy on `profiles` can expose a birthdate.

**Tables.** `plan.md` 2.1 proposes the full schema with the `database-schema.mdc` template. The direction:

| Table             | Columns                                                                     | Reads                                          | Client writes       |
| ----------------- | --------------------------------------------------------------------------- | ---------------------------------------------- | ------------------- |
| `profiles`        | `id` (PK, FK `auth.users`), `display_name`                                  | Owner in 2.1; users who share a study from 3.1 | `display_name` only |
| `profile_private` | `user_id` (PK, FK `auth.users`), `birthdate`, `social_contract_accepted_at` | Owner only                                     | None                |

- Both foreign keys to `auth.users` are `on delete cascade`. Step 20 confirms this.
- `display_name` is unique ignoring case, through a unique index on `lower(display_name)`. This avoids adding the `citext` extension.
- `display_name` is 3 to 30 ASCII letters, digits, underscores, or hyphens: `^[A-Za-z0-9_-]{3,30}$`. A table check enforces it, and the sign-up Zod schema in `plan.md` 2.2 uses the same pattern. Chosen by Elizabeth on Oct 28, 2026.
- Clients have no INSERT policy on either table. Column grants allow `update (display_name)` on `profiles` and nothing on `profile_private`. `birthdate` and `social_contract_accepted_at` never change after insert.

**Functions.**

- `is_display_name_available(name)`: security definer, callable by `anon` and `authenticated`, so the sign-up form can check a name before an account exists. It reveals only whether a name is taken. Display names are visible to co-members anyway.
- `is_adult(user_id)` and `is_teen(user_id)`: `stable security definer` in the `private` schema. They are the only way policies and RPCs read age. Step 13 fixes the calendar zone.

**Atomic sign-up.**

1. The client calls `supabase.auth.signUp` with `options.data` holding `display_name`, `birthdate`, and `accepted_social_contract`.
2. An `after insert on auth.users` trigger function, `private.handle_new_user()`, validates that the birthdate parses, the user is 13 or older, the contract is accepted, and the name is available.
3. The trigger inserts the `profiles` row and the `profile_private` row, setting `social_contract_accepted_at = now()`. The client never sends a timestamp.
4. On any failure the trigger raises. Postgres rolls back the Auth insert, so no user exists and the email stays free.

The trigger is the only code that reads `user_metadata`. Users can edit their own metadata after sign-up, so nothing else may trust it.

## Consequences

- `plan.md` 2.1 and 2.2 are rewritten to match. `ARCHITECTURE.md` §6.1 describes the two tables and the trigger.
- Supabase Auth reports any trigger failure to the client as a generic "Database error saving new user." The client therefore validates first, with the same rules, to show useful messages: Zod for age and contract, and `is_display_name_available` for the name. The trigger stays the authority. If two people claim a name at the same moment, the loser sees a generic error and retries.
- The sign-up `user_metadata` copy of `birthdate` stays in `auth.users` and the user's own JWT. Only the user and the service role can see it, and no code reads it after the trigger.
- `tests.create_user` in `supabase/seed.sql` must pass valid sign-up metadata once the trigger exists. `plan.md` 2.1 extends it.
- The co-member display-name policy on `profiles` arrives in `plan.md` 3.1, once `study_members` and `is_study_member` exist.
- School version (`fixes.md` step 12): the `needsProfile` session-gate state and finish-profile screen are deferred. Because the trigger is atomic, a new user cannot have a session without a profile. Step 31 lists this under `plan.md` **Parked**.
