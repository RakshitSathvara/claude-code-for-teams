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
  Table,
  Checklist,
  Takeaways,
  PromptBox,
  Quote,
  FileTree,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Feature development",
  description:
    "A recipe for taking a ticket to a merged PR with Claude Code: plan mode, a ticket-injecting slash command, a reviewer subagent, and the two places a human must look.",
};

/* -------------------------------------------------------------------------- */
/* Samples                                                                     */
/* -------------------------------------------------------------------------- */

const FEATURE_SKILL = `---
name: feature
description: Start a feature from a ticket ID. Pulls the ticket, shows repo state, and enters research.
argument-hint: <issue-number>
disable-model-invocation: true
allowed-tools: Bash(gh issue view *) Bash(git fetch *) Bash(git checkout *) Bash(git switch *)
---

## Ticket

!\`gh issue view $ARGUMENTS --json number,title,body,labels,milestone\`

## Repo state

- Current branch: !\`git branch --show-current\`
- Working tree: !\`git status --porcelain\`
- Recent history: !\`git log --oneline -8\`

## Your task

1. Create a branch off the default branch named \`feat/$ARGUMENTS-<short-slug>\`.
   Derive the slug from the ticket title. Do this first, in this turn.
2. Do NOT write implementation code yet. Read the parts of the codebase the
   ticket touches and report back:
   - which files own the behavior being changed
   - the existing pattern you would follow, named with a file path
   - anything in the ticket that is ambiguous or contradicts the code
3. Stop there and wait. I will decide whether we plan or just do it.`;

const SETTINGS = `{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "permissions": {
    "defaultMode": "plan",
    "allow": [
      "Bash(gh issue view *)",
      "Bash(gh pr view *)",
      "Bash(gh pr diff *)",
      "Bash(git status *)",
      "Bash(git diff *)",
      "Bash(git log *)",
      "Bash(pnpm test *)",
      "Bash(pnpm typecheck)",
      "Bash(pnpm lint *)"
    ],
    "ask": [
      "Bash(git push *)",
      "Bash(gh pr create *)",
      "Bash(gh pr merge *)"
    ],
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Bash(git push --force *)"
    ]
  }
}`;

const CLAUDE_MD = `# Working on features here

- Package manager is pnpm. Never npm.
- Tests: \`pnpm test <path>\` for one file, \`pnpm test\` for the suite.
- Typecheck with \`pnpm typecheck\` before you say a change is done.
- Branch names: \`feat/<issue-number>-<slug>\`, \`fix/<issue-number>-<slug>\`.
- New HTTP handlers follow the pattern in \`src/api/handlers/invoices.ts\`.
  Read it before adding one.
- Money is always \`Cents\` (integer). Never floats, never \`number\`.
- Do not add dependencies. If you think you need one, stop and ask.`;

const REVIEWER_AGENT = `---
name: plan-auditor
description: Reviews a finished diff against the plan it was supposed to implement. Reports gaps in correctness and scope, not style.
tools: Read, Grep, Glob, Bash
model: sonnet
---

You audit a completed change against the plan that produced it.

Read the plan file you are given, then run \`git diff <base>...HEAD\`.
Report exactly three lists and nothing else:

1. **Unimplemented** — plan requirements with no corresponding code. Quote the
   plan line and name the file that should have changed.
2. **Unplanned** — changes no plan step asked for: renames, extracted helpers,
   reformatted files, new abstractions, files outside the plan's file list.
3. **Untested** — behavior the plan named with no test exercising it. A test
   that only asserts a mock was called does not count; quote the fake assertion.

Rules:
- Flag only gaps affecting correctness or the stated requirements. Style
  preferences and "you could also handle X" are out of scope.
- If a list is empty write "none". Do not invent findings to look thorough.
- Never edit files. You are reading only.`;

const PLAN_FILE = `# PLAN — #4821 per-seat proration on mid-cycle plan change

## Out of scope
- Annual plans (separate ticket #4839)
- Anything in the Stripe webhook path

## Files that change
- src/billing/InvoiceBuilder.ts      — call the proration path
- src/pricing/PriceEngine.ts         — reuse existing dayCount(); do NOT add a class
- src/billing/__tests__/proration.test.ts  — new

## Steps
1. PriceEngine.prorate(planA, planB, changedAt, cycle) -> Cents.
   Reuses dayCount(). Rounds half-up. Returns 0 when the cycle has 0 days left.
2. InvoiceBuilder.build() calls prorate() when plan_changed_at falls inside
   the current cycle. Existing full-price path is untouched otherwise.
3. Downgrades produce a credit line, not a refund. Negative Cents on the
   invoice, never a call to the refund API.

## Verification
- \`pnpm test src/billing\` passes
- New tests cover: upgrade mid-cycle, downgrade mid-cycle, change on the
  first day, change on the last day, same-plan no-op
- \`pnpm typecheck\` clean`;

const IMPLEMENT_PROMPT = `# fresh session, plan already written and reviewed

claude

> Read PLAN.md. Implement it step by step, in order.
> After each step run \`pnpm test src/billing\` and fix failures before
> moving on. Do not change files outside the "Files that change" list —
> if you think you need to, stop and tell me why.
> When all steps are done, run \`pnpm typecheck\` and paste the output.`;

const PR_COMMANDS = `# Claude does this; you read what it wrote before answering the prompt.
> summarize the changes I've made to the billing module
> create a pr
> enhance the PR description with the proration rounding rule and the
> downgrade-credit decision from PLAN.md

# Later, to reopen the session that produced PR 1234:
claude --from-pr 1234`;

const DIFF_GUARD = `#!/usr/bin/env bash
# .claude/hooks/diff-size-guard.sh — Stop hook.
# Blocks the turn from ending if the change has grown past what a human
# will actually review. Tune the number to your team's tolerance.
set -uo pipefail
INPUT=$(cat)

# MANDATORY: without this the hook re-fires on its own continuation and
# loops until Claude Code's 8-consecutive-block cap kills it.
if [ "$(printf '%s' "$INPUT" | jq -r '.stop_hook_active')" = "true" ]; then
  exit 0
fi

BASE=$(git merge-base HEAD origin/main 2>/dev/null) || exit 0
STAT=$(git diff --shortstat "$BASE"...HEAD 2>/dev/null)
LINES=$(printf '%s' "$STAT" | grep -oE '[0-9]+ insertion' | grep -oE '[0-9]+' || echo 0)
FILES=$(git diff --name-only "$BASE"...HEAD 2>/dev/null | wc -l | tr -d ' ')

if [ "\${LINES:-0}" -gt 400 ] || [ "\${FILES:-0}" -gt 15 ]; then
  jq -nc --arg r "This branch is now +$LINES lines across $FILES files, past the review budget for one PR. Before finishing: list every change that is not required by PLAN.md, and propose how to split this into two branches. Do not continue implementing." \\
    '{decision: "block", reason: $r}'
  exit 0
fi
exit 0`;

/* -------------------------------------------------------------------------- */
/* Flow figure                                                                 */
/* -------------------------------------------------------------------------- */

const FLOW: { label: string; sub: string; gate?: boolean }[] = [
  { label: "Ticket", sub: "/feature 4821" },
  { label: "Research", sub: "plan mode, read only" },
  { label: "Plan", sub: "→ PLAN.md" },
  { label: "Read the plan", sub: "you, Ctrl+G", gate: true },
  { label: "Implement", sub: "fresh session" },
  { label: "Verify", sub: "tests, typecheck" },
  { label: "Audit", sub: "subagent vs PLAN.md" },
  { label: "Read the diff", sub: "you, before push", gate: true },
  { label: "PR", sub: "gh pr create" },
];

function FeatureFlow() {
  return (
    <Figure
      title="Where the human has to be"
      caption="Seven of these nine steps are Claude's. The two shaded ones are yours, and they are not interchangeable: reading the plan is cheap and prevents thousands of bad lines, reading the diff is expensive and only catches what already got written."
    >
      <ol className="flex min-w-[760px] items-stretch gap-1.5">
        {FLOW.map((s) => (
          <li
            key={s.label}
            className="flex-1 rounded-lg border p-3"
            style={{
              borderColor: s.gate ? "var(--accent)" : "var(--border)",
              background: s.gate ? "var(--accent-soft)" : "var(--surface)",
            }}
          >
            <p
              className="text-[12.5px] font-semibold leading-snug"
              style={{ color: s.gate ? "var(--accent)" : "var(--fg)" }}
            >
              {s.label}
            </p>
            <p className="mt-1 font-mono text-[10.5px] leading-snug text-faint">{s.sub}</p>
          </li>
        ))}
      </ol>
    </Figure>
  );
}

/* -------------------------------------------------------------------------- */

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Use case"
        title="Feature development"
        minutes={20}
        accent="accent"
        tags={["plan mode", "slash command", "reviewer subagent"]}
        lede={
          <>
            Ticket to merged PR, with the approach agreed before a line is written. This is the
            most common thing people use Claude Code for and the one they most often do backwards:
            they skip the plan, get a 900-line diff, and discover the design argument during review.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="the-job" title="The job">
          <Prose>
            <p>
              You have a ticket. It is real work: a few files, some tests, a decision or two you
              would normally make in your head. The documented shape of this job is four phases —
              explore, plan, implement, commit — and the phases exist to stop you from solving the
              wrong problem quickly.
            </p>
            <p>
              The whole recipe rests on one asymmetry. A bad line of code costs you a line. A bad
              line of <em>plan</em> costs you a few hundred lines of code that all look reasonable
              in isolation. So the human attention goes upstream, into the plan, where one page of
              reading controls the shape of everything downstream.
            </p>
          </Prose>

          <Quote
            author="Dex Horthy"
            role="HumanLayer, advanced context engineering for coding agents"
            href="https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md"
          >
            I can&rsquo;t read 2000 lines of golang daily. But I <em>can</em> read 200 lines of a
            well-written implementation plan.
          </Quote>

          <FeatureFlow />
        </Section>

        <Section id="sizing" title="Is this task the right size?" kicker="ASK FIRST">
          <Prose>
            <p>
              Before any of the machinery, answer this. Most bad Claude Code sessions are correctly
              executed work on a badly sized task. The heuristic from the docs is blunt and useful:{" "}
              <strong>if you could describe the diff in one sentence, skip the plan</strong> and just
              ask. Above that, plan. Above the top row of this table, decompose first.
            </p>
          </Prose>

          <Table
            head={["Task", "Verdict", "What to do"]}
            rows={[
              [
                <>&ldquo;Rename <code>userId</code> to <code>accountId</code> in auth&rdquo;</>,
                <>Too small to plan</>,
                <>Just ask. Plan mode is pure overhead here, and the docs say so.</>,
              ],
              [
                <>&ldquo;Per-seat proration on a mid-cycle plan change&rdquo; — 3 files, an existing pattern to follow, testable</>,
                <><strong>The sweet spot</strong></>,
                <>Run the full loop below. This is what the recipe is for.</>,
              ],
              [
                <>&ldquo;Add Google OAuth&rdquo; in a codebase you have not read</>,
                <>Workable, with care</>,
                <>
                  Research in its own session first. Research errors are the expensive ones — they
                  propagate into every step after.
                </>,
              ],
              [
                <>&ldquo;Redo billing for usage-based pricing&rdquo;</>,
                <>Too big</>,
                <>Decompose, one session per shippable slice.</>,
              ],
              [
                <>&ldquo;Design our multi-tenancy strategy&rdquo;</>,
                <>Not this job</>,
                <>A decision, not a change. Interview into a spec, then come back with tickets.</>,
              ],
            ]}
            caption="The failure at the bottom is not that Claude refuses. It is that Claude confidently produces a plausible architecture and you spend a week discovering it was the wrong one."
          />

          <SubHeading>The decomposition rule</SubHeading>
          <Prose>
            <p>
              Cut an epic into pieces where{" "}
              <strong>each piece has its own verification command and can merge on its own</strong>.
              Not &ldquo;the backend part&rdquo; and &ldquo;the frontend part&rdquo; — those only
              prove anything together, so the first merges unverified. Slice vertically. A piece is
              agent-sized when it names the files it touches, names what is <em>out</em> of scope,
              and ends with a command that returns pass or fail. If you cannot write that command,
              you do not have a task yet; you have a research question.
            </p>
          </Prose>

          <Callout variant="tip" title="For genuinely ambiguous features, interview first">
            <p>
              Ask Claude to interview you with <code>AskUserQuestion</code> about implementation, UI,
              edge cases and trade-offs until it runs out of questions, then write{" "}
              <code>SPEC.md</code> and{" "}
              <strong>start a fresh session to execute it</strong> — the interview transcript is
              noise once the spec exists.
            </p>
          </Callout>
        </Section>

        <Section id="setup" title="The setup: four files">
          <Prose>
            <p>
              None of this is required to start. It is what the loop looks like once you have run it
              a dozen times and got tired of retyping the same context. Commit all four.
            </p>
          </Prose>

          <FileTree
            nodes={[
              { name: "CLAUDE.md", accent: "context", note: "facts Claude cannot read off the code" },
              {
                name: ".claude/",
                kind: "dir",
                children: [
                  { name: "settings.json", note: "plan mode by default, permissions", accent: "context" },
                  { name: "skills/feature/SKILL.md", note: "/feature 4821 — pulls the ticket", accent: "command" },
                  { name: "agents/plan-auditor.md", note: "audits the diff against the plan", accent: "agent" },
                  { name: "hooks/diff-size-guard.sh", note: "optional — see failures", accent: "hook" },
                ],
              },
            ]}
          />

          <SubHeading>1. CLAUDE.md — only what cannot be read off the code</SubHeading>
          <Prose>
            <p>
              The test for every line: would removing it cause a mistake? If not, cut it. A bloated
              CLAUDE.md is worse than a short one, because the rules that matter get lost in the
              noise.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={CLAUDE_MD}
            filename="CLAUDE.md"
            tone="good"
            caption="Eight lines. Every one of them is a thing Claude gets wrong at least once without it. Note the last line — 'stop and ask' before adding a dependency is the cheapest defense against a hallucinated package name."
          />

          <SubHeading>2. settings.json — plan mode as the default</SubHeading>
          <Prose>
            <p>
              <code>defaultMode: &quot;plan&quot;</code> means every session in this repo starts
              read-only and you cycle out of it with <code>Shift+Tab</code> when you are ready. That
              single setting does more for feature-work quality than any prompt you can write,
              because it makes skipping the plan the deliberate act instead of the default one.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={SETTINGS}
            filename=".claude/settings.json"
            caption="The trailing space before * matters: Bash(git diff *) prefix-matches on a word boundary, while Bash(git diff*) would also match git diff-index. Push and PR creation sit in ask, not allow — those are the moments you want to be present for."
          />

          <SubHeading>3. The slash command that starts a feature</SubHeading>
          <Prose>
            <p>
              This is the piece worth stealing. The <code>!</code>-prefixed lines run in your shell{" "}
              <em>before Claude sees the file</em>, so the ticket body, the branch and the working
              tree state are already in the message instead of being three tool calls away. Invoke it
              as <code>/feature 4821</code>.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={FEATURE_SKILL}
            filename=".claude/skills/feature/SKILL.md"
            tone="good"
            label="Ticket → session"
            caption="disable-model-invocation: true means Claude never decides on its own that now is a good time to start a feature branch. You type it."
          />

          <Callout variant="warn" title="The allowed-tools grant expires at your next message">
            <p>
              <code>allowed-tools</code> pre-approves those commands{" "}
              <strong>for the invoking turn only</strong>, and the grant clears when you send your
              next message. That is why step 1 of the body says &ldquo;do this first, in this
              turn&rdquo; — defer the branch creation to turn two and you get a permission prompt for
              it. It is also why the grant is safe: it cannot silently persist. Separately, for a
              skill checked into a repo <code>allowed-tools</code> only takes effect after you accept
              the workspace trust dialog, so read project skills before trusting a repository — a
              skill can grant itself broad tool access.
            </p>
          </Callout>

          <SubHeading>4. The auditor subagent</SubHeading>
          <Prose>
            <p>
              A reviewer in a fresh context sees the diff and the criteria, not the reasoning that
              produced the change, so it evaluates the result on its own terms — and it does its
              reading in its own window, handing back three lists instead of forty file reads.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={REVIEWER_AGENT}
            filename=".claude/agents/plan-auditor.md"
            caption='The "Unplanned" list is the one that earns its keep. Unrequested refactors are the most common thing agents smuggle into a feature diff, and they are invisible unless something is specifically looking for them.'
          />
        </Section>

        <Section id="the-loop" title="The loop">
          <Steps>
            <Step n={1} title="Start clean and inject the ticket">
              <p>
                <code>/clear</code> first, always. Then <code>/feature 4821</code>. One message buys
                you the ticket text, the branch, and a read-only session.
              </p>
              <p>
                If your tracker is not GitHub the same shape works over MCP — <code>linear</code>,{" "}
                <code>atlassian</code> and <code>notion</code> ship as official plugins. Prefer a CLI
                where one exists: <code>gh</code> costs nothing when idle, while an MCP server
                carries its tool schema into every turn, and the Jira one is among the heaviest.
              </p>
            </Step>

            <Step n={2} title="Explore, in plan mode, without proposing anything">
              <p>
                Find out where the behavior lives and what pattern already exists, before anyone
                commits to an approach.
              </p>
              <PromptBox label="Explore">
                <p>
                  read src/billing and src/pricing and explain how we compute an invoice total
                  today. where does the billing cycle boundary get decided? use subagents for the
                  search so my context stays clean.
                </p>
              </PromptBox>
              <p>
                Delegating the search matters more than it looks: unscoped exploration in your main
                thread reads hundreds of files and fills the window you need for the plan.
              </p>
            </Step>

            <Step n={3} title="Ask for the plan — and then argue with it">
              <p>Still in plan mode. Ask for files and sequence, not prose.</p>
              <PromptBox label="Plan">
                <p>
                  we want per-seat proration when a plan changes mid-cycle. what files change, in
                  what order, and what does each change do? list the test cases. name anything
                  you&rsquo;re unsure about instead of guessing. create a plan.
                </p>
              </PromptBox>
              <p>
                Press <strong>Ctrl+G</strong> to open the plan in your editor and change it directly.
                Deleting a step is legitimate and underused.
              </p>
            </Step>

            <Step n={4} title="Save the plan to a file, then clear">
              <p>
                Ask for <code>PLAN.md</code> before you approve. A long session compacts along the
                way and the file survives where conversation history may not. It is also what your
                auditor checks against, and what a colleague can read in two minutes.
              </p>
              <CodeBlock
                lang="markdown"
                code={PLAN_FILE}
                filename="PLAN.md"
                caption="Three things a conversational plan usually lacks: an out-of-scope section, a fixed file list, and a verification block. Those turn a plan into something a reviewer can mechanically check."
              />
            </Step>

            <Step n={5} title="Implement from the file in a fresh session">
              <p>
                A new session starts from the reviewed plan rather than from two hours of
                exploratory reasoning about approaches you rejected.
              </p>
              <CodeBlock lang="bash" code={IMPLEMENT_PROMPT} caption="The verification command is in the prompt, not in your head. That is what closes the loop without you." />
            </Step>

            <Step n={6} title="Make the check gate the stop">
              <p>
                Claude stops when the work looks done. Without something that produces a pass or
                fail, &ldquo;looks done&rdquo; is the only signal available and you become the
                verification loop. Four escalating options, cheapest first:{" "}
                <strong>in the prompt</strong> (&ldquo;run the tests and fix failures&rdquo;, zero
                setup); <strong>across the session</strong> with <code>/goal</code>, whose condition
                a separate evaluator re-checks after every turn;{" "}
                <strong>deterministically</strong> with a <code>Stop</code> hook that blocks the turn
                from ending until your script passes; and <strong>by second opinion</strong>, so the
                agent doing the work is not the one grading it.
              </p>
              <p>
                Ask for evidence, not assertions: the test output, the command it ran and what it
                returned. Reading evidence is faster than re-running the check yourself.
              </p>
            </Step>

            <Step n={7} title="Audit the diff against the plan">
              <p>Before you read the code, have something else read it. Point it at the plan, not at your taste.</p>
              <PromptBox label="Audit">
                <p>
                  Use the plan-auditor subagent to review this branch against PLAN.md. Report gaps in
                  correctness, scope and test coverage. Not style preferences.
                </p>
              </PromptBox>
              <p>
                The bundled <code>/code-review</code> skill does the bug-focused version of this in a
                fresh subagent if you would rather not write your own.
              </p>
            </Step>

            <Step n={8} title="Commit and open the PR">
              <p>
                Read the summary before you approve the push. A PR description written from{" "}
                <code>PLAN.md</code> beats one written from the diff, because it explains the
                decisions rather than restating the changes.
              </p>
              <CodeBlock lang="bash" code={PR_COMMANDS} caption="Creating a PR with gh pr create links the session to it, so claude --from-pr 1234 reopens the context that produced it when review comments arrive a week later." />
            </Step>
          </Steps>
        </Section>

        <Section id="plan-mode" title="What plan mode actually looks like" kicker="THE STEP PEOPLE SKIP">
          <Prose>
            <p>
              People skip this because the first plan Claude produces looks fine. It usually is
              fine — plausible, ordered, complete-looking. The value is not in reading it and
              nodding. It is in the two or three places where you know something the model
              cannot: an existing helper it did not find, a product decision that was made in a
              meeting, a step that should not exist.
            </p>
          </Prose>

          <Transcript
            title="claude — ⏸ plan mode on"
            lines={[
              { kind: "user", text: "/feature 4821" },
              { kind: "note", text: "ticket body, branch and git status arrive pre-injected" },
              { kind: "tool", text: "Bash(git switch -c feat/4821-mid-cycle-proration)" },
              { kind: "claude", text: "Totals are built in InvoiceBuilder.build(). Cycle boundaries come from BillingCycle.current(). Nothing here does proration today." },
              { kind: "user", text: "we want per-seat proration on a mid-cycle plan change. what files change and in what order? list the test cases. create a plan." },
              { kind: "tool", text: "Explore(read 11 files in src/billing, src/pricing)" },
              { kind: "claude", text: "Plan: 1) new ProrationCalculator class in src/billing/  2) InvoiceBuilder calls it  3) feature-flag it behind BILLING_PRORATION  4) tests for upgrade and downgrade" },
              { kind: "note", text: "this is the moment. it looks fine. it is not fine." },
              { kind: "user", text: "Three problems. (a) PriceEngine already has dayCount() — reuse it, don't add a class. (b) we never feature-flag billing math, drop step 3. (c) you didn't say what a downgrade does: we issue a credit line, we do not call the refund API. redo the plan with those constraints and add the boundary cases." },
              { kind: "tool", text: "Read(src/pricing/PriceEngine.ts)" },
              { kind: "claude", text: "Revised: PriceEngine.prorate() reusing dayCount(). No flag. Downgrade emits negative Cents as a credit line. Tests: upgrade, downgrade, first day, last day, same-plan no-op." },
              { kind: "note", text: "Ctrl+G — opened it in $EDITOR, tightened the out-of-scope list by hand" },
              { kind: "user", text: "write that to PLAN.md, then I'll approve" },
              { kind: "note", text: "approve → the session leaves plan mode. /clear before implementing." },
            ]}
            caption="Roughly four minutes of typing. It removed one class, one feature flag, and a refund-versus-credit bug that would otherwise have been found by a customer."
          />

          <Callout variant="key" title="What to say when the plan looks fine">
            <p>
              If you have no corrections, you probably have not read it closely enough. Three
              questions that reliably surface something:{" "}
              <em>what existing code does this duplicate?</em>{" "}
              <em>which step could be deleted without breaking the feature?</em>{" "}
              <em>what happens on the boundary — first day, last day, zero, empty?</em>
            </p>
          </Callout>

          <Prose>
            <p>
              Two mechanics worth knowing. <code>Shift+Tab</code> cycles into and out of plan mode
              and leaves without approving. On approval you get options including{" "}
              <strong>&ldquo;Yes, and use auto mode&rdquo;</strong> (or &ldquo;Yes, auto-accept
              edits&rdquo; where auto mode is unavailable) and{" "}
              <strong>&ldquo;No, keep planning&rdquo;</strong> — approving switches the session to
              whichever mode the option names, which is a permission change, so read which one you
              click.
            </p>
          </Prose>
        </Section>

        <Section id="checkpoints" title="Where a human has to look">
          <Prose>
            <p>
              Two mandatory stops, and they deserve different amounts of your attention. The plan
              gate is where your leverage is. The diff gate is where your liability is.
            </p>
          </Prose>

          <Checklist
            title="Gate 1 — before approving the plan (5 minutes, high leverage)"
            items={[
              <>
                <strong>Does it reuse what exists?</strong> Agents reach for a new class more often
                than for the helper three directories over.
              </>,
              <>
                <strong>Is the file list closed, and is there an out-of-scope section?</strong> If
                the plan does not name the files, the diff will name them for you, and adjacent
                tidying is fair game.
              </>,
              <>
                <strong>Does it end in a command?</strong> A plan whose last step is &ldquo;verify
                it works&rdquo; has no gate.
              </>,
              <>
                <strong>What did it not ask about?</strong> Silence on a genuinely ambiguous
                requirement means it guessed.
              </>,
            ]}
          />

          <Checklist
            title="Gate 2 — before the PR goes to a colleague"
            items={[
              <>
                <strong>Does the diff match the plan?</strong> Read the auditor&rsquo;s
                &ldquo;Unplanned&rdquo; list first. Every entry is either something you now approve
                deliberately or something you revert.
              </>,
              <>
                <strong>Are the tests real?</strong> Open two of them. A test that mocks the thing
                under test and asserts the mock was called is decoration. Delete a line of source and
                confirm a test actually goes red.
              </>,
              <>
                <strong>Did it invent an API?</strong> Any method, config key, package or endpoint you
                do not recognize gets checked against the real thing. Package names are the
                dangerous case, because a hallucinated one is a supply-chain target rather than a
                build error. Treat a new dependency as a stop-and-verify event, not a detail.
              </>,
              <>
                <strong>Would you have written this?</strong> Not &ldquo;is it defensible&rdquo; —
                you are the one who will be paged about it. Catch blocks that log and continue are
                the most common filler.
              </>,
            ]}
          />

          <Callout variant="class" title="Teaching note">
            <p>
              Run gate 2 as a live exercise. Have the class implement something small, run{" "}
              <code>/code-review</code> or the auditor prompt, and count how many findings are real
              defects versus how many are the over-engineering trap below. The ratio surprises
              people, and it is the fastest way to teach that a reviewer&rsquo;s output is input, not
              a to-do list.
            </p>
          </Callout>
        </Section>

        <Section id="failures" title="How this fails">
          <SubHeading>Over-engineering, usually caused by your own reviewer</SubHeading>
          <Prose>
            <p>
              This one is subtle because it comes from doing the right thing badly. A reviewer
              prompted to find gaps will report some even when the work is sound, because that is
              what it was asked to do. Chase every finding and you get extra abstraction layers,
              defensive code, and tests for cases that cannot happen.{" "}
              <strong>Prompt-level fix:</strong> tell the reviewer to flag only gaps affecting
              correctness or the stated requirements — that sentence is in the{" "}
              <code>plan-auditor</code> above for exactly this reason.{" "}
              <strong>Process-level fix:</strong> you triage the findings, not Claude. Never paste a
              review back with &ldquo;address these.&rdquo;
            </p>
          </Prose>

          <SubHeading>Unrequested refactors riding along in the diff</SubHeading>
          <Prose>
            <p>
              Renamed variables, extracted helpers, a reformatted file, reordered imports. Each is
              individually defensible; collectively they triple the review surface and bury the three
              lines that matter. The plan&rsquo;s file list plus the auditor&rsquo;s
              &ldquo;Unplanned&rdquo; list catch most of it, and saying it in the implement prompt —{" "}
              <em>do not change files outside the list, stop and tell me why instead</em> — catches
              the rest.
            </p>
          </Prose>

          <SubHeading>The giant diff nobody reviews properly</SubHeading>
          <Prose>
            <p>
              The honest version of the productivity story: one team&rsquo;s most prolific
              AI-assisted engineer was producing 2,000-line Go PRs every few days in race-prone
              systems code, and carefully reading them was simply not sustainable. The qualitative
              research on AI code review friction lands in the same place — individual speed
              externalizes cost onto whoever reviews and maintains the result. A prompt cannot fix
              this, because a prompt is advisory. A hook can.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={DIFF_GUARD}
            filename=".claude/hooks/diff-size-guard.sh"
            caption='Wire it up as a Stop hook in .claude/settings.json — { "hooks": { "Stop": [{ "hooks": [{ "type": "command", "command": "${CLAUDE_PROJECT_DIR}/.claude/hooks/diff-size-guard.sh" }] }] } }. The stop_hook_active guard is not optional: without it the hook fires on the continuation it caused and loops until the 8-consecutive-block cap ends the turn for you.'
          />

          <Callout variant="danger" title="Checkpoints are not git, and this is where people lose work">
            <p>
              Every prompt creates a checkpoint, and <code>Esc Esc</code> or <code>/rewind</code>{" "}
              restores conversation, code, or both. That is genuinely liberating — try something
              risky, rewind if it fails. But checkpoints{" "}
              <strong>only track changes made through Claude&rsquo;s file editing tools</strong>.
              Anything done via a Bash command or an external process is not captured: generated
              migrations, <code>rm</code>, formatters run from the shell, anything a build step
              wrote. Commit before the risky part. This is not a replacement for git.
            </p>
          </Callout>

          <SubHeading>Two more, cheap to avoid</SubHeading>
          <Prose>
            <p>
              <strong>Correcting over and over.</strong> Two corrections on the same issue in one
              session means the context is now full of failed approaches. <code>/clear</code> and
              rewrite the prompt with what you learned — a clean session with a better prompt almost
              always beats a long one with accumulated corrections.{" "}
              <strong>The kitchen-sink session.</strong> Feature work, an unrelated question, back to
              the feature. <code>/clear</code> between tasks, or use <code>/btw</code> so the side
              question never enters history at all.
            </p>
          </Prose>

          <Callout variant="warn" title="The adoption cost is real and nobody advertises it">
            <p>
              The team quoted above describes the shift to plan-first, small-diff working as taking
              about eight weeks and being uncomfortable for everyone involved. If you are rolling
              this out, budget for that instead of pretending the workflow is free. The first two
              weeks feel slower, because they are.
            </p>
          </Callout>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            The four phases are explore, plan, implement, commit — but{" "}
            <strong>if you could describe the diff in one sentence, skip the plan</strong>.
          </>,
          <>
            Put your attention on the plan, not the diff. A bad line of plan becomes hundreds of bad
            lines of code, and the plan takes five minutes to read.
          </>,
          <>
            Write the plan to <code>PLAN.md</code>, then <code>/clear</code> and implement from the
            file. The plan survives compaction; the conversation does not.
          </>,
          <>
            A task is agent-sized when it names its files, names what is out of scope, and ends in a
            command that returns pass or fail.
          </>,
          <>
            The reviewer will find gaps whether or not gaps exist. Flag only what affects correctness
            or the stated requirements — chasing the rest is how over-engineering enters.
          </>,
          <>
            Diff size is a review-burden problem, and prompts are advisory. Use a{" "}
            <code>Stop</code> hook if it matters. See{" "}
            <Link href="/building/hooks">Hooks</Link> and{" "}
            <Link href="/use-cases/code-review">Code review</Link>.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Best practices",
            href: "https://code.claude.com/docs/en/best-practices",
            note: "the four phases, when not to plan, the interview prompt, adversarial review and its over-engineering warning, checkpoints, the two-strike /clear rule",
          },
          {
            title: "Claude Code docs — Permission modes",
            href: "https://code.claude.com/docs/en/permission-modes",
            note: "plan mode mechanics, Shift+Tab cycling, Ctrl+G, the approval options, defaultMode",
          },
          {
            title: "Claude Code docs — Common workflows",
            href: "https://code.claude.com/docs/en/common-workflows",
            note: "the PR prompts and session-to-PR linkage via gh pr create / claude --from-pr",
          },
          {
            title: "Claude Code docs — Skills",
            href: "https://code.claude.com/docs/en/skills",
            note: "frontmatter fields, $ARGUMENTS, the !`command` injection syntax, allowed-tools scope and the workspace-trust caveat",
          },
          {
            title: "Claude Code docs — Subagents",
            href: "https://code.claude.com/docs/en/sub-agents",
            note: "agent file format, tools and model fields, fresh-context review",
          },
          {
            title: "Claude Code docs — Hooks",
            href: "https://code.claude.com/docs/en/hooks",
            note: "Stop hook decision control, stop_hook_active, and the 8-consecutive-block cap",
          },
          {
            title: "Claude Code docs — Permissions",
            href: "https://code.claude.com/docs/en/permissions",
            note: "allow/ask/deny rule syntax and why the space before * matters",
          },
          {
            title: "Claude Code docs — Large codebases",
            href: "https://code.claude.com/docs/en/large-codebases",
            note: "saving the plan to a file so it survives compaction on long cross-package sessions",
          },
          {
            title: "HumanLayer — Advanced context engineering for coding agents",
            href: "https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md",
            note: "research/plan/implement, the bad-line-of-plan argument, the 2,000-line-PR story and the eight-week adoption cost",
          },
          {
            title: "Baltes, Cheong & Treude — An Endless Stream of AI Slop",
            href: "https://arxiv.org/html/2603.27249v2",
            note: "grounded-theory study of 1,154 posts on review friction; the source for the review-burden framing",
          },
        ]}
      />

      <PageNav href="/use-cases/feature-development" />
    </>
  );
}
