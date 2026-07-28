import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader,
  Section,
  SubHeading,
  Prose,
  Callout,
  Table,
  Card,
  Grid,
  Quote,
  Checklist,
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock } from "@/components/CodeBlock";
import { HookLifecycle } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Hooks",
  description:
    "Shell commands the runtime executes on lifecycle events: the settings.json schema, the stdin/exit-code contract, and seven recipes a team can deploy today.",
};

/* -------------------------------------------------------------------------- */
/* Schema samples                                                              */
/* -------------------------------------------------------------------------- */

const SKELETON = `{
  "hooks": {
    "PreToolUse": [                 // 1. the hook EVENT — a lifecycle point
      {
        "matcher": "Edit|Write",    // 2. the MATCHER GROUP — when it fires
        "hooks": [                  // 3. the HANDLERS — what actually runs
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/protect-files.sh",
            "args": [],
            "timeout": 30
          }
        ]
      }
    ]
  },
  "disableAllHooks": false
}`;

const FULL_SETTINGS = `{
  "hooks": {
    "SessionStart": [
      {
        "matcher": "startup|resume|fork",
        "hooks": [
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/session-context.sh",
            "args": [],
            "timeout": 15,
            "statusMessage": "Loading branch + ticket context..."
          }
        ]
      },
      {
        "matcher": "compact",
        "hooks": [
          {
            "type": "command",
            "command": "echo 'Reminder: this repo uses bun, not npm.'"
          }
        ]
      }
    ],

    "UserPromptSubmit": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/inject-git-context.sh",
            "args": [],
            "timeout": 10
          }
        ]
      }
    ],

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
      },
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "jq -r .tool_input.command >> ~/.claude/bash.log"
          },
          {
            "type": "command",
            "if": "Bash(rm *)",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/block-rm.sh",
            "args": []
          }
        ]
      }
    ],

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
          },
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/run-tests.sh",
            "args": [],
            "async": true,
            "timeout": 300
          }
        ]
      }
    ],

    "Notification": [
      {
        "matcher": "permission_prompt|idle_prompt",
        "hooks": [
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/notify.sh",
            "args": []
          }
        ]
      }
    ],

    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/lint-gate.sh",
            "args": [],
            "timeout": 120
          }
        ]
      }
    ],

    "SessionEnd": [
      {
        "matcher": "clear",
        "hooks": [{ "type": "command", "command": "rm -f /tmp/claude-scratch-*.txt" }]
      }
    ]
  },

  "disableAllHooks": false
}`;

const EXEC_FORM = `{
  "type": "command",
  "command": "node",
  "args": ["\${CLAUDE_PLUGIN_ROOT}/scripts/format.js", "--fix"]
}`;

const SHELL_FORM = `{
  "type": "command",
  "command": "node \\"\${CLAUDE_PLUGIN_ROOT}\\"/scripts/format.js --fix"
}`;

const IF_FIELD = `{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "if": "Bash(git commit *)",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/commit-convention.sh",
            "args": []
          }
        ]
      }
    ]
  }
}`;

const HTTP_HOOK = `{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "http",
            "url": "http://localhost:8080/hooks/pre-tool-use",
            "timeout": 30,
            "headers": {
              "Authorization": "Bearer $MY_TOKEN"
            },
            "allowedEnvVars": ["MY_TOKEN"]
          }
        ]
      }
    ]
  }
}`;

const PROMPT_HOOK = `{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          {
            "type": "prompt",
            "prompt": "You are evaluating whether Claude should stop working. Context: $ARGUMENTS\\n\\nRespond with JSON: {\\"ok\\": true} to allow stopping, or {\\"ok\\": false, \\"reason\\": \\"your explanation\\"} to continue working.",
            "timeout": 30
          }
        ]
      }
    ]
  }
}`;

/* -------------------------------------------------------------------------- */
/* I/O contract                                                                */
/* -------------------------------------------------------------------------- */

const STDIN_PRETOOLUSE = `{
  "session_id": "abc123",
  "prompt_id": "550e8400-e29b-41d4-a716-446655440000",
  "transcript_path": "/home/user/.claude/projects/.../transcript.jsonl",
  "cwd": "/home/user/my-project",
  "permission_mode": "default",
  "hook_event_name": "PreToolUse",
  "tool_name": "Bash",
  "tool_input": {
    "command": "npm test",
    "description": "Run test suite",
    "timeout": 120000,
    "run_in_background": false
  },
  "tool_use_id": "toolu_01ABC123..."
}`;

const DECISION_PRETOOLUSE = `{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "deny",
    "permissionDecisionReason": "Lockfiles are regenerated by the package manager, not edited."
  }
}`;

const DECISION_STOP = `{ "decision": "block", "reason": "Type errors remain in src/auth.ts. Fix them before finishing." }`;

const DECISION_CONTEXT = `{
  "hookSpecificOutput": {
    "hookEventName": "UserPromptSubmit",
    "additionalContext": "Current branch: release-42. Deploy freeze until Friday."
  }
}`;

/* -------------------------------------------------------------------------- */
/* Recipes                                                                     */
/* -------------------------------------------------------------------------- */

const R_FORMAT_ONELINER = `{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "jq -r '.tool_input.file_path' | xargs npx prettier --write"
          }
        ]
      }
    ]
  }
}`;

const R_FORMAT_SCRIPT = `#!/usr/bin/env bash
# .claude/hooks/format.sh — PostToolUse on Edit|Write
set -uo pipefail

INPUT=$(cat)
FILE_PATH=$(printf '%s' "$INPUT" | jq -r '.tool_input.file_path // empty')

[ -z "$FILE_PATH" ] && exit 0
[ -f "$FILE_PATH" ] || exit 0

# No-op silently when the formatter isn't installed on this machine.
format() { command -v "$1" >/dev/null 2>&1 && "$@" >/dev/null 2>&1; }

case "$FILE_PATH" in
  *.ts|*.tsx|*.js|*.jsx|*.json|*.css|*.md|*.yaml|*.yml)
      format npx --no-install prettier --write "$FILE_PATH" ;;
  *.py)
      format ruff format "$FILE_PATH" || format black --quiet "$FILE_PATH" ;;
  *.go)  format gofmt -w "$FILE_PATH" ;;
  *.rs)  format rustfmt --edition 2021 "$FILE_PATH" ;;
  *.sh)  format shfmt -w "$FILE_PATH" ;;
  *) exit 0 ;;
esac

# Always exit 0: a formatting failure must never block Claude.
exit 0`;

const R_PROTECT = `#!/bin/bash
# .claude/hooks/protect-files.sh — PreToolUse on Edit|Write

INPUT=$(cat)
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty')

PROTECTED_PATTERNS=(".env" "package-lock.json" ".git/")

for pattern in "\${PROTECTED_PATTERNS[@]}"; do
  if [[ "$FILE_PATH" == *"$pattern"* ]]; then
    echo "Blocked: $FILE_PATH matches protected pattern '$pattern'" >&2
    exit 2
  fi
done

exit 0`;

const R_PROTECT_JSON = `{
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

const R_TESTS = `#!/bin/bash
# .claude/hooks/run-tests.sh — PostToolUse on Write|Edit, async

INPUT=$(cat)
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty')

# Only run tests for source files
if [[ "$FILE_PATH" != *.ts && "$FILE_PATH" != *.js ]]; then
  exit 0
fi

RESULT=$(npm test 2>&1)
EXIT_CODE=$?

if [ $EXIT_CODE -eq 0 ]; then
  MSG="Tests passed after editing $FILE_PATH"
else
  MSG="Tests failed after editing $FILE_PATH: $RESULT"
fi

jq -nc --arg msg "$MSG" \\
  '{hookSpecificOutput: {hookEventName: "PostToolUse", additionalContext: $msg}}'`;

const R_TESTS_JSON = `{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/run-tests.sh",
            "args": [],
            "async": true,
            "timeout": 300
          }
        ]
      }
    ]
  }
}`;

const R_GIT_CONTEXT = `#!/usr/bin/env bash
# .claude/hooks/inject-git-context.sh — UserPromptSubmit (30s default timeout)
set -uo pipefail
cd "\${CLAUDE_PROJECT_DIR:-$PWD}" || exit 0

BRANCH=$(git branch --show-current 2>/dev/null) || exit 0
[ -z "$BRANCH" ] && exit 0

# Pull a ticket id out of branch names like feat/PROJ-1234-add-oauth
TICKET=$(printf '%s' "$BRANCH" | grep -oE '[A-Z]{2,10}-[0-9]+' | head -1 || true)
DIRTY=$(git status --porcelain 2>/dev/null | head -12 | sed 's/^/  /')

CTX="Current git branch: \${BRANCH}."
[ -n "$TICKET" ] && CTX="\${CTX}
Associated ticket: \${TICKET}. Commit subjects in this repo start with '\${TICKET}: '."
[ -n "$DIRTY" ] && CTX="\${CTX}
Uncommitted changes:
\${DIRTY}"

jq -nc --arg c "$CTX" \\
  '{hookSpecificOutput: {hookEventName: "UserPromptSubmit", additionalContext: $c}}'
exit 0`;

const R_BASH_GUARD = `#!/usr/bin/env bash
# .claude/hooks/bash-guardrail.sh — PreToolUse, matcher "Bash"
set -uo pipefail
CMD=$(jq -r '.tool_input.command // empty')
[ -z "$CMD" ] && exit 0

emit() {  # $1 = allow|deny|ask   $2 = reason
  jq -nc --arg d "$1" --arg r "$2" '{
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: $d,
      permissionDecisionReason: $r
    }
  }'
  exit 0
}

# Hard denials
grep -Eq 'git\\s+push\\b.*(--force\\b|(^|\\s)-f(\\s|$))' <<<"$CMD" \\
  && ! grep -q -- '--force-with-lease' <<<"$CMD" \\
  && emit deny "Force push without --force-with-lease is blocked."
grep -Eq 'git\\s+(reset\\s+--hard|clean\\s+-[a-zA-Z]*f)' <<<"$CMD" \\
  && emit deny "Destructive git command blocked. Stash or commit first."
grep -Eq '\\bcurl\\b.*\\|\\s*(sudo\\s+)?(ba)?sh\\b' <<<"$CMD" \\
  && emit deny "Piping a network download into a shell is blocked."

# Escalate to a human rather than deny outright
grep -Eq '\\b(terraform\\s+apply|kubectl\\s+delete|aws\\s+s3\\s+rb)\\b' <<<"$CMD" \\
  && emit ask "Infrastructure-affecting command. Confirm before running."

exit 0`;

const R_LINT_GATE = `#!/usr/bin/env bash
# .claude/hooks/lint-gate.sh — Stop hook, runs once per turn
set -uo pipefail
INPUT=$(cat)

# MANDATORY: bail out if we already caused a continuation, or we loop to the cap.
if [ "$(printf '%s' "$INPUT" | jq -r '.stop_hook_active')" = "true" ]; then
  exit 0
fi

CHANGED=$( { git diff --name-only --diff-filter=ACM HEAD;
             git ls-files --others --exclude-standard; } 2>/dev/null)
[ -z "$CHANGED" ] && exit 0

TS_FILES=$(printf '%s\\n' "$CHANGED" | grep -E '\\.(ts|tsx|js|jsx)$' || true)
[ -z "$TS_FILES" ] && exit 0

OUT=$(printf '%s\\n' "$TS_FILES" | xargs npx --no-install eslint --max-warnings=0 2>&1) && exit 0

jq -nc --arg r "ESLint failed on changed files. Fix these before finishing:
$OUT" '{decision: "block", reason: $r}'
exit 0`;

const R_NOTIFY_MAC = `{
  "hooks": {
    "Notification": [
      {
        "matcher": "",
        "hooks": [
          {
            "type": "command",
            "command": "osascript -e 'display notification \\"Claude Code needs your attention\\" with title \\"Claude Code\\"'"
          }
        ]
      }
    ]
  }
}`;

const R_NOTIFY_PORTABLE = `#!/bin/bash
# .claude/hooks/notify.sh — Notification hook, works in tmux and over ssh
input=$(cat)
title="Claude Code"
body=$(jq -r '.message // "Needs your attention"' <<<"$input")
seq=$(printf '\\033]777;notify;%s;%s\\007' "$title" "$body")
jq -nc --arg seq "$seq" '{terminalSequence: $seq}'`;

/* -------------------------------------------------------------------------- */
/* Debugging                                                                   */
/* -------------------------------------------------------------------------- */

const DEBUG_LOOP = `# Terminal 1 — run Claude Code with the debug log at a path you choose
claude --debug-file /tmp/claude.log

# Terminal 2 — watch hook matching, exit codes, stdout and stderr scroll by
tail -f /tmp/claude.log

# Even more detail: matcher counts and query matching
CLAUDE_CODE_DEBUG_LOG_LEVEL=verbose claude --debug-file /tmp/claude.log`;

const TEST_WITHOUT_CLAUDE = `# The whole contract is stdin JSON in, exit code + stdout out.
# So you can drive any hook from a shell, with no Claude Code running.

echo '{"tool_name":"Bash","tool_input":{"command":"git push --force"}}' \\
  | .claude/hooks/bash-guardrail.sh
echo $?   # 0 with decision JSON on stdout, or 2 for a stderr block

echo '{"hook_event_name":"PostToolUse","tool_name":"Write","tool_input":{"file_path":"/tmp/x.ts"}}' \\
  | .claude/hooks/format.sh

echo '{"hook_event_name":"Stop","stop_hook_active":false}' \\
  | .claude/hooks/lint-gate.sh`;

const PROFILE_TRAP = `# ~/.zshrc or ~/.bashrc — guard every unconditional echo
if [[ $- == *i* ]]; then
  echo "Shell ready on arm64"
fi`;

const PORTABILITY_GUARD = `# First line of any hook you commit to a shared repo:
command -v jq >/dev/null 2>&1 || exit 0`;

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Build the primitives"
        title="Hooks"
        minutes={30}
        accent="hook"
        tags={["settings.json", "PreToolUse", "exit 2"]}
        lede={
          <>
            Every other primitive asks the model nicely. A hook is a shell command the runtime runs
            on a lifecycle event, whether or not Claude agrees, whether or not it remembered, whether
            or not the instruction survived compaction. If you need a guarantee out of a
            non-deterministic system, this is the only place you get one.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="why" title="Why hooks exist">
          <Prose>
            <p>
              Put &ldquo;always run the formatter after editing&rdquo; in CLAUDE.md and it happens
              most of the time. Most of the time is the worst possible outcome: you get inconsistent
              results plus the belief that it is handled. Nobody notices until a reviewer asks why
              half the diff is whitespace.
            </p>
            <p>
              A hook removes the model from the decision. Claude Code fires the event, your script
              runs, its exit code decides what happens next. There is no prompt to ignore and no
              context window for the instruction to fall out of.
            </p>
          </Prose>

          <Table
            head={["Concern", "CLAUDE.md or prompt instruction", "Hook"]}
            rows={[
              [
                <>Guarantee</>,
                <>Probabilistic. May be skipped, forgotten after compaction, or argued around</>,
                <>Deterministic. The runtime executes it</>,
              ],
              [
                <>Context cost</>,
                <>Occupies context on every turn</>,
                <>Zero until it fires; only its output enters context</>,
              ],
              [
                <>Enforcement</>,
                <>The model can rationalize past it</>,
                <>
                  <code>PreToolUse</code> fires before any permission-mode check, in every mode
                </>,
              ],
              [
                <>Auditability</>,
                <>None</>,
                <>Exit codes, the debug log, and whatever your script writes</>,
              ],
            ]}
          />

          <Quote
            author="Claude Code docs"
            role="Hooks guide — hooks and permission modes"
            href="https://code.claude.com/docs/en/hooks-guide"
          >
            A hook that returns permissionDecision: &ldquo;deny&rdquo; blocks the tool even in
            bypassPermissions mode or with --dangerously-skip-permissions. […] The reverse is not
            true: a hook returning &ldquo;allow&rdquo; doesn&rsquo;t bypass deny rules from settings.
          </Quote>

          <Prose>
            <p>
              That asymmetry is the sentence to put on a slide: <strong>hooks can only tighten,
              never loosen.</strong> It is why a security team can ship hooks that an engineer cannot
              turn off by switching permission modes, and why an over-permissive hook is a smaller
              risk than it first appears.
            </p>
          </Prose>

          <SubHeading>When not to reach for a hook</SubHeading>
          <Prose>
            <ul>
              <li>
                <strong>Static conventions.</strong> The docs are direct about this: for instructions
                that never change, prefer CLAUDE.md, because it loads without running a script.
              </li>
              <li>
                <strong>Hard allow/deny policy on arguments.</strong> Use the permission system. A
                regex over a shell string is defeatable; <code>permissions.deny</code> is a real
                boundary.
              </li>
              <li>
                <strong>Anything needing judgment.</strong> Possible with a <code>prompt</code> or{" "}
                <code>agent</code> handler, but you are paying a model call per event.
              </li>
            </ul>
            <p>
              The wider comparison, including where hooks sit against skills and subagents, lives on{" "}
              <Link href="/foundations/choosing">Which primitive do I use?</Link>
            </p>
          </Prose>
        </Section>

        <Section
          id="corrections"
          title="Three things most hook material gets wrong"
          kicker="READ THIS BEFORE COPYING A BLOG POST"
        >
          <Prose>
            <p>
              Hooks moved fast, and a lot of what is published about them describes 2025. Three
              corrections, in ascending order of how much damage they cause.
            </p>
          </Prose>

          <SubHeading>1. There are not nine events. There are about thirty.</SubHeading>
          <Prose>
            <p>
              The familiar list &mdash; <code>PreToolUse</code>, <code>PostToolUse</code>,{" "}
              <code>UserPromptSubmit</code>, <code>Notification</code>, <code>Stop</code>,{" "}
              <code>SubagentStop</code>, <code>SessionStart</code>, <code>SessionEnd</code>,{" "}
              <code>PreCompact</code> &mdash; is a subset. The current documented set adds{" "}
              <code>Setup</code>, <code>UserPromptExpansion</code>, <code>PermissionRequest</code>,{" "}
              <code>PermissionDenied</code>, <code>PostToolUseFailure</code>,{" "}
              <code>PostToolBatch</code>, <code>MessageDisplay</code>, <code>SubagentStart</code>,{" "}
              <code>TaskCreated</code>, <code>TaskCompleted</code>, <code>StopFailure</code>,{" "}
              <code>TeammateIdle</code>, <code>InstructionsLoaded</code>, <code>ConfigChange</code>,{" "}
              <code>CwdChanged</code>, <code>FileChanged</code>, <code>WorktreeCreate</code>,{" "}
              <code>WorktreeRemove</code>, <code>PostCompact</code>, <code>Elicitation</code> and{" "}
              <code>ElicitationResult</code>.
            </p>
            <p>
              Nobody learns thirty events. Learn the three cadences below, then look up the specific
              event the day you need it.
            </p>
          </Prose>

          <SubHeading>2. Hook config hot-reloads. It is not frozen at startup.</SubHeading>
          <Prose>
            <p>
              Older guidance said hook changes were snapshotted at launch for safety, so a
              mid-session edit could not inject a hook. That is obsolete. Claude Code watches your
              settings files and reloads them when they change, and the settings docs name{" "}
              <code>hooks</code> explicitly alongside <code>permissions</code> and credential
              helpers.
            </p>
            <p>
              The safety mechanism moved: <code>ConfigChange</code> is itself a hook event and can
              block a configuration change from taking effect, and enterprises get{" "}
              <code>allowManagedHooksOnly</code> and <code>strictPluginOnlyCustomization</code>. In
              practice this makes iterating on a hook pleasant &mdash; edit, save, try again in the
              same session. If the watcher misses a change, restarting is still the documented
              fallback, and invalid JSON (a trailing comma, a comment) is the usual culprit.
            </p>
          </Prose>

          <SubHeading>3. Only exit code 2 blocks. Exit 1 does nothing.</SubHeading>

          <Callout variant="danger" title="This is the single most common bug in community hooks">
            <p>
              From the docs: <em>&ldquo;For most hook events, only exit code 2 blocks the action.
              Claude Code treats exit code 1 as a non-blocking error and proceeds with the action,
              even though 1 is the conventional Unix failure code. If your hook is meant to enforce a
              policy, use exit 2.&rdquo;</em>
            </p>
            <p>
              A TDD guard that ends in <code>exit 1</code> prints an error into the transcript and
              then lets the edit through. It looks like it is working. It is not. The one exception
              is <code>WorktreeCreate</code>, where any non-zero exit aborts worktree creation.
            </p>
          </Callout>

          <Prose>
            <p>
              The corollary bites just as often: <strong>exit 2 discards your stdout.</strong> If you
              print decision JSON and then exit 2, the JSON is ignored and stderr becomes the block
              reason. Pick one signaling style per hook &mdash; exit codes alone, or exit 0 with JSON
              on stdout &mdash; and never mix them.
            </p>
          </Prose>
        </Section>

        <Section id="schema" title="The schema: event, matcher group, handler">
          <Prose>
            <p>
              Every hook config is three levels of nesting, and the docs give each level a name worth
              adopting in conversation. You choose a <strong>hook event</strong>, add a{" "}
              <strong>matcher group</strong> that filters when it fires, and define one or more{" "}
              <strong>hook handlers</strong> that run when it matches.
            </p>
          </Prose>

          <CodeBlock
            lang="jsonc"
            code={SKELETON}
            filename=".claude/settings.json"
            caption="The inner key is also called hooks, which is the single most confusing thing about the format. Outer hooks = the map of events. Inner hooks = the list of handlers."
          />

          <Prose>
            <p>
              Note <code>&quot;args&quot;: []</code>. An empty array is not decoration &mdash; it
              switches the handler from shell form to exec form, which is what you want for any
              script path. More on that below.
            </p>
          </Prose>

          <SubHeading>A complete settings.json</SubHeading>
          <Prose>
            <p>
              Here is a realistic file with every field name taken from the official tables. Drop it
              at a project root and delete the events you do not want. It is more than any single
              team should start with; treat it as a menu.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={FULL_SETTINGS}
            filename=".claude/settings.json"
            caption="Two handlers under one matcher group run in parallel — the formatter and the async test runner both fire on every Edit."
          />

          <SubHeading>Where hooks can live</SubHeading>

          <Table
            head={["Location", "Scope", "Shareable"]}
            rows={[
              [<><code>~/.claude/settings.json</code></>, <>All your projects</>, <>No, local to your machine</>],
              [<><code>.claude/settings.json</code></>, <>Single project</>, <>Yes, commit it</>],
              [
                <><code>.claude/settings.local.json</code></>,
                <>Single project</>,
                <>No, gitignored when Claude Code creates it</>,
              ],
              [<>Managed policy settings</>, <>Organization-wide</>, <>Yes, admin-controlled</>],
              [
                <>Plugin <code>hooks/hooks.json</code></>,
                <>When the plugin is enabled</>,
                <>Yes, bundled with the plugin</>,
              ],
              [
                <>Skill or agent frontmatter</>,
                <>While that component is active</>,
                <>Yes, defined in the component file</>,
              ],
            ]}
            caption="Precedence, highest first: managed settings, then --settings CLI args, then .claude/settings.local.json, then .claude/settings.json, then ~/.claude/settings.json."
            dense
          />

          <Prose>
            <p>
              Two operational notes. Managed settings cannot be overridden by any other level,
              including command line arguments &mdash; that is the whole point of them. And{" "}
              <code>disableAllHooks: true</code> is a kill switch, but one set in user or project
              settings cannot disable hooks configured through managed policy; only{" "}
              <code>disableAllHooks</code> at the managed level does that. There is no way to disable
              an individual hook while keeping it in the configuration.
            </p>
            <p>
              Run <code>/hooks</code> to see what is actually loaded. It is a read-only browser that
              labels every hook by source: <code>User</code>, <code>Project</code>,{" "}
              <code>Local</code>, <code>Plugin</code>, <code>Session</code>, or{" "}
              <code>Built-in</code>. When a hook mysteriously does not fire, this is the first thing
              to check and it takes two seconds.
            </p>
          </Prose>

          <Callout variant="note" title="When several hooks match the same event">
            <p>
              All matching hooks run in parallel and every one runs to completion before results are
              merged. One hook returning <code>deny</code> does not stop its siblings from executing,
              so do not rely on a deny to suppress another hook&rsquo;s side effects. For{" "}
              <code>PreToolUse</code> permission decisions the most restrictive answer wins, in the
              order <code>deny</code>, <code>defer</code>, <code>ask</code>, <code>allow</code>, and{" "}
              <code>additionalContext</code> from every hook is kept and passed to Claude together.
            </p>
          </Callout>
        </Section>

        <Section id="handlers" title="Handlers: five types, two execution forms">
          <Prose>
            <p>
              &ldquo;Hooks are shell commands&rdquo; is the short version and it covers ninety
              percent of real usage. The full definition is broader: shell commands, HTTP endpoints,
              or LLM prompts.
            </p>
          </Prose>

          <Table
            head={["type", "What it does", "Notes"]}
            rows={[
              [
                <><code>&quot;command&quot;</code></>,
                <>Runs a shell command. JSON on stdin, results via exit code and stdout</>,
                <>The default choice. The only type that supports <code>async</code></>,
              ],
              [
                <><code>&quot;http&quot;</code></>,
                <>POSTs the event JSON to a URL; results come back in the response body</>,
                <>Cannot block via status code &mdash; return 2xx with decision JSON</>,
              ],
              [
                <><code>&quot;mcp_tool&quot;</code></>,
                <>Calls a tool on an already-connected MCP server</>,
                <>Never triggers a connection or OAuth flow; the server must already be up</>,
              ],
              [
                <><code>&quot;prompt&quot;</code></>,
                <>Single-turn LLM evaluation returning <code>{"{ok, reason}"}</code></>,
                <>Defaults to a fast model; 30s default timeout</>,
              ],
              [
                <><code>&quot;agent&quot;</code></>,
                <>Spawns a subagent with Read/Grep/Glob, up to 50 turns</>,
                <>Experimental. The docs say prefer command hooks in production</>,
              ],
            ]}
            caption="Not every event accepts every type. SessionStart and Setup accept only command and mcp_tool; the file-watching and lifecycle events accept command, http and mcp_tool but not prompt or agent."
          />

          <SubHeading>Exec form versus shell form</SubHeading>
          <Prose>
            <p>
              This is the most useful operational detail on the page and it is decided by one field.
              A command handler runs in <strong>exec form</strong> when <code>args</code> is set, and{" "}
              <strong>shell form</strong> when it is omitted.
            </p>
          </Prose>

          <Grid cols={2}>
            <Card eyebrow="args present" title="Exec form" accent="hook">
              <p>
                <code>command</code> is resolved as an executable on PATH and spawned directly, with
                each <code>args</code> element passed as one argument. No shell, so no quoting
                problems: apostrophes, <code>$</code> and backticks pass through verbatim. Use it for
                any path.
              </p>
            </Card>
            <Card eyebrow="args absent" title="Shell form" accent="hook">
              <p>
                The string goes to a shell &mdash; <code>sh -c</code> on macOS and Linux, Git Bash on
                Windows, PowerShell if Git Bash is missing. Use it when you genuinely need pipes or{" "}
                <code>&amp;&amp;</code>, which is why the <code>jq | xargs</code> one-liners work.
              </p>
            </Card>
          </Grid>

          <CodeBlock lang="json" code={EXEC_FORM} tone="good" label="Exec form" copy={false} />
          <CodeBlock lang="json" code={SHELL_FORM} label="Shell form" copy={false} />

          <Callout variant="warn" title="Windows: .cmd shims are not executables">
            <p>
              In exec form, <code>command</code> must resolve to a real executable. The{" "}
              <code>.cmd</code> and <code>.bat</code> shims that npm, npx and eslint install in{" "}
              <code>node_modules/.bin</code> cannot be spawned without a shell. Invoke the underlying
              script with <code>node</code> directly, or use shell form for those.
            </p>
          </Callout>

          <SubHeading>The if field</SubHeading>
          <Prose>
            <p>
              <code>if</code> takes exactly one permission rule and filters whether the handler runs
              at all, so you avoid spawning a process for every Bash call when you only care about{" "}
              <code>git commit</code>.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={IF_FIELD}
            filename=".claude/settings.json"
            caption="One rule only. There is no &&, || or list syntax — define a separate handler for each condition."
          />

          <Callout variant="warn" title="if is best-effort, and it fails open">
            <p>
              The matching is smarter than a substring test &mdash; leading <code>VAR=value</code>{" "}
              assignments are stripped, each subcommand of <code>a &amp;&amp; b</code> is checked,
              and commands inside <code>$()</code> and backticks are checked too. But a pattern more
              specific than a bare command name, like <code>Bash(git push *)</code>, runs the hook
              anyway whenever the command contains <code>$()</code>, backticks or a variable. And
              when the command cannot be parsed at all, the filter runs your hook regardless.
            </p>
            <p>
              So <code>if</code> is an optimization, not a gate. Your script must re-check the
              command itself, and a hard allow/deny belongs in the permission system.
            </p>
          </Callout>

          <SubHeading>HTTP and prompt handlers</SubHeading>
          <Prose>
            <p>
              An HTTP handler is how you centralize policy across a fleet without shipping scripts to
              laptops. Note <code>allowedEnvVars</code>: env-var interpolation in headers does not
              work at all unless the variable is listed there.
            </p>
          </Prose>

          <CodeBlock lang="json" code={HTTP_HOOK} filename=".claude/settings.json" />

          <Prose>
            <p>
              A prompt handler asks a fast model a yes/no question about the hook input. It returns{" "}
              <code>{'{ "ok": true }'}</code> or <code>{'{ "ok": false, "reason": "..." }'}</code>.
              Use it when the hook input alone is enough to decide; use an agent handler when you
              need to check the actual state of the codebase. Both cost a model call on every fire,
              which is why they belong on <code>Stop</code> far more often than on{" "}
              <code>PreToolUse</code>.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={PROMPT_HOOK}
            filename=".claude/settings.json"
            caption="$ARGUMENTS is replaced with the hook input JSON. If you omit it, the input is appended to the prompt instead."
          />
        </Section>

        <Section id="lifecycle" title="The events, by cadence">
          <Prose>
            <p>
              Do not teach the event table. Teach the rhythm: something happens once per session,
              something happens once per turn, and something happens on every tool call. Almost every
              hook a team actually ships lives at one of those three tempos.
            </p>
          </Prose>

          <HookLifecycle />

          <Prose>
            <p>
              The rest of the events are for when you already know what you want. A few worth
              knowing exist: <code>PermissionRequest</code> fires when a permission dialog appears
              (but not in non-interactive <code>-p</code> mode &mdash; use <code>PreToolUse</code>{" "}
              there), <code>SubagentStart</code> and <code>SubagentStop</code> let you match on agent
              type, <code>FileChanged</code> watches paths you registered from a{" "}
              <code>SessionStart</code> hook, and <code>PreCompact</code> can block compaction
              outright.
            </p>
          </Prose>

          <SubHeading>What each event&rsquo;s matcher filters</SubHeading>
          <Prose>
            <p>
              The matcher does not always mean &ldquo;tool name.&rdquo; That is the source of a lot
              of hooks that silently never fire.
            </p>
          </Prose>

          <Table
            head={["Event", "The matcher filters", "Example values"]}
            rows={[
              [
                <>
                  <code>PreToolUse</code>, <code>PostToolUse</code>, <code>PermissionRequest</code>
                </>,
                <>Tool name</>,
                <>
                  <code>Bash</code>, <code>Edit|Write</code>, <code>mcp__.*</code>
                </>,
              ],
              [
                <><code>SessionStart</code></>,
                <>How the session started</>,
                <>
                  <code>startup</code>, <code>resume</code>, <code>clear</code>,{" "}
                  <code>compact</code>, <code>fork</code>
                </>,
              ],
              [
                <><code>SessionEnd</code></>,
                <>Why it ended</>,
                <>
                  <code>clear</code>, <code>resume</code>, <code>logout</code>,{" "}
                  <code>prompt_input_exit</code>, <code>other</code>
                </>,
              ],
              [
                <><code>Notification</code></>,
                <>Notification type</>,
                <>
                  <code>permission_prompt</code>, <code>idle_prompt</code>,{" "}
                  <code>agent_completed</code>
                </>,
              ],
              [
                <>
                  <code>SubagentStart</code>, <code>SubagentStop</code>
                </>,
                <>Agent type</>,
                <>
                  <code>Explore</code>, <code>Plan</code>, your custom agent names
                </>,
              ],
              [
                <>
                  <code>PreCompact</code>, <code>PostCompact</code>
                </>,
                <>What triggered compaction</>,
                <>
                  <code>manual</code>, <code>auto</code>
                </>,
              ],
              [
                <><code>FileChanged</code></>,
                <>Literal filenames to watch</>,
                <>
                  <code>.envrc|.env</code>
                </>,
              ],
              [
                <>
                  <code>UserPromptSubmit</code>, <code>Stop</code>, <code>PostToolBatch</code>,{" "}
                  <code>WorktreeCreate</code>
                </>,
                <>No matcher support</>,
                <>A matcher here is silently ignored</>,
              ],
            ]}
            dense
          />

          <SubHeading>Matcher syntax has three modes, and the third surprises people</SubHeading>
          <Prose>
            <ul>
              <li>
                <code>&quot;*&quot;</code>, <code>&quot;&quot;</code>, or omitted matches
                everything.
              </li>
              <li>
                A value containing only letters, digits, <code>_</code>, <code>-</code>, spaces,{" "}
                <code>,</code> and <code>|</code> is compared as an <strong>exact string</strong>, or
                a list of exact strings. <code>Edit|Write</code> and <code>Edit, Write</code> both
                match either tool.
              </li>
              <li>
                Anything else is treated as a <strong>JavaScript regular expression, unanchored</strong>.
                It is tested with <code>RegExp.prototype.test</code>, which succeeds on a match
                anywhere in the value.
              </li>
            </ul>
          </Prose>

          <Callout variant="warn" title="Two matcher bugs you will hit">
            <p>
              <code>Edit.*</code> matches both <code>Edit</code> and <code>NotebookEdit</code>,
              because the regex is unanchored. Write <code>^Edit$</code> when you mean one tool.
            </p>
            <p>
              And <code>mcp__memory</code> matches nothing at all. It contains only exact-match
              characters, so it is compared as a literal string against tool names like{" "}
              <code>mcp__memory__create_entities</code> and never matches. The <code>.*</code> is
              required: <code>mcp__memory__.*</code>. Matchers are also case-sensitive.
            </p>
          </Callout>

          <Callout variant="note" title="The coverage gap in PreToolUse">
            <p>
              Claude can create and modify files by running shell commands through <code>Bash</code>,
              which no <code>Edit|Write</code> matcher will ever see. Files pulled in with{" "}
              <code>@</code> in a prompt do not produce a tool call either, so a <code>Read</code>{" "}
              hook cannot see them &mdash; that needs a deny rule in permissions. If your hook must
              observe every file change, add a <code>Stop</code> hook that scans the working tree
              once per turn with <code>git status --porcelain</code>.
            </p>
          </Callout>
        </Section>

        <Section id="input" title="The input contract">
          <Prose>
            <p>
              Every hook receives a single JSON object on stdin. A handful of fields are common to
              all events, and each event adds its own.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={STDIN_PRETOOLUSE}
            filename="stdin — PreToolUse on Bash"
            caption="tool_input mirrors the tool's own parameters. For Bash: command, description, timeout in milliseconds, run_in_background. For Write: file_path and content. For Edit: file_path, old_string, new_string, replace_all."
          />

          <Table
            head={["Field", "Present on", "What to know"]}
            rows={[
              [<><code>session_id</code></>, <>All events</>, <>Also exposed as <code>$CLAUDE_CODE_SESSION_ID</code></>],
              [
                <><code>cwd</code></>,
                <>All events</>,
                <>Working directory when the hook is invoked, not necessarily the project root</>,
              ],
              [
                <><code>permission_mode</code></>,
                <>Most events</>,
                <>
                  <code>default</code>, <code>plan</code>, <code>acceptEdits</code>,{" "}
                  <code>auto</code>, <code>dontAsk</code>, <code>bypassPermissions</code>. The mode
                  labeled Manual arrives as <code>default</code>
                </>,
              ],
              [
                <><code>transcript_path</code></>,
                <>All events</>,
                <>
                  Written asynchronously and <strong>may lag</strong>. Do not read it for the current
                  turn
                </>,
              ],
              [
                <><code>tool_name</code>, <code>tool_input</code></>,
                <>Tool events</>,
                <>
                  <code>PostToolUse</code> adds <code>tool_response</code> and{" "}
                  <code>duration_ms</code>
                </>,
              ],
              [
                <><code>prompt</code></>,
                <><code>UserPromptSubmit</code></>,
                <>The raw text you submitted, before Claude sees it</>,
              ],
              [
                <><code>stop_hook_active</code></>,
                <><code>Stop</code>, <code>SubagentStop</code></>,
                <>
                  <strong>Check this first in every Stop hook</strong> or you will loop
                </>,
              ],
              [
                <><code>last_assistant_message</code></>,
                <><code>Stop</code>, <code>SubagentStop</code></>,
                <>Use this instead of parsing the transcript. On <code>StopFailure</code> it holds
                the API error string instead</>,
              ],
              [
                <><code>agent_type</code></>,
                <>Inside subagents</>,
                <>The frontmatter <code>name</code>, not the filename</>,
              ],
            ]}
            dense
          />

          <SubHeading>Environment variables your script can rely on</SubHeading>
          <Prose>
            <ul>
              <li>
                <code>$CLAUDE_PROJECT_DIR</code> &mdash; the project root. Also usable as the{" "}
                <code>{"${CLAUDE_PROJECT_DIR}"}</code> placeholder inside <code>command</code> and
                each <code>args</code> element.
              </li>
              <li>
                <code>$CLAUDE_PLUGIN_ROOT</code> &mdash; a plugin&rsquo;s install directory. It{" "}
                <strong>changes on every plugin update</strong>, so never persist data there; use{" "}
                <code>$CLAUDE_PLUGIN_DATA</code>.
              </li>
              <li>
                <code>$CLAUDE_CODE_SESSION_ID</code>, <code>$CLAUDE_EFFORT</code>,{" "}
                <code>$CLAUDECODE</code>, and <code>$CLAUDE_CODE_REMOTE</code> (which is{" "}
                <code>&quot;true&quot;</code> in cloud sessions and unset locally).
              </li>
              <li>
                There is <strong>no</strong> <code>$CLAUDE_MODEL</code>. Only{" "}
                <code>SessionStart</code> can receive a <code>model</code> field, and even that is
                not guaranteed to be present.
              </li>
            </ul>
          </Prose>
        </Section>

        <Section id="output" title="The output contract">
          <Prose>
            <p>
              Two ways to talk back, and the rule is that you pick one per hook. Either signal with
              exit codes alone, or exit 0 and print JSON on stdout for structured control. Mixing
              them is where the confusing failures come from.
            </p>
          </Prose>

          <Table
            head={["Stream", "Exit 0", "Exit 2", "Any other exit"]}
            rows={[
              [
                <>stdout</>,
                <>
                  Parsed as JSON if it starts with <code>{"{"}</code>, else plain text. Shown to
                  Claude only on <code>UserPromptSubmit</code>, <code>UserPromptExpansion</code> and{" "}
                  <code>SessionStart</code>; elsewhere debug log only
                </>,
                <>Ignored entirely</>,
                <>Ignored</>,
              ],
              [
                <>stderr</>,
                <>Informational, debug log</>,
                <>
                  <strong>Fed to Claude as the block reason</strong>
                </>,
                <>
                  First line shown in the transcript as a hook error; full text to the debug log
                </>,
              ],
              [
                <>Effect</>,
                <>Success</>,
                <>Blocking error, where the event supports blocking</>,
                <>Non-blocking error; execution continues</>,
              ],
            ]}
            caption={
              "Put diagnostics on stderr so they can never corrupt JSON on stdout. The docs use exactly this trick: echo \"...\" >&2."
            }
          />

          <SubHeading>Which events can actually block</SubHeading>

          <Table
            head={["Event", "Blocks on exit 2?", "What happens"]}
            rows={[
              [<><code>PreToolUse</code></>, <>Yes</>, <>Blocks the tool call</>],
              [<><code>PermissionRequest</code></>, <>Yes</>, <>Denies the permission</>],
              [
                <><code>UserPromptSubmit</code></>,
                <>Yes</>,
                <>Blocks prompt processing and erases the prompt</>,
              ],
              [
                <><code>Stop</code>, <code>SubagentStop</code></>,
                <>Yes</>,
                <>Prevents stopping; the conversation continues</>,
              ],
              [<><code>PostToolBatch</code></>, <>Yes</>, <>Stops the loop before the next model call</>],
              [<><code>PreCompact</code></>, <>Yes</>, <>Blocks compaction</>],
              [<><code>ConfigChange</code></>, <>Yes</>, <>Blocks the config change taking effect</>],
              [
                <><code>WorktreeCreate</code></>,
                <>Any non-zero</>,
                <>Worktree creation fails. The one event where exit 1 matters</>,
              ],
              [
                <><code>PostToolUse</code>, <code>PostToolUseFailure</code></>,
                <>No</>,
                <>Shows stderr to Claude; the tool already ran</>,
              ],
              [
                <>
                  <code>SessionStart</code>, <code>SessionEnd</code>, <code>Notification</code>,{" "}
                  <code>SubagentStart</code>
                </>,
                <>No</>,
                <>Shows stderr to the user only. Claude never sees it</>,
              ],
            ]}
            caption="Abbreviated. The full table in the docs covers all thirty events."
            dense
          />

          <SubHeading>Structured control with JSON</SubHeading>
          <Prose>
            <p>
              Exit 0 and print JSON when you want more than block-or-allow: a reason Claude can read,
              an escalation to a human, injected context, or a rewritten tool input. Five fields work
              on every event &mdash; <code>continue</code>, <code>stopReason</code>,{" "}
              <code>suppressOutput</code>, <code>systemMessage</code> and{" "}
              <code>terminalSequence</code> &mdash; and each event adds its own.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={DECISION_PRETOOLUSE}
            filename="stdout — PreToolUse"
            caption='permissionDecision takes "allow", "deny", "ask" or "defer". The reason is shown to Claude on deny, and to the user only on allow and ask.'
          />

          <CodeBlock
            lang="json"
            code={DECISION_STOP}
            filename="stdout — Stop"
            caption="Stop and SubagentStop use a top-level decision, not hookSpecificOutput. reason is required when decision is block."
          />

          <CodeBlock
            lang="json"
            code={DECISION_CONTEXT}
            filename="stdout — UserPromptSubmit"
            caption="additionalContext is wrapped in a system reminder and inserted where the hook fired. It never appears as a chat message."
          />

          <Callout variant="danger" title="Three silent failures worth memorizing">
            <ul>
              <li>
                <code>additionalContext</code> placed at the <strong>top level</strong> of the JSON
                instead of inside <code>hookSpecificOutput</code> is silently ignored. No error, no
                warning, it just does nothing.
              </li>
              <li>
                <code>updatedInput</code> <strong>replaces the entire input object</strong>. Include
                the fields you did not change or they vanish.
              </li>
              <li>
                Hook output strings, <code>additionalContext</code> included, are capped at{" "}
                <strong>10,000 characters</strong>. Longer output is written to a file and replaced
                with a preview and path, which is not what your parser expects.
              </li>
            </ul>
          </Callout>

          <Callout variant="tip" title="Write additionalContext as facts, not orders">
            <p>
              The docs are specific here and it is easy to get wrong. Phrase injected context as
              factual statements &mdash; &ldquo;The deployment target is production&rdquo;,
              &ldquo;This repo uses bun test&rdquo;. Text framed as out-of-band system commands can
              trigger Claude&rsquo;s prompt-injection defenses, which makes it surface the text to
              you instead of acting on it. Your emphatic all-caps instruction is the version most
              likely to be ignored.
            </p>
          </Callout>
        </Section>

        <Section id="recipes" title="Seven recipes to deploy on day one">
          <Prose>
            <p>
              Every recipe below is a complete file plus the settings block that wires it up. They
              assume <code>jq</code> is on PATH, which nearly every hook example in the docs does
              too. Create the directory and make the scripts executable:{" "}
              <code>mkdir -p .claude/hooks &amp;&amp; chmod +x .claude/hooks/*.sh</code>.
            </p>
          </Prose>

          <SubHeading>1. Format on edit</SubHeading>
          <Prose>
            <p>
              <strong>What this buys you:</strong> the formatting argument stops happening, and diffs
              stop containing whitespace noise.
            </p>
            <p>The shortest version needs no script file at all:</p>
          </Prose>

          <CodeBlock
            lang="json"
            code={R_FORMAT_ONELINER}
            filename=".claude/settings.json"
            caption="Shell form, so the pipe works: the hook reads stdin, jq extracts the path, xargs feeds it to prettier."
          />

          <Prose>
            <p>
              The one-liner breaks the moment your repo has Python or Go in it, and it fails loudly
              on machines without prettier. This version routes by extension and no-ops when a
              formatter is missing:
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={R_FORMAT_SCRIPT}
            filename=".claude/hooks/format.sh"
            tone="good"
            label="Recipe 1"
          />

          <Callout variant="warn" title="Format-on-save fights consecutive edits">
            <p>
              A <code>PostToolUse</code> formatter rewrites the file between two edits, and the
              second edit can fail with &ldquo;File content has changed.&rdquo; This was fixed in
              Claude Code, so if you are seeing it, upgrade before you go debugging your hook.
            </p>
          </Callout>

          <SubHeading>2. Protect sensitive paths</SubHeading>
          <Prose>
            <p>
              <strong>What this buys you:</strong> Claude cannot rewrite your lockfile, your{" "}
              <code>.env</code>, or anything inside <code>.git/</code>, in any permission mode.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={R_PROTECT}
            filename=".claude/hooks/protect-files.sh"
            tone="good"
            label="Recipe 2"
            caption="Exit 2 with the reason on stderr. Claude sees the message and can explain the refusal instead of retrying blindly."
          />

          <CodeBlock lang="json" code={R_PROTECT_JSON} filename=".claude/settings.json" />

          <Prose>
            <p>
              Add a <code>*..*</code> case if you want path-traversal defense. And remember the
              coverage gap: this sees <code>Edit</code> and <code>Write</code>, not files Claude
              writes through <code>Bash</code> and not files inlined with <code>@</code>. For those,
              a <code>deny</code> rule in <code>permissions</code> is the real boundary.
            </p>
          </Prose>

          <SubHeading>3. Run tests after a change, without blocking</SubHeading>
          <Prose>
            <p>
              <strong>What this buys you:</strong> Claude finds out it broke a test on its own,
              during the same turn, instead of you finding out in CI.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={R_TESTS}
            filename=".claude/hooks/run-tests.sh"
            tone="good"
            label="Recipe 3"
          />

          <CodeBlock lang="json" code={R_TESTS_JSON} filename=".claude/settings.json" />

          <Callout variant="warn" title="async has no deduplication">
            <p>
              Each firing creates a separate background process. Twenty edits in a turn is twenty
              concurrent test runs, and your laptop will let you know. Debounce with a lock file if
              the suite is heavy, or move the check to a <code>Stop</code> hook (recipe 6) so it runs
              once per turn.
            </p>
            <p>
              Async hooks cannot block or return decisions, and their output is delivered on the next
              conversation turn &mdash; if the session is idle it waits for you. The exception is{" "}
              <code>asyncRewake</code>, which wakes Claude immediately on exit code 2.
            </p>
          </Callout>

          <SubHeading>4. Inject branch and ticket context on every prompt</SubHeading>
          <Prose>
            <p>
              <strong>What this buys you:</strong> Claude stops asking what branch you are on and
              stops writing commit messages without the ticket number.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={R_GIT_CONTEXT}
            filename=".claude/hooks/inject-git-context.sh"
            tone="good"
            label="Recipe 4"
            caption="Note the phrasing: factual statements, not instructions. And note that everything here is dynamic — anything static belongs in CLAUDE.md instead."
          />

          <Callout variant="warn" title="UserPromptSubmit is on the hot path">
            <p>
              This hook blocks the model until it returns, and the default timeout for{" "}
              <code>UserPromptSubmit</code> drops from 600 seconds to <strong>30</strong>. On
              timeout the output is discarded and the prompt proceeds without your context, silently.
              Keep it under a second. Shelling out to a network service here is the fastest way to
              make Claude Code feel broken.
            </p>
          </Callout>

          <SubHeading>5. Block dangerous bash</SubHeading>
          <Prose>
            <p>
              <strong>What this buys you:</strong> the small number of commands that are genuinely
              unrecoverable stop being one confident tool call away.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={R_BASH_GUARD}
            filename=".claude/hooks/bash-guardrail.sh"
            tone="good"
            label="Recipe 5"
            caption="Two tiers: deny for the unrecoverable, ask for the merely expensive. The ask tier is what makes a guardrail livable — it escalates to a human instead of leaving Claude stuck."
          />

          <Callout variant="danger" title="This is a safety rail, not a security boundary">
            <p>
              Regex over a shell string loses to anyone who wants it to. <code>r&apos;&apos;m -rf /</code>,{" "}
              base64, <code>$(echo ...)</code> &mdash; there are a dozen evasions and you will not
              enumerate them. This defends against an over-eager agent, which is the actual threat
              model most days. It does not defend against an adversary. The real boundary is{" "}
              <code>permissions.deny</code> plus sandboxing.
            </p>
          </Callout>

          <SubHeading>6. Gate the end of the turn</SubHeading>
          <Prose>
            <p>
              <strong>What this buys you:</strong> Claude cannot hand you back a turn that fails
              lint, and the check runs once instead of once per edit &mdash; including on files
              written through <code>Bash</code>.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={R_LINT_GATE}
            filename=".claude/hooks/lint-gate.sh"
            tone="good"
            label="Recipe 6"
          />

          <Callout variant="warn" title="Every Stop hook needs the stop_hook_active guard">
            <p>
              Without the early exit, your block causes a continuation, the continuation ends in
              another <code>Stop</code>, and you have built a loop. Claude Code overrides the hook
              and ends the turn after <strong>8 consecutive blocks</strong> (tunable with{" "}
              <code>CLAUDE_CODE_STOP_HOOK_BLOCK_CAP</code>), so the damage is bounded &mdash; but you
              have burned eight turns to get there.
            </p>
            <p>
              While your rules are still settling, use the softer form: emit{" "}
              <code>hookSpecificOutput.additionalContext</code> instead of{" "}
              <code>decision: &quot;block&quot;</code>. The conversation continues, Claude sees the
              findings, and the transcript labels it as feedback rather than an error.
            </p>
          </Callout>

          <SubHeading>7. Tell me when you need me</SubHeading>
          <Prose>
            <p>
              <strong>What this buys you:</strong> you can leave the terminal during a long run and
              still catch the permission prompt.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={R_NOTIFY_MAC}
            filename=".claude/settings.json"
            caption="macOS. On Linux swap in notify-send 'Claude Code' 'Claude Code needs your attention'."
          />

          <Prose>
            <p>
              The <code>osascript</code> version routes through the Script Editor app, and if Script
              Editor lacks notification permission it fails <em>silently</em> with no prompt to grant
              it. Run <code>osascript -e &apos;display notification &quot;test&quot;&apos;</code> in
              Terminal once, then enable notifications for Script Editor in System Settings.
            </p>
            <p>
              The portable version uses <code>terminalSequence</code>, which works in tmux, over ssh,
              and on Windows. Hooks run without a controlling terminal, so writing to{" "}
              <code>/dev/tty</code> yourself does not work &mdash; you hand the escape sequence to
              Claude Code and it emits it for you.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={R_NOTIFY_PORTABLE}
            filename=".claude/hooks/notify.sh"
            tone="good"
            label="Recipe 7"
            caption="Only OSC 0/1/2/9/99/777 and BEL are allowed. Anything outside the allowlist means the whole field is ignored."
          />
        </Section>

        <Section id="debugging" title="Debugging">
          <Prose>
            <p>
              Hooks fail quietly by design &mdash; a successful hook prints nothing. That is correct
              behavior and it is miserable for the first hour. Two tools fix it.
            </p>
          </Prose>

          <CodeBlock lang="bash" code={DEBUG_LOOP} caption="--debug on its own does not print to the terminal; it writes to ~/.claude/debug/<session-id>.txt. Use --debug-file when you want to tail it." />

          <Prose>
            <p>
              The debug log records which hooks matched, their exit codes, and full stdout and
              stderr. Mid-session, <code>/debug</code> turns logging on and tells you the path, and{" "}
              <code>Ctrl+O</code> shows one line per hook in the transcript.
            </p>
            <p>
              The second tool is better: hooks are just programs that read stdin, so test them
              without Claude Code at all.
            </p>
          </Prose>

          <CodeBlock lang="bash" code={TEST_WITHOUT_CLAUDE} tone="good" label="Fast loop" />

          <SubHeading>Symptoms and causes</SubHeading>

          <Table
            head={["Symptom", "Cause", "Fix"]}
            rows={[
              [
                <>Hook never fires</>,
                <>Wrong matcher; matchers are case-sensitive</>,
                <>
                  <code>/hooks</code> to confirm registration, then check the tool name exactly
                </>,
              ],
              [
                <>Hook never fires, matcher looks right</>,
                <>
                  <code>mcp__memory</code> instead of <code>mcp__memory__.*</code>
                </>,
                <>
                  Append <code>.*</code>
                </>,
              ],
              [
                <>Fires on the wrong tools</>,
                <>
                  Unanchored regex: <code>Edit.*</code> also matches <code>NotebookEdit</code>
                </>,
                <>
                  Use <code>^Edit$</code>
                </>,
              ],
              [
                <>Never fires on a non-tool event</>,
                <>
                  <code>if</code> is set. On non-tool events a hook with <code>if</code> never runs
                </>,
                <>
                  Remove <code>if</code>
                </>,
              ],
              [
                <>
                  <code>command not found</code>
                </>,
                <>Relative path, or PATH differs in a non-interactive shell</>,
                <>
                  <code>{"${CLAUDE_PROJECT_DIR}"}</code> plus <code>&quot;args&quot;: []</code>
                </>,
              ],
              [
                <>Guard does not block</>,
                <>
                  <code>exit 1</code> instead of <code>exit 2</code>
                </>,
                <>
                  <code>exit 2</code>, or exit 0 with decision JSON
                </>,
              ],
              [
                <>Guard does not block, JSON looks right</>,
                <>JSON printed and exited 2 &mdash; JSON is ignored on exit 2</>,
                <>Pick one signaling style</>,
              ],
              [
                <>
                  <code>additionalContext</code> ignored
                </>,
                <>Placed at the top level of the JSON</>,
                <>
                  Nest it inside <code>hookSpecificOutput</code>
                </>,
              ],
              [
                <>Stop hook loops, then gives up</>,
                <>
                  Not checking <code>stop_hook_active</code>; hit the 8-block cap
                </>,
                <>Early-exit when it is true</>,
              ],
              [
                <>&ldquo;JSON validation failed&rdquo; but your JSON is valid</>,
                <>Your shell profile prints a banner that gets prepended to stdout</>,
                <>Guard profile echoes on interactivity</>,
              ],
              [
                <>Hooks do not appear after editing settings</>,
                <>Invalid JSON (trailing commas and comments are not allowed), or the watcher missed it</>,
                <>Validate the JSON, then restart the session</>,
              ],
            ]}
            dense
          />

          <CodeBlock
            lang="bash"
            code={PROFILE_TRAP}
            filename="~/.zshrc"
            caption="Shell-form hooks spawn sh -c, and some configurations still source your profile. An unconditional echo lands on top of your JSON and breaks parsing."
          />
        </Section>

        <Section id="security" title="Security and the things that bite in production">
          <Callout variant="danger" title="Hooks run with your full user permissions">
            <p>
              Verbatim from the docs: command hooks execute shell commands with your full user
              permissions. They can modify, delete, or access any file your user account can access.
              A hook you copied from a gist is code you are running with your credentials, on every
              tool call, forever. Read it first.
            </p>
          </Callout>

          <Checklist
            title="The five practices the docs actually list"
            items={[
              <>
                <strong>Validate and sanitize inputs.</strong> Never trust input data blindly.
              </>,
              <>
                <strong>Always quote shell variables.</strong> <code>&quot;$VAR&quot;</code>, not{" "}
                <code>$VAR</code>. A path with a space in it will find you.
              </>,
              <>
                <strong>Block path traversal.</strong> Check for <code>..</code> in file paths before
                you act on them.
              </>,
              <>
                <strong>Use absolute paths.</strong> In exec form,{" "}
                <code>{"${CLAUDE_PROJECT_DIR}"}</code> needs no quoting; in shell form, wrap it in
                double quotes.
              </>,
              <>
                <strong>Skip sensitive files.</strong> <code>.env</code>, <code>.git/</code>, keys,
                credentials.
              </>,
            ]}
          />

          <SubHeading>The injection surface nobody thinks about</SubHeading>
          <Prose>
            <p>
              <code>tool_input</code> is model-generated content. For <code>WebFetch</code> and MCP
              results, <code>tool_response</code> may be third-party content. A hook that
              interpolates either into a shell command is a command-injection sink with a
              particularly wide mouth.
            </p>
            <p>
              Keep model-controlled strings inside quoted variables, compare them with{" "}
              <code>grep -q</code> or <code>case</code>, never <code>eval</code>, and prefer exec
              form so there is no shell to exploit. The second surface is subtler: a hook that builds{" "}
              <code>additionalContext</code> out of fetched web content is injecting untrusted text
              straight into Claude&rsquo;s context. Content you did not author should never be phrased
              as instructions.
            </p>
          </Prose>

          <SubHeading>Rolling out to an organization</SubHeading>

          <Table
            head={["Goal", "Mechanism"]}
            rows={[
              [
                <>Only IT-vetted hooks run</>,
                <>
                  <code>allowManagedHooksOnly: true</code> in managed settings, plus a force-enabled
                  plugin in <code>enabledPlugins</code> carrying the approved hooks. Trust is granted
                  by full <code>plugin@marketplace</code> ID
                </>,
              ],
              [
                <>Block user and project hooks, keep plugins</>,
                <>
                  <code>strictPluginOnlyCustomization: [&quot;hooks&quot;]</code>
                </>,
              ],
              [
                <>HTTP hooks reach approved hosts only</>,
                <>
                  <code>allowedHttpHookUrls</code>. Undefined means no restriction;{" "}
                  <code>[]</code> blocks all HTTP hooks
                </>,
              ],
              [
                <>Limit header env-var exfiltration</>,
                <>
                  <code>httpHookAllowedEnvVars</code>, intersected with each hook&rsquo;s own{" "}
                  <code>allowedEnvVars</code>
                </>,
              ],
              [
                <>Hook subprocesses cannot read API keys</>,
                <>
                  <code>CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1</code>
                </>,
              ],
              [
                <>Kill switch and audit</>,
                <>
                  <code>disableAllHooks</code>, <code>--safe-mode</code>, and <code>/hooks</code> for
                  what is loaded and from where
                </>,
              ],
            ]}
            dense
          />

          <Callout variant="tip" title="Portability is a security property too">
            <p>
              A hook that assumes your machine breaks everyone else&rsquo;s session the moment you
              commit it. Guard the dependency and exit cleanly:
            </p>
          </Callout>

          <CodeBlock lang="bash" code={PORTABILITY_GUARD} copy={false} />
        </Section>

        <Section id="anti-patterns" title="Anti-patterns">
          <Prose>
            <p>
              Collected failure modes, roughly in the order teams hit them. Half of these are things
              the docs warn about and everyone does anyway.
            </p>
            <ul>
              <li>
                <strong>
                  <code>exit 1</code> to block.
                </strong>{" "}
                Non-blocking. Always <code>exit 2</code>.
              </li>
              <li>
                <strong>JSON on stdout while exiting 2.</strong> The JSON is ignored; stderr is the
                reason.
              </li>
              <li>
                <strong>Strict guards on day one.</strong> Claude retries into the block and burns
                turns. Start with <code>additionalContext</code>, tighten once the rule is right.
              </li>
              <li>
                <strong>Blocking hooks on the hot path.</strong> A <code>UserPromptSubmit</code> or{" "}
                <code>PreToolUse</code> hook that calls a network service adds that latency to every
                prompt. Use <code>async</code> or <code>asyncRewake</code> for slow work.
              </li>
              <li>
                <strong>Heavy <code>PostToolUse</code> runs with no debounce.</strong> N edits, N
                concurrent processes.
              </li>
              <li>
                <strong>
                  Broad <code>PermissionRequest</code> auto-approve.
                </strong>{" "}
                A <code>.*</code> matcher there auto-approves everything, which is the whole
                permission system gone in one line.
              </li>
              <li>
                <strong>Two hooks rewriting the same <code>updatedInput</code>.</strong> Hooks run in
                parallel, the last to finish wins, and the order is non-deterministic.
              </li>
              <li>
                <strong>
                  <code>eval</code> on <code>tool_input</code>.
                </strong>{" "}
                Command injection with a model-controlled string.
              </li>
              <li>
                <strong>Reading <code>transcript_path</code> for the current turn.</strong> It is
                written asynchronously and lags. Use <code>last_assistant_message</code>.
              </li>
              <li>
                <strong>Static conventions in a <code>SessionStart</code> hook.</strong> That is what
                CLAUDE.md is for, and it does not spawn a process.
              </li>
              <li>
                <strong>Unquoted <code>{"${CLAUDE_PROJECT_DIR}"}</code> in shell form.</strong> One
                space in the path and it breaks. Use exec form.
              </li>
              <li>
                <strong>
                  Relying on project <code>disableAllHooks</code> to silence a managed hook.
                </strong>{" "}
                It cannot. That is deliberate.
              </li>
            </ul>
          </Prose>

          <Callout variant="class" title="The honest cost">
            <p>
              Hooks are the primitive most likely to make people quietly stop using Claude Code. A
              guard that fires on a false positive twenty times a day is worse than the problem it
              solves, and the person who wrote it is never the person who feels it. Ship one hook,
              watch it for a week, and only then ship the second. The formatter is nearly always the
              right first one, because it can only make the tree cleaner and it never blocks
              anything.
            </p>
          </Callout>
        </Section>

        <Section id="distribution" title="Shipping hooks to other people">
          <Prose>
            <p>
              A hook in your <code>~/.claude/settings.json</code> helps one person. Three ways to
              spread it, in ascending order of reach.
            </p>
            <ul>
              <li>
                <strong>Commit <code>.claude/settings.json</code>.</strong> Everyone on the repo gets
                it. Guard external dependencies so nobody&rsquo;s session breaks.
              </li>
              <li>
                <strong>Skill or subagent frontmatter.</strong> A <code>hooks:</code> block in
                frontmatter scopes the hook to that component&rsquo;s lifetime, with the same schema
                in YAML. For subagents, <code>Stop</code> hooks are converted to{" "}
                <code>SubagentStop</code> automatically, and <code>once: true</code> is honored only
                in skill frontmatter. Plugin-shipped agents cannot declare <code>hooks</code> at all,
                for security reasons.
              </li>
              <li>
                <strong>A plugin&rsquo;s <code>hooks/hooks.json</code>.</strong> The same schema in
                its own file, using <code>{"${CLAUDE_PLUGIN_ROOT}"}</code> for script paths. This is
                the only path that scales to hundreds of engineers, and the only one an admin can
                force-enable through managed settings.
              </li>
            </ul>
            <p>
              One plugin gotcha worth flagging: a plugin&rsquo;s <code>hooks/</code> directory does{" "}
              <strong>not</strong> hot-reload the way <code>SKILL.md</code> does. Run{" "}
              <code>/reload-plugins</code> or restart. After a mid-session plugin update, hook
              commands keep resolving to the previous version&rsquo;s path until you do.
            </p>
          </Prose>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            A hook is the only primitive that produces a guarantee. Everything else is a request the
            model may decline.
          </>,
          <>
            <strong>
              Only <code>exit 2</code> blocks.
            </strong>{" "}
            <code>exit 1</code> prints an error and lets the action through. And exit 2 discards your
            stdout, so never print decision JSON and exit 2 in the same hook.
          </>,
          <>
            The schema is three levels: event, then matcher group, then handler. Set{" "}
            <code>&quot;args&quot;: []</code> for exec form whenever the command is a script path.
          </>,
          <>
            Hooks can only tighten, never loosen. <code>PreToolUse</code> fires before any
            permission-mode check, so a deny holds even under{" "}
            <code>--dangerously-skip-permissions</code>; an allow never overrides a deny rule.
          </>,
          <>
            <code>additionalContext</code> must be nested inside <code>hookSpecificOutput</code> and
            written as facts rather than orders, or it is ignored &mdash; in one case silently, in the
            other by Claude&rsquo;s injection defenses.
          </>,
          <>
            Config hot-reloads, so iterate in-session. Verify with <code>/hooks</code>, debug with{" "}
            <code>claude --debug-file</code>, and test scripts by piping JSON into them from a shell.
          </>,
          <>
            Start with the formatter. Ship one hook, live with it for a week, then ship the next
            one.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Hooks reference",
            href: "https://code.claude.com/docs/en/hooks",
            note: "the full event list, handler fields, matcher semantics, exit codes, and every JSON output field",
          },
          {
            title: "Claude Code docs — Automate actions with hooks (guide)",
            href: "https://code.claude.com/docs/en/hooks-guide",
            note: "the permission-mode asymmetry, result merging, and the format/protect/notify examples",
          },
          {
            title: "Claude Code docs — Settings",
            href: "https://code.claude.com/docs/en/settings",
            note: "hook locations, precedence, hot reload, disableAllHooks, allowManagedHooksOnly, strictPluginOnlyCustomization",
          },
          {
            title: "Claude Code docs — Environment variables",
            href: "https://code.claude.com/docs/en/env-vars",
            note: "CLAUDE_PROJECT_DIR, CLAUDE_CODE_STOP_HOOK_BLOCK_CAP, CLAUDE_CODE_SUBPROCESS_ENV_SCRUB, --safe-mode",
          },
          {
            title: "Claude Code docs — Permissions",
            href: "https://code.claude.com/docs/en/permissions",
            note: "the deny rules that hooks tighten but cannot loosen",
          },
          {
            title: "Claude Code docs — Plugins reference",
            href: "https://code.claude.com/docs/en/plugins-reference",
            note: "plugin hooks/hooks.json, CLAUDE_PLUGIN_ROOT, and why plugin agents cannot declare hooks",
          },
          {
            title: "Claude Code docs — Security guidance plugin",
            href: "https://code.claude.com/docs/en/security-guidance",
            note: "Anthropic's own production hook architecture",
          },
          {
            title: "anthropics/claude-code — bash_command_validator_example.py",
            href: "https://github.com/anthropics/claude-code/blob/main/examples/hooks/bash_command_validator_example.py",
            note: "the official reference implementation of a PreToolUse Bash validator",
          },
          {
            title: "Claude Code CHANGELOG",
            href: "https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md",
            note: "matcher-syntax and exit-code behavior changes are version-dependent; check here before blaming your script",
          },
          {
            title: "jq downloads",
            href: "https://jqlang.org/download/",
            note: "required by nearly every hook example in the docs",
          },
        ]}
      />

      <PageNav href="/building/hooks" />
    </>
  );
}
