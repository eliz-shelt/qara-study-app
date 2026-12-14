# plan.md

Executable build list for agents. Product rules: [`spec.md`](spec.md). Stack: [`ARCHITECTURE.md`](ARCHITECTURE.md). Phase intent: [`IMPLEMENTATION.md`](IMPLEMENTATION.md). Your operator loop: [`strategy.md`](strategy.md). If those docs disagree with this file on sequence, follow this file.

## Resume

1. Read this section and **Standing rules**.
2. Start at the first `- [ ]` step whose Gate is met. A step with no Gate is ready. If its Gate is not met, skip it. Ignore later steps. `- [~]` means the step awaits Elizabeth's review; do not change it or start later work. `- [ ]` is the step to do.
3. Do only that step. Do not "while I'm here" extra work.
4. Run that step's **Verify**. If it fails, fix or stop and report. Do not mark it done.
5. Change that step's `- [ ]` to `- [~]`. Elizabeth changes `- [~]` to `- [x]` when she commits.
6. Stop. Summarize what changed, what the human should click or run, and the recommended model for the next step.

If a step is marked **Human**, stop and ask. Do not invent credentials, API keys, or hosted projects.

## Standing rules

- Every rule in `.cursor/rules` applies. In particular: [`code-quality.mdc`](.cursor/rules/code-quality.mdc) (SOLID, naming, unit tests, diff review), [`error-handling.mdc`](.cursor/rules/error-handling.mdc), [`secrets.mdc`](.cursor/rules/secrets.mdc), [`local-env.mdc`](.cursor/rules/local-env.mdc), [`responsive-ui.mdc`](.cursor/rules/responsive-ui.mdc), [`database-schema.mdc`](.cursor/rules/database-schema.mdc), [`supabase-rls.mdc`](.cursor/rules/supabase-rls.mdc), and [`edge-functions.mdc`](.cursor/rules/edge-functions.mdc).
- Do not delete `spec.md`, `ARCHITECTURE.md`, `IMPLEMENTATION.md`, `plan.md`, or `README.md`.
- Each step lists its **Libraries**. Do not add any other library. If a step needs a library it does not name, stop and ask.
- Each step lists its **Platforms to verify**. Steps that touch auth, storage, audio, deep links, or text selection verify on Expo Go as well as web.
- Human steps list their **External prerequisites**: accounts, keys, or devices Elizabeth must have first.
- Do not start P2, P3, store submission, social login, push notifications, or a Bible translation other than the World English Bible and ESV.
- UI is not a security boundary. RLS must enforce membership, private questions, drafts, and reaction anonymity.
- Screens follow [`docs/ui-principles.md`](docs/ui-principles.md) for the screen in the current step. Voice and visual values follow [`docs/brand-principles.md`](docs/brand-principles.md). Do not restyle other screens.
- Extract a shared component only when a second screen needs the same UI.
- Do not invent or migrate a schema until Elizabeth approves it.
- Checkboxes in this file are the source of progress. Keep them accurate.
- Each step names a recommended **Model**. Elizabeth chooses the model. Do not switch models yourself.

## Models

| Model             | Use for                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------- |
| Claude Opus 5.5   | Schema, RLS, security-definer RPCs, storage policies, and Edge Function authorization       |
| Claude Sonnet 5.5 | Hard client logic (text anchors, audio), versification data, and schemas that reuse helpers |
| Grok 4.7          | Feature UI over RPCs and policies that already pass their tests                             |
| Composer 2.5      | Config, runbooks, checklists, copy, and mechanical edits                                    |

A step that names two models splits at the database tests. The first model stops once the migration is applied and `npm run test:db` passes. Elizabeth then switches models for the UI in the same chat.

## Locked decisions

| Topic          | Decision                                                                             |
| -------------- | ------------------------------------------------------------------------------------ |
| Age            | Store `birthdate`. Teen = 13–17 today. Adult = 18+ today. Under 13 rejected.         |
| Auth           | Email + password only. Unique `display_name`.                                        |
| Study roles    | `member` \| `leader` \| `admin`. Admin is a leader who manages roles. Adults lead.   |
| Invite code    | 8-character `A-Z2-9` (no `O`, `0`, `I`, `1`).                                        |
| Session status | `draft` \| `published`. No archive.                                                  |
| Reactions      | `happy` `sad` `angry` `confused` `curious`. One type per user per verse. Counts only. |
| Voice          | Adults only. Teens text only. No images.                                             |
| Scripture      | World English Bible now. ESV per session when the API key exists. One translation per session. |

## Layout

```text
app/                      Expo Router screens
src/components/           shared UI only after a second use
src/features/             auth, studies, sessions, interaction, facilitate, activity
src/lib/                  supabase client, age, validation, bible (re-export)
supabase/migrations/      one concern per migration
supabase/functions/       fetch-passage, send-invite, draft-discussion-plan, _shared (schemas, bible, discussion prompt)
supabase/tests/           SQL RLS checks
```

## Test users

Create these during Phase 2. Reuse them in later Verifies.

| Account                    | Role                                      |
| -------------------------- | ----------------------------------------- |
| `adult.leader@example.com` | Adult, creates studies and is their admin |
| `adult.member@example.com` | Adult, member only                        |
| `teen.member@example.com`  | Teen, member only                         |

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

- [x]
- Depends: 1.2. Human: no. Model: Claude Opus 5.5.
- Libraries: none.
- Platforms to verify: none (database tests).
- Decision: [`docs/decisions/003-profiles-and-sign-up.md`](docs/decisions/003-profiles-and-sign-up.md). Follow `.cursor/rules/database-schema.mdc` and `.cursor/rules/supabase-rls.mdc`.
- Requirements:
  - `profiles` (`id` PK, FK `auth.users` `on delete cascade`; `display_name`). `display_name` is unique ignoring case through a unique index on `lower(display_name)`, and a check limits it to `^[A-Za-z0-9_-]{3,30}$`.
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

- [x]
- Depends: 2.1. Human: no. Model: Grok 4.7.
- Libraries: none. The birthdate is a text field validated by Zod, so no date-picker library.
- Platforms to verify: web and Expo Go.
- Decision: [`docs/decisions/003-profiles-and-sign-up.md`](docs/decisions/003-profiles-and-sign-up.md).
- Requirements:
  - Fields: email, password, display name, birthdate, and a required checkbox accepting the fixed app Social Contract text from `spec.md` §7.5.
  - Sign-up is one call. The client calls `supabase.auth.signUp` with `options.data` holding `display_name`, `birthdate`, and `accepted_social_contract`. The 2.1 trigger creates both profile rows or rejects the sign-up. The client never inserts profile rows.
  - Supabase reports a trigger failure only as a generic database error. Before calling `signUp`, the client validates the same rules to show useful messages: a Zod schema in `src/features/auth/model/` for 13+, contract acceptance, and the display-name pattern `^[A-Za-z0-9_-]{3,30}$` (decision 003), and `is_display_name_available` for the name. If `signUp` still fails, show a generic "Could not create account" message.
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

- [x]
- Depends: 2.2, and `fixes.md` steps 24 (native session persistence) and 26 (query cache on sign-out). Human: no. Model: Grok 4.7.
- Libraries: `@react-native-async-storage/async-storage` (installed by `fixes.md` step 24, decision 010).
- Platforms to verify: web and Expo Go.
- Requirements: `/` signs in. Signed-in users can sign out. Session gate from 1.2 must work for real users.
- Do: sign-in form and a sign-out control on `/studies`.
- Do not: password-reset polish unless Auth blocks testing (then add a minimal reset).
- Verify:
  1. Sign in → `/studies`. Sign out → public route. Refresh keeps the session on web.
  2. Close and reopen the app in Expo Go; the session remains.
  3. Sign out, sign in as another user; no data from the previous user appears.
- Done: session lifecycle works.

### 2.4 Fixture accounts

- [x]
- Depends: 2.3. Human: yes (create the three users in the UI). Model: Composer 2.5.
- Libraries: none.
- Platforms to verify: web.
- External prerequisites: none beyond the Supabase project from 0.3.
- Requirements: the three Test users exist with correct adult/teen birthdates.
- Do (agent): show birthdates to use (teen 15, adults 25+). Do (human): register them.
- Verify: three `profiles` rows. `isTeen` true only for the teen.
- Done: fixtures ready for every later Verify.

### 2.5 Password validation

- [x]
- Depends: 2.2. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web.
- Requirements:
  - Supabase can reject a weak password only when Auth is configured to. This app owns the rules and shows them before `signUp`. Auth on the local stack enforces the same rules, so a client that skips the form cannot store a weaker password.
  - The sign-up form already lists these rules and keeps Create account disabled until they pass (`passwordChecks` in `src/features/auth/model/sign-up.ts`). Keep the rules. Do not invent new ones.
    - At least 8 characters.
    - One lowercase letter.
    - One uppercase letter.
    - One number.
  - Local Auth still allows a shorter password: `supabase/config.toml` has `minimum_password_length = 6` and `password_requirements = ""`. Set `minimum_password_length = 8` and `password_requirements = "lower_upper_letters_digits"`.
  - Sign-in does not grow a second policy. A stored password that would fail these rules still signs in.
  - Hosted Auth is unchanged here. `config.toml` does not update the hosted project. The parked Auth hardening step sets the same policy there.
- Do:
  1. Keep one password-rule module under `src/features/auth/model/`. Sign-up keeps using it. Unit tests stay on the cases already in `tests/features/auth/sign-up.test.ts`: too short, missing a required character, and a password that meets every rule.
  2. Set the two Auth keys above. Restart the local stack so Auth reloads them. Do not add a migration.
- Do not: a strength score, a symbol rule, a new screen, or a restyle of sign-up. Do not change sign-in validation. Do not commit a password or edit fixture passwords.
- Verify:
  1. `npm test` passes, including a rejected short password, a password missing one required character class, and a password that meets every rule.
  2. After the local stack restarts, Auth rejects a sign-up whose password breaks these rules, and accepts one that meets them. Use a throwaway email. Do not commit the password.
  3. An existing account can still sign in with its current password.
- Done: choosing a password and storing one follow the same four rules.

### 2.6 Password recovery

- [x]
- Depends: 2.5 and 2.3. Human: no. Model: Grok 4.7.
- Libraries: none. `expo-linking` is already installed.
- Platforms to verify: web and Expo Go.
- Requirements:
  - Supabase sends the recovery email. The app supplies the screens and the Auth calls. Do not send this mail through Resend, and do not enable email confirmation.
  - `/forgot-password` is a signed-out screen. Sign in links to it with the words Forgot password. That link is the only change to the sign-in screen.
  - The person enters an email. The client calls `resetPasswordForEmail` with `redirectTo` set to this app's `/reset-password` URL (`Linking.createURL` on native, the web origin on web). Add those exact URLs to `additional_redirect_urls` in `supabase/config.toml`: the local web origin Expo prints, plus `qara://reset-password`. Do not remove the URLs already listed. Do not change `site_url`.
  - Success copy is the same whether or not an account uses that email: "If an account uses that email, we sent a link to choose a new password." A failure that can be retried now says "Could not send the email. Try again." Do not say that the address is missing.
  - The email link opens `/reset-password`. Show the new-password form only after Auth establishes a recovery session (`PASSWORD_RECOVERY`, or the recovery callback in the URL). Any other visit shows "This link has expired. Request a new one." and does not call `updateUser`.
  - The new password uses the 2.5 rules and the same requirement list as sign-up. Extract that list only because this second screen needs it. Save with `updateUser`. Then open `/studies`.
  - `/forgot-password` is a signed-out entry path, same as `/` and `/sign-up`. A recovery session may stay on `/reset-password`; the session gate must not send that path to `/studies` before the new password is saved.
  - Local mail stays in the local mail UI at `http://127.0.0.1:54324`. Hosted redirect URLs and custom SMTP stay in the parked Auth hardening step.
  - Screen contracts:
    ```text
    Job:        Send a link to choose a new password.
    Who:        signed out
    Place:      title = Reset password; Back opens Sign in
    Primary:    Send a link
    Responses:  none
    States:     loading — the primary control reads "Sending…"
                empty — the email field starts blank
                error — "Enter a valid email address." or "Could not send the email. Try again."
                success — "If an account uses that email, we sent a link to choose a new password."
    Words:      Back, Reset password, Email, Send a link, Forgot password
    ```
    ```text
    Job:        Choose a new password from the email link.
    Who:        the person who opened a recovery link
    Place:      title = New password; Back opens Sign in
    Primary:    Save password
    Responses:  none
                Hidden: the form, until a recovery session exists
    States:     empty — "This link has expired. Request a new one."
                error — the 2.5 rule message, or "Could not save the password. Try again."
                success — the password is saved and Studies opens
    Words:      Back, New password, Password, Save password, Request a new one
    ```
- Do: state the screen contracts, then add `app/(public)/forgot-password.tsx` and `app/(public)/reset-password.tsx`. Put the Auth calls in `src/features/auth/api.ts`, the rules for the form in `src/features/auth/model/`, and the hooks in `queries.ts`. Use `screen-header`, tokens, and the brand error lines. Update `ARCHITECTURE.md` §5.1 and `tests/features/auth/session-gate.test.ts`.
- Do not: email confirmation, a Resend template, a service-role key, a signed-in change-password screen, or a second password field. Do not restyle sign-in beyond the Forgot password link. Do not raise `auth.rate_limit.email_sent`. Send one recovery email in Verify.
- Verify:
  1. `npm test` passes. A signed-in user on `/forgot-password` is sent to `/studies`. A recovery session on `/reset-password` stays there.
  2. On web, Forgot password is on Sign in. Request a link for a fixture user. Open that message in the local mail UI. The link opens New password. A password that breaks the 2.5 rules is refused. A password that meets them signs the person in and opens Studies. The old password no longer signs in.
  3. The same success sentence appears for an email with no account.
  4. Opening `/reset-password` with no recovery session shows the expired-link sentence and does not change a password.
  5. In Expo Go, Forgot password submits. Open one recovery link. If Expo Go cannot open the mail link, say so; the web proof in item 2 still stands.
- Done: a person who forgot a password can set a new one from the email link.

---

## Phase 3 — Studies and invites

### 3.1 Studies schema

- [x]
- Depends: 2.4. Human: no. Model: Claude Opus 5.5.
- Libraries: none.
- Platforms to verify: none (database tests).
- Decision: [`docs/decisions/005-membership-and-invites.md`](docs/decisions/005-membership-and-invites.md), [`docs/decisions/009-deletion-semantics.md`](docs/decisions/009-deletion-semantics.md). Follow `.cursor/rules/database-schema.mdc` and `.cursor/rules/supabase-rls.mdc`.
- Requirements:
  - `studies` (`id`, `name`, optional `description`, optional `social_contract`, `created_at`). No invite code column and no creator column; a study is identified by its admins and leaders (decision 009).
  - `study_members` (`study_id` FK `studies` `on delete cascade`, `user_id` FK `auth.users` `on delete cascade`, `role` `member` \| `leader` \| `admin`, nullable `contract_acknowledged_at`, `joined_at`). Primary key (`study_id`, `user_id`). Index on `user_id`. An admin is a leader with extra powers.
  - `invites` (`id`, `study_id` FK `studies` `on delete cascade`, `code` unique, nullable `email`, nullable `created_by` FK `auth.users` `on delete set null`, `created_at`, nullable `expires_at`, nullable `revoked_at`). `private.generate_invite_code()` creates codes in the Locked-decisions format. A row with `email` null is the study's shared invite; a partial unique index allows one unrevoked shared invite per study. Index on `study_id`.
  - `study_removals` (`study_id` FK `studies` `on delete cascade`, `user_id` FK `auth.users` `on delete cascade`, nullable `removed_by` FK `auth.users` `on delete set null`, `removed_at`). Primary key (`study_id`, `user_id`).
  - `private.is_study_member(study_id)`, `private.is_study_leader(study_id)` (true for `leader` and `admin`), `private.is_study_admin(study_id)`, and `private.shares_study_with(user_id)`: `stable security definer`, `set search_path = ''`. Policies call these and never query `study_members` directly.
  - Last admin: a `before delete or update` trigger on `study_members` raises `last_admin` when the change would leave a study that still exists with no admin. It covers leaving, stepping down, and the cascade from deleting an Auth user. Deleting the study itself is not blocked.
  - RLS SELECT: members read `studies` and `study_members` for their studies. Leaders read `invites` and `study_removals` for their studies. `profiles` gains the co-member display-name policy, `private.shares_study_with(id)` (decision 003).
  - No client INSERT, UPDATE, or DELETE policy or grant on `studies`, `study_members`, `invites`, or `study_removals`. Membership and roles change only through security-definer RPCs.
  - `create_study(name, description, social_contract)`: security definer. Requires `private.is_adult((select auth.uid()))`. Inserts the study, an `admin` row for the caller, and the shared invite. Returns the study id.
  - Every RPC that writes `role = 'leader'` or `role = 'admin'` checks `private.is_adult` for that user, so teens never lead.
- Do:
  1. Propose the schema with the `database-schema.mdc` template and stop for approval.
  2. After approval, write one migration with `npm run db:new`.
  3. Add `supabase/tests/studies.test.sql`.
  4. Add `supabase/tests/age.test.sql`, which runs every case in `tests/fixtures/age-cases.json` against `private.age_on(birthdate, on_date)` and checks `is_adult` and `is_teen` thresholds (13 and 18, UTC calendar date; decision 004). A small script that converts the fixture to SQL is acceptable.
- Do not: join, role, removal, or leave RPCs (3.3 and 3.4). Sessions, email, or UI.
- Verify: `npm run check` passes, including `npm run test:db` with these tests:
  1. A teen's `create_study` fails. An adult's creates the study, an `admin` row for the adult, and one shared invite.
  2. A non-member cannot read the study, its members, or its invites.
  3. An authenticated user cannot insert, update, or delete `study_members` rows directly, including a `leader` or `admin` row for themselves.
  4. A member who is not a leader cannot read `invites` or `study_removals`.
  5. Users who share a study read each other's display names. A user who shares no study cannot.
  6. Every age fixture case passes against `private.age_on`.
  7. Deleting the Auth user of a study's only admin fails with `last_admin`. Deleting the study removes its members, invites, and removals.
- Done: membership is enforceable without UI, and no client can write it.

### 3.2 Create and list studies

- [x]
- Depends: 3.1. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Requirements: adult creates a study and becomes its admin. Teens never see Create Study: no entry point is shown, and the create route redirects a teen to `/studies` (Elizabeth, Oct 30, 2026). RLS still rejects a teen's `create_study`. `/studies` lists memberships. `/studies/[studyId]` shows name, description, role.
- Do: create form that calls `create_study`, and the list. The server generates the shared invite code; the user never types it.
- Do not: join flow or email.
- Verify:
  1. Leader fixture creates "Test Study."
  2. The teen fixture sees no Create Study control, opening the create route directly redirects to `/studies`, and a direct `create_study` call fails.
  3. Member fixture sees no studies yet.
- Done: an adult can create and open a study.

### 3.3 Join by code and link

- [x]
- Depends: 3.2. Human: no. Model: Claude Opus 5.5 for the migration and database tests, then Grok 4.7 for the UI.
- Libraries: none.
- Platforms to verify: web and Expo Go (deep links).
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

- [x]
- Depends: 3.3. Human: no. Model: Claude Opus 5.5 for the migration and database tests, then Grok 4.7 for the UI.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Decision: [`docs/decisions/005-membership-and-invites.md`](docs/decisions/005-membership-and-invites.md), [`docs/decisions/009-deletion-semantics.md`](docs/decisions/009-deletion-semantics.md). Follow `.cursor/rules/supabase-rls.mdc`.
- Requirements: these RPCs are security definer, executable by `authenticated`, and follow `spec.md` §5.2.
  - `grant_leader(study_id, user_id)`: the caller is an admin. The target has role `member` and `private.is_adult(user_id)`. Sets `role = 'leader'`.
  - `revoke_leader(study_id, user_id)`: the caller is an admin. The target has role `leader`. Sets `role = 'member'`. No one revokes an admin.
  - `grant_admin(study_id, user_id)`: the caller is an admin. The target is an adult `member` or `leader`. Sets `role = 'admin'`.
  - `step_down_admin(study_id)`: the caller is an admin. Sets the caller's role to `leader`. The last-admin trigger raises `last_admin` if no other admin remains.
  - `remove_member(study_id, user_id)`: the caller is a leader or admin, and the target has role `member` (an admin revokes a leader first). In one transaction it deletes the membership row, inserts a `study_removals` row, revokes the study's shared invite, and issues a new shared invite. Per-email invites stay valid.
  - `allow_rejoin(study_id, user_id)`: the caller is a leader or admin. Deletes the removal row. The user then needs a valid code, such as the new shared invite.
  - `leave_study(study_id)`: deletes the caller's own membership. It records no removal and does not rotate the invite. An admin may leave only while another admin remains (the last-admin trigger raises `last_admin`).
  - `delete_study(study_id)`: the caller is an admin. Deletes the study; everything under it cascades. Once voice exists (6.1), the client removes the study's voice objects first.
- Do: one migration with the RPCs, `supabase/tests/roles.test.sql`, leader tools on the study home (member list with remove; removed list with allow rejoin), admin tools (grant and revoke leader, designate admin, step down, delete study), and a leave control.
- Do not: session authoring.
- Verify: `npm run check` passes, including `npm run test:db` with these tests:
  1. Granting leader or admin to a teen fails.
  2. A leader who is not an admin cannot grant or revoke leader, designate an admin, or delete the study.
  3. An admin cannot revoke another admin.
  4. The only admin cannot step down or leave (`last_admin`). After designating a second admin, they can.
  5. A member who is not a leader cannot call `remove_member` or `allow_rejoin`.
  6. After removal, the user cannot read the study. The old shared code raises `invalid_invite`, and the new shared code raises `removed_from_study`.
  7. After `allow_rejoin`, the user joins with the new shared code.
  8. A member who leaves loses study read and can rejoin with a valid code.
  9. After `delete_study`, no member reads the study.

  Then on web: 10. Leader removes the member fixture; the member's `/studies` no longer lists the study. 11. A member leaves; the same holds. 12. The admin grants leader to the adult member, then revokes it.

- Done: roles, removal, and leaving match `spec.md` §5.2.

### 3.4a Preview web deploy

- [x]
- Depends: 3.4. Human: yes (choose Vercel or EAS Hosting and deploy). Model: Composer 2.5.
- Libraries: none. If the chosen host needs a CLI, stop and ask before adding it.
- Platforms to verify: web.
- External prerequisites: a Vercel or Expo (EAS Hosting) account.
- Requirements: a public https preview origin that serves the web build, so an emailed `/join/[code]` link opens a working page. Env points at the same Supabase project. Phase 8.3 promotes this deploy to the evaluation URL.
- Do (human): choose Vercel or EAS Hosting, create the project, and set the two `EXPO_PUBLIC_*` env vars in the host's dashboard.
- Do (agent): add the minimal deploy config for the chosen host. Tell Elizabeth the origin to store as the `APP_ORIGIN` function secret in 3.5.
- Do not: App Store or Play Store work. Do not put secrets in the deploy config.
- Verify: a signed-out browser on the preview origin opens `/join/<code>` for a real shared invite and shows the invite preview.
- Done: invite links have an origin to point at.

### 3.5 Email invite

- [SKIP]
- Depends: 3.4a. Human: yes (Resend account, API key and `APP_ORIGIN` in Supabase secrets; decision on sending domain). Model: Grok 4.7.
- Libraries: none in the app. The function imports `npm:@supabase/supabase-js@2` and `npm:zod@4` through Deno and calls the Resend REST API with `fetch` (no Resend SDK).
- Platforms to verify: web.
- Decision: [`docs/decisions/005-membership-and-invites.md`](docs/decisions/005-membership-and-invites.md). Follow `.cursor/rules/supabase-rls.mdc` and `.cursor/rules/edge-functions.mdc`.
- External prerequisites:
  - Resend account. API key in Supabase function secrets.
  - `APP_ORIGIN` function secret set to the 3.4a preview origin. The function builds the link from it and never from request input.
  - **Human: decision** on the sending domain. Resend delivers only to the account owner's address until a sending domain is verified.
    1. **Verify a domain** in Resend. Any leader can invite any address.
    2. **Demo to the Resend account owner's address only.** No domain needed. The function cannot reach other inboxes.
- Requirements:
  - Edge Function `send-invite`. A leader enters an email. The function creates a per-email `invites` row (`email` set, `created_by` the caller) and mails the `/join/<code>` link built from `APP_ORIGIN`.
  - Mail contains the join link only. Function is allowed only for that study's leaders.
  - Authorization follows `edge-functions.mdc`. `verify_jwt` stays on. The function builds a client from the caller's `Authorization` header and calls `is_study_leader(target_study_id)`. That RPC is a `public` wrapper over `private.is_study_leader` that answers only for the caller; this step's migration adds it, executable by `authenticated` only. The service-role client is used only for the `invites` insert, after the check passes.
  - Input: a Zod schema (`studyId` UUID, `email`) in `supabase/functions/_shared/`. The function may keep its own copy of a small schema; mapping bare `zod` in `supabase/functions/deno.json` to the app's major version is optional.
  - Errors return a short code (`missing_jwt`, `not_a_leader`, `invalid_input`, `send_failed`). Never return the Resend key or a raw Resend error.
  - Rate limit, only if option 1 (a verified domain) is chosen: an `invite_sends` table (`id`, `study_id` FK `studies` `on delete cascade`, `leader_id` FK `auth.users` `on delete cascade`, `sent_at`) counts sends per leader and study within a time window. The step picks the limit and window and proposes the table with the `database-schema.mdc` template before migrating. With option 2 skip the table, because the function cannot reach other inboxes.
- Do: function + leader UI.
- Do not: put study passages in the email. Do not put the Resend key in the app.
- Verify:
  1. Leader sends to an allowed inbox (any address with option 1; the account owner's with option 2).
  2. Mail shows the `/join/[code]` URL on the `APP_ORIGIN` origin and no study body.
  3. A member JWT (not a leader) is rejected with `not_a_leader`, and no `invites` row is created.
  4. A request with no JWT is rejected.
  5. A leader of study A whose body names study B's id is rejected with `not_a_leader`.
  6. With option 1, sends past the limit are rejected.
- Done: email invite works.

---

## Phase 4 — Sessions and Scripture

### 4.0 Versification data

- [x]
- Depends: 3.5. Human: no. Model: Claude Sonnet 5.5.
- Libraries: none.
- Platforms to verify: none (unit tests).
- Decision: [`docs/decisions/006-verse-identity.md`](docs/decisions/006-verse-identity.md).
- Requirements:
  - A `verse_ref` is an integer `BBCCCVVV`: book number in Protestant canon order (Genesis = 1, Revelation = 66), chapter, verse. John 1:1 = `43001001`. Integer order is canonical reading order inside a book.
  - The module lives in `supabase/functions/_shared/bible/` as plain TypeScript with no dependencies, so Edge Functions can import it. `src/lib/bible/index.ts` re-exports it for the app. Relative imports inside the module use `.ts` extensions so Deno resolves them.
  - Data: the 66 books in order with name, chapter count, and per-chapter verse counts (ESV versification).
  - Pure functions: `encodeVerseRef({ book, chapter, verse })`, `decodeVerseRef(ref)`, `isValidVerseRef(ref)`, `countVersesInRange(startRef, endRef)` (same book only; ranges may cross chapters), and `getBookVerseCount(book)`.
- Do: the module and unit tests. During the step, spot-check verse counts against the ESV API for at least five chapters whose counts differ between translations (for example 3 John 1, Malachi 4, Romans 16). Elizabeth runs the API calls in her terminal; the agent never calls ESV.
- Do not: database tables or Edge Functions.
- Verify: `npm run check` passes. Tests cover encode and decode round trips, John 1:1 = `43001001`, rejection of chapter 0, verse 0, a verse past the chapter end, a cross-book range, and a cross-chapter range count (John 1:50–2:2 = 4).
- Done: one verse identity for the cache, passages, and anchors.

### 4.1 Sessions schema

- [x]
- Depends: 4.0. Human: no. Model: Claude Opus 5.5.
- Libraries: none.
- Platforms to verify: none (database tests).
- Decision: [`docs/decisions/006-verse-identity.md`](docs/decisions/006-verse-identity.md). Follow `.cursor/rules/database-schema.mdc` and `.cursor/rules/supabase-rls.mdc`.
- Requirements:
  - `sessions` (`id`, `study_id` FK `studies` `on delete cascade`, `title`, nullable `meeting_at`, `status` `draft` \| `published`, `created_at`). Index on `study_id`.
  - `passages` (`id`, `session_id` FK `sessions` `on delete cascade`, `start_ref`, `end_ref`, `sort`). CHECKs: `start_ref <= end_ref` and both refs in the same book (`start_ref / 1000000 = end_ref / 1000000`). A passage may cross chapters. `sort` is not unique, so reordering is a plain update; readers order by `sort`, then `id` (Elizabeth, Nov 8, 2026). Index on (`session_id`, `sort`).
  - `resources` (`id`, `session_id` FK `sessions` `on delete cascade`, `type` `text` \| `link`, nullable `body`, nullable `url`, `sort`). A CHECK requires `body` and no `url` for `text`, and `url` for `link`; a link's optional `body` is its label. Text bodies stay in Postgres, not Storage (Elizabeth, Nov 8, 2026). Index on (`session_id`, `sort`).
  - `esv_verses` (`verse_ref` PK, `text`, `fetched_at`). One row per verse, shared by every session. RLS on with no client policies. Nothing references it by foreign key.
  - `private.can_read_session(session_id)`: `stable security definer`. True for a leader of the session's study, or a member when the session is `published`. `private.can_lead_session(session_id)` is true for a leader of the session's study; `passages` and `resources` write policies call it.
  - RLS: `sessions`, `passages`, and `resources` are readable when `can_read_session` is true. Leaders insert `sessions` and `resources`, update `sessions (title, meeting_at)` and `resources (body, url, sort)` and `passages (sort)` through column grants, and delete all three. Clients never write `status` or insert `passages`; `fetch-passage` (4.2) inserts passages with their verses.
  - `publish_session(session_id)`: security definer, leaders only, sets `status = 'published'`. There is no unpublish.
  - `session_verses(session_id)`: security definer, executable by `authenticated`. Raises unless `can_read_session` is true. Returns `passage_id`, `verse_ref`, and `text` for every verse its passages cover, ordered by passage `sort` then `verse_ref`.
  - Leaders may edit the passages and resources of a published session (`spec.md` §8.1). Anchors are keyed by `verse_ref`, so removing a passage leaves interactions intact; Phase 5 lists them as unanchored.
- Do:
  1. Propose the schema with the `database-schema.mdc` template and stop for approval.
  2. After approval, write one migration with `npm run db:new`.
  3. Add `supabase/tests/sessions.test.sql`.
- Do not: ESV API calls or interaction tables.
- Verify: `npm run check` passes, including `npm run test:db` with these tests:
  1. A member cannot read a draft session, its passages, its resources, or its verses through `session_verses`.
  2. A non-member gets an error from `session_verses` for a published session.
  3. A member cannot select `esv_verses` directly.
  4. A leader cannot update `status` directly; `publish_session` works for a leader and fails for a member.
  5. A passage whose refs span two books is rejected.
  6. A member cannot insert or delete `passages` or `resources`.
- Done: drafts are leader-only at the database, and verse text is stored once.

### 4.2 World English Bible text

- [x]
- Depends: 4.1. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: none (database tests).
- Decision: [`docs/decisions/014-web-then-esv.md`](docs/decisions/014-web-then-esv.md) and [`docs/decisions/006-verse-identity.md`](docs/decisions/006-verse-identity.md).
- Requirements:
  - `sessions.translation` is `web` or `esv`, default `web`. The client may set it on insert. No update grant.
  - `scripture_verses` (`translation`, `verse_ref` primary key, `text`, `fetched_at`) replaces `esv_verses`. RLS on, no client policies. `session_verses` joins the session's translation.
  - Seed the World English Bible Classic under the verse numbers from 4.0. Romans 14:24–26 is stored as Romans 16:25–27. 3 John 14 is split into 14 and 15. Luke 17:36, Acts 8:37, Acts 15:34, and Acts 24:7 have no text. A passage that covers one of those verses is kept, and `session_footnotes` returns "Some translations include Luke 17:36." with that verse's citation.
  - `add_passage(session_id, start_ref, end_ref)` is security definer, leaders only. It inserts a passage when the session translation is `web` and every verse in the range is seeded or is one of those four omitted verses. It rejects a bad verse number with `invalid_input`, any other missing verse with `verse_not_found`, and an `esv` session with `translation_unavailable`.
- Do: the migration, `scripts/web-scripture.cjs`, and the unit and database tests.
- Do not: call the ESV API. Do not build the author UI.
- Verify: `npm run check` passes, including `npm run test:db` with these tests:
  1. A new session defaults to `web`. A leader cannot update `translation`.
  2. A leader's `add_passage` of John 1:1–5 returns those five verses. John 1:52 is rejected. Luke 17:36 is added, with the footnote "Some translations include Luke 17:36."
  3. A member and a signed-out caller cannot add a passage. An `esv` session cannot either.
  4. A member cannot select `scripture_verses`. Removing a passage leaves the verse rows in place.
- Done: a leader can attach a World English Bible passage without an API key.

### 4.3 Author a draft

- [x]
- Depends: 4.2. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Requirements: leader creates a draft session, sets title and optional meeting time, adds one or more passages via `add_passage`, and may add member-visible resources (optional; a blank resource row is skipped). The session stays on `web`.
- Do: author UI on the study. Save as `draft`.
- Do not: publish yet. Do not build the member reader.
- Verify:
  1. Leader sees the draft.
  2. Member fixture does not see it on the study home.
- Done: leaders can assemble a draft.

### 4.4 Publish and read

- [x]
- Depends: 4.3. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Requirements: publish (`publish_session`) makes the session visible to members. Reader shows verses from `session_verses` in order, resources, meeting time if set, footnotes from `session_footnotes` on the passage that covers them, and the notice "Scripture quotations are from the World English Bible. Public domain." Published sessions stay open. Leaders can still add and remove passages and edit resources on a published session (`spec.md` §8.1).
- Do: publish action + `/studies/[studyId]/sessions/[sessionId]` reader + passage and resource editing on a published session. No comments yet.
- Do not: close/archive controls. Do not skip attribution.
- Verify:
  1. After publish, member can open the session and read John 1:1–5 (or the chosen range).
  2. Attribution is visible without scrolling off a short passage.
  3. No close button exists.
  4. Leader adds a second passage to the published session; the member sees it after refresh.
- Done: the read loop works.

---

## Phase 5 — Interaction (text)

### 5.1 Posts schema

- [x]
- Depends: 4.4. Human: no. Model: Claude Opus 5.5.
- Libraries: none.
- Platforms to verify: none (database tests).
- Decision: [`docs/decisions/006-verse-identity.md`](docs/decisions/006-verse-identity.md), [`docs/decisions/007-posts-model.md`](docs/decisions/007-posts-model.md), [`docs/decisions/009-deletion-semantics.md`](docs/decisions/009-deletion-semantics.md), [`docs/decisions/012-text-anchors.md`](docs/decisions/012-text-anchors.md). Follow `.cursor/rules/database-schema.mdc` and `.cursor/rules/supabase-rls.mdc`.
- Requirements:
  - `posts` holds comments and questions: `id`, `session_id` FK `sessions` `on delete cascade`, nullable `author_id` FK `auth.users` `on delete set null`, `kind` `comment` \| `question`, `is_public` boolean default true, `body`, nullable `audio_path` (used in Phase 6), `start_ref`, `start_offset`, `end_ref`, `end_offset`, `created_at`, `updated_at`. Indexes on `session_id` and `author_id`.
  - CHECKs: `kind = 'comment'` implies `is_public`; `start_ref` and `end_ref` are in the same book; (`start_ref`, `start_offset`) is not after (`end_ref`, `end_offset`); offsets are non-negative character offsets into each verse's plain text, with `end_offset` exclusive. The client sends offsets at word boundaries (decision 012); the database enforces only these character rules.
  - Anchors reference `session_id` plus `verse_ref`, never `passages` or `scripture_verses`. `private.session_covers(session_id, verse_ref)` is true when a passage of the session covers the ref.
  - `private.can_read_post(post_id)`: `stable security definer`. In this step: the session is published and the caller is a member. 5.4 adds the private-question rule.
  - RLS in this step: members read public comments of published sessions in their study. Members insert comments with `author_id = (select auth.uid())`, `kind = 'comment'`, on a published session, with both anchor refs covered by the session. Authors update `body` only (column grant). Authors and the study's leaders delete.
  - A post is **unanchored** when its session no longer covers its `start_ref` or `end_ref`. Nothing is deleted when a passage is removed.
  - `profiles` gains a policy so members read the display name of any author of a post they can read, including members who have left (`spec.md` §5.2). A post whose `author_id` is null shows "Former member."
- Do:
  1. Propose the schema with the `database-schema.mdc` template and stop for approval.
  2. After approval, write one migration with `npm run db:new`.
  3. Add `supabase/tests/posts.test.sql`.
- Do not: question policies, replies, reactions, reports, or voice objects.
- Verify: `npm run check` passes, including `npm run test:db` with these tests:
  1. A non-member reads no posts and cannot insert one.
  2. A member cannot insert a comment as another user, on a draft session, or with an anchor outside the session's passages.
  3. A private comment is rejected by the CHECK.
  4. A member cannot update or delete another member's comment. A leader can delete it.
  5. After the author leaves the study, other members still read the post and the author's display name.
- Done: comments are membership-scoped and anchored by verse identity.

### 5.2 Comment on a span

- [x]
- Depends: 5.1, and `fixes.md` step 28 (text-anchor spike). Human: no. Model: Grok 4.7.
- Libraries: none (decision 012).
- Platforms to verify: web and Expo Go (text selection).
- Decision: [`docs/decisions/012-text-anchors.md`](docs/decisions/012-text-anchors.md) (written by `fixes.md` step 28).
- Requirements: member selects a span by tapping a start word and an end word, types a comment, and sees it near the anchor with display name. Native long-press selection is not used; iOS does not report its range (decision 012). The anchor is `{ startRef, startOffset, endRef, endOffset }`. Posts whose anchor the session no longer covers appear in an "Unanchored" list on the reader instead of disappearing (`spec.md` §8.1).
- Do: tap selection + compose + list on the reader, as decision 012 describes. Copy the pure model and its tests from branch `spike/text-anchors`. Reuse verse components if they already exist.
- Do not: replies, questions, or voice.
- Verify:
  1. Member posts on a phrase in John 1:1; leader sees author display name and the highlighted span.
  2. Leader removes the passage holding that phrase; the comment appears under "Unanchored." Leader adds the passage back; the comment returns to its span.
- Done: anchored public comments work.

### 5.3 Replies

- [x]
- Depends: 5.2. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Decision: [`docs/decisions/007-posts-model.md`](docs/decisions/007-posts-model.md). Follow `.cursor/rules/database-schema.mdc` and `.cursor/rules/supabase-rls.mdc`.
- Requirements:
  - `replies`: `id`, `post_id` FK `posts` `on delete cascade`, nullable `parent_reply_id` FK `replies` `on delete cascade`, nullable `author_id` FK `auth.users` `on delete set null`, `body`, nullable `audio_path`, nullable `deleted_at`, `created_at`, `updated_at`. Indexes on `post_id`, `parent_reply_id`, and `author_id`. `parent_reply_id` is another reply on the same post, so replies may nest. A reply with no parent sits on the post.
  - A reply inherits the visibility of its post: it is readable exactly when `private.can_read_post(post_id)` is true. Members who can read the post insert replies as themselves. Authors update `body` only. Authors and the study's leaders delete.
  - The thread stays on the post's anchor.
  - Deleting a post or reply that still has replies keeps the row, clears `author_id`, `body`, and `audio_path`, and sets `deleted_at`. The reader shows "This comment has been deleted" in italics and no username. A post or reply with nothing under it is removed. Deleting a session or study still removes the thread. `posts` gains nullable `deleted_at` for the same marker.
- Do: propose the schema and stop for approval, then the migration, `supabase/tests/replies.test.sql`, and reply UI.
- Do not: a general study chat.
- Verify:
  1. `npm run check` passes. Tests: a non-member cannot read or insert replies; a member cannot reply as another user; deleting a post that has replies keeps them and leaves the post with no author and an empty body; deleting a post with no replies removes it.
  2. Second member replies, including under another reply; the thread stays under the same span. Deleting that post shows "This comment has been deleted" in italics with no username, and the replies remain.
- Done: comment threads work.

### 5.4 Question visibility

- [x]
- Depends: 5.3. Human: no. Model: Claude Opus 5.5.
- Libraries: none.
- Platforms to verify: none (database tests).
- Decision: [`docs/decisions/007-posts-model.md`](docs/decisions/007-posts-model.md). Follow `.cursor/rules/supabase-rls.mdc`.
- Requirements:
  - Questions are `posts` rows with `kind = 'question'`. Members insert public or private questions under the same anchor rules as comments.
  - `private.can_read_post` and the `posts` SELECT policy: a private question is readable only by its asker and the study's leaders. Other members cannot tell it exists. Its replies follow, through `can_read_post`.
  - Authors may update `is_public` (column grant) in addition to `body`. A `before update` trigger raises when `is_public` changes from true to false; RLS `WITH CHECK` cannot see the old row. `kind` never changes.
- Do: migration + `supabase/tests/questions.test.sql`.
- Do not: UI in this step.
- Verify: `npm run check` passes, including `npm run test:db` with these tests:
  1. A member cannot select another member's private question or its replies.
  2. A leader reads the private question and can reply to it.
  3. Updating a public question to private fails. Updating a private question to public succeeds, and other members then read it.
- Done: privacy is enforced without UI.

### 5.5 Ask questions

- [x]
- Depends: 5.4. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Requirements: compose public or private question on a span. Public list visible to members. Private list visible to asker and leaders only. Asker can convert private → public. The leaders' active private list shows only questions whose asker is still a member (`spec.md` §5.2). Unanchored questions join the "Unanchored" list from 5.2.
- Do: UI on the reader. Replies on public questions for any member; on private, asker + leaders.
- Do not: reactions.
- Verify:
  1. Member posts one public and one private.
  2. Other member sees only the public question.
  3. Leader sees both.
  4. Convert private → public; other member then sees it.
  5. After the asker leaves the study, the leader's active private list no longer shows their private question.
- Done: questions match `spec.md` §7.3.

### 5.6 Reactions schema

- [x]
- Depends: 5.5. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: none (database tests).
- Decision: [`docs/decisions/008-reaction-counts.md`](docs/decisions/008-reaction-counts.md). Follow `.cursor/rules/database-schema.mdc` and `.cursor/rules/supabase-rls.mdc`.
- Requirements:
  - `reactions`: `session_id` FK `sessions` `on delete cascade`, `verse_ref`, `user_id` FK `auth.users` `on delete cascade`, `type` (`happy` `sad` `angry` `confused` `curious`), `created_at`, `updated_at`. Primary key (`session_id`, `verse_ref`, `user_id`), so one type per user per verse. Index on `user_id`.
  - Members insert, update `type` (column grant), and delete their own rows, on a published session in their study, for a `verse_ref` the session covers.
  - **No view over `reactions`.** The only SELECT policy is own rows: `user_id = (select auth.uid())`. It supports `my_reactions`, so the UI can highlight the caller's own choice.
  - `reaction_counts(session_id)`: `stable security definer`, executable by `authenticated`. Raises unless the caller is a member and the session is published. Returns only `verse_ref`, `type`, and `count`, for verses the session covers.
- Do: propose the schema and stop for approval, then the migration and `supabase/tests/reactions.test.sql`.
- Do not: UI copy like "you and 3 others."
- Verify: `npm run check` passes, including `npm run test:db` with these tests:
  1. A non-member gets an error, and no rows, from `reaction_counts`.
  2. A member's `select * from reactions` returns only their own rows, even when others reacted to the same verse.
  3. The output of `reaction_counts` has no `user_id` column (check the function's result columns in the catalog).
  4. A member cannot insert a reaction as another user, on a draft session, or on a verse the session does not cover.
  5. Two members' reactions on one verse count 2 through `reaction_counts`.
- Done: identity cannot leak from the database, and counts are correct.

### 5.7 React to verses

- [x]
- Depends: 5.6. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Decision: [`docs/decisions/008-reaction-counts.md`](docs/decisions/008-reaction-counts.md).
- Requirements: five labeled types with emoticons from `spec.md` §7.4. Whole verses only. One type per user per verse; change or clear allowed. Multi-verse apply sets the same type on each. UI shows counts per type per verse from `reaction_counts`, and highlights the caller's own choice from their own rows.
- Do: verse reaction controls bound to `reaction_counts` and the caller's own rows.
- Do not: show who else reacted. Highlighting your own selection is allowed. Do not show copy that combines your reaction with others, such as "you and 3 others."
- Verify:
  1. Two members react Happy to the same verse → count 2, no names.
  2. One changes to Confused → counts update.
  3. Network tab / query result never includes another user's `user_id` from `reactions`.
- Done: anonymous reactions work.

---

## Phase 6 — Voice

### 6.1 Storage

- [x]
- Depends: 5.7, and `fixes.md` step 29 (voice format spike). Human: no. Model: Claude Opus 5.5. Filter by interaction type (5.8) is parked and does not block voice. Report and edit moved to 7.3a.
- Libraries: none.
- Platforms to verify: none (database and storage tests).
- Decision: [`docs/decisions/007-posts-model.md`](docs/decisions/007-posts-model.md), [`docs/decisions/013-voice-format.md`](docs/decisions/013-voice-format.md). Follow `.cursor/rules/supabase-rls.mdc`.
- Requirements:
  - Private bucket `voice`. Path `{study_id}/{session_id}/{post_or_reply_id}.{ext}`, with the extension from decision 013 (`m4a`; AAC audio, `audio/mp4`).
  - Read: a member who can read the post or reply the object belongs to (`private.can_read_post`), so a private question's audio is as private as its text.
  - Upload: the author of that post or reply, who is a member and `private.is_adult`. Teens cannot upload. The bucket allows only `audio/mp4` and sets a file size limit that fits 90 seconds of AAC.
  - Delete: the author or the study's leaders.
  - The author sets `audio_path` through a column grant after upload. A CHECK requires `body` or `audio_path` on posts and replies.
  - Storage objects do not cascade. Before deleting a post, reply, session, or study, the client removes its voice objects; a failed object delete stops the row delete.
- Do: bucket + policies + `supabase/tests/voice.test.sql`.
- Do not: recorder UI.
- Verify: `npm run check` passes. Storage tests: teen upload denied; non-member read denied; a member cannot read the audio of another member's private question; adult member upload allowed.
- Done: files are permissioned.

### 6.2 Record and play

- [x]
- Depends: 6.1, and `fixes.md` step 29 (voice format spike). Human: no. Model: Claude Sonnet 5.5.
- Decision: [`docs/decisions/013-voice-format.md`](docs/decisions/013-voice-format.md).
- Libraries: `expo-audio`. The web recorder uses the browser `MediaRecorder` API, with the fallback decision 013 names.
- Platforms to verify: web (Chrome and Safari) and Expo Go.
- Requirements: adult can attach a short voice memo to a comment, question, or reply, and play it back. Format is AAC/M4A (`audio/mp4`) on every platform and the maximum duration is 90 seconds (decision 013). Text still allowed.
- Do: `expo-audio` with the `HIGH_QUALITY` preset on native; web `MediaRecorder` with `mimeType: "audio/mp4"`. Hide the record control and show a text-only message when `MediaRecorder.isTypeSupported("audio/mp4")` is false. Stop recording at 90 seconds. Upload after the post or reply row exists.
- Do not: teen recorder. Do not images.
- Verify: adult member records on a comment; adult leader plays it on web or device.
- Done: adult voice works.

### 6.3 Teen restriction and mixed replies

- [x]
- Depends: 6.2. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web and Expo Go.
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

- [x]
- Depends: 6.3. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: none (database tests).
- Requirements: security-definer function, **leaders only**: verses ranked by comments/questions/reactions; reaction type totals; public items by location; private questions separated, with only those whose asker is still a member listed as active (decision 009); current members with vs without attributed posts (comments/questions only, never reactions). No `user_id` from `reactions`.
- Do: SQL + `supabase/tests/facilitation.sql` (member cannot execute; payload has no reaction identity).
- Do not: scores, ranks, or lesson plans.
- Verify: SQL tests pass against fixture data from earlier phases.
- Done: leaders can query evidence.

### 7.2 Facilitate screen

- [x]
- Depends: 7.1. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Requirements: `/facilitate` visible to leaders, 404 or redirect for members.
- Do: render the query. Plain language. No "top student."
- Verify:
  1. Leader can name a high-confusion or high-feeling verse, unanswered public questions, and private questions.
  2. Member cannot open the screen or call the function.
- Done: `spec.md` §13.9 holds.

### 7.3 Discussion plan draft

- [x]
- Depends: 7.2. Human: yes (free Groq API key in function secrets). Model: Grok 4.7.
- Libraries: none in the app. The function imports `npm:@supabase/supabase-js@2` and `npm:zod@4` through Deno and calls the Groq chat API with `fetch`.
- Platforms to verify: web and Expo Go.
- Decision: [`docs/decisions/015-discussion-plan.md`](docs/decisions/015-discussion-plan.md). Follow `.cursor/rules/edge-functions.mdc` and `.cursor/rules/secrets.mdc`.
- External prerequisites: a free Groq API key from console.groq.com, set with `npx supabase secrets set GROQ_API_KEY` in Elizabeth's terminal. Confirm `openai/gpt-oss-120b` is on the free plan before calling it. If it is not, stop and report the free chat model the console lists. Do not switch to a paid model.
- Requirements:
  - The 7.2 screen stays the evidence. A leader of a published session may press "Draft a discussion plan." The product does not draft a plan until that press. Members do not see the control.
  - Edge Function `draft-discussion-plan`. Authorization follows `edge-functions.mdc`. `verify_jwt` stays on. The function builds a client from the caller's `Authorization` header, reads the session through that client, and calls `is_study_leader(target_study_id)`. It then calls `facilitation_summary(session_id)` as the caller. It does not use the service role. This step has no privileged write.
  - Input is `sessionId` only, validated with Zod in `supabase/functions/_shared/`. A body that names another study's session is rejected with `not_a_leader`.
  - The anonymizer is a pure function in `supabase/functions/_shared/`, re-exported so `npm test` can import it. It drops every display name and user id. Public comments and questions become text plus verse references. Private questions stay in their own list, as text plus verse references. Reactions stay type and count. Participation becomes two numbers. The model input has no stand-in such as "Member A."
  - A `web` session may include the passage text already in `scripture_verses`. An `esv` session sends verse references only.
  - The system prompt is the file `supabase/functions/_shared/discussion-plan-prompt.md`, read at request time. Member text is a separate data message, not part of the system prompt. Shorten post bodies so one request stays under 6,000 tokens.
  - The function calls `https://api.groq.com/openai/v1/chat/completions` with `openai/gpt-oss-120b` and the key from `GROQ_API_KEY`. The screen shows the returned text to the leader and labels it as a draft. The draft is not stored.
  - A missing key or an HTTP 429 returns `plan_unavailable`. Any other provider failure returns `plan_failed`. Also return `missing_jwt`, `not_a_leader`, and `invalid_input`. Never return the API key or a raw provider error. When drafting is unavailable, the evidence screen still loads.
- Do: the anonymizer and its unit tests, the function, and the leader button on the facilitate screen.
- Do not: scores, ranks, or a name in the model input. Do not put `GROQ_API_KEY` in the app or in git. Do not store the draft. Do not show it to a member. Do not send a voice memo. Do not call Groq for an ESV session's verse text.
- Verify:
  1. A leader of a published World English Bible session can request a draft and read it on the facilitate screen. The draft does not name a member.
  2. A member does not see the control. A member JWT is rejected with `not_a_leader`. A request with no JWT is rejected. A leader of study A whose body names a session in study B is rejected with `not_a_leader`.
  3. With no `GROQ_API_KEY`, the evidence screen still loads and the draft action reports `plan_unavailable`.
  4. `npm test` shows the anonymizer removes display names and user ids, keeps private questions out of the public list, and sends participation as two counts.
- Done: a leader can ask for a draft discussion plan. The evidence summary remains.

---

## Phase 7a — Social Contract and participation data

These two steps come before the rest of Phase 7b. 7.3a makes the Social Contract enforceable, which `spec.md` §5.3 and §7.5 list as core text interaction. 7.3b gives the evaluation the participation counts the proposal compares with its surveys. Each step names two models and splits at the database tests (see **Models**).

### 7.3a Report and edit

- [ ]
- Depends: 7.11. Human: yes (approve the schema before the migration). Model: Claude Opus 5.5 for the schema, RLS, and functions, then Grok 4.7 for the UI.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Decision: write `docs/decisions/016-reports-and-edits.md` with the approved schema. Follow `.cursor/rules/database-schema.mdc` and `.cursor/rules/supabase-rls.mdc`.
- Already in place: an author can update the `body` of their own post (`posts` "Authors edit their posts"). An author can delete their own post or reply. A leader can delete posts and replies in sessions they lead. A post with replies becomes a tombstone instead of disappearing. This step does not change those rules.
- Requirements:
  - **Edit.** The author of a comment or question can edit its typed text. The anchor, kind, visibility, and voice memo do not change. A text-only post cannot be saved empty. An edited post shows the word Edited after its text, to every reader. The edit time is set by the database, not the client.
  - **Report.** A member can report a public comment or a public question in a study they belong to. A person cannot report their own post, a private question, a deleted post, or the same post twice. A report may carry an optional reason of at most 500 characters. The reporter sees Reported on that post and can withdraw the report.
  - **Leaders review reports.** A leader of the study sees which posts are reported, how many reports each has, and the reasons. A leader does not see who reported. A member cannot read anyone else's report. Leaders read reports through a security-definer function that never returns a reporter id.
  - **Leaders resolve reports.** A leader can delete a reported post with the existing delete. Its reports go with it, including when the post becomes a tombstone. A leader can instead dismiss a post's reports, which removes them.
  - **Where reports show.** On the session, a reported post shows Reported to a leader, with Delete and Dismiss. On the study, a leader sees a Reported posts section with one row per reported post. Each row opens the session. Members see neither.
  - Reports never appear in the facilitation summary, the discussion draft, Activity, or the 7.3b export.
- Proposed schema, to present with the template and approve before any migration:
  - `post_reports`: `id`; `post_id` FK `posts` `on delete cascade`; nullable `reporter_id` FK `auth.users` `on delete set null`; nullable `reason` (1–500 characters, trimmed); `created_at`. Unique (`post_id`, `reporter_id`). Index on `post_id`. Members insert reports as themselves, and select and delete only their own. No client update. Leaders get no direct select.
  - `posts.edited_at timestamptz null`, set by a trigger when `body` changes. No client grant.
  - `study_reports(study_id)`: security definer, leaders of that study only. Returns post id, session id, session title, verse reference, kind, report count, reasons, and newest report time. It skips deleted and tombstoned posts.
  - `dismiss_post_reports(post_id)`: security definer, leaders of the post's study only. Deletes that post's reports.
- Decision for Elizabeth before migrating: reports cover comments and public questions, per `spec.md` §7.5. A report on a reply would need a second table, `reply_reports`, with the same rules, not a column that points at either table. Choose posts only, or posts and replies.
- Do: propose the schema and stop for approval. Then write the migration and `supabase/tests/reports.test.sql`. Then put the edit and report rules in `src/features/interaction/model` with unit tests, add Edit and Report on the comment and question thread, add Reported, Delete, and Dismiss for leaders on the session, and add Reported posts to the study screen.
- Do not: automated filtering, notifications, or a report on a private question. Do not show a reporter to anyone but themselves. Do not change who can delete. Do not let an edit move an anchor, change a kind, or remove a voice memo. Do not add a filter by interaction type; that stays parked in 5.8.
- Verify:
  1. `npm run test:db` passes. A member reports a public comment and a public question. A member cannot report a private question, their own post, a post twice, a post in a study they do not belong to, or as another user. A member cannot read another member's report. A leader reads the count and reasons through `study_reports` and gets no reporter id. A leader of another study gets nothing. Dismiss works only for that study's leaders. Deleting the post removes its reports, including the tombstone case. A client cannot write `edited_at`.
  2. `npm test` covers who sees Edit, Report, Reported, Delete, and Dismiss, and the reason length.
  3. The author edits a comment; every reader sees the new text and Edited. Clearing a text-only comment is refused with a plain message.
  4. A member reports a public question and sees Reported. The leader sees it on the session and on the study, with the reason and without the reporter. Dismiss clears it. Reporting again and then Delete removes the post.
  5. A teen can report and edit. Phone and a wide window show the same controls.
- Done: the Social Contract has a way to be enforced inside the app.

### 7.3b Participation export

- [ ]
- Depends: 7.3a. Human: yes (approve the function before the migration). Model: Claude Opus 5.5 for the function, then Grok 4.7 for the UI.
- Libraries: none. On web the file downloads through the browser. On Expo Go the text goes to React Native's `Share` sheet.
- Platforms to verify: web and Expo Go.
- Decision: add the approved function and columns to `docs/decisions/016-reports-and-edits.md` or a new `017-participation-export.md`. Follow `.cursor/rules/supabase-rls.mdc`.
- Requirements:
  - A leader of a study can export one CSV row per published session in that study. The export is anonymous: no display names, emails, user ids, post text, reasons, or verse-level identities. It contains nothing a leader of that study cannot already see in the app.
  - Columns, in this order: `session_title`, `meeting_date`, `current_members`, `members_who_posted`, `members_who_did_not_post`, `comments_text`, `comments_voice`, `public_questions`, `private_questions`, `replies_text`, `replies_voice`, `reactions_happy`, `reactions_sad`, `reactions_angry`, `reactions_confused`, `reactions_curious`, `verses_in_passage`, `verses_with_any_response`, `posts_before_meeting`, `posts_after_meeting`, `discussion_plan_saved`.
  - A voice item is one with a voice memo, whether or not it also has text. Deleted posts and replies, and tombstones, are not counted. Posts by former members are counted. `members_who_posted` uses the same rule as the facilitation summary: current members with a comment or question, never reactions. `posts_before_meeting` and `posts_after_meeting` are empty when the session has no meeting date.
  - Rows are ordered by meeting date, then creation time. The file is named `qara-participation-<study name>-<date>.csv`. Values are quoted and escaped so a session title with a comma, quote, or line break stays in one cell.
  - The control, Export participation data, is secondary on the study screen and shown only to that study's leaders.
- Proposed function, to present and approve before any migration: `participation_export(study_id)`, security definer, leaders of that study only, returning the columns above. No new table.
- Do: propose the function and stop for approval. Then write the migration and `supabase/tests/participation-export.test.sql`. Then put the CSV builder in `src/features/studies/model/participation-csv.ts` with unit tests, and add the control on the study screen.
- Do not: per-member rows, names, ids, post text, reactions by person, or a timeline that could single out one member. Do not include reports. Do not add surveys, consent, or grouping; `spec.md` §3.2 keeps those outside the product.
- Verify:
  1. `npm run test:db` passes. A leader gets one row per published session with counts that match fixture data. A member, a leader of another study, and a signed-out caller get nothing. The result has no user id, display name, or post text.
  2. `npm test` covers the CSV column order, empty meeting-date columns, and escaping of commas, quotes, and line breaks.
  3. On web, a leader downloads the file and it opens in a spreadsheet with one row per session. On Expo Go, the share sheet opens with the same text.
  4. A member does not see the control.
- Done: the evaluation can compare participation across sessions and groups without hand-written SQL.

---

## Phase 7b — UI pass

One existing screen per step. The screen contract in [`docs/ui-principles.md`](docs/ui-principles.md) goes in the step summary before editing. Voice and visual values come from [`docs/brand-principles.md`](docs/brand-principles.md).

7.11a is the next step. It fills `/activity`, which the menu already opens, and it adds the feed below. Every other step in this phase leaves routes, permissions, and behavior as they are and only changes place, hierarchy, and words. Logo, reaction icons, and the two typeface families wait until Elizabeth supplies them. No new library.

After Verify, mark the step `- [~]` and stop.

### 7.4 Sign in

- [x]
- Depends: 7.3. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Requirements: `/` is arrival. Primary action is Sign in. "We're glad you're here." A person who needs an account can find Create an account without it competing with Sign in.
- Do: state the screen contract, then edit `app/(public)/index.tsx` and the sign-in messages it shows. Put the welcome under the word Qara. Let Sign in span the column, with a hit area of at least 44 by 44 points. Keep Create an account as a quiet link. Use the brand error lines. Update tests that assert the old sentences.
- Do not: a Back control, a new field, or a restyle of Create account.
- Verify:
  1. Signed out, the welcome is visible and Sign in is the primary control.
  2. A failed sign-in says what happened and offers Try again. The message does not blame the person.
  3. Create an account still opens `/sign-up`.
- Done: arrival matches the brand welcome and has one primary action.

### 7.5 Create account

- [SKIP]
- Depends: 7.4. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Requirements: `/sign-up` tells a new reader what this screen is for. Primary action is Create account. Back opens Sign in.
- Do: state the screen contract, then edit `app/(public)/sign-up.tsx` and the messages it shows. Title the screen for the job. Add one plain purpose sentence. Make Back a quiet control, not a second primary button. Use brand error lines. Update tests that assert the old sentences.
- Do not: change the fields, the age rule, or the Social Contract text. Do not teach doctrine.
- Verify:
  1. Back opens `/`.
  2. Create account is the primary control.
  3. An error names the problem and the next step.
- Done: a new reader can tell what this screen is for and how to leave it.

### 7.6 Join

- [SKIP]
- Depends: 7.5. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Requirements: `/join/[code]` names the study once the preview loads. Primary action is Join study. The study's social contract is visible before the person joins. Back opens Sign in when signed out, and Studies when signed in.
- Do: state the screen contract, then edit `app/join/[code].tsx` and the join messages it shows. Use the study name as the title after it loads. Keep Join study primary. Use "Nothing's here yet." only if this screen has an empty state. Use brand error lines for an unknown or failed code. Update tests that assert the old sentences.
- Do not: change `preview_invite` or `join_study`. Do not make the study readable before the person joins.
- Verify:
  1. A valid code shows the study name, then the contract, then Join study.
  2. An invalid code does not name a study and does not blame the person.
  3. Back opens Sign in when signed out, and Studies when signed in.
- Done: joining has a place, one primary action, and the contract before the join.

### 7.7 Studies

- [x]
- Depends: 7.6. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Requirements: `/studies` is home. The list is the body. Opening a study is the way forward. Create and Join are secondary. Sign out is an account action, separate from the list. An adult with no studies sees "Nothing's here yet." and one invitation to create. A teen with no studies sees "Nothing's here yet." and one invitation to join. Teens do not see Create.
- Do: state the screen contract, then edit `app/(app)/studies/index.tsx` and `STUDIES_MESSAGES`. Show the display name when the profile is already loaded. Do not feature the email address. Group Create and Join apart from the list. Make Sign out quiet. Update tests that assert the old empty sentence.
- Do not: a new profile query if the display name is not already available. Do not add a tab or a drawer.
- Verify:
  1. With studies, each row opens that study and shows Member or Leader.
  2. An empty list for an adult invites Create once. An empty list for a teen invites Join once and hides Create.
  3. Sign out still ends the session and is not styled as the primary action.
- Done: home is the list, and account actions sit apart from it.

### 7.8 Create a study

- [SKIP]
- Depends: 7.7. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web.
- Requirements: `/studies/new` is for adults. Primary action is Create study. Back opens Studies. A teen never reaches the form.
- Do: state the screen contract, then edit `app/(app)/studies/new.tsx` and the messages it shows. Add one plain purpose sentence. Make Back quiet. Use brand error lines. Update tests that assert the old sentences.
- Do not: a shared header component yet. Do not change who may create a study.
- Verify:
  1. An adult can open the form, read the purpose, and go back to Studies.
  2. Create study is the primary control.
  3. A teen has no path to this form from Studies.
- Done: creating a study has a place, a purpose, and one primary action.

### 7.9 Study

- [x]
- Depends: 7.8. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web.
- Requirements: `/studies/[studyId]` is titled with the study name. The session list is the body. Back opens Studies. New session, the invite, and member tools are secondary and appear only for a role that can use them. Leaders see "Nothing's here yet." and one invitation to add a session. Members see "Nothing's here yet." with no invitation.
- Do: state the screen contract, then edit the study screen and `STUDY_SESSION_MESSAGES`. Extract `src/components/screen-header.tsx` for the title and Back, and use it here and on Create a study. Put the session list above the invite and the member tools. Update tests that assert the old empty sentence.
- Do not: change role rules, invite creation, or removal. Do not show admin actions to a member.
- Verify:
  1. The title is the study name. Back opens Studies.
  2. A session row opens that session. A leader sees New session. A member does not.
  3. Create a study uses the same header.
  4. Phone width and a wide window show the same destinations.
- Done: a study is a named place whose body is its sessions.

### 7.10 New session

- [x]
- Depends: 7.9. Human: no. Model: Grok 4.7.
- Screen contract:
  ```text
  Job:        Prepare the passage the group will read, and save it as a draft.
  Who:        leader. A member does not get the form.
  Place:      title = New session; Back opens the study
  Primary:    Save draft
  Responses:  none
              Hidden for this role: the form, for a member
  States:     loading — "Loading study…" and Back
              empty — the passage field starts blank, under "This is the passage the group will read."
              error — "Could not load this study. Try again." or "Could not save the draft. Try again."
              denied — "Only leaders can create a session." and Back
              success — the draft is saved and the study opens
  Words:      Back, New session, This is the passage the group will read., Save draft, Passage, Add another passage, Resource, Add another resource, Try again
  ```
- Libraries: none.
- Platforms to verify: web.
- Requirements: `/studies/[studyId]/sessions/new` is for leaders. The passage fields are the body. Primary action is Save draft. Back opens the study. Resources sit after the passages.
- Do: state the screen contract, then edit `app/(app)/studies/[studyId]/sessions/new.tsx`. Use `screen-header`. Title it for the job and add one sentence: this is the passage the group will read. Use open spacing around the passage fields. Use brand error lines.
- Do not: publish from this screen. Do not show the form to a member.
- Verify:
  1. Back opens the study.
  2. Save draft is the primary control, and the passage fields come before resources.
  3. A member has no path here from the study.
- Done: a leader can tell that this screen prepares a passage.

### 7.11 Session

- [x]
- Depends: 7.10. Human: no. Model: Grok 4.7.
- Screen contract:
  ```text
  Job:        Read the passage, then respond on a verse. On a draft, a leader publishes it.
  Who:        member, teen, or leader
  Place:      title = session title; Back opens the study
  Primary:    published — react or comment on a verse; draft — Publish
  Responses:  react, comment, public question, private question, voice for an adult
              Hidden for this role: voice for a teen; Publish, Prepare discussion, and editing for a member
  States:     loading — "Loading session…" and Back
              empty — a passage with no verses still shows its citation and the translation
              error — "Could not load this session. Try again."
              denied — a member does not see leader controls; a teen does not see Record
              success — the reaction or comment stays on the verse
  Words:      Back, Hide tools, Show tools, Publish, Prepare discussion, Happy, Sad, Angry, Confused, Curious, World English Bible, ESV
  ```
  Hiding tools (UDL 1.1, 7.4) leaves the passage, the translation name, and the meeting date. Reaction drawings sit beside the words (UDL 2.4). The translation name stays when tools are hidden because the words of the passage depend on it (UDL 2.3).
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Requirements: the passage is the body. The title is the session title. Back opens the study. On a published session the primary action is responding on a verse. On a draft the leader's primary action is Publish. Prepare discussion and editing are secondary and leaders only. Chrome other than the passage can be hidden and brought back; the control is labeled with words. The translation name is visible. Reaction choices keep the words happy, sad, angry, confused, and curious. Teens do not see voice.
- Do: state the screen contract, then edit the session screen and the passage list it renders. Use `screen-header`. Add one passage type size in `global.css` for the invitation role, still on the platform font. Space the passage with `lg` and `xl`. Move Publish, Prepare discussion, and editing below the passage or into the chrome that can hide. Rename the Facilitate control to Prepare discussion. Update tests that assert the old labels.
- Do not: a font package, a logo, or new reaction icons. Do not change anchors, reaction anonymity, or who may record. Do not hide the passage.
- Verify:
  1. A member can read the passage, react to a verse, and leave a comment. Each control has a plain label.
  2. Hiding chrome hides the tools and leaves the passage. Bringing chrome back restores Back.
  3. A teen does not see a voice control. An adult does, on a comment or question.
  4. A leader sees Prepare discussion and, on a draft, Publish. A member sees neither.
  5. Large text still shows the title, Back, and the primary action. Phone and a wide window show the same destinations.
- Done: the session is a passage a person can read, with tools that can step out of the way.

### 7.11a Activity

- [~]
- Depends: 7.11. Human: no. Model: Grok 4.7.
- Screen contract:
  ```text
  Job:        See recent comments and questions from the studies you belong to.
  Who:        member, teen, or leader
  Place:      title = Activity; no Back. The menu leaves this screen.
  Primary:    open a comment or question in its session
  Responses:  none. This screen does not compose.
              Hidden for this role: another person's private question, unless the viewer leads that study
  States:     loading — "Loading activity…"
              empty — "Nothing's here yet."
              error — "Could not load activity. Try again."
              denied — a signed-out person does not reach this screen
              success — the list shows the newest matching comments and questions
  Words:      Activity, All studies, 1 day, 7 days, 30 days, 3 months, Comment, Question, Private question, Former member, Try again
  ```
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Requirements: `/activity` replaces the Coming soon stub. It lists public comments and public questions on published sessions in studies the viewer belongs to, each with the verse it was posted on. A private question is included for a leader of that study, and for the person who asked it. Another member does not see it. Replies, reactions, and deleted posts are not listed. The viewer can limit the list to one study. All studies is the default. The time frame choices are 1 day, 7 days, 30 days, and 3 months, counted as 1, 7, 30, and 90 days. The default is 7 days. The list is newest first. The first page is the most recent 100 items inside that window. If the window has more than 100, scrolling to the end of the list loads the next 100 from the same window, and does not add anything older than the window. Changing the study or the time frame starts the list over. Each row shows the kind, the words, the author's display name, the verse, the session title, and the study name. A missing author is "Former member." A private question is labeled Private question. Opening a row opens that session.
- Do: keep the screen contract above, then replace the body of `app/(app)/activity.tsx`. Put the window, the study filter, the page size, and who may see a private question in `src/features/activity/model`, with unit tests in `tests/features/activity/`. Read posts through the caller's existing `posts` SELECT policy. Use the citation helper already used on the session for the verse. A span that crosses verses shows the span. Use `ScreenHeader` with the title Activity and no Back. Keep the study and time-frame controls above the scrolling list, as two menus that open under the control: the time frame on the left and the studies on the right.
- Do not: a new table, index, policy, or RPC. If the paged feed cannot be read with the caller's grants, stop and propose the query. Do not migrate. Do not list replies or reactions. Do not change who can read a private question. Do not add a date picker, a window shorter than 1 day, or a window longer than 3 months. Do not add a feed library. Do not compose, record, or reply from this screen. Do not change the menu.
- Verify:
  1. `npm test` covers the feed rules: public comments and questions inside the window, the study filter, newest first, a page of 100, a next page that stays inside the window, a private question visible to its asker and to a leader of that study, and hidden from another member.
  2. Signed in as a member, Activity shows public comments and questions from the last 7 days across that person's studies. Each row names the verse. Another member's private question is absent.
  3. Choosing one study, or 1 day, 30 days, or 3 months, replaces the list. All studies and 7 days are selected when the screen opens.
  4. When the window has more than 100 items, the first screen shows 100. Scrolling to the end loads more from that window and does not show anything older than the window.
  5. A leader sees private questions for sessions they lead, labeled Private question. A private question from a study where that person is only a member stays hidden, except one they asked.
  6. Opening a row opens that session. An empty window says "Nothing's here yet." A failed load says "Could not load activity. Try again."
  7. Phone and a wide window show the same filters and the same list.
- Done: Activity is a feed of the comments and questions this person is allowed to read.

### 7.12 Prepare discussion

- [ ]
- Depends: 7.11. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Requirements: `/facilitate` is titled Prepare discussion. The body is where the group is confused, engaged, or silent. Back opens the session. Draft a discussion plan is secondary. Members cannot open the screen.
- Do: state the screen contract, then edit `facilitate.tsx` and the labels it shows. Use `screen-header`. Replace the word Facilitate with Prepare discussion. Keep the evidence groups in plain language. Use brand error lines. Update tests that assert the old label.
- Do not: scores, ranks, or a stored draft. Do not show the screen to a member.
- Verify:
  1. A leader can name a confusing verse and a loved verse, and can request a draft. The screen does not list every verse that has no response.
  2. Back opens the session.
  3. A member cannot open the screen.
- Done: the leader screen reads as help preparing the conversation.

### 7.13 Practices stub

- [ ]
- Depends: 7.12. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web.
- Requirements: `/practices` is not a destination. A signed-in visit lands on Studies. The route stays reserved for P2.
- Do: redirect `app/(app)/practices.tsx` to `/studies`. Keep the Studies anchor in `app/(app)/_layout.tsx`. Update tests that expect the Coming soon stub.
- Do not: delete the route, add practice content, or add a tab.
- Verify:
  1. Opening `/practices` while signed in shows Studies.
  2. No screen links to Practices.
  3. `npm test` passes.
- Done: the stub is not a place a person can get stuck.

---

## Phase 8 — Evaluation

### 8.1 Account deletion

- [ ]
- Depends: 7.13. Human: yes (delete the account by hand). Model: Composer 2.5.
- Libraries: none.
- Platforms to verify: web.
- External prerequisites: Supabase dashboard access to Auth users and Storage.
- Decision: [`docs/decisions/009-deletion-semantics.md`](docs/decisions/009-deletion-semantics.md).
- Requirements: Elizabeth deletes an account by hand (school version; self-service deletion is Parked). The outcome still follows `spec.md` §5.2 and §11.1, through the `on delete` clauses set in earlier steps:
  - `profiles`, `profile_private`, `study_members`, `study_removals.user_id`, `reactions`, and `invite_sends`: `on delete cascade`.
  - `posts.author_id`, `replies.author_id`, `reports.reporter_id`, `invites.created_by`, and `study_removals.removed_by`: `on delete set null`. Posts and replies show "Former member."
  - Private questions from the user drop out of leaders' active lists through the membership checks in 5.5 and 7.1.
  - Deleting the only admin of a study fails with `last_admin` (3.1). The admin designates another admin or deletes the study first.
- Do (agent): write `docs/runbooks/delete-account.md`: (1) a SQL query that lists the user's voice objects from `posts` and `replies`; (2) delete those objects in the dashboard, because Storage does not cascade; (3) delete the Auth user in the dashboard; (4) what a `last_admin` error means and what to do.
- Do (human): follow the runbook for a fourth throwaway user who commented, reacted, and recorded a voice memo.
- Do not: hard-delete public discussion text. Build a `delete-account` Edge Function.
- Verify: after the deletion, the leftover comment shows "Former member"; reaction counts drop; the voice object is gone; no email or display name remains for that user.
- Done: deletion matches the spec.

### 8.2 Acceptance loop

- [ ]
- Depends: 8.1. Human: yes (run the click-through). Model: Composer 2.5 for `ACCEPTANCE.md`, then Grok 4.7 for fixes.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- External prerequisites: a phone with Expo Go, or a simulator.
- Requirements: `spec.md` §13 items 1–10 on web and on one mobile client.
- Do (agent): write `ACCEPTANCE.md` as a checkbox list copied from §13, with fixture names filled in. Fix any failure. Do not add features.
- Do (human): perform the loop.
- Verify: every §13 box checked on web; same loop once on Expo Go or a simulator.
- Done: the product loop works without dashboard edits.

### 8.3 Evaluation web host

- [ ]
- Depends: 8.2. Human: yes (promote the 3.4a preview deploy). Model: Composer 2.5.
- Libraries: none.
- Platforms to verify: web.
- External prerequisites: the host account from 3.4a.
- Requirements: public https URL. `/join/[code]` works on that origin. Env points at the same Supabase project.
- Do: promote the 3.4a preview deploy to the evaluation URL. Document the URL in `README.md`.
- Do not: App Store / Play Store.
- Verify: a signed-out browser on the hosted URL can open an invite link and complete join.
- Done: evaluators have a URL.

### 8.4 Empty and error states

- [ ]
- Depends: 8.3. Human: no. Model: Composer 2.5.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Requirements: 7.4–7.13 already set empty and error voice. This step fills any gap: empty studies list, empty session, failed passage add, failed invite, offline or sign-in error. Teen and adult copy stay correct. A failed ESV fetch stays parked with 4.5.
- Do: fix copy that still misses [`docs/brand-principles.md`](docs/brand-principles.md). Leave the 7.4–7.13 layout as it is.
- Verify: force each error once; the app explains what to do next.
- Done: P0/P1 is evaluation-ready.

### 8.5 Evaluation checklist

- [ ]
- Depends: 8.4. Human: yes. Model: Composer 2.5.
- Libraries: none.
- Platforms to verify: none (checklist).
- External prerequisites: the current ESV API terms page and Supabase dashboard access.
- Requirements: Elizabeth confirms each item.
  - Re-read the ESV API terms and confirm the app's use (caching, attribution, limits) still complies.
  - Wake the Supabase project before each demo. Free projects pause when idle.
- Deferred (school version, listed in Parked): enable Supabase email confirmation, set Site URL and redirect URLs including `/join/*` and `/reset-password`, set the Auth password policy from 2.5, and point Supabase Auth SMTP at Resend. The `@example.com` test users cannot receive confirmation email.
- Verify: Elizabeth checks both items.
- Done: evaluators will not hit a paused project or a terms violation.

---

## Parked

Do not open these until Phase 8 is `[x]` and the human says so.

### P2 Practices

- [ ] parked
- Specify one practice (prayer, memorization, or worship), then add tables and `/practices` UI. Private to the user. No grading.

### Self-service account deletion

- [ ] parked
- Users delete their own account (`spec.md` §11.1). A `delete-account` Edge Function authorizes the caller, refuses with `last_admin` while the caller is a study's only admin, deletes the caller's voice objects, and then deletes the Auth user with the service role. Deferred from `fixes.md` step 20 (decision 009) because only test accounts use the app during evaluation; `plan.md` 8.1 is a manual runbook instead.

### Auth hardening

- [ ] parked
- Enable email confirmation. Set Site URL and redirect URLs, including `/join/*` and `/reset-password`. Set the Auth password policy to the 2.5 rules (minimum length 8 and `lower_upper_letters_digits`). Point Supabase Auth SMTP at Resend. Deferred from `fixes.md` step 15 because the `@example.com` test users cannot receive mail. `plan.md` 2.5 and 2.6 cover the app and the local stack; this step is the hosted project.

### P3 and stores

- [ ] parked
- Templates, translations beyond the World English Bible and ESV, leader-only notes, notifications, App Store, Play Store.

### 4.5 ESV as a session translation

- [ ] parked
- Gate: Elizabeth has an ESV API key. Until she says so, skip this step.
- Depends: 4.4, and `fixes.md` step 30 (ESV response parser). Human: yes (ESV API key in function secrets, and the fixture fetch in step 30). Model: Grok 4.7.
- Libraries: none in the app. The function imports `npm:@supabase/supabase-js@2` and `npm:zod@4` through Deno.
- Platforms to verify: none (function calls through `npx supabase functions serve` or the deployed function).
- External prerequisites: an ESV API key from api.esv.org, set with `npx supabase secrets set` in Elizabeth's terminal.
- Decision: [`docs/decisions/014-web-then-esv.md`](docs/decisions/014-web-then-esv.md) and [`docs/decisions/006-verse-identity.md`](docs/decisions/006-verse-identity.md). Follow `.cursor/rules/edge-functions.mdc`.
- Requirements:
  - `fetch-passage` takes `sessionId`, `startRef`, and `endRef` for a session whose translation is `esv`. A `web` session is rejected. Validation follows 4.2's verse checks.
  - Authorization follows `edge-functions.mdc`. `verify_jwt` stays on. The function builds a client from the caller's `Authorization` header, reads the session through RLS to get its `study_id`, and calls `is_study_leader(target_study_id)` from 3.5. A session the caller cannot read is treated as `not_a_leader`.
  - Limits, checked before any ESV call with `countVersesInRange` and `getBookVerseCount`, count only `scripture_verses` rows where `translation = 'esv'`: the range has at most 500 verses and less than half its book. After adding the range's uncached verses, those ESV rows are at most 500 in total and less than half of any book. If a limit fails, refuse with `range_too_large` or `cache_full`. The function does not evict. WEB rows do not count.
  - The function calls api.esv.org with the key from function secrets, parses the response with the step 30 parser, and checks that the parsed `verse_ref`s match the requested range.
  - The service-role client is used only for the named privileged write: `add_esv_passage(session_id, start_ref, end_ref, verses)`, a security-definer function executable by `service_role` only, which upserts `scripture_verses` for `esv` and inserts the `passages` row in one transaction.
  - Returns `{ passageId, verses: { verseRef, text }[] }`. Errors return a short code (`missing_jwt`, `not_a_leader`, `invalid_input`, `range_too_large`, `cache_full`, `esv_failed`). Never return the API key or a raw ESV error.
  - An ESV session's reader shows the Crossway notice and an esv.org link. A WEB session keeps the notice from 4.4.
- Do: the function, the migration for `add_esv_passage`, and unit tests for the limit checks.
- Do not: download a whole ESV book. Do not call ESV from the client. Do not change the translation of a session that already has passages.
- Verify:
  1. `npm run check` passes.
  2. John 1:1–5 returns 5 verses. John 1:50–2:2 returns 4 verses across the chapter break.
  3. An oversized range and a nonexistent verse (John 1:52) are rejected before any ESV call.
  4. A fetch that would push ESV rows past 500 verses is refused with `cache_full`. WEB rows do not count toward that cap.
  5. A member JWT (not a leader) is rejected with `not_a_leader`.
  6. A request with no JWT is rejected.
  7. A leader of study A whose body names a session in study B is rejected with `not_a_leader`.
- Done: a new session can use ESV, within the license limits. WEB sessions stay on the World English Bible.

### 5.8 Filter by interaction type

- [ ] parked
- Depends: 5.7. Human: no. Model: Grok 4.7.
- Libraries: none.
- Platforms to verify: web and Expo Go.
- Decision: [`docs/decisions/007-posts-model.md`](docs/decisions/007-posts-model.md). Follow `.cursor/rules/database-schema.mdc` and `.cursor/rules/supabase-rls.mdc`.
- Requirements:
  - Filter verses by interaction type (comments, questions, each reaction). Edit, delete, and report moved to 7.3a.
- Do: the filter control and its unit tests. No automated filter.
- Do not: facilitation summary screen.
- Verify:
  1. `npm run check` passes.
  2. Filter "Confused" hides verses with none.
- Done: a reader can find verses by interaction type.

---

## Halt conditions

Stop the current step and report if:

- A secret would need to go in the client or in git.
- An ESV call would push `scripture_verses` rows with `translation = 'esv'` past 500 verses or half of any book.
- A query would return another user's reaction `user_id` to a client.
- A teen could create a study, become a leader or admin, or upload audio.
- The step needs a dashboard action you cannot perform.
