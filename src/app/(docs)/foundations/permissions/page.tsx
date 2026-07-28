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
  Kbd,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { PrecedenceStack } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Permissions & safety",
  description:
    "Permission modes, allow/ask/deny rule syntax, settings precedence, the honest case for --dangerously-skip-permissions, and prompt injection as a real threat model.",
};

const BASH_RULES = `{
  "permissions": {
    "allow": [
      "Bash(npm run *)",
      "Bash(git commit *)",
      "Bash(git * main)",
      "Bash(* --version)",
      "Bash(* --help *)"
    ],
    "deny": [
      "Bash(git push *)"
    ]
  }
}`;

const BASH_GOTCHAS = `# Rule: Bash(npm test *)

npm test -- --watch        # allowed
timeout 30 npm test        # allowed  -- timeout is a stripped wrapper
NODE_ENV=test npm test     # allowed  -- known-safe env assignment
npm test && curl evil.sh   # NOT allowed -- every subcommand must match on its own

# Rule: Bash(devbox run *)   <-- never write this rule

devbox run npm test        # allowed
devbox run rm -rf .        # ALSO allowed. devbox, npx, mise exec, direnv exec and
                           # docker exec are NOT stripped wrappers, so the rule
                           # matches whatever follows the runner.

# The space before the star is a word boundary

Bash(ls *)   matches "ls -la"   but not "lsof"
Bash(ls*)    matches "ls -la"   and     "lsof"
Bash(ls:*)   is the same rule as Bash(ls *)  -- ":*" is only read at the end`;

const PATH_RULES = `{
  "permissions": {
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Read(./secrets/**)",
      "Read(~/.ssh/**)",
      "Read(~/.aws/**)",
      "Edit(//etc/**)"
    ],
    "ask": [
      "Edit(/db/migrations/**)"
    ],
    "allow": [
      "Read(~/.zshrc)"
    ]
  }
}`;

const NETWORK_RULES = `{
  "permissions": {
    "deny": [
      "Bash(curl *)",
      "Bash(wget *)"
    ],
    "allow": [
      "WebFetch(domain:docs.rs)",
      "WebFetch(domain:*.github.com)"
    ]
  }
}`;

const MCP_RULES = `{
  "permissions": {
    "allow": [
      "mcp__sentry__get_issue",
      "mcp__github__get_*"
    ],
    "deny": [
      "mcp__puppeteer",
      "Agent(Explore)",
      "Bash(run_in_background:true)"
    ]
  }
}`;

const STARTER = `{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",

  "permissions": {
    "defaultMode": "default",

    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Read(./secrets/**)",
      "Read(~/.ssh/**)",
      "Read(~/.aws/**)",
      "Read(~/.config/gcloud/**)",
      "Edit(/.github/workflows/**)",
      "Edit(/infra/**)",
      "Bash(curl *)",
      "Bash(wget *)",
      "Bash(git push --force *)"
    ],

    "ask": [
      "Bash(git push *)",
      "Bash(gh pr merge *)",
      "Bash(terraform apply *)",
      "Edit(/db/migrations/**)"
    ],

    "allow": [
      "Bash(npm ci)",
      "Bash(npm run *)",
      "Bash(npx tsc --noEmit)",
      "Bash(git add *)",
      "Bash(git commit *)",
      "Bash(git diff *)",
      "Bash(git log *)",
      "Bash(git status *)",
      "WebFetch(domain:*.github.com)"
    ]
  },

  "env": {
    "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC": "1"
  },

  "cleanupPeriodDays": 7
}`;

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

  "allowManagedPermissionRulesOnly": true,
  "disableSideloadFlags": true,
  "strictKnownMarketplaces": [],

  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false
  }
}`;

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Foundations"
        title="Permissions & safety"
        minutes={18}
        accent="context"
        tags={["settings.json", "deny rules", "prompt injection"]}
        lede={
          <>
            Every tool call Claude Code makes passes through a gate you configure. This page is the
            gate: the six modes, the exact rule syntax for each tool, the precedence chain from your
            home directory up to enterprise policy, and an honest read on the flag everyone
            eventually types.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="how-it-decides" title="What actually gates a tool call">
          <Prose>
            <p>
              Start with the single most useful sentence in the docs:{" "}
              <strong>permission rules are enforced by Claude Code, not by the model.</strong>{" "}
              Instructions in your prompt or CLAUDE.md shape what Claude <em>tries</em> to do. They
              have no effect on what the harness <em>allows</em>. If you have been writing
              &ldquo;never run migrations&rdquo; into CLAUDE.md and wondering why it works four times
              out of five, this is why. The fix is a rule, not a better sentence.
            </p>
            <p>
              The gate itself is a small, fixed pipeline. Knowing the order explains most of the
              behavior that surprises people:
            </p>
            <ol>
              <li>
                A <code>PreToolUse</code> hook runs first. If it exits with code 2 the call stops
                before permission rules are even evaluated, so a blocking hook beats an allow rule.
              </li>
              <li>
                <strong>Deny</strong> rules are checked, then <strong>ask</strong>, then{" "}
                <strong>allow</strong>. First match in that order wins. Specificity does not change
                the order.
              </li>
              <li>
                If nothing matched, the current <strong>permission mode</strong> decides: prompt you,
                auto-approve, route to the auto-mode classifier, or auto-deny.
              </li>
            </ol>
            <p>
              A hook that returns <code>&quot;allow&quot;</code> does <em>not</em> get to skip step
              two. Deny and ask rules are still evaluated, which is what makes a managed deny rule an
              actual boundary rather than a suggestion.
            </p>
          </Prose>

          <Table
            head={["Tool type", "Example", "Approval required", "How long an approval lasts"]}
            rows={[
              [
                <>Read-only</>,
                <>
                  <code>Read</code>, <code>Grep</code>
                </>,
                <>
                  No, inside the working directory and any additional directories
                </>,
                <>N/A</>,
              ],
              [
                <>Bash commands</>,
                <>Shell execution</>,
                <>
                  Yes, except a built-in read-only set (<code>ls</code>, <code>cat</code>,{" "}
                  <code>grep</code>, <code>wc</code>, <code>cd</code>, read-only <code>git</code>{" "}
                  forms and friends)
                </>,
                <>Permanently, per repository and command</>,
              ],
              [
                <>File modification</>,
                <>
                  <code>Edit</code>, <code>Write</code>
                </>,
                <>Yes</>,
                <>Until the session ends</>,
              ],
            ]}
            caption="The read-only Bash set is not configurable. To force a prompt for one of those commands, add an ask or deny rule for it."
          />

          <Prose>
            <p>
              When you pick &ldquo;Yes, don&rsquo;t ask again&rdquo; on a Bash prompt, the rule is
              written to <code>.claude/settings.local.json</code> at the root of the git repository,
              so it applies to sessions started in subdirectories and worktrees too. File-edit
              approvals are not written to disk at all — they expire with the session. That asymmetry
              is deliberate and worth teaching: your allowlist grows quietly over weeks, and nobody
              ever reads it back.
            </p>
            <p>
              On any Bash or PowerShell prompt, press <Kbd>Ctrl</Kbd>+<Kbd>E</Kbd> for an
              explanation of what the command does and what could go wrong, labeled Low, Med or High
              risk. The explanation is generated only when you ask for it, and showing it does not
              run the command.
            </p>
          </Prose>

          <Callout variant="key" title="The one-line version">
            <p>
              Hooks can veto. Deny beats ask beats allow. Mode decides the leftovers. Everything else
              on this page is detail.
            </p>
          </Callout>
        </Section>

        <Section id="modes" title="The six permission modes">
          <Prose>
            <p>
              Modes control what happens when no rule matched. Cycle them mid-session with{" "}
              <Kbd>Shift</Kbd>+<Kbd>Tab</Kbd>, set a starting mode with{" "}
              <code>--permission-mode</code>, or set the durable default with{" "}
              <code>permissions.defaultMode</code> in any settings file.
            </p>
          </Prose>

          <Table
            head={["Mode", "What runs without asking", "Reach for it when"]}
            rows={[
              [
                <>
                  <code>default</code>
                </>,
                <>Reads only. Prompts on first use of each tool.</>,
                <>
                  Always, to start. Labeled <strong>Manual</strong> in the UI; <code>manual</code> is
                  an accepted alias.
                </>,
              ],
              [
                <>
                  <code>acceptEdits</code>
                </>,
                <>
                  Reads, file edits, and common filesystem commands &mdash; <code>mkdir</code>,{" "}
                  <code>touch</code>, <code>rm</code>, <code>rmdir</code>, <code>mv</code>,{" "}
                  <code>cp</code> and <code>sed</code> &mdash; inside the working directory or
                  additional directories.
                </>,
                <>You are watching the diff scroll by and reviewing as you go.</>,
              ],
              [
                <>
                  <code>plan</code>
                </>,
                <>Reads and read-only shell commands. No source edits.</>,
                <>
                  Exploring an unfamiliar codebase, or you want a plan before any keystroke lands.
                </>,
              ],
              [
                <>
                  <code>auto</code>
                </>,
                <>
                  Most things — a separate classifier model reviews each action first and blocks
                  anything that escalates beyond your request, touches unrecognized infrastructure,
                  or looks driven by hostile content Claude read.
                </>,
                <>
                  You want long autonomous stretches with a safety net. Note the classifier costs
                  tokens and adds a round trip.
                </>,
              ],
              [
                <>
                  <code>dontAsk</code>
                </>,
                <>
                  Only what your <code>allow</code> rules, the read-only Bash set, or a{" "}
                  <code>PreToolUse</code> hook approve. Everything else is auto-denied.
                </>,
                <>
                  CI and scripts. The session never waits for input, so it never hangs on a prompt
                  nobody will answer.
                </>,
              ],
              [
                <>
                  <code>bypassPermissions</code>
                </>,
                <>
                  Everything, including writes to protected paths like <code>.git</code> and{" "}
                  <code>.claude</code>.
                </>,
                <>
                  Containers and VMs only. See{" "}
                  <a href="#yolo">the honest section</a> below.
                </>,
              ],
            ]}
          />

          <Prose>
            <p>
              Two mode notes that cause support tickets. <code>dontAsk</code> never appears in the{" "}
              <Kbd>Shift</Kbd>+<Kbd>Tab</Kbd> cycle — you have to pass{" "}
              <code>--permission-mode dontAsk</code>. And you cannot enter{" "}
              <code>bypassPermissions</code> from a session that did not start with it enabled; it is
              a launch-time decision, by design.
            </p>
            <p>
              Auto mode&rsquo;s classifier is the interesting one for a security conversation. It
              reads user messages, tool calls, and your CLAUDE.md — but <strong>tool results are
              stripped</strong>, so a hostile file or web page cannot talk to the classifier
              directly. If it blocks three actions in a row or twenty in a session, auto mode pauses
              and Claude Code goes back to prompting you.
            </p>
          </Prose>

          <Callout variant="warn" title="A boundary you state in chat is not a rule">
            <p>
              Telling Claude &ldquo;don&rsquo;t push until I review&rdquo; does bind the auto-mode
              classifier — but the classifier re-reads that boundary from the transcript on every
              check. Compaction can delete the message that stated it, and the boundary goes with
              it. For a guarantee that survives compaction, write a <code>deny</code> or{" "}
              <code>ask</code> rule.
            </p>
          </Callout>
        </Section>

        <Section id="syntax" title="Rule syntax, tool by tool" kicker="GET THIS EXACTLY RIGHT">
          <Prose>
            <p>
              Every rule is <code>Tool</code> or <code>Tool(specifier)</code>. A bare tool name
              matches every use of it. The specifier syntax is <em>different for each tool family</em>,
              which is the single biggest source of rules that silently never match.
            </p>
          </Prose>

          <SubHeading id="syntax-bash">Bash: prefix globs, and why they are not a boundary</SubHeading>
          <Prose>
            <p>
              Bash rules are glob patterns over the command string. <code>*</code> can appear
              anywhere and matches any run of characters including spaces, so one wildcard spans
              multiple arguments.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={BASH_RULES}
            filename=".claude/settings.json"
            caption="Bash(git * main) matches git checkout main and git log --oneline main. One star, many arguments."
          />

          <Prose>
            <p>
              Claude Code does more than string matching here, and the details decide whether your
              rule is worth anything. It parses shell operators (<code>&amp;&amp;</code>,{" "}
              <code>||</code>, <code>;</code>, <code>|</code>, <code>|&amp;</code>, <code>&amp;</code>
              , newlines) and requires every subcommand to match a rule independently. It strips a
              fixed, non-configurable set of wrappers — <code>timeout</code>, <code>time</code>,{" "}
              <code>nice</code>, <code>nohup</code>, <code>stdbuf</code>, <code>command</code>,{" "}
              <code>builtin</code>, zsh&rsquo;s <code>noglob</code>, and flag-free{" "}
              <code>xargs</code> — so <code>Bash(npm test *)</code> also covers{" "}
              <code>timeout 30 npm test</code>.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={BASH_GOTCHAS}
            copy={false}
            label="Read this twice"
            caption="Environment runners are the trap. devbox, npx, mise and docker exec run their arguments as a command, and Claude Code does not strip them."
          />

          <Callout variant="danger" title="Bash rules are prefix matching, not a security boundary">
            <p>
              A rule that tries to constrain <em>arguments</em> is fragile in ways an attacker or a
              confused model will find. The docs are blunt about it:{" "}
              <code>Bash(curl http://github.com/ *)</code> does not match{" "}
              <code>curl -X GET http://github.com/...</code>, or <code>https://</code>, or a{" "}
              <code>-L</code> redirect through a shortener, or{" "}
              <code>URL=http://github.com &amp;&amp; curl $URL</code>, or two spaces instead of one.
            </p>
            <p>
              Treat Bash allow rules as <strong>ergonomics</strong> — they stop the prompt fatigue
              that makes people click through everything. Treat Bash deny rules as{" "}
              <strong>guardrails against model error</strong>, not against a determined shell
              command. For an actual boundary you need the OS: enable{" "}
              <a href="https://code.claude.com/docs/en/sandboxing" target="_blank" rel="noreferrer">
                sandboxing
              </a>
              , which enforces filesystem and network limits on the running process regardless of
              what the command string looked like.
            </p>
          </Callout>

          <SubHeading id="syntax-paths">Read and Edit: gitignore syntax with four anchors</SubHeading>
          <Prose>
            <p>
              Path rules use gitignore pattern syntax, and the leading characters decide where the
              pattern is anchored. Getting this wrong is the most common way a deny rule quietly
              protects nothing.
            </p>
          </Prose>

          <Table
            head={["Pattern", "Anchored at", "Example"]}
            rows={[
              [
                <>
                  <code>{"//path"}</code>
                </>,
                <>Filesystem root — the true absolute form</>,
                <>
                  <code>Read(//Users/alice/secrets/**)</code>
                </>,
              ],
              [
                <>
                  <code>~/path</code>
                </>,
                <>Your home directory</>,
                <>
                  <code>Read(~/.ssh/**)</code>
                </>,
              ],
              [
                <>
                  <code>/path</code>
                </>,
                <>
                  The <strong>settings source</strong>, not the filesystem root
                </>,
                <>
                  <code>Edit(/src/**/*.ts)</code> in project settings means{" "}
                  <code>&lt;repo&gt;/src/**/*.ts</code>
                </>,
              ],
              [
                <>
                  <code>path</code> or <code>./path</code>
                </>,
                <>The current directory</>,
                <>
                  <code>Read(*.env)</code>
                </>,
              ],
            ]}
            dense
            caption="A single leading slash is the trap. /Users/alice/file is not an absolute path — it resolves under the settings source. Use // for absolute."
          />

          <CodeBlock
            lang="json"
            code={PATH_RULES}
            filename=".claude/settings.json"
            tone="good"
            label="Secrets deny"
            caption="A bare filename follows gitignore semantics and matches at any depth: Read(.env) and Read(**/.env) are the same rule."
          />

          <Prose>
            <p>Three more path rules that will bite you if nobody tells you:</p>
            <ul>
              <li>
                <strong>Depth differs by rule type for single-segment patterns.</strong>{" "}
                <code>Edit(src/**)</code> as an <em>allow</em> rule matches only{" "}
                <code>&lt;cwd&gt;/src</code>. The same pattern as a <em>deny</em> or <em>ask</em>{" "}
                rule matches a <code>src</code> directory at any depth, including{" "}
                <code>vendor/pkg/src/</code>. That asymmetry is the safe default in both directions.
              </li>
              <li>
                <strong>
                  <code>Write(path)</code>, <code>NotebookEdit(path)</code> and{" "}
                  <code>Glob(path)</code> rules are accepted but never matched.
                </strong>{" "}
                Claude Code prints a startup warning for each one. Use <code>Edit(...)</code>, which
                covers all file-editing tools, and <code>Read(...)</code>, which covers Grep and
                Glob.
              </li>
              <li>
                <strong>Symlinks are checked twice</strong> — the link path and its target. An allow
                rule needs both to match, so a symlink out of an allowed directory still prompts. A
                deny rule fires if <em>either</em> matches, so a link pointing at a denied file is
                itself denied.
              </li>
            </ul>
          </Prose>

          <Callout variant="warn" title="Read and Edit deny rules do not stop subprocesses">
            <p>
              They apply to Claude&rsquo;s built-in file tools and to file commands Claude Code
              recognizes in Bash, such as <code>cat</code>, <code>head</code>, <code>tail</code> and{" "}
              <code>sed</code>. They do <strong>not</strong> apply to a Python or Node script that
              opens the file itself. <code>Read(./.env)</code> in <code>deny</code> is a real control
              against Claude reading your secrets; it is not a control against a test suite that
              loads them. OS-level enforcement means the sandbox.
            </p>
          </Callout>

          <SubHeading id="syntax-web">WebFetch and MCP</SubHeading>
          <Prose>
            <p>
              WebFetch rules match the <em>hostname</em>, with a <code>domain:</code> prefix.{" "}
              <code>WebFetch(domain:*.example.com)</code> matches any subdomain at any depth but{" "}
              <strong>not</strong> <code>example.com</code> itself. In any position other than a
              leading <code>*.</code>, the wildcard only matches between two dots — so{" "}
              <code>WebFetch(domain:example.*)</code> matches <code>example.org</code> but not{" "}
              <code>example.evil.com</code>, which is exactly the domain an attacker would register.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={NETWORK_RULES}
            filename=".claude/settings.json"
            caption="Denying the Bash network tools is what makes the WebFetch allowlist mean anything. WebFetch rules alone do not prevent network access — if Bash is allowed, curl reaches any URL."
          />

          <Prose>
            <p>
              MCP rules name the server, optionally a tool: <code>mcp__puppeteer</code>,{" "}
              <code>mcp__puppeteer__*</code>, <code>mcp__puppeteer__puppeteer_navigate</code>. Deny
              and ask rules also accept globs in the tool-name position, so{" "}
              <code>&quot;mcp__*&quot;</code> in <code>deny</code> removes every MCP tool. Allow rules
              are stricter on purpose: a glob is only honored after a literal{" "}
              <code>mcp__&lt;server&gt;__</code> prefix, and an unanchored allow glob like{" "}
              <code>&quot;*&quot;</code> is skipped with a warning rather than auto-approving your
              whole toolbox.
            </p>
            <p>
              Two more specifier families worth knowing. <code>Agent(Explore)</code> controls which
              subagents Claude may launch. And deny/ask rules can match any scalar input parameter
              with <code>Tool(param:value)</code> — <code>Agent(model:opus)</code>,{" "}
              <code>Bash(run_in_background:true)</code>. That last form does not work for fields the
              tool already canonicalizes: <code>Bash(command:rm *)</code> would be bypassable by a
              compound command, so Claude Code ignores it and warns at startup.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={MCP_RULES}
            filename=".claude/settings.json"
            caption="mcp__puppeteer as a bare deny removes the whole server's tools from Claude's context — it never sees them, so it never proposes them."
          />
        </Section>

        <Section id="deny" title="deny is the rule type that earns its keep">
          <Prose>
            <p>
              Most teams spend their first week writing <code>allow</code> rules, because prompts are
              annoying and allow rules make them stop. That is the ergonomics problem, and it is
              worth solving. But allow rules are not what a security reviewer should be reading.
            </p>
            <p>Three properties make deny the load-bearing rule type:</p>
            <ul>
              <li>
                <strong>Deny wins across every scope.</strong> If a tool is denied at any level, no
                other level can allow it. A managed deny cannot be overridden by{" "}
                <code>--allowedTools</code>. A <em>user</em>-level deny blocks a <em>project</em>
                -level allow, because deny rules from all scopes are evaluated before any allow rule.
              </li>
              <li>
                <strong>Deny rules skip the workspace-trust gate.</strong> A project&rsquo;s{" "}
                <code>allow</code> rules and <code>additionalDirectories</code> only take effect
                after you accept the trust dialog for that folder, because they grant capability.
                Deny and ask rules only restrict, so they apply immediately — including in a
                repository you just cloned and have not vetted.
              </li>
              <li>
                <strong>A bare tool name in deny removes the tool from Claude&rsquo;s context.</strong>{" "}
                It never sees the tool, so it never proposes it and never argues. A scoped rule like{" "}
                <code>Bash(rm *)</code> leaves the tool visible and blocks matching calls.{" "}
                <code>EndConversation</code> is the one exception — a deny rule cannot remove it
                while any other tool remains.
              </li>
            </ul>
          </Prose>

          <Callout variant="warn" title="A deny rule cannot carry an exception">
            <p>
              Because evaluation order is deny, then ask, then allow — and specificity does not
              change the order — a broad <code>Bash(aws *)</code> deny blocks{" "}
              <code>Bash(aws s3 ls)</code> even if you also allowed it. The same applies between ask
              and allow: a matching ask rule prompts even when a narrower allow rule exists.
            </p>
            <p>
              If you need &ldquo;block everything except these three,&rdquo; you cannot express it in
              deny rules. Either enumerate the allowlist and use <code>dontAsk</code> mode, or put{" "}
              <code>&quot;Bash&quot;</code> in allow and reject the specific cases from a{" "}
              <code>PreToolUse</code> hook, which stops the call before rules are evaluated.
            </p>
          </Callout>

          <SubHeading id="permissions-cmd">/permissions and additionalDirectories</SubHeading>
          <Prose>
            <p>
              <code>/permissions</code> lists every active rule <em>and the settings file each one
              came from</em>. That second column is the point. In any repository that has been in use
              for a few months, you will find rules in{" "}
              <code>.claude/settings.local.json</code> that somebody accepted through a prompt eight
              weeks ago and forgot. Auditing it takes thirty seconds and belongs in your onboarding
              checklist.
            </p>
            <p>
              By default Claude reads and writes only under the directory you launched it from.
              Extend that three ways, and know that they are not equivalent:
            </p>
          </Prose>

          <Table
            head={["Mechanism", "Scope", "What it loads"]}
            rows={[
              [
                <>
                  <code>--add-dir ../lib</code>
                </>,
                <>This session</>,
                <>
                  File access, plus skills from <code>.claude/skills/</code>, subagents from{" "}
                  <code>.claude/agents/</code>, and the <code>enabledPlugins</code> /{" "}
                  <code>extraKnownMarketplaces</code> settings keys
                </>,
              ],
              [
                <>
                  <code>/add-dir</code>
                </>,
                <>Rest of this session</>,
                <>Same as the flag</>,
              ],
              [
                <>
                  <code>permissions.additionalDirectories</code>
                </>,
                <>Persistent, merges across scopes</>,
                <>
                  <strong>File access only.</strong> No skills, no agents, no settings
                </>,
              ],
            ]}
            caption="Adding a directory is not the same as adding a configuration root. This catches every monorepo team once."
          />

          <Callout variant="note" title="Which primitive should hold the rule?">
            <p>
              A declarative <code>deny</code> entry beats a hook whenever the condition is static.
              Reach for a <code>PreToolUse</code> hook when the answer is conditional — blocked
              during a release freeze, allowed otherwise — because that is logic, and logic wants
              code. The full decision rule is on{" "}
              <Link href="/foundations/choosing">Which primitive do I use?</Link>
            </p>
          </Callout>
        </Section>

        <Section id="precedence" title="Where the rules come from">
          <Prose>
            <p>
              Five layers, and the order is not what you would guess: command-line flags sit{" "}
              <em>below</em> managed policy, and local settings sit <em>above</em> the committed
              project file.
            </p>
          </Prose>

          <PrecedenceStack
            title="settings.json precedence — highest wins"
            caption="Scalar settings like model use the highest-precedence value. Permission arrays are different: allow, ask and deny merge across every scope, so a developer can extend the team's lists but never shrink them."
            layers={[
              {
                label: "Managed",
                path: "managed-settings.json",
                note: "IT policy — not even CLI flags override it",
              },
              {
                label: "CLI flags",
                path: "--permission-mode, --settings",
                note: "temporary session overrides",
              },
              {
                label: "Local",
                path: ".claude/settings.local.json",
                note: "yours, at the git repo root, gitignored",
              },
              {
                label: "Project",
                path: ".claude/settings.json",
                note: "committed — the team's shared baseline",
              },
              {
                label: "User",
                path: "~/.claude/settings.json",
                note: "you, across every project",
              },
            ]}
          />

          <Prose>
            <p>
              The merging rule is the part worth memorizing.{" "}
              <strong>
                Permission arrays merge; scalars override.
              </strong>{" "}
              A developer can add to <code>deny</code> but cannot delete an entry your managed policy
              put there. Two settings behave differently and replace rather than merge:{" "}
              <code>fallbackModel</code> and <code>availableModels</code>.
            </p>
          </Prose>

          <SubHeading id="managed-paths">Enterprise managed settings, per OS</SubHeading>
          <Table
            head={["Delivery", "Location", "Notes"]}
            rows={[
              [
                <>Server-managed</>,
                <>claude.ai admin console, or a self-hosted Claude apps gateway</>,
                <>
                  Highest priority. Reaches devices at authentication and refreshes hourly. Team or
                  Enterprise plan required.
                </>,
              ],
              [
                <>macOS (MDM)</>,
                <>
                  <code>com.anthropic.claudecode</code> managed preferences domain
                </>,
                <>Requires admin to write, so it resists tampering.</>,
              ],
              [
                <>Windows (policy)</>,
                <>
                  <code>HKLM\SOFTWARE\Policies\ClaudeCode</code>
                </>,
                <>
                  JSON in a <code>Settings</code> value. <code>HKCU\...</code> also works but is
                  writable without elevation — a convenience default, not an enforcement channel.
                </>,
              ],
              [
                <>macOS (file)</>,
                <>
                  <code>/Library/Application Support/ClaudeCode/managed-settings.json</code>
                </>,
                <>
                  Plus a <code>managed-settings.d/</code> drop-in directory, merged alphabetically.
                </>,
              ],
              [
                <>Linux and WSL (file)</>,
                <>
                  <code>/etc/claude-code/managed-settings.json</code>
                </>,
                <>
                  WSL reads only this by default. Set <code>wslInheritsWindowsSettings</code> to
                  extend Windows policy into WSL.
                </>,
              ],
              [
                <>Windows (file)</>,
                <>
                  <code>C:\Program Files\ClaudeCode\managed-settings.json</code>
                </>,
                <>Same directory also holds managed-mcp.json and a managed CLAUDE.md.</>,
              ],
            ]}
            caption="These mechanisms do not merge with each other. Claude Code applies the first one that returns a non-empty configuration."
          />

          <Prose>
            <p>
              Verify policy actually landed rather than assuming it did. Have a developer run{" "}
              <code>/status</code>: the <strong>Setting sources</strong> line names each loaded
              source, and shows <code>Enterprise managed settings</code> followed by{" "}
              <code>(remote)</code>, <code>(plist)</code>, <code>(HKLM)</code>, <code>(HKCU)</code>{" "}
              or <code>(file)</code>. Make that a graded step in your rollout, not a footnote.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={MANAGED}
            filename="/etc/claude-code/managed-settings.json"
            tone="good"
            label="Enterprise lockdown"
            caption="Adapted from Anthropic's own settings-strict.json and settings-bash-sandbox.json templates. failIfUnavailable is the one people miss: without it a missing sandbox dependency degrades to a warning plus unsandboxed execution, so the sandbox stops being a gate."
          />

          <Callout variant="warn" title="Two footguns in that file">
            <p>
              <code>allowManagedPermissionRulesOnly: true</code> means project and user{" "}
              <code>allow</code>/<code>ask</code>/<code>deny</code> rules stop applying entirely. If
              you also ship a starter <code>.claude/settings.json</code> to teams, you have just
              turned it off. Pick one.
            </p>
            <p>
              And <code>disableSideloadFlags</code> is not optional if you care about{" "}
              <code>strictKnownMarketplaces</code>. Without it a developer can bypass the marketplace
              allowlist for a single run with <code>--plugin-dir</code>, <code>--plugin-url</code>,{" "}
              <code>--agents</code> or <code>--mcp-config</code>. A marketplace allowlist without
              that flag is not an enforcement boundary.
            </p>
          </Callout>
        </Section>

        <Section id="yolo" title="--dangerously-skip-permissions, honestly">
          <Prose>
            <p>
              The flag is an alias for <code>--permission-mode bypassPermissions</code>. It disables
              permission prompts and safety checks so tool calls execute immediately, including
              writes to protected paths that are never auto-approved in any other mode:{" "}
              <code>.git</code>, <code>.config/git</code>, <code>.claude</code>, <code>.vscode</code>
              , <code>.idea</code>, <code>.husky</code>, <code>.cargo</code>,{" "}
              <code>.devcontainer</code>, <code>.yarn</code> and <code>.mvn</code>.
            </p>
            <p>What still fires, so you are not surprised in either direction:</p>
            <ul>
              <li>
                Explicit <code>ask</code> rules still prompt. So do connector tools your organization
                set to ask, and MCP tools marked <code>requiresUserInteraction</code>.
              </li>
              <li>
                Removals targeting the filesystem root or your home directory —{" "}
                <code>rm -rf /</code>, <code>rm -rf ~</code> — still prompt as a circuit breaker
                against model error, including when the removal is hidden inside{" "}
                <code>$(...)</code>, backticks or <code>&lt;(...)</code>.
              </li>
              <li>
                In a bypass-enabled session, plan mode&rsquo;s blocks are not enforced either. Claude
                is still instructed to plan without editing, but an edit it attempts during planning
                simply runs.
              </li>
            </ul>
            <p>
              People use it because it works. Long autonomous runs — a large refactor, a migration
              across two hundred files, an overnight batch — are genuinely faster without a human in
              the loop, and the prompts in those runs are almost all noise. Pretending otherwise
              loses the room. The question is not whether to ever use it; it is what has to be true
              first.
            </p>
          </Prose>

          <Callout variant="danger" title="What the flag does not do">
            <p>
              From the docs, plainly:{" "}
              <em>
                bypassPermissions offers no protection against prompt injection or unintended
                actions.
              </em>{" "}
              Every mitigation described in the next section runs through the permission system. Turn
              that off and a poisoned dependency README, a hostile GitHub issue, or a scraped web
              page has a direct line to your shell, your SSH keys and your cloud credentials — with
              no prompt in between.
            </p>
          </Callout>

          <Grid cols={2}>
            <Card eyebrow="Defensible" title="Isolation you can name" accent="context">
              <p>
                A dev container or VM with no credentials mounted, network restricted to what the
                task needs, and a working copy you can throw away. Anthropic&rsquo;s own{" "}
                <a
                  href="https://code.claude.com/docs/en/devcontainer"
                  target="_blank"
                  rel="noreferrer"
                >
                  dev container config
                </a>{" "}
                exists for exactly this, and it deliberately runs Claude Code as a non-root user.
              </p>
            </Card>
            <Card eyebrow="Not defensible" title="Your laptop, because prompts are annoying" accent="context">
              <p>
                Same shell, same <code>~/.ssh</code>, same <code>~/.aws/credentials</code>, same
                production kubeconfig, same push access. The blast radius is your entire user
                account. If prompt fatigue is the real problem, the fix is allow rules or{" "}
                <code>auto</code> mode, both of which keep the gate.
              </p>
            </Card>
          </Grid>

          <Prose>
            <p>
              Claude Code enforces one piece of this for you. On Linux and macOS it refuses to start
              in bypass mode under root or <code>sudo</code> — the check is skipped only inside a
              recognized sandbox.
            </p>
          </Prose>

          <Transcript
            title="terminal"
            lines={[
              { kind: "cmd", text: "sudo claude --dangerously-skip-permissions" },
              {
                kind: "note",
                text: "--dangerously-skip-permissions cannot be used with root/sudo privileges for security reasons",
              },
            ]}
            caption="The refusal is a good instinct to copy. If your container runs everything as root, that is a container problem, not a Claude Code problem."
          />

          <Callout variant="key" title="The decision rule to put in your team policy">
            <p>
              Bypass mode is permitted when <strong>all four</strong> hold: the environment is
              disposable, no long-lived credentials are reachable from it, network egress is
              restricted, and the output goes through normal code review before it merges. If any one
              of those is false, the answer is <code>auto</code> mode plus a maintained allowlist.
            </p>
            <p>
              Enforce it rather than documenting it: set{" "}
              <code>permissions.disableBypassPermissionsMode</code> to{" "}
              <code>&quot;disable&quot;</code> in managed settings. It works from any scope, so a
              developer can also use it to lock themselves out.
            </p>
          </Callout>

          <Callout variant="note" title="One value to get right">
            <p>
              The permissions documentation and Anthropic&rsquo;s published{" "}
              <code>settings-strict.json</code> both write the string{" "}
              <code>&quot;disable&quot;</code> for{" "}
              <code>disableBypassPermissionsMode</code> and <code>disableAutoMode</code>. Some
              settings tables show a boolean <code>true</code>. Use the string — it matches the
              shipped template.
            </p>
          </Callout>
        </Section>

        <Section id="injection" title="Prompt injection is your actual threat model">
          <Prose>
            <p>
              Claude Code reads GitHub issues, dependency source, error messages from third-party
              services, and web pages. All of that is attacker-influenceable text arriving in a
              context window that also holds instructions. That is prompt injection, and for an agent
              with a shell it is not a theoretical concern — it is the reason the permission system
              exists.
            </p>
            <p>What the product does about it:</p>
            <ul>
              <li>
                <strong>The permission system itself.</strong> Injected text can make Claude{" "}
                <em>try</em> something; it cannot make the harness allow it.
              </li>
              <li>
                <strong>Network commands are not auto-approved.</strong> <code>curl</code> and{" "}
                <code>wget</code> prompt like any other non-read-only Bash command, which is the
                single most common exfiltration path.
              </li>
              <li>
                <strong>Web fetch uses a separate context window</strong>, so fetched page content is
                not injected wholesale into the main conversation.
              </li>
              <li>
                <strong>Command injection detection.</strong> Suspicious Bash commands require manual
                approval <em>even if previously allowlisted</em>, and unmatched commands fail closed
                to a prompt.
              </li>
              <li>
                <strong>Trust verification</strong> on first run in a codebase and on new MCP
                servers. In auto mode, a server-side probe also scans incoming tool results for
                suspicious content before Claude reads them.
              </li>
            </ul>
            <p>
              And the honest caveat, which the docs state themselves: these protections significantly
              reduce risk, and no system is immune.
            </p>
          </Prose>

          <Callout variant="warn" title="Trust verification is disabled under -p">
            <p>
              Running non-interactively with <code>-p</code> turns off the trust dialog, because
              there is nobody to answer it. Any CI job or automation that runs Claude Code headless
              on a repository it just cloned has silently opted out of that layer. Combine{" "}
              <code>-p</code> with <code>--permission-mode dontAsk</code> and an explicit allowlist,
              never with bypass mode.
            </p>
          </Callout>

          <Prose>
            <p>What you do about it, in rough order of value:</p>
          </Prose>

          <Grid cols={2}>
            <Card eyebrow="1" title="Deny the exfiltration channel" accent="context">
              <p>
                Deny <code>Bash(curl *)</code> and <code>Bash(wget *)</code>, then allowlist
                specific hosts through <code>WebFetch(domain:...)</code>. This is the highest-value
                two lines in the whole file, because reading a secret is only half an attack.
              </p>
            </Card>
            <Card eyebrow="2" title="Deny reading the secrets" accent="context">
              <p>
                <code>Read(./.env)</code>, <code>Read(./.env.*)</code>,{" "}
                <code>Read(./secrets/**)</code>, <code>Read(~/.ssh/**)</code>,{" "}
                <code>Read(~/.aws/**)</code>. Remember these are deny rules, so they match at any
                depth and apply before workspace trust.
              </p>
            </Card>
            <Card eyebrow="3" title="Sandbox the shell" accent="context">
              <p>
                Permissions are evaluated against the command string before it runs. The sandbox is
                enforced by the OS on the running process, so it holds even when an allowed command
                does more than its name suggests. Note the default still allows{" "}
                <em>reading</em> the whole computer, including <code>~/.aws/credentials</code> —
                scope it with <code>sandbox.filesystem.denyRead</code>.
              </p>
            </Card>
            <Card eyebrow="4" title="Do not pipe untrusted text in" accent="context">
              <p>
                The docs&rsquo; own list: review suggested commands before approving, avoid piping
                untrusted content directly to Claude, verify changes to critical files, use a VM when
                interacting with external services, and report suspicious behavior with{" "}
                <code>/feedback</code>.
              </p>
            </Card>
          </Grid>

          <Callout variant="danger" title="Your hooks are an injection sink too">
            <p>
              Hook input contains model-generated content in <code>tool_input</code>, and for
              WebFetch or MCP calls the <code>tool_response</code> can be third-party content. A hook
              that interpolates either into a shell command is a command-injection hole you built
              yourself. Never <code>eval</code>. Keep model-controlled strings inside quoted
              variables, compare with <code>grep -q</code> or <code>case</code>, and prefer the exec
              form so there is no shell to exploit. Command hooks run with your full user
              permissions.
            </p>
          </Callout>
        </Section>

        <Section id="data" title="Secrets hygiene and what leaves the machine">
          <Prose>
            <p>
              Two questions come up in every security review, and both have concrete answers.
            </p>
          </Prose>

          <SubHeading id="secrets">Where secrets actually leak</SubHeading>
          <Prose>
            <ul>
              <li>
                <strong>Into the context window.</strong> Claude reads a <code>.env</code> to debug a
                config problem, and the value is now in a transcript, in the model provider&rsquo;s
                logs for the retention window, and possibly in a summary after compaction. Deny rules
                are the fix, and they are cheap.
              </li>
              <li>
                <strong>Into a subprocess the rules do not cover.</strong> A deny rule on{" "}
                <code>Read(./.env)</code> does not stop{" "}
                <code>node -e &quot;console.log(require(&apos;fs&apos;).readFileSync(&apos;.env&apos;,&apos;utf8&apos;))&quot;</code>
                . For that you need the sandbox, which can deny credential files and environment
                variables outright — there is no built-in credential deny list, so only what you
                enumerate is protected.
              </li>
              <li>
                <strong>Into your local disk, in plaintext.</strong> Session transcripts are stored
                under <code>~/.claude/projects/</code> for 30 days by default. Tune it with{" "}
                <code>cleanupPeriodDays</code>. On a laptop with full-disk encryption this is fine;
                on a shared build host it is a finding.
              </li>
            </ul>
          </Prose>

          <SubHeading id="egress">What leaves the machine</SubHeading>
          <Table
            head={["Traffic", "What it contains", "Control"]}
            rows={[
              [
                <>Model requests</>,
                <>
                  Your prompts, the file contents Claude read, tool output, CLAUDE.md
                </>,
                <>
                  Unavoidable — it is the product. Route it through Bedrock, Google Cloud&rsquo;s
                  Agent Platform or Microsoft Foundry if it must stay in your cloud tenancy.
                </>,
              ],
              [
                <>Auto-mode classifier</>,
                <>A portion of the transcript plus the pending action, on every check</>,
                <>
                  Counts toward token usage. Disable with <code>disableAutoMode</code> if the extra
                  round trip is unacceptable.
                </>,
              ],
              [
                <>WebFetch preflight</>,
                <>
                  The requested <strong>hostname only</strong> — not the URL path or page contents —
                  sent to <code>api.anthropic.com</code> to check a safety blocklist
                </>,
                <>
                  Runs on every provider and is <em>not</em> suppressed by{" "}
                  <code>CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC</code>. Opt out with{" "}
                  <code>skipWebFetchPreflight: true</code>, and pair that with WebFetch domain allow
                  rules.
                </>,
              ],
              [
                <>Telemetry and error reports</>,
                <>
                  Latency, reliability, usage. Metrics never include your code, prompts or file paths
                </>,
                <>
                  <code>DISABLE_TELEMETRY</code>, <code>DISABLE_ERROR_REPORTING</code>, or{" "}
                  <code>CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC</code> for all of it. Already off by
                  default on Bedrock, Vertex and Foundry.
                </>,
              ],
              [
                <>
                  <code>/feedback</code>, <code>/bug</code>, <code>/share</code>
                </>,
                <>The transcript you chose to share, retained five years</>,
                <>
                  <code>DISABLE_FEEDBACK_COMMAND</code>. Worth a line in your policy — people paste
                  a lot into <code>/bug</code>.
                </>,
              ],
            ]}
          />

          <Callout variant="warn" title="The rollout trap: personal accounts on company code">
            <p>
              Under commercial terms (Team, Enterprise, API, and the cloud providers) Anthropic does
              not train generative models on code or prompts sent to Claude Code, and standard
              retention is 30 days. Consumer accounts — Free, Pro, Max — sit under consumer terms
              where training is a user-toggled setting and retention runs to five years when it is
              on.
            </p>
            <p>
              If your developers are expensing personal Max subscriptions and pointing them at the
              monorepo, your data posture is whatever each of them last clicked. Fix it with seats
              and with <code>forceLoginMethod</code> plus <code>forceLoginOrgUUID</code> in managed
              settings, which pins sessions to your organization.
            </p>
          </Callout>
        </Section>

        <Section id="starter" title="A starter settings.json, and a reviewer’s checklist">
          <Prose>
            <p>
              This is a defensible default for a corporate repository: it denies the credential
              paths, denies the two exfiltration commands, forces a human checkpoint on the four
              actions that are hard to undo, and allows enough routine work that nobody develops the
              habit of approving prompts without reading them. Commit it as{" "}
              <code>.claude/settings.json</code>.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={STARTER}
            filename=".claude/settings.json"
            tone="good"
            label="Starter"
            numbered
            caption="Every deny path here matches at any depth, because deny and ask rules do. Note that WebFetch(domain:*.github.com) does not cover github.com itself — add it explicitly if you need the apex."
          />

          <Prose>
            <p>
              Three things this file deliberately does not do. It does not set{" "}
              <code>defaultMode</code> to anything looser than <code>default</code>, because that is
              a per-developer choice and belongs in <code>~/.claude/settings.json</code>. It does not
              enumerate <code>additionalDirectories</code>, because in a monorepo that list is
              personal. And it allows <code>Bash(npm run *)</code>, which is a real trade-off: if
              anyone can add a <code>package.json</code> script, then anyone can add a script that
              does anything. Tighten it to named scripts if your repository accepts outside
              contributions.
            </p>
          </Prose>

          <Checklist
            title="Security review sign-off for a Claude Code rollout"
            items={[
              <>
                <strong>Credential paths are denied</strong> at the managed or project level:{" "}
                <code>.env</code> and variants, <code>~/.ssh</code>, <code>~/.aws</code>, cloud
                config directories, and any repository secrets directory.
              </>,
              <>
                <strong>The exfiltration channel is closed.</strong>{" "}
                <code>Bash(curl *)</code> and <code>Bash(wget *)</code> denied, with an explicit{" "}
                <code>WebFetch(domain:...)</code> allowlist for the hosts developers actually need.
              </>,
              <>
                <strong>No rule tries to constrain Bash arguments</strong> for security. Every rule
                that looked like a boundary has been replaced by a deny rule, a sandbox setting, or a{" "}
                <code>PreToolUse</code> hook.
              </>,
              <>
                <strong>Bypass mode is disabled by policy</strong> —{" "}
                <code>permissions.disableBypassPermissionsMode: &quot;disable&quot;</code> in managed
                settings — with a documented, isolated environment where it <em>is</em> allowed and a
                named owner for that environment.
              </>,
              <>
                <strong>Managed policy is verified on a real machine.</strong> A developer ran{" "}
                <code>/status</code> and the <strong>Setting sources</strong> line shows{" "}
                <code>Enterprise managed settings</code> with the delivery mechanism you intended.
              </>,
              <>
                <strong>Sandboxing is enabled with</strong> <code>failIfUnavailable: true</code>, so
                a missing dependency blocks startup instead of silently degrading to unsandboxed
                execution.
              </>,
              <>
                <strong>Sideload flags are rejected</strong> (<code>disableSideloadFlags</code>) if
                you rely on <code>strictKnownMarketplaces</code>, <code>allowedMcpServers</code> or{" "}
                <code>allowManagedHooksOnly</code> for anything.
              </>,
              <>
                <strong>Headless and CI invocations</strong> use{" "}
                <code>--permission-mode dontAsk</code> with an explicit allowlist. No pipeline
                anywhere passes <code>--dangerously-skip-permissions</code>.
              </>,
              <>
                <strong>Accounts are pinned to the organization</strong> with{" "}
                <code>forceLoginMethod</code> and <code>forceLoginOrgUUID</code>, so nobody is
                working on company code under consumer terms.
              </>,
              <>
                <strong>There is an audit path.</strong> OpenTelemetry metrics exported to your own
                stack, plus a <code>PreToolUse</code> or <code>ConfigChange</code> hook logging what
                you need to reconstruct an incident.
              </>,
              <>
                <strong>Someone owns the drift.</strong> A quarterly review of{" "}
                <code>/permissions</code> output across a sample of repositories, because{" "}
                <code>settings.local.json</code> grows by itself and nobody notices.
              </>,
            ]}
          />

          <Callout variant="class" title="Running this as a class exercise">
            <p>
              Hand out the starter file with three deliberate defects — a{" "}
              <code>Write(secrets/**)</code> rule that is accepted but never matched, a{" "}
              <code>Bash(devbox run *)</code> allow, and a{" "}
              <code>Read(/Users/alice/keys/**)</code> deny that anchors at the settings source
              instead of the filesystem root. Ask each table to find all three in ten minutes. It
              lands harder than any slide about rule syntax, and the third one catches almost
              everybody.
            </p>
          </Callout>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            Permission rules are enforced by the harness, not the model. A hook can veto first; then
            deny beats ask beats allow; then the mode decides the rest.
          </>,
          <>
            Bash rules are prefix globs. They are excellent ergonomics and a weak boundary —{" "}
            <code>Bash(devbox run *)</code> permits <code>devbox run rm -rf .</code>. For a real
            boundary, use the sandbox.
          </>,
          <>
            Deny rules are the ones that matter: they win across every scope, they apply before
            workspace trust, and a bare tool name removes the tool from Claude&rsquo;s context
            entirely.
          </>,
          <>
            In path rules a single leading slash anchors at the <em>settings source</em>, not the
            filesystem root. Use <code>{"//"}</code> for absolute. And write <code>Edit(...)</code>,
            never{" "}
            <code>Write(path)</code>, which is never matched &mdash; Claude Code prints a startup
            warning for it rather than failing silently.
          </>,
          <>
            <code>--dangerously-skip-permissions</code> is defensible only when the environment is
            disposable, credential-free, network-restricted, and its output still goes through code
            review. Otherwise use <code>auto</code> mode, which keeps the gate.
          </>,
          <>
            Prompt injection is the live threat for an agent that reads issues and dependencies.
            Closing the exfiltration channel — deny <code>curl</code> and <code>wget</code>, allowlist
            WebFetch domains — is the highest-value two lines you will write.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Configure permissions",
            href: "https://code.claude.com/docs/en/permissions",
            note: "rule syntax for every tool, deny/ask/allow ordering, wrapper stripping, gitignore anchors, workspace trust",
          },
          {
            title: "Claude Code docs — Choose a permission mode",
            href: "https://code.claude.com/docs/en/permission-modes",
            note: "the six modes, protected paths, the auto-mode classifier, and the root/sudo refusal text",
          },
          {
            title: "Claude Code docs — Settings",
            href: "https://code.claude.com/docs/en/settings",
            note: "settings precedence, managed settings paths per OS, and the permission settings table",
          },
          {
            title: "Claude Code docs — Security",
            href: "https://code.claude.com/docs/en/security",
            note: "the prompt injection safeguards list and best practices for untrusted content",
          },
          {
            title: "Claude Code docs — Sandboxing",
            href: "https://code.claude.com/docs/en/sandboxing",
            note: "OS-level filesystem and network isolation for Bash, and what the defaults still allow",
          },
          {
            title: "Claude Code docs — CLI reference",
            href: "https://code.claude.com/docs/en/cli-reference",
            note: "--dangerously-skip-permissions, --permission-mode, --allowedTools, --add-dir, --settings",
          },
          {
            title: "anthropics/claude-code — examples/settings",
            href: "https://github.com/anthropics/claude-code/tree/main/examples/settings",
            note: "the official lax, strict and bash-sandbox managed-settings templates",
          },
          {
            title: "Claude Code docs — Data usage",
            href: "https://code.claude.com/docs/en/data-usage",
            note: "retention windows, training posture by plan, the WebFetch hostname preflight",
          },
          {
            title: "Claude Code docs — Set up Claude Code for your organization",
            href: "https://code.claude.com/docs/en/admin-setup",
            note: "managed settings delivery mechanisms in priority order and how to verify with /status",
          },
          {
            title: "Claude Code docs — Hooks",
            href: "https://code.claude.com/docs/en/hooks",
            note: "PreToolUse exit-code-2 behavior and the warning that command hooks run with your full user permissions",
          },
          {
            title: "Claude Code docs — Development containers",
            href: "https://code.claude.com/docs/en/devcontainer",
            note: "the reference isolated environment, which runs Claude Code as a non-root user",
          },
          {
            title: "Anthropic Engineering — how auto mode works",
            href: "https://www.anthropic.com/engineering/claude-code-auto-mode",
            note: "the classifier design the permission-modes page links for depth",
          },
        ]}
      />

      <PageNav href="/foundations/permissions" />
    </>
  );
}
