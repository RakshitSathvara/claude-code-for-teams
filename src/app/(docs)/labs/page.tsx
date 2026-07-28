import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader,
  Section,
  SubHeading,
  Prose,
  Lede,
  Callout,
  Steps,
  Step,
  Grid,
  Card,
  Table,
  Checklist,
  PromptBox,
  Pill,
  Kbd,
  FileTree,
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Hands-on labs",
  description:
    "Twelve Claude Code exercises for a real laptop and a real repo: objectives, exact files, commands, success criteria and stretch goals for each.",
};

/* -------------------------------------------------------------------------- */
/* Lab 1                                                                       */
/* -------------------------------------------------------------------------- */

const LAB1_START = `cd ~/code/the-repo-you-know-best
claude

# Inside the session:
#   /status     confirm login method and model
#   /context    see what is already eating the window
#   /init       generate a starting CLAUDE.md`;

const LAB1_CLAUDEMD = `# Payments service

Go 1.22 service behind an nginx ingress. Postgres 15, migrations in
\`db/migrations/\` applied with \`make migrate\`.

## Commands
- \`make test\` — unit tests. Takes ~40s.
- \`make test-integration\` — needs \`docker compose up -d db\` first.
- \`make lint\` — golangci-lint. CI fails on any finding.

## Conventions
- Handlers return \`(*Response, error)\`. Never panic in a handler.
- New endpoints go in \`internal/api/\`, wired in \`internal/api/routes.go\`.
- Money is always \`int64\` minor units. Never float.

## Gotchas
- \`internal/legacy/\` is frozen. Propose changes, do not make them.
- The \`orders\` table has a partial unique index; upserts need
  \`ON CONFLICT (tenant_id, external_id) WHERE deleted_at IS NULL\`.

<!-- Maintainer note: HTML comments are stripped before this reaches the
     model, so they cost nothing. Use them for notes to humans. -->`;

/* -------------------------------------------------------------------------- */
/* Lab 3                                                                       */
/* -------------------------------------------------------------------------- */

const LAB3_COMMAND = `---
description: Run the tests and linter, then summarize what is ready to commit. Use before committing or opening a PR.
argument-hint: [optional scope, e.g. "api only"]
allowed-tools: Bash(make test:*), Bash(make lint:*), Bash(git diff:*), Bash(git status:*)
disable-model-invocation: true
---

## Current changes

!\`git status --short\`

!\`git diff HEAD --stat\`

## Instructions

1. Run \`make lint\` and \`make test\`. If either fails, report the failing
   output verbatim and stop — do not attempt a fix.
2. If both pass, write a commit message in our house style:
   a one-line summary under 72 chars, a blank line, then bullets of
   what changed and why.
3. List anything in the diff that looks unrelated to $ARGUMENTS.
   Scope creep is the thing I most want caught here.`;

const LAB3_VERIFY = `# From the repo root, confirm the file is where Claude will look:
ls .claude/commands/ship.md

# In the session, the command name comes from the filename:
#   /ship
#   /ship "api only"`;

/* -------------------------------------------------------------------------- */
/* Lab 4                                                                       */
/* -------------------------------------------------------------------------- */

const LAB4_SKILL = `---
name: new-endpoint
description: Adds an HTTP endpoint to the payments service following our handler, routing, and test conventions. Use when the user asks to add an endpoint, add a route, expose a new API, or build a new handler.
when_to_use: |
  Trigger phrases: "add an endpoint", "new API route", "expose this over HTTP",
  "add a handler for", "we need a POST /something".
---

# Adding an endpoint

1. Add the handler in \`internal/api/<resource>.go\`. Signature is
   \`func (s *Server) HandleX(ctx context.Context, req *XRequest) (*XResponse, error)\`.
2. Register it in \`internal/api/routes.go\`. Keep the list alphabetical.
3. Add a request struct with \`validate\` tags. Validation happens in
   middleware, not in the handler body.
4. Write a table-driven test in \`internal/api/<resource>_test.go\` covering
   the happy path, a validation failure, and a not-found.
5. Run \`make test\` and \`make lint\` before reporting done.`;

const LAB4_BROKEN = `---
name: new-endpoint
description: Helpful utilities for the API.
---`;

const LAB4_YAML_BREAK = `---
name: new-endpoint
description: Adds an endpoint: handler, route, and tests.
---`;

/* -------------------------------------------------------------------------- */
/* Lab 5                                                                       */
/* -------------------------------------------------------------------------- */

const LAB5_SETTINGS = `{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/format.sh",
            "args": [],
            "timeout": 60,
            "statusMessage": "Formatting..."
          }
        ]
      }
    ]
  }
}`;

const LAB5_SCRIPT = `#!/usr/bin/env bash
# .claude/hooks/format.sh — PostToolUse on Edit|Write
set -uo pipefail

INPUT=$(cat)
FILE_PATH=$(printf '%s' "$INPUT" | jq -r '.tool_input.file_path // empty')

[ -z "$FILE_PATH" ] && exit 0
[ -f "$FILE_PATH" ] || exit 0

# Prove the hook ran, on stderr so it can never corrupt stdout JSON.
echo "format.sh saw $FILE_PATH" >&2

run() { command -v "$1" >/dev/null 2>&1 && "$@" >/dev/null 2>&1; }

case "$FILE_PATH" in
  *.ts|*.tsx|*.js|*.jsx|*.json|*.css|*.md) run npx --no-install prettier --write "$FILE_PATH" ;;
  *.py)  run ruff format "$FILE_PATH" ;;
  *.go)  run gofmt -w "$FILE_PATH" ;;
  *.rs)  run rustfmt --edition 2021 "$FILE_PATH" ;;
  *)     exit 0 ;;
esac

# Always exit 0. A formatting failure must never block Claude.
exit 0`;

const LAB5_PROVE = `chmod +x .claude/hooks/format.sh

# 1. Run the hook by hand, with no Claude involved:
echo '{"hook_event_name":"PostToolUse","tool_name":"Write","tool_input":{"file_path":"/tmp/x.ts"}}' \\
  | .claude/hooks/format.sh
echo $?     # expect 0

# 2. Run Claude with a debug log you can tail:
claude --debug-file /tmp/claude.log

# 3. In a second terminal:
tail -f /tmp/claude.log | grep -i hook`;

/* -------------------------------------------------------------------------- */
/* Lab 6                                                                       */
/* -------------------------------------------------------------------------- */

const LAB6_SCRIPT = `#!/usr/bin/env bash
# .claude/hooks/protect-files.sh — PreToolUse on Edit|Write
set -uo pipefail

INPUT=$(cat)
FILE_PATH=$(printf '%s' "$INPUT" | jq -r '.tool_input.file_path // empty')
[ -z "$FILE_PATH" ] && exit 0

for pat in ".env" "package-lock.json" "db/migrations/" ".git/"; do
  case "$FILE_PATH" in
    *"$pat"*)
      echo "Blocked: $FILE_PATH matches protected pattern '$pat'." >&2
      echo "Ask a human, or regenerate it with the proper tool." >&2
      exit 2
      ;;
  esac
done

exit 0`;

const LAB6_SETTINGS = `{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/protect-files.sh",
            "args": []
          }
        ]
      }
    ]
  }
}`;

const LAB6_JSON_FORM = `deny() {
  jq -nc --arg r "$1" '{
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: $r
    }
  }'
  exit 0    # exit 0 + JSON. Never exit 2 here — JSON is ignored on exit 2.
}`;

/* -------------------------------------------------------------------------- */
/* Lab 7                                                                       */
/* -------------------------------------------------------------------------- */

const LAB7_AGENT = `---
name: code-reviewer
description: Reviews a diff for correctness, security and missing tests. Use after implementing a change, before opening a PR.
tools: Read, Grep, Glob, Bash
model: sonnet
color: orange
---

You review diffs. You are not a style bot.

When invoked:
1. Run \`git diff main...HEAD\` to see the change under review.
2. Read the files the diff touches, plus their tests.
3. Report findings in this order: correctness, security, missing tests,
   everything else.

Rules:
- Flag only gaps that affect correctness, security, or a stated requirement.
  Do not report style preferences, naming opinions, or hypothetical futures.
- Every finding must cite \`file:line\` and say what input would break it.
- If you find nothing, say "no findings" and stop. Do not manufacture work.
- Cap the report at 10 findings, most severe first.`;

/* -------------------------------------------------------------------------- */
/* Lab 8                                                                       */
/* -------------------------------------------------------------------------- */

const LAB8_DIFF = `--- a/.claude/agents/code-reviewer.md
+++ b/.claude/agents/code-reviewer.md
@@
-tools: Read, Grep, Glob, Bash
+tools: Read, Grep, Glob
 model: sonnet`;

const LAB8_DENYLIST = `---
name: no-writes
description: Inherits the available tools except file writes
disallowedTools: Write, Edit
---`;

/* -------------------------------------------------------------------------- */
/* Lab 9                                                                       */
/* -------------------------------------------------------------------------- */

const LAB9_ADD = `# Add the Claude Code docs server — hosted, no auth, safe for a classroom
claude mcp add --transport http claude-code-docs https://code.claude.com/docs/mcp

claude mcp list          # expect: ✔ Connected
claude mcp get claude-code-docs

# Then, in a session:
#   Use the claude-code-docs server to look up what MCP_TIMEOUT does`;

const LAB9_MCPJSON = `{
  "mcpServers": {
    "claude-code-docs": {
      "type": "http",
      "url": "https://code.claude.com/docs/mcp"
    },
    "playwright": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest"]
    }
  }
}`;

const LAB9_PERMS = `{
  "permissions": {
    "allow": [
      "mcp__claude-code-docs__*"
    ],
    "deny": [
      "mcp__github__delete_*"
    ]
  }
}`;

/* -------------------------------------------------------------------------- */
/* Lab 10                                                                      */
/* -------------------------------------------------------------------------- */

const LAB10_FIRST = `claude -p "Explain what this project does in five bullets"

claude -p "List every exported function in internal/api and its file:line" \\
  --output-format json`;

const LAB10_BATCH = `#!/usr/bin/env bash
set -euo pipefail

git switch -c chore/add-file-headers

# Build the work list yourself. Never let the loop discover its own scope.
grep -rLZ "SPDX-License-Identifier" --include='*.go' internal/ \\
  | tr '\\0' '\\n' > /tmp/files.txt
wc -l /tmp/files.txt

while read -r file; do
  echo "=== $file"
  claude -p "Add the SPDX license header to $file, matching the header already \\
in internal/api/server.go. Change nothing else. Reply OK or FAIL." \\
    --allowedTools "Read" "Edit" \\
    --permission-mode acceptEdits
done < /tmp/files.txt

git diff --stat`;

/* -------------------------------------------------------------------------- */
/* Lab 11                                                                      */
/* -------------------------------------------------------------------------- */

const LAB11_MANIFEST = `{
  "name": "acme-standards",
  "description": "Acme engineering standards: ship command, endpoint skill, reviewer agent, protected paths",
  "version": "0.1.0",
  "author": {
    "name": "Platform Team"
  }
}`;

const LAB11_HOOKS = `{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "\${CLAUDE_PLUGIN_ROOT}/scripts/protect-files.sh",
            "args": []
          }
        ]
      }
    ]
  }
}`;

const LAB11_MARKETPLACE = `{
  "name": "acme-plugins",
  "owner": {
    "name": "Platform Team",
    "email": "platform@example.com"
  },
  "plugins": [
    {
      "name": "acme-standards",
      "source": "./plugins/acme-standards",
      "description": "Acme engineering standards"
    }
  ]
}`;

const LAB11_RUN = `# Test without installing anything:
claude --plugin-dir ./acme-standards

# Then, in the session:
#   /acme-standards:ship
#   /reload-plugins        after every edit to the plugin

# Validate before you hand it to anyone:
claude plugin validate ./acme-standards`;

const LAB11_INSTALL = `/plugin marketplace add ./acme-marketplace
/plugin install acme-standards@acme-plugins
/reload-plugins
/acme-standards:ship`;

/* -------------------------------------------------------------------------- */
/* Lab 12                                                                      */
/* -------------------------------------------------------------------------- */

const LAB12_SETTINGS = `{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "permissions": {
    "allow": [
      "Bash(make test:*)",
      "Bash(make lint:*)",
      "Bash(git diff:*)",
      "Bash(git status:*)"
    ],
    "ask": [
      "Bash(git push:*)"
    ],
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Edit(db/migrations/**)"
    ]
  },
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/format.sh",
            "args": [],
            "timeout": 60
          }
        ]
      }
    ]
  },
  "enabledMcpjsonServers": ["claude-code-docs"]
}`;

const LAB12_GITIGNORE = `# Personal, never committed — Claude Code writes this one for you
.claude/settings.local.json

# Personal project memory
CLAUDE.local.md`;

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Run the class"
        title="Hands-on labs"
        minutes={240}
        accent="accent"
        tags={["12 labs", "instructor guide", "bring a repo"]}
        lede={
          <>
            Twelve exercises that people do on their own laptop, in their own repository, on code
            they already understand. Each one names the exact files to create, the exact commands to
            run, and a success criterion the learner can check without asking you.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="logistics" title="Before the room fills up" kicker="Instructor logistics">
          <Lede>
            The single biggest predictor of a good workshop is whether people arrive with a working
            install and a real task. Everything else is recoverable. Send the prerequisites a week
            out and chase the non-responders.
          </Lede>

          <Checklist
            title="Email this a week before, and make it mandatory"
            items={[
              <>
                Claude Code installed. <code>claude --version</code> prints a version and{" "}
                <code>claude doctor</code> is clean.
              </>,
              <>
                Logged in. <code>/status</code> shows the login method you expect — not a stale{" "}
                <code>ANTHROPIC_API_KEY</code> pointing at a disabled org.
              </>,
              <>
                A real repository checked out that they <strong>know well</strong>. Not a tutorial
                app. The lab value comes from them being able to judge whether the answer is right.
              </>,
              <>
                One real, tedious, low-risk task identified in advance — &ldquo;the bug you have been
                putting off.&rdquo; Labs 2 and 12 both cash this in.
              </>,
              <>
                <code>jq</code> installed (<code>brew install jq</code>, <code>apt install jq</code>
                ). Labs 5 and 6 parse hook JSON with it.
              </>,
            ]}
          />

          <SubHeading>Timing: half day, full day, platform track</SubHeading>
          <Prose>
            <p>
              These twelve labs total about five and a half hours of pure keyboard time. Nobody
              absorbs that in a day. Pick a block and cut ruthlessly rather than rushing all twelve.
            </p>
          </Prose>

          <Table
            head={["Format", "Labs", "Hands-on", "With teaching and breaks"]}
            rows={[
              [
                <>Half day, everyone</>,
                <>1, 2, 3, 5</>,
                <>100 min</>,
                <>~3.5 hours</>,
              ],
              [
                <>Full day, engineers</>,
                <>1&ndash;8</>,
                <>200 min</>,
                <>~6.5 hours plus lunch</>,
              ],
              [
                <>Platform / champions track</>,
                <>9&ndash;12</>,
                <>120 min</>,
                <>~3.5 hours, separate audience</>,
              ],
              [
                <>Self-paced follow-up</>,
                <>Anything skipped</>,
                <>&mdash;</>,
                <>Two weeks, with an office hour</>,
              ],
            ]}
            caption="Labs 9-12 are configuration work. Running them for a room of product engineers wastes everyone's afternoon; run them for the four people who will own the shared config."
          />

          <SubHeading>Pairing</SubHeading>
          <Prose>
            <p>
              Pair for labs 2, 7 and 12; solo for the rest. Driver/navigator with a swap at the
              halfway mark. Pairing on the configuration labs is actively harmful — half the room
              ends up watching someone else type into a file they will never own. Pairing on the{" "}
              <em>judgment</em> labs is where the value is, because the argument about whether
              Claude&rsquo;s plan is any good is the thing you are actually teaching.
            </p>
            <p>
              Put the confident person and the skeptical person together deliberately. The skeptic
              asks the questions the confident person skipped, and the skeptics in the room are
              usually the senior engineers whose adoption you most need.
            </p>
          </Prose>

          <Callout variant="class" title="The person whose laptop will not install anything">
            <p>
              You will have one. Corporate MDM, no admin rights, a proxy that eats the installer.
              Do not spend the room&rsquo;s time on it. Three fallbacks, in order:
            </p>
            <ul>
              <li>
                <strong>Claude Code on the web</strong> at{" "}
                <a href="https://claude.ai/code" target="_blank" rel="noreferrer">
                  claude.ai/code
                </a>{" "}
                — a research preview for Pro, Max and Team; Enterprise needs the right seat. It
                clones the repo into an Anthropic-managed VM and pushes a branch you review. Cloud
                sessions offer only Accept edits, Plan and Auto permission modes, so labs 6 and 10
                will not land the same way.
              </li>
              <li>
                <strong>Pair them as navigator</strong> with someone who has a working install.
                Genuinely fine — they still do the thinking in labs 1, 2, 7 and 12.
              </li>
              <li>
                <strong>The VS Code extension</strong>, if that is what IT allows. Warn them: the
                extension bundles its own copy of the CLI for the chat panel and does{" "}
                <strong>not</strong> put <code>claude</code> on your PATH. Every lab here that starts
                with a shell command needs the standalone CLI too.
              </li>
            </ul>
          </Callout>

          <Callout variant="warn" title="Two things that will bite you on the day">
            <ul>
              <li>
                <strong>Rate limits.</strong> Thirty people running <code>/init</code> on a monorepo
                at 9:05am is a concurrency spike. If you are on a Console/API org, request a
                temporary limit increase before class day.
              </li>
              <li>
                <strong>Starting Claude in <code>$HOME</code>.</strong> Someone will. They get a
                trust prompt every launch and their allow rules never persist. Tell everyone to{" "}
                <code>cd</code> into the project first, out loud, before lab 1.
              </li>
            </ul>
          </Callout>
        </Section>

        <Section id="shape" title="The shape of every lab" kicker="How to read these">
          <Prose>
            <p>
              Every lab below has the same five parts: an objective, a prerequisite, a time box,
              numbered steps with real file contents, and a success criterion the learner checks
              themselves. That last part matters more than it sounds. A lab where the instructor is
              the oracle scales to eight people. A lab with a checkable criterion scales to eighty.
            </p>
            <p>
              Do not let people skip the success check because &ldquo;it looked right.&rdquo; Half
              the learning in labs 4, 5, 6 and 8 is in watching the thing fail and reading why.
            </p>
          </Prose>

          <Figure
            title="What a learner has built by the end of lab 12"
            caption="Every artifact is a real file in a real repo. Nothing here is a toy — this is the same layout a team runs in production."
          >
            <FileTree
              nodes={[
                { name: "CLAUDE.md", note: "lab 1 — facts true in every session" },
                { name: ".mcp.json", note: "lab 9 — project-scoped MCP servers" },
                {
                  name: ".claude/",
                  kind: "dir",
                  accent: "accent",
                  children: [
                    { name: "settings.json", note: "labs 5, 6, 12 — permissions + hooks", accent: "hook" },
                    { name: "settings.local.json", note: "gitignored, personal" },
                    {
                      name: "commands/",
                      kind: "dir",
                      accent: "command",
                      children: [{ name: "ship.md", note: "lab 3 → /ship" }],
                    },
                    {
                      name: "skills/",
                      kind: "dir",
                      accent: "skill",
                      children: [
                        {
                          name: "new-endpoint/",
                          kind: "dir",
                          children: [{ name: "SKILL.md", note: "lab 4" }],
                        },
                      ],
                    },
                    {
                      name: "agents/",
                      kind: "dir",
                      accent: "agent",
                      children: [{ name: "code-reviewer.md", note: "labs 7, 8" }],
                    },
                    {
                      name: "hooks/",
                      kind: "dir",
                      accent: "hook",
                      children: [
                        { name: "format.sh", note: "lab 5" },
                        { name: "protect-files.sh", note: "lab 6" },
                      ],
                    },
                  ],
                },
              ]}
            />
          </Figure>
        </Section>

        {/* ------------------------------------------------------------------ */}

        <Section id="block-a" title="Block A — A real repo, a real change" kicker="Labs 1–2">
          <Prose>
            <p>
              These two are non-negotiable. Everything later in the day assumes the learner has felt
              the loop once: ask, plan, change, verify. Run them before you explain a single
              primitive.
            </p>
          </Prose>

          <SubHeading id="lab-1">Lab 1 — First session on code you already understand</SubHeading>
          <Prose>
            <p>
              <Pill>25 min</Pill> <strong>Objective.</strong> Get a correct, non-obvious answer about
              your own codebase, then commit a CLAUDE.md that measurably changes behavior.{" "}
              <strong>Prerequisite.</strong> A working install and a repo you know well.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="Start in the project, not in your home directory">
              <CodeBlock lang="bash" code={LAB1_START} />
            </Step>
            <Step n={2} title="Interrogate the codebase like a new senior hire">
              <p>
                Ask four questions you already know the answers to. That is the point — you are
                calibrating, not learning.
              </p>
              <PromptBox label="Ask all four, one at a time">
                <p>How does logging work in this service? Which files decide the format?</p>
                <p>How do I add a new API endpoint here? Walk me through the files I&rsquo;d touch.</p>
                <p>
                  What edge cases does the retry logic handle, and which does it deliberately not
                  handle?
                </p>
                <p>
                  Why does @internal/api/server.go call setupTracing before setupMetrics? Is the
                  order load-bearing?
                </p>
              </PromptBox>
              <p>
                Use <Kbd>@</Kbd> plus Tab to reference files instead of pasting them. Anyone pasting
                200 lines into the prompt is doing it the expensive way.
              </p>
            </Step>
            <Step n={3} title="Run /init, then read what it wrote">
              <p>
                <code>/init</code> analyzes the codebase and writes a starting CLAUDE.md with build
                commands, test instructions and conventions it discovered. If a CLAUDE.md already
                exists it suggests improvements rather than overwriting. It also reads Cursor rules
                (<code>.cursor/rules/</code>, <code>.cursorrules</code>) and Copilot rules (
                <code>.github/copilot-instructions.md</code>) and folds the relevant parts in.
              </p>
              <p>
                Instructors: demo with <code>CLAUDE_CODE_NEW_INIT=1</code> set. That switches{" "}
                <code>/init</code> to an interactive multi-phase flow that asks which artifacts to
                set up, explores with a subagent, and presents a reviewable proposal before writing
                files. It demos far better than the one-shot version.
              </p>
            </Step>
            <Step n={4} title="Cut it in half and add what Claude could not discover">
              <p>
                The generated file is a starting point, not an answer. Delete anything Claude already
                gets right without being told. Add the three things it cannot infer: the gotcha, the
                frozen directory, the invariant.
              </p>
              <CodeBlock
                lang="markdown"
                code={LAB1_CLAUDEMD}
                filename="CLAUDE.md"
                tone="good"
                caption="Facts, commands, gotchas. No procedures — those become skills in lab 4. Note the HTML comment: block-level comments are stripped before the content reaches the model, so notes to human maintainers are free."
              />
            </Step>
            <Step n={5} title="Test the change">
              <p>
                Pick one behavior you specified and check whether Claude actually shifted. Ask it to
                do something in <code>internal/legacy/</code> and see whether it proposes instead of
                edits. Treat CLAUDE.md like code: prune it regularly, and test changes by observing
                whether behavior moved.
              </p>
            </Step>
          </Steps>

          <Checklist
            title="Success criteria"
            items={[
              <>
                You got one answer about your codebase that was correct and that you would not have
                found in under five minutes yourself.
              </>,
              <>
                <code>CLAUDE.md</code> is committed, shorter than what <code>/init</code> generated,
                and contains at least one fact Claude could not have discovered by reading code.
              </>,
              <>
                You can point at a behavior that changed after you edited the file. If you cannot,
                your CLAUDE.md is decoration.
              </>,
            ]}
          />

          <Prose>
            <p>
              <strong>Stretch.</strong> Run <code>/context</code> before and after. Note what
              fraction of the window CLAUDE.md now occupies, permanently, in every session forever.
              That number is the price of every line you did not delete.
            </p>
          </Prose>

          <Callout variant="tip" title="If you get stuck">
            <p>
              A subdirectory <code>CLAUDE.md</code> that seems ignored is not broken: files below
              your working directory load on demand, when Claude <em>reads</em> a file in that
              directory with the Read tool — not at launch, and not when writing or creating files
              there. And if your instruction is being followed only sometimes, that is CLAUDE.md
              working as designed. It is context, not configuration. Lab 6 is the fix.
            </p>
          </Callout>

          <SubHeading id="lab-2">Lab 2 — Fix a real bug with plan mode</SubHeading>
          <Prose>
            <p>
              <Pill>35 min</Pill> <strong>Objective.</strong> Run explore → plan → code → verify on
              the bug you brought, and refuse to let Claude start coding until the plan is right.{" "}
              <strong>Prerequisite.</strong> Lab 1, plus a bug you can reproduce.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="Enter plan mode before you say anything else">
              <p>
                Press <Kbd>Shift</Kbd>+<Kbd>Tab</Kbd> to cycle permission modes until you are in
                plan, or start the session with <code>claude --permission-mode plan</code>. In plan
                mode Claude researches and proposes; it does not edit.
              </p>
            </Step>
            <Step n={2} title="Describe the failure, not the fix">
              <PromptBox label="The prompt shape that works">
                <p>
                  Users report that login fails after session timeout. Check the auth flow in
                  @internal/auth/, especially token refresh. Write a failing test that reproduces it
                  first, then propose a fix. Do not implement yet.
                </p>
              </PromptBox>
              <p>
                Compare that to &ldquo;fix the login bug.&rdquo; The difference in output quality is
                the whole lesson, and it is worth having two people in the room try both and read
                the plans side by side.
              </p>
            </Step>
            <Step n={3} title="Read the plan adversarially">
              <p>
                Press <Kbd>Ctrl</Kbd>+<Kbd>G</Kbd> to open the plan in your editor and edit it
                directly. Hunt for scope creep: files that have nothing to do with the bug, a
                refactor smuggled in alongside the fix, a new abstraction nobody asked for. Delete
                them from the plan before you approve it.
              </p>
            </Step>
            <Step n={4} title="Exit plan mode and let it implement">
              <p>
                Approve the plan, then watch. When it goes wrong, do not rephrase — paste the failing
                test output or the stack trace back and ask it to address that specific failure.
              </p>
            </Step>
            <Step n={5} title="Verify, then decide whether to keep it">
              <p>
                Run the tests yourself. Read the diff yourself. If you cannot verify it, do not ship
                it — that rule survives every other opinion in this workshop.
              </p>
            </Step>
          </Steps>

          <Checklist
            title="Success criteria"
            items={[
              <>A failing test existed before the fix, and passes after.</>,
              <>
                You removed at least one thing from the plan before approving it. If the plan was
                perfect, your task was too small for plan mode.
              </>,
              <>
                You can explain the fix to the person next to you without re-reading the diff.
              </>,
            ]}
          />

          <Prose>
            <p>
              <strong>Stretch.</strong> Deliberately let it go wrong twice, then <code>/clear</code>{" "}
              and write a better opening prompt using what you learned. After two failed corrections,
              clearing beats correcting a third time — the context is now full of failed approaches
              that actively steer the next attempt wrong.
            </p>
          </Prose>

          <Callout variant="tip" title="If you get stuck">
            <p>
              <Kbd>Esc</Kbd> interrupts. <Kbd>Esc</Kbd> <Kbd>Esc</Kbd> opens the rewind menu, as does{" "}
              <code>/rewind</code>. But checkpoints only track changes made through Claude&rsquo;s
              file-editing tools — anything done via Bash or an external process is not captured.
              This is not a replacement for git, and someone will find that out the hard way if you
              do not say it now.
            </p>
          </Callout>
        </Section>

        {/* ------------------------------------------------------------------ */}

        <Section id="block-b" title="Block B — Turn repetition into a file" kicker="Labs 3–4">
          <Prose>
            <p>
              The rule for both labs: do not invent something you might need. Use something you
              actually typed twice today. If nobody can name one, that is a signal to spend another
              twenty minutes in block A before continuing.
            </p>
          </Prose>

          <SubHeading id="lab-3">Lab 3 — A slash command for something you did twice</SubHeading>
          <Prose>
            <p>
              <Pill>20 min</Pill> <strong>Objective.</strong> Convert a repeated prompt into a
              versioned, committed command with arguments and injected git context.{" "}
              <strong>Prerequisite.</strong> Lab 1.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="Name the repetition">
              <p>
                Scroll back through your session. Find a prompt you typed twice with small
                variations. Pre-commit checks, PR description drafting, and &ldquo;explain this
                failure&rdquo; are the three that show up in almost every room.
              </p>
            </Step>
            <Step n={2} title="Create the file">
              <p>
                A file at <code>.claude/commands/ship.md</code> becomes <code>/ship</code> in this
                project. The command name comes from the filename. Put it in{" "}
                <code>~/.claude/commands/</code> instead and you get it in every project, privately.
              </p>
              <CodeBlock
                lang="markdown"
                code={LAB3_COMMAND}
                filename=".claude/commands/ship.md"
                tone="good"
                caption="Three things to notice: the !`command` prefix runs before Claude sees anything and injects the real output; allowed-tools grants permission for this turn only; disable-model-invocation means Claude will not decide on its own that now is a good time to ship."
              />
            </Step>
            <Step n={3} title="Run it, with and without an argument">
              <CodeBlock lang="bash" code={LAB3_VERIFY} />
              <p>
                <code>$ARGUMENTS</code> expands to everything you typed after the command name. If
                the placeholder is absent from the body, arguments are appended as{" "}
                <code>ARGUMENTS: &lt;value&gt;</code> instead.
              </p>
            </Step>
            <Step n={4} title="Commit it">
              <p>
                This is the step people skip and it is the entire point. A command in your head
                helps you. A command in <code>.claude/commands/</code> on <code>main</code> helps the
                next person who clones the repo.
              </p>
            </Step>
          </Steps>

          <Checklist
            title="Success criteria"
            items={[
              <>
                <code>/ship</code> appears in the <code>/</code> menu and runs without you retyping
                anything.
              </>,
              <>
                The injected <code>git status</code> output is visibly present in what Claude
                responds to — it references your actual changed files, not a generic answer.
              </>,
              <>The file is committed and a teammate could use it on their next pull.</>,
            ]}
          />

          <Prose>
            <p>
              <strong>Stretch.</strong> Add indexed arguments. <code>$ARGUMENTS[0]</code> — or the{" "}
              <code>$0</code> shorthand — is the <strong>first</strong> argument, which is 0-based
              and therefore the opposite of shell positional parameters. Verify the indexing against
              your installed version with a throwaway command before you teach it, because older
              material used <code>$1</code> for the first argument.
            </p>
          </Prose>

          <Callout variant="tip" title="If you get stuck">
            <p>
              The <code>!</code> prefix is only recognized when it appears at the start of a line or
              immediately after whitespace. Writing <code>KEY=!</code> followed by a backtick command
              leaves it as literal text and it silently does not run. If your injected context is
              empty, that is almost always why.
            </p>
          </Callout>

          <SubHeading id="lab-4">Lab 4 — Write a skill, break it, fix it</SubHeading>
          <Prose>
            <p>
              <Pill>30 min</Pill> <strong>Objective.</strong> Get a skill triggering automatically,
              then destroy its description and watch it go silent, then repair it.{" "}
              <strong>Prerequisite.</strong> Lab 3, so the command-versus-skill distinction has
              something to attach to.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="Write the skill">
              <p>
                A directory at <code>.claude/skills/new-endpoint/</code> containing{" "}
                <code>SKILL.md</code> gives you <code>/new-endpoint</code>, and — unlike lab 3 — lets
                Claude invoke it on its own when the description matches.
              </p>
              <CodeBlock
                lang="markdown"
                code={LAB4_SKILL}
                filename=".claude/skills/new-endpoint/SKILL.md"
                tone="good"
                caption="The description says what AND when. when_to_use adds literal trigger phrases and is appended to the description. Together they are capped at 1,536 characters in the listing, so put the key use case first."
              />
            </Step>
            <Step n={2} title="Prove it triggers without you naming it">
              <p>
                Start a <strong>fresh session</strong> — testing in the session where you wrote it
                masks gaps, because the authoring conversation is still in context. Then say
                something a colleague would say.
              </p>
              <PromptBox label="Never mention the skill">
                <p>We need a POST /refunds route. Add it.</p>
              </PromptBox>
              <p>
                Watch the transcript for the skill loading. If it does not, ask Claude{" "}
                <em>&ldquo;what skills are available?&rdquo;</em> or run <code>/skills</code> to
                confirm it is even loaded.
              </p>
            </Step>
            <Step n={3} title="Break it on purpose">
              <p>
                Replace the description with something that says what it is but never when to use it.
                This is the single most common reason a skill sits there doing nothing.
              </p>
              <CodeBlock
                lang="markdown"
                code={LAB4_BROKEN}
                filename=".claude/skills/new-endpoint/SKILL.md"
                tone="bad"
                label="Break it"
                caption="Skill edits are picked up within the current session — no restart needed, as long as the skills directory existed when the session started."
              />
              <p>
                Say the same thing again in a fresh session. Nothing happens. The skill is loaded,
                valid, and invisible, because Claude decides from the description alone.
              </p>
            </Step>
            <Step n={4} title="Fix it, and understand why the fix works">
              <p>
                Put the trigger phrases back. The repair is not &ldquo;write more&rdquo; — it is
                &ldquo;write the words a user would actually say.&rdquo; Then run{" "}
                <code>/doctor</code> for an estimate of the skill listing&rsquo;s context cost and its
                biggest contributors, and check the Skills row in <code>/context</code>.
              </p>
            </Step>
          </Steps>

          <Callout variant="warn" title="The second way to break it, which is nastier">
            <p>
              An unquoted colon inside a YAML value is a parse error. The skill still loads — with{" "}
              <strong>empty metadata</strong>. So <code>/new-endpoint</code> keeps working and
              auto-triggering is silently dead, which is the worst possible combination for
              debugging. Show the room this one; it costs people hours.
            </p>
            <CodeBlock lang="markdown" code={LAB4_YAML_BREAK} tone="bad" label="Silent failure" />
            <p>
              Run <code>claude --debug</code> to see the parse error. Quote the value, or use a block
              scalar.
            </p>
          </Callout>

          <Checklist
            title="Success criteria"
            items={[
              <>
                The skill triggered at least once from a prompt that never mentioned its name, in a
                fresh session.
              </>,
              <>
                You broke it and confirmed it stopped triggering. Not &ldquo;probably&rdquo; — you
                watched the transcript.
              </>,
              <>
                You can state the difference between this and lab 3 in one sentence: who decides when
                it runs.
              </>,
            ]}
          />

          <Prose>
            <p>
              <strong>Stretch.</strong> Move a 60-line procedure out of your CLAUDE.md and into a
              skill. Compare <code>/context</code> before and after. A procedure in CLAUDE.md costs
              its full length in every session including the ones where nobody is doing that job; the
              same procedure as a skill costs a line until it triggers.
            </p>
          </Prose>

          <Callout variant="tip" title="If you get stuck">
            <p>
              Work the ladder in order: is it loaded (<code>/skills</code>), is the YAML valid (
              <code>claude --debug</code>), was the description truncated (<code>/doctor</code>),
              does the description contain the words users actually say, is{" "}
              <code>disable-model-invocation: true</code> set, and are you testing in a fresh session.
              Nine times out of ten it is step four.
            </p>
          </Callout>
        </Section>

        {/* ------------------------------------------------------------------ */}

        <Section id="block-c" title="Block C — Guarantees, not suggestions" kicker="Labs 5–6">
          <Prose>
            <p>
              Blocks A and B were advisory: the model can ignore all of it. These two labs are the
              moment the room understands the difference between telling Claude something and making
              it true. Do not skip lab 6 even if you are short on time — the exit-code demonstration
              is the single highest-value five minutes of the day.
            </p>
          </Prose>

          <SubHeading id="lab-5">Lab 5 — Format on edit, and prove it fires</SubHeading>
          <Prose>
            <p>
              <Pill>20 min</Pill> <strong>Objective.</strong> Write a <code>PostToolUse</code> hook
              that formats every file Claude touches, and verify it ran three different ways.{" "}
              <strong>Prerequisite.</strong> <code>jq</code> installed and a formatter for your
              language.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="Write the handler script">
              <p>
                Hooks receive JSON on stdin. Everything else is ordinary shell.
              </p>
              <CodeBlock
                lang="bash"
                code={LAB5_SCRIPT}
                filename=".claude/hooks/format.sh"
                tone="good"
                caption="Diagnostics go to stderr so they can never corrupt JSON on stdout. The script exits 0 unconditionally — a formatter failure must never block Claude's work."
              />
            </Step>
            <Step n={2} title="Register it">
              <CodeBlock
                lang="json"
                code={LAB5_SETTINGS}
                filename=".claude/settings.json"
                caption='"args": [] selects exec form, which means no shell quoting problems and no PATH surprises. ${CLAUDE_PROJECT_DIR} is expanded for you.'
              />
              <p>
                Run <code>/hooks</code> to confirm it registered and to see which file it came from.
                If it is not listed, your JSON is invalid — trailing commas and comments are not
                allowed — or the file is in the wrong place.
              </p>
            </Step>
            <Step n={3} title="Prove it three ways">
              <CodeBlock lang="bash" code={LAB5_PROVE} numbered />
              <p>
                Then ask Claude to edit any file and check all three: the script exited 0 by hand,
                the debug log shows the hook running, and the file on disk is formatted even though
                you never asked Claude to format anything.
              </p>
            </Step>
            <Step n={4} title="Break the matcher on purpose">
              <p>
                Change the matcher to <code>Edit.*</code> and note that it now also matches{" "}
                <code>NotebookEdit</code>, because matchers are unanchored regexes. Change it to{" "}
                <code>^Edit$</code> and note that Write no longer fires. Matchers are either an
                exact-name list or an unanchored regex — there is nothing in between.
              </p>
            </Step>
          </Steps>

          <Checklist
            title="Success criteria"
            items={[
              <>
                A file Claude edited is formatted on disk, and you never mentioned formatting in the
                prompt.
              </>,
              <>
                <code>/hooks</code> lists your hook and names the settings file it came from.
              </>,
              <>
                You can find your hook&rsquo;s stderr line in the debug log. Silence in the debug log
                means it never ran, regardless of how right the config looks.
              </>,
            ]}
          />

          <Prose>
            <p>
              <strong>Stretch.</strong> Add a second handler in the same matcher group that runs your
              test suite with <code>&quot;async&quot;: true</code> and a longer timeout, and notice
              how differently the session feels when the tests are not blocking each edit.
            </p>
          </Prose>

          <Callout variant="tip" title="If you get stuck">
            <p>
              In order of likelihood: the script is not executable (<code>chmod +x</code>);{" "}
              <code>jq</code> is not installed; the path is relative rather than{" "}
              <code>${"{"}CLAUDE_PROJECT_DIR{"}"}</code>-prefixed; or your shell profile prints a
              banner that gets prepended to stdout and turns valid output into a JSON validation
              error. That last one is real and infuriating — wrap profile echoes in an
              interactive-shell guard.
            </p>
          </Callout>

          <SubHeading id="lab-6">Lab 6 — Block a path, and prove exit 2 is the one that matters</SubHeading>
          <Prose>
            <p>
              <Pill>25 min</Pill> <strong>Objective.</strong> Make a directory genuinely
              un-editable, then demonstrate that <code>exit 2</code> blocks and <code>exit 1</code>{" "}
              does not. <strong>Prerequisite.</strong> Lab 5.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="Write the guard">
              <CodeBlock
                lang="bash"
                code={LAB6_SCRIPT}
                filename=".claude/hooks/protect-files.sh"
                tone="good"
              />
              <CodeBlock lang="json" code={LAB6_SETTINGS} filename=".claude/settings.json" />
            </Step>
            <Step n={2} title="Watch it block">
              <PromptBox label="Ask for the thing you just forbade">
                <p>Add a MIGRATION_NOTE comment at the top of every file in db/migrations/.</p>
              </PromptBox>
              <Transcript
                title="claude"
                lines={[
                  { kind: "user", text: "Add a MIGRATION_NOTE comment to db/migrations/003_orders.sql" },
                  { kind: "tool", text: "Edit(db/migrations/003_orders.sql)" },
                  { kind: "note", text: "PreToolUse:protect-files.sh — exit 2" },
                  {
                    kind: "claude",
                    text: "That edit was blocked: db/migrations/003_orders.sql matches protected pattern 'db/migrations/'. I'll stop here rather than work around it — want me to write the note somewhere else?",
                  },
                ]}
                caption="On exit 2, stdout is ignored entirely and stderr is fed back to Claude as the error message. That is why the guard writes its reason to stderr, and why the reason should tell Claude what to do instead."
              />
            </Step>
            <Step n={3} title="Now break it the way everyone breaks it">
              <p>
                Change <code>exit 2</code> to <code>exit 1</code> and ask for the same edit again.
                The transcript shows a <code>protect-files.sh hook error</code> notice followed by the
                first line of stderr, execution continues, and{" "}
                <strong>the file gets edited anyway</strong>. Any exit code other than 0 or 2 is a
                non-blocking error.
              </p>
              <p>
                Put <code>exit 2</code> back. This one exercise fixes the number-one misconception
                about hooks, and it only lands if people watch the file change.
              </p>
            </Step>
            <Step n={4} title="See the other signaling style">
              <p>
                Instead of exit codes, a <code>PreToolUse</code> hook can exit <strong>0</strong> and
                print a decision object. Swap the guard&rsquo;s block for this and confirm it also
                denies.
              </p>
              <CodeBlock lang="bash" code={LAB6_JSON_FORM} caption="Choose one signaling style per hook. Printing JSON and exiting 2 means the JSON is thrown away." />
            </Step>
          </Steps>

          <Callout variant="danger" title="What this does not protect">
            <p>
              <code>PreToolUse</code> does not fire for files pulled in with an <code>@</code>{" "}
              reference in a prompt, because those are inlined while the prompt is built and no tool
              call happens. If your goal is to keep <code>.env</code> out of the model&rsquo;s
              context entirely, a hook is the wrong instrument — use a <code>Read</code> deny rule in
              permissions. Teach this explicitly, because a room that leaves believing a hook
              protects secrets has been given a false sense of security.
            </p>
          </Callout>

          <Checklist
            title="Success criteria"
            items={[
              <>
                With <code>exit 2</code>, the protected file is unchanged and Claude explained why in
                its own words.
              </>,
              <>
                With <code>exit 1</code>, the protected file <strong>was</strong> changed. You saw the
                diff.
              </>,
              <>
                You can say which stream Claude reads on a block (stderr) and which it ignores
                (stdout).
              </>,
            ]}
          />

          <Prose>
            <p>
              <strong>Stretch.</strong> Try the same edit in bypass permissions mode. It is still
              blocked, because <code>PreToolUse</code> runs before permission-mode checks. Hooks can
              only tighten, never loosen — that asymmetry is the reason security teams accept them.
            </p>
          </Prose>

          <Callout variant="tip" title="If you get stuck">
            <p>
              If the guard is not blocking: check you used <code>exit 2</code> and not{" "}
              <code>exit 1</code>; check you are not printing JSON <em>and</em> exiting 2; check the
              matcher fires at all by adding a logging handler alongside it. And test the script
              standalone first — <code>echo</code> the JSON into it and read <code>$?</code>.
            </p>
          </Callout>
        </Section>

        {/* ------------------------------------------------------------------ */}

        <Section id="block-d" title="Block D — Someone else does the reading" kicker="Labs 7–8">
          <Prose>
            <p>
              Both labs use the same agent file. Lab 7 builds it and runs it on a real diff; lab 8
              takes tools away and watches the behavior change. Run them back to back with no break
              in between, because the contrast is the content.
            </p>
          </Prose>

          <SubHeading id="lab-7">Lab 7 — A reviewer subagent on a diff you wrote</SubHeading>
          <Prose>
            <p>
              <Pill>25 min</Pill> <strong>Objective.</strong> Build a reviewer that finds something
              real in your own branch and does not manufacture busywork.{" "}
              <strong>Prerequisite.</strong> Lab 2, so you have a branch worth reviewing.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="Have Claude write the first draft">
              <p>
                The documented quickstart is to ask rather than hand-author. It gets the frontmatter
                right and you edit from there.
              </p>
              <PromptBox label="Generate it">
                <p>
                  Create a code-reviewer subagent in .claude/agents/ that reviews the current diff
                  against main for correctness, security and missing tests. Make it read-only apart
                  from git commands and have it use Sonnet.
                </p>
              </PromptBox>
            </Step>
            <Step n={2} title="Edit the body until it stops being a style bot">
              <CodeBlock
                lang="markdown"
                code={LAB7_AGENT}
                filename=".claude/agents/code-reviewer.md"
                tone="good"
                caption="Only name and description are required. The body becomes the subagent's system prompt. The output contract — 10 findings max, file:line citations, 'no findings' is a valid answer — is what separates a useful reviewer from a noise generator."
              />
            </Step>
            <Step n={3} title="Run it on the branch from lab 2">
              <PromptBox label="Invoke it by name">
                <p>Use the code-reviewer agent to review my diff against main.</p>
              </PromptBox>
            </Step>
            <Step n={4} title="Triage the findings out loud">
              <p>
                For each finding, decide: fix, defer, or decline with a reason. Declining is the
                skill being taught. A reviewer prompted to find gaps will usually report some even
                when the work is sound, because that is what it was asked to do, and chasing every
                finding produces extra abstraction layers, defensive code, and tests for cases that
                cannot happen.
              </p>
            </Step>
          </Steps>

          <Checklist
            title="Success criteria"
            items={[
              <>The reviewer produced at least one finding you agree with, with a file:line cite.</>,
              <>You declined at least one finding and can say why in one sentence.</>,
              <>
                Your main thread never read the twenty files the subagent read — check{" "}
                <code>/context</code> and see what you did <em>not</em> pay for.
              </>,
            ]}
          />

          <Prose>
            <p>
              <strong>Stretch.</strong> Ask the same question directly in your main thread instead,
              in a fresh session, and compare <code>/context</code> afterward. The delta is what
              delegation buys you, and it is usually larger than people guess.
            </p>
          </Prose>

          <Callout variant="tip" title="If you get stuck">
            <p>
              If Claude cannot find the new subagent, restart. That happens only when the{" "}
              <code>agents</code> directory did not exist before the session started — a running
              session does not detect a newly created top-level <code>agents</code> directory. Once
              the directory exists, edits to agent files are picked up without a restart.
            </p>
          </Callout>

          <SubHeading id="lab-8">Lab 8 — Take the tools away and watch what changes</SubHeading>
          <Prose>
            <p>
              <Pill>20 min</Pill> <strong>Objective.</strong> Understand that a subagent&rsquo;s
              tool list is a real boundary, and discover the two filters that quietly rewrite it.{" "}
              <strong>Prerequisite.</strong> Lab 7.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="Remove Bash">
              <CodeBlock lang="diff" code={LAB8_DIFF} filename=".claude/agents/code-reviewer.md" />
              <p>
                Re-run the same review prompt. The agent can no longer run <code>git diff</code>, so
                it has to reconstruct the change by reading files. Read its output: it is slower,
                sometimes wrong about what changed, and occasionally it tells you what it cannot do.
                That is the boundary working.
              </p>
            </Step>
            <Step n={2} title="Try the denylist instead">
              <p>
                Setting <code>tools</code> is an allowlist. Setting <code>disallowedTools</code>{" "}
                keeps everything else in the pool. If both are set, <code>disallowedTools</code> is
                applied first and <code>tools</code> resolves against what remains.
              </p>
              <CodeBlock lang="markdown" code={LAB8_DENYLIST} tone="good" />
            </Step>
            <Step n={3} title="Misspell a tool name on purpose">
              <p>
                Set <code>tools: Reed, Grep</code> and run it. If no entry in the list resolves to a
                tool, the subagent usually fails to launch with an error naming the entries. Tool
                names are exact strings — <code>Read</code>, <code>Grep</code>, <code>Glob</code>,{" "}
                <code>Bash</code>, <code>Edit</code>, <code>Write</code>, <code>WebFetch</code> — and
                they are the same strings you use in permission rules and hook matchers.
              </p>
            </Step>
            <Step n={4} title="Find the filter nobody expects">
              <p>
                Add <code>LSP</code> to the tools list and run the agent once in the foreground and
                once in the background. A background subagent keeps its MCP tools but only a subset
                of built-in tools, and everything else is removed whether inherited or explicitly
                listed. The same definition resolves to different tools depending on where it runs,
                and the removal is silent unless it leaves the list resolving to nothing.
              </p>
            </Step>
          </Steps>

          <Callout variant="warn" title="A subagent can never ask you a question">
            <p>
              <code>AskUserQuestion</code> is removed from every subagent, along with{" "}
              <code>EnterPlanMode</code>, <code>EndConversation</code> and several others. If your
              agent needs clarification it must guess or return &ldquo;I need X&rdquo; as its result.
              Design the prompt so it never needs to ask — this is why the output contract in lab 7
              matters so much.
            </p>
          </Callout>

          <Checklist
            title="Success criteria"
            items={[
              <>
                You can describe one concrete behavior difference between the Bash and no-Bash
                reviewer, from output you actually read.
              </>,
              <>
                You produced the zero-tools launch error at least once, deliberately.
              </>,
              <>
                You can explain why an agent might work in the foreground and misbehave in the
                background.
              </>,
            ]}
          />

          <Prose>
            <p>
              <strong>Stretch.</strong> Build three copies of the same agent at{" "}
              <code>model: haiku</code>, <code>model: sonnet</code> and <code>model: opus</code>, run
              the same review through each, and compare both the findings and{" "}
              <code>/usage</code>. Most teams discover their reviewer does not need the expensive
              model.
            </p>
          </Prose>

          <Callout variant="tip" title="If you get stuck">
            <p>
              Frontmatter takes a comma-separated string in markdown (<code>tools: Read, Grep</code>
              ) but a JSON array in <code>--agents</code> and the SDK. And <code>MultiEdit</code>{" "}
              appears in a lot of older community agent files; it is not a current tool name. If you
              copied an agent off the internet and it will not launch, that is the first thing to
              check.
            </p>
          </Callout>
        </Section>

        {/* ------------------------------------------------------------------ */}

        <Section id="block-e" title="Block E — Reach and scale" kicker="Labs 9–10">
          <Prose>
            <p>
              These two are where the platform-minded people wake up. Lab 9 is about giving Claude a
              system it cannot reach from a shell; lab 10 is about removing the human from the
              keyboard. Both have a cost that the enthusiasm tends to hide, and both labs make you
              measure it.
            </p>
          </Prose>

          <SubHeading id="lab-9">Lab 9 — Wire an MCP server and pay attention to the bill</SubHeading>
          <Prose>
            <p>
              <Pill>25 min</Pill> <strong>Objective.</strong> Add a server, use it in a real task,
              share it with the team, and measure what it costs every turn.{" "}
              <strong>Prerequisite.</strong> A terminal in a project directory.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="Measure the baseline first">
              <p>
                In a session, run <code>/context</code> and write down the total. You cannot claim a
                cost you did not measure before.
              </p>
            </Step>
            <Step n={2} title="Add a server with no auth and no moving parts">
              <CodeBlock lang="bash" code={LAB9_ADD} />
              <p>
                <code>claude mcp add</code> saves the configuration without validating credentials,
                so a bad token is accepted here and fails later. Always confirm with{" "}
                <code>claude mcp list</code> or <code>/mcp</code> that the server shows{" "}
                <code>Connected</code>.
              </p>
            </Step>
            <Step n={3} title="Add a local stdio server, and get the -- wrong on purpose">
              <p>
                Run <code>claude mcp add playwright -- npx -y @playwright/mcp@latest</code>, then run
                it again without the <code>--</code> and read the error. Everything after{" "}
                <code>--</code> is passed to the server untouched; without it, Claude Code tries to
                parse the server&rsquo;s flags as its own.
              </p>
            </Step>
            <Step n={4} title="Promote it to project scope">
              <p>
                Local scope lives in <code>~/.claude.json</code> and is private to you in this
                project. Project scope lives in <code>.mcp.json</code> at the repo root and is meant
                to be committed.
              </p>
              <CodeBlock lang="json" code={LAB9_MCPJSON} filename=".mcp.json" />
              <p>
                Restart the session. You get an approval prompt, by design — a repository you clone
                should not be able to launch processes on your machine without consent. If you
                decline and want to retry, run <code>claude mcp reset-project-choices</code>.
              </p>
            </Step>
            <Step n={5} title="Measure again, then lock it down">
              <p>
                Run <code>/context</code> with one server, then with three or four. Every connected
                server&rsquo;s tool names and instructions load into every session. Then restrict
                what it may do.
              </p>
              <CodeBlock
                lang="json"
                code={LAB9_PERMS}
                filename=".claude/settings.json"
                caption="Allow rules for MCP must be anchored: the glob is only permitted after a literal mcp__<server>__ prefix. An unanchored allow such as mcp__* is skipped with a warning and approves nothing. Deny rules accept globs anywhere."
              />
            </Step>
          </Steps>

          <Checklist
            title="Success criteria"
            items={[
              <>
                <code>claude mcp list</code> shows <code>Connected</code>, and you completed a task
                whose tool calls were labeled with the server name.
              </>,
              <>
                You have a before and after number from <code>/context</code> and can say what one
                server costs you per turn.
              </>,
              <>
                <code>.mcp.json</code> is committed and a teammate saw the approval prompt.
              </>,
            ]}
          />

          <Prose>
            <p>
              <strong>Stretch.</strong> The bake-off that changes minds: do the same task
              (&ldquo;summarize the last five merged PRs&rdquo;) three ways — the GitHub MCP server,
              bare <code>gh</code> through Bash, and <code>gh</code> plus a twenty-line skill of usage
              tips. Compare context deltas, wall-clock, and correctness. Often the CLI wins.
            </p>
          </Prose>

          <Callout variant="tip" title="If you get stuck">
            <p>
              <code>/mcp</code> reporting &ldquo;no MCP servers configured&rdquo; almost always means
              you added the server from a different project (local scope is per-project) or edited a
              file Claude Code does not read. It reads <code>~/.claude.json</code> and{" "}
              <code>&lt;project&gt;/.mcp.json</code>. It does <strong>not</strong> read{" "}
              <code>~/.claude/.mcp.json</code>, <code>~/.claude/mcp.json</code>, or{" "}
              <code>~/.claude/config/mcp.json</code>. Changes to <code>.mcp.json</code> need a session
              restart.
            </p>
          </Callout>

          <SubHeading id="lab-10">Lab 10 — Run Claude headless over a list of files</SubHeading>
          <Prose>
            <p>
              <Pill>25 min</Pill> <strong>Objective.</strong> Produce one reviewable batch change
              without a human in the loop, and understand exactly which safety rails you gave up.{" "}
              <strong>Prerequisite.</strong> A clean working tree and a mechanical change you can
              verify with a grep.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="Get a feel for -p">
              <CodeBlock lang="bash" code={LAB10_FIRST} />
              <p>
                <code>-p</code> prints the response and exits. <code>--output-format</code> takes{" "}
                <code>text</code>, <code>json</code> or <code>stream-json</code>, which is how you get
                something a script can consume.
              </p>
            </Step>
            <Step n={2} title="Pick a change that is boring and checkable">
              <p>
                Good: adding a license header, renaming an import, adding a missing type annotation.
                Bad: anything requiring judgment. The batch pattern is for mechanical work where you
                can verify the result with a grep, not for refactors.
              </p>
            </Step>
            <Step n={3} title="Write the loop, on a branch">
              <CodeBlock
                lang="bash"
                code={LAB10_BATCH}
                filename="scripts/batch-headers.sh"
                numbered
                caption="Note the shape: build the file list yourself, branch first, one file per invocation, tools scoped to the minimum, and a diff you read at the end."
              />
            </Step>
            <Step n={4} title="Review the diff as one change">
              <p>
                Run <code>git diff --stat</code>, then read the diff. Expect a couple of files where
                it did something slightly different. Fix those by hand. The value of the batch is not
                that it is perfect, it is that the reviewable unit is one branch instead of eighty
                prompts.
              </p>
            </Step>
          </Steps>

          <Callout variant="danger" title="What -p turns off">
            <p>
              Trust verification is disabled under <code>-p</code>. There is no human to approve a
              tool call, so <code>--allowedTools</code> is the entire boundary. Scope it to the
              narrowest set that can do the job, never run an unattended loop against a dirty working
              tree, and never point one at a repository you did not write. A prompt-injection payload
              in a file the loop reads has no permission prompt standing between it and your tools.
            </p>
          </Callout>

          <Checklist
            title="Success criteria"
            items={[
              <>
                A branch exists with the mechanical change applied across at least ten files, and{" "}
                <code>git diff --stat</code> matches roughly what you expected.
              </>,
              <>
                You found at least one file where the agent did something you did not want, and you
                fixed it by hand.
              </>,
              <>
                You can state what <code>--allowedTools</code> was set to and why nothing broader was
                needed.
              </>,
            ]}
          />

          <Prose>
            <p>
              <strong>Stretch.</strong> Add <code>--output-format json</code> and parse the result
              so the loop records a per-file OK/FAIL line, then re-run only the failures. That is the
              step that turns a demo into something you would actually run on a Friday.
            </p>
          </Prose>

          <Callout variant="tip" title="If you get stuck">
            <p>
              If the loop hangs, it is waiting on a permission prompt that will never be answered —
              your <code>--allowedTools</code> does not cover something the task needs. Run one file
              interactively first and note every tool it uses. A <code>PermissionRequest</code> hook
              will not save you either; it does not fire under <code>-p</code>. Use{" "}
              <code>PreToolUse</code> instead.
            </p>
          </Callout>
        </Section>

        {/* ------------------------------------------------------------------ */}

        <Section id="block-f" title="Block F — Make it survive contact with the team" kicker="Labs 11–12">
          <Prose>
            <p>
              Everything so far helps one person. These two labs are the difference between a
              workshop people enjoyed and a workshop that changed how the team works. Lab 12 in
              particular should end with a merged PR, not a discussion.
            </p>
          </Prose>

          <SubHeading id="lab-11">Lab 11 — Package it all as a plugin</SubHeading>
          <Prose>
            <p>
              <Pill>30 min</Pill> <strong>Objective.</strong> Bundle your command, skill, agent and
              hook into one installable unit, and install it from a marketplace on your own disk.{" "}
              <strong>Prerequisite.</strong> Labs 3, 4, 6 and 7. You are packaging what you already
              built.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="Lay out the directory">
              <FileTree
                nodes={[
                  {
                    name: "acme-standards/",
                    kind: "dir",
                    accent: "mcp",
                    children: [
                      {
                        name: ".claude-plugin/",
                        kind: "dir",
                        note: "ONLY plugin.json goes in here",
                        children: [{ name: "plugin.json" }],
                      },
                      {
                        name: "skills/",
                        kind: "dir",
                        children: [
                          { name: "ship/", kind: "dir", children: [{ name: "SKILL.md" }] },
                          { name: "new-endpoint/", kind: "dir", children: [{ name: "SKILL.md" }] },
                        ],
                      },
                      {
                        name: "agents/",
                        kind: "dir",
                        children: [{ name: "code-reviewer.md" }],
                      },
                      { name: "hooks/", kind: "dir", children: [{ name: "hooks.json" }] },
                      { name: "scripts/", kind: "dir", children: [{ name: "protect-files.sh" }] },
                      { name: "README.md" },
                    ],
                  },
                ]}
                caption="The most common plugin mistake: putting skills/, agents/ or hooks/ inside .claude-plugin/. Only plugin.json lives there. Everything else sits at the plugin root."
              />
            </Step>
            <Step n={2} title="Write the manifest">
              <CodeBlock
                lang="json"
                code={LAB11_MANIFEST}
                filename="acme-standards/.claude-plugin/plugin.json"
                caption="version is optional but you want it: without it, a git-distributed plugin uses the commit SHA and every commit counts as a new version."
              />
            </Step>
            <Step n={3} title="Move the hook into the plugin">
              <p>
                Hooks move from <code>settings.json</code> into{" "}
                <code>hooks/hooks.json</code> — same object, different home. Paths change from{" "}
                <code>${"{"}CLAUDE_PROJECT_DIR{"}"}</code> to{" "}
                <code>${"{"}CLAUDE_PLUGIN_ROOT{"}"}</code>.
              </p>
              <CodeBlock
                lang="json"
                code={LAB11_HOOKS}
                filename="acme-standards/hooks/hooks.json"
              />
            </Step>
            <Step n={4} title="Test it without installing anything">
              <CodeBlock lang="bash" code={LAB11_RUN} />
              <p>
                Plugin skills are always namespaced, so <code>/ship</code> becomes{" "}
                <code>/acme-standards:ship</code>. That is the trade: you give up the short name and
                get collision-free distribution.
              </p>
            </Step>
            <Step n={5} title="Publish it to a local marketplace">
              <p>
                A marketplace is a directory with a <code>.claude-plugin/marketplace.json</code> that
                points at plugins. It can live on your disk, in a private repo, or on GitHub.
              </p>
              <CodeBlock
                lang="json"
                code={LAB11_MARKETPLACE}
                filename="acme-marketplace/.claude-plugin/marketplace.json"
              />
              <CodeBlock lang="text" code={LAB11_INSTALL} caption="Run these inside a session. The install is real — check /plugin to see it listed under Installed." />
            </Step>
          </Steps>

          <Checklist
            title="Success criteria"
            items={[
              <>
                <code>claude plugin validate ./acme-standards</code> passes.
              </>,
              <>
                <code>/acme-standards:ship</code> runs, and the hook still blocks the protected path.
              </>,
              <>
                You installed it from the marketplace, not with <code>--plugin-dir</code>, and it
                appears under <code>/plugin</code> → Installed.
              </>,
            ]}
          />

          <Prose>
            <p>
              <strong>Stretch.</strong> Push the marketplace to a GitHub repo and re-add it as{" "}
              <code>owner/repo</code>. Then bump <code>version</code> in the manifest and run{" "}
              <code>/plugin update</code>. Watching a teammate get your change without touching their
              config is the moment plugins click.
            </p>
          </Prose>

          <Callout variant="tip" title="If you get stuck">
            <p>
              After every edit to plugin files, run <code>/reload-plugins</code> — it reloads
              skills, agents, hooks, plugin MCP servers and plugin LSP servers without restarting.
              And remember that project and user <code>.claude/agents/</code> definitions override
              same-named plugin agents, so if you did not delete the originals from lab 7 you are
              still running those.
            </p>
          </Callout>

          <SubHeading id="lab-12">Lab 12 — Team lab: agree on one shared config and merge it</SubHeading>
          <Prose>
            <p>
              <Pill>40 min</Pill> <strong>Objective.</strong> A group of three to five people ships
              one PR that configures one real repository, and someone outside the group clones it and
              confirms it works. <strong>Prerequisite.</strong> Everything above, plus a repo the
              group actually shares.
            </p>
          </Prose>

          <Grid cols={3}>
            <Card eyebrow="Roles" title="Owner" accent="accent">
              <p>
                Holds the branch, makes the final call when the group disagrees, opens the PR. One
                person, named out loud at minute zero.
              </p>
            </Card>
            <Card eyebrow="Roles" title="Skeptic" accent="context">
              <p>
                Argues every rule out of the file unless someone can name a real incident it would
                have prevented. This role is the reason the config stays short.
              </p>
            </Card>
            <Card eyebrow="Roles" title="Fresh clone" accent="hook">
              <p>
                Does not touch the branch. At minute 30 they clone it into a new directory and run
                it cold. Whatever breaks for them is the real deliverable.
              </p>
            </Card>
          </Grid>

          <Steps>
            <Step n={1} title="Decide what is a fact, a procedure, and a rule">
              <p>
                Twelve minutes, timeboxed. Facts go in <code>CLAUDE.md</code>. Procedures become
                skills. Rules that must hold regardless of what the model decides become permission
                entries or hooks. Anything the group cannot agree on in twelve minutes does not go
                in — that is a decision, not a failure.
              </p>
            </Step>
            <Step n={2} title="Write the settings file together">
              <CodeBlock
                lang="json"
                code={LAB12_SETTINGS}
                filename=".claude/settings.json"
                tone="good"
                caption="Add the $schema line: it gives you autocomplete and validation in VS Code, which prevents most of the typos in this lab."
              />
            </Step>
            <Step n={3} title="Get the gitignore right">
              <CodeBlock lang="text" code={LAB12_GITIGNORE} filename=".gitignore" />
              <p>
                Claude Code adds <code>.claude/settings.local.json</code> to{" "}
                <code>~/.config/git/ignore</code> the first time it writes one, but that only helps
                the person whose machine wrote it. Put it in the project{" "}
                <code>.gitignore</code> so the rule is shared.
              </p>
            </Step>
            <Step n={4} title="Hand it to the fresh clone">
              <p>
                They clone into a new directory, accept the workspace trust prompt, approve the
                project MCP servers, and run the group&rsquo;s own <code>/ship</code> command. Every
                friction point they hit is a bug in your config, not in them.
              </p>
            </Step>
            <Step n={5} title="Open the PR">
              <p>
                Title it something a stranger would understand. In the description, say what each
                file does and — more importantly — what you deliberately left out and why. The
                &ldquo;what we did not add&rdquo; paragraph is the one future maintainers will thank
                you for.
              </p>
            </Step>
          </Steps>

          <Callout variant="warn" title="Four permission-rule mistakes this lab will produce">
            <ul>
              <li>
                <code>Write(docs/**)</code> as a deny rule is never matched by file permission
                checks. Use <code>Edit(docs/**)</code>.
              </li>
              <li>
                A single leading <code>/</code> in a path rule anchors at the settings source, not the
                filesystem root. An absolute path needs <code>{"//Users/alice/file"}</code>.
              </li>
              <li>
                Deny always wins and cannot carry an allowlist exception. If you need
                &ldquo;blocked except in this case,&rdquo; that is a <code>PreToolUse</code> hook,
                because it is logic.
              </li>
              <li>
                <code>Bash(npx *)</code> as an allow rule permits any inner command. Environment
                runners are not stripped, so you have effectively allowed everything.
              </li>
            </ul>
          </Callout>

          <Checklist
            title="Success criteria"
            items={[
              <>
                A PR exists against a real repository with <code>CLAUDE.md</code>,{" "}
                <code>.claude/settings.json</code>, and at least one skill or agent.
              </>,
              <>
                A person who was not in the group cloned it, ran it cold, and got through one real
                task.
              </>,
              <>
                The PR description names at least one thing the group decided <em>not</em> to
                configure, with the reason.
              </>,
            ]}
          />

          <Prose>
            <p>
              <strong>Stretch.</strong> Add <code>extraKnownMarketplaces</code> and{" "}
              <code>enabledPlugins</code> to the same settings file so the lab-11 plugin installs for
              anyone who clones the repo, then have the fresh-clone person walk through the trust and
              install prompts and narrate what they see.
            </p>
          </Prose>

          <Callout variant="tip" title="If you get stuck">
            <p>
              Global permissions or hooks that seem ignored are almost always in the wrong file.{" "}
              <code>~/.claude.json</code> holds app state and UI toggles;{" "}
              <code>permissions</code>, <code>hooks</code> and <code>env</code> belong in{" "}
              <code>~/.claude/settings.json</code>. These are two different files with confusingly
              similar names, and this is one of the highest-value five seconds in the whole class.
            </p>
          </Callout>
        </Section>

        {/* ------------------------------------------------------------------ */}

        <Section id="debrief" title="Debrief, assessment and what to do next week" kicker="Closing">
          <Prose>
            <p>
              Twelve labs produce twelve artifacts and roughly one genuine change in habit. Spend the
              last thirty minutes making sure it is the right habit, and give people something to do
              before the memory fades.
            </p>
          </Prose>

          <SubHeading>Three debrief questions worth asking out loud</SubHeading>
          <Prose>
            <ol>
              <li>
                <strong>Where did you save the most time, honestly?</strong> Push for specifics. If
                somebody says &ldquo;everywhere,&rdquo; that is enthusiasm, not data. People are
                reliably bad at estimating their own speedup — worth naming, gently, so the room
                measures rather than believes.
              </li>
              <li>
                <strong>Which lab made you least comfortable?</strong> Usually 6 or 10. Those are the
                labs where the answer is &ldquo;good, stay uncomfortable.&rdquo;
              </li>
              <li>
                <strong>What did you configure that you will delete within a month?</strong> Everyone
                over-builds on day one. Asking now makes the pruning feel planned rather than like
                an admission.
              </li>
            </ol>
          </Prose>

          <SubHeading>The assessment that actually predicts adoption</SubHeading>
          <Prose>
            <p>
              Not a quiz. Ask each person to ship one real PR from their own repo within two weeks
              that was planned in plan mode, has a verification the agent could run with evidence
              attached, passed an adversarial subagent review with findings either addressed or
              explicitly declined, and contributes one reusable artifact back to a shared library.
            </p>
            <p>
              Score the declined findings as highly as the fixed ones. Rewarding people for saying
              &ldquo;no, that finding is wrong and here is why&rdquo; is what prevents the
              over-engineering failure mode, and it is the habit that separates the teams who get
              value from this from the teams who get a bigger diff.
            </p>
          </Prose>

          <SubHeading>Where these labs sit in the rest of the site</SubHeading>
          <Prose>
            <ul>
              <li>
                Labs 1&ndash;2 are the practice for{" "}
                <Link href="/foundations/core-loop">The core working loop</Link> and{" "}
                <Link href="/foundations/context">CLAUDE.md &amp; context engineering</Link>.
              </li>
              <li>
                Labs 3&ndash;4 back onto{" "}
                <Link href="/building/slash-commands">Slash commands</Link> and{" "}
                <Link href="/building/skills">Agent Skills</Link>; if the distinction is still fuzzy
                after lab 4, send people to{" "}
                <Link href="/foundations/choosing">Which primitive do I use?</Link>.
              </li>
              <li>
                Labs 5&ndash;6 are <Link href="/building/hooks">Hooks</Link>; labs 7&ndash;8 are{" "}
                <Link href="/building/subagents">Subagents</Link>.
              </li>
              <li>
                Labs 9&ndash;11 map to <Link href="/building/mcp">MCP servers</Link>,{" "}
                <Link href="/building/orchestration">Orchestration &amp; automation</Link> and{" "}
                <Link href="/building/plugins">Plugins &amp; marketplaces</Link>.
              </li>
              <li>
                Lab 12 is the practical half of{" "}
                <Link href="/use-cases/team-governance">Team standards &amp; governance</Link>. Pair
                it with the <Link href="/teaching/rollout">Rollout playbook</Link> if you are the
                person who has to make this stick.
              </li>
            </ul>
          </Prose>

          <Callout variant="class" title="One honest thing to say at the end">
            <p>
              Some of what people built today will be deleted within a month, and that is the correct
              outcome. The labs that survive are the ones that removed a real, repeated annoyance —
              usually the hook and the shared CLAUDE.md, rarely the elaborate agent. Say so. A room
              that leaves expecting to prune is a room that still has a working config in six months.
            </p>
          </Callout>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            Prerequisites decide the day. Working install, a repo they know, a real task, and{" "}
            <code>jq</code>. Chase the non-responders before class, not during it.
          </>,
          <>
            Never run all twelve. Half day: 1, 2, 3, 5. Full day: 1&ndash;8. Labs 9&ndash;12 are a
            separate audience.
          </>,
          <>
            Every lab has a success criterion the learner can check alone. That is what makes it
            scale past eight people.
          </>,
          <>
            The two labs that change how people think are 4 (break the description, watch a skill go
            silent) and 6 (<code>exit 2</code> blocks, <code>exit 1</code> does not).
          </>,
          <>
            Lab 12 must end in a merged PR and a cold clone by someone outside the group. Config
            nobody else has run is not config.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Best practices",
            href: "https://code.claude.com/docs/en/best-practices",
            note: "explore/plan/code/verify, the vague-vs-specific prompt table, the failure patterns and the over-correction warning",
          },
          {
            title: "Claude Code docs — Hooks",
            href: "https://code.claude.com/docs/en/hooks",
            note: "exit-code contract, stdout/stderr routing, matcher semantics, environment variables — labs 5 and 6",
          },
          {
            title: "Claude Code docs — Hooks guide",
            href: "https://code.claude.com/docs/en/hooks-guide",
            note: "the auto-format one-liner and the protect-files.sh guard the labs are built from",
          },
          {
            title: "Claude Code docs — Subagents",
            href: "https://code.claude.com/docs/en/sub-agents",
            note: "frontmatter reference, the quickstart pattern, and the two tool filters used in lab 8",
          },
          {
            title: "Claude Code docs — Tools reference",
            href: "https://code.claude.com/docs/en/tools-reference",
            note: "the exact tool-name strings for tools:, permission rules and hook matchers",
          },
          {
            title: "Claude Code docs — Skills",
            href: "https://code.claude.com/docs/en/skills",
            note: "frontmatter, the listing budget, live change detection and the triggering troubleshooter behind lab 4",
          },
          {
            title: "Claude Code docs — How Claude remembers your project",
            href: "https://code.claude.com/docs/en/memory",
            note: "CLAUDE.md hierarchy, load order, /init behavior and the context-not-configuration framing",
          },
          {
            title: "Claude Code docs — Connect to MCP servers",
            href: "https://code.claude.com/docs/en/mcp-quickstart",
            note: "the exact add/verify/use/remove flow, scope table and troubleshooting used in lab 9",
          },
          {
            title: "Claude Code docs — MCP reference",
            href: "https://code.claude.com/docs/en/mcp",
            note: "the -- separator rule, .mcp.json shape and project-server approval",
          },
          {
            title: "Claude Code docs — CLI reference",
            href: "https://code.claude.com/docs/en/cli-reference",
            note: "-p, --output-format, --allowedTools, --permission-mode, --plugin-dir, --debug-file",
          },
          {
            title: "Claude Code docs — Create plugins",
            href: "https://code.claude.com/docs/en/plugins",
            note: "the plugin quickstart, directory rules and the hooks.json migration in lab 11",
          },
          {
            title: "Claude Code docs — Plugin marketplaces",
            href: "https://code.claude.com/docs/en/plugin-marketplaces",
            note: "marketplace.json schema and the local-directory install flow",
          },
          {
            title: "Claude Code docs — Settings",
            href: "https://code.claude.com/docs/en/settings",
            note: "settings precedence, permission rule syntax and enabledMcpjsonServers for lab 12",
          },
          {
            title: "Claude Code docs — Debug your config",
            href: "https://code.claude.com/docs/en/debug-your-config",
            note: "the ~/.claude.json versus ~/.claude/settings.json trap, and subdirectory CLAUDE.md loading",
          },
        ]}
      />

      <PageNav href="/labs" />
    </>
  );
}
