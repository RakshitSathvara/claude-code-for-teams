import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader, Section, SubHeading, Prose, Callout, Steps, Step, Table, Checklist,
  Card, Grid, FileTree, PromptBox, Takeaways, Sources, PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Refactoring & migrations",
  description:
    "The fan-out recipe for one mechanical change across hundreds of files: pin the pattern on one file, script the loop, commit per file, and review by invariant.",
};

/* -------------------------------------------------------------------------- */
/* Samples                                                                     */
/* -------------------------------------------------------------------------- */

const SKILL = `---
name: tailwind-migration
description: Convert one React component from styled-components to Tailwind utility classes, following the project's agreed mapping. Use only when explicitly asked to migrate a named file.
argument-hint: <path-to-component>
disable-model-invocation: true
allowed-tools: Read, Edit
---

# Migrate one component: styled-components -> Tailwind

Target file: $ARGUMENTS

## Scope

Edit **only** the target file. Do not touch imports in sibling files, do not
update the barrel export, do not rename anything. If the change appears to
require a second file, stop and record an exception instead.

## Procedure

1. Read the target file in full, then read migration/PATTERN.md and apply it
   exactly. PATTERN.md is the source of truth, not your own judgement about
   what "equivalent Tailwind" means.
2. Replace each styled component with the plain element plus \`className\`, and
   delete the now-unused \`styled-components\` import.
3. Preserve prop-driven styling as conditional classes; never drop a prop.
4. Leave every non-style line byte-identical. No reformatting, no reordering
   imports, no "while I'm here" fixes.

## When you cannot do it cleanly

Do not guess and do not force it. Make **no edits at all**, append one line to
migration/EXCEPTIONS.md in the form \`<path> — <one-sentence reason>\`, and stop.
Cases that qualify: the component interpolates a runtime value with no utility
equivalent; it uses a theme token PATTERN.md does not map; it is generated code,
or a test asserts on the generated class names.

A file in EXCEPTIONS.md is a success. A file forced into a shape nobody can
review is not.`;

const PATTERN = `# styled-components -> Tailwind: the agreed mapping

Written after migrating src/components/Badge.tsx by hand on 2026-07-14.
Anything not in this file is an exception. Add to it, do not improvise.

## Tokens

| \`theme.space.sm\` (8px)  | \`theme.space.md\` (16px) | \`theme.color.danger\` |
| ---------------------- | ---------------------- | ------------------- |
| \`p-2\` / \`gap-2\`         | \`p-4\` / \`gap-4\`         | \`text-rose-600\`     |

## Structural rules

- \`styled.div\` with no props    -> \`<div className="...">\`
- \`styled(Foo)\`                 -> \`<Foo className="...">\`, keep Foo imported
- \`css\` helper inside a template -> inline the utilities, no shared constant
- Media queries                  -> \`sm:\` / \`md:\` / \`lg:\` prefixes only

## Known exceptions (do not attempt)

- Anything under src/legacy/** — that tree is being deleted in Q4.
- Components importing @acme/charts — that package ships its own theme.`;

const LIST = `mkdir -p migration

# Prefer a deterministic list. If ripgrep can express the criterion, use ripgrep:
# free, reproducible, and re-runnable at the end as your completeness check.
rg -l "from 'styled-components'" src --glob '*.tsx' | sort > migration/files.txt
wc -l < migration/files.txt          # 214

# Reach for the agent only when the criterion is genuinely semantic, and pin the
# shape of the answer with a schema so you get a list, not a paragraph.
claude -p "List every component under src/ that renders a themed button but does
not import our Button primitive. Repo-relative paths only." \\
  --output-format json \\
  --json-schema '{"type":"object","properties":{"files":{"type":"array","items":{"type":"string"}}},"required":["files"]}' \\
  | jq -r '.structured_output.files[]' | sort > migration/files.txt`;

const RUN = `#!/usr/bin/env bash
# migration/run.sh — apply one mechanical change across a file list.
# One commit per file. Resumable. Refuses to start on a dirty tree.
#
#   usage: migration/run.sh migration/files.txt

set -uo pipefail

LIST="$1"
DONE="$LIST.done"     # files already migrated — this is what makes it resumable
LOG="$LIST.log"       # file <TAB> verdict <TAB> detail
touch "$DONE" "$LOG"

# A dirty tree makes every recovery below ambiguous: you can no longer tell the
# agent's edits from yours, so you can no longer revert one without the other.
if [ -n "$(git status --porcelain)" ]; then
  echo "working tree is dirty — commit or stash before fanning out" >&2
  exit 1
fi

total=$(wc -l < "$LIST" | tr -d ' ')
i=0

while IFS= read -r file; do
  i=$((i + 1))
  grep -qxF "$file" "$DONE" && continue
  printf '[%d/%d] %s\\n' "$i" "$total" "$file"

  # </dev/null matters. claude -p reads piped stdin, and this loop's stdin is
  # $LIST — without it the first call swallows the rest of your file list.
  json=$(claude -p "/tailwind-migration $file" \\
           --allowedTools "Read,Edit" \\
           --output-format json </dev/null)
  cost=$(printf '%s' "$json" | jq -r '.total_cost_usd // 0')

  touched=$(git status --porcelain | sed 's/^...//')

  if [ -z "$touched" ]; then
    # No edit: already migrated, or logged to EXCEPTIONS.md. Both are fine.
    printf '%s\\tNOOP\\t-\\n' "$file" >> "$LOG"; echo "$file" >> "$DONE"; continue
  fi

  # The skill said "edit only the target file". Trust it, then verify it.
  if [ "$touched" != "$file" ]; then
    printf '%s\\tSTRAY\\t%s\\n' "$file" "$(echo "$touched" | tr '\\n' ' ')" >> "$LOG"
    git checkout -- . && git clean -qfd   # tree was clean at start, so this is safe
    continue
  fi

  if ! migration/check.sh "$file" >/dev/null 2>&1; then
    printf '%s\\tFAIL\\tcheck.sh rejected the result\\n' "$file" >> "$LOG"
    git checkout -- "$file"; continue
  fi

  git add -- "$file"
  git commit -q -F - <<COMMIT
migrate($(basename "$file")): styled-components -> Tailwind

Mechanical change applied by migration/run.sh.
Pattern: migration/PATTERN.md. Reviewed by invariant, not by eye.
COMMIT

  printf '%s\\tOK\\t%s\\n' "$file" "$cost" >> "$LOG"; echo "$file" >> "$DONE"
done < "$LIST"

awk -F'\\t' '{c[$2]++} END {for (k in c) printf "%-6s %d\\n", k, c[k]}' "$LOG"
awk -F'\\t' '$2=="OK" {s+=$3} END {printf "cost   $%.2f\\n", s}' "$LOG"`;

const CHECK = `#!/usr/bin/env bash
# migration/check.sh — the per-file gate. Keep it under ~10s: it runs 214 times.
set -euo pipefail
file="$1"

npx tsc --noEmit --incremental > /dev/null   # catches the deleted-import failures
npx eslint "$file"
npx vitest related "$file" --run --silent    # only the tests that touch this file`;

const VERIFY = `#!/usr/bin/env bash
# migration/verify.sh — assert the properties the migration was supposed to
# establish. This is what you read instead of 214 diffs.
set -uo pipefail
base=$(git merge-base HEAD main)

echo "== 1. The old thing is gone =="
rg -l "from 'styled-components'" src || echo "  clean"

echo "== 2. Every commit touches exactly one file =="
git log --format='%H %s' "$base"..HEAD | while read -r sha subject; do
  n=$(git show --name-only --format= "$sha" | grep -c .)
  [ "$n" -eq 1 ] || echo "  $sha touches $n files — $subject"
done

echo "== 3. Changed lines that do NOT match the expected transformation =="
# The one that earns its keep. A clean run prints nothing here. A real run
# prints five or six lines, and those are the entire manual review.
git diff "$base"..HEAD -U0 \\
  | grep -E '^[+-]' | grep -vE '^(\\+\\+\\+|---)' \\
  | grep -vE "styled-components|styled\\.|className=|^\\+import|^-import" \\
  | sort -u`;

const SLICES = `# Parallel by SLICE, not by file. The loop above does global git operations
# (status, add, commit), so two copies in one checkout corrupt each other's
# commits. One worktree per slice gives each loop its own index.

split -n l/4 -d migration/files.txt migration/slice-

for s in migration/slice-0*; do
  name="mig-$(basename "$s")"
  git worktree add "../wt-$name" -b "$name"
  ( cd "../wt-$name" && npm ci --silent && migration/run.sh "$s" ) &
done
wait

# Merge the four branches in order. Because every commit touches one file and no
# two slices share a file, this never conflicts.
for s in migration/slice-0*; do git merge --no-edit "mig-$(basename "$s")"; done`;

const WORKTREE_CFG = `{
  "worktree": {
    "baseRef": "head",
    "sparsePaths": [".claude", "packages/web", "packages/shared"],
    "symlinkDirectories": ["node_modules"]
  }
}`;

const DIFF = `- import styled from 'styled-components';
-
- const Badge = styled.span\`
-   display: inline-flex;
-   padding: \${(p) => p.theme.space.sm}px \${(p) => p.theme.space.md}px;
-   border-radius: 9999px;
-   color: \${(p) => (p.tone === 'danger' ? p.theme.color.danger : p.theme.color.fg)};
- \`;
-
  export function StatusBadge({ tone, children }: Props) {
-   return <Badge tone={tone}>{children}</Badge>;
+   return (
+     <span
+       className={\`inline-flex rounded-full px-4 py-2 \${
+         tone === 'danger' ? 'text-rose-600' : 'text-fg'
+       }\`}
+     >
+       {children}
+     </span>
+   );
  }`;

const ROLLBACK = `# File 137 broke the build. You have one commit per file, so:

git log --oneline main..HEAD | head -3
# 8f2a1c3 migrate(Toolbar.tsx): styled-components -> Tailwind   <- the bad one
# 4b91e07 migrate(Card.tsx): styled-components -> Tailwind

git revert --no-edit 8f2a1c3           # drop one file's change, keep 136 others
sed -i '' '/src\\/ui\\/Toolbar.tsx/d' migration/files.txt.done   # let it retry
migration/run.sh migration/files.txt   # resumes at 138

# Nuclear option, still cheap, because nothing else lives on this branch:
git reset --hard main && rm migration/files.txt.done`;

const BATCH = `# Packaged parallel fan-out, if you would rather not own a shell script.
# /batch splits one instruction into 5-30 worktree-isolated subagents, each of
# which opens its own pull request.
/batch migrate every component under src/components from styled-components to
Tailwind, following migration/PATTERN.md exactly, one PR per component

# Or a dynamic workflow, for jobs too big for one conversation: Claude writes a
# JavaScript orchestration script and a runtime executes it in the background.
use a workflow to migrate every component under src/components from
styled-components to Tailwind, working on each file in its own isolated copy

/workflows      # p pauses, x stops, r restarts one agent, s saves the run`;

const DRY_RUN = `head -3 migration/files.txt > migration/dry.txt
migration/run.sh migration/dry.txt
git log --oneline main..HEAD          # exactly 3 commits, or the script is wrong
git diff main..HEAD                   # read every line of this one`;

const DOCS_LOOP = `for file in $(cat files.txt); do
  claude -p "Migrate $file from React to Vue. Return OK or FAIL." \\
    --allowedTools "Edit,Bash(git commit *)"
done`;

const STAGES: { n: string; label: string; sub: string; gate?: "human" | "auto" }[] = [
  { n: "1", label: "One file, by hand", sub: "until the diff is exactly right", gate: "human" },
  { n: "2", label: "Write the pattern down", sub: "PATTERN.md + a skill", gate: "human" },
  { n: "3", label: "Build the file list", sub: "rg -l, or an agent with a schema" },
  { n: "4", label: "Dry run on 3", sub: "fix the prompt, not the files", gate: "human" },
  { n: "5", label: "Fan out over 211", sub: "headless loop, one commit per file" },
  { n: "6", label: "Verify the invariant", sub: "verify.sh, not 211 diffs", gate: "auto" },
];

/* -------------------------------------------------------------------------- */

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Use cases"
        title="Refactoring & migrations"
        minutes={20}
        accent="agent"
        tags={["claude -p", "worktrees", "/batch"]}
        lede={
          <>
            The same mechanical change across two hundred files. The agent is not the hard part
            here and never was — <strong>review is</strong>. This playbook is about pinning the
            pattern on one file, fanning it out with a script you can resume, and arriving at a
            branch a human can actually approve.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="the-job" title="The job">
          <Prose>
            <p>
              You have a change that is conceptually one line and practically two hundred files.
              Drop a deprecated API. Move off styled-components. Take a monorepo from CommonJS to
              ESM. Replace a logging call whose signature changed. The transformation is boring;
              there is just a lot of it, and each file has enough local variation that a{" "}
              <code>sed</code> script would mangle a dozen of them silently.
            </p>
            <p>
              The trap is thinking of this as a big prompt. It is not. It is one small prompt run
              two hundred times, plus the engineering around it that makes two hundred results
              trustworthy. Almost all the value on this page is in that second half.
            </p>
          </Prose>

          <Figure
            title="The recipe, and where a human looks"
            caption="Three human gates, and the last of them is the only place anyone reads a diff line by line. Everything after step 4 is checked by property, not by eye — which is the only way 214 files ever gets approved."
          >
            <ol className="flex min-w-[680px] items-stretch gap-2">
              {STAGES.map((s, i) => (
                <li key={s.n} className="relative flex-1">
                  <div className="h-full rounded-lg border border-line bg-surface p-3">
                    <span className="font-mono text-[11px] font-semibold text-agent">{s.n}</span>
                    <p className="mt-1.5 text-[12.5px] font-semibold leading-snug text-fg">{s.label}</p>
                    <p className="mt-1 text-[11px] leading-snug text-faint">{s.sub}</p>
                    {s.gate && (
                      <p
                        className="mt-2 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                        style={{
                          background: s.gate === "human" ? "var(--accent-soft)" : "var(--ok-soft)",
                          color: s.gate === "human" ? "var(--accent)" : "var(--ok)",
                        }}
                      >
                        {s.gate === "human" ? "you look" : "machine checks"}
                      </p>
                    )}
                  </div>
                  {i < STAGES.length - 1 && (
                    <span aria-hidden className="absolute -right-[11px] top-1/2 z-10 -translate-y-1/2 text-faint">
                      →
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </Figure>

          <SubHeading>Pick the scale before you pick the tool</SubHeading>
          <Prose>
            <p>
              Four options ship and they are not interchangeable. The mistake that costs most is
              using an interactive session for row four: you will compact three times, and the
              pattern will drift between file 40 and file 180.
            </p>
          </Prose>

          <Table
            head={["Scale", "Tool", "What you give up"]}
            rows={[
              [
                <>2&ndash;10 files</>,
                <>An interactive session. The docs&rsquo; own advice: refactor in <em>small, testable increments</em>.</>,
                <>Nothing. Do not build machinery for ten files.</>,
              ],
              [
                <>10&ndash;50 files</>,
                <><code>/batch &lt;instruction&gt;</code> — splits the change into 5&ndash;30 worktree-isolated subagents, each opening a pull request.</>,
                <>Per-file control of the prompt, and you now have up to 30 PRs to merge.</>,
              ],
              [
                <>50&ndash;500 files, needs iteration</>,
                <>A dynamic workflow (<code>use a workflow to&hellip;</code> or <code>ultracode:</code>). Claude writes a JS orchestration script; a runtime runs it in the background.</>,
                <>Resumability across sessions — exit Claude Code mid-workflow and the next session starts it fresh.</>,
              ],
              [
                <>200+ files, one fixed pattern</>,
                <>Headless fan-out: <code>claude -p</code> in a shell loop you wrote.</>,
                <>Convenience. In exchange you get per-file commits, a resume file, a cost log, and something CI can run.</>,
              ],
            ]}
            caption="Rows two and three are shipped Claude Code features; row four is a shell loop the best-practices guide has recommended since the beginning. Row four is what the rest of this page builds."
          />
        </Section>

        <Section id="setup" title="The setup: files on disk before you start" kicker="STEP 0">
          <Prose>
            <p>
              A migration that lives in a conversation dies at the first compact. Everything that
              matters goes on disk first — the docs are blunt about this for cross-package work:{" "}
              <em>save the plan to a file before editing</em>, because a long session compacts and
              the saved plan survives where conversation history may not.
            </p>
          </Prose>

          <FileTree
            nodes={[
              {
                name: "migration/", kind: "dir", accent: "agent",
                note: "everything about this migration, deleted when it merges",
                children: [
                  { name: "PATTERN.md", note: "the agreed transformation, written by you" },
                  { name: "files.txt", note: "the work queue, one path per line" },
                  { name: "EXCEPTIONS.md", note: "files the agent refused — the real deliverable" },
                  { name: "run.sh", note: "the fan-out loop" },
                  { name: "check.sh", note: "the per-file gate" },
                  { name: "verify.sh", note: "the invariant, run once at the end" },
                ],
              },
              {
                name: ".claude/skills/tailwind-migration/", kind: "dir", accent: "skill",
                children: [{ name: "SKILL.md", note: "the prompt, versioned with the code" }],
              },
            ]}
            caption="PATTERN.md and the skill are deliberately separate. The skill is the procedure and rarely changes; PATTERN.md is the lookup table and changes every time you hit a case you had not considered."
          />

          <CodeBlock
            lang="markdown"
            code={SKILL}
            filename=".claude/skills/tailwind-migration/SKILL.md"
            tone="good"
            label="The prompt, versioned"
            caption="Three things earn their place. disable-model-invocation: true means Claude never decides on its own to start migrating files. The scope section is a hard boundary the script later verifies. And the escape hatch — write to EXCEPTIONS.md and make no edits — is what turns the hard cases into a list instead of into damage."
          />

          <Callout variant="key" title="Why a skill and not a long -p string">
            <p>
              Skills work in headless mode: include <code>/skill-name</code> in the prompt string
              and it loads. So the prompt lives in a reviewed, version-controlled file your
              teammates can improve, rather than in a bash string nobody can diff. When you refine
              the prompt after the dry run, that refinement is a commit.
            </p>
          </Callout>

          <CodeBlock
            lang="markdown"
            code={PATTERN}
            filename="migration/PATTERN.md"
            caption="Write this after you migrate the first file by hand, not before. Anything written before is a guess; anything written after is a finding."
          />
        </Section>

        <Section id="loop" title="The loop" kicker="STEPS 1–6">
          <Steps>
            <Step n={1} title="Do exactly one file, interactively, until the diff is perfect">
              <p>
                Not one file quickly. One file until you would merge it. Every ambiguity you resolve
                here is one you do not resolve two hundred times; every one you skip becomes two
                hundred inconsistent guesses.
              </p>
              <PromptBox>
                <p>
                  Migrate src/components/Badge.tsx from styled-components to Tailwind. Change
                  nothing but styling. Show me the diff before writing it, and tell me every
                  decision you had to make that a rule could have decided for you.
                </p>
              </PromptBox>
              <p>
                That last clause is the whole step. The list it produces is the first draft of{" "}
                <code>PATTERN.md</code>.
              </p>
            </Step>

            <Step n={2} title="Write the pattern down, then have Claude write it down again">
              <p>
                Ask for the rules back in a form you could hand to a stranger, then edit them
                yourself — the agent will happily describe what it did rather than what it should
                have done.
              </p>
              <PromptBox>
                <p>
                  Write migration/PATTERN.md: the exact mapping you just applied, as a table, plus
                  every case where you had to decide something and what you decided. Under 60
                  lines. Someone who has never seen this codebase must be able to apply it.
                </p>
              </PromptBox>
            </Step>

            <Step n={3} title="Build the file list with the cheapest tool that can express it">
              <p>
                A migration is only as good as its queue. If <code>rg -l</code> can find the files,
                use <code>rg -l</code>: it is free, deterministic, and re-runnable at the end as
                your completeness check. Spend agent tokens on the list only when the criterion is
                semantic.
              </p>
              <CodeBlock lang="bash" code={LIST} filename="build the queue" />
            </Step>

            <Step n={4} title="Dry run on three files, and fix the prompt rather than the files">
              <p>
                The best-practices guide says it plainly:{" "}
                <em>refine your prompt based on what goes wrong with the first 2&ndash;3 files,
                then run on the full set.</em>{" "}
                Take the three most different files you can find, not the three easiest. If a diff
                is wrong, resist fixing it by hand — fix <code>PATTERN.md</code> or the skill and
                re-run. A hand-fix at file 3 is a bug you ship at files 4 through 214.
              </p>
              <CodeBlock lang="bash" code={DRY_RUN} />
            </Step>

            <Step n={5} title="Fan out over the rest">
              <p>
                Now it is a script, not a session. Start it, go do something else, come back to a
                log. Budget for it: at two hundred files this is real spend, and the loop below
                prints the total so you learn what your per-file cost actually is.
              </p>
            </Step>

            <Step n={6} title="Verify the invariant, then read the exceptions">
              <p>
                Run <code>verify.sh</code>. Then open <code>EXCEPTIONS.md</code>, which is where
                the interesting work is and where you will spend most of the day.
              </p>
            </Step>
          </Steps>
        </Section>

        <Section id="fan-out" title="The fan-out script">
          <Prose>
            <p>
              The documented starting point is four lines, and it is genuinely the right sketch:
              generate a list, loop, scope the tools.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={DOCS_LOOP}
            caption="From the Claude Code best-practices guide. Correct in shape, and about four production problems short of usable: no resume, no per-file verification, no dirty-tree guard, and a permission rule that will not do what you expect."
          />

          <Callout variant="warn" title="That --allowedTools rule does not authorize the commit you think it does">
            <p>
              Permission rules match <strong>each subcommand independently</strong>. Compound
              commands split on <code>&amp;&amp;</code>, <code>||</code>, <code>;</code>,{" "}
              <code>|</code> and newlines, so <code>Bash(git commit *)</code> does not authorize{" "}
              <code>git add -A &amp;&amp; git commit -m &quot;x&quot;</code> — and an agent asked
              to commit will reach for exactly that. In headless mode there is nobody to answer the
              prompt, so the run stalls, or the commit silently never happens and file 2 lands in
              the same commit as file 1.
            </p>
            <p>
              The fix below is to not grant git at all. Let the agent edit; let the{" "}
              <em>script</em> commit. The script is deterministic, and it is the thing that has to
              guarantee one commit per file.
            </p>
          </Callout>

          <CodeBlock
            lang="bash"
            code={RUN}
            filename="migration/run.sh"
            tone="good"
            label="The real one"
            numbered
            caption="Four things here are not optional: the dirty-tree guard, </dev/null on the claude call, the stray-edit check, and the .done file. Everything else is taste."
          />

          <Grid cols={2}>
            <Card eyebrow="Eats an afternoon" title="stdin theft" accent="agent">
              <p>
                Inside <code>while read &hellip; done &lt; files.txt</code> the loop&rsquo;s stdin{" "}
                <em>is</em> the file list, and <code>claude -p</code> reads piped stdin. Without{" "}
                <code>&lt;/dev/null</code> the first invocation consumes the remaining 213 lines as
                its own input, the loop exits after one iteration, and everything looks like it
                worked.
              </p>
            </Card>
            <Card eyebrow="Eats a branch" title="stray edits" accent="agent">
              <p>
                You told the skill to touch one file. Sometimes it fixes an import in a sibling
                &ldquo;while it was there.&rdquo; Now your one-commit-per-file invariant is false
                and your revert story is gone — so verify it after every invocation rather than
                trusting it.
              </p>
            </Card>
          </Grid>

          <CodeBlock
            lang="bash"
            code={CHECK}
            filename="migration/check.sh"
            caption="This runs 214 times, so its wall clock is your migration's wall clock. A type check plus the related tests is usually the right trade; a full suite per file is not."
          />

          <SubHeading>Going parallel</SubHeading>
          <Prose>
            <p>
              Do not parallelize the loop inside one checkout. It does global git operations —{" "}
              <code>status</code>, <code>add</code>, <code>commit</code> — and two concurrent
              copies will interleave each other&rsquo;s staged files. Parallelize by slice instead:
              one worktree per slice, sequential inside each.
            </p>
          </Prose>

          <CodeBlock lang="bash" code={SLICES} filename="parallel by slice" />

          <Prose>
            <p>
              Claude Code&rsquo;s own worktree support is the better front door when a human is
              driving. <code>claude --worktree mig-web</code> creates{" "}
              <code>.claude/worktrees/mig-web</code> on branch <code>worktree-mig-web</code>; add{" "}
              <code>.claude/worktrees/</code> to <code>.gitignore</code>. A worktree is a fresh
              checkout, so you install dependencies in it — which is what{" "}
              <code>symlinkDirectories</code> exists to make bearable. Gitignored files your build
              needs (<code>.env</code>, local config) do not come along unless you list them in a{" "}
              <code>.worktreeinclude</code> at the project root.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={WORKTREE_CFG}
            filename=".claude/settings.json"
            caption='baseRef: "head" branches from your local HEAD instead of origin/HEAD — you want that when the migration builds on unpushed commits. sparsePaths are relative to the repo root, and .claude must be listed explicitly because root-level directories are not checked out by default.'
          />

          <Callout variant="warn" title="Headless worktrees are never cleaned up">
            <p>
              Interactive sessions offer to clean up on exit. Runs with <code>-p</code> have no
              exit prompt, so their worktrees stay on disk forever; remove them yourself with{" "}
              <code>git worktree remove</code>. Two hundred abandoned worktrees, each with its own{" "}
              <code>node_modules</code>, is a memorable way to fill a laptop.
            </p>
          </Callout>

          <SubHeading>If you would rather not own a shell script</SubHeading>
          <CodeBlock
            lang="text"
            code={BATCH}
            caption="The packaged versions. Real constraints: workflows cap at 16 concurrent agents and 1,000 agents per run, warn above 25 agents or a projected 1.5M tokens, and cannot resume across sessions — quit Claude Code mid-run and the next session starts over. Their subagents also always run in acceptEdits mode and inherit your allowlist, so widen the allowlist before a long run, not during."
          />
        </Section>

        <Section id="review" title="Making 200 diffs reviewable">
          <Prose>
            <p>
              This is the section that decides whether the migration merges. Nobody reads two
              hundred diffs. What actually happens is that a reviewer reads four, gets bored,
              approves, and the two mistakes ship. Your job is to make the review a question about
              a <em>property</em> rather than about two hundred files — and two of the three
              mechanics below are choices you make before the run, not after.
            </p>
          </Prose>

          <Table
            head={["Mechanic", "What it buys the reviewer"]}
            rows={[
              [
                <>One commit per file</>,
                <>A bad file is <code>git revert &lt;sha&gt;</code>, not an archaeology project. It also makes &ldquo;did anything touch two files?&rdquo; a one-line check, which is the cheapest possible detector for the agent going off-script.</>,
              ],
              [
                <>A commit body naming the pattern</>,
                <>Every commit points at <code>PATTERN.md</code>. The reviewer reads that one file and then knows what all 214 commits claim to do. Review becomes verifying a claim.</>,
              ],
              [
                <>A script that asserts the invariant</>,
                <>&ldquo;Show me every changed line that is <em>not</em> part of the expected transformation.&rdquo; On a clean run it prints nothing. On a real run it prints five lines, and those five are the entire manual review.</>,
              ],
            ]}
          />

          <CodeBlock
            lang="bash"
            code={VERIFY}
            filename="migration/verify.sh"
            tone="good"
            label="Review by property"
            caption="Section 3 is the trick worth stealing. Invert the filter: instead of reading what changed, read only what changed that you cannot explain. Put this output in the PR description and the reviewer's job becomes twenty seconds plus whatever it printed."
          />

          <Callout variant="tip" title="Put the exception count in the PR title">
            <p>
              A PR titled <em>&ldquo;Tailwind migration: 207 of 214 files, 7 exceptions listed in
              migration/EXCEPTIONS.md&rdquo;</em> gets reviewed. One titled{" "}
              <em>&ldquo;Tailwind migration&rdquo;</em> with 214 files gets rubber-stamped. Same
              diff; the first one tells the reviewer where to look.
            </p>
          </Callout>

          <Checklist
            title="Before you ask anyone to review a fan-out branch"
            items={[
              <><strong>The branch contains nothing else.</strong> No drive-by fixes, no dependency bumps, no formatting. One unrelated commit and the branch stops being mechanically reviewable.</>,
              <><code>verify.sh</code> output is pasted into the PR description, including the lines it could not explain.</>,
              <><strong>The completeness check re-runs the original query.</strong> Your original <code>rg -l</code> should now return only the paths in <code>EXCEPTIONS.md</code>. Anything else means your file list was wrong, not your migration.</>,
              <><code>EXCEPTIONS.md</code> has a named owner and a ticket per line. Otherwise it is a list of things nobody will ever do.</>,
              <>The <code>log</code> counts add up: <code>OK + NOOP + FAIL + STRAY</code> equals the line count of <code>files.txt</code>. If not, the loop exited early and you have a silent partial migration.</>,
            ]}
          />
        </Section>

        <Section id="migrations" title="Framework migrations, and the tail">
          <Prose>
            <p>
              Everything above assumed a fixed pattern. Framework and language migrations —
              styled-components to Tailwind, CommonJS to ESM, Jest to Vitest, Python 2 to 3, one
              ORM to another — mostly are that, plus a tail that is not.
            </p>
            <p>
              Call it 95/5, not as a measurement but as a planning posture. The bulk is genuinely
              mechanical and the agent will do it faster and more consistently than you will. Then
              there is a residue where the pattern does not apply, and that residue absorbs most of
              the calendar time. Anthropic&rsquo;s own teams describe reviewing an{" "}
              <em>80% complete solution</em> before taking over for final refinements, and its RL
              engineering team reports a one-shot attempt works about a third of the time on hard
              systems code. Neither number is your number. Both point the same direction: plan for
              a tail, and decide in advance who handles it.
            </p>
          </Prose>

          <CodeBlock
            lang="diff"
            code={DIFF}
            filename="src/components/StatusBadge.tsx"
            caption="The 95%: prop-driven styling, a theme token, a template literal. Boring, correct, and identical in 206 other files."
          />

          <Callout variant="danger" title="Do not let the agent finish the last 5%">
            <p>
              The dangerous outcome is not a file the agent refused. It is a file the agent{" "}
              <em>forced</em>: a component whose runtime CSS interpolation had no utility
              equivalent, so it invented an approximation that compiles, passes the type check,
              passes the tests, and renders four pixels differently at one breakpoint. That change
              is invisible to every gate on this page, and it is sitting in a branch of two hundred
              commits nobody is reading line by line.
            </p>
            <p>
              The escape hatch in the skill exists to prevent exactly this. Make refusal the cheap
              path and the tail becomes a list you can triage. Leave it out and the tail becomes
              defects distributed evenly through a diff too large to inspect.
            </p>
          </Callout>

          <Prose>
            <p>
              What actually lands in <code>EXCEPTIONS.md</code>, on every migration, roughly in
              this order of frequency: generated files; a test that asserts on the implementation
              you are replacing; a file where someone patched around the old API and the patch is
              load-bearing; dynamic dispatch the pattern cannot see (a string built at runtime, a
              barrel re-export through three hops); and one file that is genuinely just weird.
            </p>
            <p>
              Handle those in a single interactive session with the whole set in front of you. The
              docs&rsquo; guidance for cross-package work applies:{" "}
              <em>give Claude the whole change in one session</em>, because handing over the shared
              edit and its call sites together keeps decisions consistent instead of re-derived per
              file.
            </p>
          </Prose>

          <Transcript
            title="claude — the tail"
            lines={[
              { kind: "user", text: "Read migration/EXCEPTIONS.md. Group the 7 files by root cause, and for each group tell me whether it needs a pattern change, a hand fix, or a decision from me." },
              { kind: "tool", text: "Read(migration/EXCEPTIONS.md)" },
              { kind: "tool", text: "Read 7 files" },
              { kind: "claude", text: "Three groups. (1) 4 files interpolate theme.color.brand, which PATTERN.md doesn't map — pattern change, one line, then re-run those 4." },
              { kind: "claude", text: "(2) 2 files under src/charts import @acme/charts, which ships its own theme provider. Migrating them changes rendered output. Needs your decision." },
              { kind: "claude", text: "(3) 1 file, src/ui/Toolbar.tsx, computes a class string at runtime from a prop union. No mechanical equivalent. Hand fix, ~20 minutes." },
              { kind: "user", text: "Add the brand token to PATTERN.md and re-run just those 4. Leave the charts ones — I'll ask that team. Do Toolbar last, and show me the diff before writing." },
              { kind: "note", text: "Seven files, one session, three outcomes. This is the part of the migration that is actually engineering." },
            ]}
            caption="Notice the shape: the agent is triaging its own refusals, not being asked to try harder on them."
          />
        </Section>

        <Section id="safety" title="Rollback and safety">
          <Prose>
            <p>
              A fan-out is an autonomous process making hundreds of writes to your working tree.
              Three rules make that recoverable, and all three are free.
            </p>
          </Prose>

          <SubHeading>Never on a dirty tree</SubHeading>
          <Prose>
            <p>
              This is the guard at the top of <code>run.sh</code>, and it is not fussiness. The
              recovery paths in that script — <code>git checkout -- .</code>,{" "}
              <code>git clean -qfd</code> — are only safe because the tree was verifiably clean
              when the run started. Start dirty and the first stray-edit rollback deletes your
              uncommitted work, with no way to tell which changes were yours.
            </p>
            <p>
              Anthropic&rsquo;s teams say the same thing from the other side: start from a clean
              git state and commit checkpoints regularly so you can revert if the agent goes off
              track. Their data science team calls the whole pattern a slot machine — commit, let
              it run for thirty minutes, then accept the result or start fresh, because{" "}
              <em>starting over often has a higher success rate than trying to fix Claude&rsquo;s
              mistakes.</em> That advice only works if committing is free, which is exactly what a
              clean tree buys you.
            </p>
          </Prose>

          <Callout variant="danger" title="Checkpoints are not your rollback plan here">
            <p>
              <code>/rewind</code> and the automatic per-prompt checkpoints are excellent inside an
              interactive session and irrelevant to a fan-out. They only track changes made through
              Claude&rsquo;s file editing tools — changes from Bash commands and external processes
              are not captured — and the docs state outright that this{" "}
              <em>is not a replacement for git</em>. Your fan-out&rsquo;s commits come from a shell
              script; nothing about them is in a checkpoint. Git is the rollback plan. Checkpoints
              are a convenience for step 1.
            </p>
          </Callout>

          <SubHeading>Branch strategy: one branch, nothing else on it</SubHeading>
          <Prose>
            <ul>
              <li>
                Cut <code>migrate/tailwind</code> from a green <code>main</code>. If{" "}
                <code>main</code> is red you cannot tell your breakage from the existing breakage,
                and at file 137 that distinction is the only thing you will care about.
              </li>
              <li>
                Nothing else goes on the branch. Not a dependency bump, not a lint fix. The branch
                is a single claim — &ldquo;every commit here is PATTERN.md applied to one
                file&rdquo; — and that claim is what makes the review cheap.
              </li>
              <li>
                Rebase rarely, or not at all — two hundred single-file commits rebase fine right up
                until they do not. Merge <code>main</code> into the branch instead, in one commit,
                let <code>verify.sh</code> tell you whether anything drifted, and then merge the
                whole thing fast. A migration branch that sits for two weeks gets re-done.
              </li>
            </ul>
          </Prose>

          <SubHeading>When file 137 breaks the build</SubHeading>
          <Prose>
            <p>
              It will, and it should be a five-minute event rather than a bad afternoon. Because
              the per-file check gates each commit, a broken build usually means the failure
              crossed file boundaries — a deleted export something else imported, a shared type
              narrowed. The <code>.done</code> file is what makes the recovery boring.
            </p>
          </Prose>

          <CodeBlock lang="bash" code={ROLLBACK} filename="recovery" />

          <Prose>
            <p>
              And if 137&rsquo;s failure means the pattern was wrong all along: throw the branch
              away. You still have <code>PATTERN.md</code>, an improved skill, a file list and a
              log of what went wrong. Re-running 137 files costs money and no thought. That
              asymmetry — cheap to redo, expensive to debug a half-correct branch — is the whole
              argument for making the run reproducible in the first place.
            </p>
          </Prose>
        </Section>

        <Section id="fails" title="How this fails">
          <Table
            head={["Failure", "What you see", "What to do"]}
            rows={[
              [
                <>Loop exits after one file</>,
                <>One commit, no errors, script returns 0</>,
                <><code>claude -p</code> ate the file list from stdin. Add <code>&lt;/dev/null</code> to the invocation.</>,
              ],
              [
                <>Pattern drifts mid-run</>,
                <>Files 1&ndash;40 use one convention, 180&ndash;214 another</>,
                <>You ran this interactively and it compacted. Each <code>-p</code> invocation is a fresh context by design; that is the point of headless fan-out.</>,
              ],
              [
                <>Everything green, output wrong</>,
                <>Type check passes, tests pass, UI subtly off</>,
                <>The tail got forced instead of refused. Check whether <code>EXCEPTIONS.md</code> is suspiciously empty — zero exceptions on a 200-file migration is a red flag, not a win.</>,
              ],
              [
                <>Commits contain two files</>,
                <><code>verify.sh</code> section 2 prints shas</>,
                <>The agent edited outside its scope. Revert those commits, tighten the scope section in the skill, re-run just those files.</>,
              ],
              [
                <>Run stalls with no output</>,
                <>Process alive, nothing happening</>,
                <>A permission prompt with nobody to answer it, usually a compound Bash command splitting past your <code>--allowedTools</code> rule. Grant fewer tools, not more, and move the privileged work into the script.</>,
              ],
              [
                <>Cost is 4x the estimate</>,
                <><code>total_cost_usd</code> in the log</>,
                <>Files are bigger than your dry-run sample, or the skill is re-reading half the repo. Sample the three <em>largest</em> files, not the first three, before committing to a full run.</>,
              ],
            ]}
            caption="Every row is cheap to detect and expensive to discover late. That asymmetry is why the script logs a verdict per file rather than just running."
          />

          <Callout variant="class" title="Teaching this one">
            <p>
              Run it live on a repo of ten files with a deliberately broken eighth. The moment the
              class understands the page is when <code>run.sh</code> logs <code>FAIL</code> on file
              8, keeps going, and finishes with nine green commits and one line in the log. Then
              ask them how they would have found that file if the whole thing had been one commit.
            </p>
          </Callout>
        </Section>
      </div>

      <Takeaways
        items={[
          <>Do one file by hand until you would merge it, then write the pattern into <code>PATTERN.md</code> and a skill. Everything after that is execution.</>,
          <>Fan out with <code>claude -p</code> in a script you own. Four non-negotiables: dirty-tree guard, <code>&lt;/dev/null</code>, a stray-edit check, and a <code>.done</code> file so the run resumes.</>,
          <>Let the script commit, not the agent. One commit per file is what makes review, revert and resume all cheap at once.</>,
          <>Review by invariant. &ldquo;Show me every changed line that does not match the pattern&rdquo; turns 214 diffs into five lines a human reads.</>,
          <>Make refusal cheap. An empty <code>EXCEPTIONS.md</code> on a 200-file migration means the agent forced the hard cases, which is worse than not finishing.</>,
          <>The tail is where the time goes. Plan for the agent to do the mechanical bulk and flag the rest, then handle the flagged set in one session — see <Link href="/use-cases/code-review">Code review</Link> for the reviewer side of this.</>,
        ]}
      />

      <Sources
        sources={[
          { title: "Claude Code docs — Best practices", href: "https://code.claude.com/docs/en/best-practices", note: "the three-step fan-out recipe, --allowedTools scoping, and the 'refine on the first 2-3 files' rule" },
          { title: "Claude Code docs — Headless mode", href: "https://code.claude.com/docs/en/headless", note: "claude -p, --output-format json, --json-schema and structured_output, --bare, exit codes" },
          { title: "Claude Code docs — Common workflows", href: "https://code.claude.com/docs/en/common-workflows", note: "the incremental refactoring steps and 'do refactoring in small, testable increments'" },
          { title: "Claude Code docs — Worktrees", href: "https://code.claude.com/docs/en/worktrees", note: "--worktree, baseRef, sparsePaths, symlinkDirectories, .worktreeinclude, and the -p cleanup warning" },
          { title: "Claude Code docs — Dynamic workflows", href: "https://code.claude.com/docs/en/workflows", note: "concurrency and total-agent limits, the acceptEdits note, and why a workflow cannot resume across sessions" },
          { title: "Claude Code docs — Agents", href: "https://code.claude.com/docs/en/agents", note: "/batch as 5-30 worktree-isolated subagents, each opening a pull request" },
          { title: "Claude Code docs — Large codebases", href: "https://code.claude.com/docs/en/large-codebases", note: "'save the plan to a file before editing' and 'give Claude the whole change in one session'" },
          { title: "Claude Code docs — Permissions", href: "https://code.claude.com/docs/en/permissions", note: "rule syntax and the compound-command splitting rule that breaks Bash(git commit *)" },
          { title: "Claude Code docs — Skills", href: "https://code.claude.com/docs/en/skills", note: "frontmatter fields, $ARGUMENTS, and invoking a skill from inside a -p prompt string" },
          { title: "Claude Code docs — Checkpointing", href: "https://code.claude.com/docs/en/checkpointing", note: "/rewind, and the explicit warning that checkpoints miss Bash changes and are not a git replacement" },
          { title: "Claude Code docs — Costs", href: "https://code.claude.com/docs/en/costs", note: "rate-limit guidance worth reading before you queue two thousand invocations" },
          { title: "Anthropic — How Anthropic teams use Claude Code", href: "https://claude.com/blog/how-anthropic-teams-use-claude-code", note: "the 'slot machine' refactoring pattern, the 2-4x figure on routine refactors, and the one-third one-shot rate" },
        ]}
      />

      <PageNav href="/use-cases/refactoring-migrations" />
    </>
  );
}
