# 009 — Deletion semantics and the admin role

## Context

`plan.md` 8.1's outcomes are fixed by the `on delete` clauses chosen in 2.1, 3.1, and Phase 5 (`fixes.md` step 20, finding D3). Deleting an Auth user needs the service role, but no `delete-account` function was planned, and nothing covered a sole leader deleting their account.

Decision 005 gave the study creator (`studies.created_by`) sole power to grant and revoke leaders, and barred the creator from leaving. That made the creator's account a special case for deletion.

## Options

When the only leader of a study deletes their account:

1. **Recommended:** block deletion until another adult is a leader or the study is deleted.
2. Promote the longest-standing adult member automatically.
3. Delete the study.

Self-service deletion (school version):

1. Keep the `delete-account` Edge Function and the sole-leader rule. Recommended if real teens use the app during evaluation.
2. Defer both. Elizabeth deletes accounts by hand in the dashboard.

## Decision

Chosen by Elizabeth on Oct 25, 2026: option 1 (block), and self-service deletion deferred (option 2). Only test accounts use the app during evaluation.

While deciding, Elizabeth replaced the creator role with an **admin** role.

### Roles

`study_members.role` is `member`, `leader`, or `admin`. An admin is a leader with extra powers, so every leader check (`private.is_study_leader`) is true for admins. Leaders and admins are adults (`private.is_adult`).

| Action                                                         | Who may do it                                          |
| -------------------------------------------------------------- | ------------------------------------------------------ |
| Create a study                                                 | Any adult. The caller becomes the study's first admin. |
| Author sessions, see private questions, invite, remove members | Leaders (including admins)                             |
| Grant or revoke leader                                         | Admins only. Revoke applies to leaders, not admins.    |
| Designate another admin                                        | Admins only. The target is an adult member or leader.  |
| Step down from admin to leader, or leave the study             | An admin, only while another admin remains             |
| Delete the study                                               | Admins only                                            |

- `studies.created_by` is dropped. A study is identified by its admins and leaders.
- No one revokes another admin. Admin status ends only when that admin steps down, leaves, or the study is deleted.
- **Last admin.** Every study always has at least one admin. A trigger on `study_members` raises `last_admin` on any delete or update that would leave an existing study with no admin. It covers leaving, stepping down, and the cascade from deleting an Auth user, so a dashboard deletion of a study's only admin fails. It does not block deleting the study itself. This is the "block" rule above, enforced in the database.

### `on delete` for every user foreign key

| Foreign key                                          | `on delete` | Why                                                                      |
| ---------------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `profiles.id` → `auth.users`                         | cascade     | The name goes with the account                                           |
| `profile_private.user_id` → `auth.users`             | cascade     | Birthdate and contract timestamp are personal data                       |
| `study_members.user_id` → `auth.users`               | cascade     | Membership ends with the account; the last-admin trigger guards it       |
| `study_removals.user_id` → `auth.users`              | cascade     | A block on a deleted account protects no one                             |
| `study_removals.removed_by` → `auth.users`           | set null    | The removal stays in force after the leader leaves                       |
| `invites.created_by` → `auth.users`                  | set null    | A shared or per-email invite stays valid                                 |
| `invite_sends.leader_id` → `auth.users` (if created) | cascade     | Rate-limit counts are only about that leader                             |
| `posts.author_id` → `auth.users`                     | set null    | Public discussion remains; the UI shows "Former member" (`spec.md` §5.2) |
| `replies.author_id` → `auth.users`                   | set null    | Same as posts                                                            |
| `reactions.user_id` → `auth.users`                   | cascade     | Counts drop; there is no identity to keep                                |
| `reports.reporter_id` → `auth.users`                 | set null    | Leaders still see the report                                             |

Deleting a study cascades to its members, invites, removals, sessions, passages, resources, posts, replies, reactions, and reports.

### Departed members

Private questions from users who left, were removed, or deleted their account drop out of the leaders' active lists: question lists and the facilitation summary show a private question as active only while its asker is a member (`spec.md` §5.2). Public posts remain, attributed by display name while the account exists and to "Former member" after.

### Storage

Storage objects do not cascade. Before deleting a post, reply, session, or study, the client removes its voice objects. When Elizabeth deletes an account by hand, she first removes the voice objects of that user's posts and replies (`plan.md` 8.1).

## Consequences

- `plan.md` 3.1 adds the `admin` role, drops `created_by`, adds `private.is_study_admin`, and adds the last-admin trigger. 3.4 replaces the creator rules with admin RPCs and adds `delete_study`. Each schema step states its `on delete` clauses.
- `plan.md` 8.1 is a Human step: a manual deletion runbook, not a self-service flow. `spec.md` §11.1 self-service deletion, the `delete-account` Edge Function, and its sole-admin pre-check move to `plan.md` **Parked**.
- `spec.md` §4, §5.2, and §5.3 describe admins. Decision 005 links here for the parts this record replaces.
- Account deletion that would remove a study's last admin fails until that admin designates another admin or deletes the study.
