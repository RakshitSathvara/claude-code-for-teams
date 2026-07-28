import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader,
  Section,
  SubHeading,
  Prose,
  Callout,
  Table,
  Grid,
  Card,
  Checklist,
  PromptBox,
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock } from "@/components/CodeBlock";
import { ContextBudget, PrecedenceStack } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "CLAUDE.md & context engineering",
  description:
    "The memory hierarchy, @path imports, .claude/rules/ and auto memory — plus what actually belongs in CLAUDE.md and how to manage a session before it degrades.",
};

const LOAD_ORDER = `$ cd ~/work/monorepo/packages/api && claude

Loaded in full at launch, in this order:

  1  /etc/claude-code/CLAUDE.md                    managed policy, if present
  2  ~/.claude/CLAUDE.md                           your user file
  3  ~/work/monorepo/CLAUDE.md                     walked up from cwd
  4  ~/work/monorepo/CLAUDE.local.md               a local file follows its own CLAUDE.md
  5  ~/work/monorepo/packages/api/CLAUDE.md        closest to cwd, so read last
  6  ~/work/monorepo/packages/api/CLAUDE.local.md

NOT loaded at launch:

     ~/work/monorepo/packages/web/CLAUDE.md
     -> loads only when Claude opens a file under packages/web/ with the Read tool

All six are concatenated into context. None of them overrides another.`;

const IMPORTS = `See @README.md for project overview and @package.json for available npm commands.

# Additional Instructions
- Git workflow: @docs/git-instructions.md
- Personal overrides: @~/.claude/my-project-instructions.md

<!-- Maintainer note: this comment is stripped before the file reaches Claude,
     so it costs nothing. Keep the "why" for humans in here. -->

Writing \`@README\` inside backticks keeps it literal — import parsing skips code
spans and fenced code blocks.`;

const AGENTS_BRIDGE = `@AGENTS.md

## Claude Code

Use plan mode for changes under \`src/billing/\`.`;

const BAD_CLAUDEMD = `# Project Guidelines

## About Us
Acme was founded in 2014 and builds a best-in-class platform for enterprise
workflow automation. Our engineering culture values craftsmanship, collaboration
and continuous improvement.

## Code Quality
- Write clean, readable, maintainable code
- Follow SOLID principles
- Use meaningful variable names
- Add comments where appropriate

## Repository Layout
- src/                 source code
- src/api/             api code
- src/api/v1/          v1 api code
- src/api/v1/users/    user endpoints
  ... 180 more lines of directory tree ...

## API Reference
### POST /v1/users
Request body: { "email": string, "name": string }
  ... 600 more lines of endpoint documentation ...

## Deployment
1. Ask Sarah for the staging password
2. SSH to bastion-3.acme.internal
3. ...

## Rules
- Always use tabs
- Use 2-space indentation
- Never edit .env`;

const GOOD_CLAUDEMD = `# Build & test
- Install with \`pnpm install\`. npm produces a broken lockfile here — do not use it.
- Test one file: \`pnpm vitest run path/to/file.test.ts\`
- The full suite takes 11 minutes. Run single tests unless asked otherwise.
- Typecheck before declaring work done: \`pnpm typecheck\`

# Conventions that differ from defaults
- 2-space indentation, no tabs
- API handlers live in \`src/api/handlers/\`; each exports a single Express router
- Never write raw SQL strings in handlers — use the Knex builders in \`src/db/\`

# Gotchas
- \`DATABASE_URL\` must be set or the test bootstrap silently uses prod fixtures
- The \`shared\` package must be rebuilt (\`pnpm -F shared build\`) before web tests pass

# Repo etiquette
- Branch names: \`feat/<ticket>\`, \`fix/<ticket>\`
- Never push directly to \`main\``;

const RULE_SAMPLE = `---
paths:
  - "db/migrations/**/*.sql"
  - "db/migrations/**/*.ts"
---

# Database migrations

- Migrations are append-only. Never edit a migration that is already in \`main\`.
- Every migration needs a matching \`down\`. If a change is genuinely irreversible,
  write \`down\` as a no-op with a comment explaining why.
- Adding a NOT NULL column to a populated table takes three migrations:
  add nullable -> backfill -> set NOT NULL. Never do it in one.
- Do not \`DROP COLUMN\`. Rename to \`zz_deprecated_<name>\` and drop two deploys later.`;

const RULES_TREE = `your-project/
├── CLAUDE.md                  # or .claude/CLAUDE.md — either location works
└── .claude/
    └── rules/
        ├── code-style.md      # no paths: -> loads at launch, always on
        ├── testing.md
        ├── migrations.md      # paths: -> loads when Claude reads a matching file
        └── frontend/
            └── components.md  # .md files are discovered recursively`;

const AUTO_MEMORY_OFF = `{
  "autoMemoryEnabled": false
}`;

const AUTO_MEMORY_DIR = `~/.claude/projects/<project>/memory/
├── MEMORY.md          # index — first 200 lines or 25KB load every session
├── debugging.md       # topic file — read on demand, never auto-loaded
└── api-conventions.md`;

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Foundations"
        title="CLAUDE.md & context engineering"
        minutes={20}
        accent="context"
        tags={["CLAUDE.md", ".claude/rules/", "/compact"]}
        lede={
          <>
            The context window is the one resource you cannot buy more of mid-session. This page
            covers where Claude&rsquo;s persistent memory lives, what earns a line in it, and how to
            keep a long session from quietly getting worse.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="two-systems" title="There are two memory systems, not one">
          <Prose>
            <p>
              Most people mean <code>CLAUDE.md</code> when they say memory. Current Claude Code has a
              second system running alongside it: <strong>auto memory</strong>, which is on by
              default and which Claude writes for itself. Knowing both exist saves you from the
              confusing experience of Claude remembering something you never wrote down.
            </p>
          </Prose>

          <Table
            head={["", "CLAUDE.md files", "Auto memory"]}
            rows={[
              [<>Who writes it</>, <>You</>, <>Claude</>],
              [<>What it contains</>, <>Instructions and rules</>, <>Learnings and patterns</>],
              [
                <>Scope</>,
                <>Project, user, or org</>,
                <>Per repository, shared across worktrees</>,
              ],
              [
                <>Loaded into</>,
                <>Every session, in full</>,
                <>Every session, first 200 lines or 25KB</>,
              ],
              [
                <>Use for</>,
                <>Coding standards, workflows, architecture</>,
                <>Build commands, debugging insights, preferences Claude discovers</>,
              ],
            ]}
            caption="Reproduced from the memory docs. The row that matters most is the last one in the CLAUDE.md column: in full, every session."
            dense
          />

          <Callout variant="key" title="The sentence that frames everything else">
            <p>
              The docs are explicit that Claude treats memory files as{" "}
              <strong>context, not enforced configuration</strong>. To block an action regardless of
              what Claude decides, you need a <code>PreToolUse</code> hook. Writing
              &ldquo;NEVER commit to main&rdquo; in CLAUDE.md buys you a strong hint, not a
              guarantee. See <Link href="/foundations/choosing">Which primitive do I use?</Link> for
              where that line falls.
            </p>
          </Callout>

          <Prose>
            <p>
              A second detail people trip over: CLAUDE.md content is delivered as a{" "}
              <strong>user message after the system prompt</strong>, not as part of the system
              prompt. It competes for attention with everything else in the conversation. That is
              the mechanical reason a 900-line CLAUDE.md is followed worse than a 90-line one.
            </p>
          </Prose>
        </Section>

        <Section id="hierarchy" title="The hierarchy, and what it actually does">
          <Prose>
            <p>
              Four scopes. They load broadest-first and most-specific-last, which means the file
              closest to where you launched Claude is the one it reads last.
            </p>
          </Prose>

          <PrecedenceStack
            title="CLAUDE.md scopes — most specific at the top"
            caption="Read this as specificity, not override. All discovered files are concatenated into context; none of them replaces another. Ordering only decides which text Claude sees last — and the docs warn that if two rules contradict each other, Claude may pick one arbitrarily. That is a reason to fix contradictions, not a reason to rely on the ordering."
            layers={[
              {
                label: "Local",
                path: "./CLAUDE.local.md",
                note: "personal, gitignored, read last",
              },
              {
                label: "Project",
                path: "./CLAUDE.md",
                note: "team-shared; ./.claude/CLAUDE.md also works",
              },
              {
                label: "User",
                path: "~/.claude/CLAUDE.md",
                note: "you, across every project",
              },
              {
                label: "Managed",
                path: "/etc/claude-code/CLAUDE.md",
                note: "org-wide, IT-deployed (Linux path — see table)",
              },
            ]}
          />

          <Table
            head={["Scope", "Path", "Shared with"]}
            rows={[
              [
                <>Managed policy</>,
                <>
                  macOS <code>/Library/Application Support/ClaudeCode/CLAUDE.md</code>
                  <br />
                  Linux &amp; WSL <code>/etc/claude-code/CLAUDE.md</code>
                  <br />
                  Windows <code>C:\Program Files\ClaudeCode\CLAUDE.md</code>
                </>,
                <>Everyone in the organization</>,
              ],
              [
                <>User instructions</>,
                <>
                  <code>~/.claude/CLAUDE.md</code>
                </>,
                <>Just you, all projects</>,
              ],
              [
                <>Project instructions</>,
                <>
                  <code>./CLAUDE.md</code> or <code>./.claude/CLAUDE.md</code>
                </>,
                <>Your team, via source control</>,
              ],
              [
                <>Local instructions</>,
                <>
                  <code>./CLAUDE.local.md</code>
                </>,
                <>Just you, this project — gitignore it</>,
              ],
            ]}
            caption="Exact paths from the memory docs. CLAUDE.local.md is not deprecated in current docs, despite what older material says."
          />

          <SubHeading id="walking">Claude walks the tree in both directions</SubHeading>
          <Prose>
            <p>
              <strong>Upward</strong>, at launch: Claude reads every <code>CLAUDE.md</code> and{" "}
              <code>CLAUDE.local.md</code> from the filesystem root down to your working directory.{" "}
              <strong>Downward</strong>, on demand: files in subdirectories below your cwd are not
              loaded at launch. They arrive when Claude reads a file in that subdirectory.
            </p>
          </Prose>

          <CodeBlock
            lang="text"
            code={LOAD_ORDER}
            caption="Start Claude from a package directory in a monorepo and you get the root file plus that package's file — and nothing from the sibling packages."
            copy={false}
          />

          <Callout variant="warn" title="The subdirectory rule has a sharp edge">
            <p>
              A nested <code>CLAUDE.md</code> loads when Claude reads a file in that directory{" "}
              <strong>with the Read tool</strong> — not at launch, and{" "}
              <strong>not when writing or creating files there</strong>. So a rule you put in{" "}
              <code>packages/web/CLAUDE.md</code> will be invisible during the exact task where you
              most wanted it: Claude generating a brand-new file in that directory. If a rule has to
              apply to writes, put it in the root file or use a path-scoped rule.
            </p>
          </Callout>

          <Prose>
            <p>
              One more piece of load behavior worth memorizing: the project-root CLAUDE.md{" "}
              <strong>survives compaction</strong> — Claude re-reads it from disk and re-injects it
              after a <code>/compact</code>. Nested files do not get re-injected; they reload the
              next time Claude reads a file in that subdirectory. This is why a session sometimes
              feels like it forgot your package conventions right after compacting.
            </p>
            <p>
              And by default, <code>--add-dir</code> does <em>not</em> load CLAUDE.md from the
              additional directory. Opt in with{" "}
              <code>CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD=1</code>, which then also picks up{" "}
              <code>.claude/CLAUDE.md</code> and <code>.claude/rules/*.md</code> from there.
            </p>
          </Prose>
        </Section>

        <Section id="imports" title="@path imports, and the misconception they create">
          <Prose>
            <p>
              A CLAUDE.md can pull in other files with <code>@path/to/import</code>. Relative paths
              resolve <strong>relative to the file containing the import</strong>, not your working
              directory, and imports can nest to a documented maximum of{" "}
              <strong>four hops</strong>. (Older decks say five. Change the slide.)
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={IMPORTS}
            filename="CLAUDE.md"
            caption="Block-level HTML comments are stripped before the content is injected, so maintainer notes are free. Comments inside code blocks are preserved."
          />

          <Callout variant="warn" title="Imports do not save context">
            <p>
              This is the single most common misunderstanding on this page. Splitting a 600-line
              CLAUDE.md into six <code>@</code> imports of 100 lines each helps{" "}
              <strong>organization</strong> and does nothing for <strong>cost</strong> — imported
              files are expanded and loaded at launch alongside the file that references them. If
              you want on-demand loading, you want a skill or a path-scoped rule, not an import.
            </p>
          </Callout>

          <Prose>
            <p>
              There is a security gate attached. An import in a project-level memory file is{" "}
              <em>external</em> when it resolves outside your working directory. The first time
              Claude Code sees external imports in a project, it shows an approval dialog listing the
              files; decline and they stay disabled without asking again. Imports in user-scope files
              like <code>~/.claude/CLAUDE.md</code> skip the dialog, because you wrote those
              yourself. The dialog exists because a teammate can commit an import pointing at
              something you never inspected.
            </p>
            <p>
              Imports are also the fix for the real <code>CLAUDE.local.md</code> limitation: a
              gitignored local file only exists in the worktree where you made it. If you use
              worktrees, import from home instead —{" "}
              <code>@~/.claude/my-project-instructions.md</code> — so every worktree gets the same
              personal rules.
            </p>
          </Prose>

          <SubHeading id="agents-md">If your repo already has AGENTS.md</SubHeading>
          <Prose>
            <p>
              Claude Code reads <code>CLAUDE.md</code>, not <code>AGENTS.md</code>. The documented
              bridge is a one-line import, which also gives you somewhere to put the Claude-specific
              parts.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={AGENTS_BRIDGE}
            filename="CLAUDE.md"
            tone="good"
            label="Interop"
            caption="If you have no Claude-specific content at all, ln -s AGENTS.md CLAUDE.md works too — but on Windows symlinks need Administrator or Developer Mode, so the import is the portable choice."
          />
        </Section>

        <Section id="what-belongs" title="What belongs in CLAUDE.md — and what does not">
          <Prose>
            <p>
              This is the part that actually changes your output quality. Everything above is
              plumbing.
            </p>
            <p>
              The docs give a one-line test that is better than any style guide:{" "}
              <strong>
                for each line, ask &ldquo;would removing this cause Claude to make mistakes?&rdquo;
              </strong>{" "}
              If not, cut it. The stated target is <strong>under 200 lines</strong> per file, and the
              stated consequence of ignoring that is blunt: bloated CLAUDE.md files cause Claude to
              ignore your actual instructions.
            </p>
          </Prose>

          <Table
            head={["Include", "Exclude"]}
            rows={[
              [
                <>Bash commands Claude can&rsquo;t guess</>,
                <>Anything Claude can figure out by reading code</>,
              ],
              [
                <>Code style rules that differ from defaults</>,
                <>Standard language conventions Claude already knows</>,
              ],
              [
                <>Testing instructions and preferred test runners</>,
                <>Detailed API documentation — link to it instead</>,
              ],
              [
                <>Repository etiquette: branch naming, PR conventions</>,
                <>Information that changes frequently</>,
              ],
              [
                <>Architectural decisions specific to your project</>,
                <>Long explanations or tutorials</>,
              ],
              [
                <>Developer environment quirks, required env vars</>,
                <>File-by-file descriptions of the codebase</>,
              ],
              [
                <>Common gotchas and non-obvious behaviors</>,
                <>Self-evident practices like &ldquo;write clean code&rdquo;</>,
              ],
            ]}
            caption="Verbatim from the best-practices page. Notice the pattern: include what Claude cannot derive, exclude what it can."
          />

          <SubHeading id="bad-example">The one everybody writes first</SubHeading>

          <CodeBlock
            lang="markdown"
            code={BAD_CLAUDEMD}
            filename="CLAUDE.md"
            tone="bad"
            caption="Every block here fails a documented rule. About Us has no behavioral effect. Code Quality is self-evident and unverifiable. Repository Layout is derivable by reading the repo. API Reference is documentation. Deployment is a procedure with a human dependency that changes. And the Rules section contradicts itself on indentation — the docs say Claude may then pick one arbitrarily."
          />

          <SubHeading id="good-example">The same project, done properly</SubHeading>

          <CodeBlock
            lang="markdown"
            code={GOOD_CLAUDEMD}
            filename="CLAUDE.md"
            tone="good"
            caption="Roughly 20 lines. Every one of them is something Claude would get wrong without it. Note the specificity: 'pnpm install, npm produces a broken lockfile' beats 'use the right package manager', because it names the failure."
          />

          <Prose>
            <p>Where the deleted material went:</p>
            <ul>
              <li>
                The API reference became <code>.claude/skills/api-reference/SKILL.md</code>, which
                costs its description until someone actually works on the API.
              </li>
              <li>
                The deployment procedure became a skill with{" "}
                <code>disable-model-invocation: true</code>, so Claude cannot decide on its own that
                now is a good time to deploy.
              </li>
              <li>
                &ldquo;Never edit .env&rdquo; became{" "}
                <code>{'"deny": ["Edit(.env)", "Read(./.env)"]'}</code> in permissions, plus a{" "}
                <code>PreToolUse</code> hook if it truly must be a guarantee.
              </li>
              <li>The repository layout was deleted. Claude can read the repository.</li>
            </ul>
          </Prose>

          <Callout variant="key" title="The rule that decides every one of these calls">
            <p>
              <strong>CLAUDE.md is an always-on token cost. A skill is an on-demand one.</strong> If
              a piece of knowledge is not needed in every session, it does not belong in CLAUDE.md.
              Facts stay; procedures move. Skill metadata costs roughly 100 tokens per skill at
              startup, and the body — which the docs recommend keeping under 5k tokens — arrives only
              when it triggers. See <Link href="/building/skills">Skills</Link> for how to write a
              description that actually fires.
            </p>
          </Callout>

          <Callout variant="warn" title="A stale CLAUDE.md is worse than no CLAUDE.md">
            <p>
              This is the failure mode nobody plans for. An empty CLAUDE.md costs you nothing; a
              wrong one actively degrades output, in every session, silently. The classic shapes:
            </p>
            <ul>
              <li>
                A build command that was renamed six months ago. Claude runs it, it fails, Claude
                starts debugging a problem that does not exist.
              </li>
              <li>
                A directory layout from before the refactor. Claude puts new files in the old place
                and confidently tells you where it put them.
              </li>
              <li>
                A workaround for a model limitation that no longer exists. The docs call this one out
                specifically: revisit CLAUDE.md after major model releases, because a rule that
                forces single-file refactors becomes pure overhead once the limitation is gone.
              </li>
              <li>
                Two rules that contradict each other, added a year apart by different people. Claude
                may follow either.
              </li>
            </ul>
            <p>
              Treat the file like code: review it in pull requests, prune it regularly, and test
              changes by watching whether behavior actually shifts. On v2.1.206+, <code>/doctor</code>{" "}
              will propose trims for a checked-in CLAUDE.md — it cuts what Claude can derive from the
              codebase and keeps pitfalls, rationale, and conventions that differ from tool defaults.
            </p>
          </Callout>

          <Prose>
            <p>Two diagnostics the docs give, which are more useful than they look:</p>
            <ul>
              <li>
                <strong>
                  Claude keeps doing something you have a rule against
                </strong>{" "}
                → the file is probably too long and the rule is getting lost.
              </li>
              <li>
                <strong>Claude asks you something CLAUDE.md already answers</strong> → the phrasing
                is ambiguous, not missing.
              </li>
            </ul>
            <p>
              And the four moments worth adding a line: Claude makes the same mistake twice, a code
              review catches something Claude should have known about this codebase, you type the
              same correction you typed last session, or a new teammate would have needed the same
              context.
            </p>
          </Prose>
        </Section>

        <Section id="tooling" title="/init, /memory, and the # shortcut">
          <Prose>
            <p>
              <strong>
                <code>/init</code>
              </strong>{" "}
              generates a starting CLAUDE.md by analyzing your codebase — build commands, test
              instructions, discovered conventions. If a CLAUDE.md already exists it suggests
              improvements rather than overwriting. It also reads other tools&rsquo; rule files:
              Cursor rules in <code>.cursor/rules/</code> or <code>.cursorrules</code>, and Copilot
              instructions in <code>.github/copilot-instructions.md</code>. Set{" "}
              <code>CLAUDE_CODE_NEW_INIT=1</code> for an interactive multi-phase flow that also
              proposes skills and hooks, explores with a subagent, and shows you a reviewable
              proposal before writing anything.
            </p>
            <p>
              Treat <code>/init</code> output as a first draft, not a result. It is good at commands
              and layout, and it has no idea which gotchas cost your team a day last quarter — which
              is exactly the content that earns its tokens.
            </p>
            <p>
              <strong>
                <code>/memory</code>
              </strong>{" "}
              lists your memory file locations across user and project scope, including entries for
              files that do not exist yet — select one and it creates it before opening your editor.
              It also toggles auto memory and opens the auto memory folder.
            </p>
            <p>
              <strong>
                <code>/context</code>
              </strong>{" "}
              is the one to reach for when a rule is being ignored: it shows a{" "}
              <strong>Memory files</strong> list of what actually loaded this session. If your file
              is not in that list, no amount of rewording will help.
            </p>
          </Prose>

          <Callout variant="note" title="The # shortcut: teach the caveat, not the shortcut">
            <p>
              Older material tells you to type <code>#</code> at the start of a message to append a
              memory. That is <strong>no longer documented</strong>: the current memory page does not
              mention it, and the interactive-mode quick-commands table lists only <code>/</code>,{" "}
              <code>!</code>, <code>@</code>, <code>:</code> and <code>?</code>. There is a community
              bug report of it silently no longer saving to CLAUDE.md. The documented replacements
              are: ask Claude directly (&ldquo;add this to CLAUDE.md&rdquo;), edit via{" "}
              <code>/memory</code>, or let auto memory handle it. If you want it on a cheat sheet,
              test it against the version your team has installed first.
            </p>
          </Callout>
        </Section>

        <Section id="rules" title=".claude/rules/ — the answer to “my CLAUDE.md is too long”">
          <Prose>
            <p>
              This is the mechanism most people have not found, and it is the correct fix when your
              file is long because it covers several unrelated areas of the repo. Every{" "}
              <code>.md</code> file under <code>.claude/rules/</code> is discovered recursively.
              Rules <em>without</em> a <code>paths</code> field load at launch with the same priority
              as <code>.claude/CLAUDE.md</code>. Rules <em>with</em> one load when Claude reads a
              matching file.
            </p>
          </Prose>

          <CodeBlock lang="text" code={RULES_TREE} copy={false} />

          <CodeBlock
            lang="markdown"
            code={RULE_SAMPLE}
            filename=".claude/rules/migrations.md"
            tone="good"
            label="Path-scoped"
            caption="Forty tokens of frontmatter buys you a rule that costs nothing until someone opens a migration. The paths field is the whole feature."
          />

          <Prose>
            <p>
              Glob patterns behave as you would expect — <code>**/*.ts</code>,{" "}
              <code>src/**/*</code>, <code>src/components/*.tsx</code> — and brace expansion works,{" "}
              <code>{'src/**/*.{ts,tsx}'}</code>. Two version-dependent gotchas are worth knowing
              because both used to break the CLI outright:
            </p>
            <ul>
              <li>
                <strong>Brace budget.</strong> Each brace group multiplies the expanded pattern
                count. Since v2.1.217 a rule&rsquo;s whole <code>paths</code> list shares a budget of
                1,000 expanded patterns and 4 MiB, and anything over budget is used unexpanded (so
                its literal braces match nothing). Before that, a pattern with many brace groups
                could stall or crash the CLI at startup.
              </li>
              <li>
                <strong>Bracket expressions.</strong> Glob treats <code>[</code> as the start of a
                character class. A pattern like <code>photos [2024/**</code> is invalid and matches
                nothing; escape it as <code>photos \[2024/**</code>. Before v2.1.207, one invalid
                pattern made the Read tool fail for <em>every</em> file the rule was evaluated
                against.
              </li>
            </ul>
            <p>
              User-level rules live at <code>~/.claude/rules/</code> and load before project rules,
              which gives project rules the higher priority. The directory supports symlinks, so a
              shared company standards repo can be linked in —{" "}
              <code>ln -s ~/company-standards/security.md .claude/rules/security.md</code> — and
              circular symlinks are detected and handled.
            </p>
          </Prose>

          <Table
            head={["Approach", "Loads when", "Use when"]}
            rows={[
              [
                <>
                  Per-directory <code>CLAUDE.md</code>
                </>,
                <>At launch if started from that directory, or on demand when Claude reads a file there</>,
                <>Directory owners maintain their own conventions, versioned next to the code</>,
              ],
              [
                <>
                  Path-scoped rule in <code>.claude/rules/</code>
                </>,
                <>
                  When Claude works with a file matching the rule&rsquo;s <code>paths:</code> glob
                </>,
                <>You want all conventions in one place, or one rule covers scattered paths</>,
              ],
            ]}
            caption="From the large-codebases guide. In a monorepo with clear ownership, per-directory files win. In a repo where one convention spans many folders, rules win."
          />
        </Section>

        <Section id="auto-memory" title="Auto memory, and whether you want it">
          <Prose>
            <p>
              Auto memory lets Claude accumulate knowledge across sessions without you writing
              anything: build commands, debugging insights, architecture notes, workflow habits. It
              does not save every session — it decides what is worth keeping. It is{" "}
              <strong>on by default</strong>.
            </p>
          </Prose>

          <CodeBlock lang="text" code={AUTO_MEMORY_DIR} copy={false} />

          <Prose>
            <p>
              The project path is derived from the <strong>git repository</strong>, so every worktree
              and subdirectory of the same repo shares one auto memory directory. The first 200 lines
              or 25KB of <code>MEMORY.md</code> — whichever comes first — load at the start of every
              conversation; anything past that is dropped. Topic files are never auto-loaded, Claude
              reads them when it wants them. On v2.1.210+ Claude Code measures the index after each
              write and nags Claude to shorten it, returning an error if it is over the limit.
            </p>
            <p>
              Note the asymmetry: that budget applies only to <code>MEMORY.md</code>. CLAUDE.md files
              load in full regardless of length. The budget is not protecting you there.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={AUTO_MEMORY_OFF}
            filename=".claude/settings.json"
            caption="Also available as CLAUDE_CODE_DISABLE_AUTO_MEMORY=1, or toggled in-session via /memory. autoMemoryDirectory relocates it, and must be an absolute path or start with ~/."
          />

          <Callout variant="warn" title="Read it before you trust it">
            <p>
              Auto memory is machine-local, so it is not shared with teammates or cloud sessions, and
              it is not loaded into subagents (a fork is the exception — it inherits the parent
              conversation). More importantly, it is a file Claude wrote about your repo based on
              what it inferred during past sessions. If it inferred something wrong, that error now
              loads at the start of every conversation. Run <code>/memory</code>, open the folder,
              and read it. The first time you do this is usually surprising.
            </p>
          </Callout>
        </Section>

        <Section id="session" title="Managing a session before it degrades">
          <Prose>
            <p>
              Everything so far is what you pay before you type anything. Now the part that grows.
            </p>
          </Prose>

          <ContextBudget />

          <Prose>
            <p>
              The docs put it plainly: performance degrades as context fills, Claude starts
              forgetting earlier instructions and making more mistakes, and{" "}
              <strong>the context window is the most important resource to manage</strong>. The
              community calls this &ldquo;context rot,&rdquo; borrowing from Chroma&rsquo;s research
              across 18 models, which found that models do not process the ten-thousandth token as
              reliably as the hundredth, and that topically-related-but-wrong distractors hurt more
              as context grows.
            </p>
            <p>
              Be careful how far you push that. The degradation is measured on retrieval-style
              benchmarks. The jump from &ldquo;benchmarks degrade&rdquo; to &ldquo;always clear at
              50%&rdquo; is folklore, and the docs push back on it directly: sometimes you should let
              context accumulate, because you are deep in one problem and the history is valuable.
            </p>
          </Prose>

          <Table
            head={["Command", "What it does", "Reach for it when"]}
            rows={[
              [
                <>
                  <code>/clear</code>
                </>,
                <>Full reset of the conversation</>,
                <>The next task is unrelated to the last one</>,
              ],
              [
                <>
                  <code>/compact</code>
                </>,
                <>
                  Summarizes the conversation and continues; takes instructions, e.g.{" "}
                  <code>/compact Focus on the API changes</code>
                </>,
                <>You are mid-task and the history genuinely matters</>,
              ],
              [
                <>
                  <code>/context</code>
                </>,
                <>Shows what is consuming context, including which memory files loaded</>,
                <>Before guessing. Always.</>,
              ],
              [
                <>
                  <code>/usage</code>
                </>,
                <>
                  Token and cost breakdown. The attribution to skills, subagents, plugins and MCP
                  servers appears on Pro, Max, Team and Enterprise plans
                </>,
                <>You want to know which MCP server is quietly costing you a fortune</>,
              ],
              [
                <>
                  <code>/rewind</code> (or <code>Esc Esc</code>)
                </>,
                <>
                  Restore conversation, code, or both; also offers Summarize from here / up to here
                </>,
                <>The last twenty minutes went down a dead end</>,
              ],
              [
                <>
                  <code>/btw</code>
                </>,
                <>Answers a side question in an overlay that never enters conversation history</>,
                <>You have a quick unrelated question and do not want to pollute the thread</>,
              ],
            ]}
            caption="Verify against your installed version — this surface moves. /compact in a fresh session just prints 'Not enough messages to compact.'"
          />

          <Callout variant="tip" title="/compact costs money, /clear does not">
            <p>
              This is under-appreciated and worth saying out loud in class.{" "}
              <code>/compact</code> reads the conversation it summarizes, so compacting a large
              context is <em>itself</em> a large request. When you want a fresh start rather than
              continuity, <code>/clear</code> costs nothing. Defaulting to <code>/compact</code>{" "}
              because it feels safer is a real line item on your bill.
            </p>
          </Callout>

          <Prose>
            <p>
              The same page explains most &ldquo;why is my usage so high&rdquo; complaints: Claude
              Code sends the full conversation with every message, so a one-line question in a
              session that has been open all day pays for the whole conversation. And your first
              message after a break longer than the cache lifetime misses the cache and reprocesses
              everything — an hour on a subscription, dropping to five minutes once you are drawing
              on usage credits, and five minutes by default on an API key or cloud provider. Leaving
              a session open over lunch is not free.
            </p>
          </Prose>

          <SubHeading id="heuristics">Heuristics, honestly labeled</SubHeading>

          <Grid cols={2}>
            <Card eyebrow="Documented" title="Corrected twice? Clear." accent="context">
              <p>
                The docs&rsquo; own rule: if you have corrected Claude more than twice on the same
                issue in one session, the context is cluttered with failed approaches. Run{" "}
                <code>/clear</code> and restart with a more specific prompt that incorporates what
                you learned.
              </p>
              <p>
                This one is falsifiable and it works. It also usually produces a better prompt than
                the one you started with.
              </p>
            </Card>
            <Card eyebrow="Practitioner folklore" title="“Clear at 50%”" accent="accent">
              <p>
                Common community advice — one feature per session, clear whenever you start something
                new, dump and reset when the meter passes halfway. Reasonable defaults, not
                documented thresholds, and no source measures them.
              </p>
              <p>
                Use them as a prompt to <em>check</em> <code>/context</code>, not as an automatic
                action. Clearing in the middle of a hard debugging session is how you end up
                rediscovering the same three dead ends.
              </p>
            </Card>
          </Grid>
        </Section>

        <Section id="handoff" title="Write state to disk before you need to">
          <Prose>
            <p>
              The most transferable idea in the community literature is what the humanlayer team
              calls <strong>intentional compaction</strong>: rather than letting auto-compact guess
              what mattered, you dump the state yourself, into a file, while you still have the
              context to do it well. The convention underneath it is worth stating as a principle —{" "}
              <strong>the filesystem is durable context; the conversation is a volatile cache.</strong>
            </p>
          </Prose>

          <PromptBox label="The handoff prompt, near-verbatim">
            <p>
              Write everything we did so far to progress.md — note the end goal, the approach
              we&rsquo;re taking, the steps we&rsquo;ve done so far, and the current failure
              we&rsquo;re working on.
            </p>
          </PromptBox>

          <Prose>
            <p>
              Then <code>/clear</code>, and open the next session by reading{" "}
              <code>progress.md</code>. You have replaced a lossy automatic summary with one you
              reviewed. Commit messages work for this too. The same source ranks the things that can
              go wrong with a context window, in order:{" "}
              <strong>incorrect information, missing information, too much noise</strong> — which
              tells you what to spend your editing effort on. A hand-written handoff file fixes the
              first two; auto-compaction only ever helps with the third.
            </p>
            <p>
              File names seen in the wild: <code>SPEC.md</code> for an interview output,{" "}
              <code>PLAN.md</code> for an implementation plan a reviewer subagent can check against,{" "}
              <code>progress.md</code> for the compaction dump, and dated artifacts under{" "}
              <code>thoughts/shared/research/</code> that get committed alongside the code.
            </p>
          </Prose>

          <Callout variant="danger" title="The handoff file that eats itself">
            <p>
              There is one shape of this that goes badly: a <code>TODO.md</code> that Claude both
              writes and reads with no human ever approving it. That is not a handoff artifact, it is
              a hallucination amplifier — each pass treats the previous pass&rsquo;s guesses as
              established fact, and by pass four you have a confident plan built on an assumption
              nobody checked. Handoff files earn their keep exactly at the points where a human
              actually reads them.
            </p>
          </Callout>

          <SubHeading id="subagents">Subagents are a context strategy</SubHeading>
          <Prose>
            <p>
              The best correction in the community writing is that subagents are not about
              role-playing a team. They are about context control. The docs make the same argument in
              operational terms: since context is your fundamental constraint, subagents are one of
              the most powerful tools available, because when Claude researches a codebase it reads
              lots of files and all of that consumes <em>your</em> context. A subagent runs in a
              separate window and reports back a summary.
            </p>
            <p>
              You do not need a definition file to use one — &ldquo;use a subagent to investigate how
              our auth handles token refresh&rdquo; works. What the definition file buys you is a
              tool allowlist, a cheaper model for simple jobs, and a system prompt you can iterate
              on.
            </p>
            <p>
              The hard part nobody warns you about: getting a subagent to return a <em>useful</em>{" "}
              summary. Ask for prose and you get prose. Specify the output shape in the delegation
              prompt — file paths, line numbers, and a claim per finding — or you will pay for the
              delegation and still have to go read the code yourself. Full treatment in{" "}
              <Link href="/building/subagents">Subagents</Link>.
            </p>
            <p>
              Hooks are the other underused lever here, and they are the cheapest one. The docs give
              the example directly: instead of Claude reading a 10,000-line log file to find errors, a
              hook greps for <code>ERROR</code> and returns only the matching lines, taking the cost
              from tens of thousands of tokens to hundreds. Context you never load is context you
              never have to manage. See <Link href="/building/hooks">Hooks</Link>.
            </p>
          </Prose>
        </Section>

        <Section id="practice" title="A maintenance routine that survives contact">
          <Checklist
            title="Monthly, or after any refactor that moves directories"
            items={[
              <>
                Run <code>/context</code> and confirm the memory files you expect are actually
                loaded. Fix the location before you touch the wording.
              </>,
              <>
                Run <code>/doctor</code> (v2.1.206+) and read what it proposes to trim. You do not
                have to accept it, but the list tells you what is derivable.
              </>,
              <>
                Read your CLAUDE.md top to bottom asking the removal question line by line. Anything
                that survives should name a command, a path, or a failure.
              </>,
              <>
                Move any procedure longer than a few lines into a skill. If it has side effects, add{" "}
                <code>disable-model-invocation: true</code>.
              </>,
              <>
                Move anything that applies to one area of the repo into{" "}
                <code>.claude/rules/</code> with a <code>paths:</code> glob.
              </>,
              <>
                Grep for contradictions across all your CLAUDE.md files. Two rules that disagree are
                worse than neither.
              </>,
              <>
                Open the auto memory folder via <code>/memory</code> and delete anything Claude got
                wrong.
              </>,
              <>
                Review CLAUDE.md changes in pull requests like any other doc, and revisit it after
                major model releases — some of your workarounds have expired.
              </>,
            ]}
          />

          <Prose>
            <p>
              The honest cost: this is real maintenance work that nobody is assigned and nobody
              notices you doing. The failure is silent — no error, no red build, just gradually worse
              output that everyone blames on the model. The teams that get durable value out of
              Claude Code are the ones where somebody owns this file.
            </p>
          </Prose>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            Four scopes — managed, user, project, local — plus a walk up the directory tree. Files
            are <strong>concatenated, not overridden</strong>; the closest file is simply read last.
          </>,
          <>
            Subdirectory CLAUDE.md files load when Claude <em>reads</em> a file there, not when it
            writes one. Put write-time rules in the root file or a path-scoped rule.
          </>,
          <>
            <code>@path</code> imports resolve relative to the importing file and nest four hops
            deep. They organize; they do <strong>not</strong> reduce context.
          </>,
          <>
            CLAUDE.md is always-on cost, a skill is on-demand cost. Facts stay, procedures move.
            Target under 200 lines, and cut every line whose removal would not cause a mistake.
          </>,
          <>
            A stale CLAUDE.md degrades every session silently. Review it in PRs, prune after
            refactors, and re-check it after model releases.
          </>,
          <>
            <code>/clear</code> is free, <code>/compact</code> is a large request. Write a{" "}
            <code>progress.md</code> by hand before you need either.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — How Claude remembers your project",
            href: "https://code.claude.com/docs/en/memory",
            note: "the hierarchy and exact per-OS paths, recursive lookup, @path imports and the four-hop limit, .claude/rules/, auto memory, /init and /memory",
          },
          {
            title: "Claude Code docs — Best practices",
            href: "https://code.claude.com/docs/en/best-practices",
            note: "the include/exclude table, the 'would removing this cause a mistake' test, the corrected-twice /clear rule, and subagents as context control",
          },
          {
            title: "Claude Code docs — Manage costs",
            href: "https://code.claude.com/docs/en/costs",
            note: "/compact costs money and /clear does not, cache lifetimes, the 200-line target, and the log-filtering hook example",
          },
          {
            title: "Claude Code docs — Work with large codebases",
            href: "https://code.claude.com/docs/en/large-codebases",
            note: "monorepo CLAUDE.md layering and the per-directory-file versus path-scoped-rule decision table",
          },
          {
            title: "Claude Code docs — Debug your configuration",
            href: "https://code.claude.com/docs/en/debug-your-config",
            note: "why subdirectory CLAUDE.md instructions appear to be ignored",
          },
          {
            title: "Claude Code docs — Interactive mode",
            href: "https://code.claude.com/docs/en/interactive-mode",
            note: "the current quick-commands list, which no longer includes the # memory shortcut",
          },
          {
            title: "Claude Code docs — Skills",
            href: "https://code.claude.com/docs/en/skills",
            note: "skill content lifecycle and why moving a procedure out of CLAUDE.md changes when you pay for it",
          },
          {
            title: "Agent Skills overview — progressive disclosure",
            href: "https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview",
            note: "the three levels and their published token costs (~100 tokens of metadata, under 5k for the body)",
          },
          {
            title: "Chroma — Context Rot",
            href: "https://www.trychroma.com/research/context-rot",
            note: "the 18-model study behind the community term; distractors and non-uniform degradation",
          },
          {
            title: "humanlayer — Advanced Context Engineering for Coding Agents",
            href: "https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md",
            note: "intentional compaction, the progress.md prompt, and the ranked list of context-window failure modes",
          },
        ]}
      />

      <PageNav href="/foundations/context" />
    </>
  );
}
