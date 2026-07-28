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
  StatGrid,
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Orchestration & automation",
  description:
    "Git worktrees, multi-agent patterns, claude -p in scripts, the GitHub Action and the Agent SDK — running Claude Code with no human at the keyboard, and what that costs you.",
};

const WORKTREE_BUILTIN = `# Start a session in an isolated worktree
claude --worktree feature-auth
claude -w feature-auth                # short form

# Worktree lands at .claude/worktrees/feature-auth/
# Branch is named worktree-feature-auth

# No name? Claude generates one, e.g. bright-running-fox
claude --worktree

# Branch from an existing PR — quote the # so the shell doesn't eat it
claude --worktree "#1234"
# fetches pull/1234/head from origin into .claude/worktrees/pr-1234`;

const WORKTREE_MANUAL = `# The portable version — works on any Claude Code version, any tool
git worktree add ../app-feature-a -b feature-a
git worktree add ../app-bugfix-123 bugfix-123

cd ../app-feature-a && npm install && claude   # fresh checkout: install deps
cd ../app-bugfix-123 && npm install && claude

git worktree list
git worktree remove ../app-feature-a`;

const WORKTREE_CONFIG = `{
  "worktree": {
    "baseRef": "head"
  }
}`;

const WORKTREE_INCLUDE = `.env
.env.local
config/secrets.json`;

const HEADLESS_BASICS = `# Plain text to stdout
claude -p "What does the auth module do?"

# Structured: a single JSON object with .result, .session_id, .total_cost_usd
claude -p "Summarize this project" --output-format json | jq -r '.result'

# Newline-delimited events, one JSON object per line, starting with system/init
claude -p "Explain recursion" --output-format stream-json --verbose --include-partial-messages

# Reproducible: skip auto-discovery of hooks, skills, plugins, MCP, CLAUDE.md
claude --bare -p "Summarize this file" --allowedTools "Read"

# stdin works like any other Unix tool (piped stdin is capped at 10MB)
cat build-error.txt | claude -p 'concisely explain the root cause of this build error' > out.txt`;

const HEADLESS_SCHEMA = `claude -p "Extract the main function names from auth.py" \\
  --output-format json \\
  --json-schema '{"type":"object","properties":{"functions":{"type":"array","items":{"type":"string"}}},"required":["functions"]}' \\
  | jq '.structured_output'`;

const ALLOWED_TOOLS = `claude -p "Look at my staged changes and create an appropriate commit" \\
  --allowedTools "Bash(git diff *),Bash(git log *),Bash(git status *),Bash(git commit *)"`;

const MIGRATE_SCRIPT = `#!/usr/bin/env bash
# migrate.sh — one Claude session per file, over a list you generated first.
# Usage: ./migrate.sh files.txt
# Requires: ANTHROPIC_API_KEY in the environment (--bare skips OAuth/keychain).
set -euo pipefail

LIST="\${1:?usage: migrate.sh <file-with-one-path-per-line>}"
INSTRUCTIONS="$(cat migration-brief.md)"
LOG="migration-$(date +%Y%m%d-%H%M%S).tsv"
total_cost=0
failures=0

while IFS= read -r file; do
  [ -z "$file" ] && continue
  [ -f "$file" ] || { echo "SKIP  $file (missing)"; continue; }

  # --bare so a teammate's ~/.claude hook can't change the result.
  # Fresh session per file: nothing from file 7 leaks into file 8.
  if out=$(claude --bare -p "$INSTRUCTIONS

File to migrate: $file" \\
      --allowedTools "Read,Edit,Bash(npx vitest run *)" \\
      --permission-mode acceptEdits \\
      --max-turns 20 \\
      --output-format json \\
      --json-schema '{"type":"object","properties":{"status":{"type":"string","enum":["OK","FAIL"]},"note":{"type":"string"}},"required":["status","note"]}' \\
      </dev/null 2>>migration-errors.log); then
    status=$(jq -r '.structured_output.status' <<<"$out")
    note=$(jq -r   '.structured_output.note'   <<<"$out")
    cost=$(jq -r   '.total_cost_usd // 0'      <<<"$out")
  else
    status=FAIL; note="claude exited non-zero"; cost=0
  fi

  total_cost=$(awk -v a="$total_cost" -v b="$cost" 'BEGIN { print a + b }')
  printf '%s\\t%s\\t%s\\n' "$file" "$status" "$note" | tee -a "$LOG"

  if [ "$status" = OK ]; then
    git add "$file" && git commit -q -m "migrate: $file"
  else
    git checkout -- "$file"            # leave the tree clean for the next file
    failures=$((failures + 1))
  fi
done < "$LIST"

echo "done — $failures failures, total cost USD $total_cost, log: $LOG"
exit $(( failures > 0 ))`;

const GH_WORKFLOW = `name: Claude Code

on:
  issue_comment:
    types: [created]
  pull_request_review_comment:
    types: [created]
  issues:
    types: [opened, assigned]
  pull_request_review:
    types: [submitted]

jobs:
  claude:
    if: |
      (github.event_name == 'issue_comment' && contains(github.event.comment.body, '@claude')) ||
      (github.event_name == 'pull_request_review_comment' && contains(github.event.comment.body, '@claude')) ||
      (github.event_name == 'pull_request_review' && contains(github.event.review.body, '@claude')) ||
      (github.event_name == 'issues' && (contains(github.event.issue.body, '@claude') || contains(github.event.issue.title, '@claude')))
    runs-on: ubuntu-latest
    timeout-minutes: 20
    concurrency:
      group: claude-\${{ github.event.issue.number || github.run_id }}
      cancel-in-progress: false
    permissions:
      contents: write
      pull-requests: write
      issues: write
      id-token: write
      actions: read # Required for Claude to read CI results on PRs
    steps:
      - name: Checkout repository
        uses: actions/checkout@v6
        with:
          fetch-depth: 1

      - name: Run Claude Code
        id: claude
        uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: \${{ secrets.ANTHROPIC_API_KEY }}
          claude_args: |
            --max-turns 10
            --model claude-sonnet-5
            --allowedTools "Bash(npm ci),Bash(npm run build),Bash(npm run test:*),Bash(npm run lint:*)"
            --append-system-prompt "Follow CLAUDE.md. New code needs tests. Do not add dependencies."`;

const GH_REVIEW = `name: Code Review

on:
  pull_request:
    types: [opened, synchronize]

jobs:
  review:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: \${{ secrets.ANTHROPIC_API_KEY }}
          plugin_marketplaces: "https://github.com/anthropics/claude-code.git"
          plugins: "code-review@claude-code-plugins"
          prompt: "/code-review:code-review \${{ github.repository }}/pull/\${{ github.event.pull_request.number }}"`;

const TRIAGE = `# Read-only triage: classify an issue, guess the owning module, emit JSON.
gh issue view "$1" --json title,body,labels \\
  | claude --bare -p "Classify this issue. Search the codebase for the likely owner module. Return JSON." \\
      --allowedTools "Read,Grep,Glob" \\
      --output-format json \\
      --json-schema '{"type":"object","properties":{"severity":{"type":"string"},"area":{"type":"string"},"likely_files":{"type":"array","items":{"type":"string"}}},"required":["severity","area","likely_files"]}' \\
  | jq -r '.structured_output | .severity + " / " + .area'`;

const SDK_TS = `import { query } from "@anthropic-ai/claude-agent-sdk";

for await (const message of query({
  prompt: "Find and fix the bug in auth.ts",
  options: { allowedTools: ["Read", "Edit", "Bash"] },
})) {
  console.log(message);
}`;

const SDK_PY = `import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions


async def main():
    async for message in query(
        prompt="Find and fix the bug in auth.py",
        options=ClaudeAgentOptions(allowed_tools=["Read", "Edit", "Bash"]),
    ):
        print(message)


asyncio.run(main())`;

const TEAMS_ENABLE = `{
  "env": {
    "CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS": "1"
  },
  "teammateMode": "auto"
}`;

const LADDER = [
  {
    rung: "0",
    name: "Interactive",
    what: "You read every tool call and approve edits",
    gate: "Your attention",
    tone: "var(--ok)",
  },
  {
    rung: "1",
    name: "Scoped unattended",
    what: "claude -p with --allowedTools and --max-turns",
    gate: "Permission rules + a machine-checkable verdict",
    tone: "var(--c-agent)",
  },
  {
    rung: "2",
    name: "Triggered in CI",
    what: "@claude on a PR, or a review job on every push",
    gate: "Branch protection + a human approving the PR",
    tone: "var(--warn)",
  },
  {
    rung: "3",
    name: "Scheduled / self-starting",
    what: "cron workflows, triage bots, nightly agents",
    gate: "Whatever you built — nothing is watching by default",
    tone: "var(--danger)",
  },
];

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Build the primitives"
        title="Orchestration & automation"
        minutes={28}
        accent="agent"
        tags={["worktrees", "claude -p", "GitHub Actions", "Agent SDK"]}
        lede={
          <>
            Everything else on this site assumes one human, one Claude, one conversation. This page
            removes the human: parallel sessions on your laptop, scripts that loop over two thousand
            files, an agent that answers <code>@claude</code> in a pull request. The mechanics are
            easy. Knowing when the throughput is real and when you have just manufactured a review
            queue is the hard part.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="ladder" title="What actually changes when nobody is watching">
          <Prose>
            <p>
              In an interactive session you are the safety system. You see the tool call before it
              runs, you notice the moment Claude starts editing a file it has no business touching,
              and you hit <code>Esc</code>. Every automation pattern on this page deletes that
              safety system and asks you to replace it with something mechanical: a permission rule,
              a test suite, a schema, a branch protection rule, a human reviewing a PR.
            </p>
            <p>
              So the useful question before any of this is not{" "}
              <em>&ldquo;can Claude do it unattended?&rdquo;</em> but{" "}
              <strong>what replaces me?</strong> If the honest answer is &ldquo;nothing, I will read
              the diff later,&rdquo; you have not automated anything. You have moved the work.
            </p>
          </Prose>

          <Figure
            title="The supervision ladder"
            caption="Each rung removes a human check and needs a mechanical one in its place. Most teams that regret their automation skipped from rung 0 to rung 3 in a single afternoon."
          >
            <ol className="min-w-[600px] space-y-2">
              {LADDER.map((l) => (
                <li
                  key={l.rung}
                  className="flex items-start gap-4 rounded-lg border border-line bg-surface p-3.5"
                >
                  <span
                    className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold"
                    style={{ background: `color-mix(in oklab, ${l.tone} 18%, transparent)`, color: l.tone }}
                  >
                    {l.rung}
                  </span>
                  <span className="w-[13ch] shrink-0 text-[13.5px] font-semibold text-fg">
                    {l.name}
                  </span>
                  <span className="flex-1 text-[12.5px] leading-snug text-muted">{l.what}</span>
                  <span className="w-[24ch] shrink-0 text-[12.5px] leading-snug text-faint">
                    gated by: {l.gate}
                  </span>
                </li>
              ))}
            </ol>
          </Figure>

          <Callout variant="key" title="The one rule that makes all of this work">
            <p>
              Give every unattended run a verdict a script can read. A test suite that exits
              non-zero, a JSON schema with a <code>status</code> field, a build that fails. Prose
              output from an agent nobody read is not a result, it is a to-do.
            </p>
          </Callout>
        </Section>

        <Section id="worktrees" title="Parallelism on one machine: git worktrees" kicker="RUNG 1">
          <Prose>
            <p>
              Two Claude sessions in the same checkout will fight. One rewrites a file the other is
              mid-edit on; the type checker one of them runs reflects the other one&rsquo;s
              half-finished work. Git worktrees fix this the boring way: separate directories,
              separate branches, one shared <code>.git</code>.
            </p>
            <p>
              Claude Code has first-class support. <code>--worktree</code> (short{" "}
              <code>-w</code>) creates the worktree and starts a session in it in one step.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={WORKTREE_BUILTIN}
            caption="Defaults worth memorizing: the worktree lands at .claude/worktrees/<name>/ and the branch is worktree-<name>. Add .claude/worktrees/ to your .gitignore before you do this once."
          />

          <Prose>
            <p>
              A worktree is a genuinely fresh checkout, which means two things people forget within
              five minutes of trying it. First, <strong>you have to install dependencies in it</strong>
              {" "}— no <code>node_modules</code>, no <code>.venv</code>. Second,{" "}
              <strong>your gitignored files are not there</strong>, so nothing that reads{" "}
              <code>.env</code> works. That second one has a fix: a <code>.worktreeinclude</code>{" "}
              file at the project root, in <code>.gitignore</code> syntax, listing files to copy into
              every new worktree. Only files that match <em>and</em> are gitignored get copied.
            </p>
          </Prose>

          <CodeBlock
            lang="text"
            code={WORKTREE_INCLUDE}
            filename=".worktreeinclude"
            caption="Copied into each new worktree. Yes, this means your secrets are now in more places on disk — a real trade-off, not a free win."
          />

          <Prose>
            <p>
              By default a new worktree branches from the repository&rsquo;s default branch on the
              remote. If you want it to carry your unpushed local commits instead, set the base ref
              to <code>head</code>.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={WORKTREE_CONFIG}
            filename=".claude/settings.json"
            caption={'"fresh" (the default) branches from the remote default branch; "head" branches from local HEAD.'}
          />

          <SubHeading>The manual version, which you should also know</SubHeading>
          <Prose>
            <p>
              Plain <code>git worktree</code> predates all of this and works everywhere, including
              with tooling that has never heard of Claude. Teach both; reach for whichever your team
              can debug at 4pm on a Friday.
            </p>
          </Prose>

          <CodeBlock lang="bash" code={WORKTREE_MANUAL} />

          <Callout variant="warn" title="Four gotchas the docs call out, in the order they bite">
            <ul>
              <li>
                <strong>Trust dialog.</strong> If you have never run Claude in that directory,{" "}
                <code>--worktree</code> exits with an error. Run <code>claude</code> once there to
                accept the trust prompt. Non-interactive <code>-p</code> runs skip the check.
              </li>
              <li>
                <strong>
                  <code>-p</code> runs are never cleaned up.
                </strong>{" "}
                There is no exit prompt in headless mode, so nothing removes the worktree. Remove
                them yourself with <code>git worktree remove</code> or your disk fills with dead
                branches.
              </li>
              <li>
                <strong>The periodic sweep does not save you.</strong> It removes subagent and
                background-session worktrees older than <code>cleanupPeriodDays</code>, and
                explicitly never removes ones you created with <code>--worktree</code>.
              </li>
              <li>
                <strong>Shared state is shared.</strong> Worktrees share <code>.git</code>,
                project-scope plugins, and permission approvals with the main checkout. Approving
                something in one worktree approves it everywhere.
              </li>
            </ul>
          </Callout>

          <SubHeading>When this pays off, and when it produces four half-finished branches</SubHeading>
          <Prose>
            <p>
              Worktrees pay off when the tasks are <strong>genuinely independent and individually
              small enough to finish</strong>. Three unrelated bug fixes: excellent. A feature, its
              tests, and its docs: bad, because they are one task with three phases and you will
              spend the afternoon merging your own agents against each other.
            </p>
            <p>
              The failure mode is specific and common. You fan out four sessions, cycle between them
              approving permission prompts, and each one is now 60% done and blocked on a question.
              You have four contexts to reload into your head and zero merged branches. Parallelism
              multiplies work-in-progress, and work-in-progress is not throughput.
            </p>
            <p>
              The honest bound is <strong>your review bandwidth, not the tool&rsquo;s
              concurrency</strong>. Every parallel session produces a diff a human has to read. Pick
              a number you can actually review in the same day — for most people that is two or
              three, not ten — and treat it as a hard cap. (Subagents can also run in their own
              worktree via <code>isolation: worktree</code>, which is the same idea one level down.)
            </p>
          </Prose>
        </Section>

        <Section id="patterns" title="Multi-agent patterns people actually run">
          <Prose>
            <p>
              Beyond raw parallelism, multiple sessions buy you something a single session cannot
              give you at any price: a second opinion that was not present when the code was
              written. The docs put it plainly —{" "}
              <em>a fresh context improves code review since Claude won&rsquo;t be biased toward
              code it just wrote.</em>
            </p>
          </Prose>

          <Table
            head={["Pattern", "How you run it", "Supervision it needs", "Honest cost"]}
            rows={[
              [
                <>Writer / reviewer</>,
                <>
                  Session A implements. Session B (or <code>/clear</code>, or a subagent) reviews
                  only the diff. Paste the findings back to A.
                </>,
                <>Low. You read one review, not two transcripts.</>,
                <>Roughly 1.3&times; a single session. The best value on this table.</>,
              ],
              [
                <>Fan-out review panel</>,
                <>
                  Three reviewers with different lenses — security, performance, test coverage —
                  each reporting separately.
                </>,
                <>
                  Medium. You have to triage three lists, and they overlap.
                </>,
                <>3&times; the review cost, plus your triage time.</>,
              ],
              [
                <>Parallel worktrees</>,
                <>
                  <code>claude -w</code> per task, unrelated work in each, you cycle between them.
                </>,
                <>
                  High. You are the scheduler, the permission gate and the merge conflict resolver.
                </>,
                <>Linear in sessions, but your attention is the scarce resource.</>,
              ],
              [
                <>Agent teams (manager + workers)</>,
                <>
                  A team lead spawns teammates that share a task list and message each other.
                  Experimental, off by default.
                </>,
                <>
                  High, and indirect. You supervise a lead that supervises workers.
                </>,
                <>
                  Documented at <strong>~7&times; the tokens</strong> of a standard session when
                  teammates run in plan mode.
                </>,
              ],
            ]}
            caption="Supervision is the column that decides whether a pattern survives contact with a real sprint."
          />

          <SubHeading>Writer / reviewer: start here</SubHeading>
          <Prose>
            <p>
              This is the pattern with the best ratio of value to ceremony, and it does not need a
              second terminal. Ask for the review in a subagent and the reading stays out of your
              context:
            </p>
            <blockquote className="border-l-2 border-line pl-4 text-[15px] italic text-muted">
              Use a subagent to review the rate limiter diff against PLAN.md. Check that every
              requirement is implemented, the listed edge cases have tests, and nothing outside the
              task&rsquo;s scope changed. Report gaps, not style preferences.
            </blockquote>
            <p>
              There is also a bundled <code>/code-review</code> skill that reviews the current diff
              in a fresh subagent and returns findings to the session. Use it before you write your
              own.
            </p>
          </Prose>

          <Callout variant="warn" title="Reviewers find problems because you asked them to">
            <p>
              A reviewer prompted to find gaps will usually report some, even when the work is
              sound. Chasing every finding leads to over-engineering: extra abstraction layers,
              defensive code, and tests for cases that cannot happen. Tell the reviewer to flag only
              gaps that affect correctness or the stated requirements, and treat the rest as
              optional. This is documented Anthropic guidance, and it is the single most common way
              a review loop makes a codebase worse.
            </p>
          </Callout>

          <SubHeading>Agent teams: real, experimental, and expensive</SubHeading>
          <Prose>
            <p>
              Agent teams are the official manager-and-workers implementation: a team lead, several
              teammates, a shared task list and a mailbox so teammates can message each other
              directly rather than reporting only upward. It is off by default.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={TEAMS_ENABLE}
            filename="~/.claude/settings.json"
            caption={
              'teammateMode controls display: "in-process" (default), "auto", "tmux", or "iterm2". Split panes are not supported in the VS Code integrated terminal, Windows Terminal, or Ghostty.'
            }
          />

          <Grid cols={2}>
            <Card eyebrow="Documented sizing" title="Three focused beats five scattered" accent="agent">
              <ul>
                <li>Start with 3&ndash;5 teammates for most workflows.</li>
                <li>5&ndash;6 tasks per teammate keeps everyone busy.</li>
                <li>15 independent tasks? Three teammates is a good starting point.</li>
                <li>Two teammates editing the same file leads to overwrites. Partition by file.</li>
              </ul>
            </Card>
            <Card eyebrow="Documented limits" title="Read these before you demo it" accent="agent">
              <ul>
                <li>
                  <code>/resume</code> and <code>/rewind</code> do not restore in-process teammates.
                </li>
                <li>Task status can lag; a teammate that forgets to mark a task done blocks its dependents.</li>
                <li>One team per session, no nested teams, the lead is fixed for the session.</li>
                <li>
                  Teammates inherit the lead&rsquo;s permission mode. If the lead runs with{" "}
                  <code>--dangerously-skip-permissions</code>, all teammates do too.
                </li>
              </ul>
            </Card>
          </Grid>

          <Prose>
            <p>
              The genuinely interesting use is not throughput, it is{" "}
              <strong>defeating anchoring</strong>. Sequential investigation is biased: once one
              theory has been explored, everything after it is evaluated relative to that theory.
              Spawning several teammates on competing hypotheses and telling them to argue produces
              a different shape of answer than one agent thinking harder. For a nasty production
              bug that is worth 7&times; the tokens. For &ldquo;implement these four endpoints,&rdquo;
              it is not.
            </p>
          </Prose>
        </Section>

        <Section id="headless" title="Headless mode: claude -p" kicker="RUNG 1">
          <Prose>
            <p>
              <code>-p</code> (or <code>--print</code>) turns Claude Code into a Unix command. It
              reads stdin, writes stdout, and takes every CLI flag an interactive session takes. This
              is the substrate under the GitHub Action, under pre-commit hooks, under every batch
              job in this section.
            </p>
          </Prose>

          <CodeBlock lang="bash" code={HEADLESS_BASICS} caption="The four shapes you will use: text, json, stream-json, and piped stdin." />

          <Table
            head={["Output format", "Shape", "Use it when"]}
            rows={[
              [
                <>
                  <code>text</code> (default)
                </>,
                <>Plain prose on stdout</>,
                <>A human reads it, or you grep it. Fine for a one-liner, bad for a pipeline.</>,
              ],
              [
                <>
                  <code>json</code>
                </>,
                <>
                  One object: <code>result</code>, <code>session_id</code>,{" "}
                  <code>total_cost_usd</code> and a per-model cost breakdown
                </>,
                <>
                  Any script. <code>total_cost_usd</code> is how you track spend per invocation
                  without opening a dashboard.
                </>,
              ],
              [
                <>
                  <code>json</code> + <code>--json-schema</code>
                </>,
                <>
                  Same object, plus your validated shape in <code>structured_output</code>
                </>,
                <>
                  The downstream step must not parse prose. Note the field is{" "}
                  <code>structured_output</code>, <em>not</em> <code>result</code>.
                </>,
              ],
              [
                <>
                  <code>stream-json</code>
                </>,
                <>
                  One JSON object per line, starting with a <code>system/init</code> event, ending
                  with a <code>result</code> message
                </>,
                <>
                  You need progress before completion, or you are building a UI. Requires{" "}
                  <code>--verbose</code>.
                </>,
              ],
            ]}
          />

          <CodeBlock
            lang="bash"
            code={HEADLESS_SCHEMA}
            tone="good"
            label="Machine-readable"
            caption="An invalid schema now fails loudly with 'Error: --json-schema is not a valid JSON Schema'. Before v2.1.205 it was silently ignored and you got prose back."
          />

          <SubHeading>--bare: the flag most CI pipelines should be using</SubHeading>
          <Prose>
            <p>
              By default <code>claude -p</code> loads the same context an interactive session would:
              hooks, skills, plugins, MCP servers, auto memory, CLAUDE.md — from the working
              directory <em>and</em> from <code>~/.claude</code>. In CI that means the result
              depends on whatever happened to be configured on the machine.{" "}
              <code>--bare</code> skips all of it. A hook in a teammate&rsquo;s{" "}
              <code>~/.claude</code> or an MCP server in the project&rsquo;s <code>.mcp.json</code>{" "}
              will not run, because bare mode never reads them.
            </p>
            <p>
              The cost is that you now load context explicitly:{" "}
              <code>--append-system-prompt</code> or <code>--append-system-prompt-file</code> for
              instructions, <code>--settings</code> for settings, <code>--mcp-config</code> for MCP
              servers, <code>--agents</code> for subagents, <code>--plugin-dir</code> or{" "}
              <code>--plugin-url</code> for a plugin. Bare mode also skips OAuth and keychain reads,
              so authentication has to come from <code>ANTHROPIC_API_KEY</code> or an{" "}
              <code>apiKeyHelper</code> in the JSON you pass to <code>--settings</code>. The docs
              call it the recommended mode for scripted and SDK calls, and say it will become the
              default for <code>-p</code> in a future release.
            </p>
          </Prose>

          <SubHeading>Permissions and exit status</SubHeading>
          <Prose>
            <p>
              Unattended runs need a permission story, and <code>--allowedTools</code> is the
              precise one. It uses the same permission rule syntax as settings, and{" "}
              <strong>the space before the star matters</strong>: <code>Bash(git diff *)</code>{" "}
              matches any command starting with <code>git diff</code>, while{" "}
              <code>Bash(git diff*)</code> would also match <code>git diff-index</code>.
            </p>
          </Prose>

          <CodeBlock lang="bash" code={ALLOWED_TOOLS} />

          <Prose>
            <p>
              For a session-wide baseline instead of an enumerated list, pass a permission mode.{" "}
              <code>dontAsk</code> denies anything not in your <code>permissions.allow</code> rules
              or the read-only command set, which is the right default for locked-down CI.{" "}
              <code>acceptEdits</code> writes files without prompting and auto-approves{" "}
              <code>mkdir</code>, <code>touch</code>, <code>mv</code>, <code>cp</code> — but other
              shell commands still need an allow rule, and the run aborts when one is attempted
              without it. <code>auto</code> is classifier-gated, and in <code>-p</code> mode it
              aborts if the classifier repeatedly blocks actions, since there is no human to fall
              back to.
            </p>
            <p>
              On exit status: treat a non-zero exit as &ldquo;this run did not produce a usable
              result&rdquo; and nothing more specific. Exceeding the 10MB stdin cap exits non-zero
              with a clear error; an invalid <code>--json-schema</code> exits with a diagnostic; a
              SIGTERM (from <code>kill</code>, a process supervisor, or an SDK host closing the
              session) aborts the turn, terminates the process tree of any running Bash command,
              runs <code>SessionEnd</code> hooks and exits with <strong>code 143</strong>. What you
              should <em>not</em> do is infer &ldquo;the migration succeeded&rdquo; from exit 0 —
              that is what the JSON verdict is for.
            </p>
          </Prose>

          <Callout variant="note" title="Background tasks and the five-second rule">
            <p>
              If Claude starts a background Bash task during a <code>-p</code> run — a dev server, a
              watch build — that shell is terminated about five seconds after the final result, so a
              task finishing right after the result can still deliver output. Background subagents
              are exempt and <code>claude -p</code> waits for them, capped at ten minutes by default
              (tunable via <code>CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS</code>) so a stuck agent
              cannot hold your pipeline open forever.
            </p>
          </Callout>
        </Section>

        <Section id="batch" title="A batch migration that survives file 400">
          <Prose>
            <p>
              The documented recipe is three steps, and the order is the whole trick.{" "}
              <strong>One:</strong> have Claude generate the task list — &ldquo;list all 2,000 Python
              files that need migrating&rdquo; — into a plain text file.{" "}
              <strong>Two:</strong> loop <code>claude -p</code> over it.{" "}
              <strong>Three:</strong> run it on two or three files first, fix the prompt based on what
              goes wrong, and only then run the full set. Skipping step three is how you buy 2,000
              files of a consistent mistake.
            </p>
            <p>
              Here is the loop with the engineering hygiene the docs leave as an exercise: a fresh
              session per file, a machine-readable verdict, a commit per file so a bad batch reverts
              file by file, a running cost total, and a non-zero exit if anything failed.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={MIGRATE_SCRIPT}
            filename="scripts/migrate.sh"
            numbered
            caption="migration-brief.md holds the actual instructions — keeping the prompt in a versioned file means you can diff it after a bad batch and see exactly what you asked for."
          />

          <Checklist
            title="Before you point this at 2,000 files"
            items={[
              <>
                Run it on <strong>three files</strong> and read all three diffs by hand. Not
                skim &mdash; read.
              </>,
              <>
                Confirm the <code>FAIL</code> path actually leaves the working tree clean. A loop
                that half-edits and moves on is worse than one that crashes.
              </>,
              <>
                Cap concurrency if you parallelize with <code>xargs -P</code>. The costs page
                publishes per-user rate recommendations by team size; a 32-way fan-out will find
                them.
              </>,
              <>
                Estimate spend from the pilot: multiply the <code>total_cost_usd</code> of three
                files by the file count before you commit to the batch.
              </>,
              <>
                Decide who reviews 2,000 commits, and when, <em>before</em> you generate them.
              </>,
            ]}
          />

          <Callout variant="tip" title="The mechanical-verdict trick generalizes">
            <p>
              Anything you can express as &ldquo;run this per item, return OK or FAIL&rdquo; fits
              this shape: dead-code sweeps, adding missing test IDs, normalizing license headers,
              regenerating fixtures. What does <em>not</em> fit is anything where correctness needs
              cross-file judgment — the loop gives each session one file and no memory of the others.
            </p>
          </Callout>
        </Section>

        <Section id="ci" title="CI: @claude, automated review, and issue triage" kicker="RUNG 2">
          <Prose>
            <p>
              The GitHub Action is <code>anthropics/claude-code-action@v1</code>, built on the same
              Agent SDK. The fastest setup is <code>/install-github-app</code> from a Claude Code
              terminal, which installs the GitHub App and walks you through the workflow file and
              the API key secret. You need repository admin, and the app requests read &amp; write on{" "}
              <strong>Contents</strong>, <strong>Issues</strong> and <strong>Pull requests</strong>.
            </p>
            <p>
              Here is a complete <code>@claude</code> workflow. It is the shipped example from the
              action repository with a timeout and a concurrency group added, because the defaults
              have neither.
            </p>
          </Prose>

          <CodeBlock
            lang="yaml"
            code={GH_WORKFLOW}
            filename=".github/workflows/claude.yml"
            numbered
            caption="actions: read is not optional if you want Claude to read CI results on the PR. id-token: write is what OIDC needs — keep it even on the direct-API path if you may move to Bedrock or Vertex later."
          />

          <Prose>
            <p>
              With that in place, <code>@claude implement this feature based on the issue
              description</code> in an issue body, or <code>@claude fix the TypeError in the user
              dashboard</code> in a PR comment, starts a run. The action auto-detects interactive
              mode (respond to a mention) versus automation mode (a <code>prompt</code> input runs
              immediately), which is why the v1 migration deleted the old <code>mode</code> input.
            </p>
            <p>
              For review on every PR without anyone typing a trigger, run a skill instead. This one
              installs the official <code>code-review</code> plugin and invokes its skill:
            </p>
          </Prose>

          <CodeBlock
            lang="yaml"
            code={GH_REVIEW}
            filename=".github/workflows/code-review.yml"
            caption="prompt accepts a skill invocation as well as plain text. For a skill in your own repo, run actions/checkout first and pass /skill-name."
          />

          <SubHeading>Issue triage, read-only</SubHeading>
          <Prose>
            <p>
              Triage is the best first automation because it is <strong>additive</strong>: the agent
              labels and routes, it does not change code, and a wrong answer costs someone ten
              seconds. Build it out of documented parts rather than installing a community bot.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={TRIAGE}
            tone="good"
            label="Read-only by construction"
            caption="Three deliberate choices: --bare for reproducibility, an allowlist with no Edit or Write in it, and a schema so the next step never parses prose."
          />

          <SubHeading>Security posture: what the agent can actually do</SubHeading>

          <Table
            head={["Concern", "What is true", "What you should do"]}
            rows={[
              [
                <>Credentials</>,
                <>
                  <code>ANTHROPIC_API_KEY</code> lives in repository secrets. Bedrock and Vertex use
                  OIDC instead, with no long-lived key stored at all.
                </>,
                <>
                  Never hardcode a key in a workflow. On Bedrock/Vertex prefer OIDC and a
                  repository-scoped IAM role or service account.
                </>,
              ],
              [
                <>Repo access</>,
                <>
                  The GitHub App gets a short-lived token scoped to that repository, with
                  Contents/Issues/Pull requests read &amp; write.
                </>,
                <>
                  Grant workflow <code>permissions:</code> at the job level, not the workflow level,
                  and remove any your job does not use.
                </>,
              ],
              [
                <>What it can push</>,
                <>
                  Claude commits its changes to a new branch and gives you a PR link. Merging is
                  yours.
                </>,
                <>
                  Turn on branch protection with a required human review. That rule, not the agent
                  configuration, is what actually keeps generated code out of main.
                </>,
              ],
              [
                <>Untrusted contributors</>,
                <>
                  A PR from a fork can contain instructions aimed at the agent. The action strips
                  HTML comments, invisible characters, markdown image alt text, hidden HTML
                  attributes and HTML entities.
                </>,
                <>
                  Do not check out an untrusted ref into the workspace root. For{" "}
                  <code>pull_request_target</code>, check out the base ref at the root and put the
                  head ref in a subdirectory via <code>--add-dir</code>. On public repos, allowlist
                  which actors can trigger it.
                </>,
              ],
              [
                <>CI on Claude&rsquo;s commits</>,
                <>
                  If commits are attributed to the Actions user, your other workflows will not fire
                  on them. Claude opens a PR and CI silently never runs.
                </>,
                <>
                  Use the GitHub App or your own custom app, not the default Actions user. This is
                  the number one silent failure in this whole setup.
                </>,
              ],
              [
                <>Runaway cost</>,
                <>
                  A loop with no cap will keep taking turns. GitHub Actions minutes are billed on
                  top of tokens.
                </>,
                <>
                  Set <code>--max-turns</code> in <code>claude_args</code>,{" "}
                  <code>timeout-minutes</code> on the job, and a <code>concurrency</code> group so
                  ten comments do not start ten runs.
                </>,
              ],
            ]}
            caption="Sources: the GitHub Actions doc and the action repository's own security guide."
          />

          <StatGrid
            stats={[
              { value: "~$13", label: "Per developer, per active day", note: "documented enterprise average" },
              { value: "$150–250", label: "Per developer, per month", note: "documented enterprise average" },
              { value: "<$30", label: "Per active day for 90% of users", note: "the tail is thin but real" },
              { value: "~7×", label: "Agent teams token multiplier", note: "teammates in plan mode" },
            ]}
          />

          <Prose>
            <p>
              Those are the documented baselines, and they are the numbers to plan against. Treat the
              five-figure horror stories circulating in blog roundups as unverified: the useful,
              defensible point is that{" "}
              <strong>workflow choice moves cost by an order of magnitude</strong>, so cost is a
              design variable you control — model choice, session hygiene, whether you run agent
              teams — and not a fixed tax.
            </p>
          </Prose>
        </Section>

        <Section id="bottleneck" title="The part where automation makes things worse">
          <Callout variant="danger" title="An agent that opens 40 PRs a week is not a productivity gain">
            <p>
              Automation multiplies throughput and mistakes by the same factor. The constraint on a
              healthy codebase was never how fast changes could be written — it was how fast a
              competent human could understand and accept them. Every rung you climb on the
              supervision ladder moves work from <em>producing</em> to <em>reviewing</em>, and review
              is the side that does not parallelize.
            </p>
            <p>
              A qualitative study of 1,154 Reddit and Hacker News posts (Baltes, Cheong &amp; Treude,
              2026) coded developer complaints about AI-generated contributions and found review
              friction and quality degradation to be dominant themes, framing the whole dynamic as a
              tragedy of the commons: individual speed gains externalize review and maintenance
              costs onto maintainers. The tone of the corpus is not subtle — the authors coded 155
              instances of sarcastic skepticism.
            </p>
          </Callout>

          <Quote author="Developer quoted in Baltes, Cheong & Treude (2026)" href="https://arxiv.org/html/2603.27249v2">
            The development time has been shortened but the team now needs to spend more time to
            review. Doesn&rsquo;t look like any benefit.
          </Quote>

          <Prose>
            <p>
              The response that works is not &ldquo;review faster.&rdquo; It is{" "}
              <strong>move the human review upstream</strong>, to the plan or the spec, where one
              page of reading controls thousands of lines of output. Approving a migration brief
              before the loop runs is cheap. Reading 2,000 generated diffs after it runs is not, and
              you will not do it.
            </p>
            <p>
              The second response is to make automation <strong>additive rather than
              productive</strong> wherever you can. Triage bots, label suggestions, review comments,
              a failing check with an explanation — none of these add code to review. That is why
              they are the automations that stick, and why the &ldquo;agent that ships features
              overnight&rdquo; demo usually does not survive the second month.
            </p>
          </Prose>

          <Callout variant="class" title="Discussion prompt for the class">
            <p>
              Ask the room: if your team merged 3&times; more PRs next quarter with the same
              headcount, what breaks first? Almost nobody answers &ldquo;nothing.&rdquo; Whatever
              they name is the thing to automate <em>before</em> the code generation, not after.
            </p>
          </Callout>

          <Prose>
            <p>
              One more honest note, from a practitioner who built exactly the auto-review loop
              described above: instructions in a system prompt are advisory. Asked whether Claude
              follows them, Nick Tune&rsquo;s answer was that if your definition is &ldquo;will
              follow always&rdquo; or even &ldquo;will follow most of the time,&rdquo; then it is
              inaccurate. That is precisely why his review enforcement lives in a{" "}
              <code>Stop</code> hook and not in a prompt. If your automation depends on the model
              choosing to do something every time, it is not automation. See{" "}
              <Link href="/building/hooks">Hooks</Link> for the deterministic version, and{" "}
              <Link href="/foundations/choosing">Which primitive do I use?</Link> for when to reach
              for which.
            </p>
          </Prose>
        </Section>

        <Section id="sdk" title="When to reach for the Agent SDK">
          <Prose>
            <p>
              The Claude Agent SDK gives you the same tools, agent loop and context management that
              power Claude Code, programmable in Python and TypeScript. Both packages bundle a
              native Claude Code binary for your platform, so you do not install Claude Code
              separately. For any other language, the documented answer is to run the CLI
              programmatically with <code>-p</code> and <code>--output-format json</code> — which is
              exactly what every script above does.
            </p>
          </Prose>

          <Grid cols={2}>
            <Card eyebrow="TypeScript" title="npm install @anthropic-ai/claude-agent-sdk" accent="agent">
              <p>
                Async iterator over messages. Same tool names, same permission syntax as the CLI.
              </p>
            </Card>
            <Card eyebrow="Python 3.10+" title="pip install claude-agent-sdk" accent="agent">
              <p>
                Same surface, snake_case options (<code>allowed_tools</code>,{" "}
                <code>mcp_servers</code>, <code>setting_sources</code>).
              </p>
            </Card>
          </Grid>

          <CodeBlock lang="typescript" code={SDK_TS} filename="agent.ts" />
          <CodeBlock lang="python" code={SDK_PY} filename="agent.py" />

          <Prose>
            <p>
              What carries over from your CLI setup is the point: skills in{" "}
              <code>.claude/skills/*/SKILL.md</code>, memory in <code>CLAUDE.md</code>, hooks as
              callback functions, subagents via an <code>agents</code> option, MCP servers with the
              same <code>mcp__server__tool</code> permission syntax. With default options the SDK
              loads these from <code>.claude/</code> in the working directory and{" "}
              <code>~/.claude/</code>; restrict that with <code>setting_sources</code> (Python) or{" "}
              <code>settingSources</code> (TypeScript). A plugin you built for the CLI drops into an
              SDK agent unchanged, which is what makes{" "}
              <Link href="/building/plugins">packaging your standards as a plugin</Link> a durable
              decision rather than a CLI-specific trick.
            </p>
          </Prose>

          <Table
            head={["Compared with", "The difference", "Reach for the SDK when"]}
            rows={[
              [
                <>The Claude Code CLI</>,
                <>
                  Same capabilities, different interface. CLI for interactive development and
                  one-off tasks; SDK for CI/CD, custom applications and production automation.
                </>,
                <>
                  You need to intercept decisions in code — a <code>canUseTool</code> callback, a
                  hook as a function, streaming into your own UI. If a bash loop around{" "}
                  <code>claude -p</code> covers it, stop there.
                </>,
              ],
              [
                <>The Anthropic Client SDK</>,
                <>
                  The Client SDK gives you direct API access: you send prompts and implement tool
                  execution yourself. The Agent SDK gives you Claude with built-in tool execution.
                </>,
                <>
                  You want the file, bash and search tools plus the agent loop, rather than building
                  and maintaining them.
                </>,
              ],
              [
                <>Managed Agents</>,
                <>
                  Managed Agents is a hosted REST API on Anthropic infrastructure with a managed
                  sandbox per session; the Agent SDK runs the loop in your own process against your
                  filesystem.
                </>,
                <>
                  You need the agent to touch your machines. The documented path is prototype
                  locally with the SDK, then move to Managed Agents for production.
                </>,
              ],
            ]}
          />

          <Callout variant="note" title="Naming, if you ship this to customers">
            <p>
              Anthropic permits &ldquo;Claude Agent&rdquo;, &ldquo;Claude&rdquo;, and
              &ldquo;{"{YourAgentName}"} Powered by Claude&rdquo;. It does not permit calling your
              product &ldquo;Claude Code&rdquo; or &ldquo;Claude Code Agent&rdquo;, or reusing Claude
              Code branded visual elements. Worth knowing before the marketing site is built.
            </p>
          </Callout>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            Before automating anything, answer <strong>what replaces me?</strong> If nothing does,
            you moved the work rather than removing it.
          </>,
          <>
            <code>claude -w feature-x</code> gives you an isolated worktree at{" "}
            <code>.claude/worktrees/</code> on branch <code>worktree-feature-x</code>. Install deps
            in it, gitignore the directory, and clean up <code>-p</code> runs yourself.
          </>,
          <>
            Cap parallel sessions at what you can review the same day. Four 60%-done branches is
            negative progress, and the honest bound is your review bandwidth, not the tool.
          </>,
          <>
            In scripts use <code>--bare</code> for reproducibility, <code>--allowedTools</code> with
            the space before the star, and <code>--json-schema</code> so the next step never parses
            prose. Read the verdict, not the exit code.
          </>,
          <>
            In CI: <code>--max-turns</code>, <code>timeout-minutes</code>, a concurrency group, the
            GitHub App rather than the Actions user, and branch protection with a required human
            review as the real gate.
          </>,
          <>
            Reach for the Agent SDK when you need callbacks and programmatic control. A loop around{" "}
            <code>claude -p</code> covers more cases than people expect.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Run Claude Code programmatically",
            href: "https://code.claude.com/docs/en/headless",
            note: "-p, output formats, --bare, --json-schema, permission modes, background-task and SIGTERM behavior (exit 143)",
          },
          {
            title: "Claude Code docs — Git worktrees",
            href: "https://code.claude.com/docs/en/worktrees",
            note: "--worktree/-w, default paths and branch names, .worktreeinclude, worktree.baseRef, cleanup rules",
          },
          {
            title: "Claude Code docs — Agent teams",
            href: "https://code.claude.com/docs/en/agent-teams",
            note: "manager + workers, teammateMode, sizing guidance, documented limitations",
          },
          {
            title: "Claude Code docs — GitHub Actions",
            href: "https://code.claude.com/docs/en/github-actions",
            note: "action inputs, beta→v1 migration, Bedrock/Vertex OIDC setup, cost controls, troubleshooting",
          },
          {
            title: "anthropics/claude-code-action — examples/claude.yml",
            href: "https://github.com/anthropics/claude-code-action/blob/main/examples/claude.yml",
            note: "the shipped workflow this page's YAML is based on",
          },
          {
            title: "claude-code-action — security model",
            href: "https://github.com/anthropics/claude-code-action/blob/main/docs/security.md",
            note: "short-lived scoped token, prompt-injection sanitization, the untrusted-ref rule for pull_request_target",
          },
          {
            title: "Claude Code docs — Automated code review",
            href: "https://code.claude.com/docs/en/code-review",
            note: "review on every PR without a trigger phrase",
          },
          {
            title: "Claude Code docs — Agent SDK overview",
            href: "https://code.claude.com/docs/en/agent-sdk/overview",
            note: "install, minimal agent, what carries over from Claude Code, SDK vs CLI vs Managed Agents",
          },
          {
            title: "Claude Code docs — Manage costs",
            href: "https://code.claude.com/docs/en/costs",
            note: "$13/developer/active day, $150–250/month, the ~7x agent-teams multiplier, documented mitigations",
          },
          {
            title: "Claude Code docs — Best practices",
            href: "https://code.claude.com/docs/en/best-practices",
            note: "fan out across files, writer/reviewer, the adversarial-review anti-pattern warning",
          },
          {
            title: "Claude Code docs — CLI reference",
            href: "https://code.claude.com/docs/en/cli-reference",
            note: "the full flag list, including --max-turns and the --allowed-tools alias",
          },
          {
            title: "Baltes, Cheong & Treude — An Endless Stream of AI Slop",
            href: "https://arxiv.org/html/2603.27249v2",
            note: "grounded-theory coding of 1,154 Reddit/HN posts on review friction from AI-generated contributions",
          },
          {
            title: "Nick Tune — Auto-reviewing Claude's code",
            href: "https://www.oreilly.com/radar/auto-reviewing-claudes-code/",
            note: "a Stop-hook review loop, and the honest finding that system-prompt instructions are advisory",
          },
        ]}
      />

      <PageNav href="/building/orchestration" />
    </>
  );
}
