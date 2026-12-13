# Active website test

A deterministic, end-to-end UI test of the Qara web app. An agent drives a real browser, creates its own test accounts through sign-up, signs in as each one, and checks every screen, control, permission, and the discussion plan draft. The only input from Elizabeth is the URL. Run it with the `run-interact-test` skill.

This guide tests what is built today. Where `plan.md` will later change a label (for example, step 7.12 renames Facilitate to Prepare discussion), the expected value here is the current one. Update this file when a step changes a label.

## Ground rules

- **Browser.** Use the `cursor-ide-browser` tools. Take a `browser_snapshot` before each interaction and a `browser_take_screenshot` for every FAIL.
- **One user at a time.** The browser holds one session. To switch users, follow [Switch user](#switch-user).
- **Exact inputs.** Type the values in this file exactly. Replace `<RUN_ID>` everywhere with the run id from setup.
- **Own data only.** Create, change, and delete only data whose name contains `<RUN_ID>`. Never edit or delete a study, session, or post you did not create in this run.
- **Own accounts only.** Sign in only to the four accounts this run creates. Never sign in to the `adult.leader`, `adult.member`, or `teen.member` fixtures or any other existing account.
- **Password.** Keep `RUN_PW` in memory only. Never write it to a file, a report, or a log, and never repeat it in chat.
- **Waits.** After an action, poll the snapshot every 500 ms for up to 10 s (up to 90 s for a discussion plan draft). A step that has not met its success condition by then fails.
- **Results.** Mark each step PASS, FAIL, BLOCKED (a dependency failed or a precondition is missing), or WARN (works, with a quality concern). After a FAIL, continue. Mark steps that depend on the failure as BLOCKED.
- **Do not fix code during a run.** Report only.

## Setup

### Inputs

| Input        | Source                                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------ |
| `BASE_URL`   | The only thing Elizabeth provides. For `http://localhost:8081`, the agent starts the server itself if it is not running (see the skill). |
| `RUN_ID`     | The current UTC time as `YYYYMMDDHHMM`, such as `202612130130`.                                         |
| `RUN_PW`     | Generate once: `Qa` + 8 random digits + `x` (meets the password rules). All four accounts use it.      |

### Users

Phase A creates all four accounts through `/sign-up`. Birthdates are fixed so the age rules are deterministic.

| Id | Email                              | Display name (`NAME_Ux`) | Birthdate                        | Role in the QA study                                                        |
| -- | ---------------------------------- | ------------------------ | -------------------------------- | --------------------------------------------------------------------------- |
| U1 | `qa.leader.<RUN_ID>@example.com`   | `qa_lead_<RUN_ID>`       | January 1, 1985                  | Creates the QA study and is its admin                                       |
| U2 | `qa.member.<RUN_ID>@example.com`   | `qa_member_<RUN_ID>`     | January 1, 1990                  | Member. Temporarily leader and admin in the roles phase                     |
| U3 | `qa.teen.<RUN_ID>@example.com`     | `qa_teen_<RUN_ID>`       | January 1 of (current year − 15) | Member. Never a leader, never records voice                                 |
| U4 | `qa.outsider.<RUN_ID>@example.com` | `qa_out_<RUN_ID>`        | January 1, 1990                  | Non-member, then joins, is removed, rejoins, and leaves                     |

### Expected permissions

| Capability                                          | U1 admin | U2 member | U3 teen | U4 non-member |
| --------------------------------------------------- | -------- | --------- | ------- | ------------- |
| See Create a Study on Studies                       | Yes      | Yes       | No      | Yes           |
| See the QA study, its sessions, and its members     | Yes      | Yes       | Yes     | No            |
| See draft sessions, New session, invite code        | Yes      | No        | No      | No            |
| See Members and Removed lists                       | Yes      | No        | No      | No            |
| React, comment, ask, reply                          | Yes      | Yes       | Yes     | No            |
| See the Record control                              | Yes      | Yes       | No      | No            |
| Read another member's private question              | Yes      | No        | No      | No            |
| Delete another person's post                        | Yes      | No        | No      | No            |
| See Prepare discussion, Edit, Publish               | Yes      | No        | No      | No            |
| Open `/facilitate`, draft a discussion plan         | Yes      | No        | No      | No            |

### Test data

| Name            | Value                                                                  |
| --------------- | ---------------------------------------------------------------------- |
| Study           | `QA Study <RUN_ID>`                                                    |
| Description     | `Automated UI test study.`                                             |
| Study contract  | `Be kind. Keep what others share in this group.`                       |
| Session A       | `QA Session A <RUN_ID>`, passage `John 1:1–5`, published               |
| Session A note  | `Focus on light and darkness.`                                         |
| Session A link  | URL `https://worldenglish.bible`, label `WEB Bible`                    |
| Session B       | `QA Session B <RUN_ID>`, passage `John 3:16`, stays a draft            |
| Extra passage   | `John 1:6–8`, added to Session A while published                       |
| C1 (U2)         | Comment on John 1:1: `QA-C1 The Word was with God from the start.`     |
| C2 (U2)         | Comment on John 1:5: `QA-C2 delete me`                                 |
| C3 (U2)         | Comment on John 1:2: `QA-C3 has a reply`                               |
| C4 (U2)         | Comment on John 1:6: `QA-C4 on the extra passage`                      |
| Q1 (U3)         | Public question on John 1:3: `QA-Q1 What does "all things" include?`   |
| Q2 (U3)         | Private question on John 1:4: `QA-Q2 Is the light the same as life?`   |
| Q3 (U3)         | Private question on John 1:5, later made public: `QA-Q3 Why can't darkness overcome it?` |
| R1 (U1)         | Reply to C1: `QA-R1 Good start.`                                       |
| R2 (U2)         | Reply to R1: `QA-R2 Thanks.`                                           |
| R3 (U3)         | Reply to C3: `QA-R3 Agreed.`                                           |
| R4 (U1)         | Reply to Q3 after it is public: `QA-R4 Let's discuss this one.`        |

### Viewports

Set the viewport with `browser_cdp` `Emulation.setDeviceMetricsOverride`. Clear it with `Emulation.clearDeviceMetricsOverride` when done.

- **Wide** (default for every phase): 1280 × 800, `mobile: false`.
- **Phone** (phase M): 390 × 844, `deviceScaleFactor: 3`, `mobile: true`.

### Switch user

1. If signed in, press **Profile** in the bottom menu, then **Sign Out**. Pass: `/` shows **Qara**, "We're glad you're here.", and **Get Started**. No **Email** field.
2. Press **Get Started**. Pass: `/sign-in` shows **Email**, **Password**, and **Sign In**.
3. Type the user's email in **Email** and `RUN_PW` in **Password**. Press **Sign In**. Pass: `/studies` opens with the title **Studies**.
4. If a guide card appears (**Next**, **Got it**, **Skip**), press **Skip**, unless the step tests the guide.

## A. Signed-out screens and account creation

1. Open `BASE_URL/`. Pass: **Qara**, "We're glad you're here.", and **Get Started** directly under that welcome. "New to Qara?" is absent. Below that, **About Qara**, an italic line that starts with **קרא** then "qara'" and "Ancient Hebrew.", and "Qara is a collaborative platform for groups to study the Bible together." Three boxes: **For Bible Study Members** and **For Bible Study Leaders** side by side, and **For Everyone** centered beneath them. On a phone the three boxes stack. No **Email** field. No bottom menu. The small tree at the bottom is a link named **Qara**.
2. Press **Get Started**. Pass: `/sign-in` opens with title **Sign in**, **Back**, **Email**, **Password**, **Sign In**, and "New to Qara? **Create an account**".
3. Press **Sign In** with both fields empty. Pass: "Enter a valid email address." appears. No navigation.
4. Type `qa.leader.<RUN_ID>@example.com`, leave Password empty, press **Sign In**. Pass: "Enter your password." appears.
5. Type password `WrongPass1`, press **Sign In**. Pass: "That email and password don't match. Try again." appears. Still on `/sign-in`.
6. Open `BASE_URL/studies` while signed out. Pass: the landing page shows **Qara** and **Get Started**, not Studies and not the email form.
7. Open `BASE_URL/forgot-password`. Pass: title **Reset password**, "This page is for website admins only. You will not be able to reset your password if you're not a developer. Sorry!", a **Back** control, **Email**, and **Send a link**. Type `not-an-email`, press **Send a link**. Pass: "Enter a valid email address." Do not send to a real address. Press **Back**. Pass: `/sign-in` opens.
8. Open `BASE_URL/reset-password`. Pass: title **New password**, "This link has expired. Request a new one.", and a **Request a new one** link. No password field. Press the link. Pass: `/forgot-password` opens.
9. Open `/`, press **Get Started**, then **Create an account**. Pass: `/sign-up` with title **Sign up**, fields Email, Password, Display name, Birthdate (Month, Day, Year), the Social Contract checkbox, and **Create account**.
10. Type password `short`. Pass: the requirement list shows "At least 8 characters", "One lowercase letter", "One uppercase letter", "One number", and **Create account** is disabled.
11. Press the checkbox **I accept the Social Contract** before opening the contract. Pass: the Social Contract popup opens instead of checking the box. It shows "Treat everyone with respect, kindness, and fair treatment." Press **Done**. Pass: the popup closes and the box is still unchecked. Press the checkbox again. Pass: it is checked.
12. Fill Email `qa.underage.<RUN_ID>@example.com`, Password `RUN_PW`, Display name `qa_young_<RUN_ID>`, Birthdate January 1 of (current year − 10), contract checked. Press **Create account**. Pass: "You must be 13 or older." No account is created.
13. Create U1 with the values in [Users](#users). Press **Create account**. Pass: "Account created." appears and, within 10 s, the app opens `/studies`. If "Account created." appears but Studies does not open, the project requires email confirmation: stop the run and report it.
14. As U1, the arrival guide appears. Pass: card **Welcome** ("We're glad you're here! Qara is a platform where you can read Bible passages…") → **Next** → **The menu** → **Next** → **Studies** → **Got it**. The guide closes.
15. Press the tree at the bottom. Pass: `/` opens with **Get Started**. Press **Get Started**. Pass: `/studies` opens.
16. Reload the page. Pass: the arrival guide does not appear again.
17. For U2, U3, and U4 in that order: press **Profile**, **Sign Out**, open `/sign-up`, open the Social Contract and press **Done**, check the box, fill the values from [Users](#users), and press **Create account**. Pass for each: "Account created." and `/studies` opens. Press **Skip** on the arrival guide. For U3, pass: Studies shows no **Create a Study**.

## B. Navigation, profile, and help

Run as U4 unless noted.

1. Pass: the bottom menu shows **Studies**, **Practices**, **Activity**, **Profile**. **Studies** is underlined.
2. Press **Practices**. Pass: title **Practices**, "Coming soon.", and a **Studies** button that opens `/studies`.
3. Press **Activity**. Pass: title **Activity**, no Back, time frame control reads **7 days**, studies control reads **All studies**, and the list says "Nothing's here yet."
4. Press **Profile**. Pass: title **Profile**, Email shows `qa.outsider.<RUN_ID>@example.com`, Display name shows `qa_out_<RUN_ID>`, hint "This is the name people in your studies see.", **Save**, and **Sign Out**.
5. Set Display name to `a`, press **Save**. Pass: "Display name must be 3 to 30 letters, numbers, underscores, or hyphens."
6. Set Display name to `qa_out2_<RUN_ID>`, press **Save**. Pass: "Saved." Reload. Pass: the new name persists. Set it back to `qa_out_<RUN_ID>` and save. Pass: "Saved."
7. On Studies, press **Help**. Pass: a menu lists "About a study", "About the invite code", and "Leaders and Admins". Open each. Pass: its text shows. Press **Close help**. Pass: the menu closes.
8. On Profile, set Display name to `NAME_U1`, press **Save**. Pass: "That display name is taken." Reload. Pass: the name is still `qa_out_<RUN_ID>`.
9. Switch to U3. On Studies, press **Help**. Pass: "About the invite code" and "Leaders and Admins" are listed and "About a study" is not.

## C. Studies and creating a study

1. As U3 (teen), open `/studies`. Pass: no **Create a Study** button. The **Invite code** field and **Join a Study** are visible.
2. As U3, open `BASE_URL/studies/new`. Pass: the app returns to `/studies` without showing the form.
3. Switch to U1. On Studies, pass: the list says "Nothing's here yet." **Create a Study** is visible, separate from the list.
4. Press **Create a Study**. Pass: title **Create Study**, Back, Help, fields Name, Description, Study Social Contract (both "Optional"), and **Create Study**. If the create-study guide appears, step through it with **Next** and **Got it**.
5. Press **Create Study** with Name empty. Pass: "Enter a study name."
6. Press **Back**. Pass: `/studies` opens. Press **Create a Study** again.
7. Enter the Study, Description, and Study contract from [Test data](#test-data). Press **Create Study**. Pass: the study screen opens, titled `QA Study <RUN_ID>`, with the description and **Leader**.
8. On the study screen, pass: "Nothing's here yet." for sessions, **New session**, an **Invite code** box with an 8-character code from `A–Z` and `2–9` (no `O`, `0`, `I`, `1`), a **Members** list with `NAME_U1 (you)` and **Admin**, a **Removed** list with "No one has been removed.", and **Step down as admin**, **Leave study**, **Delete study**. Record the code as `CODE_1`.
9. Press **Help**. Pass: "About sessions", "Creating a new session", "About the invite code", "Editing members" are listed.
10. Press **Back**. Pass: Studies lists `QA Study <RUN_ID>` with **Leader**.

## D. Joining

1. Sign out. Open `BASE_URL/join/<CODE_1>`. Pass: the title is `QA Study <RUN_ID>`, "Study Social Contract" and the contract text show, "Sign in or create an account to join." with **Sign in** and **Create an account** links. No sessions or members are shown.
2. Open `BASE_URL/join/ZZZZZZZZ`. Pass: "This invite code is not valid." The page names no study.
3. Open `BASE_URL/join/<CODE_1>`, press **Sign in**, and sign in as U2. Pass: after sign-in the app returns to the join screen for `QA Study <RUN_ID>`, now with the checkbox "I acknowledge the Study Social Contract" and **Join study**.
4. Pass: **Join study** is disabled while the box is unchecked. Check the box. Pass: **Join study** is enabled. Press it. Pass: the study screen opens with **Member**, and no New session, invite code, Members list, or Removed list. Only **Leave study** shows as a self action.
5. Switch to U3. On Studies, press **Join a Study** with the code field empty. Pass: "Enter an invite code."
6. Type `abc`, press **Join a Study**. Pass: "This invite code is not valid."
7. Type `CODE_1` in lowercase, press **Join a Study**. Pass: the join screen for `QA Study <RUN_ID>` opens. Check the box, press **Join study**. Pass: the study opens with **Member**.
8. Switch to U4 (still a non-member). Pass: Studies does not list the QA study. Open the study URL from step C7. Pass: "This study is not available." and no sessions.

## E. Session authoring and publishing

Run as U1 on the QA study.

1. Press **New session**. Pass: title **New session**, Back, Title, **Meeting date**, **Meeting time**, "This is the passage the group will read.", one Passage field (placeholder "John 1:1–5") with "A verse range or a whole chapter, such as John 1:1–5 or Psalm 23." under it, one Resource with **Note** and **Link**, **Add another passage**, **Add another resource**, **Save as draft**, and **Publish session**.
2. Press **Save as draft** with everything empty. Pass: "Enter a title." and errors for the passage and the resource. No navigation.
3. Title `QA Session A <RUN_ID>`. Passage `John 1:52`, press **Save as draft**. Pass: "That verse does not exist." under the passage.
4. Passage `John 22:1`. Pass on save: "That chapter does not exist."
5. Passage `John 1:5–1:1`. Pass on save: "The passage must start at or before where it ends."
6. Passage `John 1:1–5`. Resource 1 **Note**: `Focus on light and darkness.` Press **Add another resource**, choose **Link**, type URL `not a link`. Pass on save: "Enter a link, such as worldenglish.bible."
7. Fix the URL to `worldenglish.bible`, label `WEB Bible`. Open **Meeting date**, choose day 28 of the shown month. Open **Meeting time** and choose the first time that is not "No time". Press **Save as draft**. Pass: the study opens. Session A is listed with **Draft** and its meeting date. The saved link is `https://worldenglish.bible`.
8. Create Session B: **New session**, Title `QA Session B <RUN_ID>`, Passage `John 3:16`, Note `Draft only.`, **Save as draft**. Pass: Session B is listed with **Draft**. Open it, record its URL as `SESSION_B_URL`, and press **Back**.
9. Open Session A and record its URL as `SESSION_A_URL`. Pass: title is the session title, Back, **Edit** under the title, "World English Bible", **Draft**, the meeting date, John 1:1–5 text, the note, the **WEB Bible** link, "Scripture quotations are from the World English Bible. Public domain.", and **Publish**. No **Show interactions**, no **Prepare discussion**, no reaction controls. Press **Edit**. Pass: the label changes to **Done**, and Title, Meeting date, Meeting time, **Save**, **Add a passage**, **Remove passage**, and the resource editor appear. Press **Done**.
10. Switch to U2. Pass: the QA study shows "Nothing's here yet." Neither session is listed.
11. Switch to U1. Open Session A, press **Publish**. Pass: the label reads "Publishing…", then **Draft** disappears. Under the title, **Show interactions** appears above **Prepare discussion** and **Edit**.
12. Press **Back**. Pass: the study opens. Session A has no **Draft** label. Session B still does.
13. Switch to U2. Pass: the study lists Session A only. Open it. Pass: the passage, translation name, attribution, note, and link show. **Show interactions** is the only button under the title. **Prepare discussion**, **Edit**, and **Publish** do not.
14. Open `SESSION_B_URL` as U2. Pass: no verse text; an error such as "This session is not available." shows.

## F. Reading and reactions

1. As U2 on Session A, press verse 1. Pass: the verse is outlined. A panel shows "John 1:1", an **X** close control, the verse text, **Reactions** with **Happy**, **Sad**, **Angry**, **Confused**, **Curious**, the **Comment** / **Question** choices, the field "Write a comment", the Record control (or "Voice memos are not available in this browser. Write a comment instead."), and **Post comment** (disabled).
2. Press **Happy**. Pass: **Happy** is highlighted and reads "Happy 1".
3. Switch to U3. Open John 1:1, press **Happy**. Pass: "Happy 2", U3's Happy is highlighted. No names appear near the reactions.
4. Press **Confused**. Pass: "Happy 1" and "Confused 1". Confused is highlighted. Happy is not.
5. Press **Confused** again. Pass: Confused clears. Happy shows "Happy 1". Nothing is highlighted for U3.
6. Press **Confused** once more (leave it set for the draft evidence). Pass: "Confused 1".
7. Press **X**. Pass: the panel closes. The verse is no longer outlined.
8. Press **Show interactions**. Pass: the panel shows **Responses** and John 1:1 with "Happy 1" and "Confused 1". Press the **John 1:1** link. Pass: the verse panel opens on John 1:1. Press **Hide interactions**. Pass: the list closes.

## G. Comments, questions, replies, deletion, and voice

1. As U2, open John 1:1. Type C1. Pass: **Post comment** enables. Press it. Pass: the field clears and C1 shows under the verse with `NAME_U2`.
2. Open John 1:5, post C2. Open John 1:2, post C3. Pass: each shows with `NAME_U2`.
3. On C2, press **Delete**. Pass: C2 disappears with no tombstone.
4. On John 1:2, pass: U2's own C3 shows **Delete**.
5. Switch to U3. Open John 1:1. Pass: C1 shows **Reply** and no **Delete**. Pass: no Record control anywhere (comment composer, question composer, and reply composer).
6. Open John 1:3, choose **Question**. Pass: **Public** is selected with "All members can see this question." Type Q1, press **Post question**. Pass: Q1 shows labeled "Public question".
7. Open John 1:4, choose **Question**, **Private**. Pass: hint "Only you and the leaders can see this question." Post Q2. Pass: Q2 shows labeled "Private question" with **Make public**.
8. Open John 1:5, post Q3 as **Private**. Pass: labeled "Private question".
9. Open John 1:2, press **Reply** on C3, type R3, press **Post reply**. Pass: R3 shows under C3 with `NAME_U3`.
10. Switch to U2. Open John 1:3, 1:4, and 1:5. Pass: Q1 is visible. Q2 and Q3 are not visible anywhere, including **Show interactions**.
11. Switch to U1. Pass: Q1, Q2, and Q3 are visible. Q2 and Q3 are labeled "Private question" with `NAME_U3`. U1 sees no **Make public** on them.
12. On C1, press **Reply**, post R1. Pass: R1 shows nested under C1 with `NAME_U1`.
13. On C3 (which has R3), press **Delete**. Pass: C3's place shows "This comment has been deleted" in italics with no name. R3 still shows.
14. Switch to U3. On Q3, press **Make public**. Pass: the label becomes "Public question" and **Make public** disappears.
15. Switch to U2. Pass: Q3 is now visible. Q2 is still hidden. On R1, press **Reply**, post R2. Pass: R2 is nested under R1.
16. Switch to U1. On Q3, post R4. Pass: R4 shows under Q3.
17. Voice, as U2. In the comment composer on John 1:3, press **Record**. If "Voice memos are not available in this browser…" or "Allow the microphone to record a voice memo." shows instead, mark steps G17–G18 BLOCKED (browser) and continue. Otherwise, after 3 s press **Stop**. Pass: "Voice memo ready." and **Remove voice memo**. Press **Post comment** with an empty text field. Pass: a comment with a voice player posts.
18. Switch to U1. On that comment, press **Play voice memo**. Pass: the control changes to **Pause voice memo** and no "Could not play that voice memo." appears.

## H. Editing a published session and unanchored posts

Run as U1 on Session A.

1. Press **Edit**. Pass: the label changes to **Done**. **Add a passage**, **Add passage**, the resource editor with **Save resource** / **Remove resource**, **Add a resource**, and **Remove passage** under John 1:1–5 appear.
2. In **Add a passage**, type `John 1:6–8`, press **Add passage**. Pass: John 1:6–8 appears as a second passage.
3. Press **Done**. Switch to U2. Reload Session A. Pass: John 1:6–8 shows. Open John 1:6, post C4.
4. Switch to U1. Press **Edit**, then **Remove passage** under John 1:6–8. Pass: the passage disappears. An **Unanchored** section lists C4.
5. Add `John 1:6–8` again. Pass: C4 leaves **Unanchored** and shows on John 1:6.
6. Under **Add a resource**, choose **Note**, type `QA temp note <RUN_ID>`, press **Add resource**. Pass: the note appears. Press its **Remove resource**. Pass: it disappears. Press **Done**.

## I. Activity

1. As U2, open **Activity**. Pass: rows for C1, C4, Q1, and Q3 show. Q2, C2, C3, and the replies R1–R4 do not. Each row shows its kind (**Comment** or **Question**), author name, text, verse (such as "John 1:1"), `QA Session A <RUN_ID>`, and `QA Study <RUN_ID>`. Newest is first.
2. Press the C1 row. Pass: Session A opens.
3. Open **Activity**, open the time frame control. Pass: **1 day**, **7 days**, **30 days**, **3 months**. **7 days** is selected. Choose **1 day**. Pass: the list reloads and still shows the run's posts. Choose **3 months**. Pass: the same posts show.
4. Open the studies control. Pass: **All studies** and `QA Study <RUN_ID>`. Choose the QA study. Pass: only QA-study rows show. Press outside the menu. Pass: the menu closes.
5. Switch to U3. Pass: Q2 shows labeled **Private question** (U3 asked it).
6. Switch to U1. Pass: Q2 shows labeled **Private question**.
7. Switch to U4. Pass: "Nothing's here yet."

## J. Prepare discussion evidence

1. As U2, open Session A. Pass: no **Prepare discussion**. Open `SESSION_A_URL/facilitate`. Pass: the app redirects to the Session A reader.
2. Switch to U1. On Session A, press **Prepare discussion**. Pass: title **Facilitate**, **Back to session**, and **Help**. If the prepare-discussion guide shows, step through it.
3. Pass: these sections appear in order with content from this run: **Reactions** (names John 1:1 with Happy and Confused counts), **Unanswered public questions** (lists Q1, not Q3, which has R4), **Private questions** (lists Q2 with "This asker is still in the study."), **Public comments and questions**, and **Who has posted** with "Posted a comment or question" and "Have not posted a comment or question" counts. No reaction is attributed to a person. No score or rank appears.
4. Press **Help**. Pass: "About this page" and "About drafting a plan" are listed.
5. Press **Back to session**. Pass: the Session A reader opens.
6. Open `SESSION_B_URL/facilitate` as U1. Pass: no **Draft a discussion plan** button.

## K. Discussion plan draft

Run as U1 on Session A's facilitate screen unless noted. Before K1, run `performance.clearResourceTimings()` through `browser_cdp` `Runtime.evaluate`.

1. Pass: under the evidence, an unchecked checkbox **Show educational principles** and a button **Draft a discussion plan**. No draft and no **Download PDF** yet.
2. Press **Draft a discussion plan**. Pass: within 1 s the button reads "Drafting a discussion plan…" and is disabled, and the checkbox is disabled. The evidence stays visible.
3. Wait up to 90 s. Pass: **Draft discussion plan** label, a draft body, **Download PDF**, and the button now reads **Regenerate discussion draft**. If "A discussion plan cannot be drafted right now." shows instead, confirm the evidence is still visible (PASS for that behavior), mark K4–K13 BLOCKED (no key or rate limit), and go to phase L. If "The draft could not be written. Try again." shows, mark FAIL.
4. Formatting. Pass: no raw Markdown markers show (`**`, `##`, `#`, or a line starting with `- `). Lists render as bullets or numbers.
5. Anonymity. Read the full draft text with `Runtime.evaluate` (`document.body.innerText`). Pass: it contains none of `NAME_U1`–`NAME_U4`, any `@example.com` address, "Member A", "Member B", "one participant", or "the person who asked" (case-insensitive).
6. Structure. Pass: the draft contains these, in this order: "Spend time here", "Strong feeling", "Unanswered in public", "Quiet stretches", "30-minute", "Leader prep". It contains no "For Educators". Its last sentence says it is a draft drawn from this session's discussion.
7. Private questions. Pass: Q2's idea (light and life) appears only after "Leader prep", and the draft says not to read private questions aloud. Q2 text does not appear before "Leader prep".
8. Evidence use. Pass: every John 1 reference falls in 1:1–8. WARN if the draft cites another book. WARN if it does not mention "light" (the session note sets scope).
9. Persistence. Reload the page. Pass: the same draft shows without a "Drafting…" state, the button reads **Regenerate discussion draft**, and `performance.getEntriesByType("resource").filter(e => e.name.includes("draft-discussion-plan")).length` is 0 after the reload.
10. Regenerate with principles. Check **Show educational principles**, press **Regenerate discussion draft**. Pass: the button reads "Regenerating the discussion draft…", **Download PDF** and the checkbox are disabled. Within 90 s a new draft shows that contains "For Educators" after "Leader prep". No "This draft could not be saved for the study's leaders." appears. Repeat K5 on the new text. Pass.
11. Shared draft. Go to the QA study. On U2's row press **Member**, then **Make leader**. Pass: U2's role reads **Leader**. Switch to U2. Open Session A. Pass: **Prepare discussion** shows. Open it. Pass: the K10 draft shows (compare the first 200 characters) without pressing anything.
12. Member cannot see it. Switch to U3. Pass: no **Prepare discussion** on Session A, and `/facilitate` redirects to the reader.
13. PDF. Switch to U1, open the facilitate screen, press **Download PDF**. Pass: the label reads "Preparing the PDF…" and then returns to **Download PDF** within 10 s, and "The draft could not be saved as a PDF." does not appear. If a browser print dialog opens, dismiss it with Escape.

## L. Roles and membership

Run as U1 on the QA study unless noted. U2 is a leader from K11.

1. On U2's row press **Leader**. Pass: **Revoke leader** and **Make admin**. Press **Revoke leader**. Pass: U2 reads **Member**.
2. On U3's row press **Member**, then **Make leader**. Pass: "Only adults can be leaders or admins." U3 stays **Member**.
3. Press **Step down as admin**. Pass: "Step down as admin?" with **Yes** and **Cancel**. Press **Yes**. Pass: "Make someone else an admin first. Every study needs an admin." U1 stays **Admin**.
4. Press **Leave study**, then **Yes**. Pass: the same last-admin message. U1 stays in the study.
5. On U2's row press **Member**, then **Make admin**, then **Yes**. Pass: U2 reads **Admin**, and U2's row has no role link.
6. Press **Step down as admin**, then **Yes**. Pass: U1 reads **Leader**. The Members list still shows. **Step down as admin** and **Delete study** disappear. Only **Leave study** remains.
7. Switch to U2. On U1's row press **Leader**, then **Make admin**, then **Yes**. Pass: U1 reads **Admin**. Press **Step down as admin**, then **Yes**. Pass: U2 reads **Leader**.
8. Switch to U1. On U2's row press **Leader**, then **Revoke leader**. Pass: U2 reads **Member**.
9. Switch to U4. Join with `CODE_1` (acknowledge the contract). Pass: the study opens with **Member**. Session A is listed.
10. Switch to U1. On U4's row press **Member**, then **Remove**, then **Yes**. Pass: U4 leaves Members and appears under **Removed** with **Allow rejoin**. The invite code changed. Record it as `CODE_2`.
11. Switch to U4. Pass: Studies no longer lists the QA study. Open `/join/<CODE_1>`. Pass: "This invite code is not valid." Open `/join/<CODE_2>`, acknowledge, press **Join study**. Pass: "You were removed from this study and cannot rejoin with this code."
12. Switch to U1. Under **Removed**, press **Allow rejoin** for U4. Pass: "No one has been removed."
13. Switch to U4. Join with `CODE_2`. Pass: the study opens with **Member**. Press **Leave study**, then **Yes**. Pass: Studies opens and no longer lists the QA study.

## M. Responsive layout and accessibility

1. Set the Phone viewport. As U1, open Studies, the QA study, Session A, and the facilitate screen. Pass: on each, the title, **Back** (where the screen has one), and the primary action are visible without horizontal scrolling. The bottom menu shows all four labels.
2. On Session A, open John 1:1. Pass: the panel covers the bottom half of the screen and the passage still scrolls above it. **X** closes it.
3. Set the Wide viewport. Open John 1:1. Pass: the panel sits beside the passage, not over it.
4. Pass: the same destinations and controls exist on both widths for every screen visited.
5. Set the page text size to 200% with `Runtime.evaluate` (`document.documentElement.style.fontSize = "200%"`) on Session A. Pass: the title, **Back**, and the verse text stay visible and readable. Reset the font size.
6. Accessibility names. In the snapshot for Session A, pass: every verse is a button named by its citation ("John 1:1"), each reaction button is named by its word and count, the close control is named "Close", and the bottom menu is named "Main".
7. Clear the viewport override.

## N. Cleanup

1. As U1, open the QA study. Press **Delete study**, then **Yes**. Pass: Studies opens and no longer lists `QA Study <RUN_ID>`.
2. Switch to U2. Pass: Studies does not list the QA study. Activity shows no run posts.
3. Sign out.
4. The four `qa.*.<RUN_ID>@example.com` accounts stay behind, because the app has no self-service account deletion yet. List them in the report. They own no study after N1 and are harmless to leave.

## Report

End the run with this report in chat. Do not commit it.

1. **Summary:** `BASE_URL`, `RUN_ID`, start and end time, and counts of PASS, FAIL, BLOCKED, and WARN.
2. **Failures first:** for each FAIL, the step id, what was expected, what happened, and the screenshot.
3. **Table:** one row per step id with its result and a short note for anything other than PASS.
4. **Discussion draft:** the K5–K8 findings and the first 300 characters of the K3 draft.
5. **Cleanup:** the four run accounts, and the QA study if N1 failed.
