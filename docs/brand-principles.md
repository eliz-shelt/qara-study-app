# Brand principles

Agents follow this file for voice and visual values. Screen structure stays in [`ui-principles.md`](ui-principles.md). Product behavior stays in [`spec.md`](../spec.md). Token names stay in [`decisions/011-design-tokens.md`](decisions/011-design-tokens.md). If this file and `spec.md` disagree, follow `spec.md`.

Apply the voice on any screen you write. Apply the visual values by editing `global.css`, not by restyling screens one by one. The passage reading mode in [The passage](#the-passage) arrives in `plan.md` step 7.11. Do not add it to an earlier step.

The name's origin stays in `spec.md`: qara means "to read aloud." The brand idea is the one Elizabeth chose: meaning the group makes together.

## Personality

Qara feels like a group conversation. People walk alongside each other and grow closer to God together.

The product should feel:

- Gentle
- Encouraging
- Intuitive
- Easy for people with different abilities and different church backgrounds
- Contemporary, like a breath of fresh air on a screen

When a choice is ambiguous, write and design for an adult who is new to the Bible. Encourage the activity and the connection. Do not teach doctrine.

## Off limits

The interface never does these:

| Off limits | What it looks like in copy or UI | What you do instead |
| --- | --- | --- |
| Judgment | "That's not right." "You should know better." | Describe what happened |
| Ranking | Scores, levels, who is ahead | Show the group's comments, questions, and reaction counts |
| Rewards | Points, badges, streaks, confetti | Let a finished action feel complete |
| Guilt | "You're not there yet." | Invite the next real action once |
| Manipulation | Urgency, shame, or a countdown to make someone act | Say what the screen is for |
| Nagging | Repeated prompts to write more, react more, or come back | One invitation, then stop |
| Hype | Exclamation-heavy praise, "awesome," "crushing it" | A calm welcome |
| Cutesy | Baby talk, puns, cartoon church clip-art, parchment, gilt | A flat contemporary layout |

Church-insider words stay out of buttons, errors, and empty states. Words such as fellowship, quiet time, sin, and disciple assume a background this person may not have. The purpose can name God. A button does not preach.

## Voice

Members and leaders hear the same voice. Speak as "we." Sound glad. Blame the situation, never the person.

| Moment | Ship | Reject |
| --- | --- | --- |
| Unknown error | Whoops, something went wrong. Please try again later. | A status code, "That's not right," or a stack trace |
| Known error | Name the object and the next step. "Could not load this study. Try again." | "You should know better." |
| Empty | Nothing's here yet. | A lecture, a list of tips, or "You're not there yet." |
| Welcome | We're glad you're here. | A doctrinal introduction |

Use "Please try again later" only when the person cannot succeed by trying now. When a retry can work now, say "Try again."

On an empty screen, add one short invitation only when this person can supply the missing thing. "Nothing's here yet. Create a study." When they cannot, stop after "Nothing's here yet."

Use "We're glad you're here" on arrival (signed out, or the first screen after sign-in). Do not repeat it on every screen.

## The passage

The passage is the most important thing on a session screen. A person can read it above everything else.

- Set passage text in the invitation face. Set titles, buttons, comments, questions, and errors in the utility face.
- Keep space around the passage. Use `lg` and `xl` between the passage and the chrome. Use `md` inside a group of controls.
- Chrome can be hidden and brought back. The control that does this is easy to find, labeled with words, and available to keyboard, pointer, and touch.
- Hiding chrome hides the tools. It does not hide the passage, and it does not change where Back goes once the chrome returns.

## Look

These values are chosen. They are no longer placeholders. Change them in `global.css`.

| Token | Choice |
| --- | --- |
| `background` `#f7f4ef`, `foreground` `#1c1917` | Paper and ink |
| `accent` `#1d4e4a`, `accent-foreground` `#f7f4ef` | The current teal. It is the calm color for the primary action and links |
| `brown` `#6f4e37` | Sign Out. The label uses the paper background |
| `magenta` `#8e1a62` | Leaving, stepping down, or deleting a study. The label uses the paper background |
| `muted` and `line` | The same value, `#78716c`. Components still use `text-muted` for quiet text and `border-line` for strokes |
| `danger` `#b42318` | A value past its limit, such as a note's character count over 4000. Text only, never a fill |
| Type | Montserrat for both roles (Elizabeth, Dec 14, 2026). 400 is Regular, for passage, body, and caption. 600 is SemiBold, for the word Qara and screen titles. Strong text uses SemiBold too. There is no italic file |
| `rounded-md` | Slightly soft corners on controls. Do not use pills |
| Spacing | Open. Prefer `lg` and `xl` around content. Do not tighten the scale |

`display`, `body`, and `caption` stay the three sizes. The invitation face uses the body size for a verse unless a step sets a passage size in `global.css`.

Do not add a texture, a dark theme, or another accent. Magenta is only for leaving, stepping down, or deleting a study.

## Marks

The tree is `assets/qara-logo.png`. Elizabeth supplied it. On the landing page it sits large, above the word Qara. A small copy sits at the bottom of every screen and opens that page. The same drawing is the app icon, the web favicon, and the splash image. Do not draw a replacement.

Reaction drawings live in `assets/reactions/`. Each reaction shows its drawing and its word: happy, sad, angry, confused, or curious. A drawing without a word is not a label.

## What you do not add

- A second type family, another weight file, or a link to a font host, until Elizabeth names them. Montserrat Regular and SemiBold already live in `assets/fonts/`.
- A reading-mode toggle on a step that does not change the session screen.
- Imagery in comments, questions, or resources. That stays out of scope in `spec.md`.
- A restyle of screens this step does not touch.
