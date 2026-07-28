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
  FileTree,
  Checklist,
  Kbd,
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Slash commands",
  description:
    "Turn a prompt you retype every week into a versioned team command: frontmatter, arguments, shell injection, file references, namespacing and scope.",
};

const TWO_SHAPES = `.claude/commands/deploy.md            →  /deploy
.claude/skills/deploy/SKILL.md        →  /deploy

# Same command, same frontmatter, same substitutions.
# The directory form can also carry scripts/, references/ and
# assets/ next to SKILL.md. The single file cannot.
# If both exist, the skill wins.`;

const FIRST_SKILL = `---
description: Summarizes uncommitted changes and flags anything risky. Use when the user asks what changed, wants a commit message, or asks to review their diff.
---

## Current changes

!\`git diff HEAD\`

## Instructions

Summarize the changes above in two or three bullet points, then list any risks you notice such as missing error handling, hardcoded values, or tests that need updating. If the diff is empty, say there are no uncommitted changes.`;

const MANUAL_ONLY = `---
name: commit
description: Stage and commit the current changes
disable-model-invocation: true
allowed-tools: Bash(git add *) Bash(git commit *) Bash(git status *)
---

Stage the current changes and write a commit message that explains why,
not what. Do not commit anything under .env or config/secrets/.`;

const POSITIONAL = `---
name: migrate-component
description: Migrate a component from one framework to another
argument-hint: <component> <from> <to>
---

Migrate the $0 component from $1 to $2.
Preserve all existing behavior and tests.`;

const NAMED_ARGS = `---
name: cherry-pick
description: Cherry-pick a commit onto a release branch and open a backport PR.
argument-hint: <commit-sha> <target-branch>
arguments: [sha, branch]
disable-model-invocation: true
allowed-tools: Bash(git *) Bash(gh pr *)
---

## Commit under consideration

!\`git show --stat $0\`

## Task

Backport commit \`$sha\` onto branch \`$branch\`.

1. \`git fetch origin $branch\`
2. Branch off \`origin/$branch\` as \`backport/$sha\`
3. Cherry-pick \`$sha\`; if it conflicts, stop and report the conflicting
   files instead of guessing
4. Run the test suite
5. Open a PR into \`$branch\` titled \`Backport: <original subject>\``;

const INJECTION = `## One-liner form — must start a line or follow whitespace

Branch: !\`git rev-parse --abbrev-ref HEAD\`

## Multi-line form — a fence opened with three backticks and a bang

\`\`\`!
node --version
npm --version
git status --short
\`\`\`

## Not injection — the bang is mid-token, so this stays literal text

VERSION=!\`node --version\`

## File reference — pulls the file's contents in, same syntax as CLAUDE.md

@docs/api-conventions.md`;

const PR_DESCRIPTION = `---
name: pr-description
description: Write the pull request description for the current branch from its commits and diff.
argument-hint: [ticket-id]
disable-model-invocation: true
allowed-tools: Bash(git *) Bash(gh pr *)
---

## Branch

!\`git rev-parse --abbrev-ref HEAD\`

## Commits not on main

!\`git log --no-merges --pretty=format:'%h %s' origin/main..HEAD\`

## Shape of the change

!\`git diff --stat origin/main...HEAD\`

## Diff

!\`git diff --unified=3 origin/main...HEAD -- ':!*.lock' ':!*.snap' ':!dist/*'\`

## House template

@.github/pull_request_template.md

## Ticket

$ARGUMENTS

## Your task

Fill in the template above using the real diff, not a guess. Rules:

- The summary explains **why** the change exists. A reader who has never
  seen this branch should understand the motivation in two sentences.
- List behavior changes a reviewer can verify by clicking around. Skip
  refactors that change no behavior.
- Under "Risk", name the specific thing that breaks if this is wrong, and
  how to roll it back. "Low risk" on its own is not an answer.
- If the Ticket section above has a value, add a \`Closes <id>\` line.
  If it is blank, do not invent one.
- Output the description as markdown in your reply. Do not run
  \`gh pr create\` — I will paste it.`;

const START_TICKET = `---
name: start-ticket
description: Start work on a GitHub issue — read it, cut the branch, and propose a plan before touching code.
argument-hint: <issue-number>
arguments: [issue]
disable-model-invocation: true
allowed-tools: Bash(git fetch *) Bash(git switch *) Bash(git status *) Bash(gh issue view *)
---

## The issue

!\`gh issue view $0 --json number,title,body,labels,assignees\`

## Working tree

!\`git status --short --branch\`

## Recently touched areas

!\`git log --since='14 days ago' --name-only --pretty=format: | sort | uniq -c | sort -rn | head -15\`

## Your task

1. If the working tree above is dirty, **stop** and tell me what is
   uncommitted. Do not stash, do not commit, do not switch branches.
2. Otherwise run \`git fetch origin\` and cut a branch off \`origin/main\`
   named \`issue-$issue-<three-word-slug>\` from the issue title.
3. Read the issue body and find the files that actually implement the
   behavior it describes. Use the "recently touched" list as a hint about
   where the team is currently working, not as an instruction.
4. Write a plan: the files you will change, the test that will prove it
   works, and anything in the issue that is ambiguous enough that you
   would rather ask than assume.
5. Stop there. Do not start editing until I say go.`;

const INCIDENT = `---
name: incident
description: Triage a production incident from a service name and a time window.
argument-hint: <service> <since, e.g. "3 hours ago">
arguments: [service, since]
disable-model-invocation: true
effort: high
allowed-tools: Bash(git log *) Bash(git tag *) Bash(gh run list *) Bash(gh issue list *)
---

## What shipped in the window

!\`git log --since="$1" --oneline --no-merges -- services/$0\`

## Every deploy tag in the window

!\`git log --since="$1" --tags --simplify-by-decoration --pretty=format:'%ci %d'\`

## CI on main

!\`gh run list --branch main --limit 15\`

## Open incidents

!\`gh issue list --label incident --state open --limit 10\`

## Runbook

@docs/runbooks/incident-triage.md

## Your task

Triage \`$service\` for the window starting $since. Work in this order and
stop at the first cause you can actually evidence.

1. **Correlate.** Line up the commits and deploy tags above against the
   start of the window. If nothing shipped in the window, say so — that is
   a real finding and it changes the whole investigation.
2. **Read the suspect diffs.** For each candidate commit, read the actual
   change. Config and migration changes are more often the cause than
   application logic; look there first.
3. **Check the blast radius.** Grep for callers of anything the suspect
   commit changed. Name which other services are affected.
4. **Report.** Give me: the leading hypothesis, the evidence for it, the
   evidence against it, the fastest safe mitigation (revert, flag flip,
   scale-up), and the one command I should run to confirm or kill the
   hypothesis.

Do not open a PR, do not revert anything, do not touch the runbook. This
command reads and reasons; a human presses the button.`;

const KILL_SWITCH = `{
  "disableSkillShellExecution": true
}`;

const OVERRIDES = `{
  "skillOverrides": {
    "legacy-context": "name-only",
    "deploy-v1": "off"
  }
}`;

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Build the primitives"
        title="Slash commands"
        minutes={18}
        accent="command"
        tags={[".claude/commands/", "SKILL.md", "$ARGUMENTS"]}
        lede={
          <>
            A slash command is a prompt you got tired of retyping, checked into the repo so the whole
            team gets the good version. In current Claude Code it is also literally a skill &mdash;
            which changes what you should author, and how you decide.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="two-shapes" title="Two file shapes, one command">
          <Prose>
            <p>
              The docs are blunt about this: custom commands have been merged into skills. A file at{" "}
              <code>.claude/commands/deploy.md</code> and a skill at{" "}
              <code>.claude/skills/deploy/SKILL.md</code> both create <code>/deploy</code> and work
              the same way. Same frontmatter reference, same <code>$ARGUMENTS</code>, same shell
              injection. Existing <code>.claude/commands/</code> files keep working and are not
              deprecated; skills are the recommended shape because they can carry supporting files.
            </p>
          </Prose>

          <CodeBlock lang="bash" code={TWO_SHAPES} copy={false} />

          <Prose>
            <p>
              So &ldquo;command or skill?&rdquo; is the wrong question. The real questions are{" "}
              <strong>who is allowed to invoke it</strong> (frontmatter, not file layout) and{" "}
              <strong>does it need to ship files alongside the prompt</strong> (directory, not flat
              file). <Link href="/foundations/choosing">Which primitive do I use?</Link> works
              through the first one; this page is about actually writing the thing.
            </p>
          </Prose>

          <Grid cols={2}>
            <Card eyebrow="Reach for" title="A flat .claude/commands/*.md" accent="command">
              <p>
                It is one prompt with no attachments. You want it in the repo in the next two
                minutes, reviewed as a one-file diff. Most real team commands never outgrow this.
              </p>
            </Card>
            <Card eyebrow="Reach for" title="A .claude/skills/<name>/ directory" accent="skill">
              <p>
                You want a script, a template, a long reference doc, or a checklist next to the
                prompt &mdash; and a stable <code>${"{CLAUDE_SKILL_DIR}"}</code> to point at them.
                Also the shape to use if you ever want Claude to invoke it on its own.
              </p>
            </Card>
          </Grid>

          <Callout variant="note" title="Naming precedence, in two lines">
            <p>
              If a skill and a command share a name, the skill takes precedence. Across scopes,
              enterprise overrides personal and <strong>personal overrides project</strong> &mdash;
              which is the reverse of settings precedence, and catches people out. Plugin skills are
              namespaced <code>plugin-name:skill-name</code> so they cannot collide at all.
            </p>
          </Callout>
        </Section>

        <Section id="naming" title="Where the name comes from">
          <Prose>
            <p>
              The <code>name</code> field is not what you type. For personal and project skills it
              only sets the display label; the command name comes from the directory or file name.
              This table is the one to keep on a slide, because every &ldquo;my command
              doesn&rsquo;t show up&rdquo; question is answered by a row in it.
            </p>
          </Prose>

          <Table
            head={["Where the file lives", "Command name comes from", "Example"]}
            rows={[
              [
                <>
                  Skill directory under <code>~/.claude/skills/</code> or{" "}
                  <code>.claude/skills/</code>
                </>,
                <>The directory name</>,
                <>
                  <code>.claude/skills/deploy-staging/SKILL.md</code> → <code>/deploy-staging</code>
                </>,
              ],
              [
                <>
                  Nested <code>.claude/skills/</code>, when the name clashes with another skill
                </>,
                <>
                  Subdirectory path relative to the working directory, then the skill directory name
                </>,
                <>
                  <code>apps/web/.claude/skills/deploy/SKILL.md</code> → <code>/apps/web:deploy</code>
                </>,
              ],
              [
                <>
                  File under <code>.claude/commands/</code>
                </>,
                <>File name without the extension</>,
                <>
                  <code>.claude/commands/deploy.md</code> → <code>/deploy</code>
                </>,
              ],
              [
                <>
                  Plugin <code>skills/</code> subdirectory
                </>,
                <>
                  Frontmatter <code>name</code> or the directory name, namespaced by plugin
                </>,
                <>
                  <code>my-plugin/skills/review/SKILL.md</code> → <code>/my-plugin:review</code>
                </>,
              ],
              [
                <>
                  Plugin root <code>SKILL.md</code>
                </>,
                <>
                  Frontmatter <code>name</code>, falling back to the plugin directory name
                </>,
                <>
                  <code>my-plugin/SKILL.md</code> with <code>name: review</code> →{" "}
                  <code>/my-plugin:review</code>
                </>,
              ],
            ]}
            caption="Reproduced from the Claude Code skills reference. Note that only plugin skills take their command name from the name field."
          />

          <Prose>
            <p>
              That second row is the monorepo answer. Project skills load from{" "}
              <code>.claude/skills/</code> in your starting directory and every parent up to the repo
              root, and nested directories are discovered on demand when you touch files inside them.
              On a name clash both stay available: <code>/deploy</code> runs the root one,{" "}
              <code>/apps/web:deploy</code> runs the nested one. That behavior requires v2.1.203 or
              later.
            </p>
          </Prose>

          <FileTree
            nodes={[
              {
                name: ".claude/",
                kind: "dir",
                accent: "command",
                children: [
                  {
                    name: "commands/",
                    kind: "dir",
                    note: "legacy single-file form, still fully supported",
                    children: [
                      { name: "fix-issue.md", note: "→ /fix-issue" },
                      { name: "pr-description.md", note: "→ /pr-description" },
                    ],
                  },
                  {
                    name: "skills/",
                    kind: "dir",
                    note: "recommended form",
                    accent: "skill",
                    children: [
                      {
                        name: "incident/",
                        kind: "dir",
                        note: "→ /incident",
                        children: [
                          { name: "SKILL.md" },
                          { name: "triage-checklist.md", note: "referenced from SKILL.md" },
                          { name: "scripts/", kind: "dir", children: [{ name: "collect-logs.sh" }] },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                name: "apps/web/.claude/skills/deploy/",
                kind: "dir",
                note: "→ /apps/web:deploy, discovered when you edit files under apps/web",
                accent: "command",
                children: [{ name: "SKILL.md" }],
              },
            ]}
            caption="Both trees coexist in the same repo. Nothing has to be migrated."
          />
        </Section>

        <Section id="frontmatter" title="The frontmatter that matters">
          <Prose>
            <p>
              Every field is optional. A command with no frontmatter at all is a valid command &mdash;
              the body is the prompt. But two fields do most of the work:{" "}
              <code>description</code> decides whether Claude ever reaches for it on its own, and{" "}
              <code>disable-model-invocation</code> decides whether it is allowed to.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={FIRST_SKILL}
            filename="~/.claude/skills/summarize-changes/SKILL.md"
            tone="good"
            label="Canonical shape"
            caption="Straight from the docs. No name field — the directory supplies /summarize-changes. The description is written as what + when, which is the whole reason auto-invocation works."
          />

          <Table
            head={["Field", "What it does", "Default"]}
            rows={[
              [
                <>
                  <code>description</code>
                </>,
                <>
                  What the skill does <em>and when to use it</em>. Claude reads this to decide
                  whether to invoke. Falls back to the first paragraph of the body if omitted.
                </>,
                <>first paragraph</>,
              ],
              [
                <>
                  <code>when_to_use</code>
                </>,
                <>
                  Extra trigger phrases and example requests, appended to <code>description</code>.
                  The combined text is truncated at 1,536 characters in the listing.
                </>,
                <>&mdash;</>,
              ],
              [
                <>
                  <code>name</code>
                </>,
                <>
                  Display label in skill listings. Does <strong>not</strong> set the command name
                  outside of plugins.
                </>,
                <>directory name</>,
              ],
              [
                <>
                  <code>argument-hint</code>
                </>,
                <>
                  What autocomplete shows after you type the slash. Example:{" "}
                  <code>[issue-number]</code> or <code>[filename] [format]</code>.
                </>,
                <>&mdash;</>,
              ],
              [
                <>
                  <code>arguments</code>
                </>,
                <>
                  Named positional arguments for <code>$name</code> substitution. Space-separated
                  string or a YAML list; names map to positions in order.
                </>,
                <>&mdash;</>,
              ],
              [
                <>
                  <code>disable-model-invocation</code>
                </>,
                <>
                  <code>true</code> stops Claude loading it on its own, and removes its description
                  from context entirely. Also blocks preloading into subagents.
                </>,
                <>
                  <code>false</code>
                </>,
              ],
              [
                <>
                  <code>user-invocable</code>
                </>,
                <>
                  <code>false</code> hides it from the <code>/</code> menu. Menu visibility only
                  &mdash; it does not block the Skill tool.
                </>,
                <>
                  <code>true</code>
                </>,
              ],
              [
                <>
                  <code>allowed-tools</code>
                </>,
                <>
                  Tools Claude may use <em>without asking</em> during the turn that invoked this
                  command. It grants; it does not restrict. Clears on your next message.
                </>,
                <>&mdash;</>,
              ],
              [
                <>
                  <code>disallowed-tools</code>
                </>,
                <>
                  Tools removed from the pool while the command is active. This is the field that
                  restricts. Also clears on your next message.
                </>,
                <>&mdash;</>,
              ],
              [
                <>
                  <code>model</code>
                </>,
                <>
                  Model to use while active, for the rest of the current turn. Accepts the same
                  values as <code>/model</code>, or <code>inherit</code>. Not saved to settings.
                </>,
                <>session model</>,
              ],
              [
                <>
                  <code>effort</code>
                </>,
                <>
                  <code>low</code>, <code>medium</code>, <code>high</code>, <code>xhigh</code> or{" "}
                  <code>max</code> while the command is active.
                </>,
                <>inherits</>,
              ],
              [
                <>
                  <code>paths</code>
                </>,
                <>
                  Glob patterns limiting when the skill is auto-activated. Comma-separated string or
                  YAML list.
                </>,
                <>&mdash;</>,
              ],
              [
                <>
                  <code>shell</code>
                </>,
                <>
                  Which shell runs <code>!</code>-prefixed commands: <code>bash</code> or{" "}
                  <code>powershell</code>.
                </>,
                <>
                  <code>bash</code>
                </>,
              ],
              [
                <>
                  <code>context</code>, <code>agent</code>, <code>background</code>
                </>,
                <>
                  <code>context: fork</code> runs the command in a forked subagent context;{" "}
                  <code>agent</code> picks which subagent type. Covered on{" "}
                  <Link href="/building/subagents">Subagents</Link>.
                </>,
                <>&mdash;</>,
              ],
              [
                <>
                  <code>hooks</code>
                </>,
                <>
                  Hooks scoped to this skill&rsquo;s lifecycle. See{" "}
                  <Link href="/building/hooks">Hooks</Link>.
                </>,
                <>&mdash;</>,
              ],
            ]}
            caption="From the skills frontmatter reference. Since v2.1.218 boolean fields also accept yes/no/on/off/1/0 in any case; before that, only true and false."
            dense
          />

          <SubHeading>Who can invoke it</SubHeading>

          <Table
            head={["Frontmatter", "You can invoke", "Claude can invoke", "In context when idle"]}
            rows={[
              [<>(default)</>, <>Yes</>, <>Yes</>, <>Description only</>],
              [
                <>
                  <code>disable-model-invocation: true</code>
                </>,
                <>Yes</>,
                <>No</>,
                <>Nothing at all</>,
              ],
              [
                <>
                  <code>user-invocable: false</code>
                </>,
                <>No</>,
                <>Yes</>,
                <>Description only</>,
              ],
            ]}
            dense
          />

          <Prose>
            <p>
              The docs&rsquo; own advice for <code>disable-model-invocation: true</code> is worth
              quoting at a team: use it for anything with side effects, like <code>/commit</code>,{" "}
              <code>/deploy</code> or <code>/send-slack-message</code>. You do not want Claude
              deciding to deploy because your code looks ready. The secondary effect is a context
              win &mdash; a manual-only command costs zero tokens until you type it.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={MANUAL_ONLY}
            filename=".claude/skills/commit/SKILL.md"
            tone="good"
            label="Side effects → manual only"
            caption="allowed-tools pre-approves exactly these three git operations for one turn, so /commit does not stop to ask three times. Anything outside the list still goes through your normal permission rules."
          />

          <Callout variant="danger" title="allowed-tools in a project command is a trust decision">
            <p>
              For skills checked into a repo&rsquo;s <code>.claude/skills/</code>,{" "}
              <code>allowed-tools</code> only takes effect after you accept the workspace trust
              dialog &mdash; but once you do, a command can grant itself broad tool access without
              asking again. <code>allowed-tools: Bash(*)</code> in a file you cloned from a stranger
              is a remote code execution primitive with a friendly name. Read the frontmatter of
              project commands before you trust a repository, and review changes to them in PR like
              you would review a CI config.
            </p>
          </Callout>
        </Section>

        <Section id="arguments" title="Arguments">
          <Prose>
            <p>
              Everything after the command name is the argument string. You can take it whole, by
              position, or by name.
            </p>
          </Prose>

          <Table
            head={["Placeholder", "Expands to"]}
            rows={[
              [
                <>
                  <code>$ARGUMENTS</code>
                </>,
                <>
                  The full argument string as typed. If it does not appear anywhere in the body, the
                  arguments are appended as <code>ARGUMENTS: &lt;value&gt;</code> instead.
                </>,
              ],
              [
                <>
                  <code>$ARGUMENTS[N]</code>
                </>,
                <>
                  One argument by <strong>0-based</strong> index. <code>$ARGUMENTS[0]</code> is the
                  first.
                </>,
              ],
              [
                <>
                  <code>$N</code>
                </>,
                <>
                  Shorthand for the same thing. <code>$0</code> is the first argument,{" "}
                  <code>$1</code> the second.
                </>,
              ],
              [
                <>
                  <code>$name</code>
                </>,
                <>
                  A name declared in the <code>arguments</code> frontmatter, mapped to its position.
                </>,
              ],
              [
                <>
                  <code>${"{CLAUDE_SKILL_DIR}"}</code>
                </>,
                <>
                  The directory holding this <code>SKILL.md</code>. Substituted in the body{" "}
                  <em>and</em> in Bash rules inside <code>allowed-tools</code>.
                </>,
              ],
              [
                <>
                  <code>${"{CLAUDE_PROJECT_DIR}"}</code>
                </>,
                <>The project root — the same path hooks and MCP servers receive.</>,
              ],
              [
                <>
                  <code>${"{CLAUDE_SESSION_ID}"}</code>, <code>${"{CLAUDE_EFFORT}"}</code>
                </>,
                <>The current session ID; the current effort level.</>,
              ],
            ]}
            dense
          />

          <Callout variant="warn" title="Indexes are 0-based, unlike your shell">
            <p>
              <code>$0</code> is the <strong>first</strong> argument, not the command name. Older
              Claude Code material and every shell script you have ever written say otherwise. If you
              are porting a command written against the old docs, every positional reference in it is
              off by one. Test with a throwaway command before you trust a migration.
            </p>
          </Callout>

          <CodeBlock
            lang="markdown"
            code={POSITIONAL}
            filename=".claude/skills/migrate-component/SKILL.md"
            caption="/migrate-component SearchBar React Vue → $0=SearchBar, $1=React, $2=Vue. Indexed arguments use shell-style quoting, so /my-skill &quot;hello world&quot; second gives $0=hello world."
          />

          <Prose>
            <p>Three rules that only bite once you have real commands:</p>
            <ul>
              <li>
                An <strong>indexed</strong> placeholder with no matching argument stays in the text
                unchanged &mdash; Claude reads a literal <code>$2</code>. A <strong>named</strong>{" "}
                placeholder with no matching argument expands to an empty string. Named arguments
                degrade quietly; positional ones degrade loudly.
              </li>
              <li>
                Escape a literal dollar before a digit or a declared name with a backslash:{" "}
                <code>\$1.00</code> renders as <code>$1.00</code>.
              </li>
              <li>
                Since v2.1.199 you can stack commands. Typing{" "}
                <code>/write-tests /fix-issue 123</code> loads both and passes the trailing{" "}
                <code>123</code> to each. Expansion covers the first command plus up to five more,
                and stops at the first token that is not an inline user-invocable skill.
              </li>
            </ul>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={NAMED_ARGS}
            filename=".claude/skills/cherry-pick/SKILL.md"
            caption="Named and positional forms resolve from the same argument list, so you can use $0 inside a shell injection and $sha in the prose. Naming them makes the body readable a year later."
          />
        </Section>

        <Section id="injection" title="Injecting real data before Claude reads anything">
          <Prose>
            <p>
              This is the feature that turns a saved prompt into something useful. The{" "}
              <code>!`command`</code> syntax runs a shell command{" "}
              <strong>before the command body is sent to Claude</strong>. The output replaces the
              placeholder, so Claude receives actual data, not an instruction to go and fetch it.
            </p>
            <p>
              The difference is not cosmetic. Without injection, &ldquo;summarize my
              changes&rdquo; costs a tool call, a permission prompt, and a round trip. With it, the
              diff is simply already there in the first message Claude sees.
            </p>
          </Prose>

          <Figure
            title="What happens between Enter and Claude reading a word"
            caption="Substitution runs once over the original file. Command output is not re-scanned, so a command cannot emit a placeholder for a later pass. That is also your safety net: injected data can't smuggle in another injection."
          >
            <ol className="min-w-[560px] space-y-2">
              {[
                {
                  n: "1",
                  h: "Arguments are substituted",
                  s: "$ARGUMENTS, $0, $name and ${CLAUDE_*} are replaced — including inside the shell commands below",
                },
                {
                  n: "2",
                  h: "Every !`command` runs in your shell",
                  s: "sequentially, on your machine, with your credentials — Claude has not been called yet",
                },
                {
                  n: "3",
                  h: "Output replaces each placeholder",
                  s: "and @path references pull their file contents in",
                },
                {
                  n: "4",
                  h: "The rendered result enters the conversation",
                  s: "as one message that stays for the rest of the session — the file is not re-read on later turns",
                },
              ].map((s) => (
                <li
                  key={s.n}
                  className="flex items-start gap-3 rounded-lg border border-line bg-surface p-3"
                >
                  <span className="mt-[2px] flex size-6 shrink-0 items-center justify-center rounded-full bg-command-soft font-mono text-[11px] font-semibold text-command">
                    {s.n}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-semibold leading-snug text-fg">
                      {s.h}
                    </span>
                    <span className="mt-0.5 block text-[12px] leading-snug text-faint">{s.s}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Figure>

          <CodeBlock
            lang="markdown"
            code={INJECTION}
            filename="the four syntaxes, in one file"
            caption="The inline form is only recognized when ! starts a line or immediately follows whitespace. KEY=!`cmd` is left as literal text and does not run — which is occasionally what you want, and more often a bug you spend ten minutes on."
          />

          <Callout variant="warn" title="Injection is unbounded by default">
            <p>
              <code>!`git diff`</code> on a 400-file branch drops 400 files of diff into your context
              before Claude has done anything. There is no truncation, no summarization, no warning.
              Bound your injections at the source: pathspec exclusions for lockfiles and snapshots,{" "}
              <code>--stat</code> before the full diff, <code>| head -50</code> on anything that
              could run long. A command that reliably eats half your context window gets abandoned
              inside a week.
            </p>
          </Callout>

          <Prose>
            <p>
              For a shared repo or a regulated environment there is a kill switch. Setting{" "}
              <code>disableSkillShellExecution</code> replaces every injected command with{" "}
              <code>[shell command execution disabled by policy]</code>. It applies to user, project,
              plugin and additional-directory skills; bundled and managed skills are unaffected. Its
              natural home is managed settings.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={KILL_SWITCH}
            filename=".claude/settings.json"
            caption="Most useful pushed from managed settings, where a user cannot turn it back on."
          />
        </Section>

        <Section id="scope" title="Personal, project, and why project wins the argument">
          <Prose>
            <p>
              A command in <code>~/.claude/</code> is yours, in every repo. A command in{" "}
              <code>.claude/</code> is the repo&rsquo;s, for everyone who clones it. The mechanics are
              a one-line difference; the organizational effect is not.
            </p>
          </Prose>

          <Grid cols={2}>
            <Card eyebrow="~/.claude/skills/" title="Personal scope" accent="command">
              <p>
                Right for anything about how <em>you</em> work: your scratch-notes format, your
                preferred review depth, a command that talks to a tool only you have installed. It
                also makes a good staging area &mdash; write it personally, use it for a fortnight,
                promote it when it survives.
              </p>
            </Card>
            <Card eyebrow=".claude/skills/ (committed)" title="Project scope" accent="skill">
              <p>
                Right for anything about how <em>this codebase</em> works. The command arrives with
                the clone, evolves in PRs, and the improvement one person makes on Tuesday is
                everyone&rsquo;s on Wednesday. This is where the compounding is.
              </p>
            </Card>
          </Grid>

          <Prose>
            <p>
              The team win is not that everyone gets the command. It is that the command becomes
              reviewable. A private prompt in someone&rsquo;s notes app cannot be corrected; a
              committed <code>SKILL.md</code> gets a comment on line 14 saying &ldquo;we stopped
              deploying like this in March.&rdquo; Your commands directory ends up recording how the
              team actually works, which is the same reason it rots when nobody maintains it.
            </p>
            <p>
              Two mechanisms are worth knowing before you commit anything. A skill directory can be a{" "}
              <strong>symlink</strong> to a shared skills repo &mdash; Claude Code follows it, reads{" "}
              <code>SKILL.md</code> from the target, and loads the skill once even if it is reachable
              from several locations. And if you want to hide or quiet a skill you do not own,{" "}
              <code>skillOverrides</code> does it from settings without editing the file.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={OVERRIDES}
            filename=".claude/settings.local.json"
            caption='Four values: "on", "name-only", "user-invocable-only", "off". Anything absent is treated as "on". The /skills menu writes this file for you — press Space to cycle a skill, Enter to save. Plugin skills are not affected; manage those with /plugin.'
          />
        </Section>

        <Section id="builtins" title="Built-in commands worth teaching">
          <Prose>
            <p>
              There are well over eighty built-ins. Nobody needs eighty. These are the ones that
              change how a session goes, grouped by the moment you would reach for them. Entries
              marked <strong>[Skill]</strong> are bundled skills &mdash; a prompt handed to Claude,
              which is why a project skill of the same name overrides them.
            </p>
          </Prose>

          <Table
            head={["Purpose", "Command", "What it does"]}
            rows={[
              [
                <>Session control</>,
                <>
                  <code>/clear</code>
                </>,
                <>
                  Start a new conversation with empty context. The cheapest context management there
                  is. Aliases: <code>/reset</code>, <code>/new</code>.
                </>,
              ],
              [
                <></>,
                <>
                  <code>/compact [instructions]</code>
                </>,
                <>
                  Summarize the conversation so far to free context. Takes focus instructions. Unlike{" "}
                  <code>/clear</code>, it reads what it summarizes, so it is a real request.
                </>,
              ],
              [
                <></>,
                <>
                  <code>/rewind</code>
                </>,
                <>
                  Opens the rewind menu (or press <Kbd>Esc</Kbd> twice on an empty prompt). Pick a
                  message, then choose to restore code and conversation, restore just one of them, or
                  summarize from or up to that point. Aliases: <code>/checkpoint</code>,{" "}
                  <code>/undo</code>.
                </>,
              ],
              [
                <></>,
                <>
                  <code>/resume [session]</code>
                </>,
                <>
                  Resume a conversation by ID or name, or open the session picker. Alias:{" "}
                  <code>/continue</code>.
                </>,
              ],
              [
                <></>,
                <>
                  <code>/plan [description]</code>
                </>,
                <>
                  Enter plan mode directly from the prompt: research, propose an approach, wait for
                  approval before implementing. Pass a description to enter plan mode and start on
                  that task immediately.
                </>,
              ],
              [
                <>Context</>,
                <>
                  <code>/context [all]</code>
                </>,
                <>
                  Visualize what is eating your context window as a colored grid, with optimization
                  suggestions and capacity warnings. Run it before you theorize about token cost.
                </>,
              ],
              [
                <></>,
                <>
                  <code>/memory</code>
                </>,
                <>
                  Edit your <code>CLAUDE.md</code> memory files, across user and project scope. See{" "}
                  <Link href="/foundations/context">CLAUDE.md &amp; context engineering</Link>.
                </>,
              ],
              [
                <></>,
                <>
                  <code>/add-dir &lt;path&gt;</code>
                </>,
                <>
                  Add a working directory for the session. Note that skills inside an added
                  directory&rsquo;s <code>.claude/skills/</code> load too &mdash; a documented
                  exception to the &ldquo;file access only&rdquo; rule.
                </>,
              ],
              [
                <>Config</>,
                <>
                  <code>/permissions</code>
                </>,
                <>
                  Manage allow, ask and deny rules for tool permissions. Opens an interactive dialog
                  showing rules by scope, where you can add or remove rules and manage working
                  directories. Alias: <code>/allowed-tools</code>.
                </>,
              ],
              [
                <></>,
                <>
                  <code>/config</code>, <code>/model</code>, <code>/effort</code>
                </>,
                <>
                  Settings interface; switch model and save it as your default; set the effort level.
                </>,
              ],
              [
                <></>,
                <>
                  <code>/hooks</code>, <code>/mcp</code>, <code>/agents</code>
                </>,
                <>
                  View hook configurations; manage MCP connections and OAuth; a pointer to creating
                  subagents (as of v2.1.198 <code>/agents</code> prints a reminder rather than
                  opening an editor).
                </>,
              ],
              [
                <>Git and review</>,
                <>
                  <code>/diff</code>
                </>,
                <>
                  Interactive diff viewer over uncommitted changes and per-turn diffs. The fastest way
                  to see what Claude actually did.
                </>,
              ],
              [
                <></>,
                <>
                  <code>/code-review</code> <em>[Skill]</em>
                </>,
                <>
                  Review the current diff for correctness bugs and cleanup opportunities. Takes an
                  effort level and <code>--fix</code>. Runs only when you invoke it.
                </>,
              ],
              [
                <></>,
                <>
                  <code>/review</code>
                </>,
                <>Fast single-pass, read-only review of a GitHub pull request.</>,
              ],
              [
                <></>,
                <>
                  <code>/security-review</code>
                </>,
                <>Check the diff for security vulnerabilities.</>,
              ],
              [
                <></>,
                <>
                  <code>/init</code>
                </>,
                <>
                  Initialize the project with a <code>CLAUDE.md</code> guide. Available through the
                  Skill tool, unlike most built-ins.
                </>,
              ],
              [
                <>Diagnostics</>,
                <>
                  <code>/doctor</code> <em>[Skill]</em>
                </>,
                <>
                  Setup checkup that can also fix things: install health, unparseable settings, slow
                  hooks, and &mdash; the reason it belongs on this page &mdash; unused skills, MCP
                  servers and plugins measured against their context cost.
                </>,
              ],
              [
                <></>,
                <>
                  <code>/usage</code>
                </>,
                <>
                  Token usage and cost. Aliases: <code>/cost</code> and <code>/stats</code>. The
                  per-skill, per-subagent and per-MCP-server attribution appears on Pro, Max, Team
                  and Enterprise plans.
                </>,
              ],
              [
                <></>,
                <>
                  <code>/export</code>, <code>/bug</code>
                </>,
                <>
                  Export the conversation as plain text; report a bug or share the conversation.
                </>,
              ],
            ]}
            caption="From the built-in commands reference. Descriptions abbreviated; run /help for the live list on your version."
          />

          <Callout variant="note" title="A project skill can replace a built-in">
            <p>
              A skill at any scope overrides a bundled skill with the same name. So{" "}
              <code>.claude/skills/code-review/SKILL.md</code> replaces the shipped{" "}
              <code>/code-review</code> for everyone on the repo. That is a genuinely good move when
              your team has house review rules &mdash; and a genuinely confusing one if you do it
              without telling anybody.
            </p>
          </Callout>
        </Section>

        <Section id="three-commands" title="Three commands a team would actually use">
          <Prose>
            <p>
              Not toys. Each of these does real work in the injection step, so Claude&rsquo;s first
              token is already informed. All three are <code>disable-model-invocation: true</code>,
              because all three have consequences and you want to pick the moment.
            </p>
          </Prose>

          <SubHeading>1. The PR description writer</SubHeading>
          <Prose>
            <p>
              The one that pays for itself fastest, because the alternative is a human writing
              &ldquo;various fixes&rdquo; at 6pm. Note the pathspec exclusions in the diff line: the
              lockfile and the snapshots are the reason naive versions of this command blow up.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={PR_DESCRIPTION}
            filename=".claude/skills/pr-description/SKILL.md"
            tone="good"
            label="Real"
            caption="Four injections and one file import. The @.github/pull_request_template.md line pulls your existing template in, so the output already matches what reviewers expect — drop that line if your repo has no template, or the reference resolves to nothing useful."
          />

          <SubHeading>2. The ticket-to-branch starter</SubHeading>
          <Prose>
            <p>
              This one exists to kill a specific bad habit: starting work on a dirty tree, on the
              wrong branch, from a ticket nobody re-read. Step 1 is a hard stop rather than a
              cleanup, because the one thing worse than a dirty tree is an agent that tidied it for
              you.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={START_TICKET}
            filename=".claude/skills/start-ticket/SKILL.md"
            tone="good"
            label="Real"
            caption="arguments: [issue] gives you $issue in the prose while $0 does the work inside the injection. The last line matters as much as the first — a starter command that starts editing is a starter command people stop using."
          />

          <SubHeading>3. Incident triage</SubHeading>
          <Prose>
            <p>
              The 3am command. Everything a human would go and look up is already in the prompt, the
              ordering is fixed so nobody skips correlation, and the tool grant is deliberately
              read-only: <code>git log</code>, <code>git tag</code>, <code>gh run list</code>,{" "}
              <code>gh issue list</code>. No write verb appears in <code>allowed-tools</code>, and
              the body says out loud that a human presses the button.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={INCIDENT}
            filename=".claude/skills/incident/SKILL.md"
            tone="good"
            label="Real"
            caption="Invoke as /incident checkout &quot;3 hours ago&quot; — shell-style quoting keeps the window as one argument. effort: high applies for this turn only and is not saved to settings."
          />

          <Callout variant="tip" title="Write the command after the third time, not the first">
            <p>
              The commands that survive are transcriptions of something you already did by hand and
              got right. Do the PR description manually three times, notice which four things you
              always paste in, and <em>then</em> write the injections. Commands authored
              speculatively encode a workflow that was never tested against reality, which is exactly
              how you end up with the next section.
            </p>
          </Callout>
        </Section>

        <Section id="rot" title="The commands directory nobody uses">
          <Prose>
            <p>
              Here is the failure mode, and it is close to universal. Someone has a productive
              afternoon and writes eleven commands. Four of them are good. Three encode a deploy
              process that changed two quarters ago. Two call a CLI the team no longer installs. Two
              were written for a service that has since been split in half. Nobody deletes any of
              them, because deleting someone else&rsquo;s work feels rude and none of them are
              obviously broken until you run one.
            </p>
            <p>
              Six months later the directory is archaeology. New joiners type <code>/</code>, see
              eleven options, cannot tell which four are load-bearing, try one at random, get a stale
              answer, and quietly go back to typing prompts by hand. The commands did not fail
              loudly. They failed by being untrustworthy, which is worse, because there is no error
              message for it.
            </p>
          </Prose>

          <Callout variant="warn" title="Dead commands are not free — they evict the live ones">
            <p>
              Anything auto-invocable spends part of the skill listing budget, which defaults to
              roughly 1% of the model&rsquo;s context window with a 1,536-character cap per entry.
              When the listing overflows, Claude Code drops descriptions{" "}
              <strong>starting with the skills you invoke least</strong>. Read that twice: your dead
              commands are competing with your good ones for the same budget, and the good ones lose
              their descriptions once the dead ones are numerous enough. Overlapping stale commands
              also make triggering worse &mdash; three half-matching descriptions means Claude picks
              one, or none.
            </p>
          </Callout>

          <Prose>
            <p>
              The fixes are boring and they work:
            </p>
          </Prose>

          <Checklist
            title="Keeping a commands directory honest"
            items={[
              <>
                <strong>Run <code>/doctor</code> on a schedule.</strong> It reports unused skills,
                MCP servers and plugins against their context cost, and asks before it changes
                anything. Once a quarter is enough to keep the rot from compounding.
              </>,
              <>
                <strong>Delete instead of deprecating.</strong> It is in git. A command that is
                &ldquo;probably still fine&rdquo; is the exact thing that erodes trust in all the
                others.
              </>,
              <>
                <strong>Make injections fail loudly.</strong> A command whose{" "}
                <code>!`command`</code> calls a CLI nobody installs should produce an obvious error
                in the injected block, not a silent empty section that Claude cheerfully reasons
                around.
              </>,
              <>
                <strong>One command per deliverable, not per verb.</strong> Anthropic&rsquo;s own
                skills split by output artifact rather than by capability, precisely to stop
                descriptions half-matching each other.
              </>,
              <>
                <strong>
                  Use <code>skillOverrides: &quot;off&quot;</code> when you cannot delete.
                </strong>{" "}
                For a repo you do not own, hide the stale entries from your own <code>/</code> menu
                rather than living with them.
              </>,
              <>
                <strong>Give every command an owner in the frontmatter description.</strong> Not a
                documented field &mdash; just write it in the description or a comment. An unowned
                command is a command nobody will ever delete.
              </>,
            ]}
          />

          <Prose>
            <p>
              One more mechanical trap while you are auditing. Claude Code watches skill directories,
              so adding, editing or removing a skill under <code>~/.claude/skills/</code> or the
              project <code>.claude/skills/</code> takes effect in the current session without a
              restart. But creating a <em>top-level</em> skills directory that did not exist when the
              session started does require restarting &mdash; which is why your very first command
              appears not to work.
            </p>
          </Prose>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            <code>.claude/commands/deploy.md</code> and <code>.claude/skills/deploy/SKILL.md</code>{" "}
            both give you <code>/deploy</code>. Pick the directory form when you need files next to
            the prompt; otherwise the flat file is fine and always was.
          </>,
          <>
            The <code>name</code> field does not name your command. The directory or filename does
            &mdash; except in plugins.
          </>,
          <>
            <code>disable-model-invocation: true</code> for anything with side effects. It stops
            Claude deploying on a hunch and costs zero context until you type the command.
          </>,
          <>
            <code>!`command`</code> runs before Claude sees anything, which is the whole value &mdash;
            and it is unbounded, so put the limits in the shell command yourself.
          </>,
          <>
            Indexes are 0-based: <code>$0</code> is the first argument. Every command ported from
            older docs is off by one.
          </>,
          <>
            Commit them. A private prompt cannot be reviewed; a committed one gets corrected. Then
            delete the stale ones, because they spend the same listing budget as the good ones.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Extend Claude with skills",
            href: "https://code.claude.com/docs/en/skills",
            note: "the commands-merged-into-skills statement, frontmatter reference, command-name derivation table, substitutions, dynamic injection, skillOverrides",
          },
          {
            title: "Claude Code docs — Slash commands (built-ins)",
            href: "https://code.claude.com/docs/en/commands",
            note: "the full built-in command list, bundled-skill markers, and the /doctor, /context, /permissions descriptions used above",
          },
          {
            title: "Claude Code docs — The .claude directory",
            href: "https://code.claude.com/docs/en/claude-directory",
            note: "layout of commands/ and skills/, and the fix-issue.md single-file example",
          },
          {
            title: "Claude Code docs — Features overview",
            href: "https://code.claude.com/docs/en/features-overview",
            note: "the comparison table confirming skills support @path imports the same way CLAUDE.md does",
          },
          {
            title: "Claude Code docs — Settings",
            href: "https://code.claude.com/docs/en/settings",
            note: "disableSkillShellExecution, skillListingBudgetFraction and the skill listing budget",
          },
          {
            title: "Claude Code docs — Permissions",
            href: "https://code.claude.com/docs/en/permissions",
            note: "Skill(name) and Skill(name *) rules, and how allowed-tools interacts with them",
          },
          {
            title: "Claude Code docs — Working with large codebases",
            href: "https://code.claude.com/docs/en/large-codebases",
            note: "per-directory skills in a monorepo and nested discovery",
          },
          {
            title: "Claude Code docs — Subagents",
            href: "https://code.claude.com/docs/en/sub-agents",
            note: "context: fork and the agent field referenced in the frontmatter table",
          },
          {
            title: "Agent Skills specification",
            href: "https://agentskills.io/specification",
            note: "the open standard behind SKILL.md, which Claude Code extends with invocation control and injection",
          },
        ]}
      />

      <PageNav href="/building/slash-commands" />
    </>
  );
}
