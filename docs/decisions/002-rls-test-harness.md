# 002 — RLS test harness

## Context

Row-level security (RLS) policies guard every privacy rule in `spec.md`: age, membership, private questions, and reaction anonymity. A policy test proves something only if it runs as the `authenticated` or `anon` role. The Supabase SQL editor runs as `postgres`, which bypasses RLS, so a test run there passes even when a policy is wrong. `plan.md` also names the wrong command: the Supabase CLI command is `supabase test db`, not `supabase db test` (fixes.md step 8, Oct 23, 2026).

## Options

1. **Recommended:** Supabase CLI local stack with pgTAP. `supabase start` runs real Postgres in containers, and `supabase test db` runs `supabase/tests/*.test.sql`. Each test runs in a transaction and rolls back. Requires a container runtime on the Mac, which is a machine install outside `.tools`.
2. No containers: Jest integration tests through `supabase-js` against the hosted project, signing in as throwaway users. Tests the real API surface, but runs slower, leaves users in the hosted project, needs test credentials in `.env.local`, and cannot run in CI without secrets.

## Decision

Option 1, with [Colima](https://github.com/abiosoft/colima) as the container runtime instead of Docker Desktop.

- Elizabeth installs Colima and the Docker CLI on her machine (for example, `brew install colima docker`). The Supabase CLI talks to Colima through the Docker CLI.
- Colima is the only machine install this decision allows. The Supabase CLI itself stays a devDependency in this repo's `node_modules` (step 9).
- The test command is `supabase test db`, exposed as `npm run test:db` (step 10).

## Consequences

- `.cursor/rules/local-env.mdc` lists Colima and the Docker CLI as the one exception to "do not install on the machine."
- Step 9 adds `db:start` and `db:stop` scripts. Elizabeth runs `colima start` before `npm run db:start`.
- Step 10 builds pgTAP helpers that impersonate users with `set local role authenticated` and `request.jwt.claims`. Elizabeth chose `supabase/seed.sql` over a migration for `pgtap` and the helpers (Oct 23, 2026). Seed files run only on the local stack, so `npm run db:push` never sends test helpers to the hosted project. Run `npx supabase db reset` after editing `seed.sql`.
- Only `postgres` may execute the `tests` helpers. A test calls `reset role` before it calls another helper.
- Step 10 appends `test:db` to `npm run check`, so pre-commit requires Colima and the local stack to be running. CI must start the local stack before `npm run check`.
- A policy test that passes only as `postgres` or with the service role is a halt condition (`fixes.md` **Halt conditions**).
- Later `plan.md` steps that cite `supabase db test` use `supabase test db` or `npm run test:db`.
