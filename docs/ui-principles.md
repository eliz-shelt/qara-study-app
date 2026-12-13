# UI principles

Agents follow this file when building or changing a Qara screen. Product behavior stays in [`spec.md`](../spec.md). Color, type, and spacing stay in `global.css` ([decision 011](decisions/011-design-tokens.md)). If this file and `spec.md` disagree, follow `spec.md`.

Apply these rules to the screen in the current `plan.md` step. Leave every other screen as it is. Steps 7.4–7.13 bring the existing screens up to these rules, one screen at a time. Step 8.4 fills empty and error copy that pass missed.

## How you use this file

Before you write the screen, fill in the [screen contract](#screen-contract) in the step summary. Then build that screen. When you stop, run the [checks](#checks).

You design the barrier out of the screen. You do not ask the person to learn the database, the route tree, or a private vocabulary.

## What agents get wrong

An agent that mirrors the schema produces a screen a person cannot navigate. These are the failures this file exists to prevent.

| Failure | What the person experiences | Rule |
| --- | --- | --- |
| The screen lists tables | "Studies," "Session," and "Membership" name the code, so the person cannot tell which object they opened | The title is the object's own name once it has loaded |
| The stack header is hidden and Back is a one-off control | Place and return are different on every screen | Every screen shows where the person is and returns to its parent |
| Every action is the same button | Create, join, sign out, and the list compete | One primary action; the list is the body |
| Schema words are the labels | "Anchor," "facilitate," and "membership" leak into the UI | Use the plain words in [Language](#language) |
| A control is shown and then rejected | A teen sees Record and then an error | Omit actions that role cannot do |
| The passage sits under a stack of tools | Reading, the actual job, starts below the chrome | On a session, the passage is the body |
| Feedback scores the person | Points, streaks, or "good answer" turn study into a quiz | Confirm the action; do not judge the content |

## Product bounds

Universal Design for Learning asks for options. Qara already chooses which options exist. Do not add a feature to "cover" a guideline.

| Bound | Source | What you do |
| --- | --- | --- |
| The app prepares a gathering. It does not replace it. | `spec.md` §1 | A session supports reading and responding between meetings |
| No quiz, grade, rank, streak, or leaderboard | `spec.md` §1 and §3.2 | Confirm saves. Show group patterns to leaders. Never score a person |
| A new reader can open a session, read, react, and comment with no special jargon | `spec.md` §11.4 | The member path in [Checks](#checks) is the test |
| A volunteer leader can create a session, pick a passage, add two questions, publish, and see where the group is confused, with no training | `spec.md` §11.4 | The leader path in [Checks](#checks) is the test |
| Same destinations on phone, tablet, and web | `spec.md` §3.3, `responsive-ui.mdc` | Reflow the layout. Keep the same places |
| Text for everyone. Voice for adults. No images | `spec.md` §11.4 | Hide voice from teens. Do not add pictures, drawing, or rich text |
| English UI | `spec.md` §2 | Do not add a language switch. Show the Bible translation name (World English Bible or ESV) |
| Reactions stay anonymous. Private questions stay private | `spec.md` §11.1 | Counts only. Never "you and 3 others." Mark a question private before it is sent |
| Tokens only | Decision 011 | Do not put hex, raw sizes, or a new visual system in a screen |

## Universal Design for Learning

CAST published Universal Design for Learning (UDL) Guidelines 3.0 in July 2024. The goal is learner agency that is purposeful and reflective, resourceful and authentic, and strategic and action-oriented.

UDL has three principles:

- **Engagement** — the why. Interest, effort, and emotional safety.
- **Representation** — the what. How information is perceived and understood.
- **Action and expression** — the how. How a person navigates and responds.

Guidelines 3.0 treat identity as part of variability, and they treat barriers as properties of the design. The verbs below are the considerations that change a Qara screen. Cite numbers in the step summary when a screen choice is not obvious. Do not cite them in the UI.

Source: [CAST, Universal Design for Learning Guidelines version 3.0](https://udlguidelines.cast.org/more/about-guidelines-3-0/) (2024).

### Engagement

Help the person see why this screen matters, choose a response that fits, and continue without being ranked or exposed.

| Consideration | On a Qara screen |
| --- | --- |
| 7.1 Choice and autonomy | Offer the responses the spec allows for this role: a reaction, a comment, a public question, a private question, and voice for an adult. Do not force a paragraph before a reaction counts |
| 7.2 Relevance | Put the passage, the meeting date when one exists, and one sentence of purpose where the person starts reading |
| 7.3 Joy and play | Make a finished action feel complete ("Comment posted"). Do not add points, badges, streaks, or confetti |
| 7.4 Threats and distractions | Keep reactions anonymous. Let the asker choose private before sending. Ask before a destructive action. Do not interrupt reading with a modal that is not the current task |
| 8.1 Purpose of the goal | The heading and the first sentence say what this screen is for, in the person's words |
| 8.2 Challenge and support | A reaction is enough for a first response. Commenting is optional depth. A leader opens the discussion summary from the session without a tutorial |
| 8.3 Collaboration | Show the group's comments and questions as a shared conversation. Do not turn them into a scoreboard |
| 8.4 Belonging | Show the study name, the person's display name, and a plain role word: Member or Leader |
| 8.5 Action-oriented feedback | Say what happened and what to do next: "Saved" or "Could not post. Try again." Do not evaluate the content |
| 9.1–9.4 Emotional capacity | Keep the reading view quiet. An error names the failure and the next action. The study's social contract is visible before the person joins |

### Representation

The passage is the content. Chrome introduces it and then gets out of the way.

| Consideration | On a Qara screen |
| --- | --- |
| 1.1 Customize the display | Use the type and spacing tokens. Let text scale. The title, Back, and the primary action still fit when text is larger |
| 1.2 More than one way to perceive | Text is always available. An adult may add voice; a person who cannot hear still has the typed body. Do not convey meaning by color alone |
| 1.3 Perspectives | Leave interpretation in the group's own comments and questions. Do not rank readings and do not illustrate the passage |
| 2.1 Vocabulary | Use the words in [Language](#language). Define a term on the screen if a new reader needs it |
| 2.2 Decoding | Show the book and the verse range in a consistent pattern, such as John 1:1–5. Keep verse numbers visible. Spell the book name |
| 2.3 Language | The UI stays in English. The translation name is visible because the words of the passage depend on it |
| 2.4 Symbols | Pair a symbol with a word. Reaction choices use the words happy, sad, angry, confused, and curious |
| 2.5 Media | Text for every response. Voice only where the spec allows it. No images |
| 3.1 Prior knowledge | A reader new to the Bible sees the book, the chapter, and the verses, not an internal id |
| 3.2 Patterns | Group the passage by verse. Keep a resource next to the passage it supports. In the leader summary, group by what the spec names: confused, engaged, or silent |
| 3.3 Ways of knowing | A reaction, a question, and a comment are all complete responses. Do not prompt the person to "add more" after a reaction |
| 3.4 Transfer | The leader summary exists so the live meeting can use what the group already did. Do not build a second activity inside that summary |

### Action and expression

The person can move, go back, and respond with the means this role has.

| Consideration | On a Qara screen |
| --- | --- |
| 4.1 Navigation and response | One path in, one parent back. Support touch, pointer, and keyboard. Do not make a gesture the only way to do something |
| 4.2 Assistive technology | Name every control. The visible label and the accessible name match. Placeholders are hints, not labels. Move focus in reading order. Announce errors with a live region |
| 5.1 Media for communication | Everyone can type. Adults can record. A reply may pair text with voice, as the spec allows |
| 5.2 Tools | Use the response types in the spec. Do not add a formatter, a drawing tool, or an image upload |
| 5.3 Graduated support | Order the member's effort as react, then comment or question. Order the leader's effort as passage, then questions, then publish |
| 5.4 Expression bias | A short reaction is a full contribution. Hide voice from teens. Do not show a disabled Record button that explains the person's age |
| 6.1–6.3 Strategy | Show the next meaningful step for this role. Show Publish only when this session can be published |
| 6.4 Monitoring progress | A leader sees where the group is confused, engaged, or silent. A member does not receive a personal progress score |
| 6.5 Exclusionary practices | If this role cannot do the thing, omit the control. Do not render it and then fail the press |

## Navigation

Information architecture is the same at every width. Layout may reflow. Destinations may not.

```text
Signed out
  Landing                         what Qara is
    Sign in
    Create account
  Join with an invite

Signed in
  Studies                         home
    Study                         one group
      Session                     the passage is this screen
        Prepare discussion        leaders only
    New study                     adults only
    New session                   leaders only
```

Practices are not a destination until a P2 step says they are. Do not add a tab, a drawer, or a second navigator for them.

### Place

- The title is the study name or the session title as soon as that name has loaded. A generic title ("Study", "Session") is only the loading and error title.
- Back returns to the parent in the tree above. Back from a study opens Studies. Back from a session opens that study. Back does not sign the person out and does not jump to an unrelated route.
- The person can answer "Where am I?" and "What does Back open?" without reading the URL.
- A custom header is fine. A missing header is not. `headerShown: false` requires a visible title and a visible Back on that screen.
- A deep link opens the same screen and the same parent.

### One primary action

Name one primary action for the screen. It is the control the person came to use.

| Screen | Primary action | Everything else |
| --- | --- | --- |
| Studies | Open a study | Create and Join are secondary. Sign out is an account action, separate from the list |
| Study | Open a session | Invite, members, and new session are secondary and appear only for a role that can use them |
| Session | Read the passage, then respond on a verse | Show interactions is a button under the title. Prepare discussion and Edit follow it for a leader. A leader can edit a draft before publishing |
| Prepare discussion | Read where the group is confused, engaged, or silent | Regenerating a draft is secondary |

The list or the passage is the body. Do not stack sign out, join, create, and the list as equal buttons.

### Reach

- Give each control a hit area of at least 44 by 44 points.
- Keep the primary action available without covering the passage. On a phone, the passage scrolls and the response action stays reachable. On a wide screen, the passage stays in the main column.
- Respect safe areas. Do not place Back or the primary action under the status bar or the home indicator.

## Language

Use these words in labels, titles, empty states, and errors.

| Say | Avoid in the UI |
| --- | --- |
| Study | Membership, org |
| Session, only if you also show its title | Row, record |
| Passage | Anchor, range id |
| Comment | Post, payload |
| Question | Ticket |
| Private question | Hidden, secret |
| Reaction, and the five words happy, sad, angry, confused, curious | Emoji-only buttons, "you and N others" |
| Prepare discussion | Facilitate, admin panel |
| Member, Leader, Admin | A raw role value. Use Admin only on the actions an admin alone can do, such as deleting the study or granting a leader |
| Invite code | Token |
| Try again | Null, undefined, a status code |

Write errors as a sentence with a next step: "Could not load this study. Try again." Tone, welcome, and empty-state lines are in [`brand-principles.md`](brand-principles.md).

## Screen contract

Put this in the step summary before you build. Do not put it in source comments.

```text
Job:        <one sentence, the person's verb>
Who:        signed out | member | teen | leader
Place:      title = <object name>; Back opens <parent>
Primary:    <one action>
Responses:  <which of react, comment, public question, private question, voice>
            Hidden for this role: <list or none>
States:     loading / empty / error / denied / success — one sentence and a next step each
Words:      <labels you will use>
```

A screen with two jobs in the Job line is two screens, or the second job is secondary.

## Checks

Do these before you mark the step ready. A screenshot of the happy path is not enough.

1. Walk the member path in `spec.md` §11.4: open a session, read the passage, react to a verse, leave a comment. Each step has a label a new reader understands.
2. Walk the leader path in `spec.md` §11.4 when this screen is part of it: create, pick a passage, add two questions, publish, open Prepare discussion.
3. From this screen, answer where you are, and open Back. Back lands on the parent with the list or passage still there.
4. Enlarge text. The title, Back, and the primary action still fit.
5. A teen does not see a voice control. An adult does, on a comment or question.
6. Nothing on the screen scores, ranks, or names who reacted.
7. Loading, empty, error, and denied each have a sentence and a next step.
8. Every control has a name that matches its visible label. Color is not the only signal.
9. The screen uses token classes. It adds no hex, no one-off font size, and no component library.
10. Phone and a wide web window show the same destinations.

## What this file does not let you do

- Restyle screens outside the current step.
- Invent a layout for a screen the current step does not build.
- Add a tab bar, a drawer, an icon pack, or a component library. `plan.md` 0.2 limits shared primitives. Extract a shared component only when a second screen needs the same UI.
- Add gamification, images, a language switch, or another Bible translation.
- Quote these guidelines in the interface.
