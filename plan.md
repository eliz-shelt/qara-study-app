# plan.md

Executable build list for agents. Product rules: [`spec.md`](spec.md). Stack: [`ARCHITECTURE.md`](ARCHITECTURE.md). Phase intent: [`IMPLEMENTATION.md`](IMPLEMENTATION.md). Your operator loop: [`strategy.md`](strategy.md). If those docs disagree with this file on sequence, follow this file.

## Resume

1. Read this section and **Standing rules**.
2. Start at the first `- [ ]` step. Ignore later steps. `- [~]` means the step awaits Elizabeth's review; do not change it or start later work. `- [ ]` is the step to do.
3. Do only that step. Do not "while I'm here" extra work.
4. Run that step's **Verify**. If it fails, fix or stop and report. Do not mark it done.
5. Change that step's `- [ ]` to `- [~]`. Elizabeth changes `- [~]` to `- [x]` when she commits.
6. Stop. Summarize what changed and what the human should click or run.

If a step is marked **Human**, stop and ask. Do not invent credentials, API keys, or hosted projects.

## Standing rules

- Do not delete `spec.md`, `ARCHITECTURE.md`, `IMPLEMENTATION.md`, `plan.md`, or `README.md`.
- Do not add libraries unless the step names them.
- Do not start P2, P3, store submission, social login, push notifications, or extra Bible translations.
- Do not put secrets in git. Client env may include only the Supabase URL and anon key.
- Keep Node, npm, and JS CLIs in `.tools` and this repo's `node_modules`. Do not install them on the machine when the project env can hold them. Source `.tools/activate.sh` before npm or Expo commands.
- ESV and Resend keys live only in Supabase function secrets.
- UI is not a security boundary. RLS must enforce membership, private questions, drafts, and reaction anonymity.
- Prefer web + Expo Go for every Verify until a step says otherwise.
- UI must adapt to screen type, orientation, and zoom. Do not hardcode widths, heights, font pixel sizes, or a portrait/landscape lock.
- Extract a shared component only when a second screen needs the same UI.
- Follow SOLID. Keep code readable and easy to follow. Comment only when the why is not obvious.
- Handle errors in every method that can fail. Do not swallow failures.
- Normalize every database table. If normalizing would add undue complexity, stop and ask permission with an explanation. Do not invent or migrate a schema until Elizabeth approves it.
- Before marking a step done, review the diff: drop needless complexity and duplication.
- Major functionality must be unit-testable and must include unit tests in the same step (from 0.5 on). Put domain rules in `src/lib` or feature model modules, not inside screens.
- Checkboxes in this file are the source of progress. Keep them accurate.

## Locked decisions

| Topic          | Decision                                                                             |
| -------------- | ------------------------------------------------------------------------------------ |
| Age            | Store `birthdate`. Teen = 13–17 today. Adult = 18+ today. Under 13 rejected.         |
| Auth           | Email + password only. Unique `display_name`.                                        |
| Invite code    | 8-character `A-Z2-9` (no `O`, `0`, `I`, `1`).                                        |
| Session status | `draft` \| `published`. No archive.                                                  |
| Reactions      | `love` `sad` `angry` `confused` `curious`. One type per user per verse. Counts only. |
| Voice          | Adults only. Teens text only. No images.                                             |
| Scripture      | ESV API via Edge Function. Attribution on every Scripture screen.                    |

## Layout

```text
app/                      Expo Router screens
src/components/           shared UI only after a second use
src/features/             auth, studies, sessions, interaction, facilitate
src/lib/                  supabase client, age, validation
supabase/migrations/      one concern per migration
supabase/functions/       fetch-passage, send-invite
supabase/tests/           SQL RLS checks
```

## Test users

Create these during Phase 2. Reuse them in later Verifies.

| Account                    | Role                   |
| -------------------------- | ---------------------- |
| `adult.leader@example.com` | Adult, creates studies |
| `adult.member@example.com` | Adult, member only     |
| `teen.member@example.com`  | Teen, member only      |

Use one local password for all three. Do not commit it.

---

## Phase 0 — Scaffold

### 0.1 Expo app

- [x]
- Depends: none. Human: no
- Requirements: TypeScript, Expo Router. Repo root. Existing markdown stays.
- Do: initialize Expo in this repo without wiping docs. App name `qara`. Add a single signed-out placeholder screen.
- Do not: NativeWind, Supabase, extra tabs, or sample demo data.
- Verify:
  1. `npx tsc --noEmit` exits 0.
  2. `npx expo start --web` shows the placeholder.
- Done: web shows one placeholder screen. Docs still present.

### 0.2 NativeWind tokens

- [x]
- Depends: 0.1. Human: no
- Requirements: NativeWind per current Expo docs. Tokens for color, type, spacing. One `Button` primitive.
- Do: configure NativeWind for native + web. Style the placeholder with tokens and `Button`.
- Do not: a component library or extra screens.
- Verify:
  1. Web still starts.
  2. Placeholder uses `Button`. No raw hex scattered in the screen.
- Done: tokens and one button exist.

### 0.3 Supabase project

- [x]
- Depends: 0.2. Human: yes
- Requirements: one Free Supabase project. Email confirm **disabled** for development.
- Do (human): create the project. Put URL and anon key in `.env.local`. Add `.env*` to `.gitignore` except `.env.example`.
- Do (agent): add `.env.example` with empty `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
- Do not: a second Supabase project. Service-role key in the client.
- Verify:
  1. `.env.example` exists and is safe.
  2. Human confirms the project URL loads in the Supabase dashboard.
- Done: env pattern exists. Human has a project.

### 0.4 Client libraries

- [x]
- Depends: 0.3. Human: no (needs env values present)
- Requirements: `supabase-js`, TanStack Query, Zod.
- Do: add `src/lib/supabase.ts`. Wrap the app in QueryClientProvider. Read env at runtime and fail clearly if missing.
- Do not: Auth screens, database tables, or extra global stores.
- Verify:
  1. App starts with env set.
  2. App shows a clear error if env is missing (temporarily unset to check, then restore).
- Done: client can talk to Supabase. No product features yet.

### 0.5 Unit test runner

- [x]
- Depends: 0.4. Human: no
- Requirements: Jest (or Expo's default test runner) and one test for `src/lib/age.ts`.
- Do: add `isTeen`, `isAdult`, `isOldEnoughToJoin` (13+). Cover 12, 13, 17, 18.
- Do not: profile tables or UI.
- Verify: `npm test` passes those four cases.
- Done: age rules are tested and reusable.

---

## Phase 1 — Shell

### 1.1 Route stubs

- [x]
- Depends: 0.5. Human: no
- Requirements: routes from `ARCHITECTURE.md` §5.1. Stub body may say "Coming soon."
- Do: add `/`, `/sign-up`, `/join/[code]`, `/studies`, `/studies/[studyId]`, `/studies/[studyId]/sessions/[sessionId]`, `/studies/[studyId]/sessions/[sessionId]/facilitate`, `/practices`.
- Do not: real data, Auth redirects, or P2 practice content.
- Verify: each path renders on web without a crash.
- Done: the route tree exists and is empty.

### 1.2 Session gate

- [x]
- Depends: 1.1, 0.4. Human: no
- Requirements: no session → `/` or `/sign-up` or `/join/[code]` only. Session → `/studies` (even if empty).
- Do: subscribe to Supabase Auth. Redirect on session change.
- Do not: sign-up form fields beyond a temporary "not implemented" if 2.2 is not done. Do not create users here.
- Verify:
  1. Cold load with no session stays on a public route.
  2. Manually inserting a session in the client (or after Phase 2) sends the user to `/studies`.
- Done: navigation respects session presence.

---

## Phase 2 — Accounts

### 2.1 Profiles schema

- [ ]
- Depends: 1.2. Human: no
- Decision: [`docs/decisions/003-profiles-and-sign-up.md`](docs/decisions/003-profiles-and-sign-up.md). Follow `.cursor/rules/database-schema.mdc` and `.cursor/rules/supabase-rls.mdc`.
- Requirements:
  - `profiles` (`id` PK, FK `auth.users` `on delete cascade`; `display_name`). `display_name` is unique ignoring case through a unique index on `lower(display_name)`.
  - `profile_private` (`user_id` PK, FK `auth.users` `on delete cascade`; `birthdate`; `social_contract_accepted_at`).
  - RLS on both. In this step each user selects only their own row in each table. The co-member display-name policy on `profiles` arrives in 3.1, once memberships exist.
  - No client INSERT policy on either table. Column grants: `authenticated` may `update (display_name)` on `profiles`, and nothing on `profile_private`. The server sets `birthdate` and `social_contract_accepted_at` at insert, and they never change.
  - `is_display_name_available(name)`: security definer, executable by `anon` and `authenticated`, for the sign-up form.
  - `private.is_adult(user_id)` and `private.is_teen(user_id)`: `stable security definer`, `set search_path = ''`. Policies and RPCs read age only through these.
  - Atomic sign-up: an `after insert on auth.users` trigger runs `private.handle_new_user()`. It reads `display_name`, `birthdate`, and `accepted_social_contract` from `new.raw_user_meta_data`; validates the birthdate, 13+, contract acceptance, and name availability; inserts both rows with `social_contract_accepted_at = now()`; and raises on any failure so no Auth user is created. The trigger is the only code that reads `user_metadata`.
- Do:
  1. Propose the schema with the `database-schema.mdc` template and stop for approval.
  2. After approval, write one migration with `npm run db:new`.
  3. Extend `tests.create_user` in `supabase/seed.sql` to accept sign-up metadata, so tests create users through the trigger. Run `npx supabase db reset`.
  4. Add `supabase/tests/profiles.test.sql`.
- Do not: studies, a client INSERT path for profiles, whole-row UPDATE grants, or social login.
- Verify: `npm run check` passes, including `npm run test:db` with these tests:
  1. User A cannot read user B's `profile_private` row.
  2. User A cannot update their own `birthdate` or `social_contract_accepted_at`.
  3. User A can update their own `display_name` and cannot update B's.
  4. A display name that differs from an existing one only in case is rejected.
  5. The trigger rejects an under-13 birthdate and an unaccepted contract, and leaves no `auth.users` row.
  6. `is_adult` and `is_teen` return the right answer for a 15-year-old and a 25-year-old.
- Done: profiles exist, birthdates are private, and age cannot be edited.

### 2.2 Sign-up and Social Contract

- [ ]
- Depends: 2.1. Human: no
- Decision: [`docs/decisions/003-profiles-and-sign-up.md`](docs/decisions/003-profiles-and-sign-up.md).
- Requirements:
  - Fields: email, password, display name, birthdate, and a required checkbox accepting the fixed app Social Contract text from `spec.md` §7.5.
  - Sign-up is one call. The client calls `supabase.auth.signUp` with `options.data` holding `display_name`, `birthdate`, and `accepted_social_contract`. The 2.1 trigger creates both profile rows or rejects the sign-up. The client never inserts profile rows.
  - Supabase reports a trigger failure only as a generic database error. Before calling `signUp`, the client validates the same rules to show useful messages: a Zod schema in `src/features/auth/model/` for 13+ and contract acceptance, and `is_display_name_available` for the name. If `signUp` still fails, show a generic "Could not create account" message.
  - School version: no `needsProfile` gate state or finish-profile screen. The atomic trigger means a session never exists without a profile. Parked in `fixes.md` step 12.
- Do: `/sign-up` form, the Zod schema with unit tests, and the `signUp` call. Surface unique-name, under-13, and unaccepted-contract errors.
- Do not: study creation, OAuth, a skippable contract, or a separate profile insert.
- Verify:
  1. Under 13 is rejected.
  2. Unchecked contract is rejected.
  3. A valid adult creates a `profiles` row and a `profile_private` row with `social_contract_accepted_at` set.
  4. A duplicate display name, including one that differs only in case, is rejected.
  5. A failed sign-up leaves no Auth user: the same email can sign up afterward with valid data.
- Done: a real adult account can be created, atomically.

### 2.3 Sign-in and sign-out

- [ ]
- Depends: 2.2. Human: no
- Requirements: `/` signs in. Signed-in users can sign out. Session gate from 1.2 must work for real users.
- Do: sign-in form and a sign-out control on `/studies`.
- Do not: password-reset polish unless Auth blocks testing (then add a minimal reset).
- Verify: sign in → `/studies`. Sign out → public route. Refresh keeps the session.
- Done: session lifecycle works.

### 2.4 Fixture accounts

- [ ]
- Depends: 2.3. Human: yes (create the three users in the UI)
- Requirements: the three Test users exist with correct adult/teen birthdates.
- Do (agent): show birthdates to use (teen 15, adults 25+). Do (human): register them.
- Verify: three `profiles` rows. `isTeen` true only for the teen.
- Done: fixtures ready for every later Verify.

---

## Phase 3 — Studies and invites

### 3.1 Studies schema

- [ ]
- Depends: 2.4. Human: no
- Decision: [`docs/decisions/005-membership-and-invites.md`](docs/decisions/005-membership-and-invites.md). Follow `.cursor/rules/database-schema.mdc` and `.cursor/rules/supabase-rls.mdc`.
- Requirements:
  - `studies` (`id`, `name`, optional `description`, optional `social_contract`, `created_by` FK `auth.users`, `created_at`). No invite code column. `fixes.md` step 20 sets `on delete` for `created_by`.
  - `study_members` (`study_id` FK `studies` `on delete cascade`, `user_id` FK `auth.users`, `role` `leader` \| `member`, nullable `contract_acknowledged_at`, `joined_at`). Primary key (`study_id`, `user_id`). Index on `user_id`.
  - `invites` (`id`, `study_id` FK `studies` `on delete cascade`, `code` unique, nullable `email`, `created_by`, `created_at`, nullable `expires_at`, nullable `revoked_at`). `private.generate_invite_code()` creates codes in the Locked-decisions format. A row with `email` null is the study's shared invite; a partial unique index allows one unrevoked shared invite per study. Index on `study_id`.
  - `study_removals` (`study_id` FK `studies` `on delete cascade`, `user_id`, `removed_by`, `removed_at`). Primary key (`study_id`, `user_id`).
  - `private.is_study_member(study_id)`, `private.is_study_leader(study_id)`, and `private.shares_study_with(user_id)`: `stable security definer`, `set search_path = ''`. Policies call these and never query `study_members` directly.
  - RLS SELECT: members read `studies` and `study_members` for their studies. Leaders read `invites` and `study_removals` for their studies. `profiles` gains the co-member display-name policy, `private.shares_study_with(id)` (decision 003).
  - No client INSERT, UPDATE, or DELETE policy or grant on `studies`, `study_members`, `invites`, or `study_removals`. Membership and roles change only through security-definer RPCs.
  - `create_study(name, description, social_contract)`: security definer. Requires `private.is_adult((select auth.uid()))`. Inserts the study with `created_by` set to the caller, a `leader` row for the caller, and the shared invite. Returns the study id.
  - Every RPC that writes `role = 'leader'` checks `private.is_adult` for that user, so teens never lead.
- Do:
  1. Propose the schema with the `database-schema.mdc` template and stop for approval.
  2. After approval, write one migration with `npm run db:new`.
  3. Add `supabase/tests/studies.test.sql`.
  4. Add `supabase/tests/age.test.sql`, which runs every case in `tests/fixtures/age-cases.json` against `private.age_on(birthdate, on_date)` and checks `is_adult` and `is_teen` thresholds (13 and 18, UTC calendar date; decision 004). A small script that converts the fixture to SQL is acceptable.
- Do not: join, role, removal, or leave RPCs (3.3 and 3.4). Sessions, email, or UI.
- Verify: `npm run check` passes, including `npm run test:db` with these tests:
  1. A teen's `create_study` fails. An adult's creates the study, a `leader` row for the adult, and one shared invite.
  2. A non-member cannot read the study, its members, or its invites.
  3. An authenticated user cannot insert, update, or delete `study_members` rows directly, including a `leader` row for themselves.
  4. A member who is not a leader cannot read `invites` or `study_removals`.
  5. Users who share a study read each other's display names. A user who shares no study cannot.
  6. Every age fixture case passes against `private.age_on`.
- Done: membership is enforceable without UI, and no client can write it.

### 3.2 Create and list studies

- [ ]
- Depends: 3.1. Human: no
- Requirements: adult creates a study and becomes leader. Teen UI hides or rejects create. `/studies` lists memberships. `/studies/[studyId]` shows name, description, role.
- Do: create form that calls `create_study`, and the list. The server generates the shared invite code; the user never types it.
- Do not: join flow or email.
- Verify:
  1. Leader fixture creates "Test Study."
  2. Teen create fails (UI and RLS).
  3. Member fixture sees no studies yet.
- Done: an adult can create and open a study.

### 3.3 Join by code and link

- [ ]
- Depends: 3.2. Human: no
- Decision: [`docs/decisions/005-membership-and-invites.md`](docs/decisions/005-membership-and-invites.md). Follow `.cursor/rules/supabase-rls.mdc`.
- Requirements:
  - An existing user joins by entering a code and through `/join/[code]`. The link reveals no sessions or members before joining. After joining, the user lands in the study.
  - `preview_invite(code)`: security definer, executable by `anon` and `authenticated`. Returns only the study `name` and `social_contract`. Unknown, revoked, and expired codes raise the same `invalid_invite` error.
  - `join_study(code, acknowledged_contract)`: security definer, executable by `authenticated`. It checks, in order: the caller has a profile; the invite exists, is unrevoked, and is unexpired (else `invalid_invite`); the caller has no `study_removals` row for the study (else `removed_from_study`); the caller is not already a member (else return `already_member` and change nothing); and, if the study has a `social_contract`, `acknowledged_contract` is true (else `contract_required`). It then inserts a `member` row, sets `contract_acknowledged_at = now()` when the study has a contract, and returns the study id with status `joined`.
  - `join_study` checks the Study Social Contract only at join time. Existing members are not blocked when a leader adds one later.
  - The study home shows leaders the shared invite code and its `/join/<code>` link.
  - Joining is possible only through `join_study`. This step adds no policy or grant on `study_members`.
- Do: one migration with both RPCs, `supabase/tests/join.test.sql`, a code-entry form, and the `/join/[code]` screen. The screen calls `preview_invite`, shows the Study Social Contract with a required acknowledgement when one exists, and then calls `join_study`.
- Do not: email send or per-email invites (3.5). Do not make study content public.
- Verify: `npm run check` passes, including `npm run test:db` with these tests:
  1. A non-member who knows a `study_id` cannot join: inserting a row in `study_members` directly fails, and `join_study` with a made-up code raises `invalid_invite`.
  2. `preview_invite` returns only `name` and `social_contract`: no sessions, members, or ids.
  3. A revoked code and an expired code raise the same `invalid_invite` error as an unknown code.
  4. With a study contract, `join_study` without acknowledgement raises `contract_required`. With acknowledgement, it sets `contract_acknowledged_at`.
  5. A second join returns `already_member` and changes nothing.

  Then on web: 6. Member fixture joins Test Study by code. 7. Signed-out `/join/[code]` prompts sign-in or sign-up and then joins. 8. A wrong code shows an error and lists no studies. 9. With a study contract, the join screen blocks until the user acknowledges it.

- Done: joining is possible only with a valid code.

### 3.4 Roles and removal

- [ ]
- Depends: 3.3. Human: no
- Decision: [`docs/decisions/005-membership-and-invites.md`](docs/decisions/005-membership-and-invites.md). Follow `.cursor/rules/supabase-rls.mdc`.
- Requirements: these RPCs are security definer, executable by `authenticated`, and follow `spec.md` §5.2.
  - `grant_leader(study_id, user_id)` and `revoke_leader(study_id, user_id)`: the caller is the study's creator (`studies.created_by`). The target is a member. Grant requires `private.is_adult(user_id)`. The creator's own role cannot be revoked.
  - `remove_member(study_id, user_id)`: the caller is a leader, and the target has role `member` (the creator revokes a leader first). In one transaction it deletes the membership row, inserts a `study_removals` row, revokes the study's shared invite, and issues a new shared invite. Per-email invites stay valid.
  - `allow_rejoin(study_id, user_id)`: the caller is a leader. Deletes the removal row. The user then needs a valid code, such as the new shared invite.
  - `leave_study(study_id)`: deletes the caller's own membership. It records no removal and does not rotate the invite. The creator cannot leave in P0; `fixes.md` step 20 decides creator and sole-leader departure.
- Do: one migration with the RPCs, `supabase/tests/roles.test.sql`, leader tools on the study home (member list with grant, revoke, and remove; removed list with allow rejoin), and a leave control for members.
- Do not: session authoring.
- Verify: `npm run check` passes, including `npm run test:db` with these tests:
  1. Granting leader to a teen fails.
  2. A leader who is not the creator cannot grant or revoke leader.
  3. A member who is not a leader cannot call `remove_member` or `allow_rejoin`.
  4. After removal, the user cannot read the study. The old shared code raises `invalid_invite`, and the new shared code raises `removed_from_study`.
  5. After `allow_rejoin`, the user joins with the new shared code.
  6. A member who leaves loses study read and can rejoin with a valid code.

  Then on web: 7. Leader removes the member fixture; the member's `/studies` no longer lists the study. 8. A member leaves; the same holds.

- Done: roles, removal, and leaving match `spec.md` §5.2.

### 3.5 Email invite

- [ ]
- Depends: 3.4. Human: yes (Resend account + API key in Supabase secrets)
- Requirements: Edge Function `send-invite`. Mail contains join link only. Leader enters an email. Function is allowed only for that study's leaders.
- Do: function + leader UI. Rate-limit simply (leader + study).
- Do not: put study passages in the email. Do not put the Resend key in the app.
- Verify:
  1. Leader sends to a fourth unused inbox (or Resend tester).
  2. Mail shows the `/join/[code]` URL and no study body.
  3. Non-leader cannot call the function.
- Done: email invite works.

---

## Phase 4 — Sessions and ESV

### 4.1 Sessions schema

- [ ]
- Depends: 3.5. Human: no
- Requirements: `sessions` (study_id, title, optional meeting_at, status), `passages` (book, chapter, verse_start, verse_end, sort), `resources` (type `text` \| `link`, body or url), `verse_cache` (passage_id, verse_id, book, chapter, verse, text). RLS: leaders full write on their study; members read **published** only.
- Do: migration + `supabase/tests/sessions.sql` (member cannot read draft).
- Do not: ESV API calls or comment tables.
- Verify: SQL tests pass.
- Done: drafts are leader-only at the database.

### 4.2 Fetch passage

- [ ]
- Depends: 4.1. Human: yes (ESV API key in function secrets)
- Requirements: `fetch-passage` calls api.esv.org. Leaders only. Reject ranges over 500 verses or half a book. Cache only that passage. Never return the API key.
- Do: Edge Function + Zod input (`book`, `chapter`, `verse_start`, `verse_end`). Structured verses out.
- Do not: download a whole book "for later." Do not call ESV from the client.
- Verify:
  1. John 1:1–5 returns 5 verses.
  2. An oversized range is rejected.
  3. A member JWT cannot fetch.
- Done: server-side ESV works.

### 4.3 Author a draft

- [ ]
- Depends: 4.2. Human: no
- Requirements: leader creates a draft session, sets title and optional meeting time, adds one or more passages via `fetch-passage`, adds at least one member-visible resource.
- Do: author UI on the study. Save as `draft`.
- Do not: publish yet. Do not build the member reader.
- Verify:
  1. Leader sees the draft.
  2. Member fixture does not see it on the study home.
- Done: leaders can assemble a draft.

### 4.4 Publish and read

- [ ]
- Depends: 4.3. Human: no
- Requirements: publish makes the session visible to members. Reader shows verses in order, resources, meeting time if set, and required ESV copyright plus esv.org link. Published sessions stay open.
- Do: publish action + `/studies/[studyId]/sessions/[sessionId]` reader. No comments yet.
- Do not: close/archive controls. Do not skip attribution.
- Verify:
  1. After publish, member can open the session and read John 1:1–5 (or the chosen range).
  2. Attribution is visible without scrolling off a short passage.
  3. No close button exists.
- Done: the read loop works.

---

## Phase 5 — Interaction (text)

### 5.1 Comments schema

- [ ]
- Depends: 4.4. Human: no
- Requirements: `comments` (session_id, author_id, body, anchor: start/end verse + offsets, created/updated). Members of the study insert; author update/delete; leaders delete. Non-members see nothing.
- Do: migration + `supabase/tests/comments.sql`.
- Do not: questions, reactions, or voice columns required for this step (nullable `audio_path` is OK if it simplifies Phase 6).
- Verify: SQL tests pass.
- Done: comments are membership-scoped.

### 5.2 Comment on a span

- [ ]
- Depends: 5.1. Human: no
- Requirements: member selects a subset of displayed text, types a comment, sees it near the anchor with display name.
- Do: selection + compose + list on the reader. Reuse verse components if they already exist.
- Do not: replies, questions, or voice.
- Verify: member posts on a phrase in John 1:1; leader sees author display name and the highlighted span.
- Done: anchored public comments work.

### 5.3 Replies

- [ ]
- Depends: 5.2. Human: no
- Requirements: `replies` belong to a comment (and later a question). Same membership RLS. Thread stays on the original anchor.
- Do: schema if not already there + reply UI.
- Do not: a general study chat.
- Verify: second member replies; thread stays under the same span.
- Done: comment threads work.

### 5.4 Questions schema

- [ ]
- Depends: 5.3. Human: no
- Requirements: `questions` with `visibility` `public` \| `private`. Private: asker + study leaders only. Public: all members. Constraint: cannot update `public` → `private`. Private → public allowed. Replies to private questions follow the same visibility.
- Do: migration + `supabase/tests/questions.sql` (member cannot select another member's private question; public→private update fails).
- Do not: UI in this step.
- Verify: SQL tests pass.
- Done: privacy is enforced without UI.

### 5.5 Ask questions

- [ ]
- Depends: 5.4. Human: no
- Requirements: compose public or private question on a span. Public list visible to members. Private list visible to asker and leaders only. Asker can convert private → public.
- Do: UI on the reader. Replies on public questions for any member; on private, asker + leaders.
- Do not: reactions.
- Verify:
  1. Member posts one public and one private.
  2. Other member sees only the public question.
  3. Leader sees both.
  4. Convert private → public; other member then sees it.
- Done: questions match `spec.md` §7.3.

### 5.6 Reactions schema

- [ ]
- Depends: 5.5. Human: no
- Requirements: `reactions` (session_id, verse_id, user_id, type). Unique (session, verse, user). RLS: insert/update/delete own row. **No policy that selects other users' rows for clients.** Expose `reaction_counts` view: `session_id, verse_id, type, count` only.
- Do: migration + tests that a member `select * from reactions` cannot see another user's `user_id`. Counts view works.
- Do not: UI copy like "you and 3 others."
- Verify: SQL tests pass.
- Done: identity cannot leak from the database.

### 5.7 React to verses

- [ ]
- Depends: 5.6. Human: no
- Requirements: five labeled types with emoticons from `spec.md` §7.4. Whole verses only. One type per user per verse; change or clear allowed. Multi-verse apply sets the same type on each. UI shows counts per type per verse.
- Do: verse reaction controls bound to the counts view.
- Do not: show who reacted, even "you."
- Verify:
  1. Two members react Love to the same verse → count 2, no names.
  2. One changes to Confused → counts update.
  3. Network tab / query result never includes `user_id` from `reactions`.
- Done: anonymous reactions work.

### 5.8 Filter and moderate

- [ ]
- Depends: 5.7. Human: no
- Requirements: filter verses by interaction type (comments, questions, each reaction). Author edit/delete own comment/question. Leader delete violating items. Member report of public comment/question (`reports` table).
- Do: filter control, edit/delete, report. No automated filter.
- Do not: facilitation summary screen.
- Verify:
  1. Filter "Confused" hides verses with none.
  2. Author edits a comment.
  3. Leader deletes a comment.
  4. Member reports a public question; row appears in `reports`.
- Done: P0 text interaction is complete.

---

## Phase 6 — Voice

### 6.1 Storage

- [ ]
- Depends: 5.8. Human: no
- Requirements: private bucket `voice`. Path `{study_id}/{session_id}/{interaction_id}.m4a` (or `.webm` on web). Members can read. Author can write. Teens cannot upload (check `profiles.birthdate` in policy or a security-definer function).
- Do: bucket + policies + `supabase/tests/voice.sql`.
- Do not: recorder UI.
- Verify: SQL/storage tests: teen upload denied; non-member read denied; adult member upload allowed.
- Done: files are permissioned.

### 6.2 Record and play

- [ ]
- Depends: 6.1. Human: no
- Requirements: adult can attach a short voice memo to a comment, question, or reply, and play it back. Max duration ≤ 90 seconds. Text still allowed.
- Do: Expo audio on native; web MediaRecorder fallback if needed. Upload after the interaction row exists.
- Do not: teen recorder. Do not images.
- Verify: adult member records on a comment; adult leader plays it on web or device.
- Done: adult voice works.

### 6.3 Teen restriction and mixed replies

- [ ]
- Depends: 6.2. Human: no
- Requirements: teen sees no record control. Teen can reply in text to a voice item. Adult can reply with voice to a text item.
- Do: hide recorder when `isTeen`. Keep RLS as backstop.
- Verify:
  1. Teen account: no record button on comment, question, or reply.
  2. Teen text-replies to an adult voice comment.
  3. Adult voice-replies to that text.
- Done: `spec.md` §13.5 holds.

---

## Phase 7 — Facilitation

### 7.1 Summary query

- [ ]
- Depends: 6.3. Human: no
- Requirements: security-definer function or view, **leaders only**: verses ranked by comments/questions/reactions; reaction type totals; public items by location; private questions separated; members with vs without attributed posts (comments/questions only, never reactions). No `user_id` from `reactions`.
- Do: SQL + `supabase/tests/facilitation.sql` (member cannot execute; payload has no reaction identity).
- Do not: scores, ranks, or lesson plans.
- Verify: SQL tests pass against fixture data from earlier phases.
- Done: leaders can query evidence.

### 7.2 Facilitate screen

- [ ]
- Depends: 7.1. Human: no
- Requirements: `/facilitate` visible to leaders, 404 or redirect for members.
- Do: render the query. Plain language. No "top student."
- Verify:
  1. Leader can name a high-confusion or high-feeling verse, unanswered public questions, and private questions.
  2. Member cannot open the screen or call the function.
- Done: `spec.md` §13.9 holds.

---

## Phase 8 — Evaluation

### 8.1 Account deletion

- [ ]
- Depends: 7.2. Human: no
- Requirements: user can delete account. Attributed public comments/questions remain with a non-identifying placeholder if the author is gone. Private questions no longer appear as an active thread. Personal data and voice files for that user are removed. Reaction rows for that user are deleted (counts drop; no identity).
- Do: deletion path (Auth user + cleanup). Follow `spec.md` §5.2 and §11.1.
- Do not: hard-delete public discussion text.
- Verify: delete a fourth throwaway user who commented and reacted; leftover comment shows placeholder; counts change; no email/display name remains.
- Done: deletion matches the spec.

### 8.2 Acceptance loop

- [ ]
- Depends: 8.1. Human: yes (run the click-through)
- Requirements: `spec.md` §13 items 1–10 on web and on one mobile client.
- Do (agent): write `ACCEPTANCE.md` as a checkbox list copied from §13, with fixture names filled in. Fix any failure. Do not add features.
- Do (human): perform the loop.
- Verify: every §13 box checked on web; same loop once on Expo Go or a simulator.
- Done: the product loop works without dashboard edits.

### 8.3 Evaluation web host

- [ ]
- Depends: 8.2. Human: yes (choose Vercel or EAS Hosting and deploy)
- Requirements: public https URL. `/join/[code]` works on that origin. Env points at the same Supabase project.
- Do: minimal deploy config. Document the URL in `README.md`.
- Do not: App Store / Play Store.
- Verify: a signed-out browser on the hosted URL can open an invite link and complete join.
- Done: evaluators have a URL.

### 8.4 Empty and error states

- [ ]
- Depends: 8.3. Human: no
- Requirements: usable empty studies list, empty session, failed ESV fetch, failed invite, offline/sign-in error. Teen vs adult copy already correct. No redesign.
- Do: copy and simple fallbacks only.
- Verify: force each error once; the app explains what to do next.
- Done: P0/P1 is evaluation-ready.

---

## Parked

Do not open these until Phase 8 is `[x]` and the human says so.

### P2 Practices

- [ ] parked
- Specify one practice (prayer, memorization, or worship), then add tables and `/practices` UI. Private to the user. No grading.

### P3 and stores

- [ ] parked
- Templates, extra translations, leader-only notes, notifications, App Store, Play Store.

---

## Halt conditions

Stop the current step and report if:

- A secret would need to go in the client or in git.
- An ESV call would cache more than one session passage or half a book.
- A query would return reaction `user_id` to a client.
- A teen could create a study, become a leader, or upload audio.
- The step needs a dashboard action you cannot perform.
