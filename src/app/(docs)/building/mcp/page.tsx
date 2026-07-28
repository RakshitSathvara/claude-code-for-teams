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
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "MCP servers",
  description:
    "Connect Claude Code to GitHub, Sentry, Playwright and Postgres over the Model Context Protocol — transports, scopes, .mcp.json, auth, permission rules, and the token cost.",
};

const MCP_ADD = `# Remote HTTP server — the recommended shape for anything hosted
claude mcp add --transport http notion https://mcp.notion.com/mcp

# ...with a static bearer token
claude mcp add --transport http github https://api.githubcopilot.com/mcp/ \\
  --header "Authorization: Bearer YOUR_GITHUB_PAT"

# Remote SSE server — deprecated transport, still what some vendors ship
claude mcp add --transport sse asana https://mcp.asana.com/sse

# Local stdio server: everything after -- is the server's command, untouched
claude mcp add --env AIRTABLE_API_KEY=YOUR_KEY --transport stdio airtable \\
  -- npx -y airtable-mcp-server

# WebSocket has no --transport value; add it as raw JSON
claude mcp add-json events-server \\
  '{"type":"ws","url":"wss://mcp.example.com/socket","headers":{"Authorization":"Bearer YOUR_TOKEN"}}'`;

const MCP_ADD_BAD = `# Wrong: no --, so Claude Code tries to parse --port as one of its own flags
claude mcp add myserver python server.py --port 8080

# Wrong: the server name sits directly after --env, so the CLI reads
# "myserver" as another KEY=value pair and rejects it
claude mcp add --env KEY=value myserver -- npx -y my-server`;

const MCP_ADD_GOOD = `# -- separates Claude Code's options from the server's, and at least one
# other option sits between --env and the server name
claude mcp add --env KEY=value --transport stdio myserver \\
  -- python server.py --port 8080`;

const MCP_CLI = `claude mcp list                    # every configured server + connection status
claude mcp get github              # one server's resolved config
claude mcp remove github
claude mcp add-from-claude-desktop # import Claude Desktop's servers (macOS and WSL only)
claude mcp reset-project-choices   # forget your approve/reject answers for .mcp.json
claude mcp login sentry            # run the OAuth flow from the shell (v2.1.186+)
claude mcp logout sentry
claude mcp serve                   # run Claude Code itself as a stdio MCP server`;

const MCP_JSON = `{
  "mcpServers": {
    "claude-code-docs": {
      "type": "http",
      "url": "https://code.claude.com/docs/mcp"
    },

    "github": {
      "type": "http",
      "url": "https://api.githubcopilot.com/mcp/",
      "headers": {
        "Authorization": "Bearer \${GITHUB_PERSONAL_ACCESS_TOKEN}"
      }
    },

    "api-server": {
      "type": "http",
      "url": "\${API_BASE_URL:-https://api.example.com}/mcp",
      "headers": {
        "Authorization": "Bearer \${API_KEY}"
      },
      "timeout": 600000
    },

    "playwright": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest"]
    },

    "analytics-db": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@bytebase/dbhub", "--dsn", "\${ANALYTICS_READONLY_DSN}"]
    }
  }
}`;

const APPROVALS = `{
  "enabledMcpjsonServers": ["claude-code-docs", "github", "playwright"],
  "disabledMcpjsonServers": ["experimental-scraper"]
}`;

const AUTH_JSON = `{
  "mcpServers": {
    "slack": {
      "type": "http",
      "url": "https://mcp.slack.com/mcp",
      "oauth": {
        "clientId": "1601185624273.8899143856786",
        "callbackPort": 3118
      }
    },

    "internal-api": {
      "type": "http",
      "url": "https://mcp.internal.example.com",
      "headersHelper": "/opt/bin/get-mcp-auth-headers.sh"
    }
  }
}`;

const AUTH_SCOPES = `{
  "mcpServers": {
    "slack": {
      "type": "http",
      "url": "https://mcp.slack.com/mcp",
      "oauth": {
        "scopes": "channels:read chat:write search:read"
      }
    }
  }
}`;

const PERMS = `{
  "permissions": {
    "allow": [
      "mcp__github__get_*",
      "mcp__github__list_*",
      "mcp__github__search_*",
      "mcp__sentry__*",
      "mcp__playwright__browser_snapshot",
      "mcp__playwright__browser_navigate"
    ],
    "deny": [
      "mcp__github__delete_*",
      "mcp__analytics-db__execute_sql"
    ]
  }
}`;

const PERMS_BAD = `{
  "permissions": {
    "allow": ["mcp__*"]
  }
}`;

const RESOURCES = `Can you analyze @github:issue://123 and suggest a fix?

Please review the API documentation at @docs:file://api/authentication

Compare @postgres:schema://users with @docs:file://database/user-model`;

const PROMPTS = `/mcp__github__list_prs
/mcp__github__pr_review 456
/mcp__jira__create_issue "Bug in login flow" high`;

const TOOL_SEARCH = `# Default: MCP tool definitions are deferred and fetched on demand.
claude

# Threshold mode: load upfront only if the schemas fit in 5% of the window.
ENABLE_TOOL_SEARCH=auto:5 claude

# Off: every schema from every server loads at session start.
ENABLE_TOOL_SEARCH=false claude

# Raise the per-call MCP output cap (default 25,000 tokens).
export MAX_MCP_OUTPUT_TOKENS=50000`;

const ALWAYS_LOAD = `{
  "mcpServers": {
    "core-tools": {
      "type": "http",
      "url": "https://mcp.example.com/mcp",
      "alwaysLoad": true
    }
  }
}`;

const GH_ALLOWLIST = `{
  "permissions": {
    "allow": [
      "Bash(gh pr view *)",
      "Bash(gh pr list *)",
      "Bash(gh pr diff *)",
      "Bash(gh issue list *)",
      "Bash(gh run view *)"
    ]
  }
}`;

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Build the primitives"
        title="MCP servers"
        minutes={22}
        accent="mcp"
        tags={[".mcp.json", "claude mcp add", "mcp__server__tool"]}
        lede={
          <>
            MCP is how Claude Code reaches systems that do not live in your repo — your issue
            tracker, your error monitor, a real browser, a database. The mechanics are twenty
            minutes of work. The judgement call is whether you needed a server at all.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="what-it-is" title="What MCP actually is">
          <Prose>
            <p>
              The Model Context Protocol is an open standard for agent-to-tool integrations. A
              client (Claude Code) speaks JSON-RPC to a server, and the server advertises three
              kinds of capability: <strong>tools</strong>, functions Claude can call;{" "}
              <strong>resources</strong>, readable content addressed by URI; and{" "}
              <strong>prompts</strong>, parameterized templates that show up as slash commands. The
              server either runs as a subprocess on your machine or as a hosted HTTP service.
              Claude Code discovers what it offers at connect time, exposes the tools to the model
              under a namespaced name, and routes calls back over the transport. That is the whole
              protocol as far as a Claude Code user is concerned.
            </p>
            <p>
              The docs give the cleanest adoption trigger anyone has written for this:{" "}
              <em>
                connect a server when you find yourself copying data into chat from another tool,
                like an issue tracker or a monitoring dashboard.
              </em>{" "}
              If you are pasting Sentry stack traces or Jira descriptions into prompts more than
              once a week, that is the signal. If you are not, you are probably about to install
              something you will forget you installed.
            </p>
          </Prose>

          <Figure
            title="What a server advertises, and who pulls the trigger"
            caption="Most teams only ever use tools and never discover the other two. Resources are underrated: they are how you attach content without spending a tool-call round trip."
          >
            <div className="grid min-w-[560px] grid-cols-3 gap-3">
              <div className="rounded-lg border border-line bg-surface p-4">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-mcp">
                  Tools
                </p>
                <p className="mt-2 text-[13px] font-semibold text-fg">Claude decides</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
                  Callable functions. Appear as{" "}
                  <code className="font-mono text-[11.5px]">mcp__server__tool</code> and go through
                  the permission system like any other tool.
                </p>
              </div>
              <div className="rounded-lg border border-line bg-surface p-4">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-mcp">
                  Resources
                </p>
                <p className="mt-2 text-[13px] font-semibold text-fg">You decide</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
                  Content addressed by URI. You attach it with{" "}
                  <code className="font-mono text-[11.5px]">@server:scheme://path</code>, the same
                  way you reference a file.
                </p>
              </div>
              <div className="rounded-lg border border-line bg-surface p-4">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-mcp">
                  Prompts
                </p>
                <p className="mt-2 text-[13px] font-semibold text-fg">You decide</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
                  Server-authored templates surfaced as{" "}
                  <code className="font-mono text-[11.5px]">/mcp__server__prompt</code>, arguments
                  and all.
                </p>
              </div>
            </div>
          </Figure>

          <Prose>
            <p>
              Two newer capabilities matter for advanced setups. A server can request structured
              input from you mid-task (<strong>elicitation</strong>) — no configuration needed, the
              dialog just appears — and it can change its tool list at runtime via{" "}
              <code>list_changed</code> notifications, which Claude Code picks up automatically.
            </p>
          </Prose>
        </Section>

        <Section id="transports" title="The transports" kicker="STDIO, HTTP, SSE, WS">
          <Prose>
            <p>
              The MCP spec defines two standard transports and Claude Code exposes four types. The
              vocabulary does not line up perfectly, which is where most of the confusion comes
              from.
            </p>
          </Prose>

          <Table
            head={["Type", "What it is", "Add with --transport?", "OAuth?"]}
            rows={[
              [
                <>
                  <code>http</code>
                </>,
                <>
                  Streamable HTTP, one endpoint handling POST and GET. The recommended option for
                  remote servers.
                </>,
                <>Yes</>,
                <>Yes</>,
              ],
              [
                <>
                  <code>sse</code>
                </>,
                <>
                  The legacy HTTP+SSE transport from protocol version 2024-11-05.{" "}
                  <strong>Deprecated</strong> — use <code>http</code> where the vendor offers it.
                </>,
                <>Yes</>,
                <>Yes</>,
              ],
              [
                <>
                  <code>stdio</code>
                </>,
                <>
                  A local subprocess; JSON-RPC over stdin/stdout, logs on stderr. The default when{" "}
                  <code>--transport</code> is omitted.
                </>,
                <>Yes (default)</>,
                <>No — the OAuth flags have no effect</>,
              ],
              [
                <>
                  <code>ws</code>
                </>,
                <>
                  Persistent bidirectional WebSocket. Accepts the same <code>url</code>,{" "}
                  <code>headers</code>, <code>headersHelper</code>, <code>timeout</code> and{" "}
                  <code>alwaysLoad</code> fields as <code>http</code>.
                </>,
                <>
                  <strong>No</strong> — JSON config only
                </>,
                <>No, header auth only</>,
              ],
            ]}
            caption="Reach for http unless the vendor gives you no choice. It is the only one with both OAuth and a CLI flag."
          />

          <Callout variant="tip" title="streamable-http is an accepted alias">
            <p>
              In JSON config the <code>type</code> field accepts <code>streamable-http</code> as an
              alias for <code>http</code>, because that is the name the MCP spec uses. Configs
              copied straight from a vendor&rsquo;s README work without editing.
            </p>
          </Callout>

          <Callout variant="warn" title="A url with no type is silently the wrong kind of server">
            <p>
              Claude Code reads an entry with no <code>type</code> as a stdio server. If that entry
              has a <code>url</code>, the server is skipped with{" "}
              <code>
                MCP server &quot;&lt;name&gt;&quot; has a &quot;url&quot; but no &quot;type&quot;
              </code>
              . Older versions reported it as{" "}
              <code>command: expected string, received undefined</code>, which sent a lot of people
              hunting in the wrong direction. Always write the <code>type</code>.
            </p>
          </Callout>

          <Prose>
            <p>
              If you are writing a stdio server rather than consuming one, two facts save you an
              afternoon. Claude Code sets <code>CLAUDE_PROJECT_DIR</code> in the spawned process
              environment, so you can resolve project-relative paths without trusting the working
              directory. And a server that restricts its own filesystem access should implement the
              MCP <code>roots/list</code> request — Claude Code answers with the session&rsquo;s
              launch directory plus every directory added via <code>--add-dir</code>,{" "}
              <code>/add-dir</code>, or <code>additionalDirectories</code>, and sends{" "}
              <code>notifications/roots/list_changed</code> when that set changes.
            </p>
            <p>
              The classic stdio bug: a stray <code>console.log</code>. The spec says a server{" "}
              <strong>must not</strong> write anything to stdout that is not a valid MCP message.
              Logs go to stderr.
            </p>
          </Prose>
        </Section>

        <Section id="adding" title="claude mcp add, exactly">
          <Prose>
            <p>
              Four shapes cover everything. Note the position of <code>--</code> in the stdio
              example: it is not decoration.
            </p>
          </Prose>

          <CodeBlock lang="bash" code={MCP_ADD} caption="Server names may contain only letters, numbers, hyphens and underscores." />

          <Table
            head={["Flag", "Short", "What it does"]}
            rows={[
              [
                <><code>--transport</code></>,
                <><code>-t</code></>,
                <><code>http</code>, <code>sse</code> or <code>stdio</code>. Defaults to <code>stdio</code>.</>,
              ],
              [
                <><code>--scope</code></>,
                <><code>-s</code></>,
                <><code>local</code> (default), <code>project</code> or <code>user</code>.</>,
              ],
              [
                <><code>--env KEY=value</code></>,
                <><code>-e</code></>,
                <>Environment variables for stdio servers. Accepts multiple pairs.</>,
              ],
              [
                <><code>--header &quot;Name: value&quot;</code></>,
                <><code>-H</code></>,
                <>A static HTTP header for <code>http</code> and <code>sse</code> servers.</>,
              ],
              [
                <><code>--callback-port</code></>,
                <>—</>,
                <>Pin the OAuth callback port to match a pre-registered <code>http://localhost:PORT/callback</code>.</>,
              ],
              [
                <><code>--client-id</code> / <code>--client-secret</code></>,
                <>—</>,
                <>Pre-registered OAuth credentials for servers without dynamic client registration. <code>--client-secret</code> prompts with masked input, or reads <code>MCP_CLIENT_SECRET</code> in CI.</>,
              ],
            ]}
            dense
            caption="The OAuth flags apply only to http and sse. They are silently inert on stdio servers."
          />

          <SubHeading>The two mistakes everyone makes in the first ten minutes</SubHeading>

          <CodeBlock lang="bash" code={MCP_ADD_BAD} tone="bad" />
          <CodeBlock
            lang="bash"
            code={MCP_ADD_GOOD}
            tone="good"
            caption="Everything after -- is passed to the server untouched. And because --env greedily consumes KEY=value pairs, put at least one other option between it and the server name."
          />

          <Prose>
            <p>Everything else you will need day to day:</p>
          </Prose>

          <CodeBlock lang="bash" code={MCP_CLI} />

          <Callout variant="warn" title="claude mcp add does not check your credentials">
            <p>
              It writes the config and exits. A placeholder token is accepted happily; the failure
              shows up later as a connection error. Verify with <code>/mcp</code> or{" "}
              <code>claude mcp list</code> and confirm the server reads <code>✔ Connected</code>,
              not <code>! Needs authentication</code> or <code>✘ Failed to connect</code>.
            </p>
          </Callout>

          <Callout variant="note" title="Reserved names">
            <p>
              <code>workspace</code>, <code>claude-in-chrome</code>, <code>computer-use</code>,{" "}
              <code>Claude Preview</code> and <code>Claude Browser</code> belong to Claude
              Code&rsquo;s built-in servers. A config that defines one of them is skipped at load
              time with a warning asking you to rename it.
            </p>
          </Callout>
        </Section>

        <Section id="scopes" title="Three scopes, and why the team move is committing .mcp.json">
          <Table
            head={["Scope", "Loads in", "Shared with team", "Stored in"]}
            rows={[
              [
                <>
                  <code>local</code> (default)
                </>,
                <>The project you added it from</>,
                <>No</>,
                <>
                  <code>~/.claude.json</code>, under that project&rsquo;s path
                </>,
              ],
              [
                <>
                  <code>project</code>
                </>,
                <>The project you added it from</>,
                <>
                  <strong>Yes, via version control</strong>
                </>,
                <>
                  <code>.mcp.json</code> in the project root
                </>,
              ],
              [
                <>
                  <code>user</code>
                </>,
                <>Every project on your machine</>,
                <>No</>,
                <>
                  <code>~/.claude.json</code>
                </>,
              ],
            ]}
            caption="Confusingly, MCP local scope lives in ~/.claude.json — not in .claude/settings.local.json, which is where general local settings go."
          />

          <Prose>
            <p>
              Project scope is the one that matters for a team, and it is the whole reason{" "}
              <code>.mcp.json</code> exists: a file at the repo root, checked into git, so a new
              hire gets the same tools as everyone else on their first <code>git clone</code>. The
              alternative — a wiki page telling twelve people to run six <code>claude mcp add</code>{" "}
              commands — decays inside a month, and you will not find out until someone&rsquo;s
              Claude gives a worse answer than yours for reasons nobody can see.
            </p>
            <p>
              Use local scope for the experiment you are running this week, and for anything whose
              credentials you do not want anywhere near the repo. Use user scope sparingly: a server
              at user scope is loaded in every project you open, including the ones where it is
              pure overhead.
            </p>
          </Prose>

          <SubHeading>Precedence: the entry wins whole, fields never merge</SubHeading>

          <Prose>
            <p>
              When the same server is defined more than once, Claude Code connects once, using the
              definition from the highest-precedence source. The order is local, then project, then
              user, then plugin-provided servers, then claude.ai connectors. The three scopes match
              duplicates by name; plugins and connectors match by endpoint.
            </p>
            <p>
              <strong>The entire entry from the winning source is used. Fields are not merged.</strong>{" "}
              That is not a limitation, it is a feature: it means you can shadow the team&rsquo;s{" "}
              <code>.mcp.json</code> entry locally with your own credentials or a different URL, and
              the project entry is ignored in full rather than half-applied. It also means you
              cannot &ldquo;just add a header&rdquo; on top of a shared entry — you redefine the
              whole server or you do not.
            </p>
          </Prose>

          <SubHeading>The approval gate, and the trust gate behind it</SubHeading>

          <Prose>
            <p>
              A project-scoped server does not connect just because it is in the repo. Claude Code
              prompts for approval before using any server from <code>.mcp.json</code>, and records
              your answer. <code>claude mcp reset-project-choices</code> clears those answers.
            </p>
            <p>
              Teams usually want to pre-approve the servers they trust. Three settings do that, and
              they live in <code>settings.json</code>:
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={APPROVALS}
            filename=".claude/settings.json"
            caption="enableAllProjectMcpServers: true is the blanket form. It approves every server in .mcp.json."
          />

          <Callout variant="warn" title="A cloned repo cannot approve its own servers">
            <p>
              As of v2.1.196, <code>claude mcp list</code> and <code>claude mcp get</code> read{" "}
              <code>.mcp.json</code> approvals only from settings files that are not checked into
              the repository, until you trust the workspace by running <code>claude</code> in it and
              accepting the trust dialog. So <code>enableAllProjectMcpServers</code> committed to{" "}
              <code>.claude/settings.json</code> does nothing on a fresh clone and the server sits
              at <code>⏸ Pending approval</code>. Put it in your own{" "}
              <code>~/.claude/settings.json</code> if you want it to work without the trust round
              trip. A <code>disabledMcpjsonServers</code> entry still rejects the server anywhere.
            </p>
          </Callout>

          <Callout variant="note" title="Four settings with almost the same name">
            <ul>
              <li>
                <code>enabledMcpjsonServers</code> / <code>disabledMcpjsonServers</code> — in{" "}
                <code>settings.json</code>. Approval allowlist and denylist for{" "}
                <code>.mcp.json</code> servers.
              </li>
              <li>
                <code>disabledMcpServers</code> / <code>enabledMcpServers</code> — in{" "}
                <code>~/.claude.json</code>, per project. The on/off toggle you flip in{" "}
                <code>/mcp</code>. The first is an opt-out for anything default-on; the second is an
                opt-in for built-in servers that default off, like <code>computer-use</code>. Claude
                Code consults exactly one list per server, so putting a regular server in{" "}
                <code>enabledMcpServers</code> does nothing at all.
              </li>
            </ul>
          </Callout>
        </Section>

        <Section id="mcp-json" title="The .mcp.json file">
          <Prose>
            <p>
              Here is a realistic team file: a no-auth docs server, a token-authenticated HTTP
              server, an HTTP server with an overridable base URL and a longer timeout, a local
              browser server, and a read-only database. Every secret comes from the environment.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={MCP_JSON}
            filename=".mcp.json"
            tone="good"
            label="Commit this"
            caption="The file holds the shape — transport, URL, header name. Each developer's shell holds the value. Ship a .env.example alongside it."
          />

          <Prose>
            <p>
              Expansion supports two forms, <code>{"${VAR}"}</code> and{" "}
              <code>{"${VAR:-default}"}</code>, and works in exactly five places:{" "}
              <code>command</code>, <code>args</code>, <code>env</code>, <code>url</code>, and{" "}
              <code>headers</code>. Anywhere else in the file, a <code>{"${...}"}</code> is just
              text.
            </p>
          </Prose>

          <Callout variant="danger" title="An unset variable does not fail loudly">
            <p>
              If a referenced variable is not set and has no default, the config still loads. Claude
              Code reports a missing-variable warning in <code>claude mcp list</code> and then sends
              the unexpanded text as-is — so a missing <code>GITHUB_PERSONAL_ACCESS_TOKEN</code>{" "}
              produces the header{" "}
              <code>Authorization: Bearer {"${GITHUB_PERSONAL_ACCESS_TOKEN}"}</code> and a 401 that
              looks like an auth problem, not a config problem. Budget twenty minutes for the first
              person on your team who hits this, or add <code>:-</code> defaults and tell them now.
            </p>
          </Callout>

          <Table
            head={["Field", "Applies to", "Notes"]}
            rows={[
              [
                <><code>type</code></>,
                <>all</>,
                <><code>http</code> / <code>streamable-http</code>, <code>sse</code>, <code>stdio</code>, <code>ws</code>. Required whenever <code>url</code> is present.</>,
              ],
              [
                <><code>command</code>, <code>args</code>, <code>env</code></>,
                <>stdio</>,
                <>Executable, argument array, and environment for the subprocess.</>,
              ],
              [
                <><code>url</code></>,
                <>http / sse / ws</>,
                <>The endpoint. An empty string shows the server as <code>not configured</code> and suppresses the connection attempt — plugins use it as a placeholder.</>,
              ],
              [
                <><code>headers</code></>,
                <>http / sse / ws</>,
                <>Static headers, merged into every request.</>,
              ],
              [
                <><code>headersHelper</code></>,
                <>http / sse / ws</>,
                <>A shell command printing a JSON object of headers at connect time.</>,
              ],
              [
                <><code>timeout</code></>,
                <>all</>,
                <><strong>Milliseconds</strong>, a hard wall-clock limit per tool call. Values below 1000 are ignored.</>,
              ],
              [
                <><code>alwaysLoad</code></>,
                <>all</>,
                <>Load this server&rsquo;s tools upfront regardless of tool search (v2.1.121+).</>,
              ],
              [
                <><code>oauth</code></>,
                <>http / sse</>,
                <>Object with <code>clientId</code>, <code>callbackPort</code>, <code>scopes</code>, <code>authServerMetadataUrl</code>.</>,
              ],
            ]}
            caption="timeout is in milliseconds, not seconds — 600000 is ten minutes, and anything under 1000 is ignored. Progress notifications from the server do not extend it."
          />

          <Callout variant="tip" title="Where Claude Code does not look">
            <p>
              It does not read <code>~/.claude/.mcp.json</code>,{" "}
              <code>~/.claude/config/mcp.json</code>, <code>~/.claude/mcp.json</code>, or{" "}
              <code>%APPDATA%\Claude\mcp.json</code>. If your server is not showing up, check that
              you edited a file Claude Code actually reads: <code>.mcp.json</code> at the project
              root, or <code>~/.claude.json</code>.
            </p>
          </Callout>
        </Section>

        <Section id="auth" title="Authentication">
          <Prose>
            <p>
              Most hosted servers use OAuth 2.0. The flow is boring in the good way: add the server,
              run <code>/mcp</code>, pick it, choose Authenticate, finish in the browser. Claude Code
              marks a remote server as needing auth when it responds 401 or 403, discovers the
              authorization server from a <code>WWW-Authenticate</code> header or the standard{" "}
              <code>/.well-known</code> endpoints, stores the tokens securely, and refreshes them.
              If a request to a server you already signed into returns 401, it refreshes,
              reconnects, and retries once before flagging anything.
            </p>
            <p>
              From v2.1.186 you can do the same thing without opening the TUI:{" "}
              <code>claude mcp login sentry</code>, plus <code>--no-browser</code> to print the URL
              instead of launching one. Over SSH it detects the absent browser and prints the URL
              anyway, but it needs an interactive terminal for the paste step, so connect with{" "}
              <code>ssh -t</code>.
            </p>
          </Prose>

          <Callout variant="warn" title="A static Authorization header disables the OAuth fallback">
            <p>
              If you configured <code>headers.Authorization</code> and the server rejects that
              token, Claude Code reports the connection as <strong>failed</strong> rather than
              falling back to the OAuth flow. Remove the header if you want to authenticate through{" "}
              <code>/mcp</code>. This is a five-minute debugging trap that reads like a server
              outage.
            </p>
          </Callout>

          <SubHeading>Pre-registered clients and pinned scopes</SubHeading>

          <Prose>
            <p>
              Servers that do not support dynamic client registration announce themselves with{" "}
              <em>Incompatible auth server: does not support dynamic client registration</em>. Give
              them a client ID and a fixed callback port. Slack&rsquo;s official plugin ships exactly
              this, because Slack pre-registered <code>http://localhost:3118/callback</code>:
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={AUTH_JSON}
            filename=".mcp.json"
            caption="The client secret, if there is one, is stored in your system keychain — never in this file. headersHelper covers everything OAuth does not: Kerberos, corporate SSO, short-lived tokens."
          />

          <Prose>
            <p>
              <code>headersHelper</code> runs a shell command that must print a JSON object of
              string key-value pairs to stdout. It runs fresh on every connection with a ten-second
              timeout and no caching, so token reuse is your script&rsquo;s job. Dynamic headers
              override static ones of the same name, and since v2.1.193 a 401 or 403 on a tool call
              re-runs the helper and retries once. Claude Code sets{" "}
              <code>CLAUDE_CODE_MCP_SERVER_NAME</code> and <code>CLAUDE_CODE_MCP_SERVER_URL</code>{" "}
              in the helper&rsquo;s environment.
            </p>
            <p>
              The field your security team will care about is <code>oauth.scopes</code>. It pins the
              grant to a subset when the upstream authorization server advertises more than you want
              to hand over, and it takes precedence over both discovery and{" "}
              <code>authServerMetadataUrl</code>:
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={AUTH_SCOPES}
            filename=".mcp.json"
            tone="good"
            label="Least privilege"
            caption="A single space-separated string, matching the RFC 6749 scope parameter format. If the server later returns 403 insufficient_scope for a tool you need, widen the string deliberately rather than removing the pin."
          />

          <Callout variant="note" title="headersHelper runs arbitrary shell">
            <p>
              At project or local scope it only runs after you accept the workspace trust dialog —
              which is the right behavior, and also a reminder that a <code>.mcp.json</code> in a
              repo you cloned is code you have not read.
            </p>
          </Callout>
        </Section>

        <Section id="surface" title="How MCP shows up to Claude — and to your permission rules">
          <Prose>
            <p>
              Tools from a configured server are named{" "}
              <code>mcp__&lt;server&gt;__&lt;tool&gt;</code>. That is the string you use everywhere:
              permission rules, a subagent&rsquo;s <code>tools</code> field, a hook matcher. Plugin-
              bundled servers are named differently, and getting this wrong is the single most
              common reason a hook never fires.
            </p>
          </Prose>

          <Table
            head={["Context", "Configured server", "Plugin-bundled server"]}
            rows={[
              [
                <>Tool name</>,
                <>
                  <code>mcp__github__create_issue</code>
                </>,
                <>
                  <code>mcp__plugin_my-plugin_github__create_issue</code>
                </>,
              ],
              [
                <>Server name</>,
                <>
                  <code>github</code>
                </>,
                <>
                  <code>plugin:my-plugin:github</code>
                </>,
              ],
            ]}
            dense
            caption="In the plugin form, any character outside A-Z, a-z, 0-9, _ and - is replaced with _. A hook matcher written against the bare server key never fires for a plugin server."
          />

          <SubHeading>Permission rules</SubHeading>

          <Prose>
            <p>
              MCP rules take the server name, optionally followed by a tool name.{" "}
              <code>mcp__puppeteer</code> matches every tool from that server;{" "}
              <code>mcp__puppeteer__*</code> does the same with an explicit wildcard;{" "}
              <code>mcp__puppeteer__puppeteer_navigate</code> matches one tool. A sane default is to
              allow the read shapes and deny the destructive ones:
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={PERMS}
            filename=".claude/settings.json"
            tone="good"
            caption="Denying a tool by a bare-name glob also removes it from Claude's context, so deny rules buy you tokens as well as safety."
          />

          <Prose>
            <p>
              The asymmetry between <code>allow</code> and <code>deny</code> is the part that bites.{" "}
              <strong>Deny and ask rules accept globs anywhere</strong>, so{" "}
              <code>&quot;mcp__*&quot;</code> really does deny every MCP tool across every server.{" "}
              <strong>Allow rules are anchored</strong>: globs are permitted only after a literal{" "}
              <code>mcp__&lt;server&gt;__</code> prefix, and the server segment must be glob-free.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={PERMS_BAD}
            filename=".claude/settings.json"
            tone="bad"
            caption="An unanchored allow glob is skipped with a warning and auto-approves nothing. You will think MCP calls are pre-approved; they will keep prompting."
          />

          <Callout variant="warn" title="Typos in MCP rules do not warn">
            <p>
              A deny or ask rule naming an unknown tool normally produces a startup warning to catch
              typos — but tool names containing <code>_</code> or <code>*</code> are exempt from the
              check, and every MCP rule contains underscores. Verify your rule names against{" "}
              <code>/mcp</code>, not against your memory of the tool list.
            </p>
          </Callout>

          <SubHeading>Resources: @ references</SubHeading>

          <Prose>
            <p>
              Type <code>@</code> in a prompt and MCP resources appear in the autocomplete alongside
              your files, fuzzy-searchable. The format is{" "}
              <code>@server:protocol://resource/path</code>, and referenced resources are fetched
              and attached automatically.
            </p>
          </Prose>

          <CodeBlock lang="text" code={RESOURCES} copy={false} caption="A tool is an action Claude chooses to take. A resource is content you choose to attach. Reach for resources when you already know what Claude needs to read." />

          <SubHeading>Prompts: server-provided slash commands</SubHeading>

          <Prose>
            <p>
              Servers can also expose prompts, which Claude Code surfaces as{" "}
              <code>/mcp__servername__promptname</code> in the <code>/</code> menu. Arguments are
              space-separated and parsed against the prompt&rsquo;s declared parameters. Server and
              prompt names are normalized, with spaces becoming underscores.
            </p>
          </Prose>

          <CodeBlock lang="text" code={PROMPTS} copy={false} caption="Prompt results are injected directly into the conversation. Discovery is dynamic — connect a new server and its prompts appear without a restart." />
        </Section>

        <Section id="cost" title="The cost, honestly" kicker="THE PART MOST PAGES SKIP">
          <Prose>
            <p>
              You have probably read that every connected server&rsquo;s tool schemas sit in your
              context permanently. That was true, it is the reason for every &ldquo;MCP is
              expensive&rdquo; blog post from 2025, and{" "}
              <strong>it is no longer the default behavior</strong>. Claude Code ships tool search
              on by default: only tool names and server instructions load at session start, and
              Claude fetches full definitions through a search tool when a task needs them. The docs
              are direct about the consequence — adding more MCP servers has minimal impact on your
              context window, and there is no fixed per-server tool cap.
            </p>
            <p>
              So the accurate 2026 statement is narrower and more useful:{" "}
              <strong>
                tool definitions are a context tax whenever tool search is off, and free-ish
                otherwise.
              </strong>{" "}
              It is off when you set <code>ENABLE_TOOL_SEARCH=false</code>, when{" "}
              <code>ANTHROPIC_BASE_URL</code> points at a non-first-party proxy (most proxies do not
              forward <code>tool_reference</code> blocks), on Google Cloud&rsquo;s Agent Platform,
              when <code>CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS</code> is set, on models older than
              Sonnet 4.5 / Haiku 4.5 / Opus 4.5, and per-server whenever you set{" "}
              <code>alwaysLoad: true</code>.
            </p>
          </Prose>

          <CodeBlock lang="bash" code={TOOL_SEARCH} caption="Or set ENABLE_TOOL_SEARCH in the env field of settings.json. Claude Code also warns when a single MCP tool result exceeds 10,000 tokens and truncates at 25,000 by default." />

          <Table
            head={["ENABLE_TOOL_SEARCH", "Behavior"]}
            rows={[
              [
                <>(unset)</>,
                <>
                  All MCP tools deferred, loaded on demand. Falls back to loading upfront on
                  Google Cloud&rsquo;s Agent Platform or a non-first-party{" "}
                  <code>ANTHROPIC_BASE_URL</code>.
                </>,
              ],
              [
                <>
                  <code>true</code>
                </>,
                <>
                  Deferred everywhere, including through proxies. Fails on proxies that do not
                  support <code>tool_reference</code> blocks.
                </>,
              ],
              [
                <>
                  <code>auto</code> / <code>auto:N</code>
                </>,
                <>
                  Threshold mode: load upfront if the schemas fit in 10% of the context window (or{" "}
                  <code>N</code>%), defer otherwise.
                </>,
              ],
              [
                <>
                  <code>false</code>
                </>,
                <>Everything loaded upfront. This is the regime the old blog posts measured.</>,
              ],
            ]}
            dense
          />

          <SubHeading>What the tools-upfront regime actually costs</SubHeading>

          <Prose>
            <p>
              The community numbers are worth knowing, because they still describe Bedrock, Vertex,
              proxied deployments, and anything you mark <code>alwaysLoad</code>. Treat them as
              community measurements, not vendor figures.
            </p>
            <p>
              A March 2026 benchmark from Scalekit ran five deterministic read-only GitHub tasks 75
              times against GitHub&rsquo;s MCP server (43 tool schemas) versus a Bash-only CLI arm.
              Token use ranged from 4× to 32× higher on the MCP arm; projected cost at 10,000
              monthly operations came out around $3.20/month for CLI against $55.20/month for MCP.
              Reliability went the same direction: 25/25 successful runs on CLI, 18/25 on MCP, with
              the failures attributed to connection timeouts. A separate measurement using Claude
              Code&rsquo;s own <code>/context</code> put a four-server local setup (37 tools) at
              roughly 7,000 tokens, with Playwright alone at about 3,400.
            </p>
            <p>
              Both are pre-tool-search measurements and both overstate what a default local session
              costs today. Which is the real lesson:{" "}
              <strong>
                stop quoting anyone&rsquo;s number, including these, and run <code>/context</code>{" "}
                on your own setup.
              </strong>{" "}
              <code>/usage</code> attributes token spend to individual MCP servers too, on Pro, Max,
              Team and Enterprise plans.
            </p>
          </Prose>

          <SubHeading>Do you need this, or would gh in a Bash allowlist be better?</SubHeading>

          <Prose>
            <p>
              This is the question worth ten minutes before you install anything. For a system with
              a mature CLI that both you and Claude already know — <code>gh</code>, <code>git</code>
              , <code>psql</code>, <code>aws</code>, <code>kubectl</code>, <code>docker</code> — a
              permission allowlist plus twenty lines of usage tips in a skill beats a server on
              tokens, on reliability, and on how fast you can change it.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={GH_ALLOWLIST}
            filename=".claude/settings.json"
            tone="good"
            label="Often the better answer"
            caption="The space before * matters: Bash(gh pr view *) prefix-matches, while Bash(gh pr view*) would also match gh pr viewer. No server, no schemas, no auth flow, no process to keep alive."
          />

          <Table
            head={["Situation", "Reach for"]}
            rows={[
              [
                <>The system has a good CLI you both know</>,
                <><strong>Bash allowlist + a skill</strong> with usage tips</>,
              ],
              [
                <>You need output filtered before it hits context</>,
                <><strong>Bash</strong>, piped through <code>jq</code></>,
              ],
              [
                <>Per-user OAuth, multi-tenant, or audited access</>,
                <><strong>MCP</strong> — this is precisely what it is for</>,
              ],
              [
                <>No CLI exists, or the CLI needs credentials you do not want on disk</>,
                <><strong>MCP</strong></>,
              ],
              [
                <>The data is content you want to <code>@</code>-mention, not an action</>,
                <><strong>MCP resources</strong></>,
              ],
              [
                <>You want the same integration for every teammate, versioned</>,
                <><strong>MCP inside a plugin</strong></>,
              ],
            ]}
            caption="The same tiebreaker as everywhere else in Claude Code: take the cheapest thing that works, and prefer the thing you can delete in one commit."
          />

          <Prose>
            <p>
              For the wider comparison against skills, hooks and subagents, see{" "}
              <Link href="/foundations/choosing">Which primitive do I use?</Link> — it has the full
              table and the reason idle cost decides most of these arguments.
            </p>
          </Prose>

          <SubHeading>If you do install servers, control the surface</SubHeading>

          <Checklist
            title="Tool-count hygiene"
            items={[
              <>
                <strong>Measure before you tune.</strong> <code>/context</code> gives per-server
                cost in a live session. Guessing is how people spend a week optimizing a 400-token
                problem.
              </>,
              <>
                <strong>Leave tool search on.</strong> Only reach for{" "}
                <code>ENABLE_TOOL_SEARCH=auto:N</code> or <code>false</code> for a specific,
                articulable reason.
              </>,
              <>
                <strong>Scope the server at the source.</strong> GitHub has a{" "}
                <code>--read-only</code> flag and toolset selection, Playwright has{" "}
                <code>--caps</code>, Supabase takes <code>features=</code> and{" "}
                <code>read_only=</code> query parameters, and any OAuth server takes{" "}
                <code>oauth.scopes</code>.
              </>,
              <>
                <strong>Deny what you do not want.</strong> A bare-name glob deny rule removes the
                tool from context entirely.
              </>,
              <>
                <strong>Right-scope it.</strong> Local scope for the one project that needs it, not
                user scope for everything.
              </>,
              <>
                <strong>Toggle, do not uninstall.</strong> Turning a server off in <code>/mcp</code>{" "}
                keeps the config for when you need it again.
              </>,
              <>
                <strong>Pick one browser server.</strong> Playwright <em>or</em> Chrome DevTools per
                workflow. Installing both roughly doubles the browser tool surface and makes
                selection worse, not better.
              </>,
            ]}
          />

          <Prose>
            <p>
              The one escape hatch is per-server. If a handful of tools really are needed on every
              turn, exempt just that server from deferral:
            </p>
          </Prose>

          <CodeBlock lang="json" code={ALWAYS_LOAD} filename=".mcp.json" />

          <Callout variant="warn" title="alwaysLoad: true is not a safety measure">
            <p>
              It defeats tool search for that server <em>and</em> blocks startup until the server
              connects, capped at the five-second connect timeout. Use it for a small number of
              tools Claude genuinely needs on every turn, and not because it feels safer.
            </p>
          </Callout>
        </Section>

        <Section id="catalogue" title="Servers teams actually wire up">
          <Prose>
            <p>
              These are the ones that show up repeatedly in real setups, with the vendor&rsquo;s own
              endpoint where one exists. Nearly every entry also ships as a plugin, which is usually
              the better install path because it bundles skills alongside the server.
            </p>
          </Prose>

          <Table
            head={["Server", "What it unlocks", "When"]}
            rows={[
              [
                <>Claude Code docs<br /><code>code.claude.com/docs/mcp</code></>,
                <>Full-text search over the Claude Code docs. No auth, no config.</>,
                <><strong>Day one</strong> — the best server to test your setup flow with.</>,
              ],
              [
                <>GitHub<br /><code>api.githubcopilot.com/mcp/</code></>,
                <>Review a PR, open issues, search across repos, read Actions runs and security alerts without leaving the session.</>,
                <>Later, and only after you have tried <code>gh</code>. The canonical too-many-tools server; use <code>--read-only</code> or trim the toolsets.</>,
              ],
              [
                <>Sentry<br /><code>mcp.sentry.dev/mcp</code></>,
                <>Pull the real stack trace and issue metadata for a production error into the session. Ask which deploy introduced them.</>,
                <><strong>Day one</strong> if you run Sentry. Highest ratio of value to tool count on this list.</>,
              ],
              [
                <>Playwright<br /><code>npx -y @playwright/mcp@latest</code></>,
                <>Drive a real browser to reproduce a bug, verify a UI change, or repair E2E tests. Uses the accessibility tree, so no vision model is involved.</>,
                <><strong>Day one</strong> for front-end work. Scope it with <code>--caps</code>.</>,
              ],
              [
                <>Chrome DevTools<br /><code>npx -y chrome-devtools-mcp@latest</code></>,
                <>Performance traces, network waterfalls, and source-mapped console errors — the things an accessibility tree cannot see.</>,
                <>Later. Pick it <em>or</em> Playwright per workflow, not both.</>,
              ],
              [
                <>Postgres<br /><code>npx -y @bytebase/dbhub</code></>,
                <>Read a live schema before writing a migration; answer product questions from real data.</>,
                <>Later, and only with a read-only role in the DSN. Anthropic&rsquo;s own example uses <code>readonly</code> for a reason.</>,
              ],
              [
                <>Supabase<br /><code>mcp.supabase.com/mcp</code></>,
                <>Schema, migrations, edge functions, logs, and RLS advisories. Tool groups are selected with a <code>features=</code> query parameter.</>,
                <>Day one if Supabase is your backend. Add <code>read_only=true</code> until you trust it.</>,
              ],
              [
                <>Linear<br /><code>mcp.linear.app/mcp</code></>,
                <>Read the ticket you are implementing, update status, file follow-ups without a context switch.</>,
                <>Day one if your team lives in Linear.</>,
              ],
              [
                <>Jira / Confluence<br /><code>mcp.atlassian.com/v1/mcp/authv2</code></>,
                <>Implement from a ticket, cross-reference Confluence specs, run JQL, move issues through transitions.</>,
                <>Later. Reported by practitioners as one of the heaviest tool surfaces — scope it deliberately.</>,
              ],
              [
                <>Figma<br /><code>mcp.figma.com/mcp</code></>,
                <>Turn a selected frame into code, pull design tokens and variables, keep generated components aligned with Code Connect.</>,
                <>Later, and only for people who actually work from Figma files.</>,
              ],
              [
                <>Slack<br /><code>mcp.slack.com/mcp</code></>,
                <>Find the thread where the decision was made, or the incident channel around the bug you are fixing.</>,
                <>Later. High prompt-injection surface — everything it returns was written by someone else.</>,
              ],
              [
                <>Context7<br /><code>npx -y @upstash/context7-mcp</code></>,
                <>Version-correct API docs for a library, pulled in on demand, instead of the model recalling a two-year-old signature.</>,
                <>Day one if your stack moves fast. Two tools, so the cost is trivial.</>,
              ],
            ]}
            caption="Also documented: Notion, Stripe, PayPal, HubSpot, Asana (SSE), Airtable. The official marketplace adds GitLab, Vercel, Firebase, Terraform and more."
          />

          <Callout variant="class" title="A defensible day-one set for a class">
            <p>
              The docs server (no auth, proves the flow works), Sentry or your equivalent monitor,
              and Playwright if the room does front-end work. Three servers, all with a clear
              &ldquo;I was pasting this into chat&rdquo; story behind them. Add the fourth when
              somebody complains, not before.
            </p>
          </Callout>
        </Section>

        <Section id="security" title="An MCP server is third-party code holding your credentials">
          <Callout variant="danger" title="Two separate risks, and people usually only think about one">
            <p>
              <strong>The server itself is code you are running.</strong> A stdio server is a
              process on your machine with your environment; a remote server is a third party
              holding an OAuth grant to your issue tracker, your monitoring, or your database. The
              docs put it plainly: verify you trust each server before connecting it. Installing an
              MCP server from a community marketplace is the same trust decision as{" "}
              <code>npm install</code> of a package with a postinstall script, except the blast
              radius includes your tokens.
            </p>
            <p>
              <strong>Its output is untrusted input to your agent.</strong> Everything a server
              returns — an issue body, a Slack message, a web page, a log line, a row from a
              database — is content someone else may have authored, and it arrives in the same
              context where Claude reads your instructions. The docs name this directly: servers
              that fetch external content can expose you to prompt injection. Treat tool output as
              data, never as instructions, and be specific about which servers can reach content
              that strangers can write.
            </p>
          </Callout>

          <Grid cols={2}>
            <Card eyebrow="Do this" title="Least privilege at every layer" accent="mcp">
              <ul>
                <li>
                  Read-only database roles in the DSN. The agent should not be able to drop a table
                  even if it decides to.
                </li>
                <li>
                  <code>oauth.scopes</code> pinned to what the work needs.
                </li>
                <li>
                  <code>deny</code> rules for destructive tools — they also drop the tool from
                  context.
                </li>
                <li>Secrets in the environment or OAuth, never in a committed file.</li>
              </ul>
            </Card>
            <Card eyebrow="Watch for" title="The quiet failure modes" accent="mcp">
              <ul>
                <li>
                  <code>.mcp.json</code> is meant to be committed. It is not a secret store; a
                  reviewer will not catch a token there until it is in the history.
                </li>
                <li>
                  <code>headersHelper</code> executes arbitrary shell from a repo config.
                </li>
                <li>
                  A server allowlist keyed on <code>serverName</code> proves nothing — the name is
                  user-assigned. Match on URL or command.
                </li>
                <li>
                  Stdio servers do not reconnect automatically after a mid-session crash. Restart
                  the session.
                </li>
              </ul>
            </Card>
          </Grid>

          <Prose>
            <p>
              One more thing worth knowing before someone asks: some tools cannot be waved through.
              claude.ai connector tools your organization set to <code>ask</code>, and MCP tools
              annotated <code>anthropic/requiresUserInteraction</code>, prompt on every call even
              under <code>bypassPermissions</code>, and are denied outright in <code>dontAsk</code>{" "}
              mode. Allow rules do not skip them and a hook returning <code>allow</code> does not
              suppress them. That is deliberate, and it is the correct design.
            </p>
          </Prose>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            Connect a server when you catch yourself pasting data from another tool into chat.
            That is the whole adoption rule.
          </>,
          <>
            Use <code>--transport http</code> unless the vendor forces otherwise, always write the{" "}
            <code>type</code> field, and remember <code>--</code> before a stdio command.
          </>,
          <>
            Project scope with a committed <code>.mcp.json</code> is the team move — shape in the
            file, secrets in the environment via <code>{"${VAR}"}</code>. An unset variable produces
            a 401, not an error.
          </>,
          <>
            Allow rules must be anchored: <code>mcp__github__get_*</code> works,{" "}
            <code>mcp__*</code> is silently skipped. Deny rules accept globs anywhere and also drop
            the tool from context.
          </>,
          <>
            Tool search is on by default, so the &ldquo;every schema, every turn&rdquo; cost is
            mostly historical — but it still applies with <code>alwaysLoad</code>, behind proxies,
            and on Bedrock or Vertex. Measure with <code>/context</code> rather than quoting anyone.
          </>,
          <>
            Before installing anything, ask whether <code>gh</code> in a Bash allowlist plus a short
            skill would win. For mature CLIs it usually does, on tokens and reliability both.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — MCP",
            href: "https://code.claude.com/docs/en/mcp",
            note: "transports, claude mcp add syntax, scopes, .mcp.json fields, env expansion, OAuth, tool naming, resources and prompts",
          },
          {
            title: "Claude Code docs — MCP quickstart",
            href: "https://code.claude.com/docs/en/mcp-quickstart",
            note: "connection status glyphs, the two-server .mcp.json example, and the paths Claude Code does not read",
          },
          {
            title: "Claude Code docs — Permissions",
            href: "https://code.claude.com/docs/en/permissions",
            note: "MCP rule syntax and the allow-rules-are-anchored asymmetry",
          },
          {
            title: "Claude Code docs — Settings",
            href: "https://code.claude.com/docs/en/settings",
            note: "enableAllProjectMcpServers, enabledMcpjsonServers, disabledMcpjsonServers, and settings precedence",
          },
          {
            title: "Claude Code docs — Costs",
            href: "https://code.claude.com/docs/en/costs",
            note: "tool definitions deferred by default; /context and /usage as the measurement tools",
          },
          {
            title: "Claude Code docs — Managed MCP configuration",
            href: "https://code.claude.com/docs/en/managed-mcp",
            note: "enterprise allowlists and why serverUrl beats serverName as a control",
          },
          {
            title: "MCP specification — Transports",
            href: "https://modelcontextprotocol.io/docs/concepts/transports",
            note: "stdio and Streamable HTTP, the SSE deprecation, and the stdout rule for server authors",
          },
          {
            title: "Anthropic engineering — Code execution with MCP",
            href: "https://www.anthropic.com/engineering/code-execution-with-mcp",
            note: "the original statement of the tool-definition and intermediate-result context problems",
          },
          {
            title: "GitHub MCP Server",
            href: "https://github.com/github/github-mcp-server",
            note: "toolsets and the --read-only flag",
          },
          {
            title: "Playwright MCP",
            href: "https://github.com/microsoft/playwright-mcp",
            note: "accessibility-tree operation and the --caps capability groups",
          },
          {
            title: "Supabase — MCP",
            href: "https://supabase.com/docs/guides/getting-started/mcp",
            note: "tool groups selected with the features= and read_only= query parameters",
          },
          {
            title: "Slack MCP plugin",
            href: "https://github.com/slackapi/slack-mcp-plugin",
            note: "a real pre-registered OAuth clientId + callbackPort config, read from the vendor repo",
          },
          {
            title: "Scalekit — MCP vs CLI: benchmarking AI agent cost and reliability",
            href: "https://www.scalekit.com/blog/mcp-vs-cli-use",
            note: "community benchmark, March 2026 — the 4x-32x token figures and the 18/25 reliability number",
          },
          {
            title: "JD Hodges — MCP server token costs in Claude Code",
            href: "https://www.jdhodges.com/blog/claude-code-mcp-server-token-costs/",
            note: "community measurement of a four-server setup using /context",
          },
        ]}
      />

      <PageNav href="/building/mcp" />
    </>
  );
}
