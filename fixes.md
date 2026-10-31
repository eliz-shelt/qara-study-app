# fixes.md

Executable fix list from the architecture review of Oct 22, 2026. Each step fixes one or more review findings, named by ID (for example `S1` or `D3`). Each step summarizes its finding, so a step stands on its own. Product rules: [`spec.md`](spec.md). Build steps: [`plan.md`](plan.md).

`plan.md` is paused at step 2.1 until Phases A–D in this file are `- [x]`. Phase E steps have gates tied to later `plan.md` steps. Phase F closes this file.

Step numbers here are plain integers (`step 7`). `plan.md` steps keep their decimal numbers (`plan.md 2.1`).

## School version

This app ships first as a school project: a high-fidelity version of the `spec.md` §13 acceptance loop that is safe and easy to use, but not production-hardened. Steps that protect data (row-level security, age rules, membership, private questions, reaction anonymity) stay in full. Production hardening, process overhead, and engineering beyond §13 are deferred or simplified.

A **School version** line on a step overrides that step's Requirements, Do, and Verify where they conflict. Deferred work is not lost: it moves to the `plan.md` Parked section when step 31 closes this file.

## Resume

1. Read this section and **Standing rules**.
2. Find the first step that is not `- [x]`.
   - `- [~]` means the step is awaiting Elizabeth's review. Stop and ask her to review it.
   - `- [ ]` is the step to do. If its **Gate** is not met, skip this file and follow `plan.md`.
3. Do only that step. Do not "while I'm here" extra work.
4. If the step says **Human: decision**, present the step's options (use the AskQuestion tool when available), mark the recommended option, and wait. Record the answer in the named decision record, then finish the step.
5. If the step says **Human: yes**, stop and tell Elizabeth exactly what to do.
6. Run that step's **Verify**. If it fails, fix or stop and report. Do not change the checkbox.
7. Change the step's `- [ ]` to `- [~]`. Elizabeth changes it to `- [x]` when she commits.
8. Stop. Summarize what changed, what Elizabeth must decide or click, and the recommended model for the next step.

## Standing rules

- Every rule in `.cursor/rules` applies. When this file has open steps whose Gate is met, agents follow **Resume** here before `plan.md` (see `agent-workflow.mdc`).
- Do not start `plan.md` steps.
- Do not create product tables or product migrations. Phase C changes plan text and decision records only. The only migration this file allows is the test-extension migration in step 10, and Elizabeth must approve it before it is applied.
- Do not add libraries unless the step names them. If a step needs a library it does not name, stop and ask.
- Do not put secrets in git, chat, or logs. Elizabeth types Supabase access tokens, database passwords, and provider keys into her own terminal or the Supabase dashboard.
- Keep runtimes and CLIs in `.tools` and this repo's `node_modules`.
- When a step records a decision, write `docs/decisions/NNN-short-title.md` (Context, Options, Decision, Consequences) and update the document that owns that topic in the same step.
- Each step names a recommended **Model**. Elizabeth chooses the model. Do not switch models yourself.
- From step 4 on, every Verify starts with `npm run check`.
- Follow a step's **School version** line when it conflicts with the rest of the step. Do not build deferred work.

## Models

| Model             | Use for                                               |
| ----------------- | ----------------------------------------------------- |
| Claude Opus 5.5   | Schema, RLS, privacy, and Edge Function authorization |
| Claude Sonnet 5.5 | App code, plan and documentation rewrites, spikes     |
| Composer 2.5      | Tooling, config, and mechanical edits                 |

## Finding map

| Finding | Summary                                       | Steps      |
| ------- | --------------------------------------------- | ---------- |
| S1      | Join by direct insert; removed members rejoin | 11, 14     |
| S2      | Teen can edit own birthdate                   | 11, 12     |
| S3      | Display names vs private birthdates           | 12         |
| S4      | Non-atomic sign-up; gate ignores profile      | 12, 25     |
| S5      | Reaction counts view leaks or undercounts     | 11, 19     |
| S6      | RLS tests untrustworthy; no migration path    | 8, 9, 10   |
| S7      | No native session persistence                 | 21, 24     |
| S8      | Native text selection has no ranges           | 28         |
| S9      | Invite design conflicts; email cannot deliver | 14, 15     |
| S10     | Edge Function authorization unspecified       | 11, 16     |
| S11     | Query cache survives sign-out                 | 26         |
| S12     | Email confirmation never re-enabled           | 15         |
| T1      | No lint, hooks, or CI                         | 4, 6, 7    |
| T2      | No secret scan; sandbox too broad             | 5, 6       |
| D1      | Verse identity tied to cache rows             | 17         |
| D2      | Polymorphic replies and reports               | 11, 18     |
| D3      | Deletion semantics decided too late           | 11, 20     |
| D4      | Age rule in two places and time zones         | 13         |
| D5      | RLS recursion and per-row cost                | 11, 14     |
| C1      | Session gate defects                          | 25         |
| C2      | Nullable, untyped client; no data-access home | 9, 23      |
| N1      | Small code nits                               | 4, 27      |
| P1      | Unnamed libraries vs "no libraries" rule      | 21         |
| P2      | Docs disagree                                 | 2, 3, 22   |
| P3      | Checkbox set before human review              | 1, 2, 7    |
| P4      | Riskiest unknowns scheduled last              | 21, 29, 30 |

## Halt conditions

Stop the current step and report if:

- A secret would need to go in the client, in git, or in chat.
- A change would create or alter a product table outside an approved `plan.md` step.
- A test passes only because it runs as `postgres` or with the service role.
- A fix would let a client write `study_members`, a role, or a birthdate directly.
- A query or function would return reaction `user_id` to a client.

---

## Phase A — Workflow and guardrails

### 1 Settle plan.md step 1.2

- [x]
- Fixes: P3. Depends: none. Human: yes. Model: none.
- Requirements: the uncommitted step 1.2 work (`src/features/auth/**`, `tests/features/auth/**`, `app/_layout.tsx`, `app/sign-up.tsx`, and the `plan.md` checkbox) is either committed or reopened. Step 25 fixes its known defects; this step does not.
- Do (human): run `plan.md` 1.2 **Verify** yourself on web. If it passes, commit the diff. If it fails, set `plan.md` 1.2 back to `- [ ]` and discard or stash the work. Commit `fixes.md` separately.
- Do not: edit the gate code in this step.
- Verify: `git status` shows no uncommitted step 1.2 files, and `fixes.md` is committed.
- Done: fixes start from a clean tree.

### 2 Review workflow and checkbox states

- [x]
- Fixes: P3, P2. Depends: 1. Human: no. Model: Composer 2.5.
- Requirements: agents set `- [~]` after Verify passes. Only Elizabeth sets `- [x]`. Agents check `fixes.md` before `plan.md`. Checkbox lines no longer contain the word "pending."
- Do:
  1. In `.cursor/rules/agent-workflow.mdc`, replace the first bullet with: "If `fixes.md` has a step that is not `- [x]` and whose Gate is met, follow the `fixes.md` Resume section. Otherwise, do only the first unchecked `- [ ]` step in `plan.md`." Replace "change that step to `- [x]`" with "change that step to `- [~]`; Elizabeth sets `- [x]` when she commits." Update the example block to match.
  2. In `plan.md` **Resume**, make steps 2 and 5 match the rule and define `- [~]`. Replace every `- [x] pending` with `- [x]` and every `- [ ] pending` with `- [ ]`. Leave `- [ ] parked` unchanged.
  3. In `strategy.md` **Default loop**, say that Elizabeth changes `- [~]` to `- [x]` in the commit, and that `fixes.md` comes before `plan.md` while it has open steps.
- Do not: change any step's content.
- Verify:
  1. `rg "\] pending" plan.md` returns nothing.
  2. `agent-workflow.mdc`, `plan.md` Resume, and `strategy.md` describe the same checkbox states.
- Done: the human gate is explicit in every workflow document.

### 3 Decision log and naming convention

- [x]
- Fixes: P2. Depends: 2. Human: decision. Model: Composer 2.5.
- Problem: Elizabeth's Cursor user rule says functions use PascalCase. The `code-quality.mdc` example (`isTeen`) and all existing code (`isTeen`, `readRequiredParam`, `sessionGateRedirect`) use camelCase. Agents receive both rules.
- Options:
  1. **Recommended:** camelCase functions and variables; PascalCase React components, classes, types, and interfaces; UPPER_CASE module constants and env vars; kebab-case files and directories.
  2. PascalCase for every function, as the user rule says. Rename existing functions and update tests.
- Do:
  1. Create `docs/decisions/README.md` with the record format (Context, Options, Decision, Consequences) and the numbering scheme.
  2. Write `docs/decisions/001-naming-convention.md`.
  3. Add a **Naming** section to `.cursor/rules/code-quality.mdc` that states the chosen convention with one good and one bad example.
  4. If option 2 is chosen, rename existing functions and update their tests.
- Do (human): update your Cursor user rule to match. Agents cannot edit user rules.
- Verify:
  1. `npx tsc --noEmit` and `npm test` pass.
  2. The decision record exists, and `code-quality.mdc` names the convention.
- Done: one naming convention, written down once.

### 4 Lint and format

- [x]
- Fixes: T1, N1. Depends: 3. Human: no. Model: Composer 2.5.
- Libraries: `eslint`, `eslint-config-expo`, `typescript-eslint`, `eslint-plugin-jsdoc`, `eslint-plugin-check-file`, `prettier`, `eslint-config-prettier`.
- Requirements:
  - Flat config `eslint.config.js` that extends `eslint-config-expo/flat` and enables type-aware `typescript-eslint` with these rules set to `error`:
    - `@typescript-eslint/consistent-type-imports` with `prefer: "type-imports"` and `fixStyle: "separate-type-imports"`.
    - `@typescript-eslint/no-explicit-any`.
    - `@typescript-eslint/no-floating-promises` with `ignoreVoid: false`.
    - `@typescript-eslint/naming-convention` matching decision 001.
    - `check-file/filename-naming-convention` and `check-file/folder-naming-convention` for kebab-case, allowing Expo Router names such as `[code]`, `(app)`, and `_layout`.
    - `jsdoc/require-jsdoc` for every function declaration, class, type alias, and interface, exported or not.
  - Prettier config, plus `eslint-config-prettier` so the two do not conflict.
  - Scripts: `lint`, `format`, `format:check`, `typecheck` (`tsc --noEmit`), and `check` (`lint`, `format:check`, `typecheck`, `test`, in that order). Later steps append to `check`.
- Do: install, configure, and fix every existing violation. Known violations:
  - `import { type Session }` in `src/features/auth/use-auth-session.ts`.
  - `void supabase.auth.getSession().then(...)` with no rejection handler in the same file. Add a `.catch` that sets the error state. Step 25 restructures this hook.
  - Missing JSDoc on private helpers in `src/lib/age.ts` and `src/features/auth/model/session-gate.ts`.
- Do not: refactor beyond what the rules require. Do not add inline `eslint-disable` comments to pass.
- Verify:
  1. `npm run check` exits 0.
  2. `rg "eslint-disable" app src tests` returns nothing.
- Done: the written code-quality rules are enforced by a command.

### 5 Secret scan and sandbox trim

- [x]
- Fixes: T2. Depends: 4. Human: no. Model: Composer 2.5.
- Libraries: `secretlint`, `@secretlint/secretlint-rule-preset-recommend`.
- Requirements:
  - `.secretlintrc.json` with the recommended preset. `.secretlintignore` excludes `node_modules`, `.tools/node`, and `package-lock.json`.
  - Script `secrets` scans tracked files. Append it to `check`.
  - Remove `api.esv.org`, `www.esv.org`, and `api.resend.com` from `.cursor/sandbox.json`. Edge Functions call those hosts from Supabase, not from this machine.
- Do not: read, print, or scan `.env.local` to test the scanner.
- Verify:
  1. `npm run check` passes.
  2. A temporary tracked file containing a fake private-key block makes `npm run secrets` fail. Delete the file afterward.
- Done: a pasted key fails the check before it reaches git.

### 6 Git hooks and CI

- [x]
- Fixes: T1, T2. Depends: 5. Human: yes (confirm the CI run). Model: Composer 2.5.
- Libraries: `lefthook`.
- Requirements:
  - `.node-version` holds the Node version. `.tools/setup-node.sh` reads it instead of a hardcoded default, so CI and local use one value.
  - `lefthook.yml` runs `npm run check` on pre-commit. A `prepare` script runs `lefthook install`.
  - If the `origin` remote is GitHub, add `.github/workflows/check.yml`: checkout, `actions/setup-node` with `node-version-file: .node-version`, `npm ci`, `npm run check`. If the remote is not GitHub, stop and ask which CI to use.
- Do not: use `--no-verify`, ever.
- Verify:
  1. A commit with a deliberate lint error is blocked. Revert the error.
  2. Elizabeth pushes and sees the workflow pass.
- Done: every commit and push runs the same check.

### 7 Cursor stop hook (optional)

- [x] skipped
- Fixes: T1, P3. Depends: 6. Human: decision (keep or skip). Model: Composer 2.5.
- Decision: skip the stop hook. Elizabeth invokes **`/verify`** at the end of a step before commit; see `strategy.md` Default loop step 6 and `.cursor/skills/verify/SKILL.md`.
- Requirements: when an agent turn ends, `npm run check` runs and failures are reported back to the agent. The hook sources `.tools/activate.sh`.
- Do: read the `create-hook` skill, then add `.cursor/hooks.json` and a script under `.cursor/hooks/`.
- Verify: introduce a deliberate type error, end an agent turn, and confirm the hook reports it. Revert the error.
- Done: agents cannot report "done" with a failing check unnoticed. Elizabeth may mark this step `- [x] skipped`.

---

## Phase B — Database toolchain

### 8 Choose the RLS test harness

- [x]
- Fixes: S6. Depends: 4. Human: decision. Model: Claude Opus 5.5.
- Problem: the Supabase SQL editor runs as `postgres`, which bypasses RLS, so a policy test run there proves nothing. `plan.md` also names the wrong command; it is `supabase test db`, not `supabase db test`.
- Options:
  1. **Recommended:** Supabase CLI local stack with pgTAP (`supabase start`, `supabase test db`). Real Postgres, isolated, and each test rolls back. Requires Docker Desktop or Colima on the Mac, which is a machine install outside `.tools`.
  2. No Docker: Jest integration tests through `supabase-js` against the hosted project, signing in as throwaway users. Tests the real API surface, but runs slower, leaves users in the hosted project, needs test credentials in `.env.local`, and cannot run in CI without secrets.
- Do:
  1. Write `docs/decisions/002-rls-test-harness.md`.
  2. If option 1 is chosen, add a Docker exception to `.cursor/rules/local-env.mdc` with the reason.
- Verify: the decision record exists and `local-env.mdc` matches it.
- Done: one trusted way to test policies.

### 9 Supabase CLI and migration workflow

- [x]
- Fixes: S6, C2. Depends: 8. Human: yes (login and link). Model: Claude Sonnet 5.5.
- Libraries: `supabase` (CLI, devDependency).
- Requirements:
  - `supabase/` with `config.toml`, `migrations/`, and `tests/`.
  - Scripts: `db:new` (`supabase migration new`), `db:push`, `db:types` (`supabase gen types typescript --linked > src/lib/database.types.ts`), and with option 1 from step 8, `db:start` and `db:stop`.
  - Migrations reach the hosted project only from files in git. Nobody pastes schema SQL into the dashboard.
- Do (agent): install the CLI, run `npx supabase init`, add the scripts, and generate the types file (the public schema is empty for now).
- Do (human): in your own terminal, run `npx supabase login` and `npx supabase link --project-ref <ref>`. Type the database password there, not in chat.
- Do not: create tables. Commit access tokens or the database password.
- Verify:
  1. `npx supabase --version` prints a version.
  2. `npm run db:types` writes `src/lib/database.types.ts`, and `npm run check` passes.
  3. `npx supabase migration list` shows local and remote in sync.
- Done: schema changes have a repeatable path from git to the project.

### 10 RLS test harness smoke test

- [x]
- Fixes: S6. Depends: 9. Human: decision (approve the extension migration). Model: Claude Opus 5.5.
- Requirements, by the option chosen in step 8:
  - Option 1: pgTAP tests in `supabase/tests/*.test.sql`. Test helpers (basejump `supabase-test-helpers` or hand-written functions in a `tests` schema) create users and impersonate them with `set local role authenticated` and `request.jwt.claims`. Every test file runs in a transaction and rolls back. Enabling `pgtap` and the helpers is one migration that creates no product tables. Propose it and stop for approval before applying.
  - Option 2: `tests/db/*.test.ts` in a separate Jest project run by `npm run test:db`, with helpers that sign up throwaway users and delete them afterward.
- Do: build the harness and one smoke test proving impersonation works: as user A, `auth.uid()` returns A's id; as `anon`, it returns null. Add `test:db`. With option 1, append it to `check`. With option 2, keep it out of pre-commit and document how to run it.
- Do not: create product tables.
- Verify:
  1. `npm run test:db` passes.
  2. Changing the expected id makes it fail.
- Done: later schema steps can prove denied access.

### 11 Database and Edge Function rules

- [x]
- Fixes: S1, S2, S5, S10, D2, D3, D5. Depends: 10. Human: no. Model: Claude Opus 5.5.
- Requirements:
  1. New `.cursor/rules/supabase-rls.mdc` (globs `supabase/**/*.sql`) that states:
     - RLS is enabled on every table in an exposed schema.
     - Privileged transitions (join a study, grant or revoke leader, remove a member, publish, delete an account) go through security-definer RPCs. Clients never write membership or role tables directly.
     - Membership checks call `is_study_member(study_id)` and `is_study_leader(study_id)`, which are `stable security definer` functions with `set search_path = ''` in a schema PostgREST does not expose. Policies on `study_members` never query `study_members` directly, because that raises "infinite recursion detected in policy."
     - Policies write `(select auth.uid())`, not a bare `auth.uid()`.
     - Every column a policy filters on has an index.
     - Updates use column-level grants. Each table lists which columns clients may write.
     - Policies never read authorization data from `auth.jwt() -> 'user_metadata'`, because users can edit it.
     - A view over an RLS table states `security_invoker` and has a non-member test. Aggregates prefer a security-definer function that checks membership.
     - Every policy has at least one denied-access test.
     - One good example (helper function plus policy) and one bad example (self-referencing policy).
  2. In `.cursor/rules/database-schema.mdc`, add a schema proposal template. For each table: identity (what one row represents), columns with types, who reads each column, who writes it, who sets it, foreign keys with `on delete` behavior (especially references to users, per `spec.md` §5.2 and §11.1), indexes, and the tests that prove access. Add: "No polymorphic `(type, id)` references without approval."
  3. New `.cursor/rules/edge-functions.mdc` (globs `supabase/functions/**`) that states:
     - Keep `verify_jwt` on.
     - Authorize with a client built from the caller's `Authorization` header and an RPC such as `is_study_leader`. Never authorize with the service-role client or trust an id from the request body without that check.
     - Use the service-role client only for the step's named privileged write.
     - Validate input with Zod. Shared schemas live in `supabase/functions/_shared/` as plain TypeScript with no React Native imports.
     - Persist rate limits in a table.
     - Never return provider keys or raw provider errors.
- Verify:
  1. The three rule files exist with the globs above.
  2. `npm run check` passes.
  3. Elizabeth reads the rules and agrees they match her intent.
- Done: schema and function work has written guardrails before the first table exists.

---

## Phase C — Plan corrections

Steps in this phase edit `plan.md`, `ARCHITECTURE.md`, and decision records. They do not write migrations. The schema shapes here are direction, not approval: each matching `plan.md` step still proposes its schema with the step 11 template and stops for Elizabeth.

### 12 Profiles: private age, safe updates, atomic sign-up

- [x]
- Fixes: S2, S3, S4. Depends: 11. Human: decision. Model: Claude Opus 5.5.
- Problem:
  - `plan.md` 2.1 grants "user reads/updates own row only" on the whole row, so a teen can change `birthdate` and become an adult, and anyone can clear or forge `social_contract_accepted_at`.
  - Phase 5 must show display names to co-members. Widening SELECT on one table would expose minors' birthdates.
  - `plan.md` 2.2 creates the Auth user, then the profile. With email confirmation off, a failed profile insert leaves a live session with no profile or contract, and the email is now taken.
- Options:
  1. **Recommended:** split into `profiles` (`id`, `display_name`), readable by users who share a study, and `profile_private` (`birthdate`, `social_contract_accepted_at`), readable only by its owner.
  2. One table, plus a security-definer view or RPC that returns only `id` and `display_name` for co-members.
- Requirements for the new `plan.md` 2.1 and 2.2 text:
  - Clients may update `display_name` only (column grants). The server sets `birthdate` and `social_contract_accepted_at` at insert, and they never change.
  - `display_name` is unique ignoring case (unique index on `lower(display_name)` or `citext`). RPC `is_display_name_available(name)` serves the form.
  - Age is read only through security-definer `is_adult(user_id)` and `is_teen(user_id)`.
  - Sign-up is atomic. The client calls `signUp` with `options.data` holding `display_name`, `birthdate`, and `accepted_social_contract`. An `after insert on auth.users` trigger validates 13+, contract acceptance, and name availability, inserts the profile rows, and raises on failure so no user is created. The trigger is the only code that reads `user_metadata`.
  - The co-member display-name policy arrives in `plan.md` 3.1, once memberships exist. Say so in 2.1.
  - 2.1 tests: user A cannot read B's private row; A cannot update own `birthdate` or `social_contract_accepted_at`; a name differing only in case is rejected; the trigger rejects under-13 and unaccepted contracts.
  - 2.2 adds an auth state of `needsProfile` to the session gate model and redirects a profile-less session to a finish-profile screen. 2.2 Verify adds: "A failed sign-up leaves no Auth user."
- Do: write `docs/decisions/003-profiles-and-sign-up.md`. Rewrite `plan.md` 2.1 and 2.2. Update `ARCHITECTURE.md` §6.1.
- Do not: write SQL migrations.
- Verify: `plan.md` 2.1 and 2.2 contain every requirement above, and no remaining text grants whole-row updates on profiles.
- Done: profile steps cannot ship the age bypass.
- School version: defer the `needsProfile` gate state and finish-profile screen. The atomic sign-up trigger means a new user cannot have a session without a profile. Keep every other requirement, including "A failed sign-up leaves no Auth user."

### 13 Age rule authority and shared test vectors

- [x]
- Fixes: D4. Depends: 12. Human: decision (time zone). Model: Claude Sonnet 5.5.
- Problem: `src/lib/age.ts` uses the device's local date. RLS will use Postgres `current_date`. Near a birthday the UI and database disagree, and two implementations drift.
- Options for the shared calendar zone:
  1. **Recommended:** UTC on both sides.
  2. A fixed zone such as `America/New_York` on both sides.
- Requirements:
  - The database `is_adult` and `is_teen` functions are the authority. Client age functions only drive UI hints.
  - `tests/fixtures/age-cases.json` holds boundary cases: `{ birthdate, today, isTeen, isAdult, canJoin }`. Include ages 12, 13, 17, and 18 on the birthday, the day before each birthday, and a Feb 29 birthdate on Feb 28 and Mar 1 of a non-leap year.
  - `tests/lib/age.test.ts` reads the fixture. The default `today` in `src/lib/age.ts` is the calendar date in the chosen zone.
  - `plan.md` 3.1 requires a database test that runs every fixture case against `is_adult` and `is_teen`. A small script that converts the fixture to SQL is acceptable.
- Do: write `docs/decisions/004-age-authority.md`, the fixture, the code and test changes, and the `plan.md` 3.1 text.
- Verify: `npm run check` passes, and the fixture covers every case above.
- Done: one set of age cases governs both implementations.

### 14 Membership, joining, and invites

- [x]
- Fixes: S1, S9, D5. Depends: 12. Human: decision. Model: Claude Opus 5.5.
- Problem: `plan.md` 3.3 makes joining "an insert into `study_members`," which RLS cannot tie to knowing the code, so anyone with a study id can join. 3.1 stores one static `invite_code` on `studies`, so removed members rejoin. 3.3 also contradicts itself about the `invites` table.
- Options for removed members:
  1. **Recommended:** removing a member rotates the study's shared invite (revoke the old code, issue a new one). Per-email invites to other people stay valid.
  2. Option 1, plus a `study_removals` table that `join_study` checks until a leader re-invites that user.
- Requirements for the new `plan.md` 3.1, 3.3, and 3.4 text:
  - `studies` gains `created_by` and drops `invite_code`.
  - `invites`: `id`, `study_id`, `code` (unique, format from Locked decisions, generated server-side), `email` (nullable), `created_by`, `created_at`, `expires_at` (nullable), `revoked_at` (nullable).
  - No client INSERT or UPDATE policy on `study_members`. Security-definer `join_study(code, acknowledged_contract)` checks that the invite is valid, unrevoked, and unexpired; that the caller has a profile; the removal rule; and Study Social Contract acknowledgement (stored as `contract_acknowledged_at` on `study_members`). A repeat join returns "already a member."
  - `preview_invite(code)` returns only the study name and contract text. Invalid, expired, and revoked codes return the same error.
  - Grant leader, revoke leader, remove member, and leave are RPCs. Grant requires `is_adult(target)`. The creator rules follow `spec.md` §5.2.
  - 3.1 creates `is_study_member`, `is_study_leader`, and their indexes per `supabase-rls.mdc`, and adds the co-member display-name policy from step 12.
  - Tests: a non-member who knows a `study_id` cannot join; a removed member cannot rejoin with the old code; `preview_invite` returns no sessions or members; a revoked code fails.
- Do: write `docs/decisions/005-membership-and-invites.md`. Rewrite `plan.md` 3.1, 3.3, and 3.4. Update `ARCHITECTURE.md` §5.5 and §6.2.
- Verify:
  1. `rg "insert into .study_members" plan.md` returns nothing.
  2. `plan.md` 3.1 no longer lists `invite_code` on `studies`.
  3. Each test above appears in a Verify.
- Done: joining is only possible with a valid code.

### 15 Invite email prerequisites and evaluation hardening

- [x]
- Fixes: S9, S12. Depends: 14. Human: no. Model: Claude Sonnet 5.5.
- Problem: `plan.md` 3.5 emails a `/join/[code]` link before any public origin exists (8.3). Resend only delivers to the account owner's address until a sending domain is verified. "Rate-limit simply" needs persisted counts. Email confirmation, disabled in 0.3, is never re-enabled.
- Requirements:
  - A new `plan.md` step before 3.5: preview web deploy (Human: choose Vercel or EAS Hosting). The function reads the origin from a function secret named `APP_ORIGIN`.
  - 3.5 Human prerequisites include verifying a sending domain in Resend.
  - 3.5 creates a per-email `invites` row, and rate-limits with an `invite_sends` table counted per leader and study within a time window. The step picks the numbers.
  - A Phase 8 hardening checklist: enable email confirmation; set Site URL and redirect URLs, including `/join/*`; point Supabase Auth SMTP at Resend; re-read the ESV terms; wake the project before demos.
  - 8.3 promotes the preview deploy to the evaluation URL.
- Do: edit `plan.md`, and make the `IMPLEMENTATION.md` "preview after Auth" line match.
- Verify: `plan.md` contains the new step, the 3.5 prerequisites, and the Phase 8 checklist.
- Done: invite email can actually deliver a working link.
- School version:
  - Defer re-enabling email confirmation and pointing Supabase Auth SMTP at Resend. The `@example.com` test users cannot receive confirmation email. Keep the ESV terms check and the wake-before-demo item in the Phase 8 checklist.
  - Make Resend domain verification a **Human: decision** in 3.5: verify a domain, or demo email invites to the Resend account owner's address only.
  - Add the `invite_sends` rate limit only if a domain is verified. In Resend test mode the function cannot reach other inboxes, so it cannot be used to spam anyone.

### 16 Edge Function authorization

- [x]
- Fixes: S10. Depends: 11, 15. Human: no. Model: Claude Opus 5.5.
- Problem: `fetch-passage` and `send-invite` are "leaders only" with no stated mechanism. `ARCHITECTURE.md` says the app and functions share Zod schemas, but functions run on Deno and deploy only `supabase/functions/**`.
- Requirements for `plan.md` 3.5 and 4.2:
  - Follow `edge-functions.mdc`.
  - Verify items: a member JWT is rejected; a missing JWT is rejected; a body naming another study's id is rejected.
  - Shared schemas live in `supabase/functions/_shared/`. `supabase/functions/deno.json` maps bare `zod` to the same major version as the app, so one source file imports `zod` on both sides.
- Do: edit `plan.md` 3.5 and 4.2. Update `ARCHITECTURE.md` §5.3 and §6.5.
- Verify: both steps reference the rule and list the three rejection checks.
- Done: functions cannot become confused deputies.
- School version: the `deno.json` mapping for a shared `zod` is optional. A function may keep its own copy of a small input schema. Keep the three rejection checks.

### 17 Verse identity and the ESV cache

- [x]
- Fixes: D1. Depends: 11. Human: decision. Model: Claude Opus 5.5.
- Problem: `plan.md` 4.1 keys `verse_cache` by `passage_id`, so a verse in two sessions is stored twice, which breaks normalization. The ESV cap (500 verses or half a book) applies to the whole cache, but 4.2 checks only each request. Spec §8.1 lets leaders edit a published session and requires orphaned anchors to appear as "unanchored," which fails if anchors point at passage-owned rows.
- Options for passage shape:
  1. **Recommended:** a passage stays within one chapter (`book`, `chapter`, `verse_start`, `verse_end`), as `plan.md` already says.
  2. A passage may cross chapters within one book.
- Requirements:
  - A new `plan.md` step before 4.1: versification data. Add `src/lib/bible/` with the 66 books in Protestant canon order and per-chapter verse counts, plus pure functions to encode, decode, and validate a `verse_ref` integer `BBCCCVVV` (John 1:1 = `43001001`). Confirm the counts against the ESV API during the step. Unit tests.
  - `esv_verses (verse_ref primary key, text, fetched_at)`, not per passage.
  - `passages` store a reference range plus `sort`.
  - `fetch-passage` enforces the global cap (at most 500 cached verses and under half of any book) by first evicting verses no session references, and refuses if still over.
  - Comments, questions, and reactions store `session_id` plus `verse_ref` (and offsets for text anchors). An anchor is "unanchored" when none of its session's passages covers its `verse_ref`. Nothing references cache rows by foreign key.
  - Members read verse text through security-definer `session_verses(session_id)`, which checks membership and draft visibility.
- Do: write `docs/decisions/006-verse-identity.md`. Insert the new step and rewrite `plan.md` 4.1, 4.2, 5.1, and 5.6. Update `ARCHITECTURE.md` §6.2 and §7.
- Verify: no remaining `plan.md` text keys verse text or anchors by `passage_id`.
- Done: verse identity is stable across sessions and edits.
- School version:
  - Keep `verse_ref`, `esv_verses`, anchors keyed by `verse_ref`, and `session_verses(session_id)`.
  - `src/lib/bible/` needs only the 66 books in order with chapter counts and total verse counts per book, plus `verse_ref` encode, decode, and range checks. Skip per-chapter verse counts. The ESV response shows where a chapter ends.
  - `fetch-passage` refuses a fetch that would exceed the global cap. It does not evict.
  - Add a second **Human: decision**: defer editing the passages of a published session (`spec.md` §8.1, not in §13). If deferred, the "unanchored" handling is deferred with it, and published sessions may still edit resources.

### 18 Posts model and replies

- [x]
- Fixes: D2. Depends: 17. Human: decision. Model: Claude Opus 5.5.
- Problem: `plan.md` 5.3 has replies "belong to a comment (and later a question)," 5.8 reports target either, and 6.1 already assumes one `{interaction_id}`. Comments and questions differ only by visibility.
- Options:
  1. **Recommended:** one `posts` table with `kind` (`comment` | `question`) and `visibility` (`public` | `private`), plus a CHECK that comments are public. `replies.post_id` and `reports.post_id` are plain foreign keys.
  2. Separate `comments` and `questions`. `replies` and `reports` carry two nullable foreign keys with a CHECK that exactly one is set. This doubles policies and tests.
- Requirements either way:
  - A trigger blocks public-to-private updates. RLS `WITH CHECK` cannot see the old row.
  - Replies inherit the visibility of their parent.
  - Voice objects live at `{study_id}/{session_id}/{post_or_reply_id}.m4a`.
  - `author_id` is nullable, per step 20.
- Do: write `docs/decisions/007-posts-model.md`. Rewrite `plan.md` 5.1, 5.3, 5.4, 5.5, 5.8, and 6.1. Update the table list in `ARCHITECTURE.md` §6.2.
- Verify: no `plan.md` step describes a reference that can point at either of two tables without the chosen structure.
- Done: one interaction model for anchors, replies, reports, and voice.

### 19 Reaction counts without identity

- [x]
- Fixes: S5. Depends: 18. Human: no. Model: Claude Opus 5.5.
- Problem: a plain view over `reactions` runs with its owner's privileges and bypasses RLS, so counts for every study leak to any signed-in user. With `security_invoker = true`, RLS hides others' rows and counts include only your own. `plan.md` 5.7 also forbids showing "you," but a member must see their own choice to change or clear it.
- Requirements for `plan.md` 5.6 and 5.7:
  - No plain view over `reactions`. Security-definer `reaction_counts(session_id)` checks `is_study_member` and returns only `verse_ref`, `type`, and `count`.
  - One own-row SELECT policy (`user_id = (select auth.uid())`) supports `my_reactions` so the UI can highlight the caller's choice. No other SELECT policy exists.
  - 5.7 wording: "Highlighting your own selection is allowed. Do not show copy that combines your reaction with others, such as 'you and 3 others.'"
  - Tests: a non-member gets nothing from `reaction_counts`; a member's `select * from reactions` returns only their own rows; the function's output has no `user_id` column.
- Do: write `docs/decisions/008-reaction-counts.md`, including an accepted-risk note: in very small studies, count changes and timing can hint at identity, and P0 does not mitigate that. Rewrite `plan.md` 5.6 and 5.7.
- Verify: `plan.md` 5.6 contains no plain view and lists the three tests.
- Done: counts are correct and anonymous by construction.

### 20 Deletion and removal semantics

- [x]
- Fixes: D3. Depends: 18. Human: decision. Model: Claude Opus 5.5.
- Problem: `plan.md` 8.1's outcomes are fixed by `on delete` clauses chosen in 2.1, 3.1, and 5.x. Deleting an Auth user needs the service role, but no `delete-account` function is planned. Nothing covers a sole leader deleting their account.
- Options for a sole leader:
  1. **Recommended:** block account deletion until another adult is a leader or the study is deleted.
  2. Promote the longest-standing adult member automatically.
  3. Delete the study.
- Requirements, recorded in the decision record and copied into each schema step:
  - `posts.author_id` and `replies.author_id`: `on delete set null`. The UI shows a non-identifying placeholder such as "Former member."
  - `reactions`, `study_members`, and `profile_private`: `on delete cascade`.
  - `profiles`: `on delete cascade` from `auth.users`.
  - Private questions from departed or removed users drop out of active lists (`spec.md` §5.2) through membership checks in question lists and the facilitation summary.
  - The `delete-account` Edge Function deletes the user's voice objects, because Storage objects do not cascade.
- Do: write `docs/decisions/009-deletion-semantics.md`. Add `delete-account` to `ARCHITECTURE.md` §6.5. Add the `on delete` line to each affected `plan.md` step and to 8.1.
- Verify: every planned foreign key to a user states its `on delete` behavior.
- Done: deletion works by design, not by retrofit.
- School version: always decide the `on delete` behavior. Add a second **Human: decision**: defer the `delete-account` Edge Function and the sole-leader rule, with Elizabeth deleting accounts by hand in the dashboard. Recommend keeping self-service deletion if real teens use the app during evaluation.

### 21 Step template, libraries, and platforms

- [x]
- Fixes: P1, P4, S7. Depends: 20. Human: no. Model: Claude Sonnet 5.5.
- Problem: the "no libraries unless named" rule is good, but steps omit libraries they need. Native-only failures pass web-only Verify steps. High-risk unknowns are not flagged.
- Requirements:
  - Every `plan.md` step from 2.1 on has four new fields: **Libraries**, **Platforms to verify** (web, Expo Go, or both), **Risk** (low or high), and, for Human steps, **External prerequisites**.
  - Standing rules add: "If a step needs a library it does not name, stop and ask." and "Steps that touch auth, storage, audio, deep links, or text selection verify on Expo Go as well as web."
  - `plan.md` Standing rules link to the `.cursor/rules` files instead of restating SOLID, error handling, secrets, and local-env rules.
  - Fill in the known libraries: `plan.md` 2.3 names the session storage library chosen in step 24; 6.2 names `expo-audio`. 2.2 uses a text field validated by Zod for the birthdate, so it names no date-picker library.
  - 2.3 Verify adds: "Close and reopen the app in Expo Go; the session remains." and "Sign out, sign in as another user; no data from the previous user appears."
  - Mark 5.2 and 6.2 as high risk and depending on steps 28 and 29.
- Do: edit `plan.md`.
- Verify: `rg -c "Libraries:" plan.md` equals the number of steps from 2.1 on.
- Done: steps state what they need and where they must work.
- School version: skip the **Risk** field; keep **Libraries**, **Platforms to verify**, and **External prerequisites**. Verify by reading the steps instead of counting lines with `rg`.

### 22 Documentation consistency

- [x]
- Fixes: P2. Depends: 21. Human: no. Model: Claude Sonnet 5.5.
- Problem: known conflicts include `IMPLEMENTATION.md` Phase 0 (profiles and generated types), the Phase 1 screen inventory missing from `plan.md`, the missing `delete-account` function, and the `invites` contradiction. Steps 12–21 resolve most of them; this step finds the rest.
- Requirements:
  - Ownership: `spec.md` owns what, `ARCHITECTURE.md` owns how, `plan.md` owns sequence, `IMPLEMENTATION.md` owns phase intent only, and `strategy.md` owns the operator loop.
  - Each resolved open question in `ARCHITECTURE.md` §13 points to its decision record.
  - `strategy.md` mentions `fixes.md` and the `- [~]` state.
- Do: list every remaining conflict in the step summary first, then fix each one in the document that owns it. Add the screen inventory to `plan.md` as a short table, or delete it from `IMPLEMENTATION.md`, whichever needs fewer words.
- Verify: Elizabeth reads the conflict list and the diff.
- Done: agents read one consistent story.
- School version: fix only conflicts that would lead an agent to build the wrong thing. List wording-only differences in the step summary without fixing them.

---

## Phase D — Client code

### 23 Typed client and data-access convention

- [x]
- Fixes: C2. Depends: 9, 4. Human: no. Model: Claude Sonnet 5.5.
- Problem: `src/lib/supabase.ts` exports `SupabaseClient | null`, which forces null checks everywhere, has no `Database` generic, and gives queries no home.
- Requirements:
  - `getSupabase(): SupabaseClient<Database>` throws a named `SupabaseConfigError` when env is invalid. The root layout still shows the env error screen through `readSupabaseEnv`.
  - `Database` comes from `src/lib/database.types.ts`.
  - New rule `.cursor/rules/data-access.mdc` (globs `app/**`, `src/features/**`): feature `api.ts` functions return typed results or throw named errors; `queries.ts` exposes TanStack hooks whose query keys include the user id; screens import hooks only.
  - ESLint `no-restricted-imports` blocks `src/lib/supabase` from `app/**`.
- Do: refactor, update `use-auth-session.ts`, and add a unit test that `getSupabase` throws `SupabaseConfigError` when env is missing.
- Verify: `npm run check` passes.
- Done: the first real feature in `plan.md` 2.2 has a pattern to follow.

### 24 Native session persistence

- [x]
- Fixes: S7. Depends: 23. Human: decision, plus an Expo Go check. Model: Claude Sonnet 5.5.
- Problem: `createClient` has no `auth` options. React Native has no `localStorage`, so sessions are memory-only and tokens do not refresh after backgrounding.
- Options:
  1. **Recommended:** AsyncStorage. Unencrypted on the device; this is Supabase's standard Expo setup. Library: `@react-native-async-storage/async-storage`.
  2. Encrypted: an AES key in `expo-secure-store` encrypts the session stored in AsyncStorage, because SecureStore's roughly 2 KB value limit is too small for a session. Libraries: `@react-native-async-storage/async-storage`, `expo-secure-store`, `aes-js`, `react-native-get-random-values`.
- Requirements:
  - A pure `buildAuthOptions(platform)` returns `storage` (native only; web keeps the default), `persistSession: true`, `autoRefreshToken: true`, and `detectSessionInUrl: platform === "web"`.
  - On native, an `AppState` listener calls `startAutoRefresh` when the app becomes active and `stopAutoRefresh` otherwise. It registers once and cleans up.
- Do: write `docs/decisions/010-session-storage.md`, the code, and unit tests for `buildAuthOptions`.
- Do not: sign-in UI. `plan.md` 2.3 verifies persistence end to end.
- Verify:
  1. `npm run check` passes.
  2. Elizabeth opens the app in Expo Go and it starts without errors.
- Done: native sessions can persist once sign-in exists.
- School version: use option 1 (AsyncStorage) without asking. Still write the decision record, and list encrypted storage as deferred.

### 25 Session gate: return path, error handling, declarative guards

- [x]
- Fixes: C1, S4. Depends: 4. Human: no. Model: Claude Sonnet 5.5.
- Problem:
  - A signed-out user on `/join/ABC` who goes to `/sign-up` lands on `/studies` after signing up, losing the invite (`plan.md` 3.3 Verify item 3 fails).
  - `getSession()` races `onAuthStateChange`, which already emits `INITIAL_SESSION`.
  - Redirecting in `useEffect` mounts a protected screen for a frame, and its queries run signed out.
  - The public-path list is a string list separate from the route tree.
  - The error banner renders as a sibling above the navigator.
- Requirements:
  - The pure model resolves a destination from `{ pathname, hasSession, returnTo }`. `returnTo` is honored only when `isSafeReturnPath` accepts it: it starts with `/`, does not start with `//`, has no scheme or backslash, and matches an app route. Otherwise the destination is `/studies`.
  - Links from `/join/[code]` to `/` and `/sign-up` carry `returnTo=/join/<code>`.
  - The hook relies on `onAuthStateChange` alone (`INITIAL_SESSION` included). Failures produce an error state; the gate never stays on "Loading."
  - Route groups: `app/(public)/` holds `index` and `sign-up`; `app/(app)/` holds `studies/**` and `practices`; `app/join/[code].tsx` stays outside both so it works signed in or out. URLs do not change. The root layout uses `Stack.Protected` guards, following the Expo Router docs for the installed SDK, so protected screens never mount signed out.
  - The auth error message renders inside the screen layout, not beside the navigator.
- Do: refactor the model, hook, and layout, and update tests.
- Do not: add the `needsProfile` state. Step 12 places it in `plan.md` 2.2, when a profile exists to check.
- Verify:
  1. `npm run check` passes. Model tests cover `returnTo` success, rejection of `//evil.com`, `https://evil.com`, and `/\evil`, and `/join/<code>` access in both states.
  2. On web: signed out, `/studies` goes to `/`; `/join/ABC23XYZ` stays, and its sign-up link carries `returnTo`.
  3. `plan.md` 1.2 Verify still passes.
- Done: the gate preserves invite intent and never flashes protected screens.
- School version: the `returnTo` path, the `onAuthStateChange`-only hook, and the error handling are required. Ask Elizabeth before starting whether to include the route groups and `Stack.Protected` guards. Row-level security already blocks data, so without them the only cost is a brief flash of a protected screen.

### 26 Query cache on sign-out and retry policy

- [x]
- Fixes: S11. Depends: 25. Human: no. Model: Claude Sonnet 5.5.
- Problem: the root `QueryClient` is never cleared, so a second user on the same device can see the first user's cached data, including private questions. Default retries also delay permission errors.
- Requirements:
  - `src/lib/query-client.ts` creates the client.
  - On `SIGNED_OUT`, or when the signed-in user id changes, call `queryClient.clear()`.
  - A pure `shouldRetryQuery(failureCount, error)` skips retries for permission and client errors (Postgres `42501`, PostgREST `PGRST*` codes, HTTP 4xx) and retries network errors up to twice.
- Do: implement and unit-test `shouldRetryQuery` and the clear-on-user-change logic.
- Verify: `npm run check` passes.
- Done: cached data never crosses users.

### 27 Route params and import paths

- [x]
- Fixes: N1. Depends: 25. Human: no. Model: Composer 2.5.
- Requirements:
  - `tsconfig.json` maps `@/*` to `./src/*`. Replace deep relative imports such as `../../../../../src/...`.
  - `studyId` and `sessionId` params are validated as UUIDs with Zod before use.
  - `src/lib/invite-code.ts` exports a Zod schema for the invite code format in Locked decisions (8 characters, `A-Z2-9`, no `O`, `0`, `I`, `1`). `/join/[code]` uses it.
- Do: implement with unit tests for both validators.
- Verify: `npm run check` passes, and `rg "\.\./\.\./\.\./src" app` returns nothing.
- Done: malformed params fail with a clear message before reaching Postgres.
- School version: defer the `@/*` alias and the deep-import cleanup, and drop the `rg` Verify item. Keep both validators and their tests.

---

## Phase E — Spikes

A spike is a short experiment that answers one technical question. Unless a step says otherwise, spike code stays on its `spike/*` branch; only the decision record and `plan.md` edits land on the main branch.

### 28 Spike: text anchors

- [x]
- Fixes: S8. Gate: `plan.md` 2.3 is `- [x]`. Depends: 27. Human: yes (device check). Model: Claude Sonnet 5.5.
- Problem: React Native `<Text selectable>` allows copying, but iOS and Android expose no selection-range events, and `plan.md` 5.2 needs a selected span.
- Requirements:
  - On branch `spike/text-anchors`, a screen renders five verses of public-domain text (World English Bible, not ESV) as word tokens. The user taps a start word and an end word; the span highlights; the screen prints `{ startRef, startOffset, endRef, endOffset }` as character offsets into each verse's plain text.
  - Also confirm the native long-press limitation directly.
  - Test on web, iOS Expo Go, and Android if available.
- Do: write `docs/decisions/012-text-anchors.md` (011 was taken by design tokens) with the findings and the chosen interaction. Update `plan.md` 5.1 and 5.2 to match.
- Verify: Elizabeth selects a phrase on web and in Expo Go and sees correct anchor output.
- Done: the core interaction is proven before its schema is written.

### 29 Spike: voice format across platforms

- [x]
- Fixes: P4. Gate: `plan.md` 2.3 is `- [x]`. Depends: 28. Human: yes (devices, temporary bucket). Model: Claude Sonnet 5.5.
- Libraries: `expo-audio` (spike branch only).
- Problem: web `MediaRecorder` produces WebM/Opus on Chrome and MP4/AAC on Safari, and WebM/Opus playback on iOS is unreliable.
- Requirements:
  - On branch `spike/voice`, record 10 seconds on iOS Expo Go, Chrome, Safari, and Android if available. Play every recording on every other platform.
  - Record `MediaRecorder.isTypeSupported("audio/mp4")` for Chrome and Safari.
  - Move files through a temporary private bucket that Elizabeth creates in the dashboard and deletes after the spike. No keys in code.
- Do: write `docs/decisions/013-voice-format.md` (012 was taken by text anchors) with the full record-versus-playback matrix, the chosen format (AAC/M4A everywhere is the starting hypothesis), the maximum duration (90 seconds or less), and the web fallback when MP4 recording is unsupported. Update `plan.md` 6.1 and 6.2.
- Verify: every cell of the matrix is filled.
- Done: voice memos will play for every member.
- School version: the matrix covers only the platforms evaluators will use: Chrome, Safari, and iOS Expo Go. Add Android only if an evaluator uses it.

### 30 ESV response parser

- [ ]
- Fixes: P4. Gate: Elizabeth has an ESV API key (the Human part of `plan.md` 4.2). Depends: 17. Human: yes (fetch the fixture). Model: Claude Sonnet 5.5.
- Requirements:
  - Elizabeth fetches John 1:1–5 from the ESV text endpoint in her own terminal and saves the JSON as `supabase/functions/_shared/fixtures/esv-john-1-1-5.json`. The fixture holds no key.
  - A pure parser in `supabase/functions/_shared/` turns the response into `{ verseRef, text }[]`, excluding headings and footnotes, using `src/lib/bible` to build `verseRef`.
  - Unit tests cover verse splitting, heading removal, and footnote removal.
- Do: this step lands on the main branch; `plan.md` 4.2 uses the parser.
- Do not: call the ESV API from the agent or the client.
- Verify: `npm run check` passes.
- Done: `fetch-passage` starts from a tested parser.

---

## Phase F — Close out

### 31 Return to plan.md

- [ ]
- Fixes: all. Gate: steps 1–30 are `- [x]`. Human: no. Model: Composer 2.5.
- Requirements: every finding in the **Finding map** has all its steps `- [x]` or skipped with Elizabeth's approval. `plan.md` Resume no longer mentions a pause. The top of this file says "Complete" with the date. Every item deferred by a **School version** line, or by a decision made under one, is listed under `plan.md` **Parked**.
- Verify: `rg "^- \[( |~)\]" fixes.md` returns nothing.
- Done: review fixes are complete, and `plan.md` is the only active list.
