# strategy.md

Your playbook. Agents follow [`plan.md`](plan.md). You decide when they start, you do the Human steps, and you decide when a step is actually done.

## Which file to open

| Question                         | File                                     |
| -------------------------------- | ---------------------------------------- |
| What should the product do?      | [`spec.md`](spec.md)                     |
| What stack and permissions?      | [`ARCHITECTURE.md`](ARCHITECTURE.md)     |
| Why this order (scaffold vs UI)? | [`IMPLEMENTATION.md`](IMPLEMENTATION.md) |
| What is the next exact step?     | [`plan.md`](plan.md)                     |
| What do I do at the keyboard?    | This file                                |

Do not invent a new sequence. If you are unsure what is next, open `plan.md` and find the first `- [ ]`.

## Default loop

One sitting is one step. While `fixes.md` has a step that is not `- [x]` and its Gate is met, follow `fixes.md` **Resume** instead of `plan.md`.

1. Open the active file (`fixes.md` or `plan.md`). Read the first `- [ ]` step only.
2. If it says **Human: yes**, do that work yourself (accounts, keys, clicks). Then come back.
3. If it says **Human: no**, start a local Cursor Agent on the MacBook with the prompt below.
4. Watch Auto-review prompts. Deny anything that prints env files, skips git hooks, force-pushes, or writes a privileged key into the repo.
5. When the agent stops, run that step's **Verify** yourself on web and, once the app exists, Expo Go. Do not take the agent's word for a UI path.
6. Before you commit or mark the step done, run the automated gate (same as CI and pre-commit). From the repo, in Agent chat or the Cursor CLI, invoke **`/verify`**. That runs `npm run check` (lint, format, typecheck, tests, secret scan) and reports results. Fix failures or send them back to the agent. The skill is project-only (`.cursor/skills/verify/`); run the CLI from this repo root.

7. If Verify fails, tell the agent the failure and only that step. If Verify passes, confirm the agent set `- [~]` (awaiting your review).
8. Commit that step when you are happy. Change `- [~]` to `- [x]` in the same commit. One step, one commit is enough. You commit; or you read the diff and then let the agent commit.
9. Stop. Do not "just start the next one" in the same chat unless you still have attention to review it.

You are the gate. A checked box without your Verify is not progress.

## Prompt to paste

Use this when you start an agent. Change nothing else unless the step is **Human** and you are only asking for instructions.

```text
Do the first unchecked step in fixes.md if it has an open step whose Gate is met; otherwise in plan.md.
Follow that step's Do / Do not / Verify.
Do not start any later step.
If the step is Human, stop and tell me what I must do.
When Verify passes, set the step to `- [~]` and stop. Summarize what I should click.
```

Keep **one Agent chat on one step**. Do not run a second Cloud Agent on the same branch at the same time.

## How you review

Read the diff before you accept the checkbox.

- The change matches that step's **Requirements** and nothing extra.
- UI is not locked to one screen size, orientation, or zoom level. No hardcoded widths, heights, or font pixel sizes.
- No `.env`, keys, or service-role values landed in the repo.
- Docs listed in `plan.md` standing rules are still there.
- You can reproduce **Verify** without opening the Supabase dashboard and editing rows by hand.
- New domain rules have unit tests. Logic is not trapped inside a screen.
- The diff is readable. No copy-paste blocks or extra layers that do not earn their keep.

You do not need to polish UI until Phase 8. Working and permission-correct beats pretty.

## Work you do yourself

These steps are marked **Human** in `plan.md`. The agent may prepare files. You click, create, or paste secrets.

| Step | What you do                                                                                                                                                              |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0.3  | Create one free Supabase project. Disable email confirm for development. Put the URL and anon key in `.env.local` (copy from `.env.example`). Never commit `.env.local`. |
| 2.4  | Register the three fixture users in the app: adult leader, adult member, teen. Keep the password out of git.                                                             |
| 3.4a | Choose Vercel or EAS Hosting and deploy the preview web build. Keep the origin.                                                                                          |
| 3.5  | Create a Resend account. Put the API key and `APP_ORIGIN` in Supabase function secrets, not in the app. Decide whether to verify a sending domain.                       |
| 4.2  | Register an ESV API key at api.esv.org. Put it in Supabase function secrets only.                                                                                        |
| 8.1  | Delete a throwaway account by hand with `docs/runbooks/delete-account.md`.                                                                                               |
| 8.2  | Click the full `spec.md` §13 loop on web and once on a phone or simulator.                                                                                               |
| 8.3  | Promote the 3.4a preview deploy to the evaluation URL and keep the URL.                                                                                                  |
| 8.5  | Confirm the ESV terms check and wake the Supabase project before demos.                                                                                                  |

Before any of those, the agent can tell you the exact dashboard clicks. It must not invent a key or a second Supabase project.

Upcoming keys you will hold: Supabase anon (client), Supabase service role (you only, if ever), ESV, Resend. Anon URL/key may live in `.env.local`. The other three never go in chat, git, or Cloud Agent Environment Variables.

If this folder syncs with iCloud Drive, keep `.env.local` out of Documents or turn off sync for this project.

## Local tools

This repo has a project env, like a Python venv.

| Need                    | Do this                                      |
| ----------------------- | -------------------------------------------- |
| First time on a machine | `.tools/setup-node.sh`                       |
| Each new terminal       | `source .tools/activate.sh`                  |
| App packages            | `npm install` in this repo (`node_modules/`) |

Do not install Node, npm, or Expo on the machine (Homebrew, nvm, `npm install -g`) when `.tools` can hold them. Agents follow the same rule.

## Where you work

**Primary: MacBook, local Cursor Agent.** That is where Expo Go, the iOS Simulator, and later voice recording work.

**Mac Mini:** same git remote, a separate `.env.local` you create by hand. Do not copy a folder that contains secrets.

**Cloud Agents:** optional, and only after 0.1 exists on GitHub. Use them for code-only steps (SQL, stubs, unit tests). They open a draft PR. You pull and run Verify on a Mac. Do not give them the service role, ESV, or Resend keys. Do not use them as the place you "develop the app."

**Windows:** not needed.

Cursor settings you already want: Privacy Mode on, Auto-review (not Run Everything), sandbox on. Ignore and sandbox files are already in the repo.

## When you are stuck

| Situation                      | What you do                                                                                                |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Agent did extra work           | Revert the extra files. Keep only that step. Rerun Verify.                                                 |
| Verify fails                   | Paste the failure. "Stay on step X. Do not continue."                                                      |
| Agent wants a key              | You create it. You paste it into the Supabase dashboard. You never paste it into chat.                     |
| Supabase project is paused     | Open the dashboard and wake it before a demo. Free tier sleeps after about a week idle.                    |
| Install/network blocked        | A host may be missing from `.cursor/sandbox.json`. Add that exact domain; do not set network to allow-all. |
| You disagree with the spec     | Change `spec.md` first, then `plan.md`. Do not let the agent "just make it work."                          |
| You want P2 or a store listing | Finish Phase 8 first. Those items are parked on purpose.                                                   |

## Checkpoints (for you, not the agent)

You can demo or take a breath at these points. They are already in `IMPLEMENTATION.md`.

1. After Phase 2: teen and adult can sign up.
2. After Phase 3: you created a study and joined it from an invite link.
3. After Phase 4: a published passage is readable.
4. After Phase 5: comment, private question, anonymous reaction.
5. After Phase 8: full `spec.md` §13 loop, including voice and facilitation.

Until checkpoint 5, skip App Store, Play Store, extra translations, and personal-practice content.

## What "done for today" means

- The first unchecked step is either still `- [ ]` (honest) or `- [x]` because **you** ran Verify.
- `git status` is clean, or you know why it is not.
- No secret is in the last commit.
- You know the next step's number without asking an agent to "keep going."
