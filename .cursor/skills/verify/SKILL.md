---
name: verify
description: Run the step verification gate (same as CI and pre-commit) before marking a plan or fixes step done. Use when Elizabeth finishes a step and wants automated checks without running them mid-task.
disable-model-invocation: true
---

# verify

Run the repo verification gate. Do not start new product work or later plan/fixes steps.

1. From the repository root, run:

   ```bash
   source .tools/activate.sh && npm run check
   ```

2. If the command fails, show the relevant errors and stop. Do not mark any step done or suggest the step passed.

3. If it passes, state clearly that **automated verify passed** (lint, format, typecheck, tests, secret scan).

4. Remind Elizabeth to finish any **manual Verify** items on the current `plan.md` or `fixes.md` step (web, Expo Go, Human steps). Automated `check` does not replace those.

5. Do not commit unless Elizabeth explicitly asked.
