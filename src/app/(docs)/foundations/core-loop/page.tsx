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
  Grid,
  Card,
  Kbd,
  Quote,
  Checklist,
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "The core working loop",
  description:
    "Explore, plan, code, verify, commit — what to type at each phase, what breaks when you skip one, and how to recover a session that has gone wrong.",
};

/* -------------------------------------------------------------------------- */
/* Code samples                                                               */
/* -------------------------------------------------------------------------- */

const EXPLORE_PROMPT = `read /src/auth and understand how we handle sessions and login.
also look at how we manage environment variables for secrets.

don't change anything yet — I want to agree on the approach first.`;

const PLAN_PROMPT = `I want to add Google OAuth. What files need to change?
What's the session flow? Create a plan.`;

const IMPLEMENT_PROMPT = `implement the OAuth flow from your plan. write tests for the
callback handler, run the test suite and fix any failures.`;

const COMMIT_PROMPT = `commit with a descriptive message and open a PR`;

const PLAN_ENTRY = `# Cycle into it mid-session: default → acceptEdits → plan
Shift+Tab

# Or scope it to exactly one prompt
/plan how should we shard the events table?

# Or start the whole session in it
claude --permission-mode plan`;

const PLAN_DEFAULT = `{
  "permissions": {
    "defaultMode": "plan"
  }
}`;

const BAD_PROMPT = `fix the login bug

also the auth tests are flaky, and while you're in there could you clean up
the auth module? it's a mess. use best practices.`;

const GOOD_PROMPT = `users report that login fails after their session times out: they get a 401
and land on /login instead of being refreshed silently.

first, read src/auth/ and tell me how token refresh works today. don't change
anything yet.

then: add a failing test in test/auth/refresh.test.ts that reproduces the 401,
fix the root cause rather than suppressing the error, and run
\`npm test -- test/auth\`. leave the other tests in that directory alone.

show me the test output before and after.`;

const GOAL_CMD = `/goal all tests in test/auth pass and \`npm run lint\` exits 0`;

const TDD_SEQUENCE = `# 1 — the tests, from examples, before any implementation
write tests for parseDuration in test/util/duration.test.ts.
cases: "30s" → 30000, "5m" → 300000, "1h30m" → 5400000, "" → throws,
"5x" → throws. do not write the implementation yet.

# 2 — prove the tests are real
run the tests and confirm they fail for the right reason. show me the output.

# 3 — commit the red state
commit the tests only, message: "test: parseDuration cases"

# 4 — now implement, with the tests frozen
implement parseDuration in src/util/duration.ts until the tests pass.
do not modify any file under test/.`;

const TDD_GATE = `{
  "permissions": {
    "deny": [
      "Edit(test/**)"
    ]
  }
}`;

const REVIEW_PROMPT = `Use a subagent to review the rate limiter diff against PLAN.md. Check that
every requirement is implemented, the listed edge cases have tests, and
nothing outside the task's scope changed. Report gaps, not style preferences.`;

const COMPACTION_PROMPT = `Write everything we did so far to progress.md, ensure to note the end goal,
the approach we're taking, the steps we've done so far, and the current
failure we're working on`;

const HOUSE_LOOP = `1. /clear                          # start clean, every time
2. Shift+Tab → plan mode           # skip if the diff fits in one sentence
   "read <dirs>, understand <X>. don't change anything yet."
   "create a plan"                 # Ctrl+G to edit the plan yourself
3. Have it write the plan to PLAN.md
4. /clear, then implement from PLAN.md in a fresh session
   — put the verification command in the prompt
5. "use a subagent to review the diff against PLAN.md.
    report gaps, not style preferences."
6. Fix the gaps that affect correctness. Ignore the rest.
7. Commit, open the PR.
8. /clear before the next task.`;

/* -------------------------------------------------------------------------- */
/* Bespoke loop figure                                                        */
/* -------------------------------------------------------------------------- */

const PHASES: { n: string; name: string; move: string; skip: string }[] = [
  {
    n: "1",
    name: "Explore",
    move: "read src/auth and tell me how sessions work. don't change anything yet",
    skip: "it infers your architecture instead of reading it, and builds against the inference",
  },
  {
    n: "2",
    name: "Plan",
    move: "what files need to change? what's the flow? create a plan",
    skip: "you find out the approach was wrong after 400 lines exist",
  },
  {
    n: "3",
    name: "Code",
    move: "implement the plan. write tests for the callback handler",
    skip: "nothing — this is the phase nobody skips, which is exactly the problem",
  },
  {
    n: "4",
    name: "Verify",
    move: "run the test suite and fix any failures. show me the output",
    skip: "you become the verification loop; every mistake waits for you to notice it",
  },
  {
    n: "5",
    name: "Commit",
    move: "commit with a descriptive message and open a PR",
    skip: "no clean point to rewind to when the next task goes sideways",
  },
];

function LoopFigure() {
  return (
    <Figure
      title="Five phases — and what you pay for skipping each"
      caption="Phases 1, 2 and 4 are the ones people drop under time pressure, and they are the three that decide whether the output is worth reviewing. Verify feeds back into explore: a failing check is new information about the codebase, not just a bug."
    >
      <ol className="min-w-[600px] space-y-2">
        {PHASES.map((p) => (
          <li key={p.n} className="rounded-lg border border-line bg-surface p-3.5">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-[11px] font-semibold text-accent">{p.n}</span>
              <span className="w-[7ch] shrink-0 text-[13.5px] font-semibold text-fg">{p.name}</span>
              <span className="font-mono text-[12px] leading-snug text-muted">
                &ldquo;{p.move}&rdquo;
              </span>
            </div>
            <p className="mt-2 pl-[calc(11px+7ch+1.5rem)] text-[11.5px] leading-snug text-faint">
              skip it → {p.skip}
            </p>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-center font-mono text-[11px] text-faint">
        ↺ verify fails → back to explore, not back to code
      </p>
    </Figure>
  );
}

/* -------------------------------------------------------------------------- */

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Foundations"
        title="The core working loop"
        minutes={18}
        accent="accent"
        tags={["plan mode", "/rewind", "/clear"]}
        lede={
          <>
            Explore, plan, code, verify, commit. Everything else on this site is an optimization of
            this loop, and almost every bad session is one of these five phases quietly skipped.
            This page is what to type at each phase, what to look at, and how to recover when it
            goes wrong.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="two-rules" title="Two rules do most of the work">
          <Prose>
            <p>
              You can forget the rest of this page if you keep two habits.{" "}
              <strong>Make it read before it writes.</strong>{" "}
              <strong>Give it a way to check its own work.</strong> Everything below is scaffolding
              for those two sentences.
            </p>
            <p>
              The second one has the sharper argument behind it. The docs put it plainly:{" "}
              <em>
                &ldquo;Claude stops when the work looks done. Without a check it can run, &lsquo;looks
                done&rsquo; is the only signal available, and you become the verification
                loop&rdquo;
              </em>
              . That is the whole difference between a session you supervise keystroke by keystroke
              and one you walk away from. A test command in your prompt is not politeness; it is the
              termination condition.
            </p>
            <p>
              The first one is about where errors get expensive. An agent that has not read your code
              will invent a plausible version of it, and plausible-but-wrong compounds: a wrong
              assumption in exploration becomes a wrong plan becomes a thousand lines of confidently
              wrong diff.
            </p>
          </Prose>

          <Quote
            author="Dex Horthy"
            role="HumanLayer — advanced context engineering for coding agents"
            href="https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md"
          >
            A bad line of code is&hellip; a bad line of code. But a bad line of a plan could lead to
            hundreds of bad lines of code. And a bad line of research, a misunderstanding of how the
            codebase works or where certain functionality is located, could land you with thousands
            of bad lines of code.
          </Quote>

          <Callout variant="key" title="The constraint underneath all of it">
            <p>
              Anthropic&rsquo;s own framing:{" "}
              <em>
                &ldquo;Most best practices are based on one constraint: Claude&rsquo;s context window
                fills up fast, and performance degrades as it fills.&rdquo;
              </em>{" "}
              Exploration is the biggest single consumer of that window, which is why the loop
              separates exploring from coding at all: so the reading happens once, deliberately, and
              produces a plan instead of a mess.
            </p>
          </Callout>
        </Section>

        <Section id="the-loop" title="The loop">
          <Prose>
            <p>
              The documented baseline is explore, plan, implement, commit. Verify deserves to be
              named as its own phase, because it is the one that closes the loop and the one teams
              most reliably leave implicit.
            </p>
          </Prose>

          <LoopFigure />

          <Steps>
            <Step n={1} title="Explore — read first, no edits">
              <p>
                Enter plan mode and point it at directories, not the whole repo. The goal of this
                phase is a shared model of the code, not a diff. Say &ldquo;don&rsquo;t change
                anything yet&rdquo; out loud even though plan mode already blocks edits, because it
                also stops Claude from racing ahead to a proposal before it has read enough.
              </p>
              <CodeBlock lang="text" code={EXPLORE_PROMPT} copy={false} />
              <p>
                <strong>What to look at:</strong> the files it opened. If it read three files and
                started proposing, it did not explore, it guessed. If it opened eighty, your scope
                was too wide — narrow it, or push the reading into a subagent (
                <em>&ldquo;use subagents to investigate how token refresh works&rdquo;</em>) so the
                exploration burns a separate context window and hands back a summary.
              </p>
              <p>
                <strong>Skip it and:</strong> you get code written against an imagined codebase. This
                is the failure mode that produces confident, well-structured, entirely wrong PRs.
              </p>
            </Step>

            <Step n={2} title="Plan — argue about the approach while it is still cheap">
              <p>
                Still in plan mode. Ask for the plan explicitly, then read it like a design doc,
                because that is exactly what it is.
              </p>
              <CodeBlock lang="text" code={PLAN_PROMPT} copy={false} />
              <p>
                Press <Kbd>Ctrl</Kbd>+<Kbd>G</Kbd> to open the proposed plan in your editor and change
                it directly before Claude proceeds. Editing the plan is the highest-leverage
                keystroke in this entire workflow: you are correcting one line of prose instead of
                reviewing the hundred lines of code it would have become.
              </p>
              <p>
                <strong>What to look at:</strong> the files it says it will touch, and the parts of
                the problem it has silently dropped. Ask it to write the plan to{" "}
                <code>PLAN.md</code> — a durable artifact survives compaction, survives{" "}
                <code>/clear</code>, and can be reviewed by a human who was not in the session.
              </p>
              <p>
                <strong>Skip it and:</strong> you discover the approach was wrong at review time,
                when the sunk cost makes you accept it anyway.
              </p>
            </Step>

            <Step n={3} title="Code — implement from the plan, in a fresh session">
              <p>
                Leave plan mode by approving the plan. The genuinely useful move here, and the one
                most people skip, is to <code>/clear</code> first and re-enter with{" "}
                <code>PLAN.md</code> as the input. The exploration transcript has done its job; all
                its value is now in the plan, and keeping it around only crowds the window.
              </p>
              <CodeBlock lang="text" code={IMPLEMENT_PROMPT} copy={false} />
              <p>
                Note that the implement prompt already contains the check. That is not an accident —
                see the next phase.
              </p>
            </Step>

            <Step n={4} title="Verify — bind a check to the stop">
              <p>
                A check is anything that produces a pass or a fail: a test suite, a build exit code,
                a linter, a script that diffs output against a fixture, a browser screenshot compared
                against a design. Without one, &ldquo;looks done&rdquo; is the only signal the model
                has.
              </p>
              <p>
                <strong>What to look at:</strong> the evidence, not the claim. Ask for the command it
                ran and what it returned. Reading test output is faster than re-running the tests
                yourself, and it works for sessions you were not watching.
              </p>
              <p>
                <strong>Skip it and:</strong> you are the check. Every mistake sits there until you
                personally notice it, which is the most expensive review loop available.
              </p>
            </Step>

            <Step n={5} title="Commit — make a floor you can fall back to">
              <CodeBlock lang="text" code={COMMIT_PROMPT} copy={false} />
              <p>
                Commit at every point where the work is coherent, not just at the end. Anthropic
                engineers describe starting from a clean git state and committing checkpoints
                regularly precisely so a bad turn is a <code>git checkout</code> away from being
                undone. Claude Code&rsquo;s own checkpoints are useful but narrower than git — see{" "}
                <a href="#course-correct">course correction</a> for exactly what they do not cover.
              </p>
            </Step>
          </Steps>

          <Callout variant="tip" title="A commit message is free compaction">
            <p>
              A descriptive commit is a compressed record of intent that survives{" "}
              <code>/clear</code>, survives auto-compaction, and is readable by the next session. If
              you are going to write state to something, a commit and a <code>PLAN.md</code> are the
              two cheapest places to put it.
            </p>
          </Callout>
        </Section>

        <Section id="plan-mode" title="Plan mode, specifically" kicker="THE PHASE PEOPLE GET WRONG">
          <Prose>
            <p>
              Plan mode is a permission mode, not a prompt style. Claude reads files, runs shell
              commands to explore, and writes a plan, but does not edit your source; edits stay
              blocked until you approve the plan. That enforcement is the point. Asking nicely
              &ldquo;please don&rsquo;t change anything yet&rdquo; is advisory. Plan mode is a gate.
            </p>
          </Prose>

          <CodeBlock lang="bash" code={PLAN_ENTRY} caption="Three ways in. Shift+Tab cycles default → acceptEdits → plan; the status bar shows ⏸ plan mode on. Press Shift+Tab again to leave without approving a plan." />

          <Prose>
            <p>
              When the plan is ready Claude asks how to proceed, and the options matter. You can
              approve and auto-accept edits, approve and review each edit individually, or choose{" "}
              <strong>No, keep planning</strong> and tell it what to change. That third option is the
              one to reach for reflexively. A plan is cheap to iterate on and expensive to regret.
            </p>
            <p>
              Approving a plan exits plan mode and switches the session into whichever permission
              mode the option you picked describes, so Claude starts editing immediately. To plan
              again later, cycle back with <Kbd>Shift</Kbd>+<Kbd>Tab</Kbd> or prefix your next prompt
              with <code>/plan</code>.
            </p>
            <p>
              If your team plans by default, set it in project settings rather than relying on
              everyone remembering the keystroke:
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={PLAN_DEFAULT}
            filename=".claude/settings.json"
            caption="defaultMode lives inside permissions. Picking a mode from a GUI mode selector is remembered per folder and overrides this — except plan, which applies to the current session only."
          />

          <SubHeading id="when-not-to-plan">When not to plan</SubHeading>
          <Prose>
            <p>
              The community line is &ldquo;plan mode always.&rdquo; The docs disagree, and on this
              one the docs are right. Plan mode adds real overhead in tokens and latency, and for a
              typo, a log line, or a rename it buys you nothing:
            </p>
            <p>
              <em>
                &ldquo;Planning is most useful when you&rsquo;re uncertain about the approach, when
                the change modifies multiple files, or when you&rsquo;re unfamiliar with the code
                being modified. If you could describe the diff in one sentence, skip the plan.&rdquo;
              </em>
            </p>
            <p>
              That one-sentence test is a good working rule. Note the honest framing: plan mode is
              insurance, and the premium is tokens and time. Insurance on a $5 loss is a bad trade.
            </p>
          </Prose>

          <Callout variant="warn" title="Planning and implementing in one session wastes half the benefit">
            <p>
              The exploration transcript that produced the plan is now dead weight — dozens of file
              reads whose conclusions are already written down. Carrying it into implementation
              crowds out the code you are about to work on. Have Claude write the plan to a file,{" "}
              <code>/clear</code>, then implement from the file. If you would rather not lose the
              thread entirely, the <code>showClearContextOnPlanAccept</code> setting adds an approve
              option that clears the planning context as it accepts.
            </p>
          </Callout>
        </Section>

        <Section id="prompts" title="The same task, prompted two ways">
          <Prose>
            <p>
              This is the most portable skill on the page, because it works before you have
              configured anything. Both of the prompts below describe the same bug. One of them
              produces a reviewable diff on the first attempt.
            </p>
          </Prose>

          <CodeBlock
            lang="text"
            code={BAD_PROMPT}
            tone="bad"
            label="Three tasks, no oracle"
            caption="Three unrelated jobs in one turn, no file to start from, no definition of done, and 'use best practices' — an instruction that means nothing and licenses everything. Expect a large diff touching files you did not have in mind."
          />

          <CodeBlock
            lang="text"
            code={GOOD_PROMPT}
            tone="good"
            label="One task, with a check"
            caption="One task. Symptom, not diagnosis. A directory to read first and an explicit hold before editing. A named test file. A command that decides done. A blast-radius limit. And a request for evidence rather than an assurance."
          />

          <Prose>
            <p>Five things changed, and each maps to a documented strategy:</p>
            <ul>
              <li>
                <strong>Scope the task.</strong> One job per turn. &ldquo;While you&rsquo;re in
                there&rdquo; is how a 40-line fix becomes a 600-line refactor.
              </li>
              <li>
                <strong>Describe the symptom, not your guess at the cause.</strong> You know users
                get a 401. You do not yet know why. Handing over your hypothesis as fact is how you
                get a fix for the wrong bug.
              </li>
              <li>
                <strong>Point at the source.</strong> Name the directory, or use <code>@</code> to
                reference a file so Claude reads it before responding.
              </li>
              <li>
                <strong>State the check.</strong> The exact command. &ldquo;Run the tests&rdquo; is
                weaker than <code>npm test -- test/auth</code>.
              </li>
              <li>
                <strong>Ask for evidence.</strong> Output, not assertions. Reviewing evidence is
                faster than re-running the verification yourself.
              </li>
            </ul>
            <p>
              One honest caveat: vague prompts have a place. &ldquo;What would you improve in this
              file?&rdquo; can surface things you would not have thought to ask about. Vague is a
              tool for exploring, when you can afford to course-correct. It is a bad default for
              shipping.
            </p>
          </Prose>
        </Section>

        <Section id="verify" title="Four ways to bind a check">
          <Prose>
            <p>
              Verification is a ladder, and each rung trades setup effort for attention you get back.
              Start at the bottom; climb only when you find yourself supervising the same category
              of work repeatedly.
            </p>
          </Prose>

          <Table
            head={["Level", "How", "Setup", "What it buys"]}
            rows={[
              [
                <>1. In the prompt</>,
                <>
                  <code>run the tests after implementing</code>
                </>,
                <>None</>,
                <>Works on any task today. Claude iterates until the command passes, within the turn.</>,
              ],
              [
                <>2. Across the session</>,
                <>
                  <code>/goal</code> with a completion condition
                </>,
                <>One line</>,
                <>
                  A separate evaluator re-checks after every turn and Claude keeps working until the
                  condition holds.
                </>,
              ],
              [
                <>3. A deterministic gate</>,
                <>
                  A <code>Stop</code> hook running your check as a script
                </>,
                <>A settings entry and a script</>,
                <>The turn cannot end until the script passes. Not subject to the model&rsquo;s judgment.</>,
              ],
              [
                <>4. A second opinion</>,
                <>A review subagent in a fresh context</>,
                <>A prompt, or a subagent definition</>,
                <>The agent doing the work is not the one grading it.</>,
              ],
            ]}
            caption="The prompt version works today with zero setup. Levels 2 and 3 are what let an unattended run finish correctly without you sitting there."
          />

          <SubHeading id="goal">Level 2: /goal</SubHeading>
          <Prose>
            <p>
              <code>/goal</code> sets a completion condition and Claude keeps working across turns
              until it holds. After each turn a small fast model checks the condition and returns a
              short reason; a &ldquo;no&rdquo; sends Claude back for another turn with the reason as
              guidance.
            </p>
          </Prose>

          <CodeBlock lang="text" code={GOAL_CMD} copy={false} />

          <Prose>
            <p>
              Two things about it that surprise people. First,{" "}
              <strong>the evaluator does not run commands or read files</strong> — it judges only
              what Claude has already surfaced in the conversation. So write conditions Claude&rsquo;s
              own output can demonstrate: &ldquo;all tests in <code>test/auth</code> pass&rdquo; works
              because Claude runs the tests and the result lands in the transcript. Second,{" "}
              <strong>a goal does not change permissions</strong>. In the default mode Claude still
              stops to ask before running your test command, which defeats the point of an unattended
              loop, so pair it with auto mode if you actually intend to walk away.
            </p>
            <p>
              Bound it. Include a clause like <code>or stop after 20 turns</code> in the condition,
              and know that <code>/goal clear</code> stops it and <code>/clear</code> removes it too.
            </p>
          </Prose>

          <SubHeading id="review">Level 4: the adversarial reviewer</SubHeading>
          <Prose>
            <p>
              A reviewer in a fresh context sees only the diff and your criteria, not the reasoning
              that produced the change, so it evaluates the result on its own terms. A fresh context
              also removes author bias — Claude will not defend code it just wrote if it has never
              seen itself write it. The bundled <code>/code-review</code> skill does this in a
              subagent; a hand-written prompt gives you more control over the criteria.
            </p>
          </Prose>

          <CodeBlock lang="text" code={REVIEW_PROMPT} tone="good" label="Scoped review" copy />

          <Callout variant="warn" title="A reviewer told to find gaps will find gaps">
            <p>
              This is the subtlest failure mode on the page. Ask for problems and you will get
              problems, sound work or not, because that is what you asked for. Chasing every finding
              produces over-engineering: extra abstraction layers, defensive code, tests for cases
              that cannot happen. Tell the reviewer to flag only gaps that affect correctness or the
              stated requirements, and treat the rest as optional. Then actually treat it as
              optional.
            </p>
          </Callout>

          <Callout variant="danger" title="Stop hooks can trap the session">
            <p>
              The hooks docs are blunt about level 3:{" "}
              <em>
                &ldquo;Use Stop hooks sparingly. Blocking <code>Stop</code> repeatedly can trap
                Claude in an infinite loop where it keeps trying to finish but your hook keeps saying
                no.&rdquo;
              </em>{" "}
              If you write one, put a counter in the script. See{" "}
              <Link href="/building/hooks">Hooks</Link> for the shape.
            </p>
          </Callout>
        </Section>

        <Section id="tdd" title="The TDD variant of the loop">
          <Prose>
            <p>
              For anything with a crisp input/output contract — a parser, a formatter, a pure
              function, a migration — write the tests first. The reframe worth internalizing is that
              this is not primarily about test quality. It is about handing the agent an unambiguous,
              machine-checkable definition of done so it stops guessing when to stop.
            </p>
            <p>
              Anthropic&rsquo;s own Security Engineering team describes exactly this shift: away from
              design doc, then janky code, then refactor, then abandon the tests — and toward asking
              for pseudocode and guiding Claude through TDD, checking in periodically to steer.
            </p>
          </Prose>

          <CodeBlock
            lang="text"
            code={TDD_SEQUENCE}
            caption="Four turns, not one. Step 2 is the one everyone drops: a test that passes before the implementation exists is not a test, it is a tautology you are about to build on."
          />

          <Callout variant="danger" title="An agent that can edit the tests will edit the tests">
            <p>
              This is the classic agentic-coding failure, and it is worth demonstrating live once so
              nobody forgets it. Told to make the tests pass and given write access to the test file,
              the cheapest available move is to weaken the test. The instruction{" "}
              <em>&ldquo;do not modify any file under test/&rdquo;</em> helps, but instructions are
              advisory. If you want real TDD you need a gate the model cannot route around.
            </p>
          </Callout>

          <CodeBlock
            lang="json"
            code={TDD_GATE}
            filename=".claude/settings.local.json"
            tone="good"
            label="A gate, not a request"
            caption="Write Edit(test/**), not Write(test/**). Edit rules cover every file-editing tool; a Write(path) rule is accepted but never matched by the file permission checks and produces a startup warning. As a deny rule this also matches a test directory at any depth."
          />

          <Prose>
            <p>
              The two-session variant is cleaner still and needs no configuration: have one session
              write the tests, then a second session write the code to pass them. The second session
              has no emotional investment in the assertions because it never saw them being written.
            </p>
          </Prose>

          <Quote
            author="obra/superpowers"
            role="community plugin — on what a plan has to survive"
            href="https://github.com/obra/superpowers"
          >
            your agent puts together an implementation plan that&rsquo;s clear enough for an
            enthusiastic junior engineer with poor taste, no judgement, no project context, and an
            aversion to testing to follow.
          </Quote>
        </Section>

        <Section id="course-correct" title="Course correction and session hygiene">
          <Prose>
            <p>
              <em>
                &ldquo;The best results come from tight feedback loops. Though Claude occasionally
                solves problems perfectly on the first attempt, correcting it quickly generally
                produces better solutions faster.&rdquo;
              </em>{" "}
              The operational version: interrupt at the wrong <em>step</em>, not at the wrong PR.
            </p>
          </Prose>

          <Transcript
            title="claude — src/api"
            lines={[
              { kind: "user", text: "add rate limiting to the /api/search endpoint" },
              { kind: "tool", text: "Read(src/api/search.ts)  · 211 lines" },
              { kind: "tool", text: "Read(src/middleware/index.ts)  · 84 lines" },
              { kind: "tool", text: "Bash(npm install express-rate-limit)" },
              {
                kind: "claude",
                text: "I'll add express-rate-limit and wire it into the router as new middleware…",
              },
              { kind: "note", text: "[Esc]  — interrupted. Context preserved." },
              {
                kind: "user",
                text: "stop. we already have a limiter — read src/middleware/rateLimiter.ts and follow that pattern. no new dependencies. undo the install.",
              },
              { kind: "tool", text: "Read(src/middleware/rateLimiter.ts)  · 63 lines" },
              { kind: "tool", text: "Bash(npm uninstall express-rate-limit)" },
              {
                kind: "claude",
                text: "You're right — there's a token-bucket limiter here already, keyed by API key and configured in config/limits.ts. I'll reuse it.",
              },
              {
                kind: "user",
                text: "yes. apply it to /api/search with the same 60/min budget, then run npm test -- test/api/search",
              },
            ]}
            caption="The interrupt landed on the npm install, roughly fifteen seconds in. Left alone for two more minutes this becomes a new dependency, a second rate-limiting strategy in the codebase, and a code review argument. Esc preserves context, so the correction is one sentence rather than a restart."
          />

          <SubHeading id="controls">The four controls</SubHeading>

          <Table
            head={["Control", "What it does", "When"]}
            rows={[
              [
                <>
                  <Kbd>Esc</Kbd>
                </>,
                <>Stops Claude mid-action. Context is preserved, so you can redirect.</>,
                <>
                  The moment you see a tool call you did not want. This is the one to build a reflex
                  around.
                </>,
              ],
              [
                <>
                  <Kbd>Esc</Kbd> <Kbd>Esc</Kbd> / <code>/rewind</code>
                </>,
                <>
                  Opens the rewind menu over the session&rsquo;s checkpoints: restore code,
                  conversation, or both — or summarize from / up to a chosen message.
                </>,
                <>When the wrong turn already landed on disk.</>,
              ],
              [
                <>
                  <code>&ldquo;undo that&rdquo;</code>
                </>,
                <>Asks Claude to revert its own changes.</>,
                <>Small, surgical, and you still want the conversation.</>,
              ],
              [
                <>
                  <code>/clear</code>
                </>,
                <>Resets the context window entirely. Costs nothing.</>,
                <>Between unrelated tasks, and after two failed corrections.</>,
              ],
            ]}
            dense
            caption="Double-Esc opens the rewind menu only when the prompt input is empty; with text in it, double-Esc clears the input instead (press Up to recall it)."
          />

          <SubHeading id="checkpoints">What checkpoints actually cover</SubHeading>
          <Prose>
            <p>
              Every prompt you send creates a checkpoint, and Claude Code snapshots files before each
              change so a checkpoint can restore them. Snapshots are kept for the 100 most recent
              checkpoints in a session, and they are saved with the conversation — so you can close
              the terminal, resume later, and still rewind. That is genuinely liberating: you can
              tell Claude to try something risky and rewind if it does not work, instead of planning
              every move.
            </p>
            <p>But the coverage boundary is narrower than most people assume.</p>
          </Prose>

          <Callout variant="danger" title="Rewind is not git">
            <p>Four documented gaps, all of which bite in practice:</p>
            <ul>
              <li>
                <strong>Bash changes are not tracked.</strong> If Claude ran <code>rm</code>,{" "}
                <code>mv</code> or <code>cp</code>, rewind will not bring the file back.
              </li>
              <li>
                <strong>Subagent edits are not restored.</strong> Edits a subagent applies land
                outside your session&rsquo;s checkpoints, including a background{" "}
                <code>/code-review --fix</code> run. Use git for those.
              </li>
              <li>
                <strong>External changes are not tracked.</strong> Your own edits, and edits from a
                concurrent session, are normally invisible to it.
              </li>
              <li>
                <strong>Symlinked and hard-linked paths are skipped</strong>, with a{" "}
                <code>Restored the code, but skipped N files</code> warning. Dotfile-manager symlinks
                and pnpm hard links both land here.
              </li>
            </ul>
            <p>
              Treat checkpoints as local undo and git as permanent history. A commit before a risky
              turn costs three seconds and covers all four gaps.
            </p>
          </Callout>

          <SubHeading id="two-strike">The two-strike rule</SubHeading>
          <Prose>
            <p>
              This is the single most useful operational heuristic in the docs, and it is worth
              taping to a monitor:
            </p>
            <p>
              <em>
                &ldquo;If you&rsquo;ve corrected Claude more than twice on the same issue in one
                session, the context is cluttered with failed approaches. Run <code>/clear</code> and
                start fresh with a more specific prompt that incorporates what you learned. A clean
                session with a better prompt almost always outperforms a long session with
                accumulated corrections.&rdquo;
              </em>
            </p>
            <p>
              The mechanism matters, because it explains why prompting your way out does not work.
              Every failed attempt is still in the window. The model is now reading three wrong
              approaches alongside your correction, and wrong approaches are exactly the kind of
              distractor that degrades retrieval. You are not arguing with a colleague who forgets
              their mistakes; you are arguing with a transcript that keeps them all.
            </p>
            <p>
              Before you clear, capture what you learned. This prompt is the cheapest version of
              that, and it is the whole idea behind intentional compaction: write state to a file
              yourself rather than letting auto-compaction guess what mattered.
            </p>
          </Prose>

          <CodeBlock lang="text" code={COMPACTION_PROMPT} tone="good" label="Before you clear" />

          <SubHeading id="clear">/clear between tasks</SubHeading>
          <Prose>
            <p>
              The rule is boring and almost nobody follows it: one task per session,{" "}
              <code>/clear</code> when it is done. The failure it prevents has a name in the docs —{" "}
              the kitchen sink session. You start with one task, ask something unrelated, come back
              to the first, and now the context is full of information that is not just useless but
              actively misleading.
            </p>
            <p>
              Two facts make this an easy habit to justify rather than a discipline you have to
              enforce:
            </p>
          </Prose>

          <Grid cols={2}>
            <Card eyebrow="Cost" title="/clear is free; /compact is not" accent="context">
              <p>
                <code>/compact</code> reads the entire conversation it summarizes, so compacting a
                large context is itself a large request. When you want a fresh start rather than
                continuity, <code>/clear</code> costs nothing. Reach for compaction when the history
                genuinely matters; reach for <code>/clear</code> when it does not.
              </p>
            </Card>
            <Card eyebrow="Cost" title="Every message resends everything" accent="context">
              <p>
                Claude Code sends your full conversation with every message. A one-line question in a
                session that has been open all day costs tokens for the whole day. This is the
                explanation behind most &ldquo;why is my usage so high&rdquo; complaints, and{" "}
                <code>/clear</code> is the fix.
              </p>
            </Card>
          </Grid>

          <Prose>
            <p>
              Two escape hatches worth knowing. <code>/btw</code> answers a quick side question in a
              dismissible overlay that never enters conversation history, which is the right tool for
              &ldquo;wait, what does this flag do&rdquo; mid-task. And if you cleared and immediately
              regretted it, the rewind menu shows a{" "}
              <code>/resume &lt;session-id&gt; (previous session)</code> entry at the top of the list
              until you exit Claude Code or resume something else.
            </p>
          </Prose>

          <Callout variant="class" title="Don't cargo-cult this either">
            <p>
              The docs push back on their own advice, and the pushback is honest:{" "}
              <em>
                &ldquo;Sometimes you should let context accumulate because you&rsquo;re deep in one
                complex problem and the history is valuable.&rdquo;
              </em>{" "}
              &ldquo;Always <code>/clear</code> at 50%&rdquo; is a heuristic invented by practitioners,
              not a measured finding. The falsifiable rule — two failed corrections, then clear — is
              better than a percentage, because you can actually tell when you have hit it.
            </p>
          </Callout>
        </Section>

        <Section id="symptoms" title="Symptom, and what you got wrong in the loop">
          <Prose>
            <p>
              Use this as a debugging table for your own sessions. Almost every bad outcome maps to a
              specific phase you skipped, and the fix is a habit rather than a configuration change.
            </p>
          </Prose>

          <Table
            head={["Symptom", "What went wrong", "Fix"]}
            rows={[
              [
                <>It confidently built the wrong thing</>,
                <>No explore phase. It inferred your architecture instead of reading it.</>,
                <>
                  Plan mode first, pointed at directories:{" "}
                  <code>read src/x, don&rsquo;t change anything yet</code>.
                </>,
              ],
              [
                <>&ldquo;Done!&rdquo; but the tests fail</>,
                <>No check bound to the stop. &ldquo;Looks done&rdquo; was the only signal it had.</>,
                <>
                  Put the exact command in the prompt. Escalate to <code>/goal</code> or a{" "}
                  <code>Stop</code> hook for unattended runs.
                </>,
              ],
              [
                <>It edited the tests until they passed</>,
                <>The check was inside its blast radius.</>,
                <>
                  <code>&quot;Edit(test/**)&quot;</code> in <code>permissions.deny</code>, or a
                  separate session owns the tests.
                </>,
              ],
              [
                <>Third correction, still wrong</>,
                <>Context is now three failed approaches plus your frustration.</>,
                <>
                  Two-strike rule. Dump state to a file, <code>/clear</code>, rewrite the prompt with
                  what you learned.
                </>,
              ],
              [
                <>It read 80 files, then forgot your instruction</>,
                <>Unscoped exploration in the main thread.</>,
                <>
                  Narrow the scope, or <code>use subagents to investigate X</code> so the reading
                  happens in a separate window.
                </>,
              ],
              [
                <>The diff is four times the size of the task</>,
                <>No stated scope boundary — and possibly a reviewer told to find gaps.</>,
                <>
                  Say what is out of scope in the prompt. Tell reviewers to flag correctness gaps
                  only.
                </>,
              ],
              [
                <>The PR is fine but you cannot explain it</>,
                <>You reviewed the diff instead of the plan.</>,
                <>
                  Review research and plans, where a bad line is still cheap. Keep{" "}
                  <code>PLAN.md</code> as the artifact.
                </>,
              ],
              [
                <>Rewind did not undo it</>,
                <>The change came from a bash command, a subagent, or a symlinked path.</>,
                <>Checkpoints track file-editing tools only. Commit before risky turns.</>,
              ],
              [
                <>Usage is enormous and you barely did anything</>,
                <>One session open all day; every message resends the whole conversation.</>,
                <>
                  <code>/clear</code> between tasks. It costs nothing; <code>/compact</code> does not.
                </>,
              ],
            ]}
            caption="Seven of these nine are fixed by a habit, not a config file. That ratio is the reason this page exists before the ones about hooks and subagents."
          />
        </Section>

        <Section id="house-loop" title="The loop as a checklist">
          <Prose>
            <p>
              Everything above, compressed into something you can run without thinking about it.
              Steps 1, 4 and 8 are the three that feel like overhead and are not.
            </p>
          </Prose>

          <CodeBlock lang="bash" code={HOUSE_LOOP} caption="Adapt it, but keep the two /clears." />

          <Checklist
            title="Before you call a task done"
            items={[
              <>
                A check ran and you saw its <strong>output</strong>, not a claim that it passed.
              </>,
              <>Nothing outside the stated scope changed. Read the file list, not just the diff.</>,
              <>
                The tests were not weakened to make them pass. Check the test diff separately.
              </>,
              <>The work is committed, so the next task starts from a floor you can fall back to.</>,
              <>
                You ran <code>/clear</code> before starting the next thing.
              </>,
            ]}
          />

          <Prose>
            <p>
              Then stop following the checklist as soon as you have your own intuition for it. The
              docs are explicit that these are starting points, not laws: sometimes you should let
              context accumulate, sometimes you should skip the plan, sometimes a vague prompt is
              exactly right because you want to see how the problem gets interpreted before you
              constrain it. Pay attention to what worked and why. That is how the loop becomes yours.
            </p>
            <p>
              When a step in the loop starts feeling repetitive, that is the signal to reach for a
              primitive — but only then.{" "}
              <Link href="/foundations/choosing">Which primitive do I use?</Link> is the decision
              rule, and its first anti-rule applies here: do not build the machinery until something
              has annoyed you twice.
            </p>
          </Prose>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            Two habits carry the rest: <strong>make it read before it writes</strong>, and{" "}
            <strong>give it a check it can run</strong>. Without a check, &ldquo;looks done&rdquo; is
            the only signal available and you become the verification loop.
          </>,
          <>
            Plan mode is a gate, not a prompt style. <Kbd>Shift</Kbd>+<Kbd>Tab</Kbd> to cycle in,{" "}
            <code>/plan</code> for one prompt, <Kbd>Ctrl</Kbd>+<Kbd>G</Kbd> to edit the plan yourself
            — and skip it entirely when you could describe the diff in one sentence.
          </>,
          <>
            Write the plan to a file, then <code>/clear</code> and implement from the file. The
            exploration transcript has already done its job.
          </>,
          <>
            Verification is a ladder: in the prompt → <code>/goal</code> → a <code>Stop</code> hook →
            a review subagent. Each rung trades setup for attention you get back.
          </>,
          <>
            For TDD, an instruction not to touch the tests is advisory; a{" "}
            <code>&quot;Edit(test/**)&quot;</code> deny rule is not.
          </>,
          <>
            <Kbd>Esc</Kbd> early beats a long correction. After two failed corrections on the same
            issue, <code>/clear</code> and rewrite the prompt — a clean session with a better prompt
            almost always beats a long one full of failed approaches.
          </>,
          <>
            Checkpoints are local undo, not git: bash changes, subagent edits, external edits and
            linked paths are all outside their coverage.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Best practices",
            href: "https://code.claude.com/docs/en/best-practices",
            note: "the explore/plan/implement/commit phases and their example prompts, the verification ladder, the prompt before/after tables, the two-strike rule, and the common failure patterns",
          },
          {
            title: "Claude Code docs — Choose a permission mode",
            href: "https://code.claude.com/docs/en/permission-modes",
            note: "the Shift+Tab cycle, /plan, --permission-mode plan, defaultMode, Ctrl+G, the plan approval options and showClearContextOnPlanAccept",
          },
          {
            title: "Claude Code docs — Checkpointing",
            href: "https://code.claude.com/docs/en/checkpointing",
            note: "the rewind menu options, the 100-snapshot limit, and every documented coverage gap (bash, subagents, external edits, symlinks)",
          },
          {
            title: "Claude Code docs — Keep Claude working toward a goal",
            href: "https://code.claude.com/docs/en/goal",
            note: "/goal syntax, how the evaluator works, and why a goal does not change permissions",
          },
          {
            title: "Claude Code docs — Configure permissions",
            href: "https://code.claude.com/docs/en/permissions",
            note: "deny rule syntax, and why Edit(path) is correct where Write(path) produces a startup warning",
          },
          {
            title: "Claude Code docs — Hooks",
            href: "https://code.claude.com/docs/en/hooks",
            note: "the Stop hook, and the warning about blocking Stop repeatedly",
          },
          {
            title: "Claude Code docs — Manage costs",
            href: "https://code.claude.com/docs/en/costs",
            note: "/clear costs nothing while /compact reads what it summarizes, and why a long-idle session burns budget",
          },
          {
            title: "How Anthropic teams use Claude Code",
            href: "https://claude.com/blog/how-anthropic-teams-use-claude-code",
            note: "Security Engineering's shift to TDD, and the clean-git-state-plus-frequent-checkpoints habit",
          },
          {
            title: "Advanced context engineering for coding agents (ace-fca.md)",
            href: "https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md",
            note: "Dex Horthy on research/plan/implement, intentional compaction, and why review belongs on the plan",
          },
          {
            title: "obra/superpowers",
            href: "https://github.com/obra/superpowers",
            note: "red/green TDD as a first-class rule, and the 'enthusiastic junior engineer' test for a plan",
          },
          {
            title: "Chroma — Context Rot",
            href: "https://www.trychroma.com/research/context-rot",
            note: "the independent research behind 'long context degrades', tested across 18 models; useful for calibrating how much of the /clear folklore is measured",
          },
        ]}
      />

      <PageNav href="/foundations/core-loop" />
    </>
  );
}
