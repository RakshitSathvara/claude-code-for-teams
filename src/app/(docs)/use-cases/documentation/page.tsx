import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader, Section, SubHeading, Prose, Callout, Steps, Step, Table, Checklist, Grid, Card,
  FileTree, Takeaways, Sources, PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Documentation",
  description:
    "A docs skill that encodes your house style, a hook that catches docs going stale, and a slash command that writes release notes from a commit range — plus the short list of things you should never generate.",
};

/* -------------------------------------------------------------------------- */
/* Code samples                                                                */
/* -------------------------------------------------------------------------- */

const DOCS_SKILL = `---
name: docs
description: "Writes and updates documentation in this repo's house style: reference pages, how-to guides, docstrings, ADRs and changelog entries. Use when the user asks to document something, write or update a README, add JSDoc or docstrings, record a decision, draft release notes, or fix docs after a code change. Do NOT use for inline code comments, commit messages, or PR descriptions."
---

# Documentation for this repo

## Answer three questions before you draft

State the answers in one line each, in your reply, before you write anything.

1. **Reader** — who opens this page, and in what role.
2. **Prior knowledge** — what they already know, so you do not explain it again.
3. **Task** — what they are trying to finish in the next ten minutes.

If the request does not tell you 1 and 3, ask. A page written for "everyone"
is a page written for nobody, and it is the most common thing I have to throw
away.

## Pick one of four shapes. Do not blend them.

| Shape       | Reader is            | The page answers        | Lives in        |
|-------------|----------------------|-------------------------|-----------------|
| Tutorial    | new, no context      | walk me through it once | docs/tutorial/  |
| How-to      | working, has a goal  | how do I do X           | docs/how-to/    |
| Reference   | working, needs a fact| what are the arguments  | docs/reference/ |
| Explanation | reviewing a decision | why is it like this     | docs/adr/       |

A page that mixes a tutorial and a reference serves neither reader. If a draft
starts drifting between shapes, split it and cross-link.

## Rules that override everything else

1. **Read before you write.** Every behavioral claim comes from a file you
   opened in this session. Cite it in your reply as file:line so I can check.
   A claim derived from a function's name is a guess wearing a fact's clothes.
2. **Never restate the signature.** If a sentence could be deleted with no loss
   once the reader has the type in front of them, delete it.
   "@param limit - The limit." is worse than nothing: it costs a line, implies
   the doc is maintained, and carries no information.
3. **Never invent a why.** Look in this order: docs/adr/, the commit that
   introduced the line (git log -S '<symbol>'), the PR body, nearby comments.
   If none of them say why, write exactly:
   "Not recorded — ask the owner listed in CODEOWNERS."
   Do not write a plausible reason. That is the most expensive mistake
   available to you in this repo.
4. **Every example must run.** Run it. Paste the output you got, not the output
   you expect. If it cannot run here — it needs prod credentials, a device, a
   paid API — mark it "not verified" and say why.
5. **Say what breaks.** Every reference page ends with a Failure modes section:
   the errors it throws, the limits it enforces, and the thing people get wrong.
   That section is the reason anyone opens the page a second time.
6. **Flag uncertainty inline** with [UNVERIFIED: reason] rather than hedging in
   prose. I would rather delete five markers than find one confident lie.

## House style

- Second person, present tense, active voice. "Call issueInvoice", not
  "issueInvoice should be called".
- American spelling. Sentence case headings.
- Never "simply", "just", "easy", "obviously". Each one is a claim about the
  reader that you are not in a position to make.
- Lead with the answer, then the detail. Assume the second paragraph is unread.
- Code fences carry a language tag and are copy-pasteable in one piece. No
  "..." elisions inside something meant to be run.
- Link to the source file for anything that changes. Docs go stale; the link
  does not.

## Where things go

    docs/reference/<module>.md   one page per public module, mirroring src/<module>/
    docs/how-to/<task>.md        one page per task a person actually has
    docs/adr/NNNN-<slug>.md      decisions, numbered, never rewritten after merge
                                 (a superseded ADR gets a new file and a link)
    CHANGELOG.md                 Keep a Changelog headings, newest release first
    README.md                    what it is, how to run it, where to go next —
                                 a signpost, not a manual

For the ADR shape, read [references/adr-template.md](references/adr-template.md)
before writing. Do not read it for any other kind of page.

## Before you hand it back

- [ ] Reader, prior knowledge and task stated at the top of your reply
- [ ] Every behavioral claim has a file:line
- [ ] Every code sample was executed, or is marked unverified
- [ ] No sentence restates a signature
- [ ] No invented rationale anywhere
- [ ] The diff touches only the pages the request was about
- [ ] You listed what you deliberately did not document, and why`;

const ADR_TEMPLATE = `# ADR NNNN: <the decision, as one past-tense sentence>

- **Status:** proposed | accepted | superseded by ADR-NNNN
- **Date:** YYYY-MM-DD
- **Deciders:** <names, not "the team">

## Context

What was true when this was decided: the constraint, the deadline, the incident
that started it. Written so that someone in two years understands the pressure
without having been in the room. Cite the incident, ticket or contract by id.

## Decision

One paragraph. Active voice, past tense. "We moved sessions into Postgres."

## Options we rejected

One heading per option, each with the reason it lost. This section is the reason
the ADR exists — a decision without its alternatives is an announcement. If an
option was never seriously considered, write that, rather than inventing an
evaluation nobody performed.

## Consequences

What gets better, what gets worse, and what the team now has to live with.
Give the numbers you measured and mark the ones you estimated.

## Revisit when

The condition that would make this decision wrong. If you cannot name one, this
may not have been a decision.`;

const RELEASE_NOTES_CMD = `---
name: release-notes
description: Draft the CHANGELOG entry and release notes for a commit range.
argument-hint: <from-ref> <to-ref>
arguments: [from, to]
disable-model-invocation: true
allowed-tools: Bash(git log *) Bash(git show *) Bash(git diff *) Bash(gh pr view *)
---

## Commits in range

!\`git log --no-merges --pretty=format:'%h %an %s' $0..$1\`

## Shape of the change

!\`git diff --stat $0..$1 -- ':!*.lock' ':!*.snap' ':!dist/*'\`

## Public surface that moved

!\`git diff --name-only $0..$1 -- 'src/api/**' 'openapi.yaml' 'src/cli/**'\`

## The existing changelog, for style and heading levels

@CHANGELOG.md

## Your task

Produce two artifacts for the range $from..$to. Do not edit CHANGELOG.md, do not
tag, do not open a release.

### 1. The CHANGELOG entry

Keep a Changelog headings, in this order, omitting any that are empty:
\`### Added\`, \`### Changed\`, \`### Deprecated\`, \`### Removed\`, \`### Fixed\`,
\`### Security\`.

- **A commit is not a change.** Group the commits above into things a user
  would notice. Six commits that build one feature are one line.
- **Breaking changes come first**, under \`### Changed\`, each with the old call
  and the new call side by side. If a breaking change has no migration line,
  say so explicitly rather than leaving it out.
- **Omit** refactors, dependency bumps, CI and test-only commits, and any
  revert that cancels a commit inside this same range. A revert that cancels a
  commit from an *earlier* release is a \`### Fixed\` entry — describe the
  restored behavior, not the revert.
- **If a commit subject is uninformative** ("fix stuff", "wip", "address
  review"), run \`git show <sha>\` and describe what the diff does. Never
  paraphrase a subject you have not understood.
- **Never invent** an issue number, a CVE id, a contributor name or a date.
  Use only the ones that appear above.

### 2. The release notes

Three to six sentences for whoever opens the GitHub release. Lead with the one
thing that changes their day. Name the upgrade action if there is one. No
bullet list — the changelog is already the bullet list.

Finish with a line listing anything in the range you could not classify, so I
can look at it myself.`;

const CHANGELOG_CLI = `# The documented one-liner: stdin and stdout work like any Unix tool.
git log --oneline -20 | claude -p "summarize these recent commits"

# Scoped to a release range, with the diffstat so it can group by area.
git log --no-merges --pretty=format:'%h %s' v2.3.0..v2.4.0 \\
  | claude -p "Group these into Added / Changed / Fixed. One line per
      user-visible change. Omit refactors, bumps and CI. If a subject is
      uninformative, say so instead of guessing." \\
      --allowedTools "Read,Grep,Glob"

# In the release job, where you want it to read the diffs it does not understand.
claude -p "Draft the CHANGELOG entry for v2.3.0..v2.4.0 using the house rules in
  .claude/skills/docs/SKILL.md. Read the actual diff for any commit whose
  subject does not describe a user-visible change." \\
  --allowedTools "Read,Grep,Glob,Bash(git log *),Bash(git show *)" \\
  --output-format json > notes.json`;

const DRIFT_HOOK = `#!/usr/bin/env bash
# .claude/hooks/docs-drift.sh — Stop hook. Runs once per turn, not once per edit.
set -uo pipefail
command -v jq >/dev/null 2>&1 || exit 0

INPUT=$(cat)

# MANDATORY: never re-block a turn we already blocked, or you will loop.
[ "$(printf '%s' "$INPUT" | jq -r '.stop_hook_active')" = "true" ] && exit 0

# The escape hatch. Claude can decline once per turn, out loud, with a reason.
LAST=$(printf '%s' "$INPUT" | jq -r '.last_assistant_message // ""')
printf '%s' "$LAST" | grep -qF '[docs-ok]' && exit 0

cd "\${CLAUDE_PROJECT_DIR:-$PWD}" || exit 0

CHANGED=$( { git diff --name-only --diff-filter=ACMR HEAD;
             git ls-files --others --exclude-standard; } 2>/dev/null | sort -u)
[ -z "$CHANGED" ] && exit 0

# source prefix : the doc that must move with it.
# Keep this list SHORT. Every pair you add is a chance to be wrong at someone.
MAP=(
  "src/api/:docs/reference/api.md"
  "src/cli/:docs/reference/cli.md"
  "openapi.yaml:docs/reference/api.md"
  "src/db/migrations/:docs/how-to/run-a-migration.md"
)

STALE=()
for pair in "\${MAP[@]}"; do
  SRC="\${pair%%:*}"; DOC="\${pair##*:}"
  printf '%s\\n' "$CHANGED" | grep -q "^\${SRC}" || continue   # source untouched
  printf '%s\\n' "$CHANGED" | grep -qx "$DOC"    && continue   # doc already updated
  STALE+=("$DOC — because $SRC changed")
done

[ \${#STALE[@]} -eq 0 ] && exit 0

REASON="These docs are now behind the code in this working tree:

$(printf '  - %s\\n' "\${STALE[@]}")

Open each one and fix only the sentences this change makes false. Do not
rewrite the page, do not add sections, and do not delete a doc to satisfy this
check. If the change genuinely needs no doc update, say why in one line and
include the literal marker [docs-ok] in your reply."

jq -nc --arg r "$REASON" '{decision: "block", reason: $r}'
exit 0`;

const DRIFT_SETTINGS = `{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/docs-drift.sh",
            "args": [],
            "timeout": 20
          }
        ]
      }
    ]
  }
}`;

const DRIFT_CI = `#!/usr/bin/env bash
# scripts/docs-drift.sh — the PR gate. Asks one question: is any doc now false?
# Exits 1 with the offending sentences on stdout. Wire it to a required check.
set -uo pipefail

BASE="\${1:-origin/main}"
MERGE_BASE=$(git merge-base "$BASE" HEAD)

DIFF=$(git diff "$MERGE_BASE"...HEAD -- 'src/' ':!*.test.*' ':!*.snap')
[ -z "$DIFF" ] && { echo "No source changes; skipping docs check."; exit 0; }

printf '%s\\n' "$DIFF" | claude --bare -p "
The diff above is this pull request. Read docs/reference/ and docs/how-to/.

List ONLY sentences in those files that this diff makes factually FALSE: a
changed signature, a removed flag, a renamed field, a different default, an
example that would now error. Quote the sentence and give file:line.

Do not list docs that are merely incomplete. Do not suggest improvements. Do
not comment on tone, structure or coverage. If a doc is unchanged and still
true, it is not a finding.

If nothing in the docs is now false, reply with exactly: DOCS OK
" --allowedTools "Read,Grep,Glob" --max-turns 20 > drift.txt

cat drift.txt
grep -qx "DOCS OK" drift.txt || exit 1`;

const DOCSTRING_BAD = `/**
 * Creates an invoice.
 *
 * @param tenantId - The tenant ID.
 * @param lines - The line items.
 * @param options - The options object.
 * @returns A promise that resolves to an Invoice.
 */
export async function createInvoice(
  tenantId: string,
  lines: LineItem[],
  options?: CreateInvoiceOptions,
): Promise<Invoice> {`;

const DOCSTRING_GOOD = `/**
 * Creates a *draft* invoice. Drafts are invisible to the customer and excluded
 * from revenue reporting until \`issueInvoice\` is called on the returned id.
 *
 * Amounts are in minor units of the tenant's billing currency: 1250 is $12.50,
 * not $1250. This trips up every new caller — see docs/adr/0007-minor-units.md
 * for why we did not use decimals.
 *
 * @param options.idempotencyKey - Reuse the same key to retry a failed create
 * without double-billing. Keys are scoped to the tenant and expire after 24h;
 * a reused key past that window creates a second invoice.
 * @throws {MixedCurrencyError} when \`lines\` span more than one currency.
 * Split them into separate invoices; there is no conversion here.
 * @throws {TenantSuspendedError} when the tenant is past due. Callers in the
 * checkout path must catch this and show the dunning banner rather than a 500.
 */`;

const CLAUDE_MD = `## Docs

- Reference pages mirror src/ one-to-one. Changing a public signature in
  src/api/ means changing docs/reference/api.md in the same commit.
- Decisions go in docs/adr/, numbered, never rewritten after merge.
- Use the /docs skill for anything longer than a paragraph. It carries the
  house style and the rules about not inventing rationale.
- Never document behavior you have not read the implementation of.`;

/* -------------------------------------------------------------------------- */
/* Bespoke figure data                                                         */
/* -------------------------------------------------------------------------- */

const SPECTRUM = [
  {
    doc: "API reference",
    pct: 96,
    source: "Signatures, types, route tables, the OpenAPI file",
    verdict: "Generate it. Regenerate it every release.",
  },
  {
    doc: "Docstrings",
    pct: 78,
    source: "The function body, its error types, its callers",
    verdict: "Generate, then cut hard. The default output restates the signature.",
  },
  {
    doc: "Changelog & release notes",
    pct: 72,
    source: "git log over a tag range, plus the diffs behind vague subjects",
    verdict: "Generate. Quality is capped by your commit messages.",
  },
  {
    doc: "Onboarding map",
    pct: 46,
    source: "The repo, plus a judgment call about what to leave out",
    verdict: "Draft it, then a human deletes half.",
  },
  {
    doc: "How-to guide",
    pct: 38,
    source: "The code, plus knowing which task people actually have",
    verdict: "Give it the task. It cannot find the task.",
  },
  {
    doc: "ADR — the why",
    pct: 8,
    source: "A conversation in a room. The repo records the outcome, never the argument.",
    verdict: "Interview, never infer. This is where invented docs get expensive.",
  },
];

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Use case"
        title="Documentation"
        minutes={15}
        accent="skill"
        tags={["docs skill", "drift hook", "/release-notes"]}
        lede={
          <>
            Documentation has two failure modes and the famous one is the cheap one. Missing docs
            cost a reader an hour. A page that is <em>confidently wrong</em> costs them the hour plus
            the debugging session that follows plus their trust in every other page. An agent is very
            good at the half of this job that is transcription and very bad at the half that is
            judgment. The entire recipe below is about keeping those halves apart.
          </>
        }
      />

      <div className="space-y-12">
        {/* ---------------------------------------------------------------- */}
        <Section id="the-job" title="The job" kicker="WHAT YOU ARE ACTUALLY BUYING">
          <Prose>
            <p>
              Nobody has a documentation problem in the abstract. They have one of three problems,
              and they need different tools. <strong>Absence</strong> — the module has no docs, and a
              newcomer reads source to answer a question the author could have answered in a
              paragraph. <strong>Staleness</strong> — the page exists, it was true in March, and the
              flag was renamed in May. <strong>Noise</strong> — 900 lines of generated reference in
              which the four sentences that matter are indistinguishable from the 300 that restate
              type signatures.
            </p>
            <p>
              An agent fixes absence trivially and can make the other two significantly worse. That
              is not a reason to skip it; it is the reason the setup below spends more effort on
              rules for <em>deleting</em> than on rules for writing.
            </p>
          </Prose>

          <Figure
            title="How much of this page is already in the repo?"
            caption="The bar is the share of the finished page an agent can derive from the code and history in front of it. Everything to the right of the bar has to come out of a human's head, and an agent asked to fill that space will fill it — fluently, plausibly, and from nothing."
          >
            <div className="min-w-[620px] space-y-3">
              {SPECTRUM.map((s) => (
                <div key={s.doc} className="rounded-lg border border-line bg-surface p-3.5">
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="text-[13.5px] font-semibold text-fg">{s.doc}</p>
                    <p className="shrink-0 font-mono text-[11px] text-faint">
                      {s.pct}% derivable
                    </p>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${s.pct}%`, background: "var(--c-skill)" }}
                    />
                  </div>
                  <p className="mt-2.5 text-[12px] leading-snug text-muted">
                    <span className="text-faint">From: </span>
                    {s.source}
                  </p>
                  <p className="mt-1 text-[12px] italic leading-snug text-faint">{s.verdict}</p>
                </div>
              ))}
            </div>
          </Figure>

          <Prose>
            <p>
              Two things sit at the bottom of that list for the same reason, and they are the two
              things people most often try to automate first.
            </p>
            <p>
              <strong>An agent does not know what a reader needs to be told.</strong> It has read the
              code, so nothing in the code surprises it. The gap between what a newcomer knows and
              what the code assumes is invisible from inside the repository — that is precisely the
              knowledge a new hire has and loses within a fortnight. Ask for a getting-started guide
              and you will get an accurate description of the setup script and no mention of the
              environment variable everyone has to be told about in Slack.
            </p>
            <p>
              <strong>An agent does not know why.</strong> A repo records what was decided, never
              what was rejected. Ask why the amounts are integers and you will get a fluent paragraph
              about floating-point precision, which may be true, and which was not the reason. The
              docs give you a way to attack the tractable part of this — pointing Claude at the
              history rather than the current state, as in{" "}
              <em>&ldquo;look through ExecutionFactory&rsquo;s git history and summarize how its api
              came to be&rdquo;</em> — and that is genuinely useful. It still only recovers reasons
              somebody wrote down.
            </p>
          </Prose>

          <Table
            head={["The doc you want", "Who does what", "The failure if you get it wrong"]}
            rows={[
              [
                <>API reference</>,
                <>Agent writes it from the source; a human picks which modules are public</>,
                <>Reference for internal helpers nobody should call, which then get called</>,
              ],
              [
                <>Docstrings</>,
                <>Agent drafts; a human deletes every line that restates the signature</>,
                <>Comment bloat that makes the file longer and the diff noisier</>,
              ],
              [
                <>Changelog</>,
                <>Agent groups commits; a human sets the breaking-change line</>,
                <>A user upgrades and discovers the break at runtime</>,
              ],
              [
                <>Onboarding guide</>,
                <>Agent maps the repo; the last person onboarded says what confused them</>,
                <>An accurate map of a city you still cannot navigate</>,
              ],
              [
                <>ADR</>,
                <>Human supplies the context and the rejected options; agent writes it up</>,
                <>A plausible, sourceless rationale that gets cited in a design review</>,
              ],
            ]}
            caption="The pattern: the agent owns transcription and structure, the human owns selection and motive. Every row where that boundary blurs is a row where the doc becomes confidently wrong."
          />

          <Callout variant="key" title="The asymmetry that should shape every decision here">
            <p>
              A missing doc has a known cost and an obvious remedy: someone reads the code. A wrong
              doc has an unbounded cost, because the reader stops reading the code — that is what the
              doc was for. Given a choice between a gap and a guess, take the gap. Everything in the
              skill below that looks like excessive caution is buying that trade.
            </p>
          </Callout>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="setup" title="The setup" kicker="FOUR FILES">
          <Prose>
            <p>
              One skill so every author gets the same house style, one bundled reference so the ADR
              shape does not have to live in the skill body, one command for release notes, one hook
              for staleness. That is the whole apparatus.
            </p>
          </Prose>

          <FileTree
            nodes={[
              {
                name: ".claude/skills/docs/",
                kind: "dir",
                accent: "skill",
                children: [
                  { name: "SKILL.md", note: "the house style — auto-triggers, and /docs by hand" },
                  {
                    name: "references/",
                    kind: "dir",
                    children: [
                      { name: "adr-template.md", note: "read only when writing an ADR" },
                    ],
                  },
                ],
              },
              { name: ".claude/commands/release-notes.md", accent: "command", note: "/release-notes v2.3.0 HEAD" },
              { name: ".claude/hooks/docs-drift.sh", accent: "hook", note: "Stop hook — catches docs falling behind" },
              { name: ".claude/settings.json", note: "wires the hook up; commit it" },
              { name: "docs/", kind: "dir", note: "reference/, how-to/, adr/ — the skill enforces the split" },
            ]}
            caption="Nothing here is a service. The skill and the command are markdown; the hook is 40 lines of bash."
          />

          <SubHeading id="the-skill">The docs skill</SubHeading>
          <Prose>
            <p>
              A skill is the right primitive here for one specific reason: house style is knowledge
              that applies <em>sometimes</em>, and CLAUDE.md is loaded <em>always</em>. Putting 120
              lines of documentation style in CLAUDE.md taxes every session, including the ones that
              never touch a doc — and the best-practices page is blunt that a bloated CLAUDE.md
              causes Claude to ignore the rules you actually care about. A skill costs about a
              hundred tokens until it fires. See <Link href="/building/skills">Agent Skills</Link>{" "}
              for the mechanism and its costs.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={DOCS_SKILL}
            filename=".claude/skills/docs/SKILL.md"
            tone="good"
            label="The house style"
            caption="Note the description is quoted. It contains a colon, and an unquoted colon makes the YAML parse into empty metadata — the skill still works when you type /docs and silently never auto-triggers again."
          />

          <Prose>
            <p>Four parts of that file are doing most of the work:</p>
            <ul>
              <li>
                <strong>The three questions.</strong> Forcing reader, prior knowledge and task into
                the reply before the draft is the cheapest possible fix for the biggest weakness on
                this page. It does not give the agent the answer — it makes the missing answer
                visible to you in one line instead of thirty paragraphs later.
              </li>
              <li>
                <strong>Rule 2, the deletion rule.</strong> Without it you get JSDoc that restates
                the parameter list. With it you get a shorter, better file. This is the single
                highest-yield sentence in the skill.
              </li>
              <li>
                <strong>Rule 3, the sourced-why rule</strong>, including the exact replacement text.
                Give the model a concrete thing to write when it does not know, or it will write
                something fluent instead.
              </li>
              <li>
                <strong>The negative clause in the description</strong> — <em>do NOT use for inline
                code comments, commit messages, or PR descriptions</em>. Overlapping skills thrash
                without one; if you also run a <code>/pr-description</code> command, this clause is
                what keeps them out of each other&rsquo;s territory.
              </li>
            </ul>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={ADR_TEMPLATE}
            filename=".claude/skills/docs/references/adr-template.md"
            caption="A bundled reference: it enters context only when Claude opens it, which is only when it is writing an ADR. Keeping it out of SKILL.md is the difference between paying for it on every doc task and paying for it on one in twenty."
          />

          <SubHeading id="claude-md">What still belongs in CLAUDE.md</SubHeading>
          <Prose>
            <p>
              A handful of lines, and they are the ones that describe an obligation rather than a
              style. Note that the docs&rsquo; own CLAUDE.md guidance lists{" "}
              <em>detailed API documentation</em> under things to exclude — link to the docs instead
              of pasting them. More on the split in{" "}
              <Link href="/foundations/context">CLAUDE.md &amp; context engineering</Link>.
            </p>
          </Prose>

          <CodeBlock lang="markdown" code={CLAUDE_MD} filename="CLAUDE.md" copy={false} />
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="loop" title="The loop">
          <Prose>
            <p>
              Five steps. The third one is the one everybody skips and the only one that decides
              whether the output is worth committing.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="Find the gap before you fill it">
              <p>
                The documented recipe starts here, and the phrasing matters — you want a list of
                undocumented things, not a pile of drafts:{" "}
                <code>find functions without proper JSDoc comments in the auth module</code>. Then
                narrow it yourself. Public API first, the module people ask questions about second,
                internal helpers never.
              </p>
            </Step>
            <Step n={2} title="Name the reader, then generate">
              <p>
                <code>
                  /docs write docs/reference/invoices.md. Reader: a backend engineer on another team
                  integrating billing for the first time. They know our auth and our error
                  conventions. They do not know the invoice lifecycle.
                </code>{" "}
                The skill will ask if you leave the reader out, which is annoying exactly once and
                then becomes a habit.
              </p>
            </Step>
            <Step n={3} title="Run the editing pass, out loud">
              <p>
                This is where negative-value prose gets removed, and it works far better as an
                explicit second prompt than as a rule the first pass was supposed to have followed:{" "}
                <code>
                  Go back through what you just wrote. For each sentence, ask whether a reader who
                  has the signature in front of them learns anything from it. Delete every sentence
                  that fails. Show me the deletions as a diff and tell me the line count before and
                  after.
                </code>{" "}
                A good pass removes 30&ndash;50% of a first draft. If it removes nothing, it did not
                run.
              </p>
            </Step>
            <Step n={4} title="Make it prove the examples">
              <p>
                <code>
                  Run every code sample in that page. Paste the real output. Mark anything you could
                  not run and say why.
                </code>{" "}
                Docs are a place where the general rule applies with unusual force: have Claude show
                evidence rather than asserting success. A sample that has never been executed is the
                most reliable source of confidently-wrong documentation there is.
              </p>
            </Step>
            <Step n={5} title="Commit the doc with the code, never after">
              <p>
                A docs-only follow-up PR is how staleness starts. Same commit, same review, same
                reviewer. The hook in the next section exists to make this the path of least
                resistance rather than a policy nobody enforces.
              </p>
            </Step>
          </Steps>

          <Callout variant="tip" title="A separate session reads better than the one that wrote the code">
            <p>
              The session that just implemented the feature knows too much: it will skip the
              explanation you need because it already understands, in the same way it is biased
              toward code it just wrote when reviewing. Documenting from a fresh context — or from a
              subagent, so the forty files it reads never touch your main window — produces a page
              closer to what an outsider needs. See{" "}
              <Link href="/building/subagents">Subagents</Link> for the delegation shape and{" "}
              <Link href="/use-cases/codebase-onboarding">Onboarding to a codebase</Link> for the
              reverse trip: using the same tooling to read docs rather than write them.
            </p>
          </Callout>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="worked" title="A worked example" kicker="TWO ARTIFACTS">
          <SubHeading id="docstrings">Before and after, on one function</SubHeading>
          <Prose>
            <p>
              This is the whole argument about generated documentation, in eleven lines and then
              eighteen. The first is what you get from &ldquo;add JSDoc to this file.&rdquo; It is
              not wrong. It is worse than wrong: it is <em>costly and empty</em>.
            </p>
          </Prose>

          <CodeBlock
            lang="typescript"
            code={DOCSTRING_BAD}
            filename="src/billing/invoices.ts"
            tone="bad"
            caption="Every line above is already in the signature, in a machine-checked form. The comment adds six lines to the file, adds a thing that can go stale, and tells a reader nothing they did not have. Delete it and the file strictly improves."
          />

          <CodeBlock
            lang="typescript"
            code={DOCSTRING_GOOD}
            filename="src/billing/invoices.ts"
            tone="good"
            caption="Nothing here is derivable from the signature. It came from reading the implementation, the error classes, and one ADR — which is exactly the reading you should be delegating. The minor-units paragraph is there because a human said 'this trips up every new caller'; no amount of code-reading produces that sentence."
          />

          <SubHeading id="adr">Capturing an ADR from a decision that already happened</SubHeading>
          <Prose>
            <p>
              The highest-value documentation an agent will write for you is the kind that would
              otherwise not exist, and the reason it would not exist is that writing it up is boring
              and nobody has forty minutes. The trick is that the agent must interview rather than
              infer. Watch where the questions come from.
            </p>
          </Prose>

          <Transcript
            title="claude — main"
            lines={[
              { kind: "user", text: "we decided in standup to move sessions out of the shared redis into postgres." },
              { kind: "user", text: "capture it as an ADR. interview me for the parts you cannot read off the repo." },
              { kind: "tool", text: "Skill(docs) — house style loaded" },
              { kind: "tool", text: "Grep(pattern=\"redis\", path=\"src/\") — 23 files" },
              { kind: "tool", text: "Read(src/session/store.ts, src/config/redis.ts)" },
              { kind: "claude", text: "I can see the what: sessions in Redis, 14-day TTL, and store.ts is the" },
              { kind: "claude", text: "only writer (src/session/store.ts:31). Three things the repo cannot tell me:" },
              { kind: "claude", text: "  1. What went wrong with Redis — cost, an incident, an operational limit?" },
              { kind: "claude", text: "  2. What you rejected. Signed cookies? DynamoDB? Redis with persistence?" },
              { kind: "claude", text: "  3. What happens to the ~40k live sessions at cutover." },
              { kind: "user", text: "(1) two incidents in Q2 — redis is shared with the cache and a cache flood evicted live sessions." },
              { kind: "user", text: "(2) rejected signed cookies, we need server-side revocation for the enterprise SSO contract. dynamo was never seriously looked at." },
              { kind: "user", text: "(3) dual-write for two weeks then cut reads over." },
              { kind: "claude", text: "One more: the revocation requirement — is that in a contract or a spec I can cite?" },
              { kind: "user", text: "ENT-114." },
              { kind: "tool", text: "Read(.claude/skills/docs/references/adr-template.md)" },
              { kind: "tool", text: "Write(docs/adr/0012-sessions-in-postgres.md) — 58 lines" },
              { kind: "claude", text: "Written. Two things I flagged instead of guessing:" },
              { kind: "claude", text: "  - 'p99 session read moves from ~1ms to ~4ms' is my estimate, tagged" },
              { kind: "claude", text: "    [UNVERIFIED: not measured] under Consequences. Measure before merging." },
              { kind: "claude", text: "  - No rollback plan. You did not give me one and inventing one would be" },
              { kind: "claude", text: "    worse than the gap. The section says 'Not recorded'." },
              { kind: "note", text: "Four minutes. Three of them were the interview — the only part needing a human present." },
            ]}
            caption="The two flags at the end are the behavior you are paying for. An agent that had filled in a rollback plan would have produced a more complete-looking document and a strictly worse one, because the next person to read it would believe there was a rollback plan."
          />

          <Callout variant="warn" title="The ADR is the one place a fluent guess does real damage">
            <p>
              Reference pages get corrected by the first person who runs the example. An ADR does
              not: it is read months later, by someone deciding whether to reverse the decision, and
              it is the only surviving account. An invented &ldquo;Options we rejected&rdquo; section
              does not just mislead — it manufactures a consensus that never happened, and it will be
              quoted back at you in a design review. If the human cannot remember what was rejected,
              the honest ADR says so.
            </p>
          </Callout>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="changelog" title="Changelogs and release notes">
          <Prose>
            <p>
              This is the strongest use case on the page and the easiest to ship. The input is
              structured, complete, and already on disk; the output is formulaic; and the task is
              tedious enough that the alternative is usually nobody doing it. Two forms: a
              <code>/release-notes</code> command for the interactive path, and{" "}
              <code>claude -p</code> for the release job.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={RELEASE_NOTES_CMD}
            filename=".claude/commands/release-notes.md"
            tone="good"
            label="/release-notes v2.3.0 HEAD"
            caption="The !`...` blocks run before Claude sees the file, so the commit list, the diffstat and the existing CHANGELOG are already in the prompt — no tool calls, no guessing about which range you meant. See Slash commands for the injection syntax and the $0 / named-argument rules."
          />

          <Prose>
            <p>
              Three of those rules exist because of specific, repeatable failures.{" "}
              <strong>&ldquo;A commit is not a change&rdquo;</strong> stops a changelog that is just{" "}
              <code>git log</code> with bullets. <strong>The revert clause</strong> stops the
              nonsense entry &ldquo;reverted the fix for the thing we also added this
              release.&rdquo; And <strong>&ldquo;read the diff for uninformative subjects&rdquo;</strong>{" "}
              is the one that converts <code>fix stuff</code> into something a user can act on —
              though it is also the point where you should notice that the real fix is upstream, in
              how your team writes commit messages. A{" "}
              <a href="https://www.conventionalcommits.org/" target="_blank" rel="noreferrer">
                Conventional Commits
              </a>{" "}
              habit makes this command roughly twice as good for free.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={CHANGELOG_CLI}
            caption="The first line is verbatim from the docs. Piping the log in rather than letting Claude run git means the range is decided by you and cannot drift; the third form is the one to use in CI, where you want it to read the diffs behind the vague commits."
          />

          <Callout variant="warn" title="Garbage in, fluent garbage out">
            <p>
              A changelog generated from bad commit messages is not a bad changelog — it is a{" "}
              <em>plausible</em> one, which is harder to catch. Where the source says{" "}
              <code>fix stuff</code>, the model will produce &ldquo;Fixed an issue affecting some
              users,&rdquo; a sentence with the shape of information and none of the substance. If
              your log is mostly that, do not ship the output to users. Fix the input first, or
              accept that a human has to write the release notes for that range.
            </p>
          </Callout>

          <Prose>
            <p>
              For the surrounding release mechanics — tagging, the PR description, the actual{" "}
              <code>gh release create</code> — see{" "}
              <Link href="/use-cases/git-release">Git &amp; release workflow</Link>. This page stops
              at the text.
            </p>
          </Prose>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="drift" title="Staleness is the real problem" kicker="THE HOOK">
          <Prose>
            <p>
              Absence is a one-time cost that anyone can see. Staleness is a recurring cost that is
              invisible until it bites, and it is what actually destroys a docs directory: not that
              pages were never written, but that they were written once and then quietly diverged
              from a codebase that kept moving. No amount of generation fixes this. The generation is
              what <em>creates</em> the surface area.
            </p>
            <p>
              So the mechanism has to be deterministic. A CLAUDE.md line saying &ldquo;update the
              docs when you change the API&rdquo; is followed most of the time, which is the worst
              available outcome: inconsistent results plus the belief that it is handled. Hooks are
              the only primitive that produces a guarantee — see{" "}
              <Link href="/building/hooks">Hooks</Link> for the full contract.
            </p>
          </Prose>

          <SubHeading id="which-event">Why Stop, and not PostToolUse</SubHeading>
          <Prose>
            <p>
              The obvious design is a <code>PostToolUse</code> hook on <code>Edit|Write</code> that
              checks whether the file that just changed has a doc. Do not build that one. It fires on
              every edit, so a nine-file change nags you nine times, most of them mid-task when the
              docs legitimately have not been written yet. It also cannot see files Claude created
              through <code>Bash</code>, because those never produce an <code>Edit</code> tool call.
            </p>
            <p>
              <code>Stop</code> fires once, at the end of the turn, when the work is notionally done
              — which is exactly when &ldquo;is anything now stale?&rdquo; is a fair question. And
              because it scans the working tree with <code>git</code> rather than watching tool
              calls, it sees every change regardless of how it was made. <code>Stop</code> takes no
              matcher, so there is nothing to filter on; the script does the filtering.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={DRIFT_HOOK}
            filename=".claude/hooks/docs-drift.sh"
            tone="good"
            label="Once per turn"
            caption="Two guards do the load-bearing work: the stop_hook_active check, without which you loop, and the [docs-ok] escape read out of last_assistant_message, which lets Claude decline on the record instead of silently editing a doc to satisfy the check."
          />

          <CodeBlock
            lang="json"
            code={DRIFT_SETTINGS}
            filename=".claude/settings.json"
            caption='"args": [] switches the handler to exec form, so the path is spawned directly rather than through a shell. Commit this file — a hook only one person has is a hook that catches nothing.'
          />

          <Callout variant="danger" title="Three ways this hook goes wrong, in order of likelihood">
            <p>
              <strong>You map too much.</strong> Four pairs is a working hook. Twenty pairs is a
              hook that fires on tests, internal refactors and generated files, and the person it
              fires on is never the person who wrote it. It gets deleted in week two and takes the
              idea with it. Map only public surfaces whose docs you would genuinely block a merge
              over.
            </p>
            <p>
              <strong>You forget <code>stop_hook_active</code>.</strong> The hook blocks, Claude
              tries to stop again, the hook blocks again. Claude Code caps this — it overrides the
              hook and ends the turn after 8 consecutive blocks, and the cap is configurable through{" "}
              <code>CLAUDE_CODE_STOP_HOOK_BLOCK_CAP</code> — so you get a slow, expensive loop rather
              than an infinite one. That is not a reason to skip the guard.
            </p>
            <p>
              <strong>You reach for <code>exit 1</code>.</strong> Only exit code 2 blocks; exit 1 is
              treated as a non-blocking error and the turn ends anyway, with an error printed that
              looks exactly like the hook working. This script sidesteps the whole question by
              exiting 0 and returning <code>{"{ decision: \"block\" }"}</code> on stdout, which is the
              documented way to block a <code>Stop</code>. Never print decision JSON and then exit 2
              — exit 2 discards stdout.
            </p>
          </Callout>

          <SubHeading id="ci-gate">The CI half: is any doc now false?</SubHeading>
          <Prose>
            <p>
              The local hook checks a <em>correlation</em>: this source changed, that doc did not.
              Cheap, deterministic, and wrong sometimes in both directions. The CI check asks the
              question you actually care about, which needs a model to answer: does the diff make any
              sentence in the docs false? Run it on the PR and gate on it.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={DRIFT_CI}
            filename="scripts/docs-drift.sh"
            caption="--bare skips auto-discovery of hooks, skills, plugins and CLAUDE.md so CI behaves identically on every branch; it also skips the keychain, so auth must come from ANTHROPIC_API_KEY. The read-only --allowedTools list is deliberate: this job reports, it does not edit."
          />

          <Prose>
            <p>
              The prompt is narrow on purpose. Every clause after the first sentence is there to
              suppress a category of finding — incompleteness, style, coverage, structure — because a
              docs reviewer asked an open question will produce a rewrite proposal on every PR, which
              is the same review-fatigue failure covered in{" "}
              <Link href="/use-cases/code-review">Code review</Link>. One question, one shape of
              answer, and a literal <code>DOCS OK</code> that a shell can test for.
            </p>
          </Prose>

          <Grid cols={2}>
            <Card eyebrow="Local hook" title="Correlation, deterministic, free" accent="hook">
              <p>
                Source changed, mapped doc did not. Runs in milliseconds, no model call, catches the
                honest oversight while the author still has the context loaded.
              </p>
            </Card>
            <Card eyebrow="CI check" title="Contradiction, probabilistic, costs a run" accent="skill">
              <p>
                Reads the diff against the docs and names the false sentences. Catches the case the
                map cannot: a doc that needed updating even though its mapped source never moved.
              </p>
            </Card>
          </Grid>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="humans" title="Where humans stay in the loop">
          <Prose>
            <p>
              Two categories. Things a human must do <em>before</em> the agent writes, and things the
              agent should not write at all.
            </p>
          </Prose>

          <Checklist
            title="Human-first, every time"
            items={[
              <>
                <strong>Naming the reader.</strong> The agent cannot infer it and will not ask unless
                the skill makes it. This is the input that determines everything else.
              </>,
              <>
                <strong>Supplying the why.</strong> Context, rejected options, the incident that
                started it. If it is not in your head or a linked document, it does not go in the
                doc.
              </>,
              <>
                <strong>Deciding what is public.</strong> An agent asked to document a module
                documents all of it. Which surfaces are supported is a product decision.
              </>,
              <>
                <strong>Reading the diff before merge.</strong> Docs diffs get rubber-stamped more
                than code diffs because nothing breaks in CI. A wrong sentence merges more easily
                than a wrong line of code, which is exactly backwards given the blast radius.
              </>,
              <>
                <strong>Owning the deletion.</strong> Somebody has to say &ldquo;this page is for a
                version we no longer ship.&rdquo; Agents add; they will not retire a page unless
                told, and an unpruned docs directory degrades search for every page in it.
              </>,
            ]}
          />

          <SubHeading id="never">What should never be generated</SubHeading>
          <Prose>
            <p>
              Short list, and the test for membership is the same each time: would a confident,
              plausible, wrong version of this be worse than nothing?
            </p>
          </Prose>

          <Table
            head={["Do not generate", "Why", "What the agent can do instead"]}
            rows={[
              [
                <>Security guarantees and threat models</>,
                <>A stated guarantee is relied on. A generated one is a claim nobody verified</>,
                <>Assemble the inventory: which endpoints authenticate, where secrets are read</>,
              ],
              [
                <>Compliance, legal and privacy text</>,
                <>SLAs, retention statements, license terms and privacy notices have consequences a doc tool cannot carry</>,
                <>Flag where code contradicts an existing policy document</>,
              ],
              [
                <>Postmortems</>,
                <>The value is a team reckoning with what it missed. A generated one reads as evasion, correctly</>,
                <>Build the timeline from commits, deploys and alerts — that part is pure transcription</>,
              ],
              [
                <>The &ldquo;why&rdquo; behind any decision</>,
                <>Unless it is written somewhere the agent can cite, the reasoning is not recoverable</>,
                <>Interview, then write it up. Or search history and quote what it finds</>,
              ],
              [
                <>Runbooks for procedures nobody has run</>,
                <>Read at 3am by someone who cannot verify a step. Wrong steps are executed</>,
                <>Draft it, then a human runs it end to end in staging before it merges</>,
              ],
              [
                <>Migration guides for versions you have not shipped</>,
                <>The guide becomes the spec, and the spec was a guess</>,
                <>Write it from the actual diff, after the change lands</>,
              ],
            ]}
            caption="Everything on this list shares a shape: the reader cannot cheaply check it, and acts on it anyway. That is the definition of a place not to put a plausible guess."
          />

          <Callout variant="class" title="The honest version, for the sceptic in the room">
            <p>
              A team that adopts this and skips the editing pass ends up worse off than before. They
              will have more pages, a higher fraction of which are unread, a larger surface for
              staleness, and a docs directory that everyone has learned to distrust — which is
              functionally the same as having no docs, except that it also costs review time and
              repo size. The generation is the easy half and it is not the half that determines
              whether this works.
            </p>
          </Callout>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="fails" title="How this fails">
          <Table
            head={["Failure", "What you see", "Fix"]}
            rows={[
              [
                <>Signature restatement</>,
                <>JSDoc that renames the parameters into prose; files 30% longer, no new information</>,
                <>The deletion rule in the skill, plus an explicit editing-pass prompt that reports the line count before and after</>,
              ],
              [
                <>Confidently wrong page</>,
                <>The doc says <code>--retry-limit</code>; the flag is <code>--max-retries</code></>,
                <>Require file:line for every behavioral claim and make it execute every sample. Add the CI drift check</>,
              ],
              [
                <>Invented rationale</>,
                <>An ADR whose Context section is fluent, plausible and sourceless</>,
                <>Rule 3, with the exact replacement text. Interview instead of infer; cite the ticket</>,
              ],
              [
                <>Doc bloat</>,
                <>900 lines of reference nobody opens; search quality drops for the pages that matter</>,
                <>One page per public module. Document the surface, not the codebase. Retire pages on purpose</>,
              ],
              [
                <>Hook fatigue</>,
                <>The drift hook fires on refactors and test files; someone deletes it in week two</>,
                <>Four mapped pairs, not twenty. Public surfaces only. Keep the <code>[docs-ok]</code> escape</>,
              ],
              [
                <>Stop-hook loop</>,
                <>The turn will not end; the same block message repeats</>,
                <>Check <code>stop_hook_active</code> first. Claude Code overrides after 8 consecutive blocks, so this is slow and expensive rather than infinite</>,
              ],
              [
                <>Changelog from bad commits</>,
                <><code>fix stuff</code> becomes &ldquo;Fixed an issue affecting some users&rdquo;</>,
                <>Make the command read the diff for vague subjects — then fix the commit messages, which is the actual problem</>,
              ],
              [
                <>Docs updated, code not</>,
                <>An aspirational page describing behavior nobody implemented</>,
                <>The CI check compares docs against the diff in both directions. A doc-only PR touching <code>docs/reference/</code> deserves the same question</>,
              ],
            ]}
            caption="Every row here is a thing that happens, not a thing that could happen. The first two are the ones that show up in week one."
          />

          <Prose>
            <p>
              One last honest note. The measurable win from this setup is not &ldquo;we have more
              documentation&rdquo; — you can get that in an afternoon and regret it by Friday. It is
              the thing Anthropic&rsquo;s own Security Engineering team reports getting: condensed
              markdown runbooks assembled from scattered sources, which then <em>become context</em>{" "}
              for debugging real production issues. Docs an agent wrote, feeding an agent doing
              something else. That loop only closes if the docs are true, which is why almost every
              rule on this page is about accuracy rather than volume.
            </p>
          </Prose>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            The failure that matters is not a missing doc. It is a confidently wrong one, because the
            reader has stopped reading the code — that is what the doc was for. Given a gap or a
            guess, take the gap.
          </>,
          <>
            Agents own transcription and structure: API reference, docstrings, changelogs, a first
            draft of an onboarding map. Humans own selection and motive: who the reader is, what is
            public, and why the decision went that way.
          </>,
          <>
            The editing pass is the job. Ask explicitly for deletions and a before/after line count;
            a first draft that loses nothing was not edited.
          </>,
          <>
            Put house style in a <Link href="/building/skills">skill</Link>, not CLAUDE.md — it
            applies sometimes, and CLAUDE.md is loaded always.
          </>,
          <>
            Staleness beats absence as a problem, so make it deterministic. A <code>Stop</code> hook
            that scans the working tree once per turn, plus a CI check that asks whether the diff
            makes any sentence false. Guard <code>stop_hook_active</code>, and never rely on{" "}
            <code>exit 1</code>.
          </>,
          <>
            Changelogs are the easiest win and their ceiling is your commit messages. Fluent prose
            over <code>fix stuff</code> is worse than no entry.
          </>,
          <>
            Never generate security guarantees, compliance text, postmortems, unrun runbooks, or a
            rationale nobody wrote down.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Common workflows",
            href: "https://code.claude.com/docs/en/common-workflows",
            note: "the Handle documentation recipe and its four prompts, working in notes and non-code folders, and piping git log into claude -p",
          },
          {
            title: "Claude Code docs — Best practices",
            href: "https://code.claude.com/docs/en/best-practices",
            note: "the CLAUDE.md include/exclude table (detailed API docs belong elsewhere), evidence over assertion, the git-history prompt, and the Stop hook as a deterministic gate",
          },
          {
            title: "Claude Code docs — Skills",
            href: "https://code.claude.com/docs/en/skills",
            note: "frontmatter, progressive disclosure and bundled references, and the unquoted-colon failure that empties a skill's metadata",
          },
          {
            title: "Claude Code docs — Hooks reference",
            href: "https://code.claude.com/docs/en/hooks",
            note: "Stop hook input fields including stop_hook_active and last_assistant_message, the decision: block output, exit-code semantics, and which events accept a matcher",
          },
          {
            title: "Claude Code docs — Slash commands",
            href: "https://code.claude.com/docs/en/slash-commands",
            note: "the !`command` injection syntax, @ file references, argument-hint, named arguments and disable-model-invocation",
          },
          {
            title: "Claude Code docs — Non-interactive mode",
            href: "https://code.claude.com/docs/en/headless",
            note: "claude -p, --allowedTools, --bare, --output-format, and stdin piping for the CI drift check",
          },
          {
            title: "Claude Code docs — Environment variables",
            href: "https://code.claude.com/docs/en/env-vars",
            note: "CLAUDE_PROJECT_DIR for hook script paths, and CLAUDE_CODE_STOP_HOOK_BLOCK_CAP for the consecutive-block override",
          },
          {
            title: "Agent Skills — best practices",
            href: "https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices",
            note: "degrees of freedom, writing descriptions that trigger, and evaluating a skill before shipping it to a team",
          },
          {
            title: "How Anthropic teams use Claude Code",
            href: "https://claude.com/blog/how-anthropic-teams-use-claude-code",
            note: "Security Engineering turning scattered documentation into markdown runbooks that then serve as debugging context; Infrastructure using docs to explain pipeline dependencies",
          },
          {
            title: "Keep a Changelog",
            href: "https://keepachangelog.com/en/1.1.0/",
            note: "the Added / Changed / Deprecated / Removed / Fixed / Security headings the /release-notes command targets",
          },
          {
            title: "Conventional Commits",
            href: "https://www.conventionalcommits.org/",
            note: "the upstream fix for a changelog generator that keeps having to read diffs",
          },
          {
            title: "Diátaxis",
            href: "https://diataxis.fr/",
            note: "the tutorial / how-to / reference / explanation split the docs skill enforces, and why blending two of them serves neither reader",
          },
        ]}
      />

      <PageNav href="/use-cases/documentation" />
    </>
  );
}
