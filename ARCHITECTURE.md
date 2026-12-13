# Qara architecture

This document records the implementation stack and system shape for Qara. Product behavior lives in [`spec.md`](spec.md). This file answers how the product is built, not what the product does.

Qara is a student project. The stack favors one TypeScript codebase, free-tier services, and agentic development on macOS.

## 1. Goals

The architecture must:

- Ship the same product on iPhone, Android, and web.
- Enforce study membership, private questions, and anonymous reactions in the database, not only in the UI.
- Fetch ESV text through a server so the API key and cache limits stay off the device.
- Store short voice memos for adult users.
- Send email invites to people who do not yet have an account.
- Stay on free tiers for development, evaluation, and small-group use.

The architecture does not need App Store or Play Store distribution to meet project evaluation. Web plus Expo Go, or a locally installed development build, is enough.

## 2. Recommended stack

| Layer        | Choice                                              |
| ------------ | --------------------------------------------------- |
| App          | Expo SDK, Expo Router, TypeScript                   |
| UI           | React Native primitives and NativeWind              |
| Client data  | TanStack Query and `supabase-js`                    |
| Validation   | Zod                                                 |
| Backend      | Supabase (Auth, Postgres, Storage, Edge Functions)  |
| Bible text   | World English Bible in Postgres. ESV API from an Edge Function once the key exists |
| Email        | Resend, called only from an Edge Function           |
| Deep links   | Expo Linking, with the same paths on web            |
| Web host     | Vercel or EAS Hosting                               |
| Local builds | macOS (MacBook or Mac Mini)                         |

Do not add a second app framework, a custom Node host, or a document database unless a later constraint forces it.

## 3. Why this stack

The spec requires one product model on three platforms. Expo provides that from a single TypeScript tree, which matches both a first mobile project and agentic implementation.

The domain is relational: studies, memberships, roles, sessions, passages, text anchors, threads, and reaction counts. Postgres expresses those relationships directly. Supabase Row Level Security (RLS) enforces who can read private questions, draft sessions, and voice files.

Voice memos, invite email, and ESV licensing all need a small server. Supabase Edge Functions provide that without a separate application host.

Rejected starting points:

| Option                                | Reason                                                                         |
| ------------------------------------- | ------------------------------------------------------------------------------ |
| Swift, Kotlin, and a separate web app | Three codebases for one product model                                          |
| Flutter                               | Weaker web target; Dart is a poorer fit for agentic TypeScript work            |
| Next.js and Capacitor                 | Web-first shell; passage highlighting, voice, and native deep links are harder |
| Firebase / Firestore                  | Poor fit for relational permissions and facilitation aggregates                |
| Convex                                | Still requires assembling email, files, and the same permission model          |
| Custom Node and Postgres              | More operations work with no gain for P0/P1                                    |

## 4. System overview

```text
iPhone, Android, and web  (one Expo app)
        |
        |  supabase-js
        v
Supabase project
  - Auth          email and password
  - Postgres      product data and RLS
  - Storage       voice memos
  - Edge Functions
        |-- ESV API   passage text, once the key exists
        |-- Resend    invite email
```

The client never holds the ESV API key or the Resend API key. The client talks to Supabase with the user's session. Edge Functions use the service role only for the narrow jobs that need it (sending mail, and later fetching ESV text into the bounded cache).

## 5. Client

### 5.1 One app, three platforms

Expo Router owns navigation on iOS, Android, and web. Routes follow the product objects:

- `/` landing page. The footer tree opens it. Get Started opens sign-in, or Studies when a session already exists.
- `/sign-in` email and password
- `/sign-up` account creation and app Social Contract
- `/forgot-password` request a link to choose a new password
- `/reset-password` choose a new password from the recovery link
- `/join/[code]` invite claim (web page and app deep link)
- `/studies` studies the user belongs to
- `/studies/[studyId]` study home
- `/studies/[studyId]/sessions/[sessionId]` passage reading and interaction
- `/studies/[studyId]/sessions/[sessionId]/facilitate` leaders only
- `/practices` reserved for P2

Layout must adapt to screen size, orientation, and zoom. Information architecture stays the same.

### 5.2 Platform strategy

Develop against Expo Go and the web app first. Add a development build when a native module is no longer in Expo Go.

Use the MacBook or Mac Mini for the iOS Simulator and Android Emulator. Windows is optional.

Do not treat store listing as part of P0/P1. Apple Developer ($99/year) and Google Play ($25 one-time) are later costs only if public store distribution is required.

### 5.3 UI and state

Use React Native primitives so screens share one layout language. NativeWind supplies styling that agents already know from Tailwind.

TanStack Query caches server state (membership, sessions, comments, summaries). Invalidate on mutations. Do not introduce a second global store until a concrete client-only state problem appears.

Validate forms and mutation payloads with Zod. Edge Functions run on Deno and deploy only `supabase/functions/**`, so an input shape that crosses the boundary lives in `supabase/functions/_shared/` as plain TypeScript with no React Native imports. The app may import from there. A function may instead keep its own copy of a small input schema. Mapping bare `zod` in `supabase/functions/deno.json` to the app's major version, so one file imports `zod` on both sides, is optional.

### 5.4 Voice memos

Adults record and play comments, questions, and replies with Expo audio APIs. Teens never see the recorder. The client checks the profile age flag; Storage RLS is the backstop.

Upload audio to Supabase Storage at `{study_id}/{session_id}/{post_or_reply_id}.{ext}`. Playback streams from a signed or RLS-allowed object URL. Storage policies reuse the post's read rule, so audio on a private question is as private as its text. Images stay out of scope.

### 5.5 Deep links and invites

The web origin and the app handle the same paths. `/join/:code` is the invite surface ([decision 005](docs/decisions/005-membership-and-invites.md)):

1. Open the link. `preview_invite(code)` shows only the study name and Study Social Contract, signed in or out.
2. If the user has no account, complete sign-up, then return to the link.
3. If a Study Social Contract exists, require acknowledgement.
4. `join_study(code, acknowledged_contract)` checks the invite, the removals list, and the acknowledgement, then adds the membership.
5. Land in the study.

Invite codes live in the `invites` table, not on `studies`. Each study has one shared invite that leaders hand out; `send-invite` adds per-email invites. Removing a member revokes the shared invite, issues a new one, and records a removal that blocks that user from rejoining until a leader allows it.

On a device without the app, the web page remains usable and can point to install instructions. After install, the same URL can open the app.

Universal Links and Android App Links can wait until a hosted web origin exists. A custom scheme plus the web fallback is enough for early development.

## 6. Backend

### 6.1 Auth and profiles

Supabase Auth stores email and password. Profile data lives in two tables, so that showing names never exposes age ([decision 003](docs/decisions/003-profiles-and-sign-up.md)):

| Table             | Stores                                                 | Who reads                              | Client writes       |
| ----------------- | ------------------------------------------------------ | -------------------------------------- | ------------------- |
| `profiles`        | Display name, unique ignoring case                     | The owner, and users who share a study | `display_name` only |
| `profile_private` | Birthdate and app Social Contract acceptance timestamp | The owner only                         | None                |

Sign-up is atomic. The client calls `signUp` with the display name, birthdate, and contract acceptance in the user metadata. An `after insert on auth.users` trigger validates 13+, contract acceptance, and name availability, then inserts both rows. On failure it raises, so no Auth user is created. The trigger is the only code that reads user metadata, because users can edit it later.

Policies and RPCs read age only through the security-definer functions `is_adult(user_id)` and `is_teen(user_id)`. Client age helpers in `src/lib/age.ts` drive UI hints only.

Auth alone does not grant study access. Membership rows do.

A teen may belong to studies as a member. RLS and application checks must refuse teen study creation and teen leader or admin grants.

### 6.2 Database

Postgres is the source of truth. Expected core tables (names may change during implementation, relationships must not):

| Area            | Tables                                                  |
| --------------- | ------------------------------------------------------- |
| Identity        | `profiles`, `profile_private`                           |
| Groups          | `studies`, `study_members`, `invites`, `study_removals` |
| Sessions        | `sessions`, `passages`, `resources`                     |
| Scripture cache | `scripture_verses` (WEB seeded; ESV bounded; see §7)    |
| Interaction     | `posts`, `replies`, `reactions`                         |
| Safety          | `reports`                                               |

Rules that the schema must make cheap to enforce:

- A user may belong to many studies and be a leader in only some of them.
- `study_members.role` is `member`, `leader`, or `admin`. An admin is a leader who also grants and revokes leaders, designates admins, and deletes the study. `studies` has no creator column; the creator becomes the first admin. A trigger keeps at least one admin in every study, including when an Auth user is deleted ([decision 009](docs/decisions/009-deletion-semantics.md)).
- Clients never write `study_members`, `invites`, or `study_removals`. Creating a study, joining, role changes, removal, leaving, and deleting a study are security-definer RPCs ([decision 005](docs/decisions/005-membership-and-invites.md), [decision 009](docs/decisions/009-deletion-semantics.md)).
- Study Social Contract acknowledgement is `study_members.contract_acknowledged_at`, set at join time.
- Draft sessions are visible only to that study's leaders.
- Published sessions stay open; there is no archive or close flag in P0/P1.
- A verse is identified by an integer `verse_ref`, `BBCCCVVV` (John 1:1 = `43001001`). The versification module in `supabase/functions/_shared/bible/` (re-exported as `src/lib/bible`) encodes, decodes, and validates refs ([decision 006](docs/decisions/006-verse-identity.md)).
- A passage is a `start_ref`–`end_ref` range within one book. It may cross chapters.
- Comments and questions are one `posts` table with `kind` and `is_public`; a CHECK keeps comments public. Replies and reports reference `posts` by a plain foreign key ([decision 007](docs/decisions/007-posts-model.md)).
- Posts store an anchor: `session_id` plus start/end `verse_ref` and character offsets inside those verses. Anchors never reference `passages` or cached verse rows, so editing a published session's passages leaves interactions intact. A post whose verses no passage covers is listed as "unanchored."
- Reactions store `session_id` and a whole `verse_ref`. One type per user per verse.
- Public questions cannot become private after others can see them. A trigger enforces it, because RLS cannot see the old row.
- Every foreign key to a user states its `on delete` behavior ([decision 009](docs/decisions/009-deletion-semantics.md)). Personal rows (`profiles`, `profile_private`, `study_members`, `reactions`) cascade. Attribution columns (`posts.author_id`, `replies.author_id`, `reports.reporter_id`, `invites.created_by`) are set null, and the UI shows "Former member." Personal practice data (P2) cascades.
- Storage objects do not cascade. Deleting a post, reply, session, study, or account removes its voice objects first.

Use a security-definer function that checks leadership for the facilitation summary, not client-side aggregation or a plain view (a plain view bypasses RLS). The summary includes comment/question density, reaction-type totals, public and private question lists, and members with or without attributed posts. It never includes reaction identity.

### 6.3 Row Level Security

RLS is mandatory on every user-facing table. The UI must not be the only gate.

Minimum policies:

| Data                          | Who can read                   | Who can write                                             |
| ----------------------------- | ------------------------------ | --------------------------------------------------------- |
| Study content                 | Current members                | Leaders for authoring; members for their own interactions |
| Draft sessions                | Leaders of that study          | Leaders of that study                                     |
| Public comments and questions | Current members                | Author; leaders may delete violating content              |
| Private questions             | Asker and that study's leaders | Asker; leaders may reply or delete                        |
| Reaction rows                 | No identity-revealing select   | Author upserts their own row                              |
| Reaction totals               | Members, as aggregates only    | System-derived                                            |
| Voice objects                 | Members who can read the post  | Author (adults only)                                      |
| Personal practices (P2)       | Owning user                    | Owning user                                               |

Reaction identity must not leak through queries, exports, facilitation views, or UI timing copy such as "you and 3 others." Expose counts by verse and type only.

### 6.4 Storage

Use one private bucket for voice memos. Object paths include study, session, and interaction ids so policies can match membership.

Do not store ESV text in Storage. Verse HTML or plain text belongs in the bounded database cache, if cached at all.

### 6.5 Edge Functions

Keep functions few and narrow:

| Function               | Job                                                                                                                                                                                                                                                 |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fetch-passage`        | Call the ESV API once the key exists, enforce verse limits, upsert ESV rows, return structured verses                                                                                |
| `send-invite`          | Create or reuse an invite row and send the join link through Resend                                                                                                                                                                                 |
| `draft-discussion-plan` | Optional leader draft from `facilitation_summary`. Reads `discussion-plan-prompt.md`. Groq key stays in function secrets (`plan.md` 7.3).                                                                                                            |
| `delete-account`       | Parked. Refuse while the caller is a study's only admin, delete the caller's voice objects, then delete the Auth user with the service role. Until then, Elizabeth deletes accounts by hand with `docs/runbooks/delete-account.md` (`plan.md` 8.1). |

Functions that talk to ESV, Resend, or Groq run on the server. Never return provider API keys or raw provider errors to the client.

Every function follows [`.cursor/rules/edge-functions.mdc`](.cursor/rules/edge-functions.mdc), so a function never acts on a caller's behalf without proving the caller may act:

1. `verify_jwt` stays on, so a request without a valid JWT never reaches the function.
2. The function builds a Supabase client from the caller's `Authorization` header and asks, as the caller, whether the caller leads the study named in the body. `is_study_leader(target_study_id)` is a `public` wrapper over the private helper that answers only for the caller.
3. Only after that check does the function use the service-role client, and only for the one privileged write its `plan.md` step names.
4. Input is validated with Zod before use. Shared schemas live in `supabase/functions/_shared/`.
5. Rate-limit counts, when a function needs them, persist in a table.

Each function's Verify rejects a member JWT, a missing JWT, and a body that names another study's id.

## 7. Scripture text

A session has one translation. [Decision 014](docs/decisions/014-web-then-esv.md) seeds the public-domain World English Bible now and adds ESV when the API key exists. Verse numbers stay the ones in [decision 006](docs/decisions/006-verse-identity.md).

World English Bible:

- `scripture_verses` holds one row per verse, shared by every session, with `translation = 'web'`.
- Leaders attach a passage with `add_passage`. The text is already in the database.
- Show "Scripture quotations are from the World English Bible. Public domain." on every screen that displays it.

ESV, after the key exists:

- Register an API key and store it only in Supabase function secrets.
- Request one passage per call: at most 500 verses and under half its book.
- Cache those verses in `scripture_verses` with `translation = 'esv'`. Do not store a full ESV Bible. `fetch-passage` counts only ESV rows: at most 500 verses in total and under half of any book. It refuses a fetch that would exceed either limit; it does not evict in P0.
- Show the required Crossway copyright notice and an esv.org link on every screen that displays ESV text.
- Treat license verification as a release requirement. Re-read the current terms before shipping ESV.
- The app stays unpaid while it relies on the non-commercial API terms. If the product later charges money, advertising, or donations, stop using that path and obtain a different license.

Members read verse text only through `session_verses(session_id)`, which checks membership and draft visibility and returns the session's translation. `scripture_verses` has no client read policy.

## 8. Email

P1 requires an email invite to an address that may not have an account. Resend sends that mail from the `send-invite` function.

The message contains the join link, not study content. The link must not make the study world-readable.

Supabase Auth still sends its own auth mail (confirm and reset). Leave that on Supabase until custom SMTP is necessary. Resend branding on Auth mail is a polish item, not a P0 need.

## 9. Cost and free-tier limits

The intended operating cost during the course is $0.

| Service               | Free-tier note                                                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Expo SDK and Expo Go  | Free                                                                                                                              |
| EAS Build             | Optional; 15 iOS and 15 Android cloud builds per month. Local builds on a Mac avoid this.                                         |
| Supabase Free         | Auth, 500 MB database, 1 GB file storage, 50k monthly Auth users. One project is enough. Pauses after about a week of inactivity. |
| ESV API               | Free for qualifying non-commercial use, with query and cache caps                                                                 |
| Resend                | Free tier covers invite volume for small studies                                                                                  |
| Vercel or EAS Hosting | Free tier for the evaluation web app                                                                                              |
| GitHub                | Free for the repository                                                                                                           |

Before a demo, wake the Supabase project if it has been idle. Do not create a second Supabase project unless the first is expendable; Free allows two active projects.

## 10. Security and privacy baseline

- Email and password only for this project. No social login in P0/P1.
- Unique display names are a database unique constraint.
- Invites grant a chance to join, not anonymous read access to sessions.
- Private question bodies never appear in notifications or in member-visible lists.
- Users are 13+. Leaders are 18+. This project has no extra parental-consent flow.
- Account deletion follows `spec.md` §5.2 and §11.1.

Automated content filtering is out of scope. Members can report public items; leaders can delete violating content.

## 11. Out of scope for this architecture

Leave these out of the first implementation unless the spec priority changes:

- Push notifications (P3)
- Bible translations beyond the World English Bible and ESV (P3)
- Leader-only session resources (P3)
- Study templates (P3)
- App localization
- Knowledge quizzes, scores, streaks-as-grades, or leaderboards
- Images in comments, questions, or resources
- Session close or archive
- Research-study administration

P2 personal practices reuse the same Expo app and Supabase project. They need new tables and routes, not a new vendor.

## 12. Implementation order

The full development cycle, including when to scaffold versus when to build UI, lives in [`IMPLEMENTATION.md`](IMPLEMENTATION.md). Agents execute the checkbox steps in [`plan.md`](plan.md).

Short version:

1. Expo app, Auth, profiles, and the app Social Contract gate on web and Expo Go.
2. Studies, membership, and invite code plus link. Add email invite immediately after the link works.
3. Session authoring and ESV passage fetch, including attribution on the passage screen.
4. Comments, questions, replies, and verse reactions, with automated or manual RLS checks.
5. Voice memos and the teen recording restriction.
6. Facilitation summary.
7. Deep-link polish and a public web deploy for evaluation.

Do not start store submission, extra translations, or P2 content until that loop works on web and at least one mobile client.

## 13. Open architecture questions

These do not block starting implementation. Resolve them when the matching feature is built.

1. Resolved: profiles store a full birthdate in `profile_private`, read only through `is_adult` and `is_teen` ([decision 003](docs/decisions/003-profiles-and-sign-up.md), [decision 004](docs/decisions/004-age-authority.md)).
2. Resolved: invite links use the preview deploy's origin, stored as the `APP_ORIGIN` function secret (`plan.md` 3.4a and 3.5). That origin later becomes the Universal Link domain.
3. Resolved: the facilitation summary is the security-definer function `facilitation_summary` (`plan.md` 7.1). The optional discussion draft is the Edge Function `draft-discussion-plan` (`plan.md` 7.3, [decision 015](docs/decisions/015-discussion-plan.md)).
4. Audio format and maximum duration for voice memos. Decided by the voice spike (`fixes.md` step 29) in decision 012.
5. Whether Expo web deploys to Vercel or EAS Hosting. Elizabeth chooses in `plan.md` 3.4a.
