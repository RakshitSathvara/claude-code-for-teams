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
  PromptBox,
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Debugging & incident response",
  description:
    "A recipe for going from a stack trace to a root cause with Claude Code: hypothesis-first prompting, git bisect, log filtering, Sentry MCP and a read-only on-call subagent.",
};

/* -------------------------------------------------------------------------- */
/* Code samples                                                                */
/* -------------------------------------------------------------------------- */

const REPRO_PERMS = `{
  "permissions": {
    "allow": [
      "Bash(npm test *)",
      "Bash(npm run build)",
      "Bash(docker compose logs *)",
      "Bash(git log *)",
      "Bash(git show *)",
      "Bash(git bisect *)"
    ],
    "ask": [
      "Bash(npm run migrate *)"
    ],
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Bash(kubectl * production *)"
    ]
  }
}`;

const PIPE_IN = `# Pipe the artifact in. Do not paste 4,000 lines into the prompt box —
# you will spend a third of the window before Claude reads a single file.
cat error.log | claude

# One-shot triage from CI, no session:
cat build-error.txt | claude -p 'concisely explain the root cause of this build error' > output.txt

# Recent history as evidence:
git log --oneline -20 | claude -p "summarize these recent commits"`;

const BISECT = `claude -p "Bisect between v1.4.0 and HEAD to find the commit that broke test_checkout. \\
Run 'npm test -- checkout' at each step. Do not edit any file. \\
Report the first bad commit, the diff hunk responsible, and why it breaks the test." \\
  --allowedTools "Bash(git bisect *),Bash(git log *),Bash(git show *),Bash(npm test *),Read,Grep"`;

const LOG_FILTER_SETTINGS = `{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "~/.claude/hooks/filter-logs.sh" }
        ]
      }
    ]
  }
}`;

const LOG_FILTER_SCRIPT = `#!/bin/bash
# ~/.claude/hooks/filter-logs.sh  —  chmod +x this file.
# Rewrites noisy log reads so only the interesting lines reach the context window.
input=$(cat)
cmd=$(echo "$input" | jq -r '.tool_input.command')

case "$cmd" in
  "kubectl logs "*|"docker compose logs "*|"journalctl "*)
    filtered="$cmd 2>&1 | grep -E -A 5 '(ERROR|FATAL|Traceback|panic:)' | tail -200"
    jq -nc --arg c "$filtered" '{
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "allow",
        updatedInput: { command: $c }
      }
    }'
    ;;
  *)
    echo '{}'
    ;;
esac`;

const SENTRY_MCP = `# Remote HTTP transport, then authenticate from inside the session with /mcp
claude mcp add --transport http sentry https://mcp.sentry.dev/mcp

# Or from the shell:
claude mcp login sentry

# Sentry also publishes a plugin that bundles the server with debugging skills:
claude plugin marketplace add getsentry/sentry-mcp
claude plugin install sentry-mcp@sentry-mcp`;

const ONCALL_AGENT = `---
name: oncall-triage
description: Triages production alerts. Use when a pager alert or error spike needs a first-pass root cause. Read-only — never edits files.
tools: Read, Grep, Glob, Bash
disallowedTools: Write, Edit
model: opus
memory: project
mcpServers:
  - sentry
---

You are the on-call engineer's first responder. You do not fix anything.
You produce the briefing a human needs in order to decide what to do.

For each alert:

1. Check your memory for a previous incident with this error signature.
2. Pull the error, its frequency, and its stack trace from Sentry.
3. Locate the failing code path. Read only the files on that path.
4. List commits touching those files in the last 14 days, newest first.
5. Report, in this order and nothing else:
   - Probable root cause, stated as a claim that could be wrong.
   - Two alternatives you considered and why you ranked them lower.
   - Blast radius: which users, which endpoints, since when.
   - A suggested mitigation, and separately, a suggested real fix.
   - What evidence would prove you wrong.

Never run a command that writes, deploys, restarts, or scales anything.
If the only way to confirm a hypothesis is to mutate state, stop and say so.

After the report, append the signature and the confirmed cause to memory.`;

const RUNBOOK_SKILL = `---
name: payments-incident
description: Runbook for payment processing incidents — elevated 5xx on /checkout, stuck webhook queue, or Stripe reconciliation drift. Use when triaging a payments alert.
disable-model-invocation: true
---

# Payments incident runbook

## Before anything else

The queue drains on its own within 4 minutes. Do not restart workers
until the backlog is still growing after 4 minutes:

\`\`\`bash
kubectl -n payments exec deploy/worker -- queue-stat --window 60
\`\`\`

## Where to look, in order

1. \`svc/payments/webhook_handler.py\` — every incident in the last year
   started here or in the retry policy it calls.
2. Stripe status page. Half of "our" payment incidents are theirs.
3. The \`payments_events\` lag metric. Above 90s means wedged, not slow.

## Known signatures

| Symptom | Almost always | Confirm with |
|---|---|---|
| 5xx spike, flat queue depth | Bad deploy in last 30 min | \`git log --since=30.minutes\` |
| 5xx spike, rising queue depth | Downstream timeout | consumer lag metric |
| No 5xx, reconciliation drift | Duplicate webhook delivery | idempotency key audit |

## Mitigations a human must approve

Feature-flag \`checkout.v2\` off, or scale the consumer. An agent may
draft either command. An agent may not run it.`;

const GATE: { n: string; t: string; s: string }[][] = [
  [
    { n: "1", t: "Reproduce", s: "the exact command, run by Claude" },
    { n: "2", t: "Read", s: "stack trace → code path → history" },
    { n: "3", t: "Hypothesize", s: "three causes, ranked, with evidence" },
  ],
  [
    { n: "4", t: "Discriminate", s: "one test that separates the hypotheses" },
    { n: "5", t: "Fix the cause", s: "not the symptom, not the alarm" },
    { n: "6", t: "Prove it", s: "the test fails before, passes after" },
  ],
];

/* -------------------------------------------------------------------------- */
/* Page                                                                        */
/* -------------------------------------------------------------------------- */

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Use case 05"
        title="Debugging & incident response"
        minutes={18}
        accent="mcp"
        tags={["Sentry MCP", "read-only subagent", "git bisect"]}
        lede={
          <>
            The job is going from a symptom to a root cause. An agent that edits code until the
            symptom disappears has not done that job, and it is the default behavior you get if you
            do not ask for something else. This page is the discipline that produces an explanation
            instead of a patch.
          </>
        }
      />

      <div className="space-y-12">
        {/* ------------------------------------------------------------------ */}
        <Section id="the-job" title="The job, and the trap">
          <Prose>
            <p>
              Debugging has two halves. The first is building an accurate story of what the machine
              actually did; the second is changing three lines. Claude Code is genuinely strong at
              the first and dangerously fast at the second, which is the wrong ratio if you let it
              run unsupervised.
            </p>
            <p>
              Left alone, an agent handed a red test will edit, re-run, edit, re-run, and stop the
              moment the output turns green. That loop terminates but does not converge. You end up
              with a null check that hides a race, a widened type that hides a contract break, or a
              retry that hides a timeout — and the symptom returns next quarter wearing a different
              hat. The fix is structural, not a matter of prompting harder: insert a gate between{" "}
              <em>reading</em> and <em>writing</em>, and make the agent pay for crossing it with a
              falsifiable claim.
            </p>
          </Prose>

          <Figure
            title="The gate — nothing gets edited before something gets claimed"
            caption="Steps 1 to 3 are read-only and cheap. Step 4 is where you, a human, spend thirty seconds. Skip step 4 and you are not debugging, you are gambling with a fast dice roller."
          >
            <div className="min-w-[620px]">
              {GATE.map((band, bi) => (
                <div key={bi}>
                  {bi === 1 && (
                    <div className="my-3 flex items-center gap-3">
                      <span className="h-px flex-1 bg-[var(--danger)]/40" />
                      <span className="rounded-full border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-3 py-1 font-mono text-[11px] font-semibold text-[var(--danger)]">
                        ✋ human reads the hypothesis here
                      </span>
                      <span className="h-px flex-1 bg-[var(--danger)]/40" />
                    </div>
                  )}
                  <div className="flex items-stretch gap-2">
                    {band.map((s) => (
                      <div key={s.n} className="flex-1 rounded-lg border border-line bg-surface p-3.5">
                        <span
                          className={`font-mono text-[11px] font-semibold ${bi === 0 ? "text-mcp" : "text-ok"}`}
                        >
                          {s.n}
                        </span>
                        <p className="mt-1.5 text-[13px] font-semibold leading-snug text-fg">{s.t}</p>
                        <p className="mt-1 text-[11.5px] leading-snug text-faint">{s.s}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Figure>

          <Callout variant="key" title="The one sentence to remember">
            <p>
              The docs put it plainly:{" "}
              <em>
                &ldquo;Claude stops when the work looks done. Without a check it can run,
                &lsquo;looks done&rsquo; is the only signal available, and you become the
                verification loop.&rdquo;
              </em>{" "}
              In debugging, &ldquo;looks done&rdquo; means &ldquo;the error message stopped
              appearing,&rdquo; which is the least reliable signal in the entire discipline.
            </p>
          </Callout>
        </Section>

        {/* ------------------------------------------------------------------ */}
        <Section id="setup" title="The setup" kicker="FILES YOU WRITE ONCE">
          <Prose>
            <p>
              Three short files carry almost all the value. The biggest is the first: letting Claude
              run the failing command itself, so it observes behavior rather than reasoning about
              your description of behavior.
            </p>
          </Prose>

          <SubHeading id="setup-perms">1. Let it reproduce the bug without asking twelve times</SubHeading>
          <Prose>
            <p>
              Allowlist the read-only and idempotent commands that make up your reproduction, keep
              anything that mutates state behind <code>ask</code>, and deny outright what no
              debugging session should touch.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={REPRO_PERMS}
            filename=".claude/settings.json"
            tone="good"
            caption="The space in Bash(npm test *) is load-bearing: it enforces a word boundary, so the rule matches 'npm test -- checkout' but not 'npm testrunner'. Note also that a single leading slash in a path rule anchors at the settings file's directory, not at filesystem root — use // for a true absolute path."
          />

          <Callout variant="warn" title="Deny rules are not a sandbox">
            <p>
              Deny entries cover the built-in file tools and the Bash file commands Claude Code
              recognizes (<code>cat</code>, <code>head</code>, <code>tail</code>, <code>sed</code>).
              They do <strong>not</strong> cover arbitrary subprocesses. A Python script that opens{" "}
              <code>.env</code> walks straight past <code>Read(./.env)</code>. Compound commands
              split too: <code>Bash(git log *)</code> does not authorize{" "}
              <code>git log &amp;&amp; rm -rf build</code>, but it also means your allowlist needs to
              cover every subcommand. If you need real enforcement, you need OS-level sandboxing, not
              a permissions array.
            </p>
          </Callout>

          <SubHeading id="setup-pipe">2. Feed artifacts through stdin, not the prompt box</SubHeading>
          <Prose>
            <p>
              A 4,000-line build log pasted into a prompt is a third of your context window spent
              before Claude reads one line of source. Pipe it instead. Piped stdin is capped at
              10&nbsp;MB, more than any log you should hand over in one go.
            </p>
          </Prose>

          <CodeBlock lang="bash" code={PIPE_IN} caption="The -p form is the one you put in a CI failure notification." />

          <SubHeading id="setup-agent">3. A read-only triage subagent</SubHeading>
          <Prose>
            <p>
              This is the artifact that makes on-call usable: no write tools, its own context window
              for the log reading, and a system prompt that forces the shape of report you want
              rather than a stream of consciousness. Every field is documented; the composition is
              ours.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={ONCALL_AGENT}
            filename=".claude/agents/oncall-triage.md"
            tone="good"
            label="Read-only"
            caption="tools plus disallowedTools is belt and braces — disallowedTools wins. memory: project gives it a persistent directory at .claude/agent-memory/oncall-triage/, so the second occurrence of a signature is much cheaper than the first."
          />

          <Callout variant="note" title="The background tool filter will surprise you">
            <p>
              Subagents now default to running in the background, and a background subagent keeps
              every MCP tool but only a fixed subset of built-ins —{" "}
              <code>Read, Grep, Glob, Bash, Edit, Write, WebFetch, WebSearch</code> and a handful
              more. Anything else listed in <code>tools</code> is silently dropped. The agent above
              is fine, but if you add a built-in and it seems to vanish, this is why.
            </p>
          </Callout>
        </Section>

        {/* ------------------------------------------------------------------ */}
        <Section id="loop" title="The loop" kicker="WHAT YOU ACTUALLY TYPE">
          <Steps>
            <Step n={1} title="Hand over the command, the symptom, and the shape">
              <p>
                State three things every time: the command that reproduces it, the steps, and
                whether the failure is intermittent or consistent. That last word is the
                highest-value one in the prompt — it eliminates whole categories of hypothesis free.
              </p>
              <PromptBox label="Opening prompt">
                <p>
                  Checkout returns a 500 for roughly 1 in 20 requests, only in staging. Reproduce it
                  with `npm test -- checkout --runs=50`. Do not change any file yet. Run it, read the
                  failures, and tell me what you see.
                </p>
              </PromptBox>
            </Step>

            <Step n={2} title="Make it state hypotheses before it touches anything">
              <p>
                This is what separates a debugging session from a patching session. Ask for a ranked
                list <em>and</em> the discriminating evidence — the second half is what forces
                falsifiability rather than plausibility. Then read the three: usually one is
                obviously right and saying so saves a round of exploration, and if all three are
                wrong, your reproduction is not reproducing the real failure.
              </p>
              <PromptBox label="The hypothesis prompt — memorize this one">
                <p>
                  What are three possible causes of this failure, ranked by likelihood? For each one,
                  tell me what evidence would confirm it and what evidence would rule it out. Do not
                  edit any file. If two of your hypotheses predict the same observations, say so.
                </p>
              </PromptBox>
            </Step>

            <Step n={3} title="Design the discriminating test, not the fix">
              <p>
                Ask for the cheapest observation that separates the top two hypotheses — often a log
                line, a one-off script, or a test that asserts intermediate state rather than outcome.
              </p>
              <PromptBox label="Discriminate">
                <p>
                  Hypotheses 1 and 2 both predict a 500. What is the cheapest thing I can run that
                  they disagree about? Write that check as a temporary script, run it, and tell me
                  which hypothesis survived.
                </p>
              </PromptBox>
            </Step>

            <Step n={4} title="Write the failing test first, then fix">
              <p>
                The fix is the easy part; the regression test is what converts a lucky patch into a
                real one. Insist on the ordering: a test that fails for the stated reason, then the
                change, then the test passing.
              </p>
              <PromptBox label="Lock it in">
                <p>
                  Write a test that fails specifically because of the token refresh race you
                  identified, and show me it failing. Then fix the root cause and show me the same
                  test passing. Do not suppress the error or widen the type to make it go away.
                </p>
              </PromptBox>
            </Step>

            <Step n={5} title="Ask what else has the same shape">
              <p>
                The highest-yield question in the whole session, and nobody asks it. If the cause was
                an unawaited promise in one handler, there are usually four more.
              </p>
              <PromptBox label="Generalize">
                <p>
                  Now that you know the cause, grep the repo for other instances of the same mistake.
                  List them with file and line. Do not fix them yet — I want to see the blast radius
                  first.
                </p>
              </PromptBox>
            </Step>
          </Steps>

          <Table
            head={["Prompt that produces a patch", "Prompt that produces a diagnosis"]}
            rows={[
              [
                <>&ldquo;fix the login bug&rdquo;</>,
                <>
                  &ldquo;users report that login fails after session timeout. check the auth flow in{" "}
                  <code>src/auth/</code>, especially token refresh. write a failing test that
                  reproduces the issue, then fix it&rdquo;
                </>,
              ],
              [
                <>&ldquo;the build is failing&rdquo;</>,
                <>
                  &ldquo;the build fails with this error: [paste error]. fix it and verify the build
                  succeeds. address the root cause, don&rsquo;t suppress the error&rdquo;
                </>,
              ],
              [
                <>&ldquo;why is this test flaky?&rdquo;</>,
                <>
                  &ldquo;this test fails about 1 in 20 runs. run it 50 times, collect the failures,
                  and tell me what is different about the failing runs. do not change the test&rdquo;
                </>,
              ],
            ]}
            caption="The first two rows are verbatim from the best-practices doc. The pattern in all three: name the artifact, name the location, name the verification, and forbid the shortcut."
          />
        </Section>

        {/* ------------------------------------------------------------------ */}
        <Section id="worked" title="A worked investigation">
          <Prose>
            <p>
              An intermittent 500 on checkout. Note where the human speaks: twice, both times to
              redirect rather than to instruct. Note also that no file is edited until turn five.
            </p>
          </Prose>

          <Transcript
            title="claude — payments-api"
            lines={[
              {
                kind: "user",
                text: "Checkout 500s on ~1 in 20 requests in staging. Repro: npm test -- checkout --runs=50. Do not edit anything yet.",
              },
              { kind: "tool", text: "Bash(npm test -- checkout --runs=50)" },
              { kind: "note", text: "47 passed, 3 failed — 2m 14s" },
              {
                kind: "claude",
                text: "3 of 50 failed. All three failures are TypeError: Cannot read properties of undefined (reading 'id') at settleOrder (svc/payments/settle.ts:88). The passing runs never enter that branch.",
              },
              {
                kind: "user",
                text: "What are three possible causes, ranked, and what evidence would distinguish them?",
              },
              { kind: "tool", text: "Read(svc/payments/settle.ts)" },
              { kind: "tool", text: "Grep(pattern: \"settleOrder|paymentIntent\", 14 files)" },
              { kind: "tool", text: "Bash(git log --oneline -20 -- svc/payments/)" },
              {
                kind: "claude",
                text: "1. (likely) Race: settleOrder reads cache.get(intentId) but the webhook that populates the cache is fired concurrently. Confirm: the 3 failures should all have webhook latency > settle latency in the test log. Rule out: if failures occur when the cache was already warm.",
              },
              {
                kind: "claude",
                text: "2. (possible) Stripe returns a payment_intent without an expanded charge for 3DS flows. Confirm: the failing fixtures should all be 3DS. Rule out: if the failing fixtures are a mix.",
              },
              {
                kind: "claude",
                text: "3. (unlikely) Test pollution — a shared cache instance leaking between runs. Confirm: failures cluster after run 30. Since 1 and 3 predict similar timing, checking the fixture types is the one observation that separates 2 from both others.",
              },
              { kind: "user", text: "Do that. Check the fixture types only." },
              {
                kind: "tool",
                text: "Bash(npm test -- checkout --runs=50 --reporter=json | jq '.failures[].fixture')",
              },
              { kind: "note", text: "\"card_3ds\", \"card_basic\", \"card_3ds\"" },
              {
                kind: "claude",
                text: "Mixed, so hypothesis 2 is out. Re-reading settle.ts:82-95: the cache read is not awaited. `cache.get(id)` returns a promise in the redis client we upgraded on Mar 4 (commit 8f2ad19, redis@5). Every call site was updated except this one. Plain bug, not a race.",
              },
              {
                kind: "claude",
                text: "Evidence that would prove me wrong: if settle.ts:88 fails on a warm cache too. Want me to write that as a test?",
              },
              { kind: "user", text: "Yes. Failing test first, then the fix, then grep for the same mistake elsewhere." },
              { kind: "tool", text: "Write(svc/payments/settle.test.ts)" },
              { kind: "tool", text: "Bash(npm test -- settle)" },
              { kind: "note", text: "1 failed — TypeError at settle.ts:88 ✓ reproduces deterministically" },
              { kind: "tool", text: "Edit(svc/payments/settle.ts)" },
              { kind: "tool", text: "Bash(npm test -- checkout --runs=50)" },
              { kind: "note", text: "50 passed" },
              {
                kind: "claude",
                text: "Fixed by awaiting the cache read. Grepped for un-awaited redis client calls across the repo: 2 more in svc/inventory/reserve.ts:41 and svc/notify/dedupe.ts:19. Both are the same upgrade miss. Not touched — your call.",
              },
            ]}
            caption="The turn that matters is the third-from-last: Claude volunteers what would falsify its own conclusion. You get that behavior by asking for it in step 2, not by hoping."
          />

          <Callout variant="tip" title="When it goes off the rails, rewind — do not argue">
            <p>
              Every prompt creates a checkpoint. <code>Esc Esc</code> or <code>/rewind</code> restores
              the conversation, the code, or both. After two failed corrections the context is
              polluted with dead approaches and you are now debugging the transcript instead of the
              program. Rewind, or <code>/clear</code> and write a better opening prompt with what you
              learned. Note that checkpoints do not cover changes made by Bash commands — for those,
              git is your undo.
            </p>
          </Callout>
        </Section>

        {/* ------------------------------------------------------------------ */}
        <Section id="tools" title="Four capabilities that change the outcome">
          <Table
            head={["Capability", "Why it changes the result", "What it costs you"]}
            rows={[
              [
                <>Running the failing command itself</>,
                <>Claude observes behavior instead of reasoning about your paraphrase of it. The single largest quality jump available.</>,
                <>An allowlist entry, and command output in your context.</>,
              ],
              [
                <>
                  <code>git bisect</code> over Bash
                </>,
                <>Turns &ldquo;when did this break&rdquo; into a loop the agent runs unattended. Answers with a commit, not a guess.</>,
                <>Needs a deterministic repro command, or it bisects noise.</>,
              ],
              [
                <>Log access with a filtering hook</>,
                <>Instead of reading a 10,000-line log, a hook greps for matches and returns only those — tens of thousands of tokens down to hundreds.</>,
                <>A script to maintain, and the risk of filtering out the clue.</>,
              ],
              [
                <>Sentry MCP for production errors</>,
                <>Real stack traces, frequencies and release correlation, without a human copying URLs between tabs.</>,
                <>Its full tool schema in every turn, forever. A CLI is cheaper.</>,
              ],
            ]}
          />

          <SubHeading id="bisect">git bisect, unattended</SubHeading>
          <Prose>
            <p>
              Bisect is the one place an agent is strictly better than a human: fifteen rounds of a
              mechanical decision, and humans get bored at round four. Scope the tools tightly so an
              unattended run cannot wander.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={BISECT}
            caption="Composed from documented --allowedTools syntax; the docs do not print this recipe verbatim. Test it on a known-bad range before you trust it during an incident. Note the explicit 'do not edit any file' — bisect leaves your tree on arbitrary old commits, and an edit made mid-bisect is very hard to recover."
          />

          <SubHeading id="logs">Keep the logs out of the main context</SubHeading>
          <Prose>
            <p>
              Two documented mechanisms, and they compose. Delegation: a subagent reads the noise in
              its own window and returns a summary, so verbose output never enters yours. And a{" "}
              <code>PreToolUse</code> hook that rewrites the command before it runs.
            </p>
          </Prose>

          <CodeBlock lang="json" code={LOG_FILTER_SETTINGS} filename=".claude/settings.json" />
          <CodeBlock
            lang="bash"
            code={LOG_FILTER_SCRIPT}
            filename="~/.claude/hooks/filter-logs.sh"
            caption="Verify it with /hooks, or run claude --debug and watch for 'modified tool input keys: [command]'. The same PreToolUse + updatedInput shape is the documented pattern for filtering test output."
          />

          <Callout variant="warn" title="A filter that hides the clue is worse than no filter">
            <p>
              This hook only forwards lines matching <code>ERROR|FATAL|Traceback|panic:</code>. Plenty
              of real root causes announce themselves at WARN, or in a line with no level at all, or
              five hundred lines before the error in a config dump. When an investigation stalls with
              &ldquo;the logs show nothing,&rdquo; disable the filter and look yourself before you
              conclude anything. Filtering is a context-budget tool, not a diagnostic tool.
            </p>
          </Callout>

          <SubHeading id="sentry">Sentry MCP</SubHeading>
          <CodeBlock lang="bash" code={SENTRY_MCP} caption="After adding the server, run /mcp inside a session to complete the OAuth flow. claude mcp list will show '! Needs authentication' until you do." />

          <PromptBox label="Documented Sentry prompts">
            <p>What are the most common errors in the last 24 hours?</p>
            <p>Show me the stack trace for error ID abc123</p>
            <p>Which deployment introduced these new errors?</p>
          </PromptBox>

          <Callout variant="note" title="Prefer the CLI when one exists">
            <p>
              The costs page is explicit:{" "}
              <em>
                &ldquo;Prefer CLI tools when available: <code>gh</code>, <code>aws</code>,{" "}
                <code>gcloud</code>, and <code>sentry-cli</code> are still more context-efficient
                than MCP servers because they don&rsquo;t add any per-tool listing.&rdquo;
              </em>{" "}
              An MCP server costs its whole schema every turn, incident or not. If your team already
              has <code>sentry-cli</code> on every laptop, a four-line skill that shells out to it is
              cheaper. Reach for MCP when the structured tool genuinely beats parsing text, or when
              you want the access audited centrally.
            </p>
          </Callout>

          <Prose>
            <p>
              For a long-running incident, a plugin can also ship a{" "}
              <code>monitors/monitors.json</code> declaring a <code>tail -F</code> on your error log.
              Each stdout line is delivered to Claude as a notification during the session, so the
              agent reacts to new errors instead of you pasting them. Point it at something already
              filtered — a monitor on a raw production log is a context-window fire hose.
            </p>
          </Prose>
        </Section>

        {/* ------------------------------------------------------------------ */}
        <Section id="oncall" title="On-call: different constraints, same loop">
          <Prose>
            <p>
              Incident response is debugging with three constraints bolted on: the system is
              production, you are being timed, and half the useful diagnostic commands are also
              destructive. That is exactly where an eager agent does the most damage. The rule that
              survives contact with a real page is{" "}
              <strong>read-only until a human decides otherwise</strong> — the agent&rsquo;s job in
              the first ten minutes is to produce a briefing, not to act, and it is genuinely
              excellent at that. Anthropic&rsquo;s Security Engineering team reports feeding Claude
              Code stack traces and documentation during incidents to trace control flow, taking
              problems that needed 10&ndash;15 minutes of manual code scanning down to roughly five.
            </p>
          </Prose>

          <SubHeading id="runbook-skill">Your runbook is already a skill</SubHeading>
          <Prose>
            <p>
              The same team builds markdown runbooks by having Claude ingest multiple documentation
              sources, then uses those condensed documents as context when debugging real issues.
              That is a skill in everything but the frontmatter — add it and the runbook loads itself
              when relevant, costing one line of description until then. Set{" "}
              <code>disable-model-invocation: true</code> on anything with side effects, so you type{" "}
              <code>/payments-incident</code> deliberately rather than having Claude decide
              mid-session that now feels like a good time.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={RUNBOOK_SKILL}
            filename=".claude/skills/payments-incident/SKILL.md"
            tone="good"
            caption="Note the last section. Writing the human-approval boundary into the runbook itself is more durable than remembering it at 3am."
          />

          <Callout variant="danger" title="Do not point a write-capable agent at production">
            <p>
              An agent with production credentials and an instruction to &ldquo;fix the outage&rdquo;
              will eventually restart a service, scale a deployment, or roll back a migration on the
              strength of a hypothesis it formed ninety seconds ago and never tested. It will do it
              confidently, and in less time than you need to read the permission prompt.
            </p>
            <p>
              Concretely: no <code>bypassPermissions</code> in an incident session, deny{" "}
              <code>kubectl</code> and cloud CLIs against production contexts, and run triage through
              the read-only subagent rather than the main thread — a separate agent has separate tool
              grants, which is the whole point of using one here. If the only way to test a
              hypothesis is to mutate production state, that is a human decision with a human name on
              it.
            </p>
          </Callout>

          <SubHeading id="screenshots">Screenshots are evidence too</SubHeading>
          <Prose>
            <p>
              Attach an image by dragging it in, pressing <code>Ctrl+V</code> (on macOS,{" "}
              <code>Cmd+V</code> also works in iTerm2), or just giving a path:{" "}
              <code>Analyze this image: /path/to/error.png</code>. This is not a toy feature. When
              Anthropic&rsquo;s Data Infrastructure team had Kubernetes clusters that stopped
              scheduling pods, they fed dashboard screenshots into Claude Code, which walked them
              through Google Cloud&rsquo;s UI menu by menu until they found a warning indicating pod
              IP address exhaustion, then gave the exact commands to create a new IP pool and add it
              to the cluster.
            </p>
          </Prose>
        </Section>

        {/* ------------------------------------------------------------------ */}
        <Section id="humans" title="Where a human has to look">
          <Prose>
            <p>
              You cannot review everything, so review the places where a wrong answer is both likely
              and expensive. There are five.
            </p>
          </Prose>

          <Checklist
            title="Non-delegable checkpoints"
            items={[
              <>
                <strong>The hypothesis list, before any edit.</strong> Thirty seconds. If none of the
                three match your intuition about the system, your reproduction is probably wrong and
                everything downstream is wasted.
              </>,
              <>
                <strong>The diff, specifically for suppression.</strong> Bare <code>except: pass</code>,
                new <code>@ts-ignore</code>, widened types, <code>?.</code> on the failing line,
                retries around a timeout, loosened assertions. Each makes a test pass without changing
                what the program does wrong.
              </>,
              <>
                <strong>The test, not just its result.</strong> A regression test that passes on the
                broken code is worse than no test — common when the test is written after the fix.
              </>,
              <>
                <strong>Anything proposed against production.</strong> Read the command, not the
                explanation of the command.
              </>,
              <>
                <strong>The generalization list.</strong> When Claude reports three other instances of
                the same mistake, decide the scope yourself. Fixing all three in the incident PR is
                usually wrong.
              </>,
            ]}
          />
        </Section>

        {/* ------------------------------------------------------------------ */}
        <Section id="failures" title="How this fails">
          <SubHeading>Symptom chasing</SubHeading>
          <Prose>
            <p>
              The headline failure, and the only one that is the model&rsquo;s rather than yours. The
              agent edits until the error stops printing, then declares victory, and everything it
              reports is technically true: the test passes, the build is green, the exception is
              gone. Nothing in the loop can detect that the cause is untouched, because green is the
              only signal it has. Prevention is the gate above plus one habit — make it show you the
              test failing <em>before</em> the fix. A test that has never failed proves nothing, and
              producing a deterministic failure is what forces the model to understand the mechanism.
            </p>
          </Prose>

          <SubHeading>Three context failures with the same cure</SubHeading>
          <Prose>
            <ul>
              <li>
                <strong>The kitchen sink session.</strong> You investigate the checkout bug, get
                distracted by a lint error, come back. Half the window is now irrelevant evidence.{" "}
                <code>/clear</code> between unrelated investigations, even in the same file.
              </li>
              <li>
                <strong>Correcting over and over.</strong> Three rounds of &ldquo;no, try
                again&rdquo; and your window is mostly failed approaches. The documented rule is
                worth taking literally: after two failed corrections, <code>/clear</code> and write a
                better initial prompt. You know more now than you did at the start — spend it on the
                opening prompt, not the fourth correction.
              </li>
              <li>
                <strong>Infinite exploration.</strong> &ldquo;Investigate why the service is
                slow&rdquo; is a request to read the entire repository. Narrow it (&ldquo;p99 on{" "}
                <code>/checkout</code> doubled Tuesday; start with what deployed that day&rdquo;) or
                hand it to a subagent so the wandering happens in a window you do not pay for.
              </li>
            </ul>
          </Prose>

          <Callout variant="warn" title="It will not always work, and that is normal">
            <p>
              Anthropic&rsquo;s own RL Engineering team describes debugging with Claude Code as
              having <em>mixed results</em> — sometimes it identifies the issue immediately and adds
              relevant tests, other times it struggles, but overall it provides value when it works.
              The right posture is a fast first attempt with a low sunk cost, not a commitment to see
              the session through. If you are still relitigating hypothesis two twenty minutes in,
              stop and read the code yourself.
            </p>
          </Callout>

          <Callout variant="class" title="Teaching note">
            <p>
              Run this live on a bug you have already solved, and deliberately give the bad prompt
              first (&ldquo;this test is failing, fix it&rdquo;). Let the class watch it produce a
              plausible patch that suppresses rather than fixes. Then <code>/clear</code>, run the
              hypothesis prompt, and watch it find the real cause. The contrast lands harder than any
              slide, and it takes about six minutes.
            </p>
          </Callout>

          <Callout variant="note" title="/debug is not what its name suggests">
            <p>
              <code>/debug</code> is a bundled skill for enabling debug logging and troubleshooting
              Claude Code itself — not &ldquo;debug my program.&rdquo; Same family:{" "}
              <code>/doctor</code> runs a setup checkup and <code>/bug</code> files a Claude Code bug
              with session context. Useful, just not what you reach for when checkout is on fire. For
              that, the loop above is the whole product.
            </p>
          </Callout>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            The deliverable is an explanation, not a green test. Insert a gate: no edits until a
            ranked, falsifiable hypothesis exists.
          </>,
          <>
            &ldquo;What are three possible causes, ranked, and what evidence would distinguish
            them?&rdquo; is the single highest-leverage prompt on this page.
          </>,
          <>
            Letting Claude run the failing command itself beats every prompting trick. Allowlist your
            repro commands in <code>.claude/settings.json</code> and pipe artifacts through stdin
            rather than pasting them.
          </>,
          <>
            On-call means read-only until a human decides otherwise. Use a subagent with{" "}
            <code>disallowedTools: Write, Edit</code> so the constraint is structural, not a promise.
          </>,
          <>
            Your existing runbook becomes a skill with four lines of frontmatter, and{" "}
            <code>disable-model-invocation: true</code> keeps side effects on a human trigger. After
            two failed corrections, <code>/clear</code> and rewrite the opening prompt — see{" "}
            <Link href="/foundations/context">Context engineering</Link> for why arguing with a
            polluted window never recovers.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Common workflows",
            href: "https://code.claude.com/docs/en/common-workflows",
            note: "the basic debugging loop, the reproduce/intermittent guidance, and the three ways to attach a screenshot",
          },
          {
            title: "Claude Code docs — Best practices",
            href: "https://code.claude.com/docs/en/best-practices",
            note: "the before/after prompt table, the anti-pattern list, and the 'you become the verification loop' framing",
          },
          {
            title: "Claude Code docs — Manage costs",
            href: "https://code.claude.com/docs/en/costs",
            note: "the PreToolUse output-filtering hook, the 10,000-line-log example, and the prefer-CLI-over-MCP guidance",
          },
          {
            title: "Claude Code docs — Subagents",
            href: "https://code.claude.com/docs/en/sub-agents",
            note: "every frontmatter field used in the triage agent, plus the background tool filter",
          },
          {
            title: "Claude Code docs — MCP",
            href: "https://code.claude.com/docs/en/mcp",
            note: "claude mcp add --transport http, the Sentry prompts, and authentication via /mcp",
          },
          {
            title: "Claude Code docs — Permissions",
            href: "https://code.claude.com/docs/en/permissions",
            note: "rule syntax, the compound-command split, and the limits of deny rules",
          },
          {
            title: "Claude Code docs — Hooks",
            href: "https://code.claude.com/docs/en/hooks",
            note: "PreToolUse hookSpecificOutput, permissionDecision and updatedInput",
          },
          {
            title: "Claude Code docs — Headless mode",
            href: "https://code.claude.com/docs/en/headless",
            note: "claude -p, --allowedTools syntax, piping stdin and output formats",
          },
          {
            title: "Claude Code docs — Plugins",
            href: "https://code.claude.com/docs/en/plugins",
            note: "monitors/monitors.json and how monitor output reaches a session",
          },
          {
            title: "Claude Code docs — Checkpointing",
            href: "https://code.claude.com/docs/en/checkpointing",
            note: "Esc Esc / /rewind, and what checkpoints do not cover",
          },
          {
            title: "Anthropic — How Anthropic teams use Claude Code",
            href: "https://claude.com/blog/how-anthropic-teams-use-claude-code",
            note: "the Kubernetes screenshot incident, Security Engineering's stack-trace workflow and runbooks, and RL Engineering's mixed results",
          },
          {
            title: "getsentry/plugin-claude",
            href: "https://github.com/getsentry/plugin-claude",
            note: "a vendor pairing a thin MCP server with thick debugging skills — a good reference shape",
          },
        ]}
      />

      <PageNav href="/use-cases/debugging" />
    </>
  );
}
