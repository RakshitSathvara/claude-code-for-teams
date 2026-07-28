import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader, Section, SubHeading, Prose, Callout, Steps, Step, Table, Card, Grid,
  Checklist, PromptBox, FileTree, Takeaways, Sources, PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Team standards & governance",
  description:
    "Make two hundred engineers' Claude Code setups consistent without policing them: what belongs in git, the precedence chain, managed policy, an audit hook, cost control, and a review policy people will actually follow.",
};

/* -------------------------------------------------------------------------- */

const GITIGNORE = `# --- Claude Code -----------------------------------------------------------
# Committed, deliberately:
#   CLAUDE.md               team instructions
#   .claude/settings.json   permissions, hooks, plugin list
#   .claude/agents/         subagents
#   .claude/skills/         skills and commands
#   .claude/commands/       older flat-file commands, still supported
#   .claude/rules/          path-scoped instruction files
#   .mcp.json               project MCP servers

# Never committed:
.claude/settings.local.json
CLAUDE.local.md

# Per-developer subagent memory. Note the -local suffix: plain
# .claude/agent-memory/ is the PROJECT scope and is meant to be committed.
.claude/agent-memory-local/
.claude/**/node_modules/`;

const TEAM_SETTINGS = `{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",

  "permissions": {
    "defaultMode": "default",

    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Read(./secrets/**)",
      "Read(~/.ssh/**)",
      "Read(~/.aws/**)",
      "Bash(curl *)",
      "Bash(wget *)"
    ],

    "ask": [
      "Bash(git push *)",
      "Bash(gh pr merge *)",
      "Bash(terraform apply *)",
      "Edit(/db/migrations/**)"
    ],

    "allow": [
      "Bash(pnpm install)",
      "Bash(pnpm test *)",
      "Bash(pnpm lint *)",
      "Bash(pnpm typecheck)",
      "Bash(git add *)",
      "Bash(git commit *)",
      "Bash(git diff *)",
      "Bash(git log *)",
      "Bash(git status *)"
    ]
  },

  "extraKnownMarketplaces": {
    "acme-tools": {
      "source": { "source": "github", "repo": "acme-corp/claude-plugins" },
      "autoUpdate": true
    }
  },
  "enabledPlugins": {
    "acme-standards@acme-tools": true
  },

  "cleanupPeriodDays": 14
}`;

const AUDIT_HOOKS = `{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash|Edit|Write|NotebookEdit|WebFetch",
        "hooks": [
          { "type": "command", "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/audit-log.sh", "args": [], "timeout": 5 }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Bash|Edit|Write|NotebookEdit",
        "hooks": [
          { "type": "command", "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/audit-log.sh", "args": [], "timeout": 5 }
        ]
      }
    ],
    "PostToolUseFailure": [
      {
        "matcher": "Bash|Edit|Write|NotebookEdit",
        "hooks": [
          { "type": "command", "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/audit-log.sh", "args": [], "timeout": 5 }
        ]
      }
    ]
  }
}`;

const AUDIT_SCRIPT = `#!/usr/bin/env bash
# .claude/hooks/audit-log.sh
#
# One JSON line per tool call, appended to a daily file. Wired to three tool
# events so the trail distinguishes attempted, completed and failed calls.
#
# Two rules this script obeys and yours must too:
#   1. It never blocks. It always exits 0. An audit hook that can fail closed
#      is an audit hook that stops two hundred engineers working at 09:05.
#   2. It never interpolates model-generated text into a shell command.
#      Everything from stdin stays inside jq's string handling. No eval.
set -uo pipefail

LOG_DIR="\${CLAUDE_AUDIT_DIR:-$HOME/.claude/audit}"
mkdir -p "$LOG_DIR" 2>/dev/null || exit 0
LOG_FILE="$LOG_DIR/$(date -u +%Y-%m-%d).jsonl"

INPUT=$(cat)
[ -n "$INPUT" ] || exit 0

PROJECT="\${CLAUDE_PROJECT_DIR:-$PWD}"
BRANCH=$(git -C "$PROJECT" rev-parse --abbrev-ref HEAD 2>/dev/null || echo unknown)
ORIGIN=$(git -C "$PROJECT" config --get remote.origin.url 2>/dev/null || echo none)

printf '%s' "$INPUT" | jq -c \\
  --arg ts     "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \\
  --arg user   "\${USER:-unknown}" \\
  --arg host   "$(hostname -s 2>/dev/null || echo unknown)" \\
  --arg repo   "$ORIGIN" \\
  --arg branch "$BRANCH" \\
  '{
     ts:      $ts,
     user:    $user,
     host:    $host,
     repo:    $repo,
     branch:  $branch,
     session: .session_id,
     event:   .hook_event_name,
     mode:    .permission_mode,
     tool:    .tool_name,
     target:  (.tool_input.command
               // .tool_input.file_path
               // .tool_input.url
               // null),
     bytes:   (.tool_input.content // .tool_input.new_string | if . == null
                                                              then null
                                                              else (. | length)
                                                              end)
   }' >> "$LOG_FILE" 2>/dev/null

exit 0`;

const AUDIT_SAMPLE = `$ tail -1 ~/.claude/audit/2026-07-27.jsonl | jq .
{
  "ts": "2026-07-27T14:02:11Z",
  "user": "rmehta",
  "host": "rmehta-mbp",
  "repo": "git@github.com:acme-corp/payments-api.git",
  "branch": "feat/refund-window",
  "session": "b1f4c0d2-...",
  "event": "PreToolUse",
  "mode": "acceptEdits",
  "tool": "Bash",
  "target": "pnpm test src/refunds",
  "bytes": null
}

# The three queries a security reviewer asks for on day one:
jq -r 'select(.tool=="Bash") | "\\(.ts) \\(.user) \\(.target)"' ~/.claude/audit/*.jsonl
jq -r 'select(.mode=="bypassPermissions") | .user' ~/.claude/audit/*.jsonl | sort -u
jq -r 'select(.event=="PostToolUseFailure") | .target' ~/.claude/audit/*.jsonl`;

const MANAGED = `{
  "permissions": {
    "disableBypassPermissionsMode": "disable",
    "deny": [
      "Read(//**/.env)",
      "Read(~/.ssh/**)",
      "Read(~/.aws/**)",
      "Bash(curl *)",
      "Bash(wget *)"
    ]
  },

  "forceLoginMethod": "claudeai",
  "forceLoginOrgUUID": "8f2c1a44-0000-0000-0000-000000000000",

  "sandbox": { "enabled": true, "failIfUnavailable": true },

  "strictKnownMarketplaces": [
    { "source": "github", "repo": "acme-corp/claude-plugins" }
  ],
  "disableSideloadFlags": true,

  "claudeMd": "Acme engineering policy:\\n- Never commit credentials, tokens or customer data.\\n- Auth, payments, migrations and infrastructure changes require a named human reviewer.\\n- Cite the file and line for any claim about existing behavior.",

  "requiredMinimumVersion": "2.1.200",

  "env": {
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
    "OTEL_METRICS_EXPORTER": "otlp",
    "OTEL_LOGS_EXPORTER": "otlp",
    "OTEL_EXPORTER_OTLP_PROTOCOL": "grpc",
    "OTEL_EXPORTER_OTLP_ENDPOINT": "https://otel.acme.example:4317",
    "OTEL_RESOURCE_ATTRIBUTES": "department=engineering,cost_center=eng-1042"
  },

  "disableAllHooks": false,
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash|Edit|Write|NotebookEdit",
        "hooks": [
          { "type": "command", "command": "/opt/acme/claude/audit-log.sh", "timeout": 5 }
        ]
      }
    ]
  },
  "allowManagedHooksOnly": true
}`;

const OTEL_ENV = `# Every provider, every plan. This is the only path that gets per-user token
# and cost data into your own stack in near real time.
export CLAUDE_CODE_ENABLE_TELEMETRY=1
export OTEL_METRICS_EXPORTER=otlp
export OTEL_LOGS_EXPORTER=otlp
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
export OTEL_EXPORTER_OTLP_ENDPOINT=https://otel.acme.example:4317
export OTEL_METRIC_EXPORT_INTERVAL=60000

# Tag the dimensions your finance team will ask you to slice by.
export OTEL_RESOURCE_ATTRIBUTES="department=engineering,team.id=payments,cost_center=eng-1042"

# Content logging is OFF by default. Turning any of these on ships prompt and
# tool text off the developer's machine into your logging stack. Get that
# reviewed before you set it, not after.
# export OTEL_LOG_USER_PROMPTS=1
# export OTEL_LOG_TOOL_DETAILS=1`;

const CI_INVOCATION = `# CI should not inherit whatever a developer left in settings.local.json,
# and it should never wait for a prompt nobody will answer.
claude -p "$PROMPT" \\
  --setting-sources project \\
  --permission-mode dontAsk \\
  --allowedTools "Read,Grep,Glob,Bash(pnpm test *)" \\
  --output-format json

# The nuclear option for a reproducible pipeline: --bare skips auto-discovery
# of hooks, skills, plugins, MCP servers and CLAUDE.md entirely, so the job
# behaves identically on every branch and every runner.
claude --bare -p "$PROMPT" --output-format json`;

const STARTER_SCAFFOLD = `#!/usr/bin/env bash
# scripts/claude-baseline.sh — drop the org baseline into a repo.
# Idempotent: safe to re-run when the baseline changes.
set -euo pipefail

REPO_ROOT=$(git rev-parse --show-toplevel)
BASELINE=\${1:-https://github.com/acme-corp/claude-baseline}

mkdir -p "$REPO_ROOT/.claude/hooks"

# 1. The files that must be identical in every repo.
curl -fsSL "$BASELINE/raw/main/settings.json" -o "$REPO_ROOT/.claude/settings.json"
curl -fsSL "$BASELINE/raw/main/audit-log.sh"  -o "$REPO_ROOT/.claude/hooks/audit-log.sh"
chmod +x "$REPO_ROOT/.claude/hooks/audit-log.sh"

# 2. The gitignore entries. Appended, never rewritten.
for entry in ".claude/settings.local.json" "CLAUDE.local.md" ".claude/agent-memory-local/"; do
  grep -qxF "$entry" "$REPO_ROOT/.gitignore" 2>/dev/null \\
    || echo "$entry" >> "$REPO_ROOT/.gitignore"
done

# 3. CLAUDE.md is NOT overwritten. It is per-repo by definition; a baseline
#    that clobbers it is how you lose a team's accumulated knowledge.
[ -f "$REPO_ROOT/CLAUDE.md" ] || claude -p "/init" --permission-mode acceptEdits

echo "Baseline applied. Run /status in a session to confirm the sources loaded."`;

const CLAUDE_MD = `# Payments API

## Commands
- \`pnpm dev\` — local server on :4000
- \`pnpm test <path>\` — vitest, scoped. Always scope it; the full suite is 9 minutes.
- \`pnpm typecheck\` — the real gate

## Conventions
- Every query goes through \`withTenant()\` in \`src/db/tenant.ts\`. A bare \`db.query\` is a bug.
- Money is integer minor units. Never a float, never a string.
- Migrations are forward-only and must be safe to run against the previous release.

## Do not
- Do not edit \`src/generated/\` or \`*.lock\` — both are generated.
- Do not log email addresses, user IDs or request bodies.

<!-- Maintainer note: keep this under 120 lines. Procedures belong in
     .claude/skills/, path-scoped rules in .claude/rules/. -->`;

const BANDS = [
  {
    label: "Suggest",
    color: "var(--c-skill)",
    what: "CLAUDE.md, .claude/rules/, skills, subagent prompts",
    holds: "Most of the time, for most people",
    breaks: "Context, not configuration. Compaction, a long session or a conflicting rule all beat it.",
  },
  {
    label: "Default",
    color: "var(--c-command)",
    what: "Committed .claude/settings.json, .mcp.json, enabledPlugins",
    holds: "Until someone edits their own settings.local.json",
    breaks: "Every layer above project settings can override a scalar, and any developer owns two of them.",
  },
  {
    label: "Enforce",
    color: "var(--c-context)",
    what: "Managed settings, deny rules, a PreToolUse hook exiting 2, the sandbox",
    holds: "Regardless of what the model decides or the developer prefers",
    breaks: "Nothing, short of admin rights on the machine. Which is the point, and the cost.",
  },
];

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Use case"
        title="Team standards & governance"
        minutes={22}
        accent="context"
        tags={["settings.json", "managed policy", "audit trail"]}
        lede={
          <>
            Two hundred engineers, two hundred slightly different setups. The job is not to make
            everyone the same — it is to make the <em>defaults</em> the same, put the three things
            that genuinely must hold behind real enforcement, and leave everything else alone. Most
            governance failures are one of two extremes: a policy so tight nobody adopts it, or no
            policy at all.
          </>
        }
      />


      <div className="space-y-12">
        <Section id="the-job" title="The job" kicker="SUGGEST, DEFAULT, ENFORCE">
          <Prose>
            <p>
              Every governance question about Claude Code reduces to one triage: is this thing you
              want a <strong>suggestion</strong>, a <strong>default</strong>, or an{" "}
              <strong>enforcement</strong>? The three are implemented by completely different
              machinery, they cost wildly different amounts of political capital, and putting a
              requirement in the wrong band is how you end up with a forty-page standards document
              that changes nobody&rsquo;s behavior.
            </p>
            <p>
              The most common mistake is writing an enforcement requirement into CLAUDE.md. The docs
              are unambiguous:{" "}
              <em>
                settings rules are enforced by the client regardless of what Claude decides to do;
                CLAUDE.md instructions shape Claude&rsquo;s behavior but are not a hard enforcement
                layer.
              </em>{" "}
              &ldquo;Never push to main&rdquo; in CLAUDE.md works four times out of five, which is
              exactly the failure rate that convinces a team the tool is unreliable rather than that
              the control is in the wrong band.
            </p>
          </Prose>

          <Figure
            title="Three bands, three completely different mechanisms"
            caption="Sort every item on your standards list into one of these before you write any config. The right answer for most items is the middle column — a default a developer can override for a good reason and rarely does."
          >
            <div className="grid min-w-[680px] grid-cols-3 gap-3">
              {BANDS.map((b) => (
                <div key={b.label} className="rounded-lg border border-line bg-surface p-4">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.12em]" style={{ color: b.color }}>
                    {b.label}
                  </p>
                  <p className="mt-2 text-[13px] font-semibold leading-snug text-fg">{b.what}</p>
                  <p className="mt-2.5 text-[12px] leading-snug text-muted">
                    <span className="text-faint">Holds: </span>
                    {b.holds}
                  </p>
                  <p className="mt-3 border-t border-line pt-2.5 text-[12px] italic leading-snug text-faint">
                    {b.breaks}
                  </p>
                </div>
              ))}
            </div>
          </Figure>

          <Callout variant="key" title="The rule that saves you a quarter">
            <p>
              Put the smallest possible number of things in the Enforce band. Every entry there is
              something a developer cannot fix at 2am without filing a ticket, and each one converts
              a small amount of goodwill into a small amount of control. Three or four deny rules and
              a login lock is a defensible enterprise posture. Twenty is a policy people route
              around.
            </p>
          </Callout>
        </Section>

        <Section id="in-git" title="The setup: what goes in version control" kicker="FILES">
          <Prose>
            <p>
              The good news for a platform team is that almost all of this is plain files in the
              repository. There is no console to keep in sync, no state to reconcile, and a new team
              inherits your conventions by cloning. The bad news is that <code>.claude/</code>{" "}
              contains both things you must commit and things you must never commit, in the same
              directory.
            </p>
          </Prose>

          <FileTree
            nodes={[
              {
                name: "payments-api/",
                kind: "dir",
                children: [
                  { name: "CLAUDE.md", accent: "context", note: "COMMIT — team instructions, under 200 lines" },
                  { name: "CLAUDE.local.md", note: "GITIGNORE — your sandbox URLs and test data" },
                  { name: "AGENTS.md", note: "COMMIT — if you have one, import it from CLAUDE.md" },
                  {
                    name: ".claude/",
                    kind: "dir",
                    accent: "context",
                    children: [
                      { name: "settings.json", note: "COMMIT — permissions, hooks, plugin list" },
                      { name: "settings.local.json", note: "GITIGNORE — auto-added when Claude Code creates it" },
                      { name: "agents/", kind: "dir", accent: "agent", note: "COMMIT — reviewer, migration writer" },
                      { name: "skills/", kind: "dir", accent: "skill", note: "COMMIT — release, incident, on-call" },
                      { name: "commands/", kind: "dir", accent: "command", note: "COMMIT — older flat-file commands" },
                      { name: "rules/", kind: "dir", note: "COMMIT — path-scoped instruction files" },
                      { name: "hooks/", kind: "dir", accent: "hook", note: "COMMIT — scripts, chmod +x" },
                      { name: "agent-memory/", kind: "dir", accent: "agent", note: "COMMIT — memory: project, shared subagent notes" },
                      { name: "agent-memory-local/", kind: "dir", note: "GITIGNORE — memory: local, one developer's notes" },
                    ],
                  },
                  { name: ".mcp.json", accent: "mcp", note: "COMMIT — project servers, one canonical name each" },
                  { name: ".gitignore", note: "the three entries below" },
                ],
              },
            ]}
            caption="The dividing line is ownership, not sensitivity: anything the team decides together is committed, anything one person decides for themselves is not."
          />

          <CodeBlock
            lang="bash"
            code={GITIGNORE}
            filename=".gitignore"
            tone="good"
            label="Three entries that matter"
            caption="Claude Code adds .claude/settings.local.json to .gitignore itself when it creates the file — but only then. A repo where the first developer hand-wrote that file has an unignored personal allowlist sitting in git, and nobody notices until code review."
          />

          <Callout variant="danger" title="Do not gitignore .claude/ wholesale">
            <p>
              It is the reflex — the directory has a dot, dot-directories are usually noise — and it
              silently deletes the entire value of everything else on this page. Your team&rsquo;s
              subagents, skills, commands, hooks and permission baseline all live in there. A repo
              with <code>.claude/</code> in <code>.gitignore</code> looks perfectly healthy and gives
              every engineer a different setup forever.
            </p>
            <p>
              The tell: run <code>git check-ignore -v .claude/settings.json</code> in a repo you
              inherited. If it prints a rule, you found the reason nothing is consistent.
            </p>
          </Callout>

          <SubHeading id="the-baseline">The committed baseline</SubHeading>
          <Prose>
            <p>
              One file does most of the work, and it should be short enough that a skeptical staff
              engineer reads all of it in the PR that introduces it. The deny rules close the
              credential-read and exfiltration paths, the ask rules put a human checkpoint on four
              actions that are painful to undo, and the allow rules exist so nobody develops the
              habit of clicking through prompts without reading them. Full rule syntax, including the
              traps, is on <Link href="/foundations/permissions">Permissions &amp; safety</Link>.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={TEAM_SETTINGS}
            filename=".claude/settings.json"
            tone="good"
            label="Committed"
            numbered
            caption="Note what is not here: no defaultMode looser than default, no additionalDirectories, no model. Those are per-developer choices and belong in ~/.claude/settings.json. A team file that legislates personal preference is the first step toward people disabling it."
          />

          <CodeBlock
            lang="markdown"
            code={CLAUDE_MD}
            filename="CLAUDE.md"
            caption="A whole CLAUDE.md, on purpose. Under 200 lines, no procedures, no architecture essay. Block-level HTML comments are stripped before the file reaches Claude's context, so a maintainer note costs nothing. See CLAUDE.md & context engineering for the memory hierarchy and imports."
          />
        </Section>

        <Section id="precedence" title="Which config actually wins">
          <Prose>
            <p>
              Five layers, and the order surprises people twice: command-line flags sit{" "}
              <em>below</em> managed policy, and a developer&rsquo;s{" "}
              <code>.claude/settings.local.json</code> sits <em>above</em> the file you committed.
              That second one is why a team standard drifts without anybody being disloyal about it.
            </p>
          </Prose>

          <Table
            head={["Layer", "Lives at", "Who owns it", "Governance value"]}
            rows={[
              [<>Managed</>, <>MDM, registry, or a file on disk</>, <>IT / platform</>,
                <>The only layer a developer cannot edit. Everything you truly require goes here</>],
              [<>CLI flags</>, <><code>--permission-mode</code>, <code>--settings</code>, <code>--setting-sources</code></>,
                <>Whoever launched the session</>, <>Session-scoped. Useful in CI, useless as policy</>],
              [<>Local</>, <><code>.claude/settings.local.json</code></>, <>The individual, at the git repo root</>,
                <>Where every &ldquo;yes, don&rsquo;t ask again&rdquo; click lands. Grows for months, nobody reads it back</>],
              [<>Project</>, <><code>.claude/settings.json</code></>, <>The team, via a reviewed PR</>,
                <>Your actual baseline. Where 90% of your effort should go</>],
              [<>User</>, <><code>~/.claude/settings.json</code></>, <>The individual, across every project</>,
                <>Personal ergonomics. Suggest content for it; never require it</>],
            ]}
            caption="Highest first. Two settings replace rather than merge across layers — fallbackModel and availableModels — which is the exception worth remembering."
          />

          <Callout variant="note" title="Arrays merge, scalars override">
            <p>
              This one sentence explains most of the behavior. <code>permissions.allow</code>,{" "}
              <code>ask</code> and <code>deny</code> concatenate across every layer, so a developer
              can <em>add</em> to your deny list but can never remove an entry you put there. Scalar
              keys like <code>model</code> or <code>cleanupPeriodDays</code> take the
              highest-precedence value and the lower ones vanish. Design accordingly: express
              requirements as deny entries, not as scalars a local file can shadow.
            </p>
          </Callout>

          <CodeBlock
            lang="bash"
            code={CI_INVOCATION}
            caption="--setting-sources takes any comma-separated combination of user, project and local. Passing project alone is how a CI job stops being a function of whoever's laptop image the runner was built from."
          />
        </Section>

        <Section id="enforce" title="Enterprise controls: force versus suggest" kicker="MANAGED POLICY">
          <Prose>
            <p>
              Managed settings are the only layer a developer cannot override, and they arrive
              through one of four mechanisms. Claude Code checks them in priority order and{" "}
              <strong>applies the first one that returns a non-empty configuration</strong> — they do
              not merge with each other, which catches teams who deploy a plist and a file and expect
              a union.
            </p>
          </Prose>

          <Table
            head={["Mechanism", "Location", "Priority", "Notes"]}
            rows={[
              [<>Server-managed</>, <>claude.ai admin console, or a self-hosted Claude apps gateway</>, <>Highest</>,
                <>Reaches devices at authentication, refreshes hourly, no endpoint infrastructure. Team or Enterprise plan</>],
              [<>plist / registry</>, <>macOS <code>com.anthropic.claudecode</code>; Windows <code>HKLM\SOFTWARE\Policies\ClaudeCode</code></>,
                <>High</>, <>Admin rights required to write, so it resists tampering</>],
              [<>File-based</>,
                <>macOS <code>/Library/Application Support/ClaudeCode/managed-settings.json</code>; Linux and WSL <code>/etc/claude-code/managed-settings.json</code>; Windows <code>C:\Program Files\ClaudeCode\managed-settings.json</code></>,
                <>Medium</>, <>Works with any provider. The same directory holds a managed CLAUDE.md</>],
              [<>Windows user registry</>, <><code>HKCU\SOFTWARE\Policies\ClaudeCode</code></>, <>Lowest</>,
                <>Writable without elevation. A convenience default, <strong>not</strong> an enforcement channel</>],
            ]}
            caption="WSL reads only /etc/claude-code by default. To extend Windows policy into WSL on the same machine, set wslInheritsWindowsSettings in one of the admin-only Windows sources."
          />

          <CodeBlock
            lang="json"
            code={MANAGED}
            filename="/etc/claude-code/managed-settings.json"
            tone="good"
            label="A defensible enterprise policy"
            numbered
            caption="Deliberately short. Five deny rules, an account lock, a sandbox, a marketplace allowlist, an org CLAUDE.md, a version floor, telemetry, and one hook. Everything else is left to teams."
          />

          <Prose>
            <p>Three keys in that file carry more weight than the rest, and two of them are traps.</p>
            <ul>
              <li>
                <code>forceLoginMethod</code> and <code>forceLoginOrgUUID</code> pin sessions to your
                organization. Without them, developers expensing personal Pro or Max subscriptions
                are working on your code under consumer terms, where training is a setting each of
                them last clicked and retention runs to five years. Usually the highest-value line in
                the whole file, and not a permissions control at all.
              </li>
              <li>
                <code>claudeMd</code> injects organization-wide instructions into every session on
                the machine, in every repository, and it cannot be excluded by{" "}
                <code>claudeMdExcludes</code>. It is honored only in managed and policy settings —
                setting it in user, project or local settings does nothing. Use it for behavioral
                guidance and compliance reminders, never for anything you need to actually hold.
              </li>
              <li>
                <code>allowManagedHooksOnly</code> is what makes an audit hook an audit hook rather
                than a suggestion. With it set, user, project and ordinary plugin hooks stop loading
                entirely. Read that twice:{" "}
                <strong>it turns off your teams&rsquo; own hooks too</strong>, including the
                formatter that made everyone like the tool. Ship it only alongside a plugin you have
                force-enabled in managed <code>enabledPlugins</code>.
              </li>
            </ul>
          </Prose>

          <Table
            head={["What you want", "Can an org force it?", "How"]}
            rows={[
              [<>Block reads of credential files</>, <>Yes, absolutely</>,
                <><code>permissions.deny</code> in managed settings. Deny wins across every scope and applies before workspace trust</>],
              [<>Ban <code>--dangerously-skip-permissions</code></>, <>Yes</>,
                <><code>permissions.disableBypassPermissionsMode: &quot;disable&quot;</code></>],
              [<>Restrict which marketplaces exist</>, <>Yes, with a caveat</>,
                <><code>strictKnownMarketplaces</code> — bypassable for a single run by <code>--plugin-dir</code> unless you also set <code>disableSideloadFlags</code></>],
              [<>Allow customization only through approved plugins</>, <>Yes</>,
                <><code>strictPluginOnlyCustomization</code>: <code>true</code> locks skills, agents, hooks and MCP servers; an array like <code>[&quot;skills&quot;, &quot;hooks&quot;]</code> locks only those</>],
              [<>Restrict which MCP servers connect</>, <>Yes</>,
                <><code>allowedMcpServers</code>, <code>deniedMcpServers</code>, <code>allowManagedMcpServersOnly</code>, or a deployed <code>managed-mcp.json</code></>],
              [<>Refuse to run outside an approved version range</>, <>Yes</>,
                <><code>requiredMinimumVersion</code> and <code>requiredMaximumVersion</code>. <code>minimumVersion</code> only blocks downgrades</>],
              [<>Make Claude follow a coding convention</>, <><strong>No</strong></>,
                <>Managed CLAUDE.md is context, not configuration. If it must hold every time it is a <Link href="/building/hooks">hook</Link>, a deny rule, or a CI check</>],
              [<>Stop a script that reads <code>.env</code> itself</>, <><strong>Not with permissions</strong></>,
                <>Read and Edit rules cover Claude&rsquo;s file tools and recognized file commands, not a Node or Python process. That is the sandbox&rsquo;s job</>],
            ]}
            caption="Verify any of this landed by having a developer run /status: the Setting sources line shows Enterprise managed settings followed by (remote), (plist), (HKLM), (HKCU) or (file). Make it a graded step in your rollout, not a footnote."
          />

          <Callout variant="warn" title="The lockdown that quietly deletes your golden path">
            <p>
              <code>allowManagedPermissionRulesOnly: true</code> stops project and user{" "}
              <code>allow</code>, <code>ask</code> and <code>deny</code> rules from applying{" "}
              <em>at all</em>. If you also ship the committed <code>.claude/settings.json</code> from
              the previous section, you have just turned it off, and the symptom is a repo full of
              permission prompts that used to be allowed. The same shape of mistake applies to{" "}
              <code>strictPluginOnlyCustomization</code> and <code>allowManagedHooksOnly</code>: each
              is a real control that also disables the enablement work your teams did. Pick the ones
              you need and write down what they cost.
            </p>
          </Callout>
        </Section>

        <Section id="loop" title="The operating loop" kicker="WHAT A PLATFORM TEAM ACTUALLY DOES">
          <Steps>
            <Step n={1} title="Inventory before you standardize">
              <p>
                Teams already have configuration. Read it before you replace it — half your standard
                is probably already written somewhere, and the other half gets rejected if it
                contradicts something that works. Run this against a checkout of your five busiest
                repos.
              </p>
              <PromptBox label="Prompt">
                <p>
                  Read every CLAUDE.md, .claude/settings.json, .claude/settings.local.json,
                  .claude/agents/*.md and .mcp.json under this directory. Produce a table of file,
                  repo, and the distinct permission rules, hooks and MCP servers each declares. Then
                  list the rules that appear in three or more repos — those are our de facto standard
                  and I want to promote them. Do not edit anything.
                </p>
              </PromptBox>
            </Step>

            <Step n={2} title="Ship the baseline as a PR to one repo">
              <p>
                Not an announcement, a pull request, to the repo of the team most likely to argue.
                The review comments you get are your standard&rsquo;s first real test. Ship it wider
                only after it survives.
              </p>
            </Step>

            <Step n={3} title="Deploy managed policy, then verify on a real machine">
              <p>
                Deploying policy and confirming policy are different tasks, and the gap between them
                is where rollouts die. Have a developer on each OS run <code>/status</code> and read
                the <strong>Setting sources</strong> line back to you. On Windows, confirm it says{" "}
                <code>(HKLM)</code> and not <code>(HKCU)</code>.
              </p>
            </Step>

            <Step n={4} title="Turn on the trail before you need it">
              <p>
                OpenTelemetry export first, because it works on every plan and every provider and
                lands in a system you already back up. The local hook second, for the tool-level
                detail OTel does not carry by default. Both are in the next section.
              </p>
            </Step>

            <Step n={5} title="Package it, so the second team gets it in one command">
              <p>
                Copying <code>.claude/</code> directories between repos produces four forks within a
                quarter. A plugin plus an internal marketplace is the distribution answer — see{" "}
                <Link href="/building/plugins">Plugins &amp; marketplaces</Link> for the mechanics.
              </p>
            </Step>

            <Step n={6} title="Review the drift on a calendar, not on a feeling">
              <p>
                Quarterly, sample five repos. You are looking for accretion in{" "}
                <code>settings.local.json</code>, plugins nobody has used in a fortnight, and MCP
                servers costing context for nothing.
              </p>
              <PromptBox label="Prompt">
                <p>
                  Run /permissions and summarize which rules came from which settings file. Flag
                  every rule in settings.local.json that duplicates or contradicts one in
                  settings.json, and every allow rule that grants more than the committed baseline.
                  Give me the list, not a fix.
                </p>
              </PromptBox>
            </Step>
          </Steps>

          <Callout variant="tip" title="Make the baseline a script, not a wiki page">
            <p>
              The wiki page describing your standard is out of date the week after you write it. A
              small idempotent script a repo can re-run is not. There is one at the{" "}
              <a href="#starter-kit">end of this page</a>.
            </p>
          </Callout>
        </Section>

        <Section id="audit" title="The audit trail" kicker="A COMPLETE HOOK">
          <Prose>
            <p>
              Sooner or later somebody in security asks which commands the agent ran, on whose
              machine, against which repository. There is no built-in answer at tool granularity, so
              you build one. It is about forty lines and one JSON block.
            </p>
            <p>
              Wire the same script to three tool events so the trail distinguishes what was{" "}
              <em>attempted</em> from what actually <em>ran</em>. <code>PreToolUse</code> fires before
              permission rules are evaluated, so it records attempts a human then denied — usually
              the most interesting line in an incident review.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={AUDIT_HOOKS}
            filename=".claude/settings.json"
            tone="good"
            label="Wiring"
            caption="Matchers are regex over the tool name. Note what is absent: MultiEdit is a removed tool name, and a matcher containing it silently matches nothing — a dead entry that looks like coverage in a compliance review."
          />

          <CodeBlock
            lang="bash"
            code={AUDIT_SCRIPT}
            filename=".claude/hooks/audit-log.sh"
            tone="good"
            label="The hook"
            numbered
            caption="chmod +x it, then confirm with /hooks that it appears under all three events. The two rules at the top are the entire safety argument: it cannot block, and it cannot be turned into a command-injection sink by a hostile file the agent read."
          />

          <CodeBlock
            lang="text"
            code={AUDIT_SAMPLE}
            copy={false}
            caption="JSONL rather than a text log, so the queries a reviewer asks for are one jq away instead of a regex archaeology project."
          />

          <Callout variant="danger" title="This is a debugging trail, not a compliance artifact">
            <p>
              Be honest about what you built. The file lives on the developer&rsquo;s own machine,
              under a directory they own, written by a hook they can disable with{" "}
              <code>disableAllHooks</code> in their user settings. Anyone motivated to hide something
              can delete the line. It is excellent for reconstructing an incident with a cooperative
              engineer, and worth nothing against an adversary.
            </p>
            <p>
              If the requirement is a real audit trail you need one of: this hook deployed through{" "}
              <strong>managed</strong> settings with <code>allowManagedHooksOnly</code> and a shipper
              the user cannot stop; OpenTelemetry export to your own stack; or a{" "}
              <a href="https://code.claude.com/docs/en/claude-apps-gateway" target="_blank" rel="noreferrer">
                Claude apps gateway
              </a>{" "}
              recording a per-request log with IdP identity. Say which one you have before someone
              assumes it is the third.
            </p>
          </Callout>

          <SubHeading id="otel">OpenTelemetry, the boring option that scales</SubHeading>
          <Prose>
            <p>
              Telemetry export works on every provider and every plan and is the only mechanism that
              streams per-user token and cost metrics into your own observability stack in near real
              time. It is also the answer to the cloud-provider trap: deploy through Bedrock, Google
              Cloud&rsquo;s Agent Platform or Microsoft Foundry and you lose the analytics dashboard
              entirely, so OTel stops being nice-to-have and becomes your only measurement path.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={OTEL_ENV}
            filename="managed-settings.json → env, or your shell profile"
            caption="Metrics include claude_code.session.count, token.usage, cost.usage, commit.count, pull_request.count and code_edit_tool.decision. Log events include tool_result, tool_decision, permission_mode_changed, api_error and plugin_installed — together most of what the local hook gives you, centrally."
          />

          <Callout variant="warn" title="Content logging is a privacy decision, not a config toggle">
            <p>
              <code>OTEL_LOG_USER_PROMPTS</code>, <code>OTEL_LOG_TOOL_DETAILS</code>,{" "}
              <code>OTEL_LOG_TOOL_CONTENT</code> and <code>OTEL_LOG_RAW_API_BODIES</code> are all off
              by default, deliberately. Turning them on ships developers&rsquo; prompts and tool
              output off their machines into a logging system with a different retention policy and a
              different access list. That is a conversation with your privacy team, not a line in a
              Terraform module. Ship metrics first; add content logging only when someone can name
              the question it answers.
            </p>
          </Callout>
        </Section>

        <Section id="cost" title="Cost, at the org level">
          <Prose>
            <p>
              Two commands cover the individual view. <code>/cost</code> is an alias for{" "}
              <code>/usage</code>; the Session block reports token counts and a dollar figure Claude
              Code computes <em>locally at standard list rates</em>, so it ignores your contracted
              discount and is not a billing number. On Pro, Max, Team and Enterprise,{" "}
              <code>/usage</code> also attributes recent usage to skills, subagents, plugins and
              individual MCP servers, and flags any behavior accounting for 10% or more. That last
              feature is how an engineer discovers one MCP server is eating a fifth of their week.
            </p>
            <p>
              The documented enterprise average is around <strong>$13 per developer per active
              day</strong> and <strong>$150&ndash;250 per month</strong>, staying under $30 per
              active day for 90% of users. The{" "}
              <Link href="/teaching/rollout">rollout playbook</Link> covers those numbers and the
              habits that move them. What belongs <em>here</em> is the subset a platform team changes
              centrally, by shipping configuration rather than asking people to behave differently.
            </p>
          </Prose>

          <Table
            head={["Central lever", "What it changes", "Where it goes"]}
            rows={[
              [<>Default model</>,
                <>Unexpectedly high spend on API and cloud plans usually traces to long uncleaned sessions or Opus left as the default</>,
                <><code>model</code> in managed settings; <code>availableModels</code> plus <code>enforceAvailableModels</code> if it must stick</>],
              [<>Output-filtering hook</>,
                <>A ten-thousand-line test log becomes a few hundred tokens. No prompt achieves this reliably; a <code>PreToolUse</code> rewrite does</>,
                <>A plugin, so every team gets it. Recipe on <Link href="/building/hooks">Hooks</Link></>],
              [<>MCP server hygiene</>,
                <>Tool definitions are deferred by default, but unused servers still cost startup and context. CLI tools like <code>gh</code> cost nothing per-tool</>,
                <>A reviewed <code>.mcp.json</code> per repo, plus <code>allowedMcpServers</code> if it keeps growing</>],
              [<>CLAUDE.md size</>,
                <>Loaded in full into every session in every repo, relevant or not. Managed <code>claudeMd</code> loads on top of it, everywhere</>,
                <>A 200-line cap in review. Procedures move to <Link href="/building/skills">skills</Link>, which load on demand</>],
              [<>Where spend is capped</>,
                <>Team and Enterprise: the per-seat allowance, shared with Claude chat and Cowork. Console: workspace spend limits. Cloud: your own budget controls</>,
                <>Admin console, Console workspace, or your cloud billing — not settings.json</>],
            ]}
            caption="Rate-limit sizing is published per team size: roughly 20k TPM per user at 200 users, dropping as the org grows because concurrency falls. Ask for the number before your first training session, not after."
          />

          <Callout variant="class" title="The budgeting sentence that survives a finance review">
            <p>
              &ldquo;Around $13 per active developer-day, with a long tail; we cap it with per-seat
              allowances and we measure it with OpenTelemetry, per team, from day one.&rdquo; What
              loses the room is a per-head number with no variance and no measurement plan — because
              cost here is a function of workflow, and workflow moves it by an order of magnitude in
              either direction.
            </p>
          </Callout>
        </Section>

        <Section id="worked" title="A worked example: finding the drift">
          <Prose>
            <p>
              Six months after a clean rollout, a repo everybody agrees is well governed. This is
              what the quarterly review actually turns up, and none of it is anybody&rsquo;s fault.
            </p>
          </Prose>

          <Transcript
            title="claude — payments-api"
            lines={[
              { kind: "cmd", text: "cd ~/src/payments-api && claude" },
              { kind: "user", text: "/status" },
              { kind: "note", text: "Setting sources: Enterprise managed settings (file), user, project, local" },
              { kind: "user", text: "/permissions" },
              { kind: "note", text: "47 rules across 4 sources" },
              { kind: "user", text: "summarize /permissions by source and flag anything local that widens the committed baseline" },
              { kind: "tool", text: "Read(.claude/settings.json) · Read(.claude/settings.local.json)" },
              { kind: "claude", text: "managed  5 deny   — credential paths, curl, wget" },
              { kind: "claude", text: "project  9 allow  4 ask  6 deny   — the committed baseline" },
              { kind: "claude", text: "local   21 allow  2 deny   — accreted from prompts since March" },
              { kind: "claude", text: "" },
              { kind: "claude", text: "Three local rules widen the baseline:" },
              { kind: "claude", text: "  Bash(docker exec *)  — docker exec is not a stripped wrapper, so this" },
              { kind: "claude", text: "                         permits any command inside a container" },
              { kind: "claude", text: "  Bash(gh pr merge *)  — project settings put this in ask; a local allow" },
              { kind: "claude", text: "                         cannot override an ask, so it is dead config" },
              { kind: "claude", text: "  Bash(npx *)          — same wrapper problem as docker exec" },
              { kind: "claude", text: "" },
              { kind: "claude", text: "Also: .claude/settings.local.json is NOT in .gitignore in this repo." },
              { kind: "note", text: "git log --oneline -1 .claude/settings.local.json  →  committed 4 months ago" },
            ]}
            caption="Nobody did anything wrong. Someone clicked 'yes, don't ask again' twenty-one times over four months, one of the clicks happened to be a wrapper command, and the file got committed by a developer who created it by hand before Claude Code could gitignore it."
          />

          <Prose>
            <p>
              The fix is three lines of <code>.gitignore</code>, a <code>git rm --cached</code>, and
              promoting two of the twenty-one local allow rules into the committed baseline because
              they turned out to be genuinely useful. What this catches is not a security incident;
              it is the slow divergence that makes &ldquo;we have a standard&rdquo; stop being true.
              That is what a quarterly review is for.
            </p>
          </Prose>
        </Section>

        <Section id="distribute" title="Distribution, and the update problem">
          <Prose>
            <p>
              Everything above lives in one repository. The moment a second team wants it you have a
              distribution problem, and the honest sequence is: build it in <code>.claude/</code>{" "}
              until it is good, then package it when someone else asks. Packaging first is how you
              end up maintaining release machinery for a skill three people use.
            </p>
            <p>
              A plugin bundles skills, subagents, hooks and MCP servers into one installable unit;
              commit <code>extraKnownMarketplaces</code> plus <code>enabledPlugins</code> to{" "}
              <code>.claude/settings.json</code> and a fresh clone prompts each teammate to install
              it. The mechanics are on{" "}
              <Link href="/building/plugins">Plugins &amp; marketplaces</Link> — what belongs here is
              the governance consequence, which is genuinely hard and nobody warns you about it.
            </p>
          </Prose>

          <Callout variant="warn" title="A plugin installed once is a plugin nobody updates">
            <p>
              Third-party marketplaces — and yours is third-party — have <code>autoUpdate</code>{" "}
              <strong>off</strong> by default. Official Anthropic marketplaces have it on. If you do
              not set <code>&quot;autoUpdate&quot;: true</code> on your{" "}
              <code>extraKnownMarketplaces</code> entry, you have built a distribution mechanism that
              distributes exactly once, and in April your standards are still March&rsquo;s.
            </p>
            <p>
              The second half is version resolution. Set <code>version</code> in{" "}
              <code>plugin.json</code> and nothing ships until you bump it —{" "}
              <code>/plugin update</code> cheerfully reports &ldquo;already at the latest
              version.&rdquo; Omit it everywhere and every commit ships, which the docs recommend for
              internal plugins under active development. Setting it in <em>both</em>{" "}
              <code>plugin.json</code> and the marketplace entry silently uses the manifest value and
              masks your bump.
            </p>
          </Callout>

          <Prose>
            <p>
              Two timing facts to build into any rollout plan. Claude Code checks for marketplace and
              plugin updates <em>after</em> a session starts, with a random delay of up to ten
              minutes, so the running session keeps what it loaded at launch — and a mid-session
              update leaves hooks, MCP and LSP servers on the old path until{" "}
              <code>/reload-plugins</code>. Assume a one-session lag in every date you promise.
            </p>
            <p>
              One measurement worth stealing: the <code>/plugin</code> Installed tab groups plugins
              nobody has used in at least two weeks across at least ten sessions under &ldquo;Not
              used recently.&rdquo; If a plugin you mandated is sitting in that list on most
              machines, the problem is the plugin, not the engineers.
            </p>
          </Prose>
        </Section>

        <Section id="humans" title="The human half, which matters more">
          <Prose>
            <p>
              Everything above is config, and config is the easy half. The half that decides whether
              this works is a review policy, and the reason is arithmetic: authoring got cheaper and
              reviewing did not. Ship the tool and change nothing about review and you convert a
              coding bottleneck into a review bottleneck, then measure a flat delivery curve — the
              grounded-theory framing is a tragedy of the commons, where individual speed gains
              externalize cost onto everyone downstream.
            </p>
            <p>
              There is data here rather than vibes. A July 2026 study of contribution guidelines
              found only <strong>118 of 1,000</strong> popular GitHub repositories had any AI policy
              at all. Among those that did, 78% allow AI-assisted contributions, 51% require
              disclosure and 74% require a human in the loop. Writing one puts you ahead of most of
              the ecosystem, which also means there is no settled convention to copy.
            </p>
          </Prose>

          <Checklist
            title="A review policy that survives contact with a deadline"
            items={[
              <><strong>The commitment is comprehension, not disclosure.</strong> &ldquo;I used
                AI&rdquo; changes nothing. &ldquo;I have read every changed line and can explain why
                each one is there&rdquo; is the sentence that changes reviewer behavior, and the one
                to put in the PR template.</>,
              <><strong>Name the excluded areas explicitly.</strong> Auth, cryptography, payment
                flows, database migrations, infrastructure-as-code. Those get a named human reviewer
                regardless. Decide the list once and encode it in CODEOWNERS — <em>use judgment</em>{" "}
                is not a policy.</>,
              <><strong>Gate dependency additions.</strong> Models invent package names, the invented
                names repeat, and repeated names are registrable by someone else. A{" "}
                <code>PreToolUse</code> hook blocking installs of anything not already in your
                lockfile turns this from a review question into a non-event.</>,
              <><strong>Require evidence in the description.</strong> The command that ran and what it
                printed, not &ldquo;tests pass.&rdquo; Reviewing evidence is faster than re-running
                the verification yourself.</>,
              <><strong>Move human attention upstream.</strong> One page of plan governs a thousand
                lines of output and costs minutes to read. If review is your constraint, reviewing
                faster treats the symptom.</>,
              <><strong>Automate the mechanical pass.</strong> A reviewer subagent and a CI bot free
                the human to read for intent — see <Link href="/use-cases/code-review">Code
                review</Link> for keeping it precise enough that anyone still reads it.</>,
              <><strong>Someone owns the policy.</strong> Named, with a quarterly slot. An unowned
                policy is a document, and documents lose to deadlines every time.</>,
            ]}
          />

          <Grid cols={2}>
            <Card eyebrow="Failure mode 1" title="A policy so strict nobody adopts it" accent="context">
              <p>
                Symptoms: two reviewers on everything, a mandatory security scan on three-line diffs,
                an approval form for adding an MCP server. What follows is predictable — people stop
                marking PRs as AI-assisted, then stop using the tool for anything on the critical
                path, then use it anyway and say nothing. You have not reduced risk; you have made it
                invisible, which is strictly worse than before you wrote the policy.
              </p>
              <p>
                The tell is a compliance rate you cannot measure, or one suspiciously close to zero
                percent AI-assisted PRs in a team that visibly uses the tool.
              </p>
            </Card>
            <Card eyebrow="Failure mode 2" title="No policy at all" accent="context">
              <p>
                The more common one, and it does not look like a failure for about two quarters.
                Throughput rises, review depth falls, comments per hundred lines drops while volume
                climbs, and change failure rate turns up six months later in an incident nobody
                connects to the tool. By then the reviewers are exhausted and the argument is
                emotional rather than empirical.
              </p>
              <p>
                The cheapest insurance is a baseline: capture cycle time, change failure rate and
                review depth <em>before</em> the first install, per{" "}
                <Link href="/teaching/rollout">the rollout playbook</Link>. You cannot reconstruct it
                afterwards without an argument.
              </p>
            </Card>
          </Grid>

          <Callout variant="key" title="Governance is a service, not a rulebook">
            <p>
              The teams who get this right ship <em>enablement</em> with every restriction: the deny
              rule arrives in the same PR as the allowlist that removes twenty prompts a day, the
              plugin that adds the audit hook also adds the formatter everybody wanted. The teams who
              get it wrong ship the restriction and promise the enablement next quarter. Both are
              doing the same amount of work. Only one of them gets adopted.
            </p>
          </Callout>
        </Section>

        <Section id="fails" title="How this fails">
          <Table
            head={["Failure", "What you see", "Fix"]}
            rows={[
              [<><code>.claude/</code> gitignored wholesale</>,
                <>Every engineer has a different setup and nobody can say why</>,
                <><code>git check-ignore -v .claude/settings.json</code>, then ignore only <code>settings.local.json</code>, <code>CLAUDE.local.md</code> and <code>agent-memory-local/</code></>],
              [<><code>settings.local.json</code> committed</>,
                <>One person&rsquo;s personal allowlist becomes everybody&rsquo;s</>,
                <><code>git rm --cached</code> plus the gitignore entry. It happens when a developer creates the file by hand rather than letting Claude Code create it</>],
              [<>Managed policy deployed but never verified</>,
                <>Everything looks configured; <code>/status</code> shows no managed source, or shows <code>(HKCU)</code> where you deployed <code>(HKLM)</code></>,
                <>Make <code>/status</code> a graded step. The four delivery mechanisms do not merge — the first non-empty one wins</>],
              [<><code>allowManagedPermissionRulesOnly</code> plus a committed baseline</>,
                <>A wave of permission prompts for commands that used to be allowed</>,
                <>Pick one. They are mutually exclusive by design</>],
              [<><code>allowManagedHooksOnly</code> without a force-enabled plugin</>,
                <>Formatters, test filters and TDD guards stop firing everywhere, silently, on the same day</>,
                <>Ship the org&rsquo;s hooks through a managed <code>enabledPlugins</code> entry first, then flip the flag</>],
              [<>Marketplace allowlist without <code>disableSideloadFlags</code></>,
                <>A control that looks enforced and is bypassable for a single run with <code>--plugin-dir</code></>,
                <>Set both. <code>strictKnownMarketplaces</code> also matches exactly — a trailing slash or a <code>.git</code> suffix is a different value; use a <code>hostPattern</code></>],
              [<>Personal subscriptions on company code</>,
                <>Your data posture is whatever each developer last clicked in a consumer settings page</>,
                <><code>forceLoginMethod</code> and <code>forceLoginOrgUUID</code>, plus actual seats</>],
              [<>Plugin shipped once, never updated</>,
                <>Standards frozen at the month you launched; <code>/plugin update</code> says &ldquo;already at the latest version&rdquo;</>,
                <><code>autoUpdate: true</code> on the marketplace entry, and pick one place for <code>version</code> — or omit it and let the commit SHA drive</>],
              [<>Audit hook treated as compliance</>,
                <>A local, user-writable JSONL file described in a control document as an audit log</>,
                <>Managed deployment plus a shipper, OTel export, or a gateway. Then correct the control document</>],
              [<>Cloud provider chosen for compliance</>,
                <>In month four the adoption numbers promised to the CFO do not exist — Bedrock, Google Cloud and Foundry lose the analytics dashboard and server-managed settings</>,
                <>Plan OTel or a gateway as the measurement path on day one, and budget separately for whether developers also need Team seats</>],
            ]}
            caption="Every row is either documented behavior or a mistake that shows up in the first quarter of a real rollout. None are hypothetical."
          />

          <Prose>
            <p>
              And the honest one nobody puts on the slide: this work has no visible payoff. A
              governance program that succeeds produces an absence — no incident, no divergence, no
              angry security review — and absences do not get celebrated. Budget for that
              politically. The artifacts that <em>do</em> get noticed are the enablement ones: the
              allowlist that killed the prompts, the hook that made test output readable, the plugin
              that gave a new team a working setup in one command. Ship those loudly and let the deny
              rules ride along.
            </p>
          </Prose>
        </Section>

        <Section id="starter-kit" title="The starter kit" kicker="COPY THIS TOMORROW">
          <Prose>
            <p>
              Everything a platform team needs on day one, in the order it should be created. Nothing
              here is a service you have to operate.
            </p>
          </Prose>

          <FileTree
            nodes={[
              {
                name: "acme-corp/claude-baseline/",
                kind: "dir",
                note: "one repo, owned by the platform team",
                accent: "context",
                children: [
                  { name: "README.md", note: "what each file is and who to ask" },
                  { name: "settings.json", note: "the committed project baseline" },
                  { name: "managed-settings.json", note: "shipped by MDM, not by git" },
                  { name: "CLAUDE.md.template", note: "the skeleton, with the 200-line cap stated" },
                  { name: "gitignore.fragment", note: "the three entries" },
                  { name: "audit-log.sh", note: "the hook, chmod +x in the installer" },
                  { name: "scripts/claude-baseline.sh", note: "the idempotent installer below" },
                  {
                    name: ".claude-plugin/",
                    kind: "dir",
                    accent: "mcp",
                    children: [{ name: "marketplace.json", note: "the internal catalog" }],
                  },
                  {
                    name: "plugins/",
                    kind: "dir",
                    children: [
                      { name: "acme-standards/", kind: "dir", note: "review agent, release skill, format hook" },
                      { name: "acme-integrations/", kind: "dir", note: "Jira and Sentry MCP, pre-named" },
                    ],
                  },
                  {
                    name: ".github/",
                    kind: "dir",
                    children: [
                      { name: "pull_request_template.md", note: "the comprehension checkbox" },
                      { name: "workflows/validate.yml", note: "claude plugin validate . --strict" },
                    ],
                  },
                ],
              },
            ]}
            caption="Split the plugins by concern from the start. Merging two plugins later is trivial; splitting a monolith after two hundred people installed it is not."
          />

          <CodeBlock
            lang="bash"
            code={STARTER_SCAFFOLD}
            filename="scripts/claude-baseline.sh"
            tone="good"
            label="Idempotent"
            caption="Note step 3: it never overwrites CLAUDE.md. Repo-specific knowledge is the thing your teams accumulate that you cannot regenerate, and a baseline script that clobbers it gets run exactly once."
          />

          <Checklist
            title="Sign-off before you tell two hundred people it is ready"
            items={[
              <><strong>A developer on each OS ran <code>/status</code>,</strong> and the{" "}
                <strong>Setting sources</strong> line names the delivery mechanism you intended.</>,
              <><strong>The gitignore entries are in the baseline,</strong> and you checked one
                existing repo for an already-committed <code>settings.local.json</code>.</>,
              <><strong>Credential paths and the exfiltration channel are denied</strong> at the
                managed level — <code>.env</code> and variants, <code>~/.ssh</code>,{" "}
                <code>~/.aws</code>, <code>curl</code>, <code>wget</code>.</>,
              <><strong>Accounts are pinned</strong> with <code>forceLoginMethod</code> and{" "}
                <code>forceLoginOrgUUID</code>, so nobody is working on company code under consumer
                terms.</>,
              <><strong>The measurement path exists before the rollout</strong> — OTel metrics
                landing in your stack, tagged with team and cost center.</>,
              <><strong>The audit trail&rsquo;s real strength is written down</strong> somewhere other
                than this page, so nobody describes a user-writable local file as compliance
                evidence.</>,
              <><strong>The marketplace has <code>autoUpdate: true</code>,</strong> and{" "}
                <code>claude plugin validate . --strict</code> runs in CI.</>,
              <><strong>Every restriction shipped with an enablement</strong> in the same change. If a
                bullet in your launch note only takes something away, hold it for the next release.</>,
              <><strong>A named owner and a calendar slot</strong> for the quarterly drift review.
                Unowned, <code>settings.local.json</code> grows by itself and nobody notices.</>,
            ]}
          />
        </Section>
      </div>

      <Takeaways
        items={[
          <>Triage every requirement into suggest, default or enforce before writing config. Most
            belong in the middle. CLAUDE.md is context, never enforcement.</>,
          <>Commit <code>CLAUDE.md</code>, <code>.claude/settings.json</code>, <code>agents/</code>,{" "}
            <code>skills/</code>, <code>rules/</code>, <code>hooks/</code> and <code>.mcp.json</code>.
            Gitignore <code>settings.local.json</code>, <code>CLAUDE.local.md</code> and{" "}
            <code>agent-memory-local/</code> &mdash; but commit <code>agent-memory/</code>, which is
            the shared project scope. Never gitignore <code>.claude/</code> itself.</>,
          <>Permission arrays merge across every layer and scalars override. Express requirements as
            deny entries, which no lower layer can remove.</>,
          <>Managed settings arrive by four mechanisms that <em>do not merge</em> — the first
            non-empty one wins. Verify with <code>/status</code> on a real machine, per OS.</>,
          <>The three lockdown flags — <code>allowManagedPermissionRulesOnly</code>,{" "}
            <code>allowManagedHooksOnly</code>, <code>strictPluginOnlyCustomization</code> — each
            disable the enablement work your teams did. Know what each costs before you set it.</>,
          <>A hook-based audit trail is a debugging tool. Compliance needs managed deployment,
            OpenTelemetry export, or a gateway — and OTel is also your only measurement path on the
            cloud providers.</>,
          <>A plugin installed once is a plugin nobody updates. Third-party marketplaces have{" "}
            <code>autoUpdate</code> off by default, and yours is third-party.</>,
          <>Ship enablement with every restriction. The two ways this fails are a policy so strict it
            drives usage underground, and no policy at all — the second is more common and takes two
            quarters to show up.</>,
        ]}
      />

      <Sources
        sources={[
          { title: "Claude Code docs — Settings", href: "https://code.claude.com/docs/en/settings",
            note: "settings file locations, the auto-gitignore of settings.local.json, precedence and the arrays-merge rule, and every key named on this page" },
          { title: "Claude Code docs — Set up Claude Code for your organization", href: "https://code.claude.com/docs/en/admin-setup",
            note: "the four managed-settings delivery mechanisms in priority order, the enforce-vs-suggest control table, and verifying with /status" },
          { title: "Claude Code docs — How Claude remembers your project", href: "https://code.claude.com/docs/en/memory",
            note: "CLAUDE.md locations and load order, the managed policy path per OS, the claudeMd key, and the settings-vs-CLAUDE.md enforcement table" },
          { title: "Claude Code docs — Configure permissions", href: "https://code.claude.com/docs/en/permissions",
            note: "deny/ask/allow ordering, path anchors, wrapper stripping, and the managed-only permission settings" },
          { title: "Claude Code docs — Hooks", href: "https://code.claude.com/docs/en/hooks",
            note: "the event list including PostToolUseFailure and ConfigChange, the stdin JSON contract, and exit-code-2 semantics" },
          { title: "Claude Code docs — Monitor usage with OpenTelemetry", href: "https://code.claude.com/docs/en/monitoring-usage",
            note: "every environment variable in the OTel block, the metric and log-event names, and the content-logging flags that are off by default" },
          { title: "Claude Code docs — Manage costs effectively", href: "https://code.claude.com/docs/en/costs",
            note: "/cost as an alias for /usage, the local-list-rate caveat, the $13/active day figure, per-setup spend controls, and rate-limit sizing" },
          { title: "Claude Code docs — Plugin marketplaces", href: "https://code.claude.com/docs/en/plugin-marketplaces",
            note: "strictKnownMarketplaces exact matching, version resolution order, and the managed marketplace restrictions" },
          { title: "Claude Code docs — Discover and install plugins", href: "https://code.claude.com/docs/en/discover-plugins",
            note: "auto-update defaults for third-party marketplaces, install scopes, and the 'Not used recently' grouping" },
          { title: "Claude Code docs — CLI reference", href: "https://code.claude.com/docs/en/cli-reference",
            note: "--setting-sources, --settings, --bare, --permission-mode and --strict-mcp-config" },
          { title: "Claude Code docs — Managed MCP configuration", href: "https://code.claude.com/docs/en/managed-mcp",
            note: "allowedMcpServers, deniedMcpServers and deploying a fixed managed-mcp.json" },
          { title: "Claude Code docs — Data usage", href: "https://code.claude.com/docs/en/data-usage",
            note: "retention and training posture by plan — the reason forceLoginOrgUUID matters more than it looks" },
          { title: "Claude Code docs — Feature availability", href: "https://code.claude.com/docs/en/feature-availability",
            note: "what Bedrock, Google Cloud's Agent Platform and Microsoft Foundry lose, including the analytics dashboard and server-managed settings" },
          { title: "AI Policy, Disclosure, and Human in the Loop", href: "https://arxiv.org/html/2605.16706",
            note: "118 of 1,000 popular repos have an AI policy; the 78% / 51% / 74% figures quoted in the review-policy section" },
          { title: "Baltes, Cheong & Treude — An Endless Stream of AI Slop", href: "https://arxiv.org/html/2603.27249v2",
            note: "the tragedy-of-the-commons framing: authoring gets cheaper, review and maintenance get more expensive, and the costs land on different people" },
        ]}
      />

      <PageNav href="/use-cases/team-governance" />
    </>
  );
}
