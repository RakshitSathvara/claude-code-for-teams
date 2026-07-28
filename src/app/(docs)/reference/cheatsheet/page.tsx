import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader,
  Section,
  Prose,
  Callout,
  Table,
  Kbd,
  FileTree,
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock } from "@/components/CodeBlock";
import { PrecedenceStack } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Cheatsheet",
  description:
    "Every flag, slash command, keyboard shortcut, config path, frontmatter field and hook event worth printing — verified against the current Claude Code docs.",
};

const INSTALL = `# macOS, Linux, WSL — native installer, auto-updates in the background
curl -fsSL https://claude.ai/install.sh | bash

# Windows PowerShell
irm https://claude.ai/install.ps1 | iex

# Homebrew (does NOT auto-update; brew upgrade claude-code)
brew install --cask claude-code

# WinGet (does NOT auto-update)
winget install Anthropic.ClaudeCode

claude --version        # prints "<version> (Claude Code)"
claude doctor           # read-only install + settings diagnostics`;

const AUTH = `claude                  # first run prompts you to log in in the browser
/login                  # switch account or re-auth from inside a session
claude auth login       # log in from the shell
claude auth login --console
claude auth status      # prints auth state as JSON
claude auth logout
claude setup-token      # long-lived OAuth token for CI and scripts`;

const RUNBOOK = `1.  claude                # start in the repo root, nothing else open
2.  /init                 # draft CLAUDE.md — then delete two thirds of it by hand
3.  /context              # see what you are actually paying for before you add more
4.  /permissions          # allow the 5 Bash rules you'd otherwise approve 50 times
5.  /plan  <your task>    # plan mode first on anything you can't undo in one commit
6.  /clear                # between unrelated tasks. /clear, not /compact.`;

const HOOK_SKELETON = `{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "$CLAUDE_PROJECT_DIR/.claude/hooks/guard.sh", "timeout": 10 }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [{ "type": "command", "command": "jq -r '.tool_input.file_path // empty' | xargs -r npx prettier --write" }]
      }
    ]
  },
  "disableAllHooks": false
}`;

const PERMISSIONS = `{
  "permissions": {
    "allow": [
      "Bash(npm run *)",
      "Bash(git commit *)",
      "Bash(git * main)",
      "Read(~/Documents/*.pdf)",
      "WebFetch(domain:docs.example.com)",
      "mcp__github__get_*"
    ],
    "ask": ["Bash(git push *)"],
    "deny": [
      "Read(./.env)",
      "Edit(/migrations/**)",
      "Bash(rm *)",
      "Agent(Explore)",
      "mcp__*"
    ],
    "defaultMode": "acceptEdits",
    "additionalDirectories": ["../shared-lib"],
    "disableBypassPermissionsMode": "disable"
  }
}`;

const MCP_ADD = `# HTTP (recommended for hosted services)
claude mcp add --transport http notion https://mcp.notion.com/mcp
claude mcp add --transport http secure-api https://api.example.com/mcp \\
  --header "Authorization: Bearer your-token"

# stdio — everything after -- is passed to the server untouched
claude mcp add --env AIRTABLE_API_KEY=YOUR_KEY --transport stdio airtable \\
  -- npx -y airtable-mcp-server

# raw JSON, scopes, inspection, OAuth
claude mcp add-json weather '{"type":"http","url":"https://api.weather.com/mcp"}'
claude mcp add --scope project ...     # local (default) | project | user
claude mcp list
claude mcp get github
claude mcp remove github
claude mcp login sentry                # OAuth from the shell
claude mcp serve                       # run Claude Code itself as an MCP server`;

const MCP_JSON = `{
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

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Reference"
        title="Cheatsheet"
        minutes={5}
        accent="accent"
        tags={["print this", "verified"]}
        lede={
          <>
            One page, no narrative. Flags, commands, shortcuts, paths, frontmatter fields, hook
            events and permission syntax, each checked against the current docs. Where something is
            version-gated, the version is on the row.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="install" title="Install, auth, launch" kicker="GETTING STARTED">
          <CodeBlock lang="bash" code={INSTALL} caption="Native installs auto-update. Homebrew and WinGet do not." />

          <CodeBlock lang="bash" code={AUTH} filename="authentication" />

          <Table
            head={["Flag", "What it does", "Notes"]}
            dense
            rows={[
              [<code key="p">-p, --print</code>, <>Print the response and exit — headless mode</>, <>Pair with <code>--output-format json</code> or <code>stream-json --verbose</code></>],
              [<code key="c">-c, --continue</code>, <>Load the most recent conversation in this directory</>, <>Works with <code>-p</code></>],
              [<code key="r">-r, --resume</code>, <>Resume a specific session by ID or name</>, <><code>claude -r &ldquo;auth-refactor&rdquo; &ldquo;finish this PR&rdquo;</code></>],
              [<code key="n">-n, --name</code>, <>Set a display name for the session</>, <>Makes <code>--resume</code> usable by humans</>],
              [<code key="m">--model</code>, <>Model for this session</>, <>Alias or full ID</>],
              [<code key="ef">--effort</code>, <>Effort level for this session</>, <><code>low</code> … <code>max</code></>],
              [<code key="a">--agent</code>, <>Run the session as a named agent</>, <>Singular. <code>--agents</code> (plural) defines subagents inline as JSON</>],
              [<code key="ad">--add-dir</code>, <>Add working directories Claude may read and edit</>, <>Also loads skills and agents from them; CLAUDE.md only with <code>CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD=1</code></>],
              [<code key="pm">--permission-mode</code>, <>Start in a given mode</>, <>See the modes table below</>],
              [<code key="dsp">--dangerously-skip-permissions</code>, <>Skip permission prompts</>, <>Containers and VMs only. See the warning below</>],
              [<code key="at">--allowedTools</code> , <>Tools that run without prompting</>, <><code>&ldquo;Bash(git log *)&rdquo; &ldquo;Read&rdquo;</code></>],
              [<code key="dt">--disallowedTools</code>, <>Deny rules for tools</>, <>Also the way to disable a built-in subagent</>],
              [<code key="asp">--append-system-prompt</code>, <>Append text to the default system prompt</>, <><code>--append-system-prompt-file</code> reads it from disk</>],
              [<code key="mt">--max-turns</code>, <>Cap agentic turns</>, <>Headless safety belt</>],
              [<code key="mb">--max-budget-usd</code>, <>Stop after this much API spend</>, <>The other headless safety belt</>],
              [<code key="of">--output-format</code>, <>Output shape in print mode</>, <><code>json</code>, <code>stream-json</code> (needs <code>--verbose</code>)</>],
              [<code key="js">--json-schema</code>, <>Validated JSON output matching a schema</>, <>Better than parsing prose</>],
              [<code key="mc">--mcp-config</code>, <>Load MCP servers from JSON files or strings</>, <>Add <code>--strict-mcp-config</code> to use only those</>],
              [<code key="s">--settings</code>, <>Path to a settings file, or inline JSON</>, <><code>--setting-sources user,project</code> controls what else loads</>],
              [<code key="bg">--bg, --background</code>, <>Start as a background agent and return immediately</>, <><code>claude attach &lt;id&gt;</code> to reconnect</>],
              [<code key="fs">--fork-session</code>, <>New session ID instead of reusing the original</>, <>Use with <code>--resume</code></>],
              [<code key="bare">--bare</code>, <>Skip auto-discovery of hooks, skills, plugins, MCP, auto memory</>, <>The bisect tool when your config misbehaves</>],
              [<code key="safe">--safe-mode</code>, <>Start with all customizations disabled</>, <>Broader hammer than <code>--bare</code></>],
              [<code key="v">--verbose</code>, <>Verbose logging</>, <>Shows exact tool parameter names and values</>],
            ]}
            caption="From the CLI reference. Flags not on this list exist — these are the ones worth memorizing."
          />

          <Callout variant="danger" title="--dangerously-skip-permissions is a team decision, not a personal one">
            <p>
              It skips prompts including for writes to <code>.git</code>, <code>.claude</code>,{" "}
              <code>.vscode</code>, <code>.husky</code> and friends. A handful of things still
              prompt: explicit <code>ask</code> rules, connector tools your org set to ask, MCP tools
              marked <code>requiresUserInteraction</code>, and root/home removals such as{" "}
              <code>rm -rf ~</code> as a circuit breaker. Everything else is yours to lose. Set{" "}
              <code>permissions.disableBypassPermissionsMode: &ldquo;disable&rdquo;</code> in managed
              settings if you want it gone org-wide.
            </p>
          </Callout>
        </Section>

        <Section id="commands" title="Slash commands, by purpose" kicker="IN-SESSION">
          <Table
            head={["Group", "Commands"]}
            dense
            rows={[
              [
                <>Context</>,
                <><code>/clear</code> new conversation · <code>/compact [instructions]</code> summarize · <code>/context [all]</code> usage grid · <code>/rewind</code> checkpoint restore · <code>/export</code> · <code>/copy [N]</code> · <code>/branch [name]</code> · <code>/fork</code> · <code>/btw</code> side question</>,
              ],
              [
                <>Set up a repo</>,
                <><code>/init</code> write CLAUDE.md · <code>/memory</code> edit memory files · <code>/doctor</code> checkup that can fix things · <code>/add-dir &lt;path&gt;</code> · <code>/cd &lt;path&gt;</code> · <code>/terminal-setup</code></>,
              ],
              [
                <>Control</>,
                <><code>/permissions</code> · <code>/hooks</code> · <code>/config</code> · <code>/model</code> · <code>/effort</code> · <code>/plan</code></>,
              ],
              [
                <>Delegate</>,
                <><code>/subtask</code> side task reporting back · <code>/background</code> detach this session · <code>/tasks</code> background work · <code>/status</code> live status · <code>/batch</code> parallel large-scale change · <code>/loop</code> · <code>/goal</code></>,
              ],
              [
                <>Review (bundled skills)</>,
                <><code>/code-review [--fix]</code> diff review · <code>/review</code> fast read-only PR review · <code>/security-review</code> · <code>/simplify</code> · <code>/verify</code> · <code>/pr-comments</code></>,
              ],
              [
                <>Extend</>,
                <><code>/mcp</code> servers and OAuth · <code>/plugin</code> · <code>/agents</code> · <code>/keybindings</code></>,
              ],
              [
                <>Sessions &amp; account</>,
                <><code>/resume</code> · <code>/usage</code> (<code>/cost</code> is an alias) · <code>/insights</code> · <code>/login</code> · <code>/logout</code> · <code>/upgrade</code> · <code>/help</code> · <code>/exit</code></>,
              ],
              [
                <>Elsewhere</>,
                <><code>/web-setup</code> · <code>/desktop</code> · <code>/teleport</code> pull a web session local · <code>/remote-control</code> · <code>/install-github-app</code> · <code>/bug</code> · <code>/feedback</code></>,
              ],
            ]}
            caption="Type / to see the live list — it includes your skills, plugin commands and MCP prompts, and some built-ins depend on your plan or platform."
          />
        </Section>

        <Section id="keys" title="Keys and input prefixes" kicker="INTERACTION">
          <Table
            head={["Key", "Does", "Detail"]}
            dense
            rows={[
              [<Kbd key="esc">Esc</Kbd>, <>Interrupt Claude, or close a dialog</>, <>Work done so far is kept. With a dialog open it closes the dialog instead (v2.1.202+)</>],
              [<span key="ee"><Kbd>Esc</Kbd> <Kbd>Esc</Kbd></span>, <>Clear the draft, or rewind</>, <>Text in the prompt: clears and saves to history. Empty prompt: opens the rewind menu</>],
              [<Kbd key="st">Shift+Tab</Kbd>, <>Cycle permission modes</>, <><code>default</code> (shown as Manual) → <code>acceptEdits</code> → <code>plan</code>, plus any you have enabled. <Kbd>Alt+M</Kbd> on some Windows runtimes</>],
              [<Kbd key="cc">Ctrl+C</Kbd>, <>Interrupt, or clear input</>, <>Nothing running: first press clears the prompt, second exits</>],
              [<Kbd key="cd">Ctrl+D</Kbd>, <>Exit</>, <>Second press within 800ms. With text in the prompt it deletes forward instead</>],
              [<Kbd key="co">Ctrl+O</Kbd>, <>Toggle transcript viewer</>, <>Expands tool calls and collapsed MCP calls</>],
              [<Kbd key="cr">Ctrl+R</Kbd>, <>Reverse search history</>, <>Readline-style</>],
              [<Kbd key="cl">Ctrl+L</Kbd>, <>Redraw screen</>, <>In fullscreen rendering, twice within 2s runs <code>/clear</code></>],
              [<Kbd key="cb">Ctrl+B</Kbd>, <>Background running tasks</>, <>Bash commands and agents. tmux users press twice</>],
              [<Kbd key="ct">Ctrl+T</Kbd>, <>Toggle Claude&rsquo;s to-do checklist</>, <>Not the background-task view — that is <code>/tasks</code></>],
              [<span key="cg"><Kbd>Ctrl+G</Kbd> / <Kbd>Ctrl+X</Kbd> <Kbd>Ctrl+E</Kbd></span>, <>Edit prompt in <code>$EDITOR</code></>, <>For anything over a paragraph</>],
              [<span key="xk"><Kbd>Ctrl+X</Kbd> <Kbd>Ctrl+K</Kbd></span>, <>Stop all background subagents</>, <>Press twice within 3 seconds to confirm</>],
              [<Kbd key="cs">Ctrl+S</Kbd>, <>Stash / restore the prompt</>, <>Restores cursor position and pasted content too</>],
              [<Kbd key="op">Option+P</Kbd>, <>Switch model</>, <><Kbd>Alt+P</Kbd> on Windows and Linux; keeps your prompt</>],
              [<Kbd key="ot">Option+T</Kbd>, <>Toggle extended thinking</>, <>Works on macOS without Meta config as of v2.1.132</>],
              [<Kbd key="cv">Ctrl+V</Kbd>, <>Paste image from clipboard</>, <><Kbd>Cmd+V</Kbd> in iTerm2, <Kbd>Alt+V</Kbd> on Windows/WSL. Inserts an <code>[Image #N]</code> chip you can reference positionally</>],
              [<Kbd key="q">?</Kbd>, <>Shortcut help panel</>, <>Only on an empty input</>],
            ]}
          />

          <Table
            head={["Prefix / method", "Effect"]}
            dense
            rows={[
              [<code key="slash">/</code>, <>Commands and skills, at the start of the line</>],
              [<code key="bang">!</code>, <>Shell mode: run the command, add its output to the session, and have Claude respond to it</>],
              [<code key="at">@</code>, <>File path autocomplete — the cheapest way to put a file in context</>],
              [<code key="colon">:</code>, <>Emoji shortcode (v2.1.217+)</>],
              [<>Images</>, <>Paste with <Kbd>Ctrl+V</Kbd>, drag and drop into the prompt, or just give the absolute path in your message</>],
              [<>Multiline</>, <><Kbd>\</Kbd>+<Kbd>Enter</Kbd> anywhere · <Kbd>Ctrl+J</Kbd> anywhere · <Kbd>Shift+Enter</Kbd> native in iTerm2, WezTerm, Ghostty, Kitty, Warp, Apple Terminal, Windows Terminal — run <code>/terminal-setup</code> for VS Code, Cursor, Alacritty, Zed</>],
              [<>Piping</>, <><code>cat error.log | claude -p &ldquo;explain&rdquo;</code></>],
            ]}
          />

          <Callout variant="warn" title="Do not put # on the printed sheet">
            <p>
              <code>#</code> used to be the documented shortcut for adding a memory. It is not in the
              current memory page or the quick-commands table, and there is a closed regression
              report against it. Use <code>/memory</code>, ask Claude to &ldquo;add this to
              CLAUDE.md,&rdquo; or let auto memory handle it. If a student swears it still works,
              they may be right on their build — the docs no longer promise it.
            </p>
          </Callout>
        </Section>

        <Section id="files" title="Where everything lives" kicker="FILE LOCATIONS">
          <FileTree
            caption="Project scope, committed unless noted. .mcp.json sits at the repo root, not inside .claude/."
            nodes={[
              {
                name: "your-project/",
                kind: "dir",
                children: [
                  { name: "CLAUDE.md", note: "project memory — or .claude/CLAUDE.md", accent: "context" },
                  { name: "CLAUDE.local.md", note: "personal, gitignore it; per-worktree only" },
                  { name: ".mcp.json", note: "project-scoped MCP servers", accent: "mcp" },
                  {
                    name: ".claude/",
                    kind: "dir",
                    children: [
                      { name: "settings.json", note: "permissions, hooks, statusLine, model, env, outputStyle" },
                      { name: "settings.local.json", note: "yours; written at the git repo root (v2.1.211+)" },
                      { name: "skills/<name>/SKILL.md", note: "plus scripts/, references/", accent: "skill" },
                      { name: "commands/<name>.md", note: "legacy single-file command form", accent: "command" },
                      { name: "agents/<name>.md", note: "subagents", accent: "agent" },
                      { name: "rules/<topic>.md", note: "path-scoped instructions" },
                      { name: "hooks/", note: "convention, not magic — scripts your settings point at", accent: "hook" },
                      { name: "output-styles/", note: "rare at project scope" },
                    ],
                  },
                ],
              },
            ]}
          />

          <FileTree
            caption="User scope. ~/.claude.json is app state — permissions, hooks and env there are silently ignored."
            nodes={[
              {
                name: "~/",
                kind: "dir",
                children: [
                  { name: ".claude.json", note: "OAuth session, local/user MCP config, per-project state" },
                  {
                    name: ".claude/",
                    kind: "dir",
                    children: [
                      { name: "CLAUDE.md", note: "your instructions, every project", accent: "context" },
                      { name: "settings.json", note: "your settings, every project" },
                      { name: "keybindings.json" },
                      { name: "skills/", accent: "skill" },
                      { name: "agents/", accent: "agent" },
                      { name: "commands/", accent: "command" },
                      { name: "rules/" },
                      { name: "projects/<project>/memory/MEMORY.md", note: "auto memory — Claude writes this" },
                    ],
                  },
                ],
              },
            ]}
          />

          <Table
            head={["Managed policy files", "Path"]}
            dense
            rows={[
              [<>macOS</>, <code key="m">/Library/Application Support/ClaudeCode/</code>],
              [<>Linux, WSL</>, <code key="l">/etc/claude-code/</code>],
              [<>Windows</>, <code key="w">C:\Program Files\ClaudeCode\</code>],
            ]}
            caption="managed-settings.json and CLAUDE.md both live here. Also delivered by MDM plist / registry policy and by server-managed settings."
          />

          <PrecedenceStack
            title="Settings precedence"
            caption="Scalars override. Permission rules merge instead — a deny at any level beats an allow at every other level, and fallbackModel does not merge at all."
            layers={[
              { label: "Managed", path: "managed-settings.json", note: "cannot be overridden" },
              { label: "CLI", path: "--settings, --allowedTools", note: "this session only" },
              { label: "Local", path: ".claude/settings.local.json", note: "yours, this repo" },
              { label: "Project", path: ".claude/settings.json", note: "committed" },
              { label: "User", path: "~/.claude/settings.json", note: "the fallback" },
            ]}
          />
        </Section>

        <Section id="agent-frontmatter" title="Subagent frontmatter" kicker="AGENTS">
          <Table
            head={["Field", "Values", "Notes"]}
            dense
            rows={[
              [<code key="n">name</code>, <>lowercase-with-hyphens</>, <>Required. The identity — the filename is cosmetic. Hooks see it as <code>agent_type</code></>],
              [<code key="d">description</code>, <>prose</>, <>Required. This is what Claude reads to decide to delegate</>],
              [<code key="t">tools</code>, <>comma-separated</>, <>Omit to inherit. JSON array in <code>--agents</code> and the SDK</>],
              [<code key="dt">disallowedTools</code>, <>comma-separated</>, <>Subtracted from the inherited or listed set</>],
              [<code key="m">model</code>, <><code>sonnet</code>, <code>opus</code>, <code>haiku</code>, <code>fable</code>, full ID, <code>inherit</code></>, <>Defaults to <code>inherit</code></>],
              [<code key="pm">permissionMode</code>, <><code>default</code>, <code>acceptEdits</code>, <code>auto</code>, <code>dontAsk</code>, <code>bypassPermissions</code>, <code>plan</code></>, <><code>manual</code> alias needs v2.1.200+. Ignored for plugin subagents</>],
              [<code key="mt">maxTurns</code>, <>number</>, <>Hard stop</>],
              [<code key="s">skills</code>, <>list</>, <>Preloads the <strong>full</strong> skill body at startup, not the description</>],
              [<code key="mcp">mcpServers</code>, <>names or inline defs</>, <>Ignored for plugin subagents</>],
              [<code key="h">hooks</code>, <>hook config</>, <>Scoped to this subagent. Ignored for plugin subagents</>],
              [<code key="mem">memory</code>, <><code>user</code>, <code>project</code>, <code>local</code></>, <>Cross-session learning</>],
              [<code key="b">background</code>, <>boolean</>, <>Force background. Unset: Claude chooses, and defaults to background as of v2.1.198</>],
              [<code key="e">effort</code>, <><code>low</code> … <code>max</code></>, <>Overrides session effort</>],
              [<code key="i">isolation</code>, <><code>worktree</code></>, <>Temporary git worktree, branched from your default branch</>],
              [<code key="c">color</code>, <>red, blue, green, yellow, purple, orange, pink, cyan</>, <>Task list and transcript</>],
              [<code key="ip">initialPrompt</code>, <>prose</>, <>Auto-submitted first turn when this runs as the main session agent</>],
            ]}
            caption="Only name and description are required. Docs: sub-agents."
          />
        </Section>

        <Section id="skill-frontmatter" title="Skill frontmatter" kicker="SKILLS">
          <Table
            head={["Field", "Values", "Notes"]}
            dense
            rows={[
              [<code key="n">name</code>, <>string</>, <>Defaults to the directory name</>],
              [<code key="d">description</code>, <>prose</>, <>Recommended, not required. <code>description</code> + <code>when_to_use</code> truncate at <strong>1,536 characters</strong> in the listing</>],
              [<code key="w">when_to_use</code>, <>prose</>, <>Trigger phrases. Appended to <code>description</code>, counts against the same cap</>],
              [<code key="ah">argument-hint</code>, <><code>[issue-number]</code></>, <>Autocomplete hint</>],
              [<code key="a">arguments</code>, <>string or list</>, <>Named positional args for <code>$name</code> substitution</>],
              [<code key="dmi">disable-model-invocation</code>, <>boolean</>, <>Only you can run it. Use for anything with side effects</>],
              [<code key="ui">user-invocable</code>, <>boolean</>, <><code>false</code> hides it from the <code>/</code> menu. Menu visibility only — it does not block the Skill tool</>],
              [<code key="at">allowed-tools</code>, <>list</>, <><strong>Grants</strong> permission for the invoking turn. It does not restrict</>],
              [<code key="dt">disallowed-tools</code>, <>list</>, <>Removes tools while the skill is active</>],
              [<code key="m">model</code>, <>same values as <code>/model</code>, or <code>inherit</code></>, <>Rest of the current turn only</>],
              [<code key="e">effort</code>, <><code>low</code> … <code>max</code></>, <>Inherits from session by default</>],
              [<code key="c">context</code>, <><code>fork</code></>, <>Runs the skill in a forked subagent context</>],
              [<code key="ag">agent</code>, <>agent type</>, <>Which subagent executes it when <code>context: fork</code></>],
              [<code key="b">background</code>, <>boolean</>, <>Only with <code>context: fork</code>. Default <code>true</code>. Needs v2.1.218+</>],
              [<code key="p">paths</code>, <>globs</>, <>Limits auto-activation to matching files</>],
              [<code key="h">hooks</code>, <>hook config</>, <>Scoped to the skill lifecycle</>],
              [<code key="sh">shell</code>, <><code>bash</code>, <code>powershell</code></>, <>For <code>!</code> command injection</>],
            ]}
            caption="All fields optional. Substitutions: $ARGUMENTS, $ARGUMENTS[N], $N (0-based — $0 is the first), $name, ${CLAUDE_SKILL_DIR}, ${CLAUDE_PROJECT_DIR}, ${CLAUDE_SESSION_ID}, ${CLAUDE_EFFORT}."
          />
        </Section>

        <Section id="hooks" title="Hook events, config, exit codes" kicker="HOOKS">
          <Table
            head={["Cadence", "Events"]}
            dense
            rows={[
              [<>Once per session</>, <><code>SessionStart</code>, <code>SessionEnd</code>, <code>Setup</code></>],
              [<>Once per turn</>, <><code>UserPromptSubmit</code>, <code>UserPromptExpansion</code>, <code>Stop</code>, <code>StopFailure</code></>],
              [<>Every tool call</>, <><code>PreToolUse</code>, <code>PostToolUse</code>, <code>PostToolUseFailure</code>, <code>PostToolBatch</code>, <code>PermissionRequest</code>, <code>PermissionDenied</code></>],
              [<>Subagents &amp; tasks</>, <><code>SubagentStart</code>, <code>SubagentStop</code>, <code>TaskCreated</code>, <code>TaskCompleted</code>, <code>TeammateIdle</code></>],
              [<>Environment</>, <><code>FileChanged</code>, <code>ConfigChange</code>, <code>CwdChanged</code>, <code>InstructionsLoaded</code>, <code>WorktreeCreate</code>, <code>WorktreeRemove</code></>],
              [<>Context &amp; UI</>, <><code>PreCompact</code>, <code>PostCompact</code>, <code>Notification</code>, <code>MessageDisplay</code>, <code>Elicitation</code>, <code>ElicitationResult</code></>],
            ]}
            caption="~30 events exist. Learn the first three rows; look the rest up when a need appears."
          />

          <CodeBlock
            lang="json"
            code={HOOK_SKELETON}
            filename=".claude/settings.json"
            caption="Three levels: event → matcher group → handler array. An omitted matcher, empty string or * matches everything. matcher is a regex, so Edit|Write works."
          />

          <Table
            head={["Exit code", "stdout", "stderr", "Effect"]}
            dense
            rows={[
              [
                <code key="0">0</code>,
                <>Parsed as JSON if it starts with <code>{"{"}</code>. Shown to Claude only on <code>UserPromptSubmit</code>, <code>UserPromptExpansion</code>, <code>SessionStart</code>; otherwise debug log</>,
                <>Debug log</>,
                <>Success</>,
              ],
              [
                <code key="2">2</code>,
                <>Ignored entirely</>,
                <>Fed back to Claude as the reason</>,
                <>Blocking error — where the event supports blocking</>,
              ],
              [
                <>anything else</>,
                <>Ignored</>,
                <>First line shown as <code>&lt;hook name&gt; hook error</code></>,
                <>Non-blocking. Execution continues</>,
              ],
            ]}
            caption="Pick one contract per hook: exit codes alone, or exit 0 plus JSON on stdout. Never both."
          />

          <Table
            head={["Exit 2 blocks", "Exit 2 does not block"]}
            dense
            rows={[
              [
                <><code>PreToolUse</code> (blocks the call) · <code>PermissionRequest</code> (denies) · <code>UserPromptSubmit</code> (blocks and erases the prompt) · <code>UserPromptExpansion</code> · <code>Stop</code> / <code>SubagentStop</code> (forces continuation) · <code>PostToolBatch</code> · <code>PreCompact</code> · <code>TaskCreated</code> / <code>TaskCompleted</code> · <code>ConfigChange</code> · <code>Elicitation</code></>,
                <><code>PostToolUse</code> and <code>PostToolUseFailure</code> (stderr reaches Claude, but the tool already ran) · <code>SessionStart</code> / <code>SessionEnd</code> / <code>Setup</code> / <code>SubagentStart</code> (user sees stderr, Claude does not) · <code>Notification</code> · <code>StopFailure</code> · <code>InstructionsLoaded</code> · <code>MessageDisplay</code> · <code>FileChanged</code> · <code>CwdChanged</code></>,
              ],
            ]}
            caption="WorktreeCreate is the odd one out: any non-zero exit fails worktree creation."
          />

          <Prose>
            <p>
              Full JSON decision contracts, matcher semantics and 22 recipes live on{" "}
              <Link href="/building/hooks">Hooks</Link>.
            </p>
          </Prose>
        </Section>

        <Section id="permissions" title="Permission rules and modes" kicker="PERMISSIONS">
          <CodeBlock
            lang="json"
            code={PERMISSIONS}
            filename=".claude/settings.json"
            caption="Evaluated deny → ask → allow; first match wins and specificity does not change the order. A broad deny cannot carry allowlist exceptions."
          />

          <Table
            head={["Syntax", "Means"]}
            dense
            rows={[
              [<code key="b">Bash</code>, <>Every Bash command. As a <code>deny</code>, a bare tool name removes the tool from Claude&rsquo;s context entirely</>],
              [<code key="bn">Bash(npm run *)</code>, <>Glob anywhere in the command. The space matters: <code>Bash(ls *)</code> matches <code>ls -la</code> but not <code>lsof</code></>],
              [<code key="bc">Bash(ls:*)</code>, <>Same as <code>Bash(ls *)</code>. The <code>:*</code> form is only recognized at the end</>],
              [<code key="r">Read(./.env)</code>, <>gitignore-style path. <code>{"//abs"}</code> = filesystem root, <code>~/x</code> = home, <code>/x</code> = <strong>relative to the settings file</strong>, <code>x</code> = cwd</>],
              [<code key="e">Edit(/src/**/*.ts)</code>, <>Covers every file-editing tool. <code>Write(...)</code> and <code>Glob(...)</code> path rules are accepted but never matched — v2.1.210+ warns at startup</>],
              [<code key="w">WebFetch(domain:*.example.com)</code>, <>Any subdomain at any depth, but not the apex</>],
              [<code key="mcp">mcp__github__get_*</code>, <>Allow globs must sit after a literal <code>mcp__&lt;server&gt;__</code>. An unanchored allow glob like <code>&ldquo;mcp__*&rdquo;</code> is skipped with a warning</>],
              [<code key="ag">Agent(Explore)</code>, <>Deny to switch off a built-in or custom subagent</>],
              [<code key="par">Agent(model:opus)</code>, <>Deny/ask only: match a top-level input parameter. Not available for <code>command</code>, <code>file_path</code>, <code>url</code> and friends</>],
            ]}
          />

          <Table
            head={["Mode", "Behavior"]}
            dense
            rows={[
              [<code key="d">default</code>, <>Prompts on first use of each tool. Labeled <strong>Manual</strong> in the UI (v2.1.200+)</>],
              [<code key="ae">acceptEdits</code>, <>Auto-accepts file edits plus <code>mkdir</code>, <code>touch</code>, <code>mv</code>, <code>cp</code> inside your working directories</>],
              [<code key="p">plan</code>, <>Reads and runs read-only commands, does not edit source</>],
              [<code key="a">auto</code>, <>Auto-approves with background safety checks against your stated request</>],
              [<code key="da">dontAsk</code>, <>Auto-<em>denies</em> anything not pre-approved. Never prompts</>],
              [<code key="bp">bypassPermissions</code>, <>Skips prompts. Containers and VMs only</>],
            ]}
            caption="Set with --permission-mode, permissions.defaultMode, or Shift+Tab. Full treatment on Permissions."
          />
        </Section>

        <Section id="mcp" title="MCP" kicker="INTEGRATIONS">
          <CodeBlock lang="bash" code={MCP_ADD} caption="Everything after -- goes to the server untouched. Put at least one other option between --env and the server name, or the name is parsed as another KEY=value pair and rejected." />

          <CodeBlock
            lang="json"
            code={MCP_JSON}
            filename=".mcp.json"
            caption="Repo root, committed. Scopes, lowest precedence first: user (~/.claude.json) < project (.mcp.json) < local (default, private to you, and it wins). Plugin servers and claude.ai connectors rank below all three. No field merging between scopes."
          />

          <Callout variant="note" title="claude mcp add never validates credentials">
            <p>
              A placeholder token is accepted happily and the server fails later. Run{" "}
              <code>/mcp</code> and confirm it says <code>connected</code>, not <code>failed</code>.
              Server names may contain only letters, numbers, hyphens and underscores, and{" "}
              <code>workspace</code>, <code>claude-in-chrome</code>, <code>computer-use</code> are
              reserved.
            </p>
          </Callout>
        </Section>

        <Section id="first-hour" title="First hour on a new repo" kicker="RUNBOOK">
          <CodeBlock lang="text" code={RUNBOOK} copy={false} />

          <Prose>
            <p>
              The one people skip is step 4. Twenty minutes of{" "}
              <Link href="/foundations/permissions">permission rules</Link> committed to{" "}
              <code>.claude/settings.json</code> is the difference between an agent that works and an
              agent you babysit.
            </p>
          </Prose>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            Four flags cover most days: <code>-p</code>, <code>-c</code>, <code>-r</code>,{" "}
            <code>--permission-mode</code>. The rest are for CI and debugging.
          </>,
          <>
            <Kbd>Esc</Kbd> interrupts, <Kbd>Esc</Kbd> <Kbd>Esc</Kbd> rewinds, <Kbd>Shift+Tab</Kbd>{" "}
            cycles modes. Those three keys are 90% of the interaction model.
          </>,
          <>
            <code>~/.claude.json</code> is app state. Permissions, hooks and env belong in{" "}
            <code>~/.claude/settings.json</code> — two different files, and the wrong one fails
            silently.
          </>,
          <>
            Hook exit code 2 is the whole contract: stderr goes to Claude, stdout is ignored, and
            only some events can actually block.
          </>,
          <>
            Permission rules merge across scopes and are evaluated deny → ask → allow. A deny
            anywhere beats an allow everywhere. See{" "}
            <Link href="/foundations/permissions">Permissions</Link>.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — CLI reference",
            href: "https://code.claude.com/docs/en/cli-reference",
            note: "every flag and subcommand in the launch table",
          },
          {
            title: "Claude Code docs — Interactive mode",
            href: "https://code.claude.com/docs/en/interactive-mode",
            note: "keyboard shortcuts, quick-command prefixes, multiline input, vim mode",
          },
          {
            title: "Claude Code docs — Commands reference",
            href: "https://code.claude.com/docs/en/commands",
            note: "the built-in slash command list, including which ones are bundled skills",
          },
          {
            title: "Claude Code docs — Quickstart",
            href: "https://code.claude.com/docs/en/quickstart",
            note: "install methods, auto-update behavior and the login flow",
          },
          {
            title: "Claude Code docs — Configure permissions",
            href: "https://code.claude.com/docs/en/permissions",
            note: "rule syntax, path pattern anchoring, modes, and the deny/ask/allow ordering",
          },
          {
            title: "Claude Code docs — Hooks",
            href: "https://code.claude.com/docs/en/hooks",
            note: "event list, matcher groups, exit codes and the per-event blocking table",
          },
          {
            title: "Claude Code docs — Settings",
            href: "https://code.claude.com/docs/en/settings",
            note: "scopes, precedence, and where settings.local.json is written",
          },
          {
            title: "Claude Code docs — Skills",
            href: "https://code.claude.com/docs/en/skills",
            note: "frontmatter reference, string substitutions, invocation control",
          },
          {
            title: "Claude Code docs — Subagents",
            href: "https://code.claude.com/docs/en/sub-agents",
            note: "the complete agent frontmatter table",
          },
          {
            title: "Claude Code docs — MCP",
            href: "https://code.claude.com/docs/en/mcp",
            note: "claude mcp add syntax, the -- separator, scopes and reserved names",
          },
          {
            title: "Claude Code docs — Memory",
            href: "https://code.claude.com/docs/en/memory",
            note: "the CLAUDE.md hierarchy and exact managed-policy paths",
          },
          {
            title: "Claude Code docs — The .claude directory",
            href: "https://code.claude.com/docs/en/claude-directory",
            note: "the file map both trees are built from",
          },
          {
            title: "Claude Code docs — Best practices",
            href: "https://code.claude.com/docs/en/best-practices",
            note: "the five input channels, including drag-and-drop images",
          },
        ]}
      />

      <PageNav href="/reference/cheatsheet" />
    </>
  );
}
