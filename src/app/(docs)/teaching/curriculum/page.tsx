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
  Grid,
  Card,
  Table,
  Checklist,
  Takeaways,
  FileTree,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Class curriculum",
  description:
    "A four-session weekly syllabus and a one-day intensive for teaching Claude Code: timed agendas, learning objectives, a capstone rubric, a knowledge check, and a plan B for the demo.",
};

const PREFLIGHT = `# Send this a week out. Make it mandatory, not "recommended".
# Anyone who arrives with a red line here is a passenger for the first hour.

claude --version          # prints a version, not "command not found"
claude doctor             # setup checkup: install, auth, config health
claude                    # then, inside the session:
  /status                 #   Login method is what you expect
  /context                #   a context grid renders — proves the session is live

# Also bring:
#   1. a repo you know well, checked out and building
#   2. ONE real, tedious, low-risk task you have been putting off`;

const SHIP_SKILL = `---
description: Runs tests and lint, then summarizes what is ready to commit. Use before committing or opening a PR.
---

## Current changes

!\`git diff HEAD\`

## Instructions

1. Run the project's test command and the linter.
2. If anything fails, report the failures and stop.
3. If everything passes, summarize the changes in 2-3 bullets and propose a
   conventional commit message.`;

const REVIEWER_AGENT = `---
name: security-reviewer
description: Reviews code for security vulnerabilities
tools: Read, Grep, Glob, Bash
model: opus
---

You are a senior security engineer. Review code for:
- Injection vulnerabilities (SQL, XSS, command injection)
- Authentication and authorization flaws
- Secrets or credentials in code
- Insecure data handling

Provide specific line references and suggested fixes.`;

const HOOK_SETTINGS = `{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "~/.claude/hooks/filter-test-output.sh"
          }
        ]
      }
    ]
  }
}`;

const HOOK_SCRIPT = `#!/bin/bash
input=$(cat)
cmd=$(echo "$input" | jq -r '.tool_input.command')

# If running tests, filter to show only failures
if [[ "$cmd" =~ ^(npm test|pytest|go test) ]]; then
  filtered_cmd="$cmd 2>&1 | grep -A 5 -E '(FAIL|ERROR|error:)' | head -100"
  echo "{\\"hookSpecificOutput\\":{\\"hookEventName\\":\\"PreToolUse\\",\\"permissionDecision\\":\\"allow\\",\\"updatedInput\\":{\\"command\\":\\"$filtered_cmd\\"}}}"
else
  echo "{}"
fi`;

const DEMO_BRANCHES = `# Prepare this the night before, on the machine you will present from.

git switch -c demo/start          # the state the room sees at 09:00
git commit --allow-empty -m "demo: starting point"

# ... run the entire demo once, for real, on the network you will be on ...

git switch -c demo/after          # the state the demo SHOULD reach
# now go back
git switch demo/start

# If the live run dies mid-demo:
#   git switch demo/after   →   "here is the one I prepared earlier"
# You lose 20 seconds instead of the room.`;

const HEADLESS_FANOUT = `# Week 4 / afternoon block. Run it on two files first, then the list.
claude -p "Explain what this project does"
claude -p "List all API endpoints" --output-format json

for file in $(cat files.txt); do
  claude -p "Migrate $file from React to Vue. Return OK or FAIL." \\
    --allowedTools "Edit,Bash(git commit *)"
done`;

const ARC = [
  {
    n: "1",
    stage: "Context",
    pain: "None yet — this is the frame everything else hangs on",
    why: "Every practice in the docs derives from one fact: the window fills and quality degrades. Teach the constraint and the features become consequences.",
  },
  {
    n: "2",
    stage: "The loop",
    pain: "“It did the wrong thing, confidently”",
    why: "Explore → plan → code → verify → commit costs nothing to adopt and fixes most day-one complaints. Configuration cannot rescue a bad loop.",
  },
  {
    n: "3",
    stage: "Commands",
    pain: "“I have typed this same prompt four times”",
    why: "The smallest possible authoring step: save a prompt as a file, get /name. No new concepts, immediate payoff, and it is the on-ramp to skills.",
  },
  {
    n: "4",
    stage: "Skills",
    pain: "“I want it to just know this without me asking”",
    why: "Same file format, one genuinely new competence: writing a description that decides when Claude reaches for it.",
  },
  {
    n: "5",
    stage: "Subagents",
    pain: "“My session got dumb after an hour”",
    why: "Delegation only makes sense once they can read /context. The before/after numbers are the argument; they are meaningless in week one.",
  },
  {
    n: "6",
    stage: "Hooks",
    pain: "“I told it to run the formatter and it mostly does”",
    why: "The pain is the prerequisite. Advice versus enforcement lands in one sentence — after three weeks of watching an instruction be followed 80% of the time.",
  },
  {
    n: "7",
    stage: "Distribution",
    pain: "“Only I have this”",
    why: "There is nothing to package until they have built something. Plugins last, when the question has become who else needs this.",
  },
];

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Run the class"
        title="Class curriculum"
        minutes={15}
        accent="accent"
        tags={["4 × 90 min", "1-day intensive", "rubric"]}
        lede={
          <>
            Two shapes of the same course: a weekly series that wins on retention and a one-day
            intensive that wins on calendars. Both come with a timed agenda, per-block objectives,
            the pages and labs that back each block, a capstone rubric, and a plan for the moment
            the live demo dies in front of thirty people.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="arc" title="The teaching arc, and why the order is not negotiable">
          <Prose>
            <p>
              The obvious way to build this course is a feature tour: here is CLAUDE.md, here are
              skills, here are hooks, here is MCP. That course produces students who can recite a
              feature list and have configured nothing. The order below is built on a different
              principle: <strong>each primitive is introduced at the moment the room has already
              felt the problem it solves.</strong>
            </p>
            <p>
              Everything in the best-practices doc derives from a single constraint — Claude&rsquo;s
              context window fills up, and performance degrades as it fills. Lead with the
              constraint and the rest of the syllabus stops looking like a product catalog. Lead
              with features and you will spend session three explaining why anyone would want a
              subagent.
            </p>
          </Prose>

          <Figure
            title="Context → loop → commands → skills → subagents → hooks → distribution"
            caption="Read the middle column as the sentence a student says out loud right before you introduce the stage. If nobody in your room has said it yet, you are teaching that stage too early."
          >
            <ol className="min-w-[620px] space-y-2">
              {ARC.map((a) => (
                <li
                  key={a.stage}
                  className="grid grid-cols-[2ch_11ch_1fr] items-start gap-3 rounded-lg border border-line bg-surface p-3"
                >
                  <span className="font-mono text-[11px] text-faint">{a.n}</span>
                  <span className="text-[13.5px] font-semibold text-accent">{a.stage}</span>
                  <span>
                    <span className="block text-[13px] font-medium text-fg">{a.pain}</span>
                    <span className="mt-1 block text-[12.5px] leading-snug text-faint">{a.why}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Figure>

          <SubHeading>Why hooks come sixth, not second</SubHeading>
          <Prose>
            <p>
              Hooks are the single most useful thing in Claude Code and the single easiest thing to
              teach badly. Put them in hour two and the room hears &ldquo;so, git hooks&rdquo;, nods,
              and never writes one. The concept is cheap; the <em>motivation</em> is expensive, and
              the motivation only arrives after someone has written an instruction into CLAUDE.md,
              watched it be honored most of the time, and discovered that <em>most of the time</em>
              {" "}is the worst possible outcome — you get inconsistency plus a false sense that it
              is handled.
            </p>
          </Prose>

          <Transcript
            title="week 3, the moment worth waiting for"
            lines={[
              { kind: "note", text: "CLAUDE.md line 14: 'Always run the formatter after editing.'" },
              { kind: "user", text: "add a rate limit to the login handler" },
              { kind: "tool", text: "Edit src/auth/login.ts" },
              { kind: "claude", text: "Added the rate limiter. Let me know if you want tests." },
              { kind: "note", text: "…no formatter. It ran the last four times. Nobody changed anything." },
              { kind: "user", text: "you didn't run the formatter" },
              { kind: "claude", text: "You're right — running it now." },
              { kind: "note", text: "This is the fifteen seconds the whole hooks session is built on." },
            ]}
            caption="Engineer this on purpose. Put a formatting instruction in the demo repo's CLAUDE.md in week 2, let it work all session, and it will eventually not work. If it stubbornly keeps working, ask the room how they would know it always will."
          />

          <Prose>
            <p>
              Then you get to deliver the line the docs deliver, and it needs no elaboration:{" "}
              an instruction like &ldquo;never edit <code>.env</code>&rdquo; in CLAUDE.md or a skill
              is a request, not a guarantee; a <code>PreToolUse</code> hook that blocks the edit is
              enforcement. Every student who has just lived through the transcript above gets it in
              one pass. See <Link href="/foundations/choosing">Which primitive do I use?</Link> for
              the full decision rule and <Link href="/building/hooks">Hooks</Link> for the contract.
            </p>
          </Prose>

          <Callout variant="warn" title="The cost of this ordering, stated honestly">
            <p>
              Somebody in the room has a production incident they want prevented <em>today</em>, and
              telling them to wait three weeks for hooks is a bad answer. Give them the declarative
              half in session 1: a <code>deny</code> rule in <code>permissions</code> covers
              &ldquo;never touch this path&rdquo; with no script and no hook JSON. Reserve hooks for
              conditional logic. That keeps the arc intact without making the safety-minded senior
              engineer sit on their hands.
            </p>
          </Callout>

          <SubHeading>What is deliberately not in the core four sessions</SubHeading>
          <Prose>
            <p>
              <strong>MCP.</strong> It is the primitive most likely to be governed centrally, its
              idle cost is real, and a room of application developers rarely needs to add a server in
              their first month. Put it in a separate half-day platform track alongside managed
              settings and sandboxing, with a different audience in the room. Point curious
              developers at <Link href="/building/mcp">MCP servers</Link> and move on.
            </p>
            <p>
              <strong>Agent teams.</strong> Experimental, disabled by default, and documented as
              using roughly seven times the tokens of a standard session when teammates run in plan
              mode. Mention it exists; do not build a lab on it.
            </p>
          </Prose>
        </Section>

        <Section id="published" title="What the published courses do" kicker="PRIOR ART">
          <Prose>
            <p>
              Two course outlines are worth stealing from before you write your own, and neither
              replaces an internal class — because neither can teach your repo, your review policy
              or your golden path.
            </p>
          </Prose>

          <Grid cols={2}>
            <Card eyebrow="Anthropic Academy" title="Claude Code in Action">
              <p>
                Free, self-paced, on Skilljar, with a completion certificate. Its spine is{" "}
                <strong>steer → configure → automate → verify</strong>: Steer the Work; Configure
                Claude (a CLAUDE.md that follows, verification skills, permission modes, hooks);
                Automate Repeat Work (routines and headless, GitHub Actions and code review); Verify
                and Share (trusting unsupervised runs, plugins); then a course quiz.
              </p>
              <p>
                Stated audience: developers who already use Claude Code for single prompts and want
                longer, less supervised, team-wide workflows. The catalog also carries Claude Code
                101, Introduction to agent skills, Introduction to subagents and Introduction to
                Model Context Protocol.
              </p>
            </Card>
            <Card eyebrow="DeepLearning.AI" title="A Highly Agentic Coding Assistant">
              <p>
                Built with Anthropic and taught by Elie Schoppik with Andrew Ng. Its spine is a{" "}
                <strong>task-type tour</strong>: setup and codebase understanding, adding features,
                testing and debugging and refactoring, adding multiple features simultaneously,
                GitHub integration and hooks, refactoring a notebook into a dashboard, and a web app
                built from a Figma mockup. Ends with a quiz and a prompts-and-summaries handout.
              </p>
              <p>
                The last three lessons are the standouts to borrow: parallel work, a visual artifact,
                and multimodal input. Pasting a screenshot gets the biggest reaction in a live room
                of anything on this page.
              </p>
            </Card>
          </Grid>

          <Prose>
            <p>
              The Academy spine puts verification <em>last</em>, which is right for its audience —
              people already using the tool who need to make autonomy safe. A corporate class is a
              mixed room where a third of the attendees have never run <code>claude</code>. So take
              the Academy&rsquo;s spine, take DeepLearning.AI&rsquo;s labs, and thread verification
              through <em>every</em> session rather than saving it for the end. The part neither
              course can supply — your codebase, your standards, your golden-path repo — is the only
              reason your class beats a free alternative, so make sure it is more than a footnote.
            </p>
          </Prose>
        </Section>

        <Section id="weekly" title="Shape A — four weekly sessions, 90 minutes each">
          <Prose>
            <p>
              This is the format to run if you have any choice. Retention is better for two boring
              reasons: homework happens on real work with real stakes, and the artifacts from weeks
              two and three land in shared repos where they compound. The intensive below exists
              because calendars exist.
            </p>
            <p>
              Every session opens with a ten-minute readout of last week&rsquo;s homework. Do not
              skip it to save time. It is the only mechanism that makes the homework real, and it is
              where you find your next champion.
            </p>
          </Prose>

          <SubHeading id="week-1">Week 1 — Foundations and the agentic loop</SubHeading>
          <Table
            head={["Time", "Block", "By the end they can…", "Page + lab"]}
            rows={[
              [
                <>0:00</>,
                <>The one constraint</>,
                <>
                  State why context is the binding constraint, and why quality falls as the window
                  fills
                </>,
                <>
                  <Link href="/foundations/what-is-claude-code">What Claude Code is</Link>
                </>,
              ],
              [
                <>0:10</>,
                <>Live demo: the loop on a real repo</>,
                <>
                  Distinguish an agentic loop from autocomplete — it reads files, runs commands, and
                  edits across files
                </>,
                <>
                  <Link href="/foundations/core-loop">The core working loop</Link>
                </>,
              ],
              [
                <>0:25</>,
                <>Lab: codebase interrogation</>,
                <>
                  Get a correct answer about unfamiliar code using <code>@</code>-references instead
                  of pasting
                </>,
                <>
                  <Link href="/use-cases/codebase-onboarding">Onboarding</Link> ·{" "}
                  <Link href="/labs">Labs</Link>
                </>,
              ],
              [
                <>0:45</>,
                <>Lab: plan mode, and do not implement</>,
                <>
                  Enter plan mode, read a plan critically, edit it with <code>Ctrl+G</code>, and
                  judge its scope
                </>,
                <>
                  <Link href="/foundations/core-loop">Core loop</Link> ·{" "}
                  <Link href="/labs">Labs</Link>
                </>,
              ],
              [
                <>1:05</>,
                <>Session control and recovery</>,
                <>
                  Switch permission modes and say what each allows; recover with <code>Esc</code>,{" "}
                  <code>/rewind</code> and <code>/clear</code>
                </>,
                <>
                  <Link href="/foundations/permissions">Permissions &amp; safety</Link>
                </>,
              ],
              [
                <>1:20</>,
                <>Peer plan review + homework brief</>,
                <>Critique someone else&rsquo;s plan for scope creep</>,
                <>&mdash;</>,
              ],
            ]}
            caption="Homework: use it daily on real work; post one win, with the prompt, to the class channel. Check-in: a screenshot in the channel."
            dense
          />

          <SubHeading id="week-2">Week 2 — Context, commands and skills</SubHeading>
          <Table
            head={["Time", "Block", "By the end they can…", "Page + lab"]}
            rows={[
              [
                <>0:00</>,
                <>Homework readout</>,
                <>Explain one thing that worked and one that did not</>,
                <>&mdash;</>,
              ],
              [
                <>0:10</>,
                <>
                  <code>/init</code> and the pruning test
                </>,
                <>
                  Apply &ldquo;would removing this cause a mistake?&rdquo; to every line, and hit the
                  documented sub-200-line target
                </>,
                <>
                  <Link href="/foundations/context">CLAUDE.md &amp; context engineering</Link>
                </>,
              ],
              [
                <>0:30</>,
                <>Lab: prune, then test the change</>,
                <>
                  Verify a CLAUDE.md edit by observing whether behavior actually shifts, not by
                  reading it back
                </>,
                <>
                  <Link href="/labs">Labs</Link>
                </>,
              ],
              [
                <>0:50</>,
                <>The smallest authoring step</>,
                <>
                  Turn a prompt they have typed twice into <code>/name</code> — a file, not a feature
                </>,
                <>
                  <Link href="/building/slash-commands">Slash commands</Link>
                </>,
              ],
              [
                <>1:05</>,
                <>
                  Lab: write <code>/ship</code>
                </>,
                <>
                  Write a <code>SKILL.md</code> whose description says what it does <em>and</em> when
                  to use it
                </>,
                <>
                  <Link href="/building/skills">Agent Skills</Link> · <Link href="/labs">Labs</Link>
                </>,
              ],
              [
                <>1:25</>,
                <>Homework brief</>,
                <>&mdash;</>,
                <>&mdash;</>,
              ],
            ]}
            caption="Homework: ship a CLAUDE.md to your team repo via PR. Check-in: the PR is merged."
            dense
          />

          <CodeBlock
            lang="markdown"
            code={SHIP_SKILL}
            filename=".claude/skills/ship/SKILL.md"
            tone="good"
            label="Week 2 lab"
            caption="Twenty minutes, and everyone leaves with a working /ship. Have them edit it live afterwards and watch the reload pick it up — that is what converts 'a config file' into 'a thing I own'."
          />

          <SubHeading id="week-3">Week 3 — Delegate, then enforce</SubHeading>
          <Table
            head={["Time", "Block", "By the end they can…", "Page + lab"]}
            rows={[
              [
                <>0:00</>,
                <>Homework readout</>,
                <>Show a CLAUDE.md diff that measurably changed behavior</>,
                <>&mdash;</>,
              ],
              [
                <>0:10</>,
                <>Why a subagent saves context</>,
                <>
                  Explain isolation: its own window, its own system prompt, and only a summary comes
                  back
                </>,
                <>
                  <Link href="/building/subagents">Subagents</Link>
                </>,
              ],
              [
                <>0:25</>,
                <>
                  Lab: investigation subagent, <code>/context</code> before and after
                </>,
                <>Justify delegation with the actual numbers from their own session</>,
                <>
                  <Link href="/labs">Labs</Link>
                </>,
              ],
              [
                <>0:45</>,
                <>Lab: a custom reviewer with a restricted toolset</>,
                <>Write subagent frontmatter and explain why the tool list is short</>,
                <>
                  <Link href="/use-cases/code-review">Code review</Link>
                </>,
              ],
              [
                <>1:00</>,
                <>The pain moment</>,
                <>
                  Name the difference between advice and enforcement, using something that just went
                  wrong on screen
                </>,
                <>
                  <Link href="/foundations/choosing">Which primitive?</Link>
                </>,
              ],
              [
                <>1:10</>,
                <>Lab: the test-output filter hook</>,
                <>
                  Write a <code>PreToolUse</code> hook that rewrites a tool input, and verify it with{" "}
                  <code>/hooks</code> and <code>--debug</code>
                </>,
                <>
                  <Link href="/building/hooks">Hooks</Link> · <Link href="/labs">Labs</Link>
                </>,
              ],
              [
                <>1:25</>,
                <>Homework brief</>,
                <>&mdash;</>,
                <>&mdash;</>,
              ],
            ]}
            caption="Homework: contribute one skill or subagent to the shared library. Check-in: the artifact is in the shared repo."
            dense
          />

          <CodeBlock
            lang="markdown"
            code={REVIEWER_AGENT}
            filename=".claude/agents/security-reviewer.md"
            label="Week 3 lab"
            caption="Fifteen minutes. The teaching point is the tools line, not the prompt: a reviewer that cannot Edit cannot quietly fix what it was asked to report."
          />

          <Prose>
            <p>
              The hook lab is the best one in the documentation, and it is worth protecting the time
              for it: short, verifiable, and the payoff is legible to developers in a way that
              &ldquo;block a bad command&rdquo; is not. It rewrites the tool input so test runs only
              return failures, which saves context every single run.
            </p>
          </Prose>

          <CodeBlock lang="json" code={HOOK_SETTINGS} filename=".claude/settings.json" />
          <CodeBlock
            lang="bash"
            code={HOOK_SCRIPT}
            filename="~/.claude/hooks/filter-test-output.sh"
            tone="good"
            label="Week 3 lab"
            caption="Verify with /hooks, or run claude --debug and then npm test — the debug log reports the modified tool input keys. Make students verify. A hook you believe is running and is not is worse than no hook."
          />

          <SubHeading id="week-4">Week 4 — Verify, automate, distribute</SubHeading>
          <Table
            head={["Time", "Block", "By the end they can…", "Page + lab"]}
            rows={[
              [
                <>0:00</>,
                <>Homework readout</>,
                <>Demo the artifact they contributed</>,
                <>&mdash;</>,
              ],
              [
                <>0:10</>,
                <>The verification ladder</>,
                <>
                  Name four escalating gates — in the prompt, a <code>/goal</code> condition, a{" "}
                  <code>Stop</code> hook, a second opinion — and pick the cheapest that fits
                </>,
                <>
                  <Link href="/use-cases/test-driven-development">TDD</Link>
                </>,
              ],
              [
                <>0:25</>,
                <>The prompt-rewrite drill</>,
                <>Rewrite a vague prompt to name the file, the scenario and the verification</>,
                <>
                  <Link href="/foundations/core-loop">Core loop</Link>
                </>,
              ],
              [
                <>0:40</>,
                <>Lab: adversarial review</>,
                <>
                  Ask a reviewer for gaps that affect correctness only, then <em>decline</em> a
                  finding with a reason
                </>,
                <>
                  <Link href="/use-cases/code-review">Code review</Link> ·{" "}
                  <Link href="/labs">Labs</Link>
                </>,
              ],
              [
                <>1:00</>,
                <>Headless and fan-out</>,
                <>
                  Run <code>claude -p</code> with a scoped <code>--allowedTools</code> and say why
                  scoping matters more when nobody is watching
                </>,
                <>
                  <Link href="/building/orchestration">Orchestration</Link>
                </>,
              ],
              [
                <>1:15</>,
                <>Distribution</>,
                <>Decide what belongs in the repo versus a plugin for three teams</>,
                <>
                  <Link href="/building/plugins">Plugins</Link>
                </>,
              ],
              [
                <>1:25</>,
                <>Capstone brief and champion recruitment</>,
                <>&mdash;</>,
                <>
                  <Link href="/teaching/rollout">Rollout playbook</Link>
                </>,
              ],
            ]}
            caption="Homework: the capstone PR, graded against the rubric below."
            dense
          />

          <CodeBlock
            lang="bash"
            code={HEADLESS_FANOUT}
            filename="week-4-headless.sh"
            caption="Flag the safety point out loud: trust verification is disabled with -p, so unattended runs need a tight --allowedTools. This is the one slide where a hand goes up about CI."
          />
        </Section>

        <Section id="intensive" title="Shape B — the one-day intensive">
          <Prose>
            <p>
              Same four sessions, same objectives, compressed into 6.5 hours of instruction plus 75
              minutes of breaks. The objectives per block are identical to the weekly tables above,
              so this agenda only shows the clock and what happens.
            </p>
          </Prose>

          <Table
            head={["Clock", "Length", "Block", "Notes for the instructor"]}
            rows={[
              [
                <>09:00</>,
                <>15 min</>,
                <>Setup triage and the one constraint</>,
                <>
                  Anyone red on the preflight pairs with a neighbor now. Do not debug installs from
                  the front of the room.
                </>,
              ],
              [
                <>09:15</>,
                <>75 min</>,
                <>Session 1 — Foundations and the agentic loop</>,
                <>
                  Fifteen minutes shorter than the weekly version. Cut the peer plan review, keep
                  both labs.
                </>,
              ],
              [<>10:30</>, <>15 min</>, <>Break</>, <>Fix the broken laptops here.</>],
              [
                <>10:45</>,
                <>90 min</>,
                <>Session 2 — Context, commands and skills</>,
                <>
                  Plant the formatting instruction in the demo repo&rsquo;s CLAUDE.md during this
                  block. You will need it after lunch.
                </>,
              ],
              [
                <>12:15</>,
                <>45 min</>,
                <>Lunch</>,
                <>
                  The single most likely place to lose the afternoon. Restart your demo session
                  before people return — a cold cache after a long break is a slow first turn.
                </>,
              ],
              [
                <>13:00</>,
                <>90 min</>,
                <>Session 3 — Delegate, then enforce</>,
                <>
                  The pain moment lands around 14:00, which is exactly when a post-lunch room needs
                  something to happen.
                </>,
              ],
              [<>14:30</>, <>15 min</>, <>Break</>, <>&mdash;</>],
              [
                <>14:45</>,
                <>90 min</>,
                <>Session 4 — Verify, automate, ship</>,
                <>
                  The most important session, and the one an over-running morning will eat. Protect
                  it: cut content from session 2, never from here.
                </>,
              ],
              [
                <>16:15</>,
                <>30 min</>,
                <>Closing, failure patterns, champion recruitment</>,
                <>
                  Recruit from the people who finished fastest and helped their neighbors. Ask them
                  in the room, not by email afterwards.
                </>,
              ],
            ]}
            caption="09:00–16:45. 390 minutes of instruction, 75 of breaks."
          />

          <Callout variant="warn" title="The intensive cannot deliver the capstone">
            <p>
              You cannot plan, implement, review and merge a real PR in the last 90 minutes of a
              seven-hour day, and pretending otherwise is how classes end with everyone agreeing it
              was interesting and nothing shipping. In the one-day format the capstone is homework
              with a one-week deadline and a scheduled grading slot in your own calendar. If you
              will not book that slot, drop the rubric and run peer review instead — an honest
              lighter assessment beats a rigorous one nobody performs.
            </p>
          </Callout>
        </Section>

        <Section id="demo" title="Demo live, or let them read">
          <Prose>
            <p>
              The rule of thumb: <strong>demo anything where the behavior is the point; hand out
              anything where the syntax is the point.</strong> Watching someone read a permissions
              table aloud is how you lose a room, and no amount of slide design fixes it.
            </p>
          </Prose>

          <Table
            head={["Demo live", "Why it has to be live"]}
            rows={[
              [
                <>The loop on a real repo</>,
                <>
                  The &ldquo;this is not autocomplete&rdquo; moment. Multi-file edit after reading
                  and running something. Non-negotiable, first fifteen minutes.
                </>,
              ],
              [
                <>
                  Plan mode, then <code>Ctrl+G</code> to edit the plan
                </>,
                <>
                  This is the trust-builder for the skeptic in row three. Nothing lands unread, and
                  they can rewrite the plan before a line changes.
                </>,
              ],
              [
                <>
                  <code>/context</code> before and after a subagent
                </>,
                <>The numbers are the entire argument for delegation. Show them, do not assert them.</>,
              ],
              [
                <>A hook firing, then blocking something</>,
                <>
                  Determinism is not believable until they watch it happen twice in a row without
                  the model&rsquo;s cooperation.
                </>,
              ],
              [
                <>Pasting a screenshot</>,
                <>
                  Consistently the biggest reaction of the day, and it takes forty seconds.
                </>,
              ],
            ]}
            dense
          />

          <Table
            head={["Let them read", "Why it dies live"]}
            rows={[
              [
                <>The full hook event list</>,
                <>
                  Roughly thirty events are documented. Nobody learns thirty in a room. Teach the
                  three cadences and let them look up the event when a need appears.
                </>,
              ],
              [
                <>Permission rule syntax edge cases</>,
                <>
                  The <code>{"//"}</code> absolute-path anchor, <code>Edit</code> versus{" "}
                  <code>Write</code>{" "}
                  in deny rules, wrapper commands. Pure reference. Point at{" "}
                  <Link href="/foundations/permissions">Permissions</Link> and{" "}
                  <Link href="/reference/cheatsheet">the cheatsheet</Link>.
                </>,
              ],
              [
                <>Settings precedence and file locations</>,
                <>
                  A lookup table pretending to be a lesson. It matters enormously and teaches
                  terribly.
                </>,
              ],
              [
                <>MCP transports and scopes</>,
                <>
                  Wrong audience for a developer class, and it belongs with the platform track
                  anyway.
                </>,
              ],
              [
                <>Every pricing and plan number</>,
                <>
                  They change. Put a link on the slide instead of a figure you will have to correct
                  from the stage.
                </>,
              ],
            ]}
            dense
          />
        </Section>

        <Section id="prep" title="Instructor prep">
          <Prose>
            <p>
              Nearly every classroom disaster traces to one of four things: an unfamiliar demo repo,
              an unchecked rate limit, a stale handout, or a cold cache. All four are preventable the
              week before.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={PREFLIGHT}
            filename="prerequisites.md (send one week out)"
            caption="Make it mandatory. Every unresolved red line becomes fifteen minutes of your session-one time, multiplied by the number of people watching you debug it."
          />

          <Checklist
            title="The week before"
            items={[
              <>
                <strong>Rehearse on the repo you will actually demo on, and know it.</strong> Students
                will ask about <em>their</em> repos regardless; your job is to be fluent in yours so
                the surprises are theirs, not yours.
              </>,
              <>
                <strong>Run the entire demo end to end</strong> on the machine you will present from
                and the network you will present on. Proxies and firewalls are found this way, not on
                the morning.
              </>,
              <>
                <strong>Check your rate limits.</strong> Anthropic&rsquo;s own guidance on Console
                orgs flags &ldquo;live training sessions with large groups&rdquo; as a case that may
                need higher per-user token allocations. Thirty people running <code>/init</code> on a
                monorepo at 09:05 is exactly that spike. Request the bump in advance.
              </>,
              <>
                <strong>Update every URL in your handouts.</strong> The docs moved to{" "}
                <code>code.claude.com</code>; older <code>docs.claude.com</code> links redirect, and
                a redirect on a projector reads as &ldquo;this material is old&rdquo;.
              </>,
              <>
                <strong>Delete stale demos.</strong> The <code>/agents</code> wizard was removed in
                v2.1.198 and now just prints a reminder to ask Claude or edit{" "}
                <code>.claude/agents/</code> directly. Any tutorial that walks through the wizard
                dates you instantly.
              </>,
              <>
                <strong>Sanitize the demo machine.</strong> Clear shell history, close unrelated
                tabs, unset personal API keys, and start from a project directory rather than{" "}
                <code>$HOME</code> so trust prompts do not reappear every launch.
              </>,
              <>
                <strong>Bring numbers you did not write.</strong> A deck of vendor figures loses the
                senior engineers, and those are the people whose adoption you actually need. Have the
                METR results ready and present both directions.
              </>,
            ]}
          />

          <Callout variant="class" title="The five-minute segment that buys you the skeptics">
            <p>
              METR&rsquo;s 2025 randomized trial of sixteen experienced open-source developers found
              that allowing AI tools increased task completion time by 19%, while the same developers
              forecast a 24% speedup beforehand and still believed they had gained 20% afterwards.
              METR then changed its experimental design and published updated late-2025 cohorts
              showing an 18% speedup for the original developers and 4% for new ones — with both
              confidence intervals crossing zero, and an explicit note that 30% to 50% of developers
              declined to submit tasks they did not want to do without AI, biasing the estimates
              downward.
            </p>
            <p>
              Deliver it as: the most-cited skeptical study is real, well-run, and the same lab
              published its own correction. The lesson is not that AI is slow or fast. It is that{" "}
              <strong>self-reported productivity is unreliable in both directions</strong> — which is
              precisely why the rest of this class teaches verification loops instead of vibes.
            </p>
          </Callout>
        </Section>

        <Section id="plan-b" title="When the demo goes sideways">
          <Prose>
            <p>
              It will. Plan for it, because an unplanned failure costs you the room and a planned one
              is the most valuable five minutes of the day — you are teaching a nondeterministic
              tool, and the thing students most need to see is <em>how a competent person recovers</em>.
              Research on how Claude Code is used in practice found the gap between novices and
              experts shows up most clearly after something goes wrong, in whether the session gets
              back on track.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="It does the wrong thing — narrate, do not panic">
              <p>
                This is the lesson, not an interruption. Say what you see, then recover on screen:{" "}
                <code>Esc</code> to interrupt, <code>/rewind</code> to roll back to a checkpoint,{" "}
                <code>/clear</code> and a better prompt if you have corrected twice already. The
                documented rule is worth saying aloud: after two failed corrections, start clean with
                what you learned rather than piling on a third.
              </p>
              <p>
                Then flag the trap: checkpoints only track changes made through Claude&rsquo;s file
                editing tools. Anything a Bash command did is not captured. This is not a git
                replacement, and saying so here is far better than saying it on a slide.
              </p>
            </Step>
            <Step n={2} title="The network, the API or your rate limit dies">
              <p>
                Have the same demo as a recorded terminal capture or a short screenshot sequence in
                the deck, and switch to it without apologizing for more than one sentence. You are
                not proving the service has uptime; you are teaching a workflow.
              </p>
            </Step>
            <Step n={3} title="It is taking too long">
              <p>
                Prepare two branches before class and jump. Nobody in the room minds; everybody minds
                four minutes of silence while a test suite runs.
              </p>
            </Step>
            <Step n={4} title="Someone's install is broken">
              <p>
                Pair them with a working neighbor immediately, put the error in the class channel,
                and fix it at the break. Debugging one laptop in front of twenty-nine people is the
                most expensive thing you can do with classroom time.
              </p>
            </Step>
            <Step n={5} title="The room derails onto jobs and AI">
              <p>
                Give it a time-boxed, honest answer and move. The DORA framing helps: the evidence
                points at AI as an amplifier of an organization&rsquo;s existing strengths and
                weaknesses, and the reported pattern is individual throughput up with end-to-end
                delivery flat. That is a real answer, it is not a sales pitch, and it buys you the
                rest of the session.
              </p>
            </Step>
          </Steps>

          <CodeBlock
            lang="bash"
            code={DEMO_BRANCHES}
            filename="demo-prep.sh"
            tone="good"
            label="Plan B"
            caption="Do this the night before, from the presenting machine. The branch you never use is the cheapest insurance on this page."
          />

          <Callout variant="danger" title="Do not run the class on --dangerously-skip-permissions">
            <p>
              It is tempting: no prompts, faster demos, smoother flow. It also teaches thirty people
              that the permission system is an obstacle to be switched off, and at least one of them
              will carry that habit into a repo with credentials in it. If approval prompts are
              wrecking your pacing, use a scoped <code>allow</code> list in the demo repo&rsquo;s{" "}
              <code>.claude/settings.json</code> and show the room what you allowed and why. That is
              a better lesson than the one you were trying to skip.
            </p>
          </Callout>
        </Section>

        <Section id="assess" title="How to assess">
          <Prose>
            <p>
              Assess artifacts and process, never throughput. Lines of code, tasks completed and
              self-reported speed are all unreliable and gameable at the individual level — that is
              the direct implication of both the METR work and DORA&rsquo;s finding that individual
              output rose while organizational delivery did not.
            </p>
          </Prose>

          <SubHeading>What competent looks like: the committed artifact</SubHeading>
          <Prose>
            <p>
              One merged pull request, in a real repository, that a colleague would have approved
              anyway. Five properties, all of them checkable by someone other than you:
            </p>
          </Prose>

          <Table
            head={["Criterion", "Evidence in the PR", "Points"]}
            rows={[
              [
                <>Planned before implemented</>,
                <>The plan is attached or linked, and the diff matches its scope</>,
                <>20</>,
              ],
              [
                <>A verification the agent could run</>,
                <>
                  Test output, a build result or a screenshot comparison pasted in — evidence, not an
                  assertion that it works
                </>,
                <>30</>,
              ],
              [
                <>Review findings triaged, not obeyed</>,
                <>
                  An adversarial subagent review, with each finding either addressed or{" "}
                  <strong>explicitly declined with a reason</strong>
                </>,
                <>20</>,
              ],
              [
                <>Disclosure convention followed</>,
                <>Whatever your org has agreed for AI-assisted PRs, applied correctly</>,
                <>10</>,
              ],
              [
                <>One reusable artifact contributed</>,
                <>
                  A skill, a path-scoped rule or a CLAUDE.md improvement, landed in the shared repo
                </>,
                <>20</>,
              ],
            ]}
            caption="100 points. The verification row is worth the most on purpose — it is the one habit that makes every other habit survive contact with a deadline."
          />

          <Callout variant="key" title="Why declining a finding scores points">
            <p>
              A reviewer prompted to find gaps will usually report some, even when the work is sound,
              because that is what it was asked to do. Students who apply every finding produce
              defensive abstractions and tests for cases that cannot happen. Rewarding a reasoned{" "}
              <em>no</em> is the only assessment mechanism I know that reliably prevents the
              over-engineering failure mode — and it is the difference between someone operating the
              tool and someone using it.
            </p>
          </Callout>

          <SubHeading>What each participant should have committed</SubHeading>

          <FileTree
            nodes={[
              {
                name: "their-team-repo/",
                kind: "dir",
                children: [
                  {
                    name: "CLAUDE.md",
                    note: "pruned, under 200 lines, merged via PR in week 2",
                    accent: "context",
                  },
                  {
                    name: ".claude/",
                    kind: "dir",
                    children: [
                      {
                        name: "skills/ship/SKILL.md",
                        note: "description says what AND when",
                        accent: "skill",
                      },
                      {
                        name: "agents/security-reviewer.md",
                        note: "restricted tools list",
                        accent: "agent",
                      },
                      {
                        name: "settings.json",
                        note: "one hook that they have verified fires",
                        accent: "hook",
                      },
                    ],
                  },
                ],
              },
              {
                name: "the capstone PR",
                note: "plan linked, verification evidence pasted, review findings triaged",
                accent: "accent",
              },
            ]}
            caption="Four files and a pull request. If a graduate cannot show you this a month later, the class was a talk, not a course."
          />

          <SubHeading>Knowledge check</SubHeading>
          <Prose>
            <p>
              Ten minutes, closed-laptop, at the start of the final session. It tests the enumerable
              facts that students get wrong in ways that cause incidents, not trivia.
            </p>
          </Prose>

          <Table
            head={["Question", "Answer"]}
            rows={[
              [
                <>
                  CLAUDE.md says &ldquo;never edit <code>.env</code>&rdquo;. Is that enforcement?
                </>,
                <>
                  No. It is a request. A <code>PreToolUse</code> hook that blocks the edit is
                  enforcement. If students leave believing CLAUDE.md is a security control, you have
                  created a future incident.
                </>,
              ],
              [
                <>How does a skill&rsquo;s context cost differ from CLAUDE.md&rsquo;s?</>,
                <>
                  CLAUDE.md loads its full content into every request. A skill loads its description
                  at session start and its body only when used.
                </>,
              ],
              [
                <>
                  Three hours in, four unrelated tasks deep. <code>/compact</code> or{" "}
                  <code>/clear</code>?
                </>,
                <>
                  <code>/clear</code>. Compaction reads the conversation it summarizes, so compacting
                  a large context is itself a large request; clearing costs nothing.
                </>,
              ],
              [
                <>
                  How many consecutive times can a <code>Stop</code> hook block before Claude Code
                  overrides it?
                </>,
                <>Eight. Then it ends the turn regardless.</>,
              ],
              [
                <>Where do you look to see what is actually in the context window?</>,
                <>
                  <code>/context</code>.
                </>,
              ],
              [
                <>What is the documented ceiling for CLAUDE.md?</>,
                <>
                  Under 200 lines. Past that, important rules get lost in the noise and Claude ignores
                  half of it.
                </>,
              ],
              [
                <>
                  You write a deny rule <code>Write(docs/**)</code>. What happens?
                </>,
                <>
                  It never matches file permission checks. Use <code>Edit(docs/**)</code>. Recent
                  versions warn about this at startup.
                </>,
              ],
              [
                <>
                  What changes about safety when you run <code>claude -p</code> in CI?
                </>,
                <>
                  Trust verification is disabled in non-interactive mode, so unattended runs need a
                  tightly scoped <code>--allowedTools</code>.
                </>,
              ],
              [
                <>When should you skip plan mode?</>,
                <>If you could describe the diff in one sentence.</>,
              ],
            ]}
            caption="Score it out loud as a group. The wrong answers are more instructive than the right ones, and question one is the only one worth arguing about."
            dense
          />
        </Section>

        <Section id="follow-up" title="30, 60, 90 days">
          <Prose>
            <p>
              A class does not create adoption. If there is no shared repo to commit artifacts to and
              no channel where questions land, four excellent sessions produce four weeks of
              enthusiasm and nothing durable. The follow-up below is the minimum that turns a cohort
              into a capability; the org-scale version lives in the{" "}
              <Link href="/teaching/rollout">rollout playbook</Link>.
            </p>
          </Prose>

          <Grid cols={3}>
            <Card eyebrow="Day 30" title="Individual habit">
              <p>
                Every graduate has used it on real work most days. Their CLAUDE.md is merged. The
                class channel has posts from people who were not in the front row.
              </p>
              <p>
                <strong>Signal it is working:</strong> someone other than you answers a question in
                the channel.
              </p>
            </Card>
            <Card eyebrow="Day 60" title="Team artifact">
              <p>
                A shared skill and agent library exists in one repo. At least one hook enforces
                something real. The review policy for AI-assisted PRs is written down rather than
                assumed.
              </p>
              <p>
                <strong>Signal:</strong> repeat usage — the same people coming back, not trying once
                and stopping.
              </p>
            </Card>
            <Card eyebrow="Day 90" title="Org capability">
              <p>
                The library is distributed as a plugin. A second cohort is scheduled and co-taught by
                a graduate of the first. Measurement is on artifacts and process, not throughput.
              </p>
              <p>
                <strong>Signal:</strong> a second champion exists and you are no longer the
                bottleneck.
              </p>
            </Card>
          </Grid>

          <Prose>
            <p>
              Recruit champions from the room on the day, not by email a week later — the people who
              finished the labs fastest and then helped their neighbors are the ones. Anthropic
              publishes a time budget for the role that is worth quoting when you negotiate it with
              their manager: roughly 40 minutes a week, split across posting wins, answering in a
              shared channel, and a weekly show-and-tell thread. The role is meant to be a multiplier
              on existing work, not a second job. An open-ended &ldquo;will you champion this&rdquo;
              gets declined; &ldquo;40 minutes a week, here is the published breakdown&rdquo; gets
              accepted.
            </p>
            <p>
              One boundary to set explicitly in champion training: security and data-handling
              questions go to the administrator. Champions should not improvise those answers, and a
              well-meaning wrong answer in a public channel is very hard to retract.
            </p>
          </Prose>

          <Callout variant="tip" title="Cheapest thing that compounds">
            <p>
              A weekly show-and-tell thread. Every Friday: &ldquo;what did Claude help you with this
              week?&rdquo; No slides, no meeting, about two minutes of your time. It is the single
              highest ratio of adoption to effort in the whole follow-up plan, and it keeps working
              after you stop paying attention to it.
            </p>
          </Callout>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            Teach the constraint, not the feature list. Context fills and quality degrades; every
            other practice is a consequence of that one fact.
          </>,
          <>
            Order the arc by pain: context → loop → commands → skills → subagents → hooks →
            distribution. Each primitive arrives after the room has said the sentence it answers.
          </>,
          <>
            Hooks come sixth because the concept is cheap and the motivation is expensive. Nobody
            writes a hook until they have watched an instruction be honored <em>most</em> of the
            time.
          </>,
          <>
            Run the weekly format if calendars allow — homework on real work is what makes it stick.
            The one-day intensive cannot deliver its own capstone; schedule the grading or drop the
            rubric.
          </>,
          <>
            Assess one merged PR with a plan, runnable verification evidence, and review findings
            triaged rather than obeyed. Never assess lines of code or self-reported speed.
          </>,
          <>
            Plan the demo failure. Two prepared branches, a recorded fallback, and a narrated
            recovery turn the worst five minutes of the day into the best.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Best practices",
            href: "https://code.claude.com/docs/en/best-practices",
            note: "the verification ladder, the 8-block Stop-hook limit, explore/plan/code/commit, the five failure patterns, and 'if you could describe the diff in one sentence, skip the plan'",
          },
          {
            title: "Claude Code docs — Features overview",
            href: "https://code.claude.com/docs/en/features-overview",
            note: "match-features-to-goal and build-your-setup-over-time tables, context cost by feature, the 200-line CLAUDE.md ceiling, and the hook-versus-skill disambiguation",
          },
          {
            title: "Claude Code docs — Costs",
            href: "https://code.claude.com/docs/en/costs",
            note: "the test-output filter hook used as the week-3 lab, and the rate-limit guidance that explicitly names live training sessions with large groups",
          },
          {
            title: "Claude Code docs — Hooks",
            href: "https://code.claude.com/docs/en/hooks",
            note: "events, matchers, the JSON contract and updatedInput rewriting",
          },
          {
            title: "Claude Code docs — Skills",
            href: "https://code.claude.com/docs/en/skills",
            note: "SKILL.md frontmatter, the commands-merged-into-skills note, and the 'use hooks to enforce' escalation",
          },
          {
            title: "Claude Code docs — Subagents",
            href: "https://code.claude.com/docs/en/sub-agents",
            note: "frontmatter fields, restricted tool lists, and what a subagent loads at startup",
          },
          {
            title: "Claude Code docs — Champion kit",
            href: "https://code.claude.com/docs/en/champion-kit",
            note: "the ~40 minutes/week time budget, the 30-day playbook with behavioral success signals, and the objection-handling script",
          },
          {
            title: "Claude Code docs — Communications kit",
            href: "https://code.claude.com/docs/en/communications-kit",
            note: "pre-launch checklist, the drip campaign that doubles as an async curriculum, and the four-habits closing slide",
          },
          {
            title: "Claude Code docs — Commands reference",
            href: "https://code.claude.com/docs/en/commands",
            note: "verified /context, /clear, /compact, /rewind, /goal, /hooks and the v2.1.198 removal of the /agents wizard",
          },
          {
            title: "Anthropic Academy — Claude Code in Action",
            href: "https://anthropic.skilljar.com/claude-code-in-action",
            note: "the steer → configure → automate → verify module structure and stated audience; the catalog at anthropic.skilljar.com also lists Claude Code 101, Introduction to agent skills, Introduction to subagents and Introduction to Model Context Protocol",
          },
          {
            title: "DeepLearning.AI — Claude Code: A Highly Agentic Coding Assistant",
            href: "https://learn.deeplearning.ai/courses/claude-code-a-highly-agentic-coding-assistant/lesson/66b35/introduction",
            note: "lesson list, worktree parallelism and the Figma-mockup capstone, taught by Elie Schoppik with Andrew Ng",
          },
          {
            title: "METR — Measuring the impact of early-2025 AI on experienced developers",
            href: "https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/",
            note: "the 19% slowdown result and the forecast-versus-outcome perception gap",
          },
          {
            title: "METR — Changing our developer productivity experiment design",
            href: "https://metr.org/blog/2026-02-24-uplift-update/",
            note: "updated late-2025 cohorts, the confidence intervals that cross zero, and the self-selection bias the authors disclose",
          },
          {
            title: "DORA — State of AI-assisted Software Development 2025",
            href: "https://dora.dev/dora-report-2025/",
            note: "the amplifier thesis and individual throughput up while delivery stays flat",
          },
        ]}
      />

      <PageNav href="/teaching/curriculum" />
    </>
  );
}
