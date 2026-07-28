import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader,
  Section,
  SubHeading,
  Prose,
  Callout,
  Steps,
  Step,
  Grid,
  Card,
  Table,
  Checklist,
  FileTree,
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Plugins & marketplaces",
  description:
    "Package skills, agents, hooks and MCP servers as one installable plugin, publish it through a marketplace, and pre-install it for a whole org without drift.",
};

const MANIFEST_MIN = `{
  "name": "acme-standards",
  "description": "Acme's review standards, release checklist, and pre-wired Jira access",
  "version": "1.4.0",
  "author": { "name": "Acme Platform Team" }
}`;

const MANIFEST_FULL = `{
  "$schema": "https://json.schemastore.org/claude-code-plugin-manifest.json",
  "name": "acme-standards",
  "displayName": "Acme Engineering Standards",
  "version": "1.4.0",
  "description": "Acme's review standards, release checklist, and pre-wired Jira/Sentry access",
  "author": {
    "name": "Acme Platform Team",
    "email": "platform@acme.example"
  },
  "homepage": "https://handbook.acme.example/claude",
  "repository": "https://github.com/acme-corp/claude-standards",
  "license": "Apache-2.0",
  "keywords": ["standards", "code-review", "release"],
  "userConfig": {
    "jira_site": {
      "type": "string",
      "title": "Jira site URL",
      "description": "Your Atlassian site, e.g. https://acme.atlassian.net",
      "required": true
    }
  }
}`;

const PATH_OVERRIDE = `{
  "name": "acme-standards",

  // WRONG: the default ./commands/ directory is no longer scanned at all.
  "commands": ["./extras/preview.md"],

  // RIGHT: name the default explicitly when you want to keep it.
  "commands": ["./commands/", "./extras/preview.md"]
}`;

const RELEASE_SKILL = `---
name: release
description: Acme's release procedure — version bump, changelog, tag, deploy gate. Use when the user asks to cut a release, ship a version, or prepare release notes.
disable-model-invocation: true
---

# Cutting a release

1. Confirm \`main\` is green in CI before anything else.
2. \`npm version <major|minor|patch>\` — never hand-edit package.json.
3. Regenerate the changelog from the commit range since the last tag.
4. Push the tag; the deploy gate runs from the tag, not from \`main\`.

If any step fails, stop and report. Do not improvise a rollback —
read references/rollback-runbook.md and follow it exactly.`;

const SECURITY_AGENT = `---
name: security-reviewer
description: Reviews a diff for injection, authz, and secret-handling defects. Invoke before merging anything that touches auth, data access, or user input.
model: sonnet
effort: medium
maxTurns: 20
disallowedTools: Write, Edit
---

You are a security reviewer for Acme. Read the diff and the files it touches.

Report only defects you can point at a specific line for. For each: the line,
the class of defect, a concrete exploit sentence, and the minimal fix.

Prioritise: authz checks missing on a data-access path; SQL, command or template
injection; secrets in code or logs; unvalidated redirects; missing rate limits
on auth endpoints.

Do not edit files. Do not report style issues.`;

const HOOKS_JSON = `{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          {
            "type": "command",
            "command": "\\"\${CLAUDE_PLUGIN_ROOT}\\"/scripts/format-code.sh"
          }
        ]
      }
    ]
  }
}`;

const PLUGIN_MCP = `{
  "mcpServers": {
    "atlassian": {
      "type": "http",
      "url": "https://mcp.atlassian.com/v1/mcp/authv2"
    },
    "sentry": {
      "type": "http",
      "url": "https://mcp.sentry.dev/mcp"
    }
  }
}`;

const TEST_LOCALLY = `# Load an un-published plugin directly from disk, for this session only.
claude --plugin-dir ./acme-standards

# Two at once is fine.
claude --plugin-dir ./acme-standards --plugin-dir ./acme-lsp

# Schema-check before you ship. --strict turns warnings into errors, which
# is what you want in CI.
claude plugin validate ./acme-standards --strict`;

const MARKETPLACE_JSON = `{
  "$schema": "https://json.schemastore.org/claude-code-marketplace.json",
  "name": "acme-tools",
  "owner": {
    "name": "Acme Platform Team",
    "email": "platform@acme.example"
  },
  "description": "Internal Claude Code plugins for Acme engineering",
  "plugins": [
    {
      "name": "acme-standards",
      "source": "./plugins/acme-standards",
      "description": "Review standards, release checklist, and pre-wired Jira/Sentry access"
    },
    {
      "name": "acme-deploy",
      "source": {
        "source": "github",
        "repo": "acme-corp/claude-deploy-plugin",
        "ref": "v2.0.0"
      },
      "description": "Deployment automation for the platform fleet"
    }
  ],
  "renames": {
    "acme-review": "acme-standards",
    "acme-legacy-linter": null
  }
}`;

const INSTALL_FLOW = `# Add the catalog. GitHub shorthand, a git URL, or a local directory all work.
/plugin marketplace add acme-corp/claude-plugins
/plugin marketplace add https://gitlab.example.com/platform/claude-plugins.git
/plugin marketplace add ./my-marketplace

# Pin to a tag or branch: @ref for the GitHub shorthand, #ref for a git URL.
/plugin marketplace add acme-corp/claude-plugins@v2.0

# Install, then make it live in the running session.
/plugin install acme-standards@acme-tools
/reload-plugins

# Now the components are namespaced by the plugin name.
/acme-standards:release
/acme-standards:open-pr AUTH-412`;

const CLI_INSTALL = `# Same thing without opening a session — this is what your bootstrap
# script or Dockerfile calls.
claude plugin install acme-standards@acme-tools --scope project
claude plugin install acme-standards@acme-tools --config jira_site=https://acme.atlassian.net

claude plugin list
claude plugin details acme-standards
claude plugin update acme-standards`;

const PROJECT_SETTINGS = `{
  "extraKnownMarketplaces": {
    "acme-tools": {
      "source": {
        "source": "github",
        "repo": "acme-corp/claude-plugins"
      },
      "autoUpdate": true
    }
  },
  "enabledPlugins": {
    "acme-standards@acme-tools": true
  }
}`;

const OPT_OUT = `{
  "enabledPlugins": {
    "acme-standards@acme-tools": false
  }
}`;

const MANAGED_SETTINGS = `{
  "strictKnownMarketplaces": [
    { "source": "github", "repo": "acme-corp/claude-plugins" },
    { "source": "hostPattern", "hostPattern": "^github\\\\.acme\\\\.example$" }
  ],
  "disableSideloadFlags": true,
  "strictPluginOnlyCustomization": ["skills", "hooks", "mcp"],
  "extraKnownMarketplaces": {
    "acme-tools": {
      "source": { "source": "github", "repo": "acme-corp/claude-plugins" }
    }
  },
  "enabledPlugins": {
    "acme-standards@acme-tools": true
  }
}`;

const PLUGIN_DETAILS = `$ claude plugin details dependency-guard

dependency-guard 1.2.0
  Dependency analysis for Claude Code sessions
  Source: dependency-guard@example-marketplace

Component inventory
  Skills (2)  scan-dependencies, review-changes
  Agents (0)
  Hooks (1)  SessionStart  (harness-only — no model context cost)
  MCP servers (0)
  LSP servers (0)

Projected token cost
  Always-on:   ~180 tok   added to every session

Per-component (rounded)
  component            always-on  on-invoke
  scan-dependencies        ~100      ~2400
  review-changes            ~80      ~1800`;

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Build the primitives"
        title="Plugins & marketplaces"
        minutes={18}
        accent="mcp"
        tags={["plugin.json", "marketplace.json", "/plugin"]}
        lede={
          <>
            By now you have a reviewer agent, a release skill, a formatting hook and a PR command
            sitting in one repo&rsquo;s <code>.claude/</code> directory. They work, for you. A plugin
            is how that becomes one thing two hundred engineers install with a single command, and
            keep installed.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="distribution" title="The problem is distribution, not capability">
          <Prose>
            <p>
              Nothing on this page makes Claude Code do anything it could not already do. Everything
              a plugin bundles &mdash; skills, agents, hooks, MCP servers &mdash; you can already
              write into <code>.claude/</code> and it works today, in that repo, for whoever has that
              checkout.
            </p>
            <p>
              That is exactly the ceiling. The second team wants your API review rules and you send
              them a link to a directory. Six months later there are four forks of the rules and
              nobody knows which one is current. The wiki page that was supposed to hold the
              canonical version has not been edited since the quarter it was written. This is not a
              Claude Code problem; it is the same problem shared shell aliases and shared lint
              configs have always had. Plugins are the packaging answer to it.
            </p>
            <p>
              So the honest framing:{" "}
              <strong>
                build in <code>.claude/</code> until it is good, then package it when someone else
                wants it.
              </strong>{" "}
              The docs say the same thing &mdash; start standalone for quick iteration, convert when
              you are ready to share. Packaging first is how you end up maintaining release
              machinery for a skill three people use.
            </p>
          </Prose>

          <Table
            head={["", "Standalone .claude/", "Plugin"]}
            rows={[
              [
                <>Invocation name</>,
                <>
                  <code>/release</code>
                </>,
                <>
                  <code>/acme-standards:release</code> &mdash; namespaced, so two plugins can both
                  ship a <code>release</code>
                </>,
              ],
              [
                <>Reaches</>,
                <>One repo, or one laptop</>,
                <>Anyone who runs one install command</>,
              ],
              [
                <>Versioning</>,
                <>Whatever git says about that repo</>,
                <>
                  A <code>version</code> field and <code>/plugin update</code>
                </>,
              ],
              [
                <>Hooks live in</>,
                <>
                  <code>.claude/settings.json</code>
                </>,
                <>
                  <code>hooks/hooks.json</code> inside the plugin
                </>,
              ],
              [
                <>Best for</>,
                <>Personal workflows, project-specific config, experiments</>,
                <>Sharing with a team, versioned releases, reuse across projects</>,
              ],
            ]}
            caption="The namespacing is not a tax, it is the point: it is what makes installing five plugins from five teams safe."
          />

          <Callout variant="key" title="Where this sits among the primitives">
            <p>
              Plugin is the only primitive on the{" "}
              <Link href="/foundations/choosing">decision list</Link> that answers a question about
              people rather than about capability. If the question is &ldquo;what should Claude
              do?&rdquo; the answer is a skill, a hook, an agent or an MCP server. If the question is
              &ldquo;how does everyone get it?&rdquo; the answer is a plugin.
            </p>
          </Callout>
        </Section>

        <Section id="bundles" title="What a plugin can bundle" kicker="COMPONENTS">
          <Prose>
            <p>
              A plugin is a self-contained directory. Claude Code discovers components by looking in
              known locations inside that directory, so in the common case you write no manifest
              wiring at all &mdash; you put files where they belong and they load.
            </p>
          </Prose>

          <Table
            head={["Component", "Default location", "What you get"]}
            rows={[
              [
                <>Skills</>,
                <>
                  <code>skills/&lt;name&gt;/SKILL.md</code>
                </>,
                <>
                  Model-invoked and available as <code>/plugin-name:skill-name</code>
                </>,
              ],
              [
                <>Commands</>,
                <>
                  <code>commands/*.md</code>
                </>,
                <>
                  Flat-file skills. Still supported; the docs say use <code>skills/</code> for new
                  plugins
                </>,
              ],
              [
                <>Agents</>,
                <>
                  <code>agents/*.md</code>
                </>,
                <>
                  Subagents, referenced as <code>plugin-name:agent-name</code>
                </>,
              ],
              [
                <>Hooks</>,
                <>
                  <code>hooks/hooks.json</code>
                </>,
                <>
                  The same event handlers you write in <code>settings.json</code>, same schema
                </>,
              ],
              [
                <>MCP servers</>,
                <>
                  <code>.mcp.json</code>
                </>,
                <>Started automatically when the plugin is enabled</>,
              ],
              [
                <>LSP servers</>,
                <>
                  <code>.lsp.json</code>
                </>,
                <>Real-time diagnostics and code navigation (binary installed separately)</>,
              ],
              [
                <>Executables</>,
                <>
                  <code>bin/</code>
                </>,
                <>
                  Added to the Bash tool&rsquo;s <code>PATH</code>, invokable as bare commands
                </>,
              ],
              [
                <>Output styles</>,
                <>
                  <code>output-styles/*.md</code>
                </>,
                <>Response style presets</>,
              ],
              [
                <>Settings</>,
                <>
                  <code>settings.json</code>
                </>,
                <>
                  Only <code>agent</code> and <code>subagentStatusLine</code> are supported here
                </>,
              ],
            ]}
            caption="Themes and background monitors also exist, declared under experimental in the manifest. Treat them as experimental in class."
            dense
          />

          <Prose>
            <p>
              Note what <code>settings.json</code> in a plugin can do, because it is more powerful
              than it looks. Setting <code>&quot;agent&quot;</code> to one of the plugin&rsquo;s own
              agents activates it as the <em>main thread</em>, applying that agent&rsquo;s system
              prompt, tool restrictions and model. A plugin can therefore change how Claude Code
              behaves by default when it is enabled. That is a big lever and a good reason to read
              the &ldquo;Will install&rdquo; list before installing anything.
            </p>
          </Prose>

          <Callout variant="warn" title="Two things that quietly do nothing">
            <ul>
              <li>
                <strong>
                  A <code>CLAUDE.md</code> at the plugin root is not loaded as project context.
                </strong>{" "}
                This catches almost everyone. Plugins contribute context through skills, agents and
                hooks. If you want instructions to reach Claude, put them in a skill.
              </li>
              <li>
                <strong>
                  Plugin-shipped agents ignore <code>hooks</code>, <code>mcpServers</code> and{" "}
                  <code>permissionMode</code> in their frontmatter.
                </strong>{" "}
                This is deliberate, for security. Ship hooks and MCP servers at the plugin level
                instead, where a human reviews them at install time.
              </li>
            </ul>
          </Callout>
        </Section>

        <Section id="layout" title="Directory layout and the manifest">
          <Prose>
            <p>
              The manifest lives at <code>.claude-plugin/plugin.json</code>. Everything else lives at
              the plugin root, next to <code>.claude-plugin/</code>, not inside it.
            </p>
          </Prose>

          <FileTree
            nodes={[
              {
                name: "acme-standards/",
                kind: "dir",
                note: "the plugin root",
                accent: "mcp",
                children: [
                  {
                    name: ".claude-plugin/",
                    kind: "dir",
                    note: "ONLY the manifest goes in here",
                    children: [{ name: "plugin.json", note: "name is the only required field" }],
                  },
                  {
                    name: "skills/",
                    kind: "dir",
                    accent: "skill",
                    children: [
                      {
                        name: "release/",
                        kind: "dir",
                        children: [
                          { name: "SKILL.md" },
                          {
                            name: "references/",
                            kind: "dir",
                            children: [{ name: "rollback-runbook.md" }],
                          },
                        ],
                      },
                      {
                        name: "open-pr/",
                        kind: "dir",
                        children: [{ name: "SKILL.md", note: "disable-model-invocation: true" }],
                      },
                      { name: "api-review/", kind: "dir", children: [{ name: "SKILL.md" }] },
                    ],
                  },
                  {
                    name: "agents/",
                    kind: "dir",
                    accent: "agent",
                    children: [{ name: "security-reviewer.md" }],
                  },
                  {
                    name: "hooks/",
                    kind: "dir",
                    accent: "hook",
                    children: [{ name: "hooks.json", note: "same schema as settings.json hooks" }],
                  },
                  {
                    name: "scripts/",
                    kind: "dir",
                    children: [{ name: "format-code.sh", note: "chmod +x, and check the shebang" }],
                  },
                  { name: ".mcp.json", note: "servers started when the plugin is enabled" },
                  { name: "settings.json", note: "agent and subagentStatusLine only" },
                  { name: "README.md" },
                  { name: "CHANGELOG.md" },
                  { name: "LICENSE" },
                ],
              },
            ]}
            caption="The whole plugin. Nine of these entries are optional; only .claude-plugin/plugin.json and one component are load-bearing."
          />

          <Callout variant="danger" title="The single most common structural mistake">
            <p>
              Do not put <code>skills/</code>, <code>agents/</code>, <code>commands/</code> or{" "}
              <code>hooks/</code> inside <code>.claude-plugin/</code>. Only{" "}
              <code>plugin.json</code> goes there. Everything else sits at the plugin root. When you
              get this wrong the plugin loads successfully and the components simply never appear,
              which is the worst kind of failure &mdash; no error, just nothing.
            </p>
            <p>
              A related one: the plugin root is the plugin&rsquo;s own directory, never{" "}
              <code>~/.claude/</code>. A <code>.mcp.json</code> at <code>~/.claude/.mcp.json</code>{" "}
              is not read by anything.
            </p>
          </Callout>

          <SubHeading id="manifest">The manifest</SubHeading>

          <Prose>
            <p>
              The manifest is optional. Omit it and Claude Code auto-discovers components in the
              default locations and derives the plugin name from the directory name. You want one
              anyway, because the metadata is what the <code>/plugin</code> UI shows people deciding
              whether to trust you. If you include it, <code>name</code> is the only required field.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={MANIFEST_MIN}
            filename="acme-standards/.claude-plugin/plugin.json"
            tone="good"
            label="Enough to ship"
            caption="name must be kebab-case with no spaces. It is what namespaces every component, and what enabledPlugins and /plugin install key on."
          />

          <Table
            head={["Field", "Type", "What it does"]}
            rows={[
              [
                <>
                  <code>name</code>
                </>,
                <>string</>,
                <>
                  <strong>Required.</strong> Kebab-case identifier. Namespaces every component:
                  agent <code>security-reviewer</code> in plugin <code>acme-standards</code> appears
                  as <code>acme-standards:security-reviewer</code>
                </>,
              ],
              [
                <>
                  <code>displayName</code>
                </>,
                <>string</>,
                <>
                  Human-readable label in <code>/plugin</code>. May contain spaces. Not used for
                  namespacing or lookup, so you can change it freely
                </>,
              ],
              [
                <>
                  <code>version</code>
                </>,
                <>string</>,
                <>
                  Semantic version. Setting it <em>pins</em> the plugin to that string; omit it and
                  the git commit SHA is used. See{" "}
                  <a href="#versioning">versioning</a>
                </>,
              ],
              [
                <>
                  <code>description</code>
                </>,
                <>string</>,
                <>One line, shown in Discover. Write it for someone deciding whether to install</>,
              ],
              [
                <>
                  <code>author</code>
                </>,
                <>object</>,
                <>
                  <code>name</code>, optional <code>email</code> and <code>url</code>
                </>,
              ],
              [
                <>
                  <code>homepage</code>, <code>repository</code>, <code>license</code>,{" "}
                  <code>keywords</code>
                </>,
                <>string / array</>,
                <>Discovery and trust metadata. Cheap to fill in, worth doing</>,
              ],
              [
                <>
                  <code>defaultEnabled</code>
                </>,
                <>boolean</>,
                <>Whether the plugin starts enabled when the user has not set a state. Defaults to true</>,
              ],
              [
                <>
                  <code>$schema</code>
                </>,
                <>string</>,
                <>
                  Editor autocomplete only. Claude Code ignores it at load time
                </>,
              ],
              [
                <>
                  <code>userConfig</code>
                </>,
                <>object</>,
                <>Values prompted at enable time instead of making people hand-edit JSON</>,
              ],
              [
                <>
                  <code>dependencies</code>
                </>,
                <>array</>,
                <>
                  Other plugins this one requires, optionally with a semver constraint:{" "}
                  <code>{'{ "name": "secrets-vault", "version": "~2.1.0" }'}</code>
                </>,
              ],
            ]}
            caption="Component path fields — skills, commands, agents, hooks, mcpServers, outputStyles, lspServers — also exist, and are covered below."
          />

          <CodeBlock
            lang="json"
            code={MANIFEST_FULL}
            filename="acme-standards/.claude-plugin/plugin.json"
            caption="userConfig values are substituted as ${user_config.jira_site} in MCP and LSP configs, and exported to hook processes as CLAUDE_PLUGIN_OPTION_JIRA_SITE. Marking a field sensitive: true masks it and stores it in the OS keychain instead of settings.json."
          />

          <Callout variant="warn" title="Component path fields replace the default — except one">
            <p>
              If you point <code>commands</code>, <code>agents</code>, <code>workflows</code> or{" "}
              <code>outputStyles</code> at a custom path, the corresponding default directory is no
              longer scanned. <code>skills</code> is the exception: it <em>adds to</em> the default{" "}
              <code>skills/</code> scan. All paths must be relative to the plugin root and start
              with <code>./</code>.
            </p>
          </Callout>

          <CodeBlock
            lang="json"
            code={PATH_OVERRIDE}
            filename="illustrative — not valid JSON, two variants shown"
            copy={false}
            caption="Recent versions warn in claude plugin list and the /plugin detail view when a plugin has both a default folder and a manifest key that ignores it. Do not rely on noticing the warning."
          />

          <SubHeading id="paths">Paths inside a plugin</SubHeading>

          <Prose>
            <p>
              A plugin is copied into a local cache at install time (
              <code>~/.claude/plugins/cache</code>), not run from wherever you wrote it. Two
              consequences follow, and both are load-bearing.
            </p>
            <ul>
              <li>
                <strong>
                  Paths that traverse outside the plugin root do not work after installation.
                </strong>{" "}
                A <code>../shared-utils</code> reference resolves fine in your working copy and
                breaks for everyone who installs it, because those files were never copied.
              </li>
              <li>
                <strong>Hard-coded absolute paths do not work either.</strong> Use{" "}
                <code>{"${CLAUDE_PLUGIN_ROOT}"}</code> in hook commands, MCP server{" "}
                <code>command</code>/<code>args</code>/<code>env</code>, and skill or agent bodies.
              </li>
            </ul>
          </Prose>

          <Table
            head={["Variable", "Resolves to", "Use it for"]}
            rows={[
              [
                <>
                  <code>{"${CLAUDE_PLUGIN_ROOT}"}</code>
                </>,
                <>The plugin&rsquo;s installation directory</>,
                <>Bundled scripts, binaries, config files</>,
              ],
              [
                <>
                  <code>{"${CLAUDE_PLUGIN_DATA}"}</code>
                </>,
                <>A persistent directory that survives plugin updates</>,
                <>
                  <code>node_modules</code>, virtualenvs, caches &mdash; anything you write
                </>,
              ],
              [
                <>
                  <code>{"${CLAUDE_PROJECT_DIR}"}</code>
                </>,
                <>The project root</>,
                <>Project-local scripts and config the plugin needs to find</>,
              ],
            ]}
            caption="CLAUDE_PLUGIN_ROOT changes on every update, and the old directory is cleaned up roughly two weeks later. Never write state there — that is what CLAUDE_PLUGIN_DATA is for."
            dense
          />
        </Section>

        <Section id="package-your-standards" title="Package your team's standards" kicker="WALKTHROUGH">
          <Prose>
            <p>
              Take the four things earlier pages built &mdash; the{" "}
              <Link href="/building/subagents">reviewer agent</Link>, the{" "}
              <Link href="/building/skills">release skill</Link>, the{" "}
              <Link href="/building/hooks">formatting hook</Link> and the{" "}
              <Link href="/building/slash-commands">PR command</Link> &mdash; and turn them into one
              installable unit. The files barely change. What changes is where they live and who
              can get them.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="Make the shell">
              <p>
                Two directories and a manifest is a working plugin. Everything after this is
                copying files you already have.
              </p>
              <CodeBlock
                lang="bash"
                code={`mkdir -p acme-standards/.claude-plugin\ncd acme-standards\n\n# Note: "claude plugin init" scaffolds into ~/.claude/ rather than here, so it\n# is not a drop-in substitute for the two lines above. Make the directory.`}
                copy={false}
              />
            </Step>

            <Step n={2} title="Move the skills in, unchanged">
              <p>
                A skill directory works identically inside a plugin. Bundled references travel with
                it &mdash; that is the reason to use the directory form rather than a flat{" "}
                <code>commands/*.md</code> file.
              </p>
              <CodeBlock
                lang="markdown"
                code={RELEASE_SKILL}
                filename="acme-standards/skills/release/SKILL.md"
                caption="disable-model-invocation: true keeps Claude from deciding on its own that now is a good moment to cut a release. Inside a plugin it becomes /acme-standards:release."
              />
            </Step>

            <Step n={3} title="Move the agent in, minus three fields">
              <p>
                Agent frontmatter carries over as-is, with one exception you must know:{" "}
                <code>hooks</code>, <code>mcpServers</code> and <code>permissionMode</code> are not
                supported for plugin-shipped agents. If your standalone agent used them, move that
                behavior to the plugin&rsquo;s own <code>hooks/hooks.json</code> and{" "}
                <code>.mcp.json</code>.
              </p>
              <CodeBlock
                lang="markdown"
                code={SECURITY_AGENT}
                filename="acme-standards/agents/security-reviewer.md"
              />
            </Step>

            <Step n={4} title="Lift the hooks out of settings.json">
              <p>
                The <code>hooks</code> object moves verbatim from{" "}
                <code>.claude/settings.json</code> into <code>hooks/hooks.json</code>. The only edit
                is the script path, which now has to go through{" "}
                <code>{"${CLAUDE_PLUGIN_ROOT}"}</code>.
              </p>
              <CodeBlock
                lang="json"
                code={HOOKS_JSON}
                filename="acme-standards/hooks/hooks.json"
                tone="good"
                label="Portable"
                caption="Quote the expansion. A malformed hooks/hooks.json prevents the entire plugin from loading — not just the hooks."
              />
            </Step>

            <Step n={5} title="Ship the MCP wiring so nobody runs claude mcp add">
              <p>
                This is the underrated win. Six engineers each running{" "}
                <code>claude mcp add</code> produce six slightly different server names, and
                permission rules and hook matchers key off the server name. One{" "}
                <code>.mcp.json</code> in the plugin and everyone has identical names. See{" "}
                <Link href="/building/mcp">MCP servers</Link> for the transport details.
              </p>
              <CodeBlock
                lang="json"
                code={PLUGIN_MCP}
                filename="acme-standards/.mcp.json"
                caption="Hooks that target a plugin's own server need the scoped name: matchers take mcp__plugin_acme-standards_sentry__<tool>, and an mcp_tool hook's server field takes plugin:acme-standards:sentry. A matcher written against the bare server key never fires."
              />
            </Step>

            <Step n={6} title="Run it before you publish it">
              <p>
                <code>--plugin-dir</code> loads a plugin straight off disk for one session. If a
                plugin of the same name is already installed from a marketplace, the local copy wins
                for that session, so you can test changes without uninstalling.
              </p>
              <CodeBlock lang="bash" code={TEST_LOCALLY} />
            </Step>

            <Step n={7} title="Delete the originals">
              <p>
                Then clean up, and read this carefully because the two component types behave
                differently. Project and user <code>.claude/agents/</code> definitions{" "}
                <strong>override</strong> a same-named plugin agent, so the plugin version does
                nothing until you remove the original. Plugin skills are namespaced, so the old{" "}
                <code>/release</code> and the new <code>/acme-standards:release</code>{" "}
                <strong>both</strong> stay available &mdash; which looks harmless and is how a team
                ends up running last quarter&rsquo;s release procedure.
              </p>
            </Step>
          </Steps>

          <Callout variant="class" title="Run this as the lab">
            <p>
              The exercise that lands is not building the plugin, it is watching a partner install
              it. Have each pair publish to a local marketplace directory, then swap machines and
              run <code>/plugin marketplace add ./their-marketplace</code> followed by{" "}
              <code>/plugin install</code>. Every mistake in this section shows up in the first
              sixty seconds of someone else&rsquo;s session.
            </p>
          </Callout>
        </Section>

        <Section id="marketplace" title="Marketplaces: the catalog layer">
          <Prose>
            <p>
              A marketplace is one JSON file that lists plugins and where to fetch each one. That is
              genuinely all it is &mdash; there is no service, no registration, no account. A git
              repo with a <code>.claude-plugin/marketplace.json</code> at its root is a marketplace.
            </p>
          </Prose>

          <Figure
            title="How a plugin reaches an engineer's machine"
            caption="Only the first two boxes are yours to maintain. Everything right of the catalog is Claude Code's job, which is exactly why this is worth the setup cost."
          >
            <ol className="flex min-w-[680px] items-stretch gap-2">
              {[
                {
                  n: "1",
                  label: "Your plugin repo",
                  sub: ".claude-plugin/plugin.json + components",
                },
                {
                  n: "2",
                  label: "The catalog",
                  sub: ".claude-plugin/marketplace.json lists it and its source",
                },
                {
                  n: "3",
                  label: "/plugin marketplace add",
                  sub: "clones the catalog, once per user",
                },
                {
                  n: "4",
                  label: "/plugin install",
                  sub: "copies the plugin into ~/.claude/plugins/cache",
                },
                {
                  n: "5",
                  label: "Session load",
                  sub: "skills, agents, hooks, MCP servers all wired up",
                },
              ].map((s, i, arr) => (
                <li key={s.n} className="relative flex-1">
                  <div className="h-full rounded-lg border border-line bg-surface p-3.5">
                    <span className="font-mono text-[11px] font-semibold text-mcp">{s.n}</span>
                    <p className="mt-1.5 text-[13px] font-semibold leading-snug text-fg">
                      {s.label}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-snug text-faint">{s.sub}</p>
                  </div>
                  {i < arr.length - 1 && (
                    <span
                      aria-hidden
                      className="absolute -right-[11px] top-1/2 z-10 -translate-y-1/2 text-faint"
                    >
                      →
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </Figure>

          <CodeBlock
            lang="json"
            code={MARKETPLACE_JSON}
            filename=".claude-plugin/marketplace.json"
            caption="Required: name (kebab-case), owner (object with a name), and plugins (array). Each plugin entry requires name and source. Everything else is optional."
          />

          <Prose>
            <p>
              The <code>source</code> field is where the interesting choices are. A relative string
              means &ldquo;a directory inside this same repo,&rdquo; which is the simplest setup:
              one repo holding both the catalog and the plugins. The object forms point elsewhere.
            </p>
          </Prose>

          <Table
            head={["source", "Shape", "When to use it"]}
            rows={[
              [
                <>Relative path</>,
                <>
                  <code>&quot;./plugins/acme-standards&quot;</code>
                </>,
                <>
                  Plugin lives in the marketplace repo. Must start with <code>./</code>, resolved
                  from the marketplace root
                </>,
              ],
              [
                <>
                  <code>github</code>
                </>,
                <>
                  <code>{'{ "source": "github", "repo": "owner/repo", "ref": "v2.0.0" }'}</code>
                </>,
                <>Plugin has its own repo. Add <code>sha</code> to pin exactly</>,
              ],
              [
                <>
                  <code>git-subdir</code>
                </>,
                <>
                  <code>{'{ "source": "git-subdir", "url": "…", "path": "tools/plugin" }'}</code>
                </>,
                <>A monorepo. Clones sparsely, so you do not pull the whole thing</>,
              ],
              [
                <>
                  <code>url</code>
                </>,
                <>
                  <code>{'{ "source": "url", "url": "https://gitlab.com/t/p.git" }'}</code>
                </>,
                <>
                  Any git host. Takes a full <code>https://</code> or <code>git@</code> SSH URL; the{" "}
                  <code>.git</code> suffix is optional. The <code>owner/repo</code> shorthand is only
                  accepted by <code>git-subdir</code>
                </>,
              ],
              [
                <>
                  <code>npm</code>
                </>,
                <>
                  <code>{'{ "source": "npm", "package": "@acme/claude-plugin" }'}</code>
                </>,
                <>You already publish to a registry and want that release process</>,
              ],
            ]}
            caption="When both ref and sha are set, sha is the effective pin."
          />

          <Callout variant="warn" title="Relative sources break for URL-hosted catalogs">
            <p>
              If people add your marketplace by pointing directly at the{" "}
              <code>marketplace.json</code> file over HTTP, only that one file is downloaded &mdash;
              relative plugin sources have nothing to resolve against and fail. Host the catalog in
              git, or use <code>github</code>, <code>url</code> or <code>npm</code> sources instead.
            </p>
          </Callout>

          <SubHeading id="installing">Installing</SubHeading>

          <CodeBlock lang="bash" code={INSTALL_FLOW} caption="In-session. /plugin market is an accepted shorthand for /plugin marketplace, and rm for remove." />

          <Prose>
            <p>
              Before you install, open <code>/plugin</code> and read the detail pane. It shows a
              context-cost estimate for the plugin, the last-updated date, and a &ldquo;Will
              install&rdquo; list enumerating every command, agent, skill, hook and MCP or LSP server
              the plugin adds. Plugins execute arbitrary code with your privileges. Anthropic does
              not audit what a third-party plugin contains.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={CLI_INSTALL}
            caption="--scope decides which settings file records the install: user (default), project, or local."
          />

          <Table
            head={["Scope", "Written to", "Use for"]}
            rows={[
              [
                <>
                  <code>user</code>
                </>,
                <>
                  <code>~/.claude/settings.json</code>
                </>,
                <>Personal plugins across all your projects. The default</>,
              ],
              [
                <>
                  <code>project</code>
                </>,
                <>
                  <code>.claude/settings.json</code>
                </>,
                <>Team plugins, committed to version control</>,
              ],
              [
                <>
                  <code>local</code>
                </>,
                <>
                  <code>.claude/settings.local.json</code>
                </>,
                <>Project-specific and gitignored &mdash; also how you opt out of a team plugin</>,
              ],
              [
                <>
                  <code>managed</code>
                </>,
                <>Managed settings</>,
                <>Admin-deployed. Read-only to the user; update only</>,
              ],
            ]}
            dense
          />

          <Callout variant="danger" title="Do not remove a marketplace to refresh it">
            <p>
              Removing a marketplace from its last remaining scope{" "}
              <strong>also uninstalls every plugin you installed from it</strong>. To pick up catalog
              changes, run <code>/plugin marketplace update &lt;name&gt;</code> instead. Marketplace
              state is stored once per user in{" "}
              <code>~/.claude/plugins/known_marketplaces.json</code>, not per project, so this is not
              a per-repo mistake &mdash; it hits everything.
            </p>
          </Callout>
        </Section>

        <Section id="rollout" title="Pre-installing for a team" kicker="ROLLOUT">
          <Prose>
            <p>
              Telling two hundred engineers to run two slash commands gets you maybe sixty percent
              adoption and a support channel full of typos. Commit the marketplace and the plugin
              list to the repo instead, and a fresh clone prompts each person to install.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={PROJECT_SETTINGS}
            filename=".claude/settings.json"
            tone="good"
            label="Committed to the repo"
            caption="On trusting the folder, teammates are prompted to add the marketplace, then to install the plugins. They can skip either; the skip is remembered in user settings."
          />

          <Prose>
            <p>
              This is a prompt, not a silent install, and that is deliberate &mdash; installation
              respects the workspace trust boundary and requires explicit consent. A plugin that only
              the project&rsquo;s settings enable, and that comes from an external source such as a
              GitHub repo or npm package, does not load until the team member actually installs it.
              Plan for the gap between &ldquo;merged the settings change&rdquo; and &ldquo;everyone
              has it.&rdquo;
            </p>
          </Prose>

          <Callout variant="warn" title="The opt-out that does not work">
            <p>
              Project settings take precedence over user settings, so setting a plugin to{" "}
              <code>false</code> in <code>~/.claude/settings.json</code> does <em>not</em> disable a
              plugin the project enables. People try this, it appears to do nothing, and they
              conclude the plugin system is broken. The right file is{" "}
              <code>.claude/settings.local.json</code>.
            </p>
          </Callout>

          <CodeBlock
            lang="json"
            code={OPT_OUT}
            filename=".claude/settings.local.json"
            tone="good"
            label="Where opt-out belongs"
          />

          <SubHeading id="enterprise">Enterprise controls</SubHeading>

          <Prose>
            <p>
              Managed settings sit above everything a user or a repo can set and are deployed by
              MDM, GPO, Intune or Jamf &mdash; not by anything Claude Code can write. On macOS that
              is{" "}
              <code>/Library/Application Support/ClaudeCode/managed-settings.json</code>; on Linux
              and WSL, <code>/etc/claude-code/managed-settings.json</code>; on Windows,{" "}
              <code>C:\Program Files\ClaudeCode\managed-settings.json</code>.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={MANAGED_SETTINGS}
            filename="/Library/Application Support/ClaudeCode/managed-settings.json"
            caption="strictKnownMarketplaces restricts what users may add; it does not register anything. Pair it with extraKnownMarketplaces in the same file."
          />

          <Table
            head={["Setting", "Effect"]}
            rows={[
              [
                <>
                  <code>strictKnownMarketplaces</code>
                </>,
                <>
                  Undefined means no restriction. An empty array <code>[]</code> is a full lockdown
                  &mdash; users can add no marketplaces at all. A list means only matching sources
                  are allowed. Checked on add, install, update and auto-update
                </>,
              ],
              [
                <>
                  <code>disableSideloadFlags</code>
                </>,
                <>
                  Rejects <code>--plugin-dir</code>, <code>--plugin-url</code>,{" "}
                  <code>--agents</code> and <code>--mcp-config</code> at startup. Without this, the
                  marketplace allowlist is bypassable for a single run
                </>,
              ],
              [
                <>
                  <code>strictPluginOnlyCustomization</code>
                </>,
                <>
                  Blocks skills, agents, hooks and MCP servers from user and project sources, so they
                  can only come from plugins or managed settings. <code>true</code> locks all four;
                  an array like <code>[&quot;skills&quot;, &quot;hooks&quot;]</code> locks only the
                  named ones
                </>,
              ],
              [
                <>
                  <code>allowManagedHooksOnly</code>
                </>,
                <>
                  Only managed hooks, SDK hooks, and hooks from plugins force-enabled in managed{" "}
                  <code>enabledPlugins</code> load. Trust is granted by full{" "}
                  <code>plugin@marketplace</code> ID
                </>,
              ],
              [
                <>
                  <code>blockedMarketplaces</code>
                </>,
                <>
                  A managed-only blocklist of marketplace sources. Adding{" "}
                  <code>{'{ "source": "skills-dir" }'}</code> blocks{" "}
                  <code>claude plugin init</code> scaffolds
                </>,
              ],
              [
                <>
                  <code>pluginSuggestionMarketplaces</code>
                </>,
                <>Allowlist of marketplaces whose plugins may appear as contextual suggestions</>,
              ],
            ]}
            caption="The recommended shape for a mid-size org: one internal marketplace repo owned by a platform team, strictKnownMarketplaces pointing only at it, and disableSideloadFlags on."
          />

          <Callout variant="warn" title="Exact matching does not normalize URLs">
            <p>
              In <code>strictKnownMarketplaces</code>, a trailing slash, a <code>.git</code> suffix,
              and <code>ssh://</code> versus <code>https://</code> are three different values. If
              your marketplace can be cloned by more than one URL form &mdash; and on GitHub
              Enterprise or self-hosted GitLab it always can &mdash; use a{" "}
              <code>hostPattern</code> entry rather than a literal URL, or you will spend a week
              debugging install failures for half the org.
            </p>
          </Callout>
        </Section>

        <Section id="versioning" title="Versioning and drift">
          <Prose>
            <p>
              Here is the part that decides whether this survives the quarter.{" "}
              <strong>
                A plugin installed once is a plugin nobody updates, unless you designed for updates
                on day one.
              </strong>{" "}
              The failure is not dramatic: engineers keep working, the plugin keeps functioning, and
              it quietly encodes the standards you had in March.
            </p>
            <p>
              Claude Code resolves a plugin&rsquo;s version from the first of these that is set:{" "}
              <code>version</code> in <code>plugin.json</code>, then <code>version</code> in the
              marketplace entry, then the git commit SHA of the plugin&rsquo;s source, then{" "}
              <code>unknown</code> for npm sources and local directories outside a git repo. Which
              one you land on determines how updates behave, so pick deliberately.
            </p>
          </Prose>

          <Grid cols={2}>
            <Card eyebrow="Mode A" title="Explicit version" accent="mcp">
              <p>
                Set <code>&quot;version&quot;: &quot;2.1.0&quot;</code> in <code>plugin.json</code>.
                Users get changes only when you bump it. Pushing commits without bumping does
                nothing, and <code>/plugin update</code> cheerfully reports &ldquo;already at the
                latest version.&rdquo;
              </p>
              <p>Right for a published plugin with a real release cadence.</p>
            </Card>
            <Card eyebrow="Mode B" title="Commit-SHA version" accent="mcp">
              <p>
                Omit <code>version</code> from both <code>plugin.json</code> and the marketplace
                entry. Every commit to the plugin&rsquo;s git source ships.
              </p>
              <p>
                The docs recommend exactly this for internal or team plugins under active
                development, and it is the mode most orgs should start in.
              </p>
            </Card>
          </Grid>

          <Callout variant="danger" title="The bug that eats an afternoon">
            <p>
              Setting <code>version</code> in <em>both</em> <code>plugin.json</code> and the
              marketplace entry. Claude Code always uses the <code>plugin.json</code> value, without
              warning, so a stale manifest silently masks the version you carefully bumped in{" "}
              <code>marketplace.json</code>. Pick one place. If you are shipping fast, pick neither
              and let the SHA do it.
            </p>
          </Callout>

          <SubHeading id="drift">Designing against drift</SubHeading>

          <Checklist
            title="Do these before anyone installs, not after"
            items={[
              <>
                <strong>Decide the version mode and write it in the README.</strong> Half of all
                &ldquo;my update did not ship&rdquo; reports are someone who set{" "}
                <code>version</code> once and forgot it exists.
              </>,
              <>
                <strong>
                  Turn on <code>autoUpdate</code> for your internal marketplace.
                </strong>{" "}
                Official Anthropic marketplaces have auto-update on by default; third-party and local
                development marketplaces have it <em>off</em>. Yours is third-party. Set{" "}
                <code>&quot;autoUpdate&quot;: true</code> on the{" "}
                <code>extraKnownMarketplaces</code> entry.
              </>,
              <>
                <strong>
                  Run <code>claude plugin validate . --strict</code> in CI.
                </strong>{" "}
                It catches duplicate plugin names, source path traversal, broken skill frontmatter,
                and a malformed <code>hooks/hooks.json</code> &mdash; which prevents the entire
                plugin from loading, not just the hooks.
              </>,
              <>
                <strong>
                  Keep a <code>renames</code> map, append-only.
                </strong>{" "}
                A plugin&rsquo;s <code>name</code> is its stable identifier: users reference it in{" "}
                <code>enabledPlugins</code>, <code>pluginConfigs</code> and install commands.
                Renaming without a <code>renames</code> entry breaks every existing install. Use{" "}
                <code>displayName</code> when you only want to change the label.
              </>,
              <>
                <strong>Audit the token cost quarterly.</strong> Every installed plugin adds
                always-on tokens to every session, whether or not anyone uses it.
              </>,
              <>
                <strong>Have a deprecation path.</strong> A <code>null</code> entry in{" "}
                <code>renames</code> drops a removed plugin&rsquo;s key cleanly instead of leaving
                broken references in everyone&rsquo;s settings.
              </>,
            ]}
          />

          <CodeBlock
            lang="text"
            code={PLUGIN_DETAILS}
            caption="claude plugin details is the audit tool. Always-on is what every session pays; on-invoke is what a component costs when it fires. Hooks are marked harness-only because they never enter the model's context at all."
            copy={false}
          />

          <Prose>
            <p>
              The <code>/plugin</code> Installed tab also groups plugins you have not used in at
              least two weeks across at least ten sessions under &ldquo;Not used recently.&rdquo;
              That list is the honest measure of whether your rollout worked. If a plugin you
              mandated is sitting in it on most machines, the problem is the plugin, not the
              engineers.
            </p>
          </Prose>

          <Callout variant="note" title="Updates land at the next session, not this one">
            <p>
              Claude Code checks for marketplace and plugin updates after your session starts, with a
              random delay of up to ten minutes, so the running session keeps the versions it loaded
              at launch. And when a plugin updates mid-session, its hooks, MCP servers and LSP
              servers keep using the previous version&rsquo;s path until you run{" "}
              <code>/reload-plugins</code>. Background monitors need a full session restart.
            </p>
          </Callout>
        </Section>

        <Section id="mistakes" title="What actually goes wrong">
          <Prose>
            <p>
              Ranked by how often they cost someone an afternoon, and how little the symptom tells
              you about the cause.
            </p>
          </Prose>

          <Table
            head={["Symptom", "Cause", "Fix"]}
            rows={[
              [
                <>Plugin installs, components never appear</>,
                <>
                  <code>skills/</code>, <code>agents/</code> or <code>hooks/</code> put inside{" "}
                  <code>.claude-plugin/</code>
                </>,
                <>Move them to the plugin root. Only the manifest belongs in there</>,
              ],
              [
                <>Whole plugin fails to load</>,
                <>
                  Malformed <code>hooks/hooks.json</code>
                </>,
                <>
                  <code>claude plugin validate</code>, in CI
                </>,
              ],
              [
                <>Nothing happens after install</>,
                <>
                  <code>/reload-plugins</code> not run
                </>,
                <>Run it, or restart the session</>,
              ],
              [
                <>
                  <code>/plugin update</code> says &ldquo;already at the latest version&rdquo;
                </>,
                <>
                  <code>version</code> set and not bumped
                </>,
                <>Bump it, or delete it and let the SHA drive</>,
              ],
              [
                <>Hook silently never fires</>,
                <>Script not executable, or the shebang is wrong</>,
                <>
                  <code>chmod +x</code> and check the first line
                </>,
              ],
              [
                <>Works locally, breaks after install</>,
                <>
                  A <code>../shared-utils</code> path, or an absolute path
                </>,
                <>
                  Use <code>{"${CLAUDE_PLUGIN_ROOT}"}</code>. Symlink within the marketplace if you
                  must share
                </>,
              ],
              [
                <>Plugin instructions have no effect</>,
                <>
                  <code>CLAUDE.md</code> at the plugin root
                </>,
                <>Put them in a skill</>,
              ],
              [
                <>Plugin agent behaves nothing like the standalone one</>,
                <>
                  Frontmatter used <code>hooks</code>, <code>mcpServers</code> or{" "}
                  <code>permissionMode</code>
                </>,
                <>Ship those at the plugin level instead</>,
              ],
              [
                <>Old and new versions of a procedure both live</>,
                <>
                  The standalone <code>.claude/skills/</code> copy was never deleted
                </>,
                <>
                  Delete it. Namespacing means both survive rather than one winning
                </>,
              ],
              [
                <>
                  Setting a plugin <code>false</code> does not disable it
                </>,
                <>Written to user settings; project settings win</>,
                <>
                  Use <code>.claude/settings.local.json</code>
                </>,
              ],
            ]}
            dense
          />

          <Callout variant="warn" title="One giant company plugin is the wrong shape">
            <p>
              The instinct is to ship a single <code>acme</code> plugin containing everything.
              Resist it. Splitting by concern &mdash; standards, integrations, language servers
              &mdash; lets each team enable only what it needs, keeps the always-on token cost
              legible in <code>claude plugin details</code>, and means a broken hook in the deploy
              tooling does not take down the review skills. Plugins are cheap; a monolith is not.
            </p>
          </Callout>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            Plugins solve distribution, not capability. Build in <code>.claude/</code> until it is
            good, then package it when a second team wants it.
          </>,
          <>
            Only <code>plugin.json</code> goes in <code>.claude-plugin/</code>. Everything else sits
            at the plugin root, and getting this wrong fails silently.
          </>,
          <>
            <code>name</code> is the only required manifest field, and it namespaces everything:{" "}
            <code>/acme-standards:release</code>, <code>acme-standards:security-reviewer</code>.
          </>,
          <>
            Component path fields <em>replace</em> the default directory &mdash; except{" "}
            <code>skills</code>, which adds to it.
          </>,
          <>
            A marketplace is one <code>marketplace.json</code> in a git repo. Commit{" "}
            <code>extraKnownMarketplaces</code> plus <code>enabledPlugins</code> to{" "}
            <code>.claude/settings.json</code> and a fresh clone prompts every teammate.
          </>,
          <>
            Decide your version mode on day one: explicit <code>version</code> means you must bump
            it, no version means every commit ships. Setting it in two places silently breaks
            updates.
          </>,
          <>
            Third-party marketplaces have auto-update <strong>off</strong> by default. Turn it on for
            your own, or you have built a distribution mechanism that distributes once.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Create plugins",
            href: "https://code.claude.com/docs/en/plugins",
            note: "the quickstart, standalone-vs-plugin decision table, and the migration walkthrough",
          },
          {
            title: "Claude Code docs — Plugins reference",
            href: "https://code.claude.com/docs/en/plugins-reference",
            note: "plugin.json schema, component locations, path-field replace-vs-add rules, CLAUDE_PLUGIN_ROOT and CLAUDE_PLUGIN_DATA, userConfig",
          },
          {
            title: "Claude Code docs — Plugin marketplaces",
            href: "https://code.claude.com/docs/en/plugin-marketplaces",
            note: "marketplace.json schema, plugin sources, strict mode, version resolution, renames, private repos",
          },
          {
            title: "Claude Code docs — Discover and install plugins",
            href: "https://code.claude.com/docs/en/discover-plugins",
            note: "the /plugin UI, installation scopes, auto-update defaults, and the security posture",
          },
          {
            title: "Claude Code docs — Settings",
            href: "https://code.claude.com/docs/en/settings",
            note: "extraKnownMarketplaces, enabledPlugins, strictKnownMarketplaces, disableSideloadFlags, strictPluginOnlyCustomization, and settings precedence",
          },
          {
            title: "Claude Code docs — CLI reference",
            href: "https://code.claude.com/docs/en/cli-reference",
            note: "claude plugin init / install / details / validate, and --plugin-dir",
          },
          {
            title: "Claude Code docs — Managed MCP configuration",
            href: "https://code.claude.com/docs/en/managed-mcp",
            note: "the enterprise pattern table, including plugin-servers-only",
          },
          {
            title: "Claude Code docs — MCP",
            href: "https://code.claude.com/docs/en/mcp",
            note: "transports and server config, for the .mcp.json a plugin ships",
          },
          {
            title: "anthropics/claude-plugins-official",
            href: "https://github.com/anthropics/claude-plugins-official",
            note: "a real production marketplace.json mixing relative, git-subdir and url sources, with a live renames map",
          },
          {
            title: "anthropics/claude-plugins-community",
            href: "https://github.com/anthropics/claude-plugins-community",
            note: "third-party plugins pinned to commit SHAs in the catalog",
          },
          {
            title: "Plugin catalog",
            href: "https://claude.com/plugins",
            note: "browse what is installable before you build another one",
          },
          {
            title: "Demo plugins in anthropics/claude-code",
            href: "https://github.com/anthropics/claude-code/tree/main/plugins",
            note: "small, readable plugins worth reading end to end",
          },
        ]}
      />

      <PageNav href="/building/plugins" />
    </>
  );
}
