# Qara implementation plan

This document is phase intent: what each phase is for and when UI work belongs. [`plan.md`](plan.md) owns the exact sequence. [`spec.md`](spec.md) is the product. [`ARCHITECTURE.md`](ARCHITECTURE.md) is the stack. Agents execute the checkbox steps in [`plan.md`](plan.md). Your day-to-day operator loop is [`strategy.md`](strategy.md). Use this file to decide what to do next and when UI work belongs relative to scaffolding, data, and integrations.

## How to work

Do **not** build every screen first and wire data later. Do **not** finish the entire database before any UI.

Scaffold the project once. After that, ship **vertical slices**: one feature at a time, data and permissions first, then the screens that use them, then a check on web and Expo Go.

A vertical slice for a feature looks like this:

1. Schema and Row Level Security (RLS) for that feature only.
2. Server function only if the feature needs a secret (ESV, email) or a file upload.
3. Screens and navigation for that feature.
4. Prove it on web and in Expo Go with a teen account and an adult/leader account when the feature cares about role or age.

That is the normal cycle for this app, repeated per feature. Visual polish comes after the acceptance loop in `spec.md` §13 works, not before.

| Kind of work                                         | When                                                                                               |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Repo, Expo app, Supabase project, env, design tokens | Once, at the start (Phase 0)                                                                       |
| Empty routes                                         | Once, right after scaffolding (Phase 1)                                                            |
| Database tables and RLS                              | At the start of each feature, not all up front                                                     |
| Edge Functions and third-party APIs                  | When that feature needs them                                                                       |
| Feature UI                                           | In the same phase as that feature's data                                                           |
| Shared components (buttons, forms, verse list)       | Extract when a second screen needs the same thing                                                  |
| Visual polish                                        | After P0/P1 behavior works                                                                         |
| Web deploy for evaluation                            | A preview before email invites (`plan.md` 3.4a); the same deploy becomes the evaluation URL in 8.3 |
| App Store / Play Store                               | Not part of the course cycle unless a later requirement appears                                    |
| P2 practices and P3 extras                           | Only after the §13 loop works                                                                      |

## Phases

### Phase 0 — Scaffolding

Do this first and only once. There is almost no product UI here.

- Create the Expo app (TypeScript, Expo Router, NativeWind).
- Create one Supabase project. Store the URL and anon key in local env files. Do not commit secrets.
- Add the Supabase client, TanStack Query, and Zod.
- Add the Supabase CLI and migration workflow. Product tables wait for their feature phase.
- Add a few design tokens: color, type, spacing, and one primary button. Do not build a component library.
- Confirm `npx expo start` opens web and Expo Go.

**Done when:** a blank signed-out screen runs on web and on a phone or simulator.

### Phase 1 — Navigation shell

Map the spec to routes before filling them in. Stub screens can say "Coming soon."

- Add the route tree from `ARCHITECTURE.md` §5.1.
- Gate app routes behind a session. Show sign-in when there is no user.

**Done when:** you can tap through empty destinations on web. No real product data yet.

### Phase 2 — Accounts (P0)

First real slice. Auth UI and profile rules land together.

- `profiles` (unique display name) and `profile_private` (birthdate, app Social Contract timestamp), created atomically at sign-up ([decision 003](docs/decisions/003-profiles-and-sign-up.md)).
- Sign-up, sign-in, and sign-out screens.
- Age confirmation (13+) and adult vs teen.
- App Social Contract as a blocking step. Disagreement cannot proceed.
- RLS so a user reads only their own private row and can change only their display name.

**Done when:** two test users can register, one teen and one adult, and only the adult will later be eligible to create a study.

### Phase 3 — Studies and invites (P0/P1)

Membership is the permission backbone. Build it before passages or comments.

- Tables: `studies`, `study_members`, `invites`, `study_removals`, optional Study Social Contract fields.
- Adult-only study creation; the creator becomes the first admin. Admins grant and revoke leaders, adults only ([decision 009](docs/decisions/009-deletion-semantics.md)).
- Member leave and leader remove. Placeholder attribution rules can wait until comments exist, but do not design membership in a way that blocks them.
- UI: create a study, study home, invite code entry, `/join/[code]`.
- Invite link on web that signs the user in if needed, then runs the join flow.
- Study Social Contract acknowledgement when one exists.
- Email invite Edge Function and Resend, immediately after the link works. The mail contains the join link, not study content.

**Done when:** an adult creates a study, invites by code and by link, emails someone without an account, and that person signs up and joins. A teen cannot create a study.

### Phase 4 — Sessions and Scripture (P1)

Leaders author; members only see published sessions. Scripture starts as the World English Bible ([decision 014](docs/decisions/014-web-then-esv.md)). Register the ESV API key when Crossway approves it, then add ESV as a choice for new sessions.

- Versification data, then tables: `sessions`, `passages`, `resources`, `scripture_verses` ([decision 006](docs/decisions/006-verse-identity.md)).
- Draft vs published. Meeting date is informational only.
- Seed the World English Bible. Leaders attach a passage with `add_passage`. When the ESV key exists, `fetch-passage` fills ESV rows and keeps those rows under Crossway's 500-verse and half-book limits.
- Leader UI: create a session, pick passages, add a prompt or link, publish.
- Member UI: read published verses with the notice for that session's translation.
- Re-read current Crossway terms before treating ESV as shippable.

**Done when:** a leader publishes a session with at least one passage and one resource, and a member can read it. Drafts stay invisible to members.

### Phase 5 — Collaborative interaction (P0)

This is the heart of the product. Keep it text-only. Add voice in the next phase so threading and privacy are already correct.

- Tables: `posts` (comments and questions), `replies`, `reactions`, `reports` ([decision 007](docs/decisions/007-posts-model.md)).
- Anchors: comments and questions use a `verse_ref` range plus character offsets; reactions use whole `verse_ref`s.
- Public vs private questions. Asker may move private → public only. After others can see a public question, it cannot become private.
- RLS for every table. Members never see others' private questions. Reaction selects return counts by verse and type only, never user ids.
- UI: select a span and comment or ask; react to one or more verses; threaded replies; filter verses by interaction type; report a public item; author edit/delete; leader delete.
- Facilitation is not in this phase. The data must already support it.

**Done when:** members can leave a public comment, a public question, a private question, and reactions; others can reply to public items; nobody, including leaders, can tell who reacted.

### Phase 6 — Voice memos (P0)

Audio is a media layer on the comment and question model, not a new product area.

- Private Storage bucket and RLS: study members can read; only the author can write.
- Recording and playback on comments, questions, and replies.
- Hide the recorder for teens. RLS must also reject teen uploads.
- Use the format and maximum duration chosen by the voice spike (`fixes.md` step 29).

**Done when:** an adult can attach voice to a comment or question and reply with voice to text (and text to voice). A teen can participate in text only.

### Phase 7 — Facilitation summary (P1)

Leaders interpret engagement. Do not score anyone.

- SQL view or security-definer function: density by verse, reaction-type totals, public items grouped by location, private questions separated, members with or without attributed posts.
- Leader-only facilitate screen.
- Confirm the query cannot return reaction identity.
- Optional discussion-plan draft: a leader asks for it, the prompt file supplies the instructions, and the model receives no names (`plan.md` 7.3).

**Done when:** a leader can point to a high-confusion or high-feeling verse, unanswered public questions, and private questions that need attention.

### Phase 8 — Evaluation harden

This is release work for the course, not a new feature set.

- Re-test the full `spec.md` §13 loop on web and on one mobile client.
- Account deletion and anonymization of attributed content. For the school version Elizabeth deletes accounts by hand with a runbook; self-service deletion is parked.
- Invite links on a real hostname. Custom-scheme fallback is enough if Universal Links are not ready.
- Deploy the web app (Vercel or EAS Hosting).
- Wake-the-database note for demos (Supabase Free pauses after idle time).
- Visual pass: empty states, errors, teen vs adult copy. Do not redesign.

**Done when:** a small study can complete the acceptance loop without you touching the database by hand. Account deletion is the one manual step.

### Phase 9 — Personal practices (P2, time permitting)

Same app and same Supabase project. New tables and routes only. Specify one practice at a time, then implement that one.

### Phase 10 — Later (P3 or store distribution)

Templates, extra translations, leader-only notes, and notifications wait until Phase 8 is done. App Store and Play Store wait until a hosted web evaluation is no longer enough. They need paid developer accounts and are not required by the current spec.

## What not to do early

- Do not mock every screen in high fidelity before Auth works.
- Do not write the full schema on day one. Membership will teach you what sessions and comments need.
- Do not add push notifications, social login, or another Bible translation to "get infrastructure out of the way."
- Do not submit to stores so you can "test a real app." Expo Go and a web URL are the real app for this project.
- Do not start P2 while comments, private questions, or invites are unfinished.

## Suggested demo checkpoints

Use these when you need a milestone for yourself or a course:

1. Sign up as teen and adult (end of Phase 2).
2. Create a study and join it from an invite link (end of Phase 3).
3. Publish a passage and read it (end of Phase 4).
4. Comment, ask privately, react (end of Phase 5).
5. Full §13 loop, including voice and facilitation (end of Phase 8).
