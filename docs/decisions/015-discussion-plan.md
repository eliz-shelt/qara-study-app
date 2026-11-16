# 015 — Optional discussion plan draft

## Context

`plan.md` 7.1 and 7.2 give leaders the facilitation evidence and forbid a lesson plan in that query. Elizabeth wants a leader to be able to ask for a draft discussion plan from that evidence, for a school project, at no charge. The draft must not name people. Free model APIs differ on whether they train on prompts. Private questions are pastoral.

## Options

1. **Recommended:** Keep the SQL summary as the evidence. A leader may request one draft from an Edge Function. The system prompt is a file in git. Use Groq's free plan, which does not train on inputs. Strip names before the call. Do not store the draft.
2. Gemini's free tier. It has more room for a long prompt. Google's pricing table marks unpaid use as used to improve its products, so private questions do not belong there.
3. No model. The facilitate screen stays evidence only.

## Decision

Option 1, chosen by Elizabeth on Nov 15, 2026.

- The facilitate screen from `plan.md` 7.2 still presents the evidence and does not score anyone. A draft is created only when a leader asks for one.
- `draft-discussion-plan` is an Edge Function. The Groq key is the function secret `GROQ_API_KEY`. The model is `openai/gpt-oss-120b` while it remains on the free plan.
- The system prompt is `supabase/functions/_shared/discussion-plan-prompt.md`. Pedagogical principles are edited in that file. The app has no prompt editor.
- The model input has no display names, user ids, or reaction identity. Participation is two counts. Private questions are text and verse references, kept in their own list.
- A World English Bible session may include passage text. An ESV session sends verse references only.
- The draft is shown to the requesting leader. One draft is kept for the session, as a private Storage file linked from `discussion_plans`, and every leader of the study reads that same draft until one of them regenerates it. Members cannot request or read it.
- A missing key leaves the evidence screen working. The draft action reports that a plan cannot be drafted.

## Consequences

- `spec.md` §8.3 describes the draft. §8.2 remains the evidence summary. `plan.md` 7.1 still forbids a lesson plan inside `facilitation_summary`.
- `plan.md` 7.3 builds the function, the anonymizer, and the button. Elizabeth sets `GROQ_API_KEY` before the live verify.
- `.cursor/rules/secrets.mdc` treats the Groq key like the ESV and Resend keys.
