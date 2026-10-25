# 004 — Age authority

## Context

`src/lib/age.ts` read the device's local calendar date. Row-level security will use Postgres time (`fixes.md` step 13, finding D4). Near a birthday, the UI and the database could disagree, and two implementations of one rule drift over time.

## Options

1. **Recommended:** UTC on both sides.
2. A fixed zone such as `America/New_York` on both sides.

## Decision

Option 1, chosen by Elizabeth on Oct 25, 2026. UTC needs no zone database on the client and is the Postgres default.

- The database is the authority. `private.is_adult(user_id)` and `private.is_teen(user_id)` call a pure helper, `private.age_on(birthdate date, on_date date)`, with `(now() at time zone 'utc')::date`. The helper takes the date as an argument so tests can run fixed dates.
- Client functions in `src/lib/age.ts` only drive UI hints. They read every calendar date in UTC.
- A Feb 29 birthday is reached on Mar 1 in a non-leap year. This matches Postgres `age()`.
- `tests/fixtures/age-cases.json` holds the shared cases. `tests/lib/age.test.ts` runs them against the client. `plan.md` 3.1 runs the same cases against `age_on`.

## Consequences

- A user west of UTC can be treated as one day older in the evening of the day before their birthday. The database decides, so the hint and the rule agree.
- Adding a case to the fixture tests both implementations.
