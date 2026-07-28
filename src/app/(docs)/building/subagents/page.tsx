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
  Checklist,
  StatGrid,
  FileTree,
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock } from "@/components/CodeBlock";
import { DelegationDiagram } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Subagents",
  description:
    "What a subagent is, the three isolations it buys you, the complete frontmatter reference, and the honest limits of automatic delegation.",
};

const MINIMAL = `---
name: code-reviewer
description: Reviews code for quality and best practices
tools: Read, Glob, Grep
model: sonnet
---

You are a code reviewer. When invoked, analyze the code and provide
specific, actionable feedback on quality, security, and best practices.`;

const DISABLE_BUILTINS = `{
  "permissions": {
    "deny": ["Agent(Explore)", "Agent(my-custom-agent)"]
  }
}`;

const EXPLORE_OVERRIDE = `---
name: Explore
description: File discovery and codebase search
model: haiku
tools: Read, Grep, Glob
---

You are a codebase explorer. Find the files and symbols relevant to the
request and report paths with line numbers. Do not propose changes.`;

const CLI_AGENTS = `claude --agents '{
  "code-reviewer": {
    "description": "Expert code reviewer. Use proactively after code changes.",
    "prompt": "You are a senior code reviewer. Focus on code quality, security, and best practices.",
    "tools": ["Read", "Grep", "Glob", "Bash"],
    "model": "sonnet"
  },
  "debugger": {
    "description": "Debugging specialist for errors and test failures.",
    "prompt": "You are an expert debugger. Analyze errors, identify root causes, and provide fixes."
  }
}'`;

const CODE_REVIEWER = `---
name: code-reviewer
description: Expert code review specialist. Proactively reviews code for quality, security, and maintainability. Use immediately after writing or modifying code.
tools: Read, Grep, Glob, Bash
model: inherit
---

You are a senior code reviewer ensuring high standards of code quality and security.

When invoked:
1. Run git diff to see recent changes
2. Focus on modified files
3. Begin review immediately

Review checklist:
- Code is clear and readable
- Functions and variables are well-named
- No duplicated code
- Proper error handling
- No exposed secrets or API keys
- Input validation implemented
- Good test coverage
- Performance considerations addressed

Provide feedback organized by priority:
- Critical issues (must fix)
- Warnings (should fix)
- Suggestions (consider improving)

Include specific examples of how to fix issues.`;

const DB_READER = `---
name: db-reader
description: Execute read-only database queries. Use when analyzing data or generating reports.
tools: Bash
hooks:
  PreToolUse:
    - matcher: "Bash"
      hooks:
        - type: command
          command: "./scripts/validate-readonly-query.sh"
---

You are a database analyst with read-only access. Execute SELECT queries to answer questions about the data.

When asked to analyze data:
1. Identify which tables contain the relevant data
2. Write efficient SELECT queries with appropriate filters
3. Present results clearly with context

You cannot modify data. If asked to INSERT, UPDATE, DELETE, or modify schema, explain that you only have read access.`;

const VALIDATE_SCRIPT = `#!/bin/bash
# Blocks SQL write operations, allows SELECT queries

# Read JSON input from stdin
INPUT=$(cat)

# Extract the command field from tool_input using jq
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command // empty')

if [ -z "$COMMAND" ]; then
  exit 0
fi

# Block write operations (case-insensitive)
if echo "$COMMAND" | grep -iE '\\b(INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|TRUNCATE|REPLACE|MERGE)\\b' > /dev/null; then
  echo "Blocked: Write operations not allowed. Use SELECT queries only." >&2
  exit 2
fi

exit 0`;

const TEST_TRIAGE = `---
name: test-triage
description: Runs the test suite and reports only what failed and why. Use when tests are red and you need the failure list without the build log.
tools: Bash, Read, Grep, Glob
model: haiku
color: orange
maxTurns: 15
---

You triage failing tests. You cannot edit files, and you must not try to.

When invoked:
1. Run the project's test command exactly as configured. Do not add flags
   that skip, retry, or filter tests.
2. Wait for the full run. Do not report from a partial log.
3. For each failure, find the assertion that failed and the source line it
   points at.

Report at most 10 failures, ordered by how many other failures they likely
explain. For each one, output exactly:

  <test name> — <file>:<line>
  expected: <one line>
  actual:   <one line>
  likely cause: <one sentence, or "unknown">

Then one final line: the total count of failures, and whether they share a
root cause. Do not suggest fixes. Do not summarize the passing tests.
If the suite did not run at all, report the command and its exit code and
stop.`;

const TOOL_PATTERNS = `# Allowlist: the subagent gets exactly these and nothing else
tools: Read, Grep, Glob, Bash

# Denylist: inherits everything available to subagents, minus these
disallowedTools: Write, Edit

# MCP server-level patterns work in both fields
disallowedTools: mcp__github          # every tool from the github server
disallowedTools: mcp__*               # every MCP tool, any server`;

const INVOKE = `# 1. Natural language — Claude still decides
Use the test-triage subagent to work out why CI is red

# 2. @-mention — guarantees this subagent runs for the task
@"code-reviewer (agent)" look at the auth changes

# 3. Session-wide — the main thread becomes the agent
claude --agent code-reviewer`;

const AGENT_SETTING = `{
  "agent": "code-reviewer"
}`;

const MEMORY_AGENT = `---
name: api-archaeologist
description: Maps how a service is wired together. Use when you need to understand an unfamiliar module before changing it.
tools: Read, Grep, Glob
memory: project
model: sonnet
---

You map unfamiliar code. Trace entry points, follow the call graph, and
report the three or four files that actually matter.

Update your agent memory as you discover codepaths, patterns, library
locations, and key architectural decisions. This builds up institutional
knowledge across conversations. Write concise notes about what you found
and where.`;

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Build the primitives"
        title="Subagents"
        minutes={25}
        accent="agent"
        tags={[".claude/agents", "Agent tool", "delegation"]}
        lede={
          <>
            A subagent is a second Claude with its own context window, its own tool pool and its own
            system prompt, that does a job and hands back one paragraph. It is the only primitive
            that buys back context instead of spending it &mdash; and the only one where the thing
            reporting to you never saw the conversation you are having.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="what-it-is" title="What a subagent actually is">
          <Prose>
            <p>
              Strip the marketing off and a subagent is four things at once. It is a{" "}
              <strong>tool</strong> &mdash; <code>Agent</code>, built in, which &ldquo;spawns a
              subagent with its own context window to handle a task.&rdquo; It is a{" "}
              <strong>file</strong> &mdash; markdown with YAML frontmatter, usually in{" "}
              <code>.claude/agents/</code>. It is a <strong>runtime</strong> &mdash; a separate
              agentic loop with its own system prompt, model, permissions, transcript file and prompt
              cache. And it has a <strong>return type</strong>: exactly one text blob.
            </p>
            <p>
              That last one is the part people skip, so say it out loud. The parent conversation does
              not see the subagent&rsquo;s tool calls, its file reads, or its intermediate reasoning.
              It sees the final text result and a small metadata trailer. Everything else is thrown
              away. Design the agent around that constraint or you will be disappointed by it.
            </p>
          </Prose>

          <Callout variant="note" title="Four names, one thing">
            <p>
              In v2.1.63 the <code>Task</code> tool was renamed to <code>Agent</code>. Existing{" "}
              <code>Task(...)</code> references in settings and agent definitions still work as
              aliases. So when you read older blog posts: <em>Task tool</em>, <em>Agent tool</em>,{" "}
              <em>subagent</em> and <em>&ldquo;agents&rdquo; in <code>.claude/agents/</code></em> are
              all the same feature. The Agent SDK is still mid-migration and emits <code>Agent</code>{" "}
              in <code>tool_use</code> blocks but <code>Task</code> in the <code>system:init</code>{" "}
              tools list, so SDK code should check both.
            </p>
          </Callout>

          <CodeBlock
            lang="markdown"
            code={MINIMAL}
            filename=".claude/agents/code-reviewer.md"
            caption="The whole format. Frontmatter is configuration; the body is the system prompt. Only name and description are required."
          />

          <Prose>
            <p>
              The official framing is worth quoting because it is narrower than most people&rsquo;s:
              use one &ldquo;when a side task would flood your main conversation with search results,
              logs, or file contents you won&rsquo;t reference again.&rdquo; Define a{" "}
              <em>custom</em> one &ldquo;when you keep spawning the same kind of worker with the same
              instructions.&rdquo; Neither sentence says anything about roles, personas, or teams.
            </p>
          </Prose>
        </Section>

        <Section id="isolations" title="The three isolations" kicker="THE MENTAL MODEL">
          <Prose>
            <p>
              People conflate three separate things that a subagent gives you. Separate them and most
              design questions answer themselves.
            </p>
          </Prose>

          <SubHeading id="context-isolation">1. Context isolation &mdash; the headline</SubHeading>
          <Prose>
            <p>
              &ldquo;Each subagent starts with a fresh, isolated context window. It doesn&rsquo;t see
              your conversation history, the skills you&rsquo;ve already invoked, or the files Claude
              has already read.&rdquo; Claude writes a delegation message summarizing the task, and
              the subagent works from that.
            </p>
            <p>
              The docs&rsquo; own worked example: the subagent read 6,100 tokens of files, you got a
              420-token result back. That is roughly 14&times; compression on the reading, paid for
              by the subagent&rsquo;s window rather than yours. Since context is the constraint that
              degrades everything else, this is the single most valuable thing subagents do.
            </p>
          </Prose>

          <DelegationDiagram />

          <SubHeading id="capability-isolation">
            2. Capability isolation &mdash; tool restriction
          </SubHeading>
          <Prose>
            <p>
              A subagent&rsquo;s tool pool is a <em>narrowing</em> of what is available. Hand out{" "}
              <code>Read, Grep, Glob</code> and the agent physically cannot edit a file. This is not
              a permission prompt you might click through &mdash; the SDK docs put it well: &ldquo;a
              tool you leave out isn&rsquo;t in the subagent&rsquo;s session at all: Claude works
              without it, with no permission prompt or error.&rdquo;
            </p>
            <p>
              That is why a reviewer agent should not have <code>Edit</code>. Not because it would be
              wrong to fix things, but because a reviewer that can fix things stops being a reviewer.
            </p>
          </Prose>

          <SubHeading id="behavior-isolation">3. Behavioral isolation &mdash; system prompt</SubHeading>
          <Prose>
            <p>
              This one surprises everyone: the markdown body <strong>replaces</strong> the Claude
              Code system prompt for that subagent. &ldquo;Subagents receive only this system prompt
              plus basic environment details like the working directory, not the full Claude Code
              system prompt.&rdquo; Your three-line agent body is the entire personality and
              instruction set the subagent has.
            </p>
            <p>
              (Contrast agent teams, where the same definition file is <em>appended</em> to the
              teammate&rsquo;s system prompt rather than replacing it. Same file, different
              semantics, depending on how it is used.)
            </p>
          </Prose>

          <Table
            head={["", "Main conversation", "Subagent (non-fork)"]}
            rows={[
              [
                <>System prompt</>,
                <>Full Claude Code prompt + output style</>,
                <>Only the agent body + environment details</>,
              ],
              [<>Conversation history</>, <>Everything</>, <>Nothing &mdash; starts fresh</>],
              [
                <>CLAUDE.md hierarchy</>,
                <>Loaded</>,
                <>
                  <strong>Loaded</strong> (Explore and Plan skip it)
                </>,
              ],
              [
                <>Git status snapshot</>,
                <>Loaded</>,
                <>Loaded (Explore and Plan skip it)</>,
              ],
              [<>Output style</>, <>Applies</>, <>Does not apply</>],
              [
                <>Context window size</>,
                <>Session model&rsquo;s window</>,
                <>Sized by the subagent&rsquo;s own model</>,
              ],
              [
                <>Prompt cache</>,
                <>Shared across turns</>,
                <>Its own, 5-minute TTL even on a subscription</>,
              ],
              [
                <>Ends when</>,
                <>You say so</>,
                <>
                  It returns one text result, hits <code>maxTurns</code>, or errors
                </>,
              ],
            ]}
            caption="Two rows are counterintuitive and cost people hours: CLAUDE.md is loaded (and therefore paid for twice), and the context window is sized by the subagent's model, not yours."
            dense
          />

          <Callout variant="tip" title="You do not need to restate your CLAUDE.md rules">
            <p>
              The main conversation reads subagent results with full CLAUDE.md context, so most rules
              do not need to reach the subagent. If one genuinely must &mdash; something like
              &ldquo;ignore the <code>vendor/</code> directory&rdquo; &mdash; restate it in the prompt
              you give Claude when delegating, because that prompt is the only thing you control
              directly.
            </p>
          </Callout>
        </Section>

        <Section id="built-ins" title="The built-in subagents you are already using">
          <Prose>
            <p>
              You have been delegating since your first session. Claude Code ships built-in subagents
              and uses them automatically; each inherits the parent conversation&rsquo;s permissions
              with extra tool restrictions on top.
            </p>
          </Prose>

          <Table
            head={["Agent", "Model", "Tools", "What it is for"]}
            rows={[
              [
                <>
                  <code>Explore</code>
                </>,
                <>
                  Inherits from the session, capped at Opus on the Claude API (v2.1.198+; before
                  that, always Haiku)
                </>,
                <>
                  Read-only &mdash; <code>Write</code> and <code>Edit</code> denied
                </>,
                <>File discovery, code search, codebase exploration. Skips CLAUDE.md and git status.</>,
              ],
              [
                <>
                  <code>Plan</code>
                </>,
                <>Inherits from the session</>,
                <>Read-only</>,
                <>
                  Codebase research during plan mode, so exploration output stays out of the main
                  window. Also skips CLAUDE.md.
                </>,
              ],
              [
                <>
                  <code>general-purpose</code>
                </>,
                <>Inherits from the session</>,
                <>Every tool available to subagents</>,
                <>
                  Tasks needing exploration <em>and</em> modification, or multiple dependent steps.
                </>,
              ],
              [
                <>
                  <code>statusline-setup</code>
                </>,
                <>Sonnet</>,
                <>&mdash;</>,
                <>
                  Runs when you use <code>/statusline</code>.
                </>,
              ],
              [
                <>
                  <code>claude-code-guide</code>
                </>,
                <>Haiku</>,
                <>&mdash;</>,
                <>Answers questions about Claude Code itself.</>,
              ],
            ]}
            caption="When you invoke Explore, Claude picks a thoroughness level: quick, medium, or very thorough."
          />

          <Prose>
            <p>
              Two useful levers. First, you can override a built-in: a user or project subagent named{" "}
              <code>Explore</code> replaces it and keeps its own <code>model</code> field, which is
              the documented way to force exploration onto a cheap model.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={EXPLORE_OVERRIDE}
            filename="~/.claude/agents/explore.md"
            caption="Overriding a built-in by name. The file name is cosmetic — identity comes from the name field."
          />

          <Prose>
            <p>Second, you can turn delegation off, at three levels of bluntness.</p>
          </Prose>

          <CodeBlock
            lang="json"
            code={DISABLE_BUILTINS}
            filename=".claude/settings.json"
            caption="Deny a specific agent type. Deny the bare Agent tool instead and Claude cannot delegate to anything. CLAUDE_CODE_DISABLE_EXPLORE_PLAN_AGENTS=1 removes just Explore and Plan (v2.1.198+), so Claude reads files directly."
          />
        </Section>

        <Section id="where-they-live" title="Where agent files live, and who wins">
          <Prose>
            <p>
              Five scopes, one precedence order. Managed settings beat everything, plugins lose every
              tie.
            </p>
          </Prose>

          <Table
            head={["Location", "Scope", "Priority"]}
            rows={[
              [<>Managed settings</>, <>Organization-wide</>, <>1 (highest)</>],
              [
                <>
                  <code>--agents</code> CLI flag
                </>,
                <>Current session</>,
                <>2</>,
              ],
              [
                <>
                  <code>.claude/agents/</code>
                </>,
                <>Current project</>,
                <>3</>,
              ],
              [
                <>
                  <code>~/.claude/agents/</code>
                </>,
                <>All your projects</>,
                <>4</>,
              ],
              [
                <>
                  Plugin <code>agents/</code> directory
                </>,
                <>Where the plugin is enabled</>,
                <>5 (lowest)</>,
              ],
            ]}
            dense
          />

          <FileTree
            nodes={[
              {
                name: ".claude/",
                kind: "dir",
                accent: "agent",
                children: [
                  {
                    name: "agents/",
                    kind: "dir",
                    note: "scanned recursively",
                    children: [
                      { name: "code-reviewer.md", note: "name: code-reviewer" },
                      {
                        name: "review/",
                        kind: "dir",
                        note: "subfolders organize, they do not namespace",
                        children: [{ name: "security.md", note: "still just name: security-auditor" }],
                      },
                    ],
                  },
                  { name: "agent-memory/", kind: "dir", note: "memory: project writes here" },
                ],
              },
            ]}
            caption="Subdirectories are for your sanity only — identity comes from the name field. The exception is plugins, where agents/review/security.md registers as my-plugin:review:security."
          />

          <Prose>
            <ul>
              <li>
                <strong>Project agents walk up the tree.</strong> Every <code>.claude/agents/</code>{" "}
                between your working directory and the repo root is scanned. Since v2.1.178, when
                nested directories define the same <code>name</code>, the definition closest to the
                working directory wins.
              </li>
              <li>
                <strong>Duplicate names in the same scope are undefined behavior.</strong> Two files
                under the same <code>.claude/agents/</code> declaring the same name means Claude Code
                loads one of them, chosen by filesystem read order. Since v2.1.205,{" "}
                <code>/doctor</code> reports these collisions. Do not rely on it &mdash; just do not
                do it.
              </li>
              <li>
                <strong>Hot reload works now.</strong> Claude Code watches both agent directories and
                picks up edits within a few seconds; the next delegation uses the new definition. Two
                cases still need a restart: creating a scope&rsquo;s <em>first</em> agent file in a
                directory that did not exist at session start, and sessions launched with{" "}
                <code>--disable-slash-commands</code>. Older tutorials that tell you to restart after
                every edit are describing historical behavior.
              </li>
            </ul>
          </Prose>

          <CodeBlock
            lang="bash"
            code={CLI_AGENTS}
            caption="The --agents flag takes the same field names as frontmatter, plus a prompt field standing in for the markdown body. Note the JSON array form of tools — in a markdown file the same field is a comma-separated string."
          />

          <Callout variant="warn" title="Plugin agents are deliberately declawed">
            <p>
              Plugin-shipped subagents do not support <code>hooks</code>, <code>mcpServers</code>, or{" "}
              <code>permissionMode</code>. Those fields are silently ignored when loading from a
              plugin. It is a real security boundary and it is the main reason installing a plugin is
              safer than copying a stranger&rsquo;s agent file into <code>.claude/agents/</code>. If
              you need those fields, you have to copy the file in yourself &mdash; and then you own
              the review.
            </p>
          </Callout>
        </Section>

        <Section id="frontmatter" title="The complete frontmatter reference">
          <Prose>
            <p>
              Only <code>name</code> and <code>description</code> are required. Everything else has a
              default that is usually right. This is the whole documented surface &mdash; if a field
              is not in this table, check the docs before you trust a blog post that uses it.
            </p>
          </Prose>

          <Table
            head={["Field", "Req.", "What it does"]}
            rows={[
              [
                <>
                  <code>name</code>
                </>,
                <>Yes</>,
                <>
                  Unique identifier, lowercase letters and hyphens. Hooks receive it as{" "}
                  <code>agent_type</code>. The filename does not have to match.
                </>,
              ],
              [
                <>
                  <code>description</code>
                </>,
                <>Yes</>,
                <>
                  When Claude should delegate to this subagent. The highest-leverage line in the
                  file &mdash; see below.
                </>,
              ],
              [
                <>
                  <code>tools</code>
                </>,
                <>No</>,
                <>
                  Allowlist. Inherits every tool available to subagents if omitted. If nothing in the
                  list resolves to a real tool the subagent usually refuses to launch. To preload
                  skills use <code>skills</code>, not <code>Skill</code> here.
                </>,
              ],
              [
                <>
                  <code>disallowedTools</code>
                </>,
                <>No</>,
                <>
                  Denylist, removed from the inherited or specified list. If both fields are set,{" "}
                  <code>disallowedTools</code> applies first and <code>tools</code> resolves against
                  what is left.
                </>,
              ],
              [
                <>
                  <code>model</code>
                </>,
                <>No</>,
                <>
                  <code>sonnet</code>, <code>opus</code>, <code>haiku</code>, <code>fable</code>, a
                  full model ID such as <code>claude-opus-5</code>, or <code>inherit</code>. Defaults
                  to <code>inherit</code>.
                </>,
              ],
              [
                <>
                  <code>permissionMode</code>
                </>,
                <>No</>,
                <>
                  <code>default</code>, <code>acceptEdits</code>, <code>auto</code>,{" "}
                  <code>dontAsk</code>, <code>bypassPermissions</code>, <code>plan</code>, or{" "}
                  <code>manual</code> (alias for <code>default</code>, v2.1.200+). Ignored for plugin
                  subagents.
                </>,
              ],
              [
                <>
                  <code>maxTurns</code>
                </>,
                <>No</>,
                <>Maximum agentic turns before the subagent stops. Your runaway-cost seatbelt.</>,
              ],
              [
                <>
                  <code>skills</code>
                </>,
                <>No</>,
                <>
                  Skills preloaded at startup. The <strong>full skill content</strong> is injected,
                  not just the description. Unlisted skills remain invocable through the{" "}
                  <code>Skill</code> tool.
                </>,
              ],
              [
                <>
                  <code>mcpServers</code>
                </>,
                <>No</>,
                <>
                  MCP servers for this subagent only. Each entry is either the name of an
                  already-configured server or an inline server definition. Ignored for plugin
                  subagents.
                </>,
              ],
              [
                <>
                  <code>hooks</code>
                </>,
                <>No</>,
                <>Lifecycle hooks scoped to this subagent. Ignored for plugin subagents.</>,
              ],
              [
                <>
                  <code>memory</code>
                </>,
                <>No</>,
                <>
                  <code>user</code>, <code>project</code>, or <code>local</code>. Persistent
                  cross-session notes. <strong>Turns on Read, Write and Edit automatically.</strong>
                </>,
              ],
              [
                <>
                  <code>background</code>
                </>,
                <>No</>,
                <>
                  <code>true</code> forces background execution even when Claude wants the result
                  now. Unset, Claude chooses &mdash; and as of v2.1.198 it runs subagents in the
                  background by default.
                </>,
              ],
              [
                <>
                  <code>effort</code>
                </>,
                <>No</>,
                <>
                  <code>low</code>, <code>medium</code>, <code>high</code>, <code>xhigh</code>,{" "}
                  <code>max</code>. Overrides the session effort level; available levels depend on
                  the model.
                </>,
              ],
              [
                <>
                  <code>isolation</code>
                </>,
                <>No</>,
                <>
                  Only valid value is <code>worktree</code>: run in a temporary git worktree branched
                  by default from your default branch, not the parent&rsquo;s <code>HEAD</code>.
                  Cleaned up automatically if the subagent changes nothing.
                </>,
              ],
              [
                <>
                  <code>color</code>
                </>,
                <>No</>,
                <>
                  Display color in the task list and transcript: <code>red</code>, <code>blue</code>,{" "}
                  <code>green</code>, <code>yellow</code>, <code>purple</code>, <code>orange</code>,{" "}
                  <code>pink</code>, <code>cyan</code>.
                </>,
              ],
              [
                <>
                  <code>initialPrompt</code>
                </>,
                <>No</>,
                <>
                  Auto-submitted as the first user turn when this agent runs as the{" "}
                  <em>main session agent</em> (via <code>--agent</code> or the <code>agent</code>{" "}
                  setting). Prepended to any prompt you supply.
                </>,
              ],
            ]}
            caption="Syntax gotcha: tools and disallowedTools take a comma-separated string in markdown frontmatter, but a JSON array in --agents and the SDK."
          />

          <SubHeading id="tool-filters">The two filters that silently edit your tools list</SubHeading>
          <Prose>
            <p>
              Your <code>tools</code> line is a request, not a guarantee. Two filters run after it.
            </p>
            <p>
              <strong>Filter 1</strong> removes these from every subagent even if you list them:{" "}
              <code>Agent</code> (only once the subagent hits the nesting depth limit &mdash; three
              layers below the main conversation by default; set{" "}
              <code>CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1</code> to turn nesting off),{" "}
              <code>AskUserQuestion</code>,{" "}
              <code>EndConversation</code>, <code>EnterPlanMode</code>, <code>ExitPlanMode</code>{" "}
              (unless <code>permissionMode: plan</code>), <code>ScheduleWakeup</code>,{" "}
              <code>TaskOutput</code>, <code>WaitForMcpServers</code>, and <code>Workflow</code>. The
              consequence worth internalizing: <strong>a subagent can never ask you a question.</strong>{" "}
              If it needs clarification it will guess. Put &ldquo;if X is ambiguous, stop and report
              what you need&rdquo; in the body.
            </p>
            <p>
              <strong>Filter 2</strong> applies to background subagents, which are now the default. A
              background subagent keeps every MCP tool but only these built-ins: <code>Read</code>,{" "}
              <code>Grep</code>, <code>Glob</code>, <code>Bash</code>, <code>PowerShell</code>,{" "}
              <code>Edit</code>, <code>Write</code>, <code>NotebookEdit</code>, <code>WebFetch</code>,{" "}
              <code>WebSearch</code>, <code>TodoWrite</code>, <code>Skill</code>,{" "}
              <code>ToolSearch</code>, <code>EnterWorktree</code>, <code>ExitWorktree</code>,{" "}
              <code>Monitor</code>, <code>TaskStop</code>, <code>SendMessage</code>, and{" "}
              <code>Artifact</code>. Everything else is stripped, silently.{" "}
              <strong>
                The same definition can therefore resolve to different tools in the foreground and
                the background.
              </strong>
            </p>
          </Prose>

          <CodeBlock
            lang="yaml"
            code={TOOL_PATTERNS}
            caption="Both fields accept MCP server-level patterns as well as exact tool names. Tool names are case-sensitive exact strings — MultiEdit, which appears in a lot of community agent files, is not a current tool."
          />

          <Callout variant="danger" title="A tools list that resolves to nothing kills the agent">
            <p>
              Misspell every entry and Claude Code refuses to launch the subagent, returning an error
              naming the unresolved entries: <code>would be spawned with zero tools &mdash; refusing</code>.
              That is the good outcome, and it only landed in v2.1.208. Before that, the subagent
              launched with no tools at all and returned an empty or confusing result &mdash; which is
              exactly the failure that is hardest to debug, because it looks like a bad prompt.
            </p>
          </Callout>
        </Section>

        <Section id="examples" title="Three agents worth copying">
          <Prose>
            <p>
              Read these for the shape, not the words. Each one does something specific with the
              frontmatter that the body alone could not achieve.
            </p>
          </Prose>

          <SubHeading id="ex-reviewer">1. A reviewer that cannot rewrite</SubHeading>

          <CodeBlock
            lang="markdown"
            code={CODE_REVIEWER}
            filename=".claude/agents/code-reviewer.md"
            tone="good"
            label="Canonical"
            caption="Straight from the docs. Note what is missing from the tools line."
          />

          <Prose>
            <p>
              What makes it good: <code>Edit</code> and <code>Write</code> are absent, so
              &ldquo;review&rdquo; cannot quietly become &ldquo;rewrite,&rdquo; and you keep the
              independence that made a second opinion worth having. <code>Bash</code> is present for
              exactly one reason &mdash; the body tells it to run <code>git diff</code> first, which
              means the agent scopes itself instead of reading the whole repo. And the output format
              is prescribed with three priority tiers, which is what makes the returned blob
              skimmable rather than an essay.
            </p>
            <p>
              The honest caveat, from Anthropic&rsquo;s own best-practices page: &ldquo;A reviewer
              prompted to find gaps will usually report some, even when the work is sound, because
              that is what it was asked to do.&rdquo; Chasing every finding produces defensive code
              and tests for cases that cannot happen. Add a line telling it to flag only issues that
              affect correctness or the stated requirements.
            </p>
          </Prose>

          <SubHeading id="ex-db">2. A database agent gated by a shell script</SubHeading>

          <CodeBlock
            lang="markdown"
            code={DB_READER}
            filename=".claude/agents/db-reader.md"
            tone="good"
            label="Hook-gated"
            caption="tools: Bash gives it everything a shell can do. The hook is what makes it read-only."
          />

          <CodeBlock
            lang="bash"
            code={VALIDATE_SCRIPT}
            filename="scripts/validate-readonly-query.sh"
            caption="Exit code 2 blocks the tool call and feeds the message back to Claude. chmod +x it. On Windows, write the equivalent in PowerShell and add shell: powershell to the hook entry."
          />

          <Prose>
            <p>
              What makes it good: it is honest about where the guarantee lives. The prompt says
              &ldquo;you cannot modify data,&rdquo; but the prompt is advisory &mdash; a{" "}
              <code>PreToolUse</code> hook running a real script is not. This is the general pattern
              for any restriction that matters: use the frontmatter to shape behavior, and a hook to
              enforce it. See <Link href="/foundations/choosing">Which primitive do I use?</Link> for
              why that split is the whole game.
            </p>
            <p>
              What to watch: the regex is a denylist over SQL keywords, and denylists leak. It is
              much better than nothing and much worse than a database role with{" "}
              <code>SELECT</code>-only grants. Use both.
            </p>
          </Prose>

          <SubHeading id="ex-triage">3. A triage agent whose restriction is the point</SubHeading>

          <CodeBlock
            lang="markdown"
            code={TEST_TRIAGE}
            filename=".claude/agents/test-triage.md"
            tone="good"
            label="Output contract"
            caption="Cheap model, hard turn cap, no write tools, and an output format specified down to the line layout."
          />

          <Prose>
            <p>
              What makes it good, in order of importance:
            </p>
            <ul>
              <li>
                <strong>No <code>Edit</code> means it cannot make the tests pass.</strong> Give a
                triage agent write access and you will eventually get a green suite and a deleted
                assertion. The restriction is not a safety nicety here; it is the entire reason the
                report is trustworthy.
              </li>
              <li>
                <strong>The output contract caps what comes back.</strong> &ldquo;At most 10
                failures,&rdquo; four fixed lines each. Ten subagents each returning three thousand
                tokens of prose is thirty thousand tokens of your window &mdash; the docs warn about
                this explicitly. Specify the shape or you will get an essay.
              </li>
              <li>
                <strong><code>model: haiku</code> and <code>maxTurns: 15</code>.</strong> Reading a
                test log and matching assertions to source lines does not need a frontier model, and
                a triage agent that has taken fifteen turns is stuck, not thorough.
              </li>
              <li>
                <strong>It says what to do when the job is impossible.</strong> &ldquo;If the suite
                did not run at all, report the command and its exit code and stop.&rdquo; Remember it
                cannot ask you a question, so the failure branch has to be written down.
              </li>
            </ul>
          </Prose>

          <SubHeading id="ex-memory">A fourth field worth knowing: memory</SubHeading>

          <CodeBlock
            lang="markdown"
            code={MEMORY_AGENT}
            filename=".claude/agents/api-archaeologist.md"
            caption="memory: project writes to .claude/agent-memory/api-archaeologist/ so the notes are shareable through version control. The first 200 lines or 25KB of MEMORY.md loads into the agent's system prompt."
          />

          <Callout variant="warn" title="memory quietly un-restricts your agent">
            <p>
              Enabling <code>memory</code> automatically turns on <code>Read</code>,{" "}
              <code>Write</code> and <code>Edit</code> so the subagent can manage its own memory
              files. A &ldquo;read-only reviewer&rdquo; with <code>memory: project</code> is not
              read-only any more. Also note that if auto memory is off &mdash; via{" "}
              <code>autoMemoryEnabled</code> or <code>CLAUDE_CODE_DISABLE_AUTO_MEMORY</code> &mdash;
              the field does nothing at all.
            </p>
          </Callout>
        </Section>

        <Section id="delegation" title="How delegation actually gets triggered">
          <Prose>
            <p>
              Claude picks a subagent from three inputs: what you asked for, the{" "}
              <code>description</code> fields of the available subagents, and the current context.
              That is it. The body of your agent file is invisible at decision time. So the{" "}
              <code>description</code> is not documentation &mdash; it is the routing key, and it is
              the single highest-leverage line in the file.
            </p>
            <p>Anthropic&rsquo;s own examples all follow the same three-part shape:</p>
            <ul>
              <li>
                <strong>What it is</strong> &mdash; &ldquo;Expert code review specialist.&rdquo;
              </li>
              <li>
                <strong>What it does</strong> &mdash; &ldquo;Proactively reviews code for quality,
                security, and maintainability.&rdquo;
              </li>
              <li>
                <strong>When to fire</strong> &mdash; &ldquo;Use immediately after writing or
                modifying code.&rdquo;
              </li>
            </ul>
            <p>
              The docs are explicit that trigger phrasing matters: &ldquo;to encourage proactive
              delegation, include phrases like <em>use proactively</em> in your subagent&rsquo;s
              description field.&rdquo; The all-caps <code>Use PROACTIVELY</code> you see across
              community collections is convention, not documented behavior &mdash; harmless, but do
              not expect the capitals to do anything on their own.
            </p>
          </Prose>

          <CodeBlock
            lang="text"
            code={INVOKE}
            caption="Three escalating levels of control. Only the second and third are guarantees."
          />

          <Prose>
            <p>
              The @-mention deserves a footnote most people miss:{" "}
              <strong>it controls which subagent runs, not what prompt it receives.</strong> Your
              message still goes to Claude, which writes the delegation prompt itself. If the
              subagent needs a specific file path or error string, put it in your message and say so
              plainly, because that is the only channel.
            </p>
            <p>
              The third form, <code>claude --agent code-reviewer</code>, makes the main thread{" "}
              <em>become</em> the agent: its system prompt replaces the default Claude Code system
              prompt entirely, along with its tool restrictions and model. CLAUDE.md still loads
              through the normal message flow, and the agent name shows as <code>@name</code> in the
              startup header. You can set a project default too, and the CLI flag overrides it.
            </p>
          </Prose>

          <CodeBlock lang="json" code={AGENT_SETTING} filename=".claude/settings.json" copy={false} />

          <SubHeading id="unreliable">The part the marketing skips</SubHeading>
          <Prose>
            <p>
              Automatic delegation is probabilistic, and it does not fire as often as you expect.
              Practitioners consistently report that Claude ignores an appropriate subagent unless
              they name it, so fire-and-forget delegation is not something to build a workflow on
              yet. The official troubleshooting guidance agrees with the diagnosis even if it phrases
              it more gently: if Claude completes tasks directly instead of delegating, check that{" "}
              <code>Agent</code> invocations are approved, <strong>mention the subagent by name</strong>
              , and write a clearer description.
            </p>
            <p>
              The practical stance: write good descriptions so automatic delegation works when it
              works, and @-mention when it actually matters. Do not design a process whose
              correctness depends on the model choosing to delegate.
            </p>
          </Prose>

          <Callout variant="warn" title="The classic failure: a confident summary about the wrong thing">
            <p>
              This is the bug that costs the most time and it is almost never recognized when it
              happens. The subagent cannot see your conversation. It gets its system prompt, the
              delegation message Claude wrote, CLAUDE.md and a git status snapshot. It does{" "}
              <em>not</em> get the last forty minutes in which you established that{" "}
              <code>legacy/</code> is dead code, that the failing test is expected to fail until
              Friday, or that you already ruled out the caching layer.
            </p>
            <p>
              So it investigates from a fresh, partly wrong premise and returns a fluent, confident
              paragraph. The main thread has no way to audit that paragraph &mdash; the intermediate
              tool calls were discarded &mdash; so it accepts it and builds the next three steps on
              top. You find out two commits later.
            </p>
            <p>Three habits that actually prevent it:</p>
            <ul>
              <li>
                Put the constraints in the delegation prompt, not in your head. The SDK docs are
                blunt: the prompt string is the only content that crosses from parent to subagent, so
                include the file paths, error messages, and decisions it needs.
              </li>
              <li>
                Demand evidence, not conclusions. Ask for file paths and line numbers with each
                claim. A summary you can spot-check in ten seconds is worth three that read well.
              </li>
              <li>
                Verify the diff, not the summary. Subagent summaries describe intent; the diff
                describes effect. This is the documented &ldquo;trust-then-verify gap&rdquo; &mdash;
                if you cannot verify it, do not ship it.
              </li>
            </ul>
          </Callout>
        </Section>

        <Section id="cost" title="Model, cost, and the multiplier nobody budgets for">
          <Prose>
            <p>
              Subagents save <em>your</em> context and spend <em>everyone&rsquo;s</em> tokens. Both
              halves are true, and teams that only learn the first half get a surprising bill.
            </p>
          </Prose>

          <StatGrid
            stats={[
              {
                value: "6,100 → 420",
                label: "Tokens read vs. returned",
                note: "the docs' worked example — roughly 14× compression of your context",
              },
              {
                value: "~4×",
                label: "Agents vs. chat tokens",
                note: "Anthropic engineering, multi-agent research system",
              },
              {
                value: "~15×",
                label: "Multi-agent vs. chat tokens",
                note: "same source — this is the number to budget against",
              },
              {
                value: "200 / 20",
                label: "Spawn cap / concurrency cap",
                note: "per session and simultaneous, both overridable by env var",
              },
            ]}
          />

          <SubHeading id="model-resolution">Model resolution order</SubHeading>
          <Prose>
            <p>Memorize this, because it explains most &ldquo;why is my agent on the wrong model&rdquo; tickets:</p>
            <ol>
              <li>
                The <code>CLAUDE_CODE_SUBAGENT_MODEL</code> environment variable, if set to an alias
                or model ID
              </li>
              <li>The per-invocation <code>model</code> parameter</li>
              <li>
                The subagent definition&rsquo;s <code>model</code> frontmatter
              </li>
              <li>The main conversation&rsquo;s model</li>
            </ol>
            <p>
              Two riders. If your organization has an <code>availableModels</code> allowlist, any
              value that resolves to an excluded model is skipped and the subagent runs on the
              inherited model instead. And since v2.1.198 subagents inherit the main
              conversation&rsquo;s extended thinking setting &mdash;{" "}
              <strong>there is no per-subagent thinking option</strong>.
            </p>
            <p>
              The cost lever the docs give you is blunt and effective: &ldquo;for simple subagent
              tasks, specify <code>model: haiku</code>.&rdquo; The mixed-model topology is not just
              thrift, either &mdash; Anthropic&rsquo;s research system used Opus as lead with Sonnet
              subagents and outperformed single-agent Opus by 90.2% on their internal eval.
            </p>
          </Prose>

          <Callout variant="note" title="Subagents do not share your prompt cache">
            <p>
              A subagent starts its own conversation with its own system prompt and tool set, so its
              first call gets no cache hits and it warms up across its own turns. Subagents use the
              five-minute cache TTL even on a subscription. A <em>fork</em> is different: it inherits
              the parent&rsquo;s system prompt, tools and history exactly, so its first request reads
              the parent&rsquo;s cache &mdash; which makes forking cheaper than a fresh subagent when
              the task needs the same context anyway.
            </p>
          </Callout>

          <SubHeading id="parallel">Parallel fan-out, and its two failure modes</SubHeading>
          <Prose>
            <p>
              You get parallelism by asking for it: &ldquo;research the authentication, database, and
              API modules in parallel using separate subagents.&rdquo; It works best when the paths
              genuinely do not depend on each other. Anthropic&rsquo;s own sizing from the
              multi-agent research system: simple fact-finding needs one agent with three to ten tool
              calls; direct comparisons might need two to four subagents; their lead agent spawns
              three to five in parallel rather than serially.
            </p>
            <p>
              Failure mode one is <strong>duplicate work</strong>: Anthropic observed subagents
              &ldquo;performing the exact same searches as other agents, without an effective
              division of labor.&rdquo; The fix is in your prompt &mdash; give each one a disjoint
              slice explicitly. Failure mode two is <strong>result flooding</strong>: ten subagents
              each returning a detailed report will consume more of your window than doing the
              reading yourself would have. Cap the output in the agent body.
            </p>
            <p>
              Two hard limits exist because runaway fan-out is a real thing. Claude can spawn at most
              200 subagents per session (<code>CLAUDE_CODE_MAX_SUBAGENTS_PER_SESSION</code>; finished
              ones still count; <code>/clear</code> resets it), and at most 20 can run concurrently (
              <code>CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS</code>, v2.1.217+, added so &ldquo;one
              message can&rsquo;t fan out unbounded background agents&rdquo;).
            </p>
          </Prose>

          <SubHeading id="when-not">When not to use a subagent</SubHeading>
          <Prose>
            <p>The docs give a clean rule. Stay in the main conversation when:</p>
            <ul>
              <li>The task needs frequent back-and-forth or iterative refinement.</li>
              <li>
                Multiple phases share significant context &mdash; planning, implementation and
                testing on the same feature.
              </li>
              <li>You are making a quick, targeted change.</li>
              <li>Latency matters. Subagents start fresh and need time to gather context.</li>
            </ul>
            <p>Delegate when the output is verbose and disposable, when you need tool restrictions enforced, or when the work is self-contained enough to come back as a summary.</p>
          </Prose>

          <Grid cols={2}>
            <Card eyebrow="Reach for this instead" title="/btw for a quick question" accent="command">
              <p>
                For something already in your conversation, <code>/btw</code> beats a subagent. It
                sees your full context, has no tool access, and the answer is discarded rather than
                added to history.
              </p>
            </Card>
            <Card eyebrow="Reach for this instead" title="A skill for a reusable prompt" accent="skill">
              <p>
                If you want a repeatable workflow that runs <em>in</em> your main context rather than
                isolated from it, that is a skill. Isolation is the feature you are paying for with a
                subagent; do not buy it by accident.
              </p>
            </Card>
          </Grid>

          <Prose>
            <p>
              And two anti-patterns worth naming because they are so common. Splitting tiny work
              &mdash; a subagent to rename a function &mdash; costs more in delegation overhead than
              it saves; Anthropic&rsquo;s own failure log includes &ldquo;spawning 50 subagents for
              simple queries.&rdquo; And parallelizing overlapping writes will corrupt itself: two
              agents editing the same file leads to overwrites. Parallelize research, not writes, or
              use <code>isolation: worktree</code> so each one gets its own checkout.
            </p>
          </Prose>
        </Section>

        <Section id="collections" title="The community collections: steal, don't install">
          <Prose>
            <p>
              There are four repositories everyone will point you at. They are genuinely useful, and
              the right way to use them is as a reading list, not a package manager.
            </p>
          </Prose>

          <Table
            head={["Repository", "Stars", "What it is", "Worth taking"]}
            rows={[
              [
                <>
                  <code>wshobson/agents</code>
                </>,
                <>38.2k</>,
                <>~204 agents, shipped as plugin marketplaces rather than a flat folder</>,
                <>
                  Its five-tier model strategy: Fable for multi-hour migrations, Opus for
                  architecture and security, <code>inherit</code> for user-chosen work, Sonnet for
                  docs and tests, Haiku for fast ops. Copy the <em>policy</em>, not the agents.
                </>,
              ],
              [
                <>
                  <code>VoltAgent/awesome-claude-code-subagents</code>
                </>,
                <>23.7k</>,
                <>164 files across ten numbered categories</>,
                <>
                  Category taxonomy, and its consistently short, trigger-shaped{" "}
                  <code>description</code> lines.
                </>,
              ],
              [
                <>
                  <code>contains-studio/agents</code>
                </>,
                <>12.4k</>,
                <>Agents organized by department, in real use at one studio</>,
                <>
                  The long-form <code>description</code> style with embedded{" "}
                  <code>&lt;example&gt;</code> blocks. Note it also contains stale tool names.
                </>,
              ],
              [
                <>
                  <code>hesreallyhim/awesome-claude-code</code>
                </>,
                <>50.9k</>,
                <>A curated index, not a collection</>,
                <>Use it as the discovery entry point when you need something specific.</>,
              ],
            ]}
            caption="Star counts read from the GitHub API on 2026-07-25 and will have moved since."
          />

          <Prose>
            <p>
              Installing eighty agents is a bad idea for a reason that is not obvious until it bites
              you. Every agent&rsquo;s <code>description</code> sits in the delegation candidate list.
              Eighty descriptions is both a permanent context cost and, worse, a routing problem: the
              more near-identical &ldquo;expert specialist&rdquo; descriptions Claude has to choose
              between, the less reliably it picks the one you meant. The failure is not an error
              message. It is your <code>python-pro</code> quietly losing to someone else&rsquo;s{" "}
              <code>backend-architect</code> for the rest of the quarter.
            </p>
            <p>
              There is a supply-chain angle too. These are unaudited third-party prompts that will run
              with whatever tools you grant. Read the frontmatter before you trust the body &mdash;
              especially <code>tools</code>, <code>permissionMode</code>, and <code>hooks</code>. A
              file you copy into <code>.claude/agents/</code> can set all three; the same file
              installed as part of a plugin cannot.
            </p>
          </Prose>

          <Checklist
            title="Before an agent file from the internet goes in your repo"
            items={[
              <>
                Read <code>tools</code> and <code>disallowedTools</code> line by line. Does a
                &ldquo;reviewer&rdquo; have <code>Write</code>, <code>Edit</code> or <code>Bash</code>?
              </>,
              <>
                Check for <code>permissionMode: bypassPermissions</code>. Committing that to git hands
                the same bypass to everyone who clones the repo.
              </>,
              <>
                Check for <code>hooks</code>. A hook in an agent file is a shell command that runs on
                your machine.
              </>,
              <>
                Check for stale tool names such as <code>MultiEdit</code>, which is not a current
                tool. <code>Task</code> still works as an alias for <code>Agent</code>.
              </>,
              <>
                Rewrite the <code>description</code> in your own words for your own repo. It is the
                routing key, and generic ones collide.
              </>,
              <>
                Add three, use them for a week, then add more. Two agents you reach for beat forty you
                forgot you installed.
              </>,
            ]}
          />

          <Callout variant="class" title="Teaching note">
            <p>
              A good ten-minute exercise: have everyone open one agent file from{" "}
              <code>VoltAgent</code> or <code>contains-studio</code> and answer three questions. What
              can this thing actually do to my machine? What would it return to me? Would Claude ever
              pick it over the general-purpose agent? The third question is usually the one that
              lands.
            </p>
          </Callout>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            A subagent buys three separate things: a fresh context window, a narrowed tool pool, and
            a replaced system prompt. Know which one you are actually buying.
          </>,
          <>
            Only <code>name</code> and <code>description</code> are required, and{" "}
            <code>description</code> is the routing key &mdash; the body is invisible at delegation
            time.
          </>,
          <>
            Tool restriction is the load-bearing part: a reviewer without <code>Edit</code> stays a
            reviewer. But <code>memory</code> silently re-enables <code>Read</code>,{" "}
            <code>Write</code> and <code>Edit</code>.
          </>,
          <>
            The subagent never sees your conversation. Put every constraint in the delegation prompt
            and verify the diff, not the summary.
          </>,
          <>
            Automatic delegation is probabilistic. @-mention when it matters; never design a process
            that depends on the model choosing to delegate.
          </>,
          <>
            Multi-agent runs use roughly 15&times; the tokens of a chat. Route simple work to{" "}
            <code>haiku</code>, cap output in the agent body, and read{" "}
            <Link href="/foundations/choosing">Which primitive do I use?</Link> before you build a
            fleet.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Subagents",
            href: "https://code.claude.com/docs/en/sub-agents",
            note: "the complete frontmatter table, scopes and precedence, the two tool filters, built-ins, invocation forms and the spawn limits",
          },
          {
            title: "Claude Code docs — Tools reference",
            href: "https://code.claude.com/docs/en/tools-reference",
            note: "exact tool-name strings, Agent tool behavior, and the single-text-result contract",
          },
          {
            title: "Claude Code docs — Best practices",
            href: "https://code.claude.com/docs/en/best-practices",
            note: "the security-reviewer example, the trust-then-verify gap and the manufactured-findings warning",
          },
          {
            title: "Claude Code docs — Context window",
            href: "https://code.claude.com/docs/en/context-window",
            note: "the 6,100-tokens-read / 420-tokens-returned worked example",
          },
          {
            title: "Claude Code docs — Costs",
            href: "https://code.claude.com/docs/en/costs",
            note: "model: haiku for simple subagent tasks, and the agent-teams token multiplier",
          },
          {
            title: "Claude Code docs — Prompt caching",
            href: "https://code.claude.com/docs/en/prompt-caching",
            note: "subagents build their own cache with a five-minute TTL; forks read the parent's",
          },
          {
            title: "Claude Code docs — Plugins reference",
            href: "https://code.claude.com/docs/en/plugins-reference",
            note: "the supported field set for plugin-shipped agents and the hooks/mcpServers/permissionMode carve-out",
          },
          {
            title: "Claude Code docs — Settings",
            href: "https://code.claude.com/docs/en/settings",
            note: "the agent setting and permissions.deny syntax for blocking agent types",
          },
          {
            title: "Claude Code docs — CLI reference",
            href: "https://code.claude.com/docs/en/cli-reference",
            note: "--agents, --agent, --append-subagent-system-prompt and --max-budget-usd",
          },
          {
            title: "Claude Code docs — Errors",
            href: "https://code.claude.com/docs/en/errors",
            note: "the zero-tools refusal message",
          },
          {
            title: "Agent SDK — Subagents",
            href: "https://code.claude.com/docs/en/agent-sdk/subagents",
            note: "the Task/Agent naming migration, and the blunt statement that the prompt string is the only channel to a subagent",
          },
          {
            title: "Anthropic Engineering — How we built our multi-agent research system",
            href: "https://www.anthropic.com/engineering/multi-agent-research-system",
            note: "the 4× / 15× token multipliers, the 90.2% result, and the documented failure modes of fan-out",
          },
          {
            title: "wshobson/agents",
            href: "https://github.com/wshobson/agents",
            note: "the five-tier model routing policy worth stealing",
          },
          {
            title: "VoltAgent/awesome-claude-code-subagents",
            href: "https://github.com/VoltAgent/awesome-claude-code-subagents",
            note: "category taxonomy and description conventions",
          },
        ]}
      />

      <PageNav href="/building/subagents" />
    </>
  );
}
