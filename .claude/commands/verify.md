---
description: Typecheck, lint and build the site, then summarize only what is broken
argument-hint: "[optional: path to focus on]"
allowed-tools: Bash(npx tsc --noEmit), Bash(npm run lint), Bash(npm run build), Read
disable-model-invocation: true
---

Current branch: !`git branch --show-current 2>/dev/null || echo "not a git repo"`
Changed files: !`git status --porcelain 2>/dev/null | head -30 || echo "n/a"`

Run all three gates, in this order, and stop at the first one that fails:

1. `npx tsc --noEmit`
2. `npm run lint`
3. `npm run build`

Then report:

- **Pass/fail per gate.** Do not summarize output that passed — just say it passed.
- For failures: the file, the line, the actual error text, and the smallest fix.
- If `$ARGUMENTS` is set, only report problems in that path and note the count elsewhere.

Do not fix anything unless I ask. This command is a status check, not a repair job.
