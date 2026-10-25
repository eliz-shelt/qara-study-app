# 005 — Membership and invites

> Superseded in part by [009 — Deletion semantics and the admin role](009-deletion-semantics.md): the creator role and `studies.created_by` are replaced by an `admin` role, and only admins grant or revoke leaders. The invite, join, and removal rules below still apply.

## Context

`plan.md` 3.3 made joining "an insert into `study_members`" (`fixes.md` step 14, findings S1, S9, D5):

- RLS cannot tie an insert to knowing an invite code, so anyone with a `study_id` could join any study.
- 3.1 stored one static `invite_code` on `studies`. A removed member could rejoin with the code they already had.
- 3.3 said both "`invites` optional" and "add `invites` now," so the invite design was undecided.
- A policy on `study_members` that queries `study_members` raises "infinite recursion detected in policy."

## Options

What stops a removed member from rejoining:

1. **Recommended:** removing a member rotates the study's shared invite. The old code is revoked and a new one is issued. Per-email invites to other people stay valid. A removed person who gets the new code from someone else can rejoin.
2. Option 1, plus a `study_removals` table. `join_study` refuses a listed user until a leader allows them back.

## Decision

Option 2, chosen by Elizabeth on Oct 25, 2026. Rotation stops the old code from working. The removals list also stops the removed person from using a new code or a per-email link that someone forwards to them.

**Tables.** `plan.md` 3.1 proposes the full schema with the `database-schema.mdc` template. The direction:

| Table            | Columns                                                                                              | Reads   | Client writes |
| ---------------- | ---------------------------------------------------------------------------------------------------- | ------- | ------------- |
| `studies`        | `id`, `name`, `description`, `social_contract`, `created_by`, `created_at`                           | Members | None in P0    |
| `study_members`  | `study_id`, `user_id`, `role`, `contract_acknowledged_at`, `joined_at`                               | Members | None          |
| `invites`        | `id`, `study_id`, `code`, `email` (nullable), `created_by`, `created_at`, `expires_at`, `revoked_at` | Leaders | None          |
| `study_removals` | `study_id`, `user_id`, `removed_by`, `removed_at`                                                    | Leaders | None          |

- `studies` has no invite code column. Codes live only in `invites`.
- An invite with `email` null is the study's **shared invite**: the code and link a leader hands out. A partial unique index allows one unrevoked shared invite per study. An invite with `email` set is a **per-email invite**, created by `send-invite` in `plan.md` 3.5.
- `code` uses the Locked-decisions format (8 characters, `A-Z2-9`, no `O`, `0`, `I`, `1`). The server generates it.
- `contract_acknowledged_at` is set when the study had a Study Social Contract at join time and null otherwise. Adding a contract later does not block existing members.

**Helpers.** `private.is_study_member(study_id)`, `private.is_study_leader(study_id)`, and `private.shares_study_with(user_id)` are `stable security definer` functions with `set search_path = ''`. Policies call them instead of querying `study_members`, which avoids policy recursion. `shares_study_with` backs the co-member display-name policy on `profiles` from decision 003.

**Privileged transitions.** Clients never insert, update, or delete `study_members`, `invites`, or `study_removals`. Every change goes through a security-definer RPC:

| RPC                                                | Caller                   | Effect                                                                                 |
| -------------------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------- |
| `create_study(name, description, social_contract)` | Adult                    | Inserts the study, a `leader` row for the caller, and the shared invite                |
| `preview_invite(code)`                             | Anyone, signed in or out | Returns only the study `name` and `social_contract`                                    |
| `join_study(code, acknowledged_contract)`          | Signed-in user           | Adds the caller as a `member` after the checks below                                   |
| `grant_leader(study_id, user_id)`                  | The study's creator      | Sets `role = 'leader'`; the target must be an adult member                             |
| `revoke_leader(study_id, user_id)`                 | The study's creator      | Sets `role = 'member'`; the creator's own role cannot change                           |
| `remove_member(study_id, user_id)`                 | A leader                 | Deletes the membership, records a removal, revokes the shared invite, issues a new one |
| `allow_rejoin(study_id, user_id)`                  | A leader                 | Deletes the removal row                                                                |
| `leave_study(study_id)`                            | A member                 | Deletes the caller's membership; records no removal                                    |

`join_study` checks, in order:

1. The caller has a profile.
2. The invite exists, is not revoked, and has not expired. Otherwise it raises `invalid_invite`.
3. The caller has no `study_removals` row for the study. Otherwise it raises `removed_from_study`.
4. If the caller is already a member, it returns `already_member` and changes nothing.
5. If the study has a Study Social Contract and `acknowledged_contract` is not true, it raises `contract_required`.
6. It inserts the `member` row and returns the study id with status `joined`.

`preview_invite` raises the same `invalid_invite` error for unknown, revoked, and expired codes, so a caller cannot tell which codes once existed.

## Consequences

- `plan.md` 3.1 creates the tables, helpers, policies, and `create_study`. 3.3 creates `preview_invite` and `join_study`, including the Study Social Contract check. 3.4 creates the role, removal, and leave RPCs. 3.2 calls `create_study` instead of generating a code itself.
- `ARCHITECTURE.md` §5.5 and §6.2 describe this flow and table set.
- Only the creator grants or revokes leader status (`spec.md` §5.2). The creator cannot be removed and cannot leave in P0. `fixes.md` step 20 decides what happens when the creator or a sole leader departs or deletes their account, and sets `on delete` for every user foreign key here.
- A removed user stays blocked until a leader calls `allow_rejoin`. A per-email invite does not lift the block. After `allow_rejoin`, the user still needs a valid code.
- A per-email invite link works for whoever holds it, like the shared code. The removals list still applies to it.
- A user who leaves voluntarily gets no removal row and can rejoin with any valid code.
