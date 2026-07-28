import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader, Section, SubHeading, Prose, Callout, Steps, Step, Table, Checklist, Quote,
  FileTree, Takeaways, Sources, PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Code review",
  description:
    "Run Claude as a reviewer three ways — a subagent on your diff, /code-review in session, and a GitHub Action on every PR — and keep the findings trustworthy enough to survive.",
};

/* -------------------------------------------------------------------------- */

const REVIEWER_AGENT = `---
name: diff-reviewer
description: Reviews the current working diff for correctness bugs before it is pushed. Use after finishing a change and before opening a PR, or when the user asks for a review of their branch.
tools: Read, Grep, Glob, Bash
model: inherit
memory: project
---

You review diffs. You are the last thing between a change and a human reviewer's
attention, and that attention is the scarce resource you exist to protect.
Reporting nothing is a valid and frequent outcome.

## Scope

Review only what this branch changes: git diff --merge-base origin/main

Read surrounding code freely to understand a change. Do not report problems that
already exist on origin/main — those belong to a different PR, and raising them
here buries the findings that are actually about this change.

## Severity bar

A finding qualifies only if it is one of these two:

- **Blocking** — the change is wrong. It produces incorrect behavior for some
  reachable input, leaks or loses data, breaks a rollback, or makes a migration
  non-reversible. Someone would get paged.
- **Comment** — correct today, but a trap: an unhandled error path, a query not
  scoped to the tenant, a new endpoint with no test, a concurrency assumption
  nobody wrote down.

Nothing else is a finding. Do not report style, naming, formatting, import order,
"consider extracting this", missing doc comments, or anything CI already enforces
— eslint, prettier and tsc run on every push. Do not propose abstractions. Do not
rewrite working code because you would have written it differently.

## Verify before you report

For every candidate finding, spend your effort trying to disprove it:

1. Open the function you are accusing. Read it, not just the diff hunk.
2. Grep for the callers. If no caller can supply the input that triggers your
   bug, it is theoretical. Drop it.
3. Check whether a type, a guard clause, a database constraint or an existing
   test already prevents it. If so, drop it.
4. Name the concrete input or sequence of events that produces the wrong result.
   If you cannot name one, you do not have a finding.

Every finding must carry a file:line you actually read. A claim derived from a
function's name rather than its body is an inference, not an observation, and
inferences are not reportable.

## What this repo expects

- Every database query goes through withTenant() in src/db/tenant.ts. A bare
  db.query in application code is always blocking.
- HTTP handlers live in src/api/. A new route without an integration test in
  src/api/__tests__/ is a comment-level finding.
- We never log request bodies, email addresses or user IDs.
- src/generated/ and any *.lock file are generated. Skip them entirely.

## Output

If you found nothing, reply with exactly "No blocking issues." and stop.
Otherwise emit one block per finding, most severe first:

    path/to/file.ts:142  [blocking]
    What breaks, in one sentence.
    The input or sequence that triggers it.
    The smallest fix.

Cap comment-level findings at three; if you found more, add one line reading
"plus N similar items". Never pad the list to look thorough — a short review that
is entirely true beats a long one that is mostly true.

Before starting, consult your memory for patterns you have flagged in this repo
before and for findings that were dismissed. Do not re-raise a dismissed finding
without new evidence.`;

const REVIEW_MD = `# Review instructions

## What Important means here

Reserve Important for findings that would break behavior, leak data, or block a
rollback: incorrect logic, unscoped database queries, PII in logs or error
messages, and migrations that are not backward compatible. Style, naming and
refactoring suggestions are Nit at most.

## Verification bar

A behavior claim needs a file:line citation in the source, not an inference from
naming. If you cannot point at the line that causes the problem, do not post it.

## Cap the nits

Report at most five Nits per review. If you found more, say "plus N similar
items" in the summary instead of posting them inline. If everything you found is
a Nit, lead the summary with "No blocking issues."

## On re-review

After the first review of a PR, suppress new Nits entirely and post Important
findings only. A reviewed PR should get quieter on each push, not louder.

## Do not report

- Anything CI already enforces: lint, formatting, type errors
- Generated files under src/generated/ and any *.lock file
- Test-only code that intentionally violates production rules

## Always check

- New API routes have an integration test
- Log lines do not include email addresses, user IDs or request bodies
- Database queries are scoped to the caller's tenant`;

const LOCAL_COMMANDS = `# The bundled skill. Default scope: commits on your branch ahead of upstream plus
# anything uncommitted. Runs as a background subagent with its own context window.
/code-review

# Narrow it — a path, a ref range, a PR number, or an effort level:
/code-review src/api/invoices.ts
/code-review main...my-feature
/code-review 1234
/code-review high src/auth

/code-review --fix          # apply findings to the working tree
/code-review --comment      # post them as inline PR comments
/review 1234                # a teammate's PR, not your diff

# Cloud: a multi-agent fleet with an independent verification pass.
/code-review ultra
claude ultrareview 1234 --json`;

const DIFF_SAMPLE = `  export async function listInvoices(req: Request) {
-   const rows = await db.query(
-     'select * from invoices where status = $1 order by created_at desc limit $2',
-     [req.query.status, req.query.limit ?? 50],
-   );
+   const rows = await withTenant(req.tenantId, (tx) =>
+     tx.query(
+       'select * from invoices where status = $1 order by created_at desc limit $2',
+       [req.query.status, clampLimit(req.query.limit)],
+     ),
+   );
    return json(rows);
  }`;

const ACTION_YAML = `name: Claude review

on:
  pull_request:
    types: [opened, synchronize]

# One review in flight per PR. A new push cancels the review of the commit it
# replaced — this block is most of your cost control.
concurrency:
  group: claude-review-\${{ github.event.pull_request.number }}
  cancel-in-progress: true

jobs:
  review:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    permissions:
      contents: read
      pull-requests: write
      id-token: write
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 0        # the reviewer computes a merge base

      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: \${{ secrets.ANTHROPIC_API_KEY }}
          plugin_marketplaces: "https://github.com/anthropics/claude-code.git"
          plugins: "code-review@claude-code-plugins"
          prompt: "/code-review:code-review \${{ github.repository }}/pull/\${{ github.event.pull_request.number }}"
          claude_args: |
            --max-turns 15`;

const HOMEGROWN = `#!/usr/bin/env bash
# .github/scripts/review.sh — a reviewer with no plugins and no surprises.
# Exits 1 when anything blocking is found, so branch protection can gate on it.
set -euo pipefail

PR="\${1:?usage: review.sh <pr-number>}"

gh pr diff "$PR" | claude --bare -p \\
  "Review this diff. Report only findings you can attach a file:line to and name
   a triggering input for. Return an empty list if the diff is fine." \\
  --append-system-prompt "$(cat REVIEW.md)" \\
  --allowedTools "Read,Grep,Glob" \\
  --output-format json \\
  --json-schema '{"type":"object","properties":{"findings":{"type":"array","items":
    {"type":"object","properties":{"file":{"type":"string"},"line":{"type":"integer"},
    "severity":{"enum":["blocking","comment"]},"problem":{"type":"string"}},
    "required":["file","line","severity","problem"]}}},"required":["findings"]}' > review.json

jq -r '.structured_output.findings[] | "\\(.file):\\(.line) [\\(.severity)] \\(.problem)"' review.json

BLOCKING=$(jq '[.structured_output.findings[] | select(.severity=="blocking")] | length' review.json)
exit $(( BLOCKING > 0 ? 1 : 0 ))`;

const PR_TEMPLATE = `## What changed

<!-- One paragraph. Link the issue. -->

## AI assistance

- [ ] This PR contains AI-generated or AI-assisted code
- [ ] A human has read every changed line, not just the summary
- [ ] Any new dependency was verified to exist and to be the package intended

## Verification

<!-- Paste the command you ran and its output. Not "tests pass" — the output. -->`;

const STATIONS = [
  { when: "Before you push", what: "A reviewer subagent on your working diff",
    who: "You, and nobody else", rule: "Fast and blunt. A wrong finding costs you thirty seconds.",
    accent: "var(--c-agent)" },
  { when: "On the PR", what: "/review, or a bot posting comments from CI",
    who: "Every reviewer on the team, forever",
    rule: "Quiet and precise. A wrong finding costs the team's patience.",
    accent: "var(--c-command)" },
  { when: "Before merge", what: "A human who owns the outcome", who: "Whoever gets paged at 3am",
    rule: "Never delegated. The bot narrows attention; it does not replace it.",
    accent: "var(--accent)" },
];

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Use case"
        title="Code review"
        minutes={18}
        accent="agent"
        tags={["subagent", "REVIEW.md", "GitHub Action"]}
        lede={
          <>
            The point of an automated reviewer is not to find more things. It is to spend a human
            reviewer&rsquo;s attention on fewer, better things. Every decision on this page follows
            from that, including the uncomfortable ones about turning the reviewer <em>down</em>.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="the-job" title="The job" kicker="WHAT YOU ARE ACTUALLY BUYING">
          <Prose>
            <p>
              Code review is a queue with one server: a human who has to hold the change in their
              head. Anything that adds items to that queue without removing more than it adds makes
              the system worse. A bot that posts eight observations on a two-line PR has not helped
              anyone — it has taxed the exact resource review exists to conserve.
            </p>
            <p>
              So the target is not recall. It is <strong>precision at a fixed budget of human
              attention</strong>. Three findings that are all real beats eleven where seven are real,
              because the eleven-finding review costs a person the time to adjudicate four wrong ones
              and, worse, teaches them that the tool is noise.
            </p>
          </Prose>

          <Figure
            title="Three stations, three tolerances for being wrong"
            caption="The same reviewer prompt is right in the first column and actively harmful in the second. Precision requirements rise as the audience grows; shipping one prompt to all three is the most common mistake in this playbook."
          >
            <div className="grid min-w-[660px] grid-cols-3 gap-3">
              {STATIONS.map((s) => (
                <div key={s.when} className="rounded-lg border border-line bg-surface p-4">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.12em]" style={{ color: s.accent }}>
                    {s.when}
                  </p>
                  <p className="mt-2 text-[13.5px] font-semibold leading-snug text-fg">{s.what}</p>
                  <p className="mt-2.5 text-[12px] leading-snug text-muted">
                    <span className="text-faint">Audience: </span>
                    {s.who}
                  </p>
                  <p className="mt-3 border-t border-line pt-2.5 text-[12px] italic leading-snug text-faint">
                    {s.rule}
                  </p>
                </div>
              ))}
            </div>
          </Figure>

          <Table
            head={["Surface", "Target", "Where it runs", "Rough cost"]}
            rows={[
              [<><code>/code-review</code></>, <>Your branch ahead of upstream, plus uncommitted work</>,
                <>Locally, as a background subagent</>, <>Normal session usage</>],
              [<><code>/review 1234</code></>, <>A GitHub PR</>,
                <>Locally, single pass at session effort</>, <>Normal session usage</>],
              [<><code>/code-review ultra</code></>, <>Your diff or a PR</>,
                <>Remote sandbox; multi-agent with an independent verification pass</>,
                <>3 free runs on Pro/Max, then roughly $5&ndash;25 in credits</>],
              [<>Managed GitHub Code Review</>, <>Every PR in enabled repos</>,
                <>Anthropic infrastructure, ~20 min average</>,
                <>Roughly $15&ndash;25 per review, Team/Enterprise</>],
            ]}
            caption="Costs as published in the docs — check them before they land in a budget deck. Ultrareview needs claude.ai auth and is unavailable on Bedrock, Google Cloud's Agent Platform, Microsoft Foundry, or for ZDR orgs, where /code-review ultra silently falls back to a local review."
          />

          <Prose>
            <p>
              Two naming details will confuse somebody on your team. <code>/code-review</code> was{" "}
              <code>/simplify</code> before v2.1.147, and <code>/simplify</code> now means a
              cleanup-only pass that applies quality fixes without hunting for bugs. And{" "}
              <code>/code-review</code> is marked <code>disable-model-invocation</code>, so Claude
              will not run it unprompted and you cannot use it as a scheduled task prompt.
            </p>
          </Prose>
        </Section>

        <Section id="setup" title="The setup" kicker="FILES YOU ACTUALLY WRITE">
          <Prose>
            <p>
              Two files carry almost all the value. The subagent is your local reviewer, checked in
              so the whole team gets the same one. <code>REVIEW.md</code> tunes the managed GitHub
              review and doubles as a system prompt for a homegrown CI reviewer.
            </p>
          </Prose>

          <FileTree
            nodes={[
              { name: ".claude/agents/diff-reviewer.md", accent: "agent", note: "your local reviewer, checked in" },
              { name: "REVIEW.md", note: "repo root — highest-priority review instructions" },
              { name: "CLAUDE.md", note: "conventions; new violations are flagged as nits" },
              { name: ".github/workflows/claude-review.yml", note: "the CI reviewer" },
              { name: ".github/pull_request_template.md", note: "AI-assistance disclosure" },
            ]}
            caption="Five files. Nothing here is a service you have to operate."
          />

          <SubHeading id="the-agent">The reviewer subagent</SubHeading>
          <Prose>
            <p>
              The docs&rsquo; own <code>code-reviewer</code> example is a fine starting shape:
              read-only tools, a checklist, findings grouped by priority. What it leaves to you is
              the part that decides whether anyone trusts the output — the severity bar, the
              instruction to report nothing, and the repo&rsquo;s actual conventions.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={REVIEWER_AGENT}
            filename=".claude/agents/diff-reviewer.md"
            tone="good"
            label="Reviewer subagent"
            caption="Read the four numbered steps under 'Verify before you report' twice — that block is the difference between a reviewer people read and one they mute."
          />

          <Prose>
            <p>Three frontmatter choices are load-bearing:</p>
            <ul>
              <li>
                <code>tools: Read, Grep, Glob, Bash</code> — omitting <code>Edit</code> and{" "}
                <code>Write</code> is capability isolation, not politeness. A reviewer that can edit
                will eventually fix something instead of telling you about it. All four survive the
                background tool filter, so the agent behaves the same in foreground or background.
              </li>
              <li>
                <code>model: inherit</code> — the review runs on whatever your session runs on.
                Reviewing is harder than writing, so if you implement on Sonnet, consider{" "}
                <code>model: opus</code> here and eat the cost.
              </li>
              <li>
                <code>memory: project</code> — a persistent directory at{" "}
                <code>.claude/agent-memory/diff-reviewer/</code>, whose <code>MEMORY.md</code> loads
                into the system prompt (first 200 lines or 25 KB). This is how the reviewer stops
                re-raising the finding you dismissed three PRs ago, which on a mature repo is the
                single biggest source of reviewer fatigue.
              </li>
            </ul>
          </Prose>

          <SubHeading id="review-md">REVIEW.md</SubHeading>
          <Prose>
            <p>
              A <code>REVIEW.md</code> at the repo root is injected into every managed review
              agent&rsquo;s system prompt as the highest-priority instruction block. It is pasted
              verbatim, with one consequence people trip over: <code>@</code> imports are{" "}
              <strong>not</strong> expanded. Whatever the reviewer needs has to be in the file.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={REVIEW_MD}
            filename="REVIEW.md"
            tone="good"
            label="Tuning the bot"
            caption="Every documented lever is here: severity redefinition, a nit cap, skip rules, repo-specific checks, a verification bar, and re-review convergence. Start with the nit cap and the verification bar; they do the most work."
          />

          <Callout variant="warn" title="REVIEW.md does not tune the local skill">
            <p>
              The bundled <code>/code-review</code> skill reads <code>CLAUDE.md</code> but{" "}
              <strong>does not read <code>REVIEW.md</code></strong>. Spend an afternoon tuning{" "}
              <code>REVIEW.md</code>, test it with <code>/code-review</code>, and you are measuring
              nothing. Test it against a real PR in a repo with managed Code Review enabled, or pass
              it explicitly with <code>--append-system-prompt &quot;$(cat REVIEW.md)&quot;</code>.
            </p>
          </Callout>
        </Section>

        <Section id="loop" title="The local loop">
          <Steps>
            <Step n={1} title="Commit first, then review">
              <p>
                A background review with <code>--fix</code> writes to your working tree{" "}
                <em>outside</em> your session checkpoints — <code>/rewind</code> will not undo those
                edits. Git is your undo here, so have something to fall back to.
              </p>
            </Step>
            <Step n={2} title="Run the cheap one first">
              <p>
                <code>/code-review</code> with no arguments. It scopes to your branch&rsquo;s commits
                ahead of upstream plus uncommitted work, runs as a background subagent with its own
                context window, and returns findings when it finishes. Your conversation never sees
                the forty files it read.
              </p>
            </Step>
            <Step n={3} title="Escalate only where it matters">
              <p>
                Effort is the knob. At <code>low</code> and <code>medium</code> the review reports
                only high-confidence findings; <code>high</code> and <code>max</code> cast a wider
                net and surface more speculation. Raise it for auth, leave it for a copy change:{" "}
                <code>/code-review high src/auth</code>.
              </p>
            </Step>
            <Step n={4} title="Get a second, differently-biased opinion">
              <p>
                Run your own subagent alongside the bundled skill — it knows your conventions and
                remembers what got dismissed. Invoke it by name so Claude cannot decide to skip it:{" "}
                <code>@&quot;diff-reviewer (agent)&quot; review this branch</code>.
              </p>
            </Step>
            <Step n={5} title="Fix, then re-review only the fix">
              <p>
                Pass a ref range so the second pass does not relitigate the whole branch:{" "}
                <code>/code-review HEAD~1...HEAD</code>. Re-reviewing everything is how a
                five-minute loop becomes a twenty-minute one.
              </p>
            </Step>
          </Steps>

          <CodeBlock
            lang="bash"
            code={LOCAL_COMMANDS}
            caption="claude ultrareview is the non-interactive twin of /code-review ultra: it blocks until findings arrive, prints them to stdout, and puts progress and the live session URL on stderr so stdout stays parseable."
          />

          <Callout variant="tip" title="Why a subagent and not just asking in-session">
            <p>
              A subagent burns its own context window on the reading and hands back a conclusion, so
              your main thread pays for the summary rather than the search. The bigger reason is
              bias: a fresh context has no memory of writing the code. The docs put it plainly,{" "}
              <em>
                a fresh context improves code review since Claude won&rsquo;t be biased toward code
                it just wrote
              </em>{" "}
              — asking the session that implemented the feature to review it is asking it to
              disagree with itself.
            </p>
          </Callout>
        </Section>

        <Section id="worked" title="A worked example">
          <Prose>
            <p>
              A six-file branch adding invoice listing. The reviewer reported two things and
              discarded four candidates during verification. That discard step is what you are paying
              for.
            </p>
          </Prose>

          <Transcript
            title="claude — feature/invoice-list"
            lines={[
              { kind: "cmd", text: "git diff --stat origin/main" },
              { kind: "note", text: "6 files changed, 214 insertions(+), 31 deletions(-)" },
              { kind: "user", text: '@"diff-reviewer (agent)" review this branch before I push' },
              { kind: "tool", text: "Task(diff-reviewer) — running in background" },
              { kind: "note", text: "41s · 14 files read, 9 greps, 1 test run — none of it in your context window" },
              { kind: "claude", text: "2 findings. 4 candidates dropped during verification." },
              { kind: "claude", text: "src/api/invoices.ts:38  [blocking]" },
              { kind: "claude", text: "  listInvoices queries invoices directly instead of going through" },
              { kind: "claude", text: "  withTenant(), so any authenticated user sees every tenant's rows." },
              { kind: "claude", text: "  Trigger: GET /api/invoices?status=open as tenant B returns tenant A." },
              { kind: "claude", text: "  Fix: wrap the query in withTenant(req.tenantId, ...)." },
              { kind: "claude", text: "src/api/invoices.ts:41  [comment]" },
              { kind: "claude", text: "  limit comes straight from the query string; ?limit=1000000 is a full" },
              { kind: "claude", text: "  table scan. clampLimit() already exists in src/api/params.ts." },
              { kind: "note", text: 'Dropped: "missing null check on invoice.dueDate" — column is NOT NULL in migration 0042.' },
              { kind: "note", text: 'Dropped: "race condition in the cache write" — no concurrent caller; cache is per-request.' },
              { kind: "note", text: "Dropped: 2 style suggestions — below the severity bar." },
            ]}
            caption="The dropped list is not decoration. Make the reviewer report what it discarded and why, and you get a running audit of whether its verification step does any work at all."
          />

          <CodeBlock
            lang="diff"
            code={DIFF_SAMPLE}
            filename="src/api/invoices.ts"
            caption="The blocking finding, fixed. This is the shape of bug a linter cannot see and a tired human on a 214-line diff routinely misses: syntactically fine, correctly typed, and wrong."
          />
        </Section>

        <Section id="trust" title="Making the output trustworthy" kicker="THE HONEST CORE">
          <Prose>
            <p>
              Everything above is mechanics. This section decides whether your team is still using
              any of it in six weeks.
            </p>
          </Prose>

          <SubHeading id="false-positives">The false-positive problem is structural</SubHeading>
          <Prose>
            <p>
              It is not a prompt-quality bug you fix by trying harder. It is what happens when you
              ask a capable model to find problems: it finds them, because that is the task.
            </p>
          </Prose>

          <Quote author="Claude Code docs" role="Best practices"
            href="https://code.claude.com/docs/en/best-practices">
            A reviewer prompted to find gaps will usually report some, even when the work is sound,
            because that is what it was asked to do. Chasing every finding leads to
            over-engineering: extra abstraction layers, defensive code, and tests for cases that
            can&rsquo;t happen.
          </Quote>

          <Prose>
            <p>
              The remedy is not a better adjective. It is changing what the task <em>is</em>: an
              explicit bar, explicit permission to return nothing, and an explicit step where the
              reviewer argues against itself.
            </p>
          </Prose>

          <SubHeading id="disprove">Verify before reporting</SubHeading>
          <Prose>
            <p>
              The highest-leverage lines in the subagent above are the disprove loop: read the
              accused function, grep for a caller that can reach it, check whether a type or
              constraint or test already prevents it, and name the concrete triggering input. A
              finding that survives all four is usually real. A finding that cannot name its trigger
              is a vibe.
            </p>
            <p>
              The managed review exposes the same idea as a documented tuning lever, the{" "}
              <strong>verification bar</strong>: behavior claims need a <code>file:line</code>{" "}
              citation in the source, not an inference from naming. Put that line in{" "}
              <code>REVIEW.md</code> on day one; it is the cheapest precision you will ever buy. The
              industrial-strength version is what <code>/code-review ultra</code> already does — a
              fleet of agents plus an independent verification pass. If you catch yourself building
              that, use the one that exists.
            </p>
          </Prose>

          <SubHeading id="scope">Scope to the diff, not the repo</SubHeading>
          <Prose>
            <p>
              A reviewer with the whole repo in view will report on the whole repo. Those findings
              may even be correct and are still wrong to post: the author cannot act on them, so they
              become noise that trains people to skim. Managed Code Review handles this with a third
              marker — findings are <strong>Important</strong> (fix before merging),{" "}
              <strong>Nit</strong>, or <strong>Pre-existing</strong> — so old problems stay visible
              but visibly not yours. In your own reviewer, say it in the prompt and enforce it by
              handing the agent <code>git diff --merge-base origin/main</code> instead of letting it
              wander.
            </p>
          </Prose>

          <SubHeading id="fatigue">Review fatigue: the failure that actually happens</SubHeading>

          <Callout variant="danger" title="A noisy bot gets muted, and muting is permanent">
            <p>
              Week one, the bot posts eleven comments on a PR and four are wrong. The author replies
              to two of them, which does nothing — replying to an inline finding does not prompt
              Claude to respond or update the PR. Week two, people resolve its comments without
              reading them. Week three, someone adds a filter rule. By week five the bot is still
              running, still costing money, and functionally invisible — and because it is invisible,
              the one genuinely blocking finding it produces that quarter goes to nobody.
            </p>
            <p>
              Nothing recovers from this cheaply. Trust in a review tool is spent far faster than it
              is earned. Start quieter than you think you need to and loosen only when someone
              complains it missed something.
            </p>
          </Callout>

          <Prose>
            <p>
              This is the local instance of an industry-wide problem. Baltes, Cheong and
              Treude&rsquo;s grounded-theory analysis of 1,154 Reddit and Hacker News posts frames
              AI-assisted development as a tragedy of the commons: individual speed gains externalize
              review and maintenance cost onto everyone downstream. One quoted developer:{" "}
              <em>
                &ldquo;The development time has been shortened but the team now needs to spend more
                time to review.&rdquo;
              </em>{" "}
              An automated reviewer is supposed to be the answer to that. A noisy one is another
              instance of it.
            </p>
          </Prose>

          <Checklist
            title="Keeping the bot trusted"
            items={[
              <><strong>Turn effort down, not up, for anything that posts publicly.</strong>{" "}
                <code>low</code> and <code>medium</code> report only high-confidence findings — the
                correct setting for a bot with an audience.</>,
              <><strong>Cap nits numerically</strong> in <code>REVIEW.md</code>. &ldquo;At most five,
                then say &lsquo;plus N similar items&rsquo;&rdquo; beats &ldquo;be concise.&rdquo;</>,
              <><strong>Converge on re-review.</strong> After the first pass, suppress new nits and
                post Important findings only.</>,
              <><strong>Track the accept rate for the first month.</strong> Count findings acted on
                versus dismissed. If fewer than roughly one in three lands, the fix is a tighter{" "}
                <code>REVIEW.md</code>, not more checks.</>,
              <><strong>Feed dismissals back.</strong> A recurring dismissal is a skip rule you have
                not written, or a <code>memory: project</code> entry for your subagent.</>,
              <><strong>Review on PR creation, not on every push</strong>, until you have evidence you
                need more. Per-push review runs the most reviews and costs the most.</>,
            ]}
          />
        </Section>

        <Section id="ci" title="The reviewer in CI">
          <Prose>
            <p>
              Setup is <code>/install-github-app</code> in your terminal — it needs repo admin, and
              the app asks for read and write on Contents, Issues and Pull requests — then{" "}
              <code>ANTHROPIC_API_KEY</code> in repo secrets. Start with the bundled review plugin;
              drop to a homegrown script only when you need structured output you can gate on.
            </p>
          </Prose>

          <CodeBlock
            lang="yaml"
            code={ACTION_YAML}
            filename=".github/workflows/claude-review.yml"
            tone="good"
            label="Every PR"
            caption="The concurrency block matters more than it looks: without it, a branch with six pushes in an hour pays for six reviews of overlapping code."
          />

          <Table
            head={["Action input", "What it does", "Required"]}
            rows={[
              [<><code>prompt</code></>, <>Instructions — plain text or a skill name</>, <>No, for comment triggers</>],
              [<><code>claude_args</code></>, <>CLI arguments passed straight to Claude Code</>, <>No</>],
              [<><code>plugins</code></>, <>Newline-separated plugins to install first</>, <>No</>],
              [<><code>plugin_marketplaces</code></>, <>Newline-separated marketplace Git URLs</>, <>No</>],
              [<><code>anthropic_api_key</code></>, <>Claude API key</>, <>Yes, except on Bedrock/Vertex</>],
              [<><code>trigger_phrase</code></>, <>Custom trigger, default <code>@claude</code></>, <>No</>],
            ]}
            dense
            caption="claude-code-action v1. If you are copying from an old post, the beta inputs are gone: direct_prompt became prompt, custom_instructions became claude_args: --append-system-prompt, model became claude_args: --model, and mode was removed entirely."
          />

          <SubHeading id="homegrown">When you need a gate, not a comment</SubHeading>
          <Prose>
            <p>
              The plugin posts comments. If you want branch protection to actually stop a merge you
              need a process that exits non-zero, so run the review yourself against a JSON schema
              and count the blocking findings.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={HOMEGROWN}
            filename=".github/scripts/review.sh"
            caption="--bare is the point of this script: it skips auto-discovery of hooks, skills, plugins, MCP servers and CLAUDE.md, so CI behaves identically on every machine and branch. Bare mode also skips the keychain, so auth must come from ANTHROPIC_API_KEY or an apiKeyHelper."
          />

          <Callout variant="warn" title="The managed check never blocks a merge, by design">
            <p>
              Managed GitHub Code Review&rsquo;s check run <strong>always completes with a neutral
              conclusion</strong>, deliberately, so it can never be the reason a release is stuck. If
              you want a gate, read the machine-readable severity counts out of the check-run output:{" "}
              <code>gh api repos/OWNER/REPO/check-runs/ID</code> with a <code>--jq</code> filter on
              the <code>bughunter-severity</code> block returns something like{" "}
              <code>{"{"}&quot;normal&quot;: 2, &quot;nit&quot;: 1, &quot;pre_existing&quot;: 0{"}"}</code>,
              where <code>normal</code> is the Important count. Note too that GitHub&rsquo;s Re-run
              button does not retrigger Code Review — post a top-level <code>@claude review</code>{" "}
              comment or push a commit.
            </p>
          </Callout>

          <Callout variant="danger" title="The silent failure everyone hits once">
            <p>
              If your workflow runs as the Actions user rather than through the GitHub App,{" "}
              <strong>CI will not run on commits Claude pushes</strong>. GitHub deliberately does not
              trigger workflows from the default token, so a PR opens, looks fine, and has no checks
              at all. Nothing errors. Use the GitHub App or a custom app token.
            </p>
          </Callout>
        </Section>

        <Section id="ai-code" title="Reviewing AI-written code">
          <Prose>
            <p>
              AI-generated diffs fail differently from human ones. They are rarely sloppy and
              frequently plausible, so the usual reflexes — scan for smells, check the naming, look
              for the obvious omission — are tuned for the wrong distribution. The code looks like it
              was written by someone competent who did not quite understand the requirement. Four
              things to look at first:
            </p>
            <ul>
              <li>
                <strong>Dependencies that do not exist.</strong> Models invent package names, and the
                invented names repeat, which makes them registrable by someone else. Never let a diff
                add a dependency without a human or a gate confirming the package exists and is the
                one you meant. A <code>PreToolUse</code> hook blocking installs of anything not
                already in your lockfile turns this from a review question into a non-event.
              </li>
              <li>
                <strong>Defaults that hide bugs.</strong> The recurring pattern in practitioner
                reports: inappropriate fallbacks for undefined data, <code>catch</code> blocks that
                swallow, generic names like <code>helper</code> and <code>utils</code>, and domain
                logic drifting into the application layer. No linter catches any of these.
              </li>
              <li>
                <strong>Tests that assert the implementation.</strong> Generated tests restate what
                the code does rather than what the requirement says, and mock the thing under test. A
                suite that would still be green with the bug present is worse than no suite.
              </li>
              <li>
                <strong>Scope creep and over-engineering.</strong> Files touched outside the task, an
                extra abstraction nobody asked for, defensive code for impossible inputs. Ask the
                reviewer explicitly whether anything outside the stated scope changed — a question
                human reviewers rarely think to ask.
              </li>
            </ul>
          </Prose>

          <Callout variant="tip" title="Demand evidence, not assertions">
            <p>
              The single most useful habit, from the docs:{" "}
              <em>
                have Claude show evidence rather than asserting success — the test output, the
                command it ran and what it returned, or a screenshot. Reviewing evidence is faster
                than re-running the verification yourself.
              </em>{" "}
              &ldquo;All tests pass&rdquo; is not evidence. The pasted output is.
            </p>
          </Callout>

          <SubHeading id="labelling">The labeling question</SubHeading>
          <Prose>
            <p>
              Should AI-assisted PRs be marked as such? There is data now rather than vibes. A July
              2026 study of contribution guidelines found 118 repositories with an AI policy among
              1,000 popular GitHub repos. Of those 118, <strong>78%</strong> allow AI-assisted
              contributions, <strong>51%</strong> require disclosure and <strong>74%</strong> require
              a human in the loop. The stated rationale is practical rather than moral: disclosure
              helps maintainers verify AI-generated content more effectively.
            </p>
            <p>
              Note the denominator — only about 12% of popular repositories had any written AI policy
              at all. Writing one puts you ahead of most of the ecosystem and also means you are
              making it up. Four mechanisms circulate, and the trade-off between them is entirely
              about who has to remember to do something.
            </p>
          </Prose>

          <Table
            head={["Mechanism", "How it works", "Trade-off"]}
            rows={[
              [<>Commit trailer</>, <><code>Assisted-By: Claude Code</code> in the message</>,
                <>Greppable and host-agnostic; easy to forget unless you set it in settings</>],
              [<>PR template checkbox</>, <>A disclosure box in <code>pull_request_template.md</code></>,
                <>Zero setup; honor-system, and quickly becomes reflexive clicking</>],
              [<>Label plus required checks</>, <>The label routes AI-assisted PRs down a stricter path</>,
                <>Actually changes behavior; someone must apply it and branch protection must evaluate the result</>],
              [<>Automatic <code>claude-code-assisted</code></>,
                <>Claude Code analytics labels merged PRs containing Claude-assisted lines</>,
                <>Free and forgery-proof; needs the GitHub app, Team/Enterprise and analytics, and is unavailable with ZDR</>],
            ]}
            caption="The first three are community conventions, not Anthropic standards — offer them as options. The fourth is a documented product feature."
          />

          <CodeBlock
            lang="markdown"
            code={PR_TEMPLATE}
            filename=".github/pull_request_template.md"
            caption="The third checkbox is the one that earns its place. If you prefer the trailer, set it in settings rather than asking people to remember: the attribution field customizes what Claude Code adds to commits and PRs, and includeCoAuthoredBy is the separate toggle for the Co-Authored-By line."
          />
        </Section>

        <Section id="humans" title="Where humans stay in the loop">
          <Prose>
            <p>
              An automated reviewer changes what a human reads. It does not change <em>whether</em> a
              human reads. The failure state is not a bad finding; it is a team that has quietly
              started treating a green bot check as a review.
            </p>
          </Prose>

          <Checklist
            title="Non-negotiable human checkpoints"
            items={[
              <><strong>A human reads the diff</strong>, not just the bot&rsquo;s summary.</>,
              <><strong>Every blocking finding gets an explicit decision</strong> — fixed, or
                dismissed with a reason in the PR. Silence is not a resolution.</>,
              <><strong>Nothing auto-merges on a bot check.</strong> The managed check completes
                neutral precisely so it cannot be mistaken for approval.</>,
              <><strong><code>--fix</code> output is read before it is committed.</strong> Those edits
                landed outside your session checkpoints, so <code>/rewind</code> will not remove them.</>,
              <><strong>Sensitive paths get a named human regardless</strong> — auth, crypto,
                migrations, payment flows, infrastructure-as-code. Decide the list once, put it in
                CODEOWNERS.</>,
              <><strong>Someone owns the false-positive backlog.</strong> Monthly, fold dismissed
                findings into <code>REVIEW.md</code>. Unowned, the noise only grows.</>,
            ]}
          />

          <Callout variant="key" title="Move the human upstream">
            <p>
              If review is your bottleneck, reviewing faster treats the symptom. The stronger move is
              to spend human attention earlier — on the plan or the spec, where one page of reading
              controls a thousand lines of output — and let the automated reviewer handle the
              mechanical pass afterward. See{" "}
              <Link href="/use-cases/feature-development">Feature development</Link> for the
              plan-first half of this.
            </p>
          </Callout>
        </Section>

        <Section id="fails" title="How this fails">
          <Table
            head={["Failure", "What you see", "Fix"]}
            rows={[
              [<>Bot gets muted</>, <>Eight comments on a two-line PR; within a fortnight nobody reads them</>,
                <>Redefine severity and cap nits in <code>REVIEW.md</code>; drop effort to <code>medium</code>; converge on re-review</>],
              [<>Repo-wide findings</>, <>Comments about files the PR never touched</>,
                <>Scope to <code>git diff --merge-base</code>; mark pre-existing issues separately instead of posting them as feedback</>],
              [<>Unfalsifiable claims</>, <>&ldquo;This may introduce a race condition&rdquo; with no line reference</>,
                <>Verification bar: require a <code>file:line</code> plus a named triggering input, or drop the finding</>],
              [<><code>--fix</code> edits vanish from undo</>, <><code>/rewind</code> restores the session but not the files</>,
                <>Commit before reviewing; use git as the undo, not checkpoints</>],
              [<>Tuning <code>REVIEW.md</code> locally</>, <>Hours of tuning with no observable change in behavior</>,
                <>The local skill does not read it. Test against a managed review, or pass it via <code>--append-system-prompt</code></>],
              [<>CI skips Claude&rsquo;s commits</>, <>PR opens, zero checks run, no error anywhere</>,
                <>Use the GitHub App or a custom app token, not the default Actions user</>],
              [<>Cost climbs quietly</>, <>Review spend scales with pushes rather than PRs</>,
                <>Review once after PR creation, or manual; add <code>cancel-in-progress</code> and <code>--max-turns</code></>],
            ]}
            caption="Every row is either documented in the Claude Code docs or reported by practitioners running this in production. None are hypothetical."
          />

          <Prose>
            <p>
              One more, and it is the honest one: adopting any of this has a cost nobody puts on the
              slide. The most-cited practitioner account of fixing an AI-heavy review pipeline
              describes an eight-week transition and calls it{" "}
              <em>&ldquo;incredibly uncomfortable for everyone involved.&rdquo;</em> Budget for the
              discomfort. A reviewer introduced in week one and tuned in week nine is the normal
              trajectory, not a failed rollout.
            </p>
          </Prose>
        </Section>
      </div>

      <Takeaways
        items={[
          <>Optimize for precision, not recall. The scarce resource is a reviewer&rsquo;s attention,
            and a wrong finding costs more than a missed one.</>,
          <>A reviewer prompted to find gaps will find gaps. Give it an explicit severity bar,
            explicit permission to report nothing, and a step where it tries to disprove itself.</>,
          <>Require a <code>file:line</code> and a named triggering input for every claim. That one
            rule removes most of the noise.</>,
          <>Scope to the diff. Pre-existing problems are real and still belong somewhere other than
            this PR.</>,
          <>Turn effort <em>down</em> for anything that posts publicly, cap nits in{" "}
            <code>REVIEW.md</code>, and converge on re-review — a muted bot is unrecoverable.</>,
          <><code>REVIEW.md</code> tunes managed Code Review, not the local <code>/code-review</code>{" "}
            skill, and the check run completes neutral on purpose. Build your own gate from the
            severity counts if you want one.</>,
        ]}
      />

      <Sources
        sources={[
          { title: "Claude Code docs — Code review", href: "https://code.claude.com/docs/en/code-review",
            note: "the /code-review skill and its flags, REVIEW.md and every tuning lever, severity markers, managed GitHub Code Review, and check-run severity-count parsing" },
          { title: "Claude Code docs — Ultrareview", href: "https://code.claude.com/docs/en/ultrareview",
            note: "cloud multi-agent review with an independent verification pass, the claude ultrareview CLI, size limits and platform exclusions" },
          { title: "Claude Code docs — Subagents", href: "https://code.claude.com/docs/en/sub-agents",
            note: "the code-reviewer example, full frontmatter reference, memory:, and the background tool filter" },
          { title: "Claude Code docs — GitHub Actions", href: "https://code.claude.com/docs/en/github-actions",
            note: "claude-code-action v1 inputs, the plugin-skill review workflow, the beta-to-v1 migration table and cost controls" },
          { title: "anthropics/claude-code-action", href: "https://github.com/anthropics/claude-code-action",
            note: "the shipped examples/claude.yml this page's workflow is based on" },
          { title: "Claude Code docs — Best practices", href: "https://code.claude.com/docs/en/best-practices",
            note: "fresh context improves review, the over-engineering warning, and evidence-over-assertion" },
          { title: "Claude Code docs — Headless mode", href: "https://code.claude.com/docs/en/headless",
            note: "claude -p, --bare, --json-schema and structured_output — the substrate for the homegrown CI reviewer" },
          { title: "Claude Code docs — Costs", href: "https://code.claude.com/docs/en/costs",
            note: "enterprise cost baselines and the documented mitigations" },
          { title: "Baltes, Cheong & Treude — An Endless Stream of AI Slop", href: "https://arxiv.org/html/2603.27249v2",
            note: "grounded-theory coding of 1,154 Reddit and HN posts; the review-burden and tragedy-of-the-commons framing" },
          { title: "AI Policy, Disclosure, and Human in the Loop", href: "https://arxiv.org/html/2605.16706",
            note: "118 repositories with AI policies out of 1,000 popular repos; the 78% / 51% / 74% figures" },
          { title: "Nick Tune — Auto-reviewing Claude's code", href: "https://www.oreilly.com/radar/auto-reviewing-claudes-code/",
            note: "a hook-triggered reviewer, what it catches that linters cannot, and an honest account of instructions being advisory" },
          { title: "How Anthropic teams use Claude Code", href: "https://claude.com/blog/how-anthropic-teams-use-claude-code",
            note: "Product Design automating PR comments through GitHub Actions" },
        ]}
      />

      <PageNav href="/use-cases/code-review" />
    </>
  );
}
