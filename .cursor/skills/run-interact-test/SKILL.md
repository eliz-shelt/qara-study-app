---
name: run-interact-test
description: Run the full browser UI and interaction test in active-website-test.md against the Qara web app, as every test user, including the discussion plan draft. Use when Elizabeth asks to run the interact test, the active website test, or a full UI test.
disable-model-invocation: true
---

# run-interact-test

Perform the test in [`active-website-test.md`](../../../active-website-test.md) from start to finish. Report only. Do not change code, `plan.md`, or any checkbox.

1. Read `active-website-test.md` in full before acting.

2. If Elizabeth's message already contains a URL, use it as `BASE_URL`. Otherwise ask for the URL and nothing else. Ask no other questions during the run.

3. If `BASE_URL` is on `localhost` and does not respond, start the server yourself in the background with `source .tools/activate.sh && npx expo start --web --port 8081`, then poll the URL for up to 120 s. Stop that server when the run ends.

4. Set `RUN_ID` (UTC `YYYYMMDDHHMM`) and `RUN_PW` as the guide describes. Tell Elizabeth the `RUN_ID`. Never write `RUN_PW` to a file, a report, or a terminal command, and never repeat it. Phase A creates all four test accounts; never sign in to an existing account.

5. Load the browser tools: call `GetDynamicTools` for the `cursor-ide-browser` namespace. Then `browser_navigate` to `BASE_URL`, and `browser_lock` the tab.

6. Run phases A through N in order. For each step:
   - Take a `browser_snapshot`, act with the dedicated tools (`browser_click`, `browser_fill`, `browser_type`, `browser_press_key`), and poll until the success condition holds or the timeout in the guide passes.
   - Record PASS, FAIL, BLOCKED, or WARN with the step id.
   - On FAIL, take a `browser_take_screenshot` and continue. Mark dependent steps BLOCKED.
   - Follow the guide's [Switch user](../../../active-website-test.md#switch-user) procedure between users.
   - Use `TodoWrite` with one item per phase to track progress.

7. Stop and report, instead of improvising, if account creation fails or needs email confirmation, the app shows "Cannot start", or the site stays unreachable.

8. Always run phase N (cleanup), even after failures, so the QA study does not stay behind. Then `browser_lock` with `unlock` and clear any viewport override.

9. Post the report in chat in the format the guide's **Report** section gives. Embed the screenshots of failures. Do not commit anything.
