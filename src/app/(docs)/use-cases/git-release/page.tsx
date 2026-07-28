import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader, Section, SubHeading, Prose, Callout, Steps, Step, Table, Checklist,
  PromptBox, FileTree, Takeaways, Sources, PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Git & release workflow",
  description:
    "The plumbing around shipping: commit messages worth reading, PR descriptions built from the real diff, release notes from a tag range, conflict resolution that does not quietly lie to you, and worktrees that do not become chaos.",
};

/* -------------------------------------------------------------------------- */
/* Setup                                                                       */
/* -------------------------------------------------------------------------- */

const ATTRIBUTION = `{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",

  "attribution": {
    "commit": "Assisted-By: Claude Code",
    "pr": ""
  }
}`;

const ATTRIBUTION_OFF = `{
  "attribution": {
    "commit": "",
    "pr": "",
    "sessionUrl": false
  }
}`;

const GIT_PERMISSIONS = `{
  "permissions": {
    "deny": [
      "Bash(git push --force *)",
      "Bash(git push -f *)",
      "Bash(git push --mirror *)",
      "Bash(git push --delete *)",
      "Bash(git reset --hard *)",
      "Bash(git rebase -i *)",
      "Bash(git filter-branch *)",
      "Bash(git commit --no-verify *)",
      "Bash(git commit -n *)",
      "Bash(git tag -d *)",
      "Bash(gh release delete *)"
    ],

    "ask": [
      "Bash(git push *)",
      "Bash(git merge *)",
      "Bash(git rebase *)",
      "Bash(git cherry-pick *)",
      "Bash(git revert *)",
      "Bash(git tag *)",
      "Bash(gh pr merge *)",
      "Bash(gh release create *)"
    ],

    "allow": [
      "Bash(git status *)",
      "Bash(git diff *)",
      "Bash(git log *)",
      "Bash(git show *)",
      "Bash(git blame *)",
      "Bash(git for-each-ref *)",
      "Bash(git add *)",
      "Bash(git commit *)",
      "Bash(git fetch *)",
      "Bash(git switch *)",
      "Bash(git stash *)",
      "Bash(git worktree list)",
      "Bash(gh pr view *)",
      "Bash(gh pr diff *)",
      "Bash(gh issue view *)"
    ]
  }
}`;

const GUARDRAIL_HOOK = `#!/usr/bin/env bash
# .claude/hooks/git-guardrail.sh — PreToolUse, matcher "Bash"
# Exit 2 is the ONLY exit code that blocks the tool call. Exit 1 is treated as a
# non-blocking error, which means the push you meant to stop goes through anyway.
set -uo pipefail

CMD=$(jq -r '.tool_input.command // empty')
[ -z "$CMD" ] && exit 0

block() { printf '%s\\n' "$1" >&2; exit 2; }
has()   { grep -Eq -- "$1" <<<"$CMD"; }   # POSIX classes, not \\b: BSD grep on macOS

if has '(^|[;&|]|[[:space:]])git[[:space:]]+push([[:space:]]|$)'; then
  # Every spelling of force push the model actually produces, including the
  # leading-plus refspec, which reads like an ordinary push and is not.
  has '--force([[:space:]]|$)|[[:space:]]-f([[:space:]]|$)|--mirror|[[:space:]]\\+[A-Za-z0-9_/.-]+' \\
    && block "Blocked: force push. Rebase onto the remote and push normally, or do it by hand."

  has '(^|[[:space:]])(main|master|release/[^[:space:]]+)([[:space:]]|$)' \\
    && block "Blocked: direct push to a protected branch. Open a pull request."
fi

# Skipping the hooks the team agreed to run.
has 'git[[:space:]]+(commit|push)[[:space:]].*(--no-verify|[[:space:]]-n([[:space:]]|$))' \\
  && block "Blocked: --no-verify. If the pre-commit hook fails, fix what it is complaining about."

# History rewrites that no teammate's clone can undo for you.
has 'git[[:space:]]+(filter-branch|filter-repo)([[:space:]]|$)|git[[:space:]]+reflog[[:space:]]+expire' \\
  && block "Blocked: history rewrite. That one is a human decision."

exit 0`;

const HOOK_WIRING = `{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/git-guardrail.sh",
            "timeout": 5
          }
        ]
      }
    ]
  }
}`;

const CLAUDE_MD = `## Git etiquette

- Branch names: \`<ticket-id>-<three-word-slug>\`, lowercase. Never work on main.
- Commit subjects follow Conventional Commits: \`type(scope): subject\`, imperative,
  under 72 characters. Allowed types: feat, fix, perf, refactor, test, docs, build, ci, chore.
- The body answers **why**, not what. The diff already says what.
- One logical change per commit. If the subject needs an "and", split it.
- Never commit with --no-verify. If the pre-commit hook fails, fix the cause.
- Never push to main, and never force push anything. Ask me instead.
- Reference the ticket in the PR body, not in every commit subject.`;

/* -------------------------------------------------------------------------- */
/* The three commands                                                          */
/* -------------------------------------------------------------------------- */

const COMMIT_CMD = `---
name: commit
description: Stage the current work and write a conventional-commit message from the real diff.
argument-hint: [what this change is for]
disable-model-invocation: true
allowed-tools: Bash(git status *) Bash(git diff *) Bash(git log *) Bash(git add *) Bash(git commit *)
---

## Working tree

!\`git status --short --branch\`

## Already staged

!\`git diff --cached --stat\`

## Not staged yet

!\`git diff --stat\`
!\`git ls-files --others --exclude-standard | head -20\`

## The change itself

!\`git diff HEAD --unified=3 -- ':!*.lock' ':!*-lock.json' ':!*.snap' ':!dist/**' | head -400\`

## How this repo writes commit subjects

!\`git log --no-merges --pretty=format:'%s' -20\`

## Intent, if I gave you one

$ARGUMENTS

## Your task

1. **Decide what belongs in this commit.** If the diff above contains more than
   one logical change, say so, propose the split, and stop. Do not stage
   anything until I answer.
2. If it is one change, stage exactly the files that implement it:
   \`git add <paths>\`. Never \`git add -A\`, never \`git add .\` — the working tree
   above shows you what else is lying around.
3. Write the message in Conventional Commits form, matching the subject style
   in the log above:

       type(scope): imperative subject under 72 chars

       Why this change exists. What the reader would otherwise have to
       reconstruct from the diff: the constraint, the bug's actual cause,
       the option you rejected and why.

       Refs: <ticket-id>

4. Never invent a ticket id. If the Intent section is empty and no branch name
   contains one, leave the Refs line out.
5. Commit. Do not push. Do not add --no-verify, ever: if the pre-commit hook
   fails, show me its output and stop.`;

const PR_CMD = `---
name: pr
description: Open a draft pull request whose description is written from the real diff and the linked ticket.
argument-hint: <ticket-id>
arguments: [ticket]
disable-model-invocation: true
allowed-tools: Bash(git *) Bash(gh issue view *) Bash(gh pr create *) Bash(gh pr view *)
---

## Branch, and what it is ahead of

!\`git rev-parse --abbrev-ref HEAD\`
!\`git fetch --quiet origin && git log --oneline --no-merges origin/main..HEAD\`

## Shape of the change

!\`git diff --stat origin/main...HEAD\`

## The diff a reviewer will actually read

!\`git diff --unified=3 origin/main...HEAD -- ':!*.lock' ':!*-lock.json' ':!*.snap' ':!**/__snapshots__/**' | head -600\`

## Ticket $ticket

!\`gh issue view $0 --json number,title,body,labels 2>/dev/null || echo "No GitHub issue $0. Treat $0 as an external ticket key: put it in the Refs line and do not invent its contents."\`

## House template

@.github/pull_request_template.md

## Your task

1. Fill the template above from the diff, not from the commit subjects. Commit
   subjects are what the author intended; the diff is what shipped.
2. The summary is two sentences and explains **why** this exists. A reviewer who
   has never seen the branch should be able to decide whether to care.
3. List the behavior changes a human can verify by clicking or curling. Skip
   pure refactors — say "no behavior change" once and move on.
4. Under Risk, name the specific thing that breaks if this is wrong and the
   rollback: revert, flag flip, or migration-down. "Low risk" alone is not an
   answer.
5. If the diff touches \`migrations/\`, \`.github/workflows/\`, or anything under
   \`infra/\`, add a line at the top: **Needs a named reviewer.**
6. Write the body to \`.git/PR_BODY.md\` — inside .git, so it can never be
   committed by accident — then run:

       gh pr create --draft --title "<same form as the commit subject>" \\
         --body-file .git/PR_BODY.md

7. Print the PR URL and stop. Do not mark it ready for review, do not request
   reviewers, do not merge.`;

const RELEASE_CMD = `---
name: release-notes
description: Draft release notes for a tag range from its commits, merged PRs and diff.
argument-hint: <from-ref> <to-ref, e.g. HEAD>
arguments: [from, to]
disable-model-invocation: true
allowed-tools: Bash(git *) Bash(gh pr list *)
---

## Recent tags, for context

!\`git for-each-ref --sort=-creatordate --format='%(refname:short)  %(creatordate:short)  %(subject)' refs/tags | head -10\`

## Commits in $from..$to

!\`git log --pretty=format:'%h %s' $0..$1 | head -300\`

## Pull requests merged since $from was cut

\`\`\`!
SINCE=$(git log -1 --format=%cs "$0")
gh pr list --state merged --limit 100 --search "merged:>=$SINCE" \\
  --json number,title,labels,author \\
  --jq '.[] | [.number, .title, ([.labels[].name] | join("|")), .author.login] | @tsv'
\`\`\`

## What moved on disk

!\`git diff --stat $0..$1 -- ':!*.lock' ':!*-lock.json'\`

## Public surface and data shape

!\`git diff --unified=0 $0..$1 -- '**/*.d.ts' 'openapi.yaml' 'migrations/**' | head -200\`

## House style — the last two entries of the changelog

!\`head -60 CHANGELOG.md\`

## Your task

Draft the notes for $from..$to in the same shape as the entries above.

1. **Group by what a user experiences**, not by commit type. "Faster invoice
   export" is a group; "refactor" is not. Anything with no user-visible effect
   goes in a single trailing line: "plus N internal changes".
2. **Lead with breaking changes and migrations.** If the diff touches
   \`migrations/\` or removes anything from the public surface above, that goes
   first, with the upgrade step spelled out.
3. Every entry cites its PR number. An entry you cannot attach a PR or commit
   to does not go in.
4. **Do not classify from the subject line alone.** If a commit says "fix flake"
   and the diff changes real behavior, list it under a question at the bottom
   rather than guessing which section it belongs in.
5. Write the draft to \`RELEASE_NOTES.md\` in the repo root. Do not tag, do not
   push, do not run \`gh release create\`.`;

/* -------------------------------------------------------------------------- */
/* Commit message before / after                                               */
/* -------------------------------------------------------------------------- */

const COMMIT_BAD = `Update invoice code

- updated listInvoices
- fixed the limit thing
- added a test

🤖 Generated with Claude Code`;

const COMMIT_GOOD = `fix(invoices): scope the invoice list query to the caller's tenant

listInvoices queried the invoices table directly, so any authenticated
user could read every tenant's rows by hitting /api/invoices. The route
predates withTenant() and was never migrated when the rest of src/api
was, in 0c31f9a.

Also clamps ?limit, which was passed to the query unvalidated —
?limit=1000000 was a full table scan behind an authenticated endpoint.

Rejected the alternative of adding a tenant_id filter inline: every other
query in src/api goes through withTenant(), and a second pattern is how
this bug happened the first time.

Refs: PROJ-1421`;

/* -------------------------------------------------------------------------- */
/* History archaeology                                                         */
/* -------------------------------------------------------------------------- */

const ARCHAEOLOGY = `# Which commits changed the number of times this string appears?
# The pickaxe. This is the one people do not know, and it is the good one.
git log -S'withTenant' --oneline -- src/api/

# Same idea, but a regex, and show the diffs
git log -G'retryCount\\s*=' -p --oneline -- src/queue/

# The entire history of one function, following it across renames
git log -L :listInvoices:src/api/invoices.ts

# Who last touched these lines — ignoring whitespace, following code that moved
# in from other files. Three -C flags is the aggressive setting.
git blame -w -C -C -C -L 30,60 -- src/api/invoices.ts

# The commit a line came from, then the PR that merged it
git show 0c31f9a --stat
gh pr list --search "0c31f9a" --state merged

# Everything that landed between two releases, one line each
git log --oneline --no-merges v2.7.0..v2.8.0

# Did this branch's commits change after the rebase, or only move?
git range-diff origin/main...HEAD@{1} origin/main...HEAD`;

/* -------------------------------------------------------------------------- */
/* Conflicts                                                                   */
/* -------------------------------------------------------------------------- */

const CONFLICT_SETUP = `# Show the common ancestor inside the conflict markers, not just the two sides.
# This is the single biggest quality lever for conflict resolution, human or agent:
# without the base, neither of you can tell which side actually changed anything.
git config --global merge.conflictstyle zdiff3

# Remember resolutions and replay them. Long-lived release branches hit the same
# conflict on every backport; rerere means you approve it once.
git config --global rerere.enabled true`;

const CONFLICT_CONTEXT = `# Run these BEFORE asking Claude to resolve anything. They are the context that
# turns "pick a plausible merge" into "reconstruct both intentions".

git status --short                          # which files are actually conflicted
git log --merge --oneline -- src/queue/retry.ts   # the commits from both sides that touched it
git log --merge -p -- src/queue/retry.ts    # ...with their diffs

# The three inputs git is merging, as files you can read side by side
git show :1:src/queue/retry.ts > /tmp/base.ts    # common ancestor
git show :2:src/queue/retry.ts > /tmp/ours.ts    # HEAD
git show :3:src/queue/retry.ts > /tmp/theirs.ts  # the branch being merged

# Lockfiles are not a merge problem, they are a regeneration problem
git checkout --ours package-lock.json && npm install && git add package-lock.json`;

/* -------------------------------------------------------------------------- */
/* Worktrees                                                                   */
/* -------------------------------------------------------------------------- */

const WT_SCRIPT = `#!/usr/bin/env bash
# bin/wt — one worktree per ticket, named the same everywhere, deps installed.
# Usage: wt PROJ-1421 [base-ref]
set -euo pipefail

TICKET="\${1:?usage: wt <TICKET-ID> [base-ref]}"
BASE="\${2:-origin/main}"
ROOT="$(git rev-parse --show-toplevel)"
NAME="$(printf '%s' "$TICKET" | tr '[:upper:]' '[:lower:]')"
DIR="$ROOT/.claude/worktrees/$NAME"

if [ ! -d "$DIR" ]; then
  git -C "$ROOT" fetch --quiet origin
  git -C "$ROOT" worktree add "$DIR" -b "$NAME" "$BASE"

  # A worktree is a fresh checkout: no node_modules, no gitignored files.
  # The if is not stylistic — under set -e, a trailing failed [ -f ] test
  # in the loop body aborts the whole script.
  for f in .env .env.local; do
    if [ -f "$ROOT/$f" ]; then cp "$ROOT/$f" "$DIR/$f"; fi
  done
  (cd "$DIR" && npm ci)
fi

cd "$DIR"
printf '\\033]0;%s\\007' "$TICKET"   # name the terminal tab after the ticket
exec claude`;

const WT_HYGIENE = `# The source of truth for "how many balls am I juggling"
git worktree list

# What is unmerged in each one — run this before you cut a fourth
for d in .claude/worktrees/*/; do
  printf '%-28s %s\\n' "$(basename "$d")" \\
    "$(git -C "$d" log --oneline origin/main.. 2>/dev/null | wc -l | tr -d ' ') commits ahead"
done

# Done with one. --force only if you have checked what you are deleting.
git worktree remove .claude/worktrees/proj-1421
git branch -d proj-1421

# Worktrees whose directory you deleted by hand leave stale metadata behind
git worktree prune`;

/* -------------------------------------------------------------------------- */

const CHORES = [
  {
    chore: "Commit messages",
    mechanism: "/commit — injects the diff, the tree state and the last 20 subjects",
    human: "Read the subject before you push",
  },
  {
    chore: "PR descriptions",
    mechanism: "/pr — injects the merge-base diff plus the ticket body",
    human: "Everything under Risk",
  },
  {
    chore: "Release notes",
    mechanism: "/release-notes — injects a tag range and the merged PR list",
    human: "The breaking-changes section, always",
  },
  {
    chore: "Why is this like this",
    mechanism: "git log -S, git log -L, blame -C -C -C, fed to a plain prompt",
    human: "Nothing. This one is safe.",
  },
  {
    chore: "Merge conflicts",
    mechanism: "zdiff3 + both sides' commit messages, resolved hunk by hunk",
    human: "Every hunk, plus both sides' tests",
  },
  {
    chore: "Rebases",
    mechanism: "Non-interactive only. git range-diff to check what moved.",
    human: "The whole thing",
  },
];

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Use case"
        title="Git & release workflow"
        minutes={15}
        accent="command"
        tags={["/commit", "/pr", "worktrees"]}
        lede={
          <>
            Nobody was ever promoted for a good commit message, which is exactly why the plumbing
            around shipping rots first. An agent with your diff already in its context is unusually
            good at this work &mdash; and unusually dangerous at the three parts of it that rewrite
            history.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="the-job" title="The job" kicker="THE CHORES BETWEEN CODE AND SHIPPED">
          <Prose>
            <p>
              Writing the feature is the part you wanted to do. Everything after it &mdash; staging
              the right files, writing a subject someone will read in eighteen months, describing the
              change for a reviewer who was not there, assembling release notes from forty commits,
              untangling a conflict at 6pm &mdash; is chores. They get done badly at the end of the
              day by someone who has already spent their attention.
            </p>
            <p>
              This is close to the ideal shape for an agent. The inputs are mechanical and already on
              disk (<code>git diff</code>, <code>git log</code>, the ticket), the output is prose, and
              the quality bar is &ldquo;better than what a tired human types at 6pm,&rdquo; which is
              a low bar honestly stated. The catch is that git is also the only undo you have. Half
              the commands in this workflow are recoverable and half are not, and the agent cannot
              tell the difference from the command string.
            </p>
          </Prose>

          <Figure
            title="Six chores, one rule each"
            caption="The last column is the actual content of this page. Anything an agent can do wrong and you can fix in ten seconds is fully delegable; anything that rewrites shared history is not, no matter how good the model gets."
          >
            <div className="min-w-[640px] space-y-2">
              {CHORES.map((c) => (
                <div
                  key={c.chore}
                  className="grid grid-cols-[9rem_1fr_13rem] items-baseline gap-4 rounded-lg border border-line bg-surface px-4 py-3"
                >
                  <span className="text-[13px] font-semibold text-fg">{c.chore}</span>
                  <span className="font-mono text-[11.5px] leading-snug text-muted">
                    {c.mechanism}
                  </span>
                  <span className="text-[11.5px] leading-snug text-command">{c.human}</span>
                </div>
              ))}
            </div>
          </Figure>

          <Callout variant="key" title="One rule covers most of this page">
            <p>
              Delegate anything that <em>writes new objects</em> &mdash; commits, branches, tags,
              PRs, notes. Keep a human on anything that <em>moves or destroys refs</em> &mdash; force
              push, hard reset, interactive rebase, tag deletion, history rewrites. The first
              category is recoverable from your own reflog. The second is recoverable only from a
              teammate&rsquo;s clone, if they happen to have one.
            </p>
          </Callout>
        </Section>

        <Section id="setup" title="The setup" kicker="FIVE FILES">
          <FileTree
            nodes={[
              { name: ".claude/skills/commit/SKILL.md", accent: "command", note: "→ /commit" },
              { name: ".claude/skills/pr/SKILL.md", accent: "command", note: "→ /pr" },
              { name: ".claude/skills/release-notes/SKILL.md", accent: "command", note: "→ /release-notes" },
              { name: ".claude/hooks/git-guardrail.sh", accent: "hook", note: "the things deny rules miss" },
              { name: ".claude/settings.json", note: "attribution + git permissions, committed" },
              { name: "CLAUDE.md", note: "branch naming and commit conventions" },
              { name: "bin/wt", note: "one worktree per ticket, deps installed" },
            ]}
            caption="All committed. The point of putting these in the repo rather than in ~/.claude is that the commit convention becomes reviewable — someone can leave a comment on line 14 saying we stopped doing that in March."
          />

          <SubHeading id="attribution">Attribution, and why teams argue about it</SubHeading>
          <Prose>
            <p>
              Out of the box, Claude Code appends a generated-with line and a{" "}
              <code>Co-Authored-By: Claude &lt;noreply@anthropic.com&gt;</code> trailer to commits it
              writes, plus a footer on PR bodies. The <code>attribution</code> setting controls both.
              It takes an object with <code>commit</code> and <code>pr</code> keys, and an empty
              string on either one removes that attribution entirely.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={ATTRIBUTION}
            filename=".claude/settings.json"
            caption="attribution replaces the older includeCoAuthoredBy boolean and takes precedence over it. If you have both, the object wins — and if you inherited includeCoAuthoredBy: false from an old blog post, that is worth knowing before you spend an afternoon on it."
          />

          <Prose>
            <p>
              The argument is not really about the trailer. It is about what you want to be able to
              answer later:
            </p>
          </Prose>

          <Table
            head={["Position", "Config", "What it buys", "What it costs"]}
            rows={[
              [<>Keep it</>, <>Nothing &mdash; it is the default</>,
                <><code>git log --grep=&apos;Co-Authored-By: Claude&apos;</code> is the cheapest
                  AI-adoption metric you will ever build, and it works retroactively</>,
                <>A bot in your contributor graph and in <code>git shortlog -sn</code>. Some orgs
                  read it as a legal claim about authorship nobody actually made.</>],
              [<>Rewrite it</>, <><code>attribution.commit</code> set to your own trailer</>,
                <>Greppable, host-agnostic, and does not create a co-author. An{" "}
                  <code>Assisted-By:</code> line says what you mean without GitHub interpreting it.</>,
                <>Nonstandard, so no tooling knows about it. You own the grep.</>],
              [<>Turn it off</>, <>Empty strings, plus <code>sessionUrl: false</code></>,
                <>Clean history. Mandatory if your repo is public and your session URLs are not.</>,
                <>You permanently lose the ability to answer &ldquo;how much of this was
                  AI-assisted?&rdquo; about anything already merged.</>],
            ]}
            caption="Whichever you pick, pick it once and commit it to .claude/settings.json. A repo where half the commits carry the trailer and half do not is the worst of the three, because the grep now lies."
          />

          <CodeBlock
            lang="json"
            code={ATTRIBUTION_OFF}
            filename=".claude/settings.json"
            tone="good"
            label="Public repo"
            caption="sessionUrl is the one people miss. Web and Remote Control sessions add a Claude-Session: <url> trailer to commits and a session link to PR bodies; on a public repo that publishes an internal link on every commit. It landed in v2.1.183 and is not yet in the settings reference table."
          />

          <Callout variant="warn" title="Verify it actually stuck, on your version">
            <p>
              Attribution settings have a long tail of reports where the trailer showed up anyway
              &mdash; settings read from the wrong scope, or a line in <code>CLAUDE.md</code>{" "}
              cheerfully instructing Claude to add the co-author it was just configured not to add.
              Do not assume. Make one throwaway commit, run <code>git log -1 --format=%B</code>, and
              look. If it is still there, grep your <code>CLAUDE.md</code> files before you file a
              bug.
            </p>
          </Callout>

          <SubHeading id="permissions">The deny rules that belong in settings.json</SubHeading>
          <Prose>
            <p>
              These are the rules specific to shipping. They sit alongside your normal secrets denies
              &mdash; see <Link href="/foundations/permissions">Permissions &amp; safety</Link> for
              the base set and the rule syntax.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={GIT_PERMISSIONS}
            filename=".claude/settings.json"
            tone="good"
            label="Git rules"
            caption="Note what is in ask rather than deny: push, merge, rebase, tag, gh pr merge. These are all things you will genuinely want the agent to do, just not without you looking. Deny is reserved for commands whose blast radius is other people's clones."
          />

          <Prose>
            <p>Three of those rows are worth a sentence each, because they are not obvious:</p>
            <ul>
              <li>
                <code>Bash(git commit --no-verify *)</code> and <code>Bash(git commit -n *)</code>{" "}
                &mdash; this is the one that catches a real behavior. When a pre-commit hook fails,
                an unblocked agent will sometimes route around it rather than fix the cause. That is
                exactly the failure your pre-commit hook exists to prevent.
              </li>
              <li>
                <code>Bash(git rebase -i *)</code> &mdash; interactive rebase opens an editor and
                waits. In a headless run it hangs; in an interactive session the agent has to fake
                its way through a todo list it cannot see. Non-interactive rebase is fine and stays
                in <code>ask</code>.
              </li>
              <li>
                <code>Bash(git reset --hard *)</code> &mdash; the fastest way to lose work Claude
                itself just wrote. Note that <code>/rewind</code> will not save you here: checkpoints
                only track changes made through the file-editing tools, and the docs say it plainly
                &mdash; <em>this isn&rsquo;t a replacement for git</em>.
              </li>
            </ul>
          </Prose>

          <Callout variant="danger" title="Prefix rules are guardrails, not a boundary">
            <p>
              <code>Bash(git push --force *)</code> does not match{" "}
              <code>git push origin +main</code>, which is the same operation in different clothing.
              It does not match <code>F=--force; git push $F</code> either. Bash permission rules are
              prefix matching over a string; they stop the model&rsquo;s ordinary mistakes and
              nothing more.
            </p>
            <p>
              The only thing that actually prevents a force push to <code>main</code> is a branch
              protection rule on the server, which rejects it no matter who or what sent it. Set that
              up first. Everything on this page is a convenience layer over it.
            </p>
          </Callout>

          <Prose>
            <p>
              A hook closes some of the gap, because it sees the whole command string and can match
              patterns a prefix rule cannot. This is the release-shaped slice of it; the
              general-purpose version lives on <Link href="/building/hooks">Hooks</Link>.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={GUARDRAIL_HOOK}
            filename=".claude/hooks/git-guardrail.sh"
            caption="The comment on line 3 is the whole reason this script works. Exit 2 blocks the tool call and feeds stderr back to Claude; exit 1 is a non-blocking error, which means a guardrail written with exit 1 prints a scary message and then lets the push through."
          />

          <CodeBlock
            lang="json"
            code={HOOK_WIRING}
            filename=".claude/settings.json"
            caption="The shape is event → array of matcher groups → array of hooks. Give it a timeout: a git guardrail that hangs blocks every Bash call you make."
          />

          <SubHeading id="claude-md">The CLAUDE.md block</SubHeading>
          <Prose>
            <p>
              The docs list <em>repository etiquette (branch naming, PR conventions)</em> as one of
              the things that genuinely belongs in <code>CLAUDE.md</code>, because Claude cannot
              infer it from the code. Keep it to the rules that are actually enforced &mdash; see{" "}
              <Link href="/foundations/context">CLAUDE.md &amp; context engineering</Link> for why a
              long one gets ignored.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={CLAUDE_MD}
            filename="CLAUDE.md"
            caption="Eight lines, all of them things that change what Claude produces. Note that the last two overlap with the deny rules on purpose: prose is advisory and the deny rule is not, but the prose is what stops Claude wasting a turn trying."
          />
        </Section>

        <Section id="commands" title="Three commands that do the work" kicker="REAL FILES">
          <Prose>
            <p>
              All three are <code>disable-model-invocation: true</code>, because all three have
              consequences and you want to pick the moment. All three do their real work in the
              injection step &mdash; the <code>!`command`</code> syntax runs on your machine{" "}
              <em>before</em> Claude sees a word, so the diff is already in the first message rather
              than being something Claude has to go and fetch. See{" "}
              <Link href="/building/slash-commands">Slash commands</Link> for the frontmatter
              reference and the substitution rules.
            </p>
          </Prose>

          <SubHeading id="commit-cmd">1. /commit</SubHeading>
          <Prose>
            <p>
              The interesting parts are not the message-writing instructions. They are step 1 and
              step 2: the command refuses to stage anything if the diff contains more than one
              logical change, and it forbids <code>git add -A</code>. Left to itself, an agent asked
              to &ldquo;commit this&rdquo; will happily sweep up your debug script, a stray{" "}
              <code>.env.local</code> and someone else&rsquo;s half-finished refactor.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={COMMIT_CMD}
            filename=".claude/skills/commit/SKILL.md"
            tone="good"
            label="Real"
            caption="The 'How this repo writes commit subjects' injection is the cheap trick that makes output match your team without you writing a style guide. Twenty real subjects teach more than three paragraphs of instruction."
          />

          <Callout variant="tip" title="Bound every injection, at the source">
            <p>
              <code>| head -400</code> and the pathspec exclusions are not decoration. A naive{" "}
              <code>!`git diff HEAD`</code> on a branch that regenerated a lockfile drops forty
              thousand tokens into your context before the turn starts, and there is no truncation,
              no summarization and no warning. A command that reliably eats half the context window
              gets abandoned inside a week.
            </p>
          </Callout>

          <SubHeading id="pr-cmd">2. /pr</SubHeading>
          <Prose>
            <p>
              Note the two-dot / three-dot distinction, because getting it wrong is the most common
              bug in commands like this. <code>git log origin/main..HEAD</code> (two dots) lists your
              commits. <code>git diff origin/main...HEAD</code> (three dots) diffs against the{" "}
              <strong>merge base</strong> &mdash; what you actually changed &mdash; rather than
              against the current tip of main, which would also show you everyone else&rsquo;s work
              since you branched.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={PR_CMD}
            filename=".claude/skills/pr/SKILL.md"
            tone="good"
            label="Real"
            caption="The ticket injection falls back to a sentence instead of failing. A silently empty section is the worst outcome — Claude reasons around it and invents a plausible ticket summary. Make injections either produce data or say out loud that they could not."
          />

          <Prose>
            <p>
              Two smaller decisions worth stealing. The body is written to{" "}
              <code>.git/PR_BODY.md</code>, which is inside the git directory and therefore
              impossible to commit by accident. And it opens the PR as a <strong>draft</strong>:
              creating it links the session to the PR, so <code>claude --from-pr 1234</code> can find
              this conversation again later, while &ldquo;ready for review&rdquo; stays a decision
              you make after reading it.
            </p>
            <p>
              A variant of this command that stops before <code>gh pr create</code> and just prints
              the markdown lives on <Link href="/building/slash-commands">Slash commands</Link>. Pick
              whichever matches how much you trust your own review habit.
            </p>
          </Prose>

          <SubHeading id="release-cmd">3. /release-notes</SubHeading>
          <Prose>
            <p>
              The multi-line <code>```!</code> fence is doing something the one-liner form cannot:
              it derives the tag date with <code>git log -1 --format=%cs</code> and feeds it into a
              single <code>gh pr list --search</code> call. The obvious implementation &mdash; grep
              PR numbers out of commit subjects, then <code>gh pr view</code> each one &mdash; is
              forty API round trips and takes half a minute before Claude has read anything.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={RELEASE_CMD}
            filename=".claude/skills/release-notes/SKILL.md"
            tone="good"
            label="Real"
            caption="Invoke as /release-notes v2.7.0 HEAD. Both arguments are required on purpose: an indexed placeholder with no matching argument is left in the text literally, so a missing $1 would reach the shell as the string $1 and produce a range you did not ask for."
          />

          <Callout variant="warn" title="Release notes are only as good as your commit messages">
            <p>
              This is the honest limit of the whole section. If your history is forty commits reading
              &ldquo;wip&rdquo;, &ldquo;fix&rdquo; and &ldquo;address review comments&rdquo;, no
              prompt recovers the intent &mdash; the information was never written down, and the
              model will produce fluent notes that describe the diff rather than the change. Squash
              merges help enormously here, because the squashed subject is the PR title, which
              someone actually wrote for an audience.
            </p>
          </Callout>
        </Section>

        <Section id="loop" title="The loop">
          <Steps>
            <Step n={1} title="Fetch before anything reads a range">
              <p>
                Every command above compares against <code>origin/main</code>. A stale{" "}
                <code>origin/main</code> silently produces a diff containing three weeks of other
                people&rsquo;s work, and the PR description that follows is confidently about the
                wrong change. <code>/pr</code> fetches inside its own injection for this reason.
              </p>
            </Step>
            <Step n={2} title="Commit at every point you would be sad to lose">
              <p>
                Not at the end. Git is the undo for anything Claude did through Bash, and{" "}
                <code>/rewind</code> explicitly is not &mdash; checkpoints track file-editing tools
                only. A commit before you let an agent run a migration or a codemod costs nothing and
                is the difference between &ldquo;undo that&rdquo; and an afternoon.
              </p>
            </Step>
            <Step n={3} title="/commit, then read the subject line">
              <p>
                Two seconds. The subject shows up in <code>git log --oneline</code> forever and is
                what your future self greps. The body you can skim.
              </p>
            </Step>
            <Step n={4} title="/pr <ticket>, then read the Risk section">
              <p>
                Also two seconds, and it is the section most likely to be wrong &mdash; the only part
                of a description that requires knowing something the diff does not contain. Run{" "}
                <code>/code-review</code> before you mark the PR ready; see{" "}
                <Link href="/use-cases/code-review">Code review</Link> for the reviewer subagent.
              </p>
            </Step>
            <Step n={5} title="/release-notes <last-tag> HEAD when you cut">
              <p>
                Read the breaking-changes section and the &ldquo;could not classify&rdquo; list at
                the bottom, answer those two questions, then tag by hand.
              </p>
            </Step>
          </Steps>

          <Prose>
            <p>
              For the archaeology work &mdash; the &ldquo;why is this like this&rdquo; question
              &mdash; there is no command, because the answer is just a good prompt over{" "}
              <code>git log</code>. The docs&rsquo; own example is the shape to teach:
            </p>
          </Prose>

          <PromptBox label="The documented one, then two that pay for themselves in a legacy repo">
            <p>
              look through ExecutionFactory&rsquo;s git history and summarize how its api came to be
            </p>
            <p>
              why does listInvoices call clampLimit instead of validating in the route? use git log
              -S and git log --merge to find the commit and the PR discussion, then tell me what
              broke that made someone add it
            </p>
            <p>
              we are about to delete the legacy webhook path. use git log -S&apos;legacyWebhook&apos;
              and git blame to find every place it is still referenced and who touched it last, then
              tell me which of those are dead and which are load-bearing
            </p>
          </PromptBox>

          <CodeBlock
            lang="bash"
            code={ARCHAEOLOGY}
            copy={false}
            caption="Give Claude the command, not just the question. The pickaxe (-S) and log -L are the two most useful and least known; an agent left to its own devices will run git log --oneline, read three hundred subjects, and learn nothing."
          />

          <Callout variant="tip" title="This is the safest thing on the page">
            <p>
              History archaeology is read-only, the output is verifiable in one command, and the cost
              of being wrong is that you go and look yourself. It is also the task where the payoff
              is largest, because the alternative is asking the one person who was there in 2023 and
              hoping they remember. If you are introducing a skeptical team to this workflow, start
              here, not with <code>/commit</code>.
            </p>
          </Callout>
        </Section>

        <Section id="worked" title="A worked example">
          <Prose>
            <p>
              Cutting <code>v2.8.0</code>. Forty-one commits, eighteen merged PRs. The part worth
              watching is the end, where it stops rather than guessing.
            </p>
          </Prose>

          <Transcript
            title="claude — release/2.8"
            lines={[
              { kind: "cmd", text: "git fetch --tags origin" },
              { kind: "user", text: "/release-notes v2.7.0 HEAD" },
              { kind: "note", text: "injection: 41 commits, 18 merged PRs, 1 migration, 2 .d.ts files — 6.1k tokens, no tool calls yet" },
              { kind: "claude", text: "Draft written to RELEASE_NOTES.md. 18 PRs, grouped into 4 user-visible areas." },
              { kind: "claude", text: "" },
              { kind: "claude", text: "Breaking — read this first:" },
              { kind: "claude", text: "  * invoices.status no longer accepts 'pending' (#4387). Migration 0051 rewrites" },
              { kind: "claude", text: "    existing rows to 'awaiting_payment'. It is not reversible: 0051-down drops the" },
              { kind: "claude", text: "    column rather than restoring values." },
              { kind: "claude", text: "" },
              { kind: "claude", text: "Faster exports (3 PRs) · Invoice list filters (5) · Auth (2) · Fixes (6)" },
              { kind: "claude", text: "plus 2 internal changes with no user-visible effect." },
              { kind: "claude", text: "" },
              { kind: "claude", text: "Two I could not classify from the commit message alone:" },
              { kind: "claude", text: "  #4412 \"fix flake\" — changes retry backoff from 2x to 1.5x in src/queue/retry.ts." },
              { kind: "claude", text: "    That is a real behavior change under load. Bug fix, or does it need a note?" },
              { kind: "claude", text: "  #4401 \"chore: bump deps\" — includes a minor bump of the pdf renderer, which" },
              { kind: "claude", text: "    changes default font fallback. Users will see different PDFs." },
              { kind: "note", text: "No tag created. No push. RELEASE_NOTES.md is untracked in the working tree." },
              { kind: "user", text: "#4412 is a behavior change, add it under Fixes with a note about load. #4401 goes under Breaking." },
            ]}
            caption="The two questions at the bottom are the output. A release-notes command that never asks anything is not being thorough, it is classifying by subject line and hoping — and 'chore: bump deps' hiding a user-visible font change is exactly the case that reaches production."
          />

          <SubHeading id="before-after">And the commit message underneath</SubHeading>

          <CodeBlock
            lang="text"
            code={COMMIT_BAD}
            tone="bad"
            caption="What you get from 'commit this' with no command, no CLAUDE.md convention and no diff in context. Every line restates the diff. In eighteen months this tells a reader nothing they could not get from git show."
          />

          <CodeBlock
            lang="text"
            code={COMMIT_GOOD}
            tone="good"
            caption="Same change, through /commit. The value is in the three things the diff cannot contain: the cause, the citation of the commit that created the gap, and the rejected alternative — which is the part that stops the next person reintroducing the bug."
          />

          <Prose>
            <p>
              That third paragraph is the one to insist on. A commit message that records{" "}
              <em>what was rejected and why</em> is the cheapest architecture decision record in
              existence, and it is attached to the exact lines it explains. See{" "}
              <Link href="/use-cases/documentation">Documentation</Link> for the heavier-weight
              version of the same idea.
            </p>
          </Prose>
        </Section>

        <Section id="conflicts" title="Conflicts and rebases" kicker="THE DANGEROUS HALF">
          <Prose>
            <p>
              Conflict resolution looks like the perfect agent task: mechanical, tedious, textual. It
              is the single most dangerous thing on this page, for a reason that has nothing to do
              with model capability.
            </p>
          </Prose>

          <Callout variant="danger" title="The agent resolved it plausibly, and wrongly">
            <p>
              A conflict marker shows you two versions of some text. It does not show you two
              intentions. When two branches both change a retry backoff &mdash; one to fix a
              thundering herd, one to make a flaky test pass &mdash; an agent looking at the markers
              sees <code>2.0</code> on one side and <code>1.5</code> on the other and picks one, or
              splits the difference, or writes something that reads like a thoughtful reconciliation
              of both. The result compiles. The tests pass, because each side&rsquo;s tests were
              written against its own value. And you have silently reverted a production fix.
            </p>
            <p>
              Worse is the conflict git does not report at all. Two branches edit different files;
              git merges cleanly; the code is now wrong because one branch renamed a field the other
              branch started writing to. The agent reports &ldquo;merged cleanly, no conflicts&rdquo;
              and it is telling the truth. <strong>A clean merge is not evidence of a correct
              merge</strong>, and nothing in the agent&rsquo;s context distinguishes them.
            </p>
          </Callout>

          <Prose>
            <p>
              Two git settings change the quality of every resolution after them, by you or by an
              agent. Set them before you set anything else on this page.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={CONFLICT_SETUP}
            caption="zdiff3 puts the common ancestor inside the conflict markers. Without it, both a human and an agent are guessing which side changed something and which side is just the original — which is the entire question."
          />

          <Prose>
            <p>
              Then give the agent the intentions, not just the text. These are the commands to run
              first; paste their output, or let a command inject it.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={CONFLICT_CONTEXT}
            caption="git log --merge shows only the commits from both sides that touched the conflicted file — the single most useful command in a merge and almost nobody's muscle memory. The last line is the lockfile answer: never merge a lockfile, regenerate it."
          />

          <Checklist
            title="Rules for delegating a conflict"
            items={[
              <><strong>One file at a time.</strong> A prompt that says &ldquo;resolve the
                conflicts&rdquo; gets you eleven resolutions to audit in a batch, which nobody does.</>,
              <><strong>Make it state the intent per hunk.</strong> &ldquo;For each hunk, name what
                each side was trying to achieve and which of those you kept. If you cannot name
                both, stop and tell me.&rdquo; That instruction is what converts a plausible merge
                into a refusal.</>,
              <><strong>Run both sides&rsquo; tests, not yours.</strong>{" "}
                <code>git log --merge</code> tells you which commits came from the other branch;
                their tests are the ones that catch a silently reverted fix.</>,
              <><strong>Regenerate lockfiles, never merge them.</strong>{" "}
                <code>git checkout --ours package-lock.json &amp;&amp; npm install</code>. An agent
                asked to resolve a lockfile conflict produces something syntactically valid and
                semantically fictional.</>,
              <><strong>Diff the result against both parents.</strong> <code>git diff HEAD</code> and{" "}
                <code>git diff MERGE_HEAD</code> before you commit the merge. If a change appears in
                neither parent, the agent invented it.</>,
              <><strong>Semantic conflicts need a build, not a review.</strong> A clean merge that
                does not typecheck is the good case. A clean merge that typechecks and is still
                wrong is what integration tests are for.</>,
            ]}
          />

          <SubHeading id="rebase">Rebasing</SubHeading>
          <Prose>
            <p>
              Non-interactive rebase onto an updated <code>main</code> is fine to delegate, with one
              condition: it must be a branch nobody else has pulled, and the follow-up push must be a
              decision you make. That is the whole reason <code>git push</code> is an{" "}
              <code>ask</code> rule rather than an <code>allow</code> &mdash; a rebase you approved
              plus a force push you did not is how a teammate loses a morning.
            </p>
            <p>
              Interactive rebase is a different animal and belongs in <code>deny</code>. It opens{" "}
              <code>$EDITOR</code> and blocks on a todo list; in headless mode it hangs until the
              turn limit, and interactively the agent is editing a file it cannot see the effect of.
              If you want the squash, do it at the merge button, where GitHub does it for you and the
              result is reviewable before it lands.
            </p>
            <p>
              After any rebase you did not watch, the verification command is{" "}
              <code>git range-diff</code>. It compares two ranges commit-by-commit and shows you
              which commits moved unchanged and which ones actually acquired different content
              &mdash; which is exactly the question &ldquo;did the conflict resolution change
              anything?&rdquo; and is invisible in <code>git log</code>.
            </p>
          </Prose>

        </Section>

        <Section id="worktrees" title="Worktrees, without the chaos">
          <Prose>
            <p>
              Two Claude sessions in one checkout will fight: one rewrites a file the other is
              mid-edit on, and the typecheck one of them runs reflects the other&rsquo;s
              half-finished work. Worktrees fix it the boring way &mdash; separate directories,
              separate branches, one shared <code>.git</code>. The mechanics, the{" "}
              <code>--worktree</code> flag, <code>.worktreeinclude</code> and the cleanup rules are
              on <Link href="/building/orchestration">Orchestration &amp; automation</Link>. What
              follows is the part that decides whether it stays usable after week two.
            </p>
          </Prose>

          <SubHeading id="wt-conventions">The conventions that stop it becoming chaos</SubHeading>
          <Prose>
            <p>
              Every failure mode here is a naming failure. You have four directories, four branches,
              four terminal tabs and four sessions, and nothing forces those four sets of names to
              agree. Ten minutes in you are running <code>git status</code> to work out which window
              you are in.
            </p>
          </Prose>

          <Checklist
            title="Six rules, and the fourth is the one people skip"
            items={[
              <><strong>One token, everywhere.</strong> The ticket id is the worktree directory name,
                the branch name, the terminal tab title and the session name. Use{" "}
                <code>/rename</code> so the session picker agrees with the other three.</>,
              <><strong>One worktree per ticket, not per task.</strong> A feature, its tests and its
                docs are one worktree with three phases, not three worktrees.</>,
              <><strong>Let <code>.claude/worktrees/</code> be the only location.</strong> Claude
                Code puts them there and the cleanup sweep looks there, so one location means{" "}
                <code>ls</code> answers &ldquo;what am I juggling.&rdquo; Add it to{" "}
                <code>.gitignore</code> before your first one, not after.</>,
              <><strong>Never <code>cd</code> between worktrees in the same shell.</strong> The rule
                everyone breaks, and the source of most &ldquo;I committed to the wrong branch&rdquo;
                incidents. One shell, one worktree, for the life of the tab.</>,
              <><strong>Cap it at your review bandwidth.</strong> Every parallel session produces a
                diff a human reads. Two or three is a working number; the constraint is you, not the
                tool.</>,
              <><strong>Remove on merge, in the same breath.</strong> <code>git worktree remove</code>{" "}
                then <code>git branch -d</code>. The automatic sweep explicitly never removes
                worktrees you created with <code>--worktree</code>, so nothing cleans up after you.</>,
            ]}
          />

          <CodeBlock
            lang="bash"
            code={WT_SCRIPT}
            filename="bin/wt"
            tone="good"
            label="One command"
            caption="Cuts the worktree, copies the gitignored files the app needs, installs dependencies, names the terminal tab and starts Claude — the four steps people forget in exactly that order. Reuse is free: run it again with the same ticket and it drops you back in."
          />

          <Prose>
            <p>
              The dependency install is the step that catches everyone. A worktree is a genuinely
              fresh checkout: no <code>node_modules</code>, no <code>.venv</code>, and none of your
              gitignored files. Claude&rsquo;s first action in a new worktree is frequently to run
              the test suite, watch it fail with a module-not-found error, and start
              &ldquo;fixing&rdquo; an import that was never broken.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={WT_HYGIENE}
            caption="The loop in the middle is the one to run before you start a fourth session. Four worktrees each three commits ahead and none merged is not parallelism, it is four contexts you now have to reload into your head."
          />

          <Table
            head={["Situation", "Worth a worktree?", "Why"]}
            rows={[
              [<>Three unrelated bug fixes, each an afternoon</>, <>Yes</>,
                <>Genuinely independent, individually finishable, and each produces a small diff you
                  can review the same day. This is what worktrees were built for.</>],
              [<>A long refactor plus an urgent production fix</>, <>Yes</>,
                <>The classic: you do not want to stash a half-finished codemod to ship a one-line
                  fix. Cut the fix off <code>origin/main</code> and leave the refactor untouched.</>],
              [<>Reviewing a teammate&rsquo;s PR while you work</>, <>Yes</>,
                <><code>claude --worktree &quot;#1234&quot;</code> fetches{" "}
                  <code>pull/1234/head</code> into <code>.claude/worktrees/pr-1234</code>. You can
                  run their branch without touching yours.</>],
              [<>A feature, its tests and its docs</>, <>No</>,
                <>One task, three phases. Split across worktrees you spend the afternoon merging
                  your own agents.</>],
              [<>Two changes to the same subsystem</>, <>No</>,
                <>They will conflict at merge time however isolated the checkouts were. Isolation of
                  files is not isolation of meaning.</>],
              [<>&ldquo;Let me try four approaches in parallel&rdquo;</>, <>Rarely</>,
                <>Four 60%-done experiments, each blocked on a question. You are the scheduler and
                  the permission gate for all of them, and work in progress is not throughput.</>],
            ]}
            caption="Worktrees also share more than you think: the same .git, project-scope plugins, and — since v2.1.211 — saved permission approvals. Approving a Bash command in one worktree approves it in all of them and in the main checkout."
          />

          <Callout variant="warn" title="Headless worktrees are never cleaned up">
            <p>
              The exit prompt that offers to remove a worktree only exists in interactive sessions.
              A <code>claude -p --worktree</code> run has no exit prompt, so nothing removes it, and
              the periodic sweep explicitly skips worktrees created with <code>--worktree</code>. If
              you script this, script the <code>git worktree remove</code> too, or you will find
              thirty stale checkouts and their branches the next time you run{" "}
              <code>git branch -a</code>.
            </p>
          </Callout>
        </Section>

        <Section id="humans" title="Where humans stay in the loop">
          <Checklist
            title="Non-negotiable"
            items={[
              <><strong>Nobody force pushes.</strong> Not you at 6pm, not the agent, not the CI job.
                Branch protection on the server is the control; the deny rule and the hook are
                convenience.</>,
              <><strong>You read the commit subject before it is pushed.</strong> Two seconds. The
                subject outlives the code.</>,
              <><strong>The Risk section of a PR is written or verified by a human.</strong> It is
                the only part of the description that requires knowing something the diff does not
                contain.</>,
              <><strong>Every conflict resolution is read hunk by hunk.</strong> Not the merged file
                &mdash; the hunks, against both sides&rsquo; intentions.</>,
              <><strong>Tags and releases are created by a person.</strong> Drafting notes is
                delegable; <code>git tag</code>, <code>gh release create</code> and{" "}
                <code>gh pr merge</code> are the moment the artifact becomes real.</>,
              <><strong>Breaking changes in release notes get a named owner.</strong> If a migration
                is listed as irreversible, someone whose name is on the release has confirmed that
                sentence is true.</>,
            ]}
          />

          <Callout variant="key" title="The audit trail is the reason, not the ceremony">
            <p>
              Every rule above exists because git history is the only record of intent your codebase
              will still have in three years. Code gets rewritten; comments drift; the wiki dies. A
              commit message and a PR description that were true when written are the last artifacts
              standing. Delegating their <em>writing</em> is a large win. Delegating their{" "}
              <em>truth</em> is how you end up with three years of fluent, plausible, unreliable
              history &mdash; which is worse than none, because people trust it.
            </p>
          </Callout>
        </Section>

        <Section id="fails" title="How this fails">
          <Table
            head={["Failure", "What you see", "Fix"]}
            rows={[
              [<>Conflict resolved plausibly, wrongly</>,
                <>Merge is clean, tests pass, a production fix is silently reverted</>,
                <><code>merge.conflictstyle zdiff3</code>, one file at a time, make it name both
                  intentions per hunk, run the other side&rsquo;s tests</>],
              [<>&ldquo;Merged cleanly&rdquo; and broken</>,
                <>No conflict markers anywhere; a runtime error in a file neither branch conflicted on</>,
                <>Semantic conflicts are invisible to git. A build and integration tests after every
                  merge, not a review of the merge diff</>],
              [<><code>git add -A</code> sweeps up junk</>,
                <>Your debug script and a <code>.env.local</code> in the PR</>,
                <>Forbid it in the command body; inject{" "}
                  <code>git ls-files --others --exclude-standard</code> so Claude can see what else
                  is lying around</>],
              [<>Injection eats the context window</>,
                <><code>/commit</code> on a branch that regenerated a lockfile, and the session is
                  already 60% full</>,
                <>Pathspec exclusions plus <code>| head -N</code> in every injection. There is no
                  automatic truncation</>],
              [<>The PR describes the wrong change</>,
                <>Three weeks of other people&rsquo;s work in the summary</>,
                <><code>git fetch</code> first, and three dots (<code>origin/main...HEAD</code>) so
                  the diff is against the merge base</>],
              [<>Release notes invent a category</>,
                <>&ldquo;chore: bump deps&rdquo; filed as internal, ships a user-visible font change</>,
                <>Instruct it to ask rather than classify when the subject and the diff disagree.
                  Squash-merge so subjects are PR titles</>],
              [<>Attribution setting ignored</>,
                <>The co-authored trailer keeps appearing after you turned it off</>,
                <>Check every settings scope, then grep <code>CLAUDE.md</code> for a line asking for
                  it. Verify with <code>git log -1 --format=%B</code>, do not assume</>],
              [<>Worktree sprawl</>,
                <>Thirty directories under <code>.claude/worktrees/</code>, none merged</>,
                <>Remove on merge; the sweep never touches <code>--worktree</code> worktrees and{" "}
                  <code>-p</code> runs are never cleaned up at all</>],
              [<>Fresh worktree, phantom bug</>,
                <>Claude &ldquo;fixes&rdquo; imports that were never broken</>,
                <>Install dependencies as part of creating the worktree. Add gitignored config to{" "}
                  <code>.worktreeinclude</code></>],
              [<><code>rebase -i</code> hangs</>,
                <>A headless run that never returns and burns its turn budget</>,
                <>Deny interactive rebase outright. Squash at the merge button instead</>],
            ]}
            caption="Rows one and two are the ones that reach production. Everything else is embarrassing but visible."
          />

          <Prose>
            <p>
              And the honest negative, which is not on the table because it is not a bug. Most of
              this work is worth doing <em>because a human would have skipped it</em>. A PR
              description generated from the diff is better than the empty one you would have left,
              and worse than the one you would have written on a good day, because it can only
              describe what changed and not what you were thinking. If your team already writes
              excellent commit messages, the honest gain here is small, and you should spend the
              effort on the worktree and history-archaeology sections instead &mdash; where the
              alternative is not a mediocre human artifact but no artifact at all.
            </p>
          </Prose>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            Delegate anything that writes new objects. Keep a human on anything that moves or
            destroys a ref &mdash; force push, <code>reset --hard</code>, interactive rebase, tag
            deletion.
          </>,
          <>
            The value of <code>/commit</code>, <code>/pr</code> and <code>/release-notes</code> is
            the injection step: the diff, the tree state and the ticket are already in the first
            message. Bound every injection with pathspecs and <code>| head</code>.
          </>,
          <>
            Two dots for <code>git log</code>, three dots for <code>git diff</code>. Getting it wrong
            gives you a confident PR description about somebody else&rsquo;s work.
          </>,
          <>
            Pick an <code>attribution</code> position once and commit it. Half-trailed history is
            worse than either extreme, and <code>sessionUrl: false</code> matters the day your repo
            goes public.
          </>,
          <>
            A clean merge is not a correct merge. Set <code>merge.conflictstyle zdiff3</code>, resolve
            one file at a time, and make the agent name both sides&rsquo; intentions or stop.
          </>,
          <>
            Worktrees: one token for the directory, branch, tab and session; one worktree per ticket;
            install deps on creation; remove on merge. The cap is your review bandwidth, not the
            tool&rsquo;s.
          </>,
          <>
            Branch protection on the server is the only real control. Deny rules and hooks stop the
            model&rsquo;s ordinary mistakes and nothing more.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Common workflows",
            href: "https://code.claude.com/docs/en/common-workflows",
            note: "the create-a-PR recipe, claude --from-pr for finding the session that opened a PR, and piping git log into claude -p",
          },
          {
            title: "Claude Code docs — Best practices",
            href: "https://code.claude.com/docs/en/best-practices",
            note: "the documented git-history prompt ('look through ExecutionFactory's git history…'), repository etiquette in CLAUDE.md, and the checkpointing warning that Bash changes are not captured",
          },
          {
            title: "Claude Code docs — Run parallel sessions with worktrees",
            href: "https://code.claude.com/docs/en/worktrees",
            note: "--worktree and #PR form, default paths and branch names, .worktreeinclude, worktree.baseRef, what worktrees share, and the cleanup rules including -p runs never being cleaned up",
          },
          {
            title: "Claude Code docs — Settings",
            href: "https://code.claude.com/docs/en/settings",
            note: "the attribution object with commit and pr keys, its relationship to the older includeCoAuthoredBy boolean, and cleanupPeriodDays",
          },
          {
            title: "Claude Code docs — Extend Claude with skills",
            href: "https://code.claude.com/docs/en/skills",
            note: "frontmatter reference, disable-model-invocation, allowed-tools, named and indexed arguments, and the !`command` and ```! injection forms used by all three commands",
          },
          {
            title: "Claude Code docs — Permissions",
            href: "https://code.claude.com/docs/en/permissions",
            note: "allow/ask/deny arrays, Bash prefix-matching semantics and the explicit statement that argument-level rules are not a security boundary",
          },
          {
            title: "Claude Code docs — Hooks",
            href: "https://code.claude.com/docs/en/hooks",
            note: "the PreToolUse matcher-group shape, tool_input.command, timeouts, and exit code 2 as the only blocking exit",
          },
          {
            title: "Claude Code docs — Checkpointing",
            href: "https://code.claude.com/docs/en/checkpointing",
            note: "what /rewind restores and why git is still your undo for anything done through Bash",
          },
          {
            title: "anthropics/claude-code issue tracker",
            href: "https://github.com/anthropics/claude-code/issues",
            note: "the running thread of attribution and includeCoAuthoredBy reports, and the request to document attribution.sessionUrl",
          },
          {
            title: "git-worktree documentation",
            href: "https://git-scm.com/docs/git-worktree",
            note: "add, list, remove, prune and lock — the portable half of the worktree workflow",
          },
          {
            title: "git-rerere and merge.conflictStyle",
            href: "https://git-scm.com/docs/git-rerere",
            note: "replaying resolutions across repeated merges; zdiff3 conflict style is documented under git-merge",
          },
          {
            title: "Conventional Commits 1.0.0",
            href: "https://www.conventionalcommits.org/en/v1.0.0/",
            note: "the type(scope): subject grammar the /commit command targets",
          },
          {
            title: "Keep a Changelog",
            href: "https://keepachangelog.com/en/1.1.0/",
            note: "the grouping-by-user-impact convention the /release-notes command follows",
          },
        ]}
      />

      <PageNav href="/use-cases/git-release" />
    </>
  );
}
