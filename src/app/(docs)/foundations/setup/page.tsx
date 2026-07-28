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
  Kbd,
  Table,
  PromptBox,
  Checklist,
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { Figure, PrecedenceStack } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Install & set up",
  description:
    "Every current install path, the three authentication options, first-run diagnostics, and a twenty-minute script for getting a room of developers productive on their own repos.",
};

const NATIVE_INSTALL = `# macOS, Linux, WSL
curl -fsSL https://claude.ai/install.sh | bash

# Windows PowerShell
irm https://claude.ai/install.ps1 | iex

# Windows CMD
curl -fsSL https://claude.ai/install.cmd -o install.cmd && install.cmd && del install.cmd`;

const PACKAGE_INSTALL = `# Homebrew — two casks, two release channels
brew install --cask claude-code            # stable: ~1 week behind, skips bad releases
brew install --cask claude-code@latest     # latest: ships as soon as it ships
brew upgrade claude-code                   # Homebrew does NOT auto-update

# WinGet
winget install Anthropic.ClaudeCode
winget upgrade Anthropic.ClaudeCode        # also does NOT auto-update

# npm — requires Node.js 22 or later as of v2.1.198
npm install -g @anthropic-ai/claude-code
npm install -g @anthropic-ai/claude-code@latest   # to upgrade — NOT \`npm update -g\``;

const PIN_VERSION = `# Install the stable channel instead of latest
curl -fsSL https://claude.ai/install.sh | bash -s stable

# Or a specific version
curl -fsSL https://claude.ai/install.sh | bash -s 2.1.89`;

const VERIFY = `claude --version    # prints a version number followed by "(Claude Code)"
claude doctor       # read-only install + settings diagnostics, no session started`;

const FIRST_RUN = `cd ~/code/the-repo-you-actually-work-in
claude`;

const CLASS_SETTINGS = `{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "autoUpdatesChannel": "stable",
  "minimumVersion": "2.1.100",
  "preferredNotifChannel": "terminal_bell"
}`;

const UNSET_KEY = `# In the shell, before starting Claude Code
env | grep ANTHROPIC          # is a stale key sitting in someone's .zshrc?
unset ANTHROPIC_API_KEY
claude`;

const PROXY = `# Corporate proxy. SOCKS proxies are not supported.
export HTTPS_PROXY=https://proxy.example.com:8080
export HTTP_PROXY=http://proxy.example.com:8080
export NO_PROXY="localhost,127.0.0.1,.internal.example.com"

# TLS-inspection root CA, if it is not already in the OS trust store.
# Zscaler and CrowdStrike Falcon work without this when their root
# is installed system-wide and the runtime can read the OS store.
export NODE_EXTRA_CA_CERTS=/etc/ssl/certs/corp-root.pem`;

const ALLOWLIST = `api.anthropic.com        model requests, WebFetch safety check, telemetry
claude.ai                claude.ai account authentication
claude.com               sign-in page redirect; pre-approved doc lookups
platform.claude.com      Console auth, plus OAuth token exchange and refresh
downloads.claude.ai      native installer, auto-updater, plugin downloads
code.claude.com          in-product documentation lookups
registry.npmjs.org       only if you install via npm or bun`;

const TMUX = `set -g allow-passthrough on
set -s extended-keys on
set -as terminal-features 'xterm*:extkeys'`;

const NOTIF_HOOK = `{
  "hooks": {
    "Notification": [
      {
        "hooks": [
          { "type": "command", "command": "afplay /System/Library/Sounds/Glass.aiff" }
        ]
      }
    ]
  }
}`;

const GIT_BASH = `{
  "env": {
    "CLAUDE_CODE_GIT_BASH_PATH": "C:\\\\Program Files\\\\Git\\\\bin\\\\bash.exe"
  }
}`;

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Start here"
        title="Install & set up"
        minutes={15}
        accent="accent"
        tags={["install", "auth", "/doctor", "first run"]}
        lede={
          <>
            The goal is a room of twenty developers, each with Claude Code running in a repo they
            know, twenty minutes after the class starts. That is achievable, but only if you have
            already decided which install path and which authentication method everyone is using.
            Leave those open and you will spend the morning debugging shells.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="pick-one" title="Decide two things before anyone opens a terminal">
          <Prose>
            <p>
              There are six ways to install Claude Code and five ways to authenticate it. In a
              class, that is not flexibility, it is thirty variables. Pick{" "}
              <strong>one install path</strong> and <strong>one auth method</strong>, put both in
              the pre-class email, and treat every other combination as a support case rather than
              an option.
            </p>
            <p>
              For most rooms the answer is the native installer plus a Claude subscription login.
              The native installer auto-updates in the background and does not depend on the
              student having a working Node.js, a writable global npm prefix, or Homebrew. A
              subscription login is one browser round-trip with no secrets to distribute.
            </p>
          </Prose>

          <Callout variant="key" title="The two-decision rule">
            <p>
              Native installer + subscription login is the default. Deviate only when a real
              constraint forces it: no admin rights on the machine, an air-gapped registry, or a
              company that has already standardized on Bedrock. Every deviation costs you class
              time, so make it deliberately.
            </p>
          </Callout>

          <SubHeading id="requirements">System requirements</SubHeading>
          <Prose>
            <p>
              These rarely block anyone. The RAM floor is low, both processor architectures are
              supported, and every common shell works. The two that actually bite are the last
              two rows.
            </p>
          </Prose>

          <Table
            head={["Requirement", "What is supported"]}
            rows={[
              [
                <>Operating system</>,
                <>
                  macOS 13.0+, Windows 10 1809+ or Server 2019+, Ubuntu 20.04+, Debian 10+, Alpine
                  Linux 3.19+
                </>,
              ],
              [<>Hardware</>, <>4 GB+ RAM, x64 or ARM64</>],
              [<>Shell</>, <>Bash, Zsh, PowerShell, or CMD</>],
              [
                <>Search</>,
                <>
                  ripgrep, normally bundled. On Alpine and other musl distributions you install it
                  yourself and set <code>USE_BUILTIN_RIPGREP</code> to <code>&quot;0&quot;</code>
                </>,
              ],
              [
                <>Network</>,
                <>
                  An internet connection, and a firewall that lets the hosts in{" "}
                  <a href="#logistics">the allowlist below</a> through
                </>,
              ],
              [
                <>Location</>,
                <>
                  Anthropic{"'"}s supported-countries list. This is a hard block, and it is the
                  requirement most likely to strand one person in a distributed class
                </>,
              ],
            ]}
            caption="From the Advanced setup page. Verify against the docs before you print it: Claude Code ships multiple releases a week."
          />
        </Section>

        <Section id="install" title="Every install path, with the current command">
          <Prose>
            <p>
              The <code>npm install -g @anthropic-ai/claude-code</code> line is still the one most
              people quote from memory, and it works, but it is no longer the recommended path.
              Start with the native installer.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={NATIVE_INSTALL}
            tone="good"
            label="Recommended"
            caption="Native installs auto-update in the background. On native Windows, Git for Windows is optional but recommended — without it Claude Code uses the PowerShell tool instead of Bash."
          />

          <Callout variant="tip" title="The Windows shell mix-up, in advance">
            <p>
              Two error messages tell you which shell someone is actually in.{" "}
              <code>The token {"'"}&amp;&amp;{"'"} is not a valid statement separator</code> means
              they ran the CMD command in PowerShell.{" "}
              <code>{"'"}irm{"'"} is not recognized</code> means they ran the PowerShell command in
              CMD. The prompt gives it away: <code>PS C:\</code> is PowerShell,{" "}
              <code>C:\</code> without the <code>PS</code> is CMD.
            </p>
          </Callout>

          <CodeBlock
            lang="bash"
            code={PACKAGE_INSTALL}
            caption="Homebrew, WinGet and the Linux package repositories do not auto-update through Claude Code. Set CLAUDE_CODE_PACKAGE_MANAGER_AUTO_UPDATE=1 if you want Claude Code to run the Homebrew or WinGet upgrade for you."
          />

          <Table
            head={["Method", "Command", "Auto-updates?", "Use it when"]}
            rows={[
              [
                <>Native installer</>,
                <>
                  <code>curl -fsSL https://claude.ai/install.sh | bash</code>
                </>,
                <>Yes, in background</>,
                <>Default. This is what you put in the pre-class email</>,
              ],
              [
                <>Homebrew</>,
                <>
                  <code>brew install --cask claude-code</code>
                </>,
                <>No</>,
                <>The shop already manages every dev tool through Brewfile</>,
              ],
              [
                <>WinGet</>,
                <>
                  <code>winget install Anthropic.ClaudeCode</code>
                </>,
                <>No</>,
                <>Windows fleets with WinGet already in the image</>,
              ],
              [
                <>npm</>,
                <>
                  <code>npm install -g @anthropic-ai/claude-code</code>
                </>,
                <>Yes, if the global dir is writable</>,
                <>You need it in a Node toolchain or CI image</>,
              ],
              [
                <>apt / dnf / apk</>,
                <>Signed repos at downloads.claude.ai</>,
                <>No — normal system upgrades</>,
                <>Managed Linux fleets that require signed packages</>,
              ],
              [
                <>Desktop app</>,
                <>Download from claude.ai</>,
                <>Yes</>,
                <>Developers who would rather not live in a terminal</>,
              ],
            ]}
            caption="The apt, dnf and apk repositories are GPG-signed; the fingerprint to verify is 31DD DE24 DDFA B679 F42D 7BD2 BAA9 29FF 1A7E CACE."
          />

          <Callout variant="danger" title="Two npm mistakes that cost real time">
            <ul>
              <li>
                <strong>
                  Do not use <code>sudo npm install -g</code>
                </strong>
                . The docs carry an explicit warning: it leads to permission issues and security
                risks. If a student hits permission errors, that is a signal to move them to the
                native installer, not to escalate privileges.
              </li>
              <li>
                <strong>
                  Do not upgrade with <code>npm update -g</code>
                </strong>
                . It respects the semver range recorded at install time and may leave someone
                pinned on an old build. Use{" "}
                <code>npm install -g @anthropic-ai/claude-code@latest</code>.
              </li>
            </ul>
            <p>
              One more npm note for the room: as of v2.1.198 the package wants Node.js 22+. On
              older Node it prints an <code>EBADENGINE</code> warning but still installs and still
              runs, because the package pulls down a native binary that does not use your Node at
              runtime. The warning looks fatal and is not. Say so before someone raises a hand.
            </p>
          </Callout>

          <SubHeading id="verify">Verify, before anything else</SubHeading>

          <CodeBlock
            lang="bash"
            code={VERIFY}
            caption="A working install prints something like 2.1.211 (Claude Code). claude doctor is the shell command; /doctor inside a session is a different thing — see the diagnostics section."
          />

          <SubHeading id="pinning">Pinning, for the enterprise class</SubHeading>
          <Prose>
            <p>
              If your organization needs a change-controlled surface rather than a fleet on
              whatever shipped this morning, the native installer accepts a channel or an exact
              version at install time, and settings can enforce a floor afterwards.
            </p>
          </Prose>

          <CodeBlock lang="bash" code={PIN_VERSION} copy={false} />

          <CodeBlock
            lang="json"
            code={CLASS_SETTINGS}
            filename="~/.claude/settings.json"
            caption="autoUpdatesChannel takes 'latest' (default) or 'stable'. minimumVersion is a floor that background updates and `claude update` refuse to go below. The $schema line gives you autocomplete and validation in VS Code — worth showing on screen."
          />

          <Prose>
            <p>
              <code>minimumVersion</code> only constrains updates. If you need Claude Code to
              refuse to start outside an approved range, that is{" "}
              <code>requiredMinimumVersion</code> and <code>requiredMaximumVersion</code> in
              managed settings. The honest trade-off: pin hard enough and you eventually freeze a
              fleet on a build that loses server-side compatibility. Channel <code>stable</code>{" "}
              plus a floor is the setting most teams end up at.
            </p>
          </Prose>
        </Section>

        <Section id="surfaces" title="Terminal, IDE, desktop, web">
          <Prose>
            <p>
              The CLI is the baseline and the only surface that works on every provider. Everything
              else is a wrapper around the same agent, with different constraints on who can use
              it.
            </p>
          </Prose>

          <Table
            head={["Surface", "How you get it", "The catch"]}
            rows={[
              [
                <>Terminal CLI</>,
                <>
                  <code>claude</code>
                </>,
                <>None. Works on every provider and every plan that includes Claude Code</>,
              ],
              [
                <>VS Code extension</>,
                <>
                  <Kbd>Cmd</Kbd>+<Kbd>Shift</Kbd>+<Kbd>X</Kbd>, search &ldquo;Claude Code&rdquo;.
                  Requires VS Code 1.94.0+
                </>,
                <>
                  It bundles its own CLI for the chat panel and does{" "}
                  <strong>not</strong> put <code>claude</code> on your PATH. Students who want the
                  integrated terminal need the standalone install too
                </>,
              ],
              [
                <>JetBrains plugin</>,
                <>Claude Code plugin from the JetBrains Marketplace, then restart the IDE</>,
                <>
                  The opposite problem: the plugin does <strong>not</strong> bundle a CLI. It runs{" "}
                  <code>claude</code> in the integrated terminal, so install the CLI first
                </>,
              ],
              [
                <>Desktop app</>,
                <>Download for macOS, Windows, or Linux (beta)</>,
                <>Requires a claude.ai subscription — not available on Console API keys alone</>,
              ],
              [
                <>Web</>,
                <>
                  <a href="https://claude.ai/code" target="_blank" rel="noreferrer">
                    claude.ai/code
                  </a>
                </>,
                <>
                  Research preview. Runs in Anthropic-managed VMs and pushes a branch to GitHub;
                  only Accept edits, Plan and Auto permission modes are available
                </>,
              ],
              [
                <>Slack, mobile</>,
                <>Through the Claude apps</>,
                <>Require a claude.ai subscription</>,
              ],
            ]}
            caption="Availability differs by plan and by provider — check feature-availability before promising a surface to a class."
          />

          <Callout variant="warn" title="The PATH question, asked twice a class">
            <p>
              &ldquo;I installed the VS Code extension but <code>claude: command not found</code>{" "}
              in the terminal.&rdquo; Correct and expected. The extension ships a CLI for its own
              chat panel only. &ldquo;I installed the JetBrains plugin and it says Cannot launch
              Claude Code.&rdquo; Also expected, and the opposite cause: the plugin needs{" "}
              <code>claude</code> on PATH and there is none. Both are solved by installing the
              standalone CLI, which is why the pre-class email should tell everyone to do that
              regardless of which editor they use.
            </p>
          </Callout>

          <Prose>
            <p>
              Both IDE integrations share your current editor selection and the active file path
              as context on every prompt. That is usually what you want and occasionally is not: if
              someone has <code>.env</code> open, its contents can travel. The fix is a{" "}
              <code>Read</code> deny rule for that path, which blocks both the selection and the
              open-file notice. Mention it when you teach{" "}
              <Link href="/foundations/permissions">permissions</Link>, not here.
            </p>
          </Prose>
        </Section>

        <Section id="auth" title="Authentication: which door a company should pick">
          <Prose>
            <p>
              Claude Code requires a Pro, Max, Team, Enterprise, or Console account.{" "}
              <strong>The free claude.ai plan does not include Claude Code access</strong>, which
              is the single most common reason someone cannot log in on class day. Confirm seats a
              week out, not that morning.
            </p>
          </Prose>

          <Grid cols={3}>
            <Card eyebrow="Option A" title="Claude subscription" accent="accent">
              <p>
                Pro, Max, Team, or Enterprise. Run <code>claude</code>, follow the browser prompt,
                done. Nothing to distribute, nothing to rotate.
              </p>
              <p>
                <strong>Pick this for a class.</strong> Usage draws on a per-seat allowance, so a
                student cannot run up a surprise bill on your API account.
              </p>
            </Card>
            <Card eyebrow="Option B" title="Claude Console" accent="command">
              <p>
                API access with pre-paid credits. On first login a &ldquo;Claude Code&rdquo;
                workspace is created automatically for centralized cost tracking.
              </p>
              <p>
                Metered per token. Fine for a pilot you want to measure precisely; see the rate
                limit warning in <a href="#logistics">logistics</a> before you use it for a room.
              </p>
            </Card>
            <Card eyebrow="Option C" title="Bedrock, Vertex, Foundry" accent="mcp">
              <p>
                Amazon Bedrock, Google Cloud{"'"}s Agent Platform, or Microsoft Foundry. Set the
                provider env var before running <code>claude</code>, or pick{" "}
                <strong>3rd-party platform</strong> at the login prompt.
              </p>
              <p>
                Chosen for compliance inheritance. Read the trap below before you commit a class to
                it.
              </p>
            </Card>
          </Grid>

          <Callout variant="warn" title="Cloud providers do not give you the whole product">
            <p>
              From the admin setup docs:{" "}
              <em>
                &ldquo;Some Claude Code features require a claude.ai account. Claude Code on the
                web, Routines, Code Review, Remote Control, and the Chrome extension aren{"'"}t
                available through Console API keys or cloud-provider credentials alone.&rdquo;
              </em>{" "}
              Also unavailable on all three clouds: the admin analytics dashboard and
              server-managed settings. On Bedrock specifically you also lose web search. Fast mode,
              Advisor and Channels are unavailable on all three clouds.
            </p>
            <p>
              Teach this as a decision, not a footnote. Plenty of enterprises pick Bedrock for
              compliance and then discover they have lost the analytics they needed to justify the
              spend.
            </p>
          </Callout>

          <SubHeading id="auth-precedence">
            The precedence order, which is what actually causes support tickets
          </SubHeading>
          <Prose>
            <p>
              When more than one credential is present, Claude Code does not ask. It picks, in this
              order, and the person in front of you has no idea a decision was made.
            </p>
          </Prose>

          <PrecedenceStack
            title="Which credential wins"
            caption="A signed-in Claude apps gateway session sits outside this list entirely and outranks all of it. Everything else falls through in order."
            layers={[
              {
                label: "1. Cloud",
                path: "CLAUDE_CODE_USE_BEDROCK / _VERTEX / _FOUNDRY",
                note: "set, so provider credentials win",
              },
              {
                label: "2. Bearer",
                path: "ANTHROPIC_AUTH_TOKEN",
                note: "sent as Authorization: Bearer",
              },
              {
                label: "3. API key",
                path: "ANTHROPIC_API_KEY",
                note: "sent as X-Api-Key — the usual culprit",
              },
              {
                label: "4. Helper",
                path: "apiKeyHelper",
                note: "script output, for rotating vault credentials",
              },
              {
                label: "5. OAuth",
                path: "CLAUDE_CODE_OAUTH_TOKEN",
                note: "from claude setup-token, for CI",
              },
              {
                label: "6. Login",
                path: "/login",
                note: "subscription OAuth — the default for Pro/Max/Team/Enterprise",
              },
            ]}
          />

          <Callout variant="danger" title="The number one auth failure in a classroom">
            <p>
              From the docs, close to verbatim: if you have an active Claude subscription but also
              have <code>ANTHROPIC_API_KEY</code> set in your environment, the API key takes
              precedence once approved. This causes authentication failures when the key belongs to
              a disabled or expired organization.
            </p>
            <p>
              Developers who touched the API in 2024 have a stale key in a shell rc file and have
              forgotten it exists. Put this check in the pre-class email.
            </p>
          </Callout>

          <CodeBlock
            lang="bash"
            code={UNSET_KEY}
            tone="good"
            label="Pre-flight"
            caption="Then run /status inside the session and read the Login method line. That one line resolves most auth confusion in ten seconds."
          />

          <Prose>
            <p>
              Two more details worth knowing before you stand in front of anyone. Credentials are
              stored in the macOS Keychain on macOS, and in{" "}
              <code>~/.claude/.credentials.json</code> with mode <code>0600</code> on Linux. And if
              a student{"'"}s browser shows a login <em>code</em> instead of redirecting back, that
              is normal in WSL2, SSH sessions and containers, where the browser cannot reach the
              local callback server: paste the code at the{" "}
              <code>Paste code here if prompted</code> prompt. Press <Kbd>c</Kbd> to copy the login
              URL if the browser never opens at all.
            </p>
          </Prose>
        </Section>

        <Section id="first-run" title="The first run, keystroke by keystroke">
          <Prose>
            <p>
              There is one instruction that matters here and it is not about Claude Code:{" "}
              <strong>start from inside a real repository</strong>. Not the home directory, not a
              scratch folder.
            </p>
          </Prose>

          <CodeBlock lang="bash" code={FIRST_RUN} tone="good" label="Do this" />

          <Transcript
            title="claude"
            lines={[
              { kind: "cmd", text: "cd ~/code/checkout-service && claude" },
              { kind: "note", text: "First launch in this folder: the workspace trust prompt appears. Accept it." },
              { kind: "note", text: "Trust is keyed to the git repo root and written to disk — once per repo, not once per session." },
              { kind: "note", text: "Then the browser opens for login. Credentials are stored; you will not do this again." },
              { kind: "note", text: "The header shows version, current model and working directory." },
              { kind: "user", text: "what does this project do, and where is the main entry point?" },
              { kind: "tool", text: "Read(README.md)" },
              { kind: "tool", text: "Glob(**/*.ts)" },
              { kind: "claude", text: "It's a checkout service. Entry point is src/server.ts …" },
            ]}
            caption="Nothing here needs configuring first. That is the point — the pitch to a skeptical room is that install, log in, cd, ask is the whole setup."
          />

          <Callout variant="warn" title="Never start Claude Code in your home directory">
            <p>
              Workspace trust is keyed on the git repo root. Start in <code>$HOME</code> and trust
              becomes session-only and is never written to disk, so the prompt reappears at every
              launch and project allow rules never persist. Students read that as &ldquo;this tool
              is broken.&rdquo; It is one <code>cd</code>.
            </p>
            <p>
              Trust is also a real security boundary, not a nag. Project{" "}
              <code>permissions.allow</code> rules, <code>additionalDirectories</code>, project
              skills and committed MCP approvals all take effect only after you accept it. A cloned
              repository cannot approve its own servers.
            </p>
          </Callout>
        </Section>

        <Section id="ten-minutes" title="The first ten minutes: a script that proves it works">
          <Prose>
            <p>
              Four moves, in this order. Each one demonstrates a different capability, and the
              order is chosen so that the permission prompt lands after they already trust the
              thing a little. Have everyone run these on their <em>own</em> repository. Generic
              demo repos convert nobody.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="Prove it can read — 2 minutes">
              <PromptBox label="Prompt 1">
                <p>what does this project do, and where is the main entry point?</p>
              </PromptBox>
              <p>
                Read-only, no permission prompt, works on any repo. What they should notice is that
                nobody told Claude which files to read. Point at the <code>Read</code> and{" "}
                <code>Glob</code> lines scrolling past: that is the agent loop doing its own
                context gathering, and it is the entire difference from autocomplete.
              </p>
            </Step>

            <Step n={2} title="Prove @ beats pasting — 3 minutes">
              <PromptBox label="Prompt 2">
                <p>
                  @src/the-file-you-know-best.ts explain what this file is responsible for, and
                  name one thing that would surprise a new joiner
                </p>
              </PromptBox>
              <p>
                Type <code>@</code>, then <Kbd>Tab</Kbd> to autocomplete the path. This is the
                highest-value keystroke in the product and the one beginners skip: without it they
                paste two hundred lines into the prompt box for the rest of the day.
              </p>
              <p>
                The &ldquo;surprise a new joiner&rdquo; half is deliberate. It gives everyone a
                gradeable answer about code they personally know, which is how you convert the
                skeptic in the third row.
              </p>
            </Step>

            <Step n={3} title="Prove it can act, and meet the permission prompt — 3 minutes">
              <PromptBox label="Prompt 3">
                <p>run the test suite and tell me what is failing</p>
              </PromptBox>
              <p>
                Now a permission prompt appears, because running a command is not a read. This is
                the moment to teach <Kbd>Shift</Kbd>+<Kbd>Tab</Kbd>, which cycles permission modes,
                and to say out loud that <code>plan</code> mode proposes without editing. Do not go
                deeper than that here — <Link href="/foundations/permissions">permissions</Link>{" "}
                has its own hour.
              </p>
              <p>
                If the suite is slow, swap in something short from their repo: a linter, a type
                check, <code>git log --oneline -10</code>. The point is the prompt, not the output.
              </p>
            </Step>

            <Step n={4} title="Generate a CLAUDE.md — 2 minutes">
              <PromptBox label="Prompt 4">
                <p>/init</p>
              </PromptBox>
              <p>
                <code>/init</code> analyzes the codebase and writes a starting{" "}
                <code>CLAUDE.md</code> with build commands, test instructions and the conventions
                it discovered. If a <code>CLAUDE.md</code> already exists it suggests improvements
                rather than overwriting. It also picks up existing Cursor rules (
                <code>.cursor/rules/</code>, <code>.cursorrules</code>) and Copilot instructions (
                <code>.github/copilot-instructions.md</code>), which is a good line for teams
                migrating from another tool.
              </p>
              <p>
                Make everyone <em>read</em> the generated file. Most of it is derivable from the
                codebase and will be trimmed later; the value is that they now have a concrete
                artifact to argue about in the CLAUDE.md session.
              </p>
            </Step>
          </Steps>

          <Callout variant="class" title="Demo the interactive /init instead">
            <p>
              Setting <code>CLAUDE_CODE_NEW_INIT=1</code> switches <code>/init</code> to an
              interactive multi-phase flow: it asks which artifacts to set up, explores the
              codebase with a subagent, asks follow-up questions, and presents a reviewable
              proposal before writing anything. It demos considerably better than the one-shot
              version, and it plants the subagent idea early. Set it in your own environment before
              class and let the room use the default.
            </p>
          </Callout>

          <Checklist
            title="Project this. Everyone should now see:"
            items={[
              <>
                <code>claude --version</code> printing a number followed by{" "}
                <code>(Claude Code)</code>
              </>,
              <>
                <code>claude doctor</code> reporting no errors — not just &ldquo;it started&rdquo;
              </>,
              <>
                A session header showing the <strong>current model</strong> and the{" "}
                <strong>working directory of their own repo</strong>, not their home folder
              </>,
              <>
                <code>/status</code> showing the expected <strong>Login method</strong> — this is
                the line that settles auth arguments
              </>,
              <>
                A correct answer about their codebase that <em>they</em> can verify, from prompt 1
                or 2
              </>,
              <>
                One permission prompt they approved, and the knowledge that{" "}
                <Kbd>Shift</Kbd>+<Kbd>Tab</Kbd> cycles modes
              </>,
              <>
                A <code>CLAUDE.md</code> at the repo root that they have actually opened and read
              </>,
              <>
                Newline without submit working — <Kbd>Ctrl</Kbd>+<Kbd>J</Kbd> at minimum
              </>,
            ]}
          />
        </Section>

        <Section id="diagnose" title="/doctor, /status, /config and the failures you will actually see">
          <Prose>
            <p>
              Four commands cover almost every setup problem. Learn which one answers which
              question and you stop guessing.
            </p>
          </Prose>

          <Table
            head={["Command", "Where", "What it answers"]}
            rows={[
              [
                <>
                  <code>claude doctor</code>
                </>,
                <>Shell</>,
                <>
                  Is the install healthy, are the settings files valid, did the last update
                  succeed? Read-only, starts no session. Run this first
                </>,
              ],
              [
                <>
                  <code>/doctor</code>
                </>,
                <>In session</>,
                <>
                  A setup checkup from inside a session. As of v2.1.206 it also proposes trims for
                  a checked-in <code>CLAUDE.md</code>, cutting what Claude can derive from the
                  codebase and keeping the pitfalls and conventions
                </>,
              ],
              [
                <>
                  <code>/status</code>
                </>,
                <>In session</>,
                <>
                  Which credential am I on, and which settings files loaded? The{" "}
                  <code>Login method</code> and <code>Setting sources</code> lines
                </>,
              ],
              [
                <>
                  <code>/config</code>
                </>,
                <>In session</>,
                <>
                  Interactive settings: theme, auto-update channel, editor mode, diff tool when an
                  IDE is connected
                </>,
              ],
              [
                <>
                  <code>/login</code>, <code>/logout</code>
                </>,
                <>In session</>,
                <>Switch accounts or re-authenticate without restarting</>,
              ],
            ]}
            caption="claude doctor and /doctor are genuinely different commands. Teach both names in the same breath or someone will spend ten minutes typing one into the wrong place."
          />

          <SubHeading id="failure-table">The failures, ranked by how often you will see them</SubHeading>

          <Table
            head={["Symptom", "Cause", "Fix"]}
            rows={[
              [
                <>Auth fails despite an active subscription</>,
                <>
                  Stale <code>ANTHROPIC_API_KEY</code> in a shell rc, pointing at a dead org
                </>,
                <>
                  <code>unset ANTHROPIC_API_KEY</code>, then confirm with <code>/status</code>
                </>,
              ],
              [
                <>Trust prompt on every single launch</>,
                <>
                  Started in <code>$HOME</code>, so trust is session-only
                </>,
                <>
                  <code>cd</code> into the project first
                </>,
              ],
              [
                <>
                  <code>command not found: claude</code> in the VS Code terminal
                </>,
                <>The extension bundles a CLI for its panel only; it is not on PATH</>,
                <>Install the standalone CLI as well</>,
              ],
              [
                <>Login hangs after the browser sign-in</>,
                <>WSL2, SSH or a container — the browser cannot reach the local callback server</>,
                <>
                  Paste the login code at the <code>Paste code here if prompted</code> prompt
                </>,
              ],
              [
                <>No access at all, no useful error</>,
                <>Free claude.ai plan</>,
                <>Needs Pro, Max, Team, Enterprise, or Console</>,
              ],
              [
                <>
                  <code>EBADENGINE</code> during npm install
                </>,
                <>Node.js older than 22</>,
                <>Harmless, the binary is native. Upgrade Node anyway, or switch installers</>,
              ],
              [
                <>Sandboxing silently does nothing</>,
                <>Native Windows — the Bash sandbox does not run there</>,
                <>WSL2 or a container, and scope sandbox settings to macOS and Linux</>,
              ],
              [
                <>Search returns nothing sensible</>,
                <>Missing ripgrep, typically on Alpine or musl</>,
                <>
                  <code>apk add ripgrep</code> and set <code>USE_BUILTIN_RIPGREP</code> to{" "}
                  <code>&quot;0&quot;</code>
                </>,
              ],
            ]}
          />

          <CodeBlock
            lang="json"
            code={GIT_BASH}
            filename=".claude/settings.json"
            caption="Native Windows only, and only when Git for Windows is installed somewhere Claude Code cannot find. Without Git Bash, Claude Code runs shell commands through the PowerShell tool instead."
          />
        </Section>

        <Section id="terminal" title="Terminal ergonomics worth two minutes of class time">
          <Prose>
            <p>
              Claude Code works in any terminal with no configuration. But one thing genuinely
              annoys people on day one: pressing <Kbd>Enter</Kbd> to start a second line submits
              the message instead.
            </p>
            <p>
              <Kbd>Ctrl</Kbd>+<Kbd>J</Kbd> inserts a newline, and so does typing <code>\</code>{" "}
              then <Kbd>Enter</Kbd>. Both work in every terminal with no setup, which makes{" "}
              <Kbd>Ctrl</Kbd>+<Kbd>J</Kbd> the right thing to teach a mixed room.{" "}
              <Kbd>Shift</Kbd>+<Kbd>Enter</Kbd> is nicer but depends on the emulator.
            </p>
          </Prose>

          <Table
            head={["Terminal", "Shift+Enter for newline"]}
            rows={[
              [
                <>Ghostty, Kitty, iTerm2, WezTerm, Warp, Apple Terminal, Windows Terminal</>,
                <>Works with no setup</>,
              ],
              [
                <>VS Code, Cursor, Devin Desktop, Alacritty, Zed</>,
                <>
                  Run <code>/terminal-setup</code> once
                </>,
              ],
              [
                <>gnome-terminal, JetBrains IDEs (PyCharm, Android Studio, …)</>,
                <>
                  Not available — use <Kbd>Ctrl</Kbd>+<Kbd>J</Kbd> or <code>\</code> then{" "}
                  <Kbd>Enter</Kbd>
                </>,
              ],
            ]}
            caption="From the terminal configuration page. Run /terminal-setup in the host terminal, not inside tmux or screen — it needs to write to the host terminal's config file."
          />

          <Prose>
            <p>
              <code>/terminal-setup</code> writes the keybinding into the terminal{"'"}s own
              configuration. In VS Code, Cursor and Devin Desktop it also sets{" "}
              <code>terminal.integrated.gpuAcceleration</code> to <code>&quot;off&quot;</code> to
              stop garbled text in the integrated terminal. Existing bindings are left alone, so it
              is safe to run twice. On macOS it is also what enables Option-as-Meta, which is what
              makes <Kbd>Option</Kbd>-key shortcuts work at all.
            </p>
          </Prose>

          <SubHeading id="notifications">Notifications</SubHeading>
          <Prose>
            <p>
              Long tasks are the reason to care. By default Claude Code sends a desktop
              notification only in Ghostty, Kitty and iTerm2. Everywhere else, the terminal bell is
              one setting.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={`{
  "preferredNotifChannel": "terminal_bell"
}`}
            filename="~/.claude/settings.json"
          />

          <Prose>
            <p>
              For a custom sound or a real desktop notification in any terminal, use a{" "}
              <code>Notification</code> hook. Hooks run alongside the built-in notification rather
              than replacing it, which is why Warp and the VS Code integrated terminal can use one
              even though they do not get the native desktop alert.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={NOTIF_HOOK}
            filename="~/.claude/settings.json"
            caption="macOS example. This is the smallest useful hook there is, which makes it a good teaser for the hooks session — and a good demo of why hooks live in settings and not in a prompt."
          />

          <SubHeading id="tmux">tmux</SubHeading>
          <Prose>
            <p>
              Two things break under tmux by default: <Kbd>Shift</Kbd>+<Kbd>Enter</Kbd> submits
              instead of inserting a newline, and desktop notifications never reach the outer
              terminal. Three lines fix both.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={TMUX}
            filename="~/.tmux.conf"
            caption="Then run `tmux source-file ~/.tmux.conf`. allow-passthrough lets notifications through; the extended-keys lines let tmux tell Shift+Enter apart from Enter."
          />

          <Prose>
            <p>
              Two more that are worth mentioning once and never again: <code>/theme</code> picks a
              color scheme that matches the terminal, and setting <code>editorMode</code> to{" "}
              <code>&quot;vim&quot;</code> in settings gives Vim keybindings in the prompt. Enough
              of the room will care about the second one that saying it costs you nothing.
            </p>
          </Prose>
        </Section>

        <Section id="logistics" title="Pre-class logistics" kicker="THE PART THAT ACTUALLY DERAILS CLASSES">
          <Callout variant="class" title="Do these in the week before, not on the day">
            <ul>
              <li>
                <strong>Test the install command on one machine on the target network.</strong> The
                official pre-launch checklist calls this out for exactly one reason: it{" "}
                <em>&ldquo;catches proxy or firewall issues before everyone hits them at
                once.&rdquo;</em> One person failing at 9:05 is a support ticket. Twenty is a
                cancelled class.
              </li>
              <li>
                <strong>Confirm licences.</strong> The free claude.ai plan does not include Claude
                Code. Get a list of attendees, check every one has a Pro, Max, Team, Enterprise or
                Console seat, and chase the gaps. Do it a week out; seat provisioning goes through
                someone{"'"}s procurement queue.
              </li>
              <li>
                <strong>Ask about the npm registry.</strong> If your organization proxies npm
                through Artifactory or Nexus and the mirror does not carry the per-platform
                optional dependencies, the npm install completes but the binary is missing. The
                native installer sidesteps this entirely, which is another reason it is the
                default.
              </li>
              <li>
                <strong>Check the supported-countries list</strong> for anyone joining remotely
                from another region. This is a hard block with no workaround.
              </li>
              <li>
                <strong>Pick the repo policy.</strong> &ldquo;Bring a repo you know well plus one
                real, tedious, low-risk task&rdquo; belongs in the invite. The comms kit is blunt
                about why: <em>&ldquo;Generic examples don{"'"}t convert.&rdquo;</em>
              </li>
              <li>
                <strong>Create the support channel</strong> and name an owner for the first 48
                hours. Unanswered launch-day questions kill momentum faster than any technical
                problem.
              </li>
            </ul>
          </Callout>

          <SubHeading id="proxies">Proxies, TLS inspection, and the firewall allowlist</SubHeading>

          <CodeBlock
            lang="bash"
            code={PROXY}
            caption="Standard proxy variables are respected. SOCKS proxies are not supported. For NTLM or Kerberos, the docs point you at an LLM gateway rather than a proxy."
          />

          <Callout variant="tip" title="Put these in settings, not in a shell export">
            <p>
              Background agents run under a per-user supervisor process that outlives your shell
              and may have been started by a different terminal, or by the OS with no shell
              environment at all. A proxy variable exported in <code>.zshrc</code> reaches those
              sessions only by luck. Put the same variables in the <code>env</code> block of{" "}
              <code>~/.claude/settings.json</code> or managed settings, which is the only
              configuration that reaches every session on every machine.
            </p>
          </Callout>

          <CodeBlock
            lang="text"
            code={ALLOWLIST}
            copy={false}
            caption="Hand this list to whoever owns the firewall. Blocking code.claude.com only breaks in-product documentation lookups, so it is the one you can drop if someone insists on a minimal list."
          />

          <SubHeading id="rate-limits">Twenty people running builds at once</SubHeading>
          <Prose>
            <p>
              If your class runs on a Console or API organization rather than subscription seats,
              per-user rate limits matter, and the recommended allocation drops as the team grows.
            </p>
          </Prose>

          <Table
            head={["Team size", "TPM per user", "RPM per user"]}
            rows={[
              [<>1&ndash;5 users</>, <>200k&ndash;300k</>, <>5&ndash;7</>],
              [<>5&ndash;20 users</>, <>100k&ndash;150k</>, <>2.5&ndash;3.5</>],
              [<>20&ndash;50 users</>, <>50k&ndash;75k</>, <>1.25&ndash;1.75</>],
              [<>50&ndash;100 users</>, <>25k&ndash;35k</>, <>0.62&ndash;0.87</>],
              [<>100&ndash;500 users</>, <>15k&ndash;20k</>, <>0.37&ndash;0.47</>],
            ]}
            dense
            caption="Recommended rate limits per user, from the cost management docs."
          />

          <Callout variant="warn" title="This warning is literally about you">
            <p>
              The same docs note that{" "}
              <em>
                &ldquo;if you anticipate scenarios with unusually high concurrent usage (such as
                live training sessions with large groups), you may need higher TPM
                allocations per user.&rdquo;
              </em>
            </p>
            <p>
              Twenty people running <code>/init</code> against a monorepo at 9:05am is precisely
              that spike. Request a temporary bump before class day, or run the class on
              subscription seats where each person draws on their own allowance instead of a shared
              org limit.
            </p>
          </Callout>

          <Figure
            title="A workable class-day timeline"
            caption="If installs are not done before the room fills, the first hour is a helpdesk queue rather than a class. Everything in the left column belongs in an email a week earlier."
          >
            <div className="grid min-w-[560px] grid-cols-[1fr_1fr] gap-4">
              <div className="rounded-lg border border-line bg-surface p-4">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-faint">
                  A week before &middot; async
                </p>
                <ul className="mt-3 space-y-1.5 text-[12.5px] text-muted">
                  <li>&middot; install + <code>claude --version</code></li>
                  <li>&middot; <code>claude doctor</code> clean</li>
                  <li>&middot; logged in, <code>/status</code> checked</li>
                  <li>&middot; seats confirmed for every attendee</li>
                  <li>&middot; proxy tested on one machine</li>
                  <li>&middot; repo + one tedious task chosen</li>
                </ul>
              </div>
              <div className="rounded-lg border border-accent-border bg-accent-soft/50 p-4">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-accent">
                  First 20 minutes &middot; live
                </p>
                <ul className="mt-3 space-y-1.5 text-[12.5px] text-muted">
                  <li>&middot; 0&ndash;5: fix stragglers, project the checklist</li>
                  <li>&middot; 5&ndash;7: prompt 1, it reads their repo</li>
                  <li>&middot; 7&ndash;10: prompt 2, teach <code>@</code> + Tab</li>
                  <li>&middot; 10&ndash;13: prompt 3, permission prompt</li>
                  <li>&middot; 13&ndash;15: <code>/init</code>, read the output</li>
                  <li>&middot; 15&ndash;20: buffer, because there is always one</li>
                </ul>
              </div>
            </div>
          </Figure>
        </Section>

        <Section id="cost" title="Cost, in one paragraph">
          <Prose>
            <p>
              Enough for the setup conversation, and no more. Across enterprise deployments the
              documented average is around <strong>$13 per developer per active day</strong> and{" "}
              <strong>$150&ndash;250 per developer per month</strong>, with costs staying below $30
              per active day for 90% of users. That framing is API-metered; on Team and Enterprise
              seat plans, usage draws on a per-seat allowance instead, and the allowance is shared
              with Claude chat.
            </p>
            <p>
              The two levers worth naming on day one: <code>/clear</code> between unrelated tasks,
              because the whole conversation is resent with every message, and Sonnet as the
              default model with Opus reserved for genuinely hard reasoning. Both are free to
              adopt and both are habits, not settings.
            </p>
            <p>
              The full treatment — plan selection, seat maths, usage tracking, the analytics you do
              and do not get on each provider — lives in{" "}
              <Link href="/teaching/rollout">Rolling it out</Link>. Do not spend class time on it
              here; the room came to see the tool work.
            </p>
          </Prose>

          <Callout variant="note" title="Where to go next">
            <p>
              Once everyone is running, the next question is what to configure and in what order.
              That is <Link href="/foundations/choosing">Which primitive do I use?</Link>, which
              owns the comparison of CLAUDE.md, skills, commands, hooks, subagents and MCP. Resist
              the urge to answer it during setup.
            </p>
          </Callout>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            Decide the install path and the auth method before the invite goes out. Native
            installer plus subscription login is the default; every deviation costs class time.
          </>,
          <>
            The free claude.ai plan does not include Claude Code. Confirm every attendee has a Pro,
            Max, Team, Enterprise, or Console seat a week ahead.
          </>,
          <>
            A stale <code>ANTHROPIC_API_KEY</code> outranks an active subscription. It is the
            number one auth failure; <code>unset</code> it and confirm with <code>/status</code>.
          </>,
          <>
            <code>claude doctor</code> runs in the shell, <code>/doctor</code> runs in a session,
            and they are different commands. Teach both names together.
          </>,
          <>
            Always <code>cd</code> into a real repo first. Starting in <code>$HOME</code> makes
            workspace trust session-only, so the prompt returns every launch and project rules
            never apply.
          </>,
          <>
            Four prompts prove the tool on their own code: read it, <code>@</code>-reference a
            file, run something that triggers a permission prompt, then <code>/init</code>.
          </>,
          <>
            A room of twenty on a Console org is exactly the concurrency spike the rate-limit
            guidance warns about. Ask for headroom, or use subscription seats.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Advanced setup",
            href: "https://code.claude.com/docs/en/setup",
            note: "system requirements, every install command, release channels, minimumVersion, uninstall, binary verification",
          },
          {
            title: "Claude Code docs — Quickstart",
            href: "https://code.claude.com/docs/en/quickstart",
            note: "first run, first prompts, essential shell and session commands",
          },
          {
            title: "Claude Code docs — Authentication",
            href: "https://code.claude.com/docs/en/authentication",
            note: "account types, the credential precedence order, credential storage, the ANTHROPIC_API_KEY conflict",
          },
          {
            title: "Claude Code docs — Configure your terminal",
            href: "https://code.claude.com/docs/en/terminal-config",
            note: "the Shift+Enter support table, /terminal-setup, preferredNotifChannel, the tmux lines, Vim mode",
          },
          {
            title: "Claude Code docs — Enterprise network configuration",
            href: "https://code.claude.com/docs/en/network-config",
            note: "proxy variables, NODE_EXTRA_CA_CERTS, and the full firewall allowlist",
          },
          {
            title: "Claude Code docs — Manage costs",
            href: "https://code.claude.com/docs/en/costs",
            note: "the per-developer cost figures, cost drivers, and the per-user rate limit table",
          },
          {
            title: "Claude Code docs — Feature availability",
            href: "https://code.claude.com/docs/en/feature-availability",
            note: "which surfaces and features each plan actually includes",
          },
          {
            title: "Claude Code docs — Admin setup",
            href: "https://code.claude.com/docs/en/admin-setup",
            note: "the features you lose when deploying through Bedrock, Google Cloud's Agent Platform or Microsoft Foundry",
          },
          {
            title: "Claude Code docs — JetBrains IDEs",
            href: "https://code.claude.com/docs/en/jetbrains",
            note: "plugin install, why the CLI must be installed separately, shortcuts, WSL2 networking fixes",
          },
          {
            title: "Claude Code docs — VS Code",
            href: "https://code.claude.com/docs/en/vs-code",
            note: "extension install, version floor, and the bundled-CLI-is-not-on-PATH behavior",
          },
          {
            title: "Claude Code docs — Settings",
            href: "https://code.claude.com/docs/en/settings",
            note: "autoUpdatesChannel, minimumVersion, preferredNotifChannel, editorMode, env block",
          },
          {
            title: "Claude Code docs — Memory",
            href: "https://code.claude.com/docs/en/memory",
            note: "what /init generates, and the /doctor CLAUDE.md trimming behavior",
          },
          {
            title: "Claude Code docs — Communications kit",
            href: "https://code.claude.com/docs/en/communications-kit",
            note: "the pre-launch checklist and the starter prompt templates",
          },
          {
            title: "Claude Code docs — Troubleshoot installation and login",
            href: "https://code.claude.com/docs/en/troubleshoot-install",
            note: "curl failures, npm permission errors, conflicting installations",
          },
        ]}
      />

      <PageNav href="/foundations/setup" />
    </>
  );
}
