# Qara Product Spec

Qara is a collaborative Bible study app. It scaffolds asynchronous engagement with Scripture before a synchronous Bible study so that in-person or live meetings can be more focused, and so that members can practice engaging the text with less social pressure.

Qara does **not** replace the gathering. It prepares for it.

The name comes from the ancient Hebrew word meaning "to read aloud."

## 1. Purpose

Qara helps small Christian Bible studies of adults and/or teens:

- Read and mark up a planned passage before the meeting.
- Share thoughts, questions, and emotional responses in a structured way.
- Give volunteer leaders a clear picture of where the group is confused, engaged, or silent so they can shape the live discussion.

Desired outcomes (product constraints, not features):

- Members grow more comfortable engaging the Bible individually and with others, regardless of prior knowledge.
- Members practice regular spiritual engagement between meetings.
- Leaders, who often have content knowledge but little teaching training, get practical support for preparing sessions and facilitating discussion.

The app must not quiz, grade, rank, or otherwise assess biblical knowledge. Learning evidence is the group’s own comments, questions, and reactions, interpreted by leaders.

## 2. Audience and context of use

**Primary users:** Members and leaders of small co-ed Bible studies (roughly 3–30 people; typical comfortable size 6–12). Studies may include adults, teens, or both.

**Age:** Users must be 13 or older. Leaders must be adults (18 or older). A teen may be a member; a teen may not create a study or be granted leader status.

**Language:** English only for this project. Additional Bible translations are a later stretch. Translating the app itself is out of scope for the foreseeable future.

**Setting:** A preexisting gathering, in person or online, that already includes reading a passage, discussing it, and often also social time, prayer, and worship. Qara is used mainly **between** meetings. A session’s meeting date tells members when that passage will be discussed live. It does not start or stop interaction.

**Typical loop:**

1. A leader creates a session with passages and any supporting prompts or resources, and publishes it to the study.
2. Members read and interact with the session.
3. Before the live discussion, leaders review interaction patterns and decide what to emphasize.
4. The group meets. Qara is optional during the meeting itself. Members may keep interacting with the session afterward.

## 3. Scope

### 3.1 In scope for this project (priority order)

**P0 — Collaborative text interaction**

- Account creation (email and password, unique display name) and agreement to the app Social Contract.
- Joining a study as a member (invite code, invite link, or emailed invite).
- Reading session passages. The school build uses the World English Bible. ESV is a second choice per session once the API key exists ([decision 014](docs/decisions/014-web-then-esv.md)).
- Adding comments, questions, and reactions anchored to the text.
- Typed text for all users. Voice memos on comments and questions for adult users.

**P1 — Leader session authoring**

- Creating a study (adult users only) and inviting members.
- Creating and publishing sessions, including an optional meeting date that is informational only.
- Choosing Bible passages.
- Adding member-visible resources (reflective prompts, discussion questions, notes, links).
- Reviewing group interaction in a facilitation summary.

**P2 — Personal spiritual practices (time permitting)**

Independent of any study: guided activities for prayer, Bible verse memorization, and worship. Each practice uses specific content, designed around the learning principles from the course. Content for each practice will be specified separately, one practice at a time.

**P3 — Later if time remains**

- Pre-written study templates for leaders.
- Additional personal spiritual resources.
- Optional leader-only session resources (teaching notes not shown to members).
- Notifications that a session is published, that someone interacted, or that a meeting date is approaching.
- Additional Bible translations beyond the World English Bible and ESV.

### 3.2 Out of scope

- Replacing live gatherings, chat-style group messaging, event planning, meal coordination, or church administration.
- Knowledge quizzes, scores, streaks-as-grades, or public leaderboards.
- Images in comments, questions, or resources.
- Closing, archiving, or otherwise ending interaction on a session.
- App UI translation / localization.
- Research-study administration (consent forms, surveys, experimental grouping). Those belong to a separate evaluation plan, not the product.
- A specific implementation stack. This spec is stack-agnostic.

### 3.3 Platforms

The product is a smartphone app for iPhone and Android, with a web version for easy access and project evaluation. Behavior and information architecture are the same across platforms; layout may adapt to screen size. Invite links must work on web and deep-link into the app after install.

## 4. Terms

| Term                      | Meaning                                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **User**                  | Anyone with an account. Must be 13 or older.                                                                                                                                                |
| **Adult**                 | A user who is 18 or older. Only adults can be leaders.                                                                                                                                      |
| **Teen**                  | A user aged 13–17. Teens may be members only.                                                                                                                                               |
| **Study**                 | A persistent group that meets around Bible study. Corresponds to one real-world Bible study group.                                                                                          |
| **Leader**                | An adult member who can author sessions, invite or remove members, and see private questions and facilitation summaries for that study.                                                     |
| **Admin**                 | A leader who also grants and revokes leader status, designates other admins, and can delete the study. The study creator is its first admin. Every study has at least one admin.            |
| **Member**                | A user who belongs to a study. Leaders are also members for the purpose of reading and interacting with the text.                                                                           |
| **Session**               | One planned unit of study: one or more Bible passages plus optional resources. May include an informational meeting date. Once published, it remains available for reading and interaction. |
| **Passage**               | A contiguous Bible reference within one book (for example John 1:1–5 or John 1:50–2:2) included in a session. A passage may cross chapters.                                                 |
| **Resource**              | Leader-provided supporting material for a session, such as a reflective prompt, discussion question, note, or link. Member-visible unless later marked leader-only (P3).                    |
| **Comment**               | An attributed response attached to a subset of the session text. Visible to all members of the study.                                                                                       |
| **Question**              | An attributed inquiry attached to a subset of the session text. Public to the study, or private to the asker and the study’s leaders.                                                       |
| **Reaction**              | An anonymous, predefined emotional response attached to one or more whole verses.                                                                                                           |
| **App Social Contract**   | Fixed global community rules accepted at account creation: respect, kindness, and fair treatment.                                                                                           |
| **Study Social Contract** | Optional group norms for one study, written by a leader. If present, a joining user must acknowledge it before becoming a member.                                                           |
| **Anchor**                | The portion of Scripture a comment, question, or reaction is attached to.                                                                                                                   |

## 5. People, roles, and permissions

### 5.1 Account

- A person creates one user account with **email and password**.
- The user chooses a **display name that is unique** across the app. This name is shown on attributed interactions.
- At signup the user confirms they are at least 13 and provides enough information to distinguish teen from adult (so leader eligibility can be enforced).
- At account creation, the user must agree to the **app Social Contract** before using the app. Disagreement means they cannot proceed. This text is global and not customizable per study.
- A user may belong to more than one study, and may be a leader in one study and only a member in another.

### 5.2 Study membership and invites

- Any **adult** user may create a study and thereby become its first **admin**. Teens cannot create studies.
- A study may have more than one leader and more than one admin. An admin is a leader with extra powers. Only admins grant or revoke leader status, and only for **adult** members. An admin may designate another adult member as an admin. No one can revoke another admin.
- Every study has at least one admin. An admin must designate another admin before stepping down, leaving, or deleting their account. Only admins may delete a study.
- Members may leave a study. Leaders may remove a member from a study. An admin revokes a leader's status before that person can be removed.
- Removed or departed members lose access to that study’s sessions and interactions. Their previously posted public comments and questions remain, attributed to a non-identifying placeholder if the account is gone; private questions they asked are no longer shown to remaining leaders as an active thread (historical private questions may remain visible to leaders as content, without implying the asker is still in the group).

**How people join**

A leader can invite in three equivalent ways:

1. **Invite code** that an existing user enters in the app.
2. **Invite link** that takes an existing user into the join flow.
3. **Email invite:** the leader enters an email address. That person receives an email containing a link.

The emailed link must support people who do not yet have an account:

1. Open the link.
2. If the app is not installed, go to app download (web users may continue on the web version).
3. Sign up (email/password, unique display name, age confirmation, app Social Contract).
4. After signup, join the study.

If the recipient already has an account, the same link signs them in if needed and takes them to join the study. Invites must not make study content world-readable without joining.

If the study has a Study Social Contract, the joining user must **acknowledge it before they become a member**. If the study has none, they join without that step. Existing members are not retroactively blocked if a leader adds or edits a Study Social Contract later; the current text remains visible to members.

### 5.3 What each role can do in a study

**Any member (including leaders)**

- Read published sessions, passages, and member-visible resources.
- Add comments, questions, and reactions on published sessions.
- Edit or delete their own comments and questions.
- Change or remove their own reactions.
- See public comments and questions, including who wrote them.
- See reaction **counts** by type per verse, never who reacted.
- See the Study Social Contract if the leader has set one.

**Leaders additionally**

- Edit study settings (name, description, membership, Study Social Contract).
- Invite and remove members.
- Create, edit, and publish sessions.
- Choose passages and add or edit member-visible resources.
- See private questions.
- See a facilitation summary of the session (see §8).
- Ask for a draft discussion plan of a published session (see §8.3). The draft is shown only to leaders.

**Admins additionally**

- Grant and revoke leader status (adults only).
- Designate other adult members as admins, and step down while another admin remains.
- Delete the study.

**No one**

- See who posted a given reaction.
- Grade, score, or rank members.
- Interact in a study they do not belong to.
- Grant leader or admin status to a teen.

**Teen-specific limits**

- Teens interact with **typed text only**. They cannot add voice memos, including as replies.
- Adults may add typed text and/or a voice memo on comments, questions, and replies. An adult may reply with voice to a text item, and with text to a voice item.

## 6. Core objects

### 6.1 Study

A study has:

- A name
- An optional description
- One or more adult leaders, at least one of them an admin
- Zero or more additional members
- Zero or more sessions
- An invite code and invite link
- An optional Study Social Contract, written by a leader. Joiners must acknowledge it when it exists.

A study exists across many gatherings. It is not the same as a session.

### 6.2 Session

A session has:

- A title
- An optional **meeting date/time**, shown so members know when that passage will be discussed live. This date does not start or stop interaction.
- A status: **draft** or **published**
- One or more passages
- Zero or more member-visible resources
- The comments, questions, and reactions attached to its text

Rules:

- Only leaders of that study can create or edit a session.
- Draft sessions are visible only to leaders. Members see **published** sessions.
- Once published, a session stays available for reading and for new comments, questions, and reactions. There is no close, archive, or auto-end behavior.
- A session may include multiple passages, including non-contiguous ones (for example, a Gospel reading and a related Psalm).

### 6.3 Passage and text presentation

- Scripture is shown as ordered verses, each identifiable by book, chapter, and verse.
- The school build shows the **World English Bible**. A session keeps that translation. When the ESV API key exists, a new session may choose the **English Standard Version (ESV)** instead ([decision 014](docs/decisions/014-web-then-esv.md)). The app is not paid; ESV use must still follow Crossway’s current license terms (attribution, verse limits, and any other conditions). Those terms must be verified before shipping ESV text, not assumed.
- Members can select:
  - A **subset of the displayed text** (phrase, sentence, or span of verses) as an anchor for a comment or question.
  - **One or more whole verses** as an anchor for a reaction.
- The app must preserve the connection between an interaction and its anchor even if the user later views a different session.
- Translations beyond the World English Bible and ESV are a stretch goal (P3+), not part of the initial product.

### 6.4 Resource

A resource belongs to a session and is one of:

- Text / prompt (reflective question, historical note, discussion question)
- External link

All resources in P0/P1 are visible to members. **Leader-only resources** (teaching notes hidden from members) are a P3 option.

Resources are not themselves the primary commenting surface. Comments, questions, and reactions attach to Scripture. Members may still reference a resource in the body of a comment.

## 7. Collaborative interaction

This is the heart of the product.

### 7.1 Reading

From a published session, a member can:

- Read the passage in verse form, in the session's translation.
- See member-visible resources associated with the session.
- See existing public comments and questions in context (near or on their anchors).
- See per-verse reaction totals for each of the five types.
- Filter or focus the text by interaction type (for example, show only verses with “Confused” reactions, or only verses with comments). This is helpful for leaders and is available to all members.

### 7.2 Comments

- Authored by a member; authorship is visible to the study.
- Anchored to a subset of the session’s Scripture text.
- Body is typed text and/or a short voice memo. Adults may use voice; teens use typed text only. Images are not supported. Links may appear as text in the comment body.
- Visible to all current members of the study.
- Other members may reply to a comment. Replies stay with the original anchor (threaded discussion, not a general chat).
- Reply media may mix: an adult may reply with a voice memo to a text comment, and with text to a voice comment. Teens reply in text only.
- The author may edit or delete their comment. A leader may delete a comment that violates the app or study Social Contract.

### 7.3 Questions

- Authored by a member; authorship is visible to whoever is allowed to see that question.
- Anchored to a subset of the session’s Scripture text.
- Body is typed text and/or a short voice memo, with the same adult/teen media rules as comments.
- Visibility is chosen by the asker at creation:
  - **Public:** all members of the study see it and may reply.
  - **Private:** only the asker and the study’s leaders see it. Leaders may reply. Other members cannot see that it exists.
- Public questions may be answered by any member; this is peer scaffolding, not a help-desk ticket. Reply media may mix the same way as comment replies.
- The asker may change a private question to public. They cannot make a public question private after others have seen it.
- The author may edit or delete their question. A leader may delete a question that violates the app or study Social Contract. Deleting a private question removes it from leaders’ view.

### 7.4 Reactions

- Anonymous. The system must not reveal, even to leaders, which user reacted.
- Exactly five types, each with a stable label and emoticon:
  - Happy
  - Sad
  - Angry
  - Confused
  - Curious
- Anchored to one or more **whole verses** in the session (not arbitrary substrings).
- A member may place at most **one type per verse**. They may change the type or clear it.
- A member may react to many verses, including a multi-verse selection that applies the same type to each selected verse.
- Everyone in the study sees **counts per type per verse**, not a list of people.
- Reactions exist so members can express impressions they would not comfortably attach to their name.

### 7.5 Social contracts and moderation

- The **app Social Contract** is fixed text, shown and accepted at signup. It emphasizes respect, kindness, and fair treatment.
- A study may have a separate **Study Social Contract**, written by a leader. It does not replace the app Social Contract. If one exists at join time, the joining user must acknowledge it before becoming a member. Members can still read the current text after they have joined.
- Members can report a comment or public question.
- Leaders see which posts are reported, how many times, and the reasons. They do not see who reported.
- Leaders can delete reported or violating content in their study, or dismiss its reports.
- There is no requirement in this project for automated content filtering.

## 8. Leader facilitation

Leaders use Qara to author the session, and before the live discussion to interpret the group’s engagement.

### 8.1 Authoring

A leader can:

- Create a session, set a title and optional meeting date, and keep it in draft until ready.
- Choose passages in the session's translation and add one or more of them.
- Add member-visible resources: discussion questions, reflective prompts, brief notes, and links.
- Publish the session, which makes it available to members for reading and interaction. Published sessions stay interactive; leaders do not close them.
- Edit a published session (passage list and resources). Existing anchors on removed verses become unresolved and their interactions remain visible in an “unanchored” list rather than disappearing.

### 8.2 Facilitation summary

For a published session, leaders get a summary that supports formative judgment without scoring anyone. It includes:

- Which verses have the most comments, questions, and reactions.
- Breakdown of reaction types by verse (especially Confused, Angry, Sad vs Happy/Curious).
- List of public questions and comments, grouped by passage location.
- Private questions, clearly separated from public ones.
- Which members have and have not posted any **attributed** interaction (comment or question) in this session. This must **not** use reaction data, because reactions are anonymous.
- A simple sense of discussion density: verses with much interaction vs verses with none.

Leaders use this to decide what to spend live time on (for example, a confusing stretch, a beloved verse, or a silent section). The screen presents that evidence. It does not score anyone.

### 8.3 Discussion plan draft

A leader of a published session may ask for a draft discussion plan. The draft is a suggestion the leader edits. It does not replace the summary in §8.2, and it is not a grade.

- The leader chooses when to draft. The product does not draft a plan on its own.
- The draft is shown only on the facilitate screen. Members do not see it. One draft is kept for the session and shared by every leader of the study until a leader regenerates it.
- The model receives no display names, user ids, or reaction identity. Participation arrives as two counts: how many current members have posted a comment or question, and how many have not.
- Private questions go to the model as question text and verse references. The draft may discuss that text only in a leader-preparation section, and it must not name an asker.
- The instructions the model follows are the file `supabase/functions/_shared/discussion-plan-prompt.md`. Pedagogical principles from class are edited in that file. Leaders do not edit the prompt in the app.
- A World English Bible session may include the passage text. An ESV session sends verse references only.
- Voice memos have no transcript, so the draft is based on text.
- Before drafting, the leader may check Show educational principles. Only then does the draft end with a For Educators section that names the pedagogical principles. The box starts unchecked.
- If the provider key is missing, the summary still loads and the draft action explains that a plan cannot be drafted.

### 8.4 Participation export

A leader of a study can export anonymous participation counts, one row per published session, for the project evaluation. The export holds counts only: comments, questions, replies, and reactions by type, text versus voice, and how many current members have and have not posted. It has no names, ids, or post text, and nothing a leader cannot already see in the app.

## 9. Personal spiritual practices (P2)

Available to any signed-in user, outside a study.

Each practice is a **guided activity with specific content**, not a blank notebook. Content and activity structure will be outlined one practice at a time, using the learning principles from the course. Until those outlines exist, P2 is a reserved area of the product with three named practices:

1. **Prayer**
2. **Bible verse memorization**
3. **Worship**

Shared constraints for all three:

- Private to the user. No social feed and no study-wide sharing unless a later spec says otherwise.
- No grading, ranking, or knowledge testing.
- English-language content.
- Memorization, if it quotes Scripture, uses the same translation and license constraints as session passages.

P3 may add more discipline resources. Those are not required.

## 10. Study templates (P3)

A template is a pre-written starting point for a session or a multi-week study: suggested passages, discussion questions, and prompts. A leader can create a session from a template and then edit it. Templates do not auto-enroll members or replace leader judgment.

## 11. Cross-cutting requirements

### 11.1 Identity and privacy

- Attributed content (comments, questions) shows the unique display name within the study.
- Reactions are anonymous even to leaders and must remain so in every view, export, and summary.
- Private questions are visible only to the asker and that study’s leaders.
- Personal practice data is private to the user.
- Users can delete their account. Account deletion removes or anonymizes their attributed content per §5.2 and deletes personal practice data.

### 11.2 Access and safety

- Only study members see that study’s content.
- Invites (code, link, or email) must not make a study world-readable without joining.
- Users are 13+. Leaders are 18+. No extra parental-consent flow in this project.
- Teen members cannot post voice memos.

### 11.3 Reliability of meaning-making

- Anchors must stay connected to the intended verses across edits where those verses still exist.
- Reaction counts must be accurate and must not leak identity (including via timing artifacts in the UI, such as “you and 3 others”).
- Public vs private question visibility must be enforced everywhere, including search and summaries.

### 11.4 Usability

- A member who has never studied the Bible should be able to open a session, read the passage, react to a verse, and leave a comment without learning special jargon.
- A volunteer leader should be able to create a session, pick a passage, add two discussion questions, publish it, and later see where the group is confused, without training.
- Typed comments and questions are the baseline. Voice memos are required for adult fidelity, not a stretch. Images are out of scope.
- Screen structure, navigation, and plain language follow [`docs/ui-principles.md`](docs/ui-principles.md). Voice and visual values follow [`docs/brand-principles.md`](docs/brand-principles.md).

### 11.5 Notifications

**Required with invites (P1):** sending the email invite described in §5.2.

**Optional (P3):** in-app (and optionally on-device) notices when:

- A session in the user’s study is published.
- Someone replies to their comment or question.
- A leader replies to their private question.
- A meeting date is approaching.

Notifications must not reveal private-question content to non-leaders, and must not reveal reaction identity.

### 11.6 Bible text licensing

The World English Bible is public domain and is the text the school build ships. ESV text is added later on the assumption that a non-paid app can qualify under Crossway’s permitted-use terms. For ESV, the product must:

- Keep the app unpaid while relying on that assumption, or obtain a different license if the app becomes paid.
- Display whatever attribution Crossway requires.
- Stay within any verse-count or quotation limits in the current terms.
- Treat license verification as a release requirement, not an implementation detail to defer.

## 12. Decisions and remaining assumptions

### 12.1 Decided

1. World English Bible for the school build. ESV is a second per-session choice once the API key exists. No further translations until that loop works.
2. Invites: code, link, and email-to-non-users (download → sign up → join).
3. Meeting date is informational. Sessions are not closed or archived; published sessions stay interactive.
4. Leader-only resources are P3, not initial.
5. Voice memos are in scope for comments, questions, and replies. Images are not. Adults may mix voice and text in a thread. Teens use text only.
6. Users 13+. Leaders 18+. Teens start with typed text only (no voice).
7. Accounts: email and password. Display names are unique.
8. App Social Contract is fixed global text at signup. If a study has its own contract, joiners must acknowledge it before becoming members.
9. P2 practices are guided activities with specific content, to be outlined one by one.
10. English only. App translation is a distant stretch.

### 12.2 Assumptions still in force

1. A study may have multiple leaders.
2. Users may belong to many studies.
3. Comments support threaded replies; questions support replies from those who can see them.
4. One reaction type per user per verse; the user may change it.
5. Public questions cannot be converted to private after others can see them.
6. Web and mobile share one product model.
7. No extra parental-consent flow.
8. Research evaluation (surveys, control groups) is not a product feature.
9. Existing members are not required to re-acknowledge a Study Social Contract if a leader adds or edits it after they joined.

## 13. Acceptance criteria (project fidelity)

The project is successful when a small Bible study can complete this loop:

1. An adult creates a study and invites members by code, by link, and by emailing someone who does not yet have an account.
2. That invited person can download or open the app, sign up with email and password and a unique display name, accept the app Social Contract, acknowledge a Study Social Contract if one exists, and land in the study.
3. The leader publishes a session with at least one passage, an optional meeting date, and at least one discussion prompt. The school build uses the World English Bible.
4. Members read the passage, leave comments on a selected span of text, ask at least one public and one private question, and apply reactions to verses.
5. An adult member can attach a voice memo to a comment or question, and can reply with voice to a text item (and text to a voice item). A teen member can participate in text only.
6. Other members reply to a public comment or question.
7. Members can still interact after the meeting date. There is no session-close step.
8. No member, including leaders, can tell who posted a reaction.
9. Leaders can open a facilitation view and identify (a) a verse with high confusion or strong feeling, (b) unanswered public questions, and (c) private questions that need pastoral or preparatory attention.
10. The live meeting remains outside the app; the app has done its job by making the group’s engagement visible beforehand.

P2 is successful when, after each practice is specified, a signed-in user can complete that guided activity privately without joining a study.

## 14. Open questions

1. **P2 outlines:** Content and activity structure for prayer, memorization, and worship will be added as you specify each practice.
2. **ESV license:** Confirm Crossway terms for a free app (attribution, quotation limits, whether a full digital text is permitted) before treating ESV as shippable.
