import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader,
  Section,
  SubHeading,
  Prose,
  Callout,
  Table,
  Card,
  Grid,
  StatGrid,
  Kbd,
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { AgentLoop } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "What Claude Code is",
  description:
    "The mental model behind Claude Code: the agent loop, the difference between the model and the harness, what it can actually see, and where it genuinely fails.",
};

const FIRST_RUN = `cd your-project
claude

# then just talk to it
> what does this project do?
> where does the checkout flow start?
> run the tests and tell me what's failing`;

const UNIX_PIPES = `# Analyze recent log output
tail -200 app.log | claude -p "Slack me if you see any anomalies"

# Automate translations in CI
claude -p "translate new strings into French and raise a PR for review"

# Bulk operations across files
git diff main --name-only | claude -p "review these changed files for security issues"`;

const VAGUE_PROMPT = `fix the bug`;

const SPECIFIC_PROMPT = `The checkout flow is broken for users with expired cards.
Check src/payments/ for the issue, especially token refresh.
Write a failing test first, then fix it.`;

const VERIFIABLE_PROMPT = `Implement validateEmail. Test cases: 'user@example.com' → true,
'invalid' → false, 'user@.com' → false. Run the tests after.`;

const CONTEXT_CHECK = `/context      # what is in the window right now, and what is eating it
/clear        # throw the conversation away, keep the project
/usage        # token and cost breakdown, attributed by skill / subagent / MCP server`;

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Start here"
        title="What Claude Code is"
        minutes={12}
        accent="accent"
        tags={["mental model", "agent loop", "surfaces"]}
        lede={
          <>
            Claude Code is an agentic coding tool: you describe an outcome, it reads your code, runs
            your commands, and checks its own work in a loop. Understand that loop and every other
            page on this site becomes a footnote to it.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="definition" title="The one-paragraph version">
          <Prose>
            <p>
              Anthropic&rsquo;s own definition is short enough to memorize:{" "}
              <em>
                an agentic coding tool that reads your codebase, edits files, runs commands, and
                integrates with your development tools
              </em>
              . It runs in your terminal, in VS Code and JetBrains, in a desktop app, in a browser,
              in Slack, and in CI. All of those surfaces drive the same engine, so your{" "}
              <code>CLAUDE.md</code>, your settings, and your MCP servers follow you across them.
            </p>
            <p>
              The important word is <strong>agentic</strong>. A completion tool suggests the next few
              tokens and waits. Claude Code takes a goal and then decides, on its own, to grep for a
              symbol, read four files, run the test suite, edit two of them, and run the tests again.
              Anthropic&rsquo;s analysis of roughly 400,000 real sessions found that a single user
              prompt triggers <strong>around ten actions</strong> on average. You are not driving
              keystrokes. You are delegating and reviewing.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={FIRST_RUN}
            caption="There is no project format to adopt and no index to build. You cd into a repo and start talking."
          />

          <Callout variant="key" title="The framing to install on day one">
            <p>
              Instead of writing code yourself and asking Claude to review it, you describe what you
              want and Claude figures out how to build it. Most bad first weeks come from people
              using an agent as if it were autocomplete with a chat box bolted on.
            </p>
          </Callout>
        </Section>

        <Section id="surfaces" title="The surfaces, and why the terminal one is the real one">
          <Prose>
            <p>
              The docs are explicit that the interface changes how you see the work, not what the
              work is: the underlying agentic loop is identical everywhere. Pick a surface for
              ergonomics, not capability.
            </p>
          </Prose>

          <Table
            head={["Surface", "Where your code runs", "Worth knowing"]}
            rows={[
              [
                <>Terminal CLI</>,
                <>Your machine</>,
                <>
                  The baseline, and the only surface that composes with the rest of your shell. It
                  and VS Code are the two that support third-party providers (Bedrock, Google Cloud,
                  Microsoft Foundry).
                </>,
              ],
              [
                <>VS Code / JetBrains</>,
                <>Your machine</>,
                <>
                  Inline diffs, @-mentions with line ranges, plan review. The JetBrains plugin
                  requires the CLI installed separately.
                </>,
              ],
              [
                <>Desktop app</>,
                <>Your machine</>,
                <>
                  Visual diff review, several sessions side by side, scheduled tasks. Requires a paid
                  claude.ai subscription.
                </>,
              ],
              [
                <>Web &amp; mobile</>,
                <>Anthropic-managed VMs</>,
                <>
                  <code>claude.ai/code</code>. Good for long jobs on repos you do not have locally;
                  Claude pushes a branch and you review the diff.
                </>,
              ],
              [
                <>Remote Control</>,
                <>Your machine, driven from a browser</>,
                <>Execution and files stay local while you steer from a phone or another device.</>,
              ],
              [
                <>Slack, GitHub Actions, GitLab CI</>,
                <>Their runners</>,
                <>
                  Where automation lives: PR review, issue triage, scheduled audits. No human in the
                  loop, so permissions matter far more.
                </>,
              ],
            ]}
            caption="Three execution environments (local, cloud, remote-control) crossed with a handful of interfaces. The loop is the same in all of them."
          />

          <Prose>
            <p>
              The terminal matters because of what it drags in with it. Claude Code is composable and
              follows the Unix philosophy: it reads stdin, writes stdout, and exits with a status
              code, which means it slots into every pipeline you already have. That property is why
              a one-line change in a Makefile can turn an interactive habit into an automated check.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={UNIX_PIPES}
            caption="Straight from the docs. The -p flag runs a single query non-interactively and exits."
          />

          <Prose>
            <p>
              It is also worth being clear about what Claude Code deliberately does <em>not</em> do.
              It does not replace your test runner, your linter, your package manager, your git
              client, or your CI. It drives them. There is no proprietary index of your repository,
              no required project manifest, no server to stand up. Configuration is markdown and
              JSON files you commit next to your code. That low-level, work-with-what-you-have
              posture is the reason two teams can use it in completely different ways and both be
              doing it right — and also the reason the tool gives you very little guidance out of
              the box. You supply the workflow.
            </p>
          </Prose>
        </Section>

        <Section id="the-loop" title="The loop everything else hangs off" kicker="THE CENTERPIECE">
          <Prose>
            <p>
              Anthropic describes a turn as three blended phases: <strong>gather context</strong>,{" "}
              <strong>take action</strong>, <strong>verify results</strong>. Add the two things you
              control — stating the goal at the front, and the permission gate in the middle — and
              you get the five-step picture this whole site is organized around.
            </p>
          </Prose>

          <AgentLoop />

          <Prose>
            <p>
              Now the claim that makes the rest of the course cheap to learn:{" "}
              <strong>
                every configuration primitive in Claude Code is an intervention at exactly one of
                those five points.
              </strong>{" "}
              Not a separate feature to memorize. A knob on a step you already understand.
            </p>
          </Prose>

          <Table
            head={["Loop step", "What intervenes there", "Deep dive"]}
            rows={[
              [
                <>1. You state a goal</>,
                <>
                  Slash commands and manually-invoked skills give the goal a name and arguments. Plan
                  mode changes what a goal is allowed to produce.
                </>,
                <>
                  <Link href="/building/slash-commands">Slash commands</Link>
                </>,
              ],
              [
                <>2. Claude gathers context</>,
                <>
                  <code>CLAUDE.md</code> is context that is always there. Skills are context that
                  arrives when relevant. MCP servers add places context can come from.
                </>,
                <>
                  <Link href="/foundations/context">Context</Link>,{" "}
                  <Link href="/building/skills">Skills</Link>
                </>,
              ],
              [
                <>2 + 3. Who does the gathering and proposing</>,
                <>
                  A subagent swaps in a different system prompt, a different tool set, and a fresh
                  context window. The reading happens somewhere that is not your window.
                </>,
                <>
                  <Link href="/building/subagents">Subagents</Link>
                </>,
              ],
              [
                <>4. Permissions gate the actions</>,
                <>
                  <code>allow</code> / <code>ask</code> / <code>deny</code> rules, permission modes,
                  the OS sandbox, and <code>PreToolUse</code> hooks that can veto a call outright.
                </>,
                <>
                  <Link href="/foundations/permissions">Permissions</Link>,{" "}
                  <Link href="/building/hooks">Hooks</Link>
                </>,
              ],
              [
                <>5. Results feed back in</>,
                <>
                  <code>PostToolUse</code> hooks inject output Claude must react to. So does every
                  test, type check, and screenshot you give it.
                </>,
                <>
                  <Link href="/building/hooks">Hooks</Link>
                </>,
              ],
            ]}
            caption="If you can place a feature on this table, you understand it well enough to decide whether you need it."
          />

          <Callout variant="class" title="Teach it as one slide, not seven">
            <p>
              Learners who meet skills, hooks, subagents and MCP as a flat list of features build a
              flat mental model and then guess. Learners who meet them as five labeled points on a
              loop can reason about a primitive they have never used. When someone later asks
              &ldquo;should this be a hook or a skill?&rdquo;, the answer is a question about which
              step they want to change — which is exactly what{" "}
              <Link href="/foundations/choosing">Which primitive do I use?</Link> works through.
            </p>
          </Callout>
        </Section>

        <Section id="model-and-harness" title="The model and the harness are different products">
          <Prose>
            <p>
              This distinction resolves an enormous number of confused questions, so it is worth
              being precise. The docs put it plainly: Claude Code serves as the{" "}
              <strong>agentic harness</strong> around Claude, providing the tools, context
              management, and execution environment that turn a language model into a capable coding
              agent.
            </p>
          </Prose>

          <Grid cols={2}>
            <Card eyebrow="The model" title="Claude — Opus, Sonnet, Haiku" accent="accent">
              <p>
                Does the reasoning. Reads code, forms a hypothesis, decides which tool to call next,
                writes the diff. Switch it with <code>/model</code> mid-session. Sonnet handles most
                coding work; Opus buys stronger reasoning on genuinely hard architectural calls.
              </p>
            </Card>
            <Card eyebrow="The harness" title="Claude Code — the CLI and its config" accent="hook">
              <p>
                Defines the tools, decides what lands in the context window, enforces permissions,
                runs hooks, spawns subagents, snapshots files before edits. Everything you configure
                in this course is harness, not model.
              </p>
            </Card>
          </Grid>

          <Prose>
            <p>
              Why it matters in practice: when output is bad, the fix is almost never &ldquo;use a
              bigger model.&rdquo; It is that the harness fed the model the wrong context, or gave it
              no way to check its answer, or let 200 turns of failed attempts pile up in the window.
              Model upgrades arrive on their own schedule. Harness quality is the part you own, and
              it is where the leverage is.
            </p>
          </Prose>
        </Section>

        <Section id="what-it-sees" title="What it can see — and the thing everyone gets wrong">
          <Prose>
            <p>
              When you run <code>claude</code> in a directory, it gains access to files in that
              directory and below (plus anywhere else with your permission), your terminal and every
              command you could run in it, your git state, your <code>CLAUDE.md</code>, and whatever
              extensions you configured. Because it can see the whole project, it works across the
              whole project — coordinated edits in six files, not suggestions in the one you happen
              to have open.
            </p>
            <p>
              Here is the part that trips people up.{" "}
              <strong>Access to your repo is not the same as your repo being in context.</strong>{" "}
              Claude Code reads files as needed — you do not manually add context, and it does not
              pre-load your codebase. Each read is a deliberate tool call, and each one consumes part
              of a finite context window. A 40,000-file monorepo does not fit and was never going
              to.
            </p>
          </Prose>

          <Callout variant="warn" title="The two failure modes this produces">
            <ul>
              <li>
                <strong>Under-reading.</strong> Claude answers confidently about code it never
                opened, because your question implied it already knew. It is guessing from names and
                conventions. Ask it which files it read; make it show you.
              </li>
              <li>
                <strong>Over-reading.</strong> You say &ldquo;investigate the auth system&rdquo; with
                no scope, it reads a hundred files, and the window is full before any work starts.
                The documented fix is to scope investigations narrowly or hand them to a subagent so
                the reading never enters your context.
              </li>
            </ul>
          </Callout>

          <Prose>
            <p>
              The context window holds your conversation history, file contents, command output,{" "}
              <code>CLAUDE.md</code>, auto memory, loaded skills, and system instructions. As it
              fills, Claude Code clears older tool output first, then summarizes the conversation.
              Your requests and key snippets survive; detailed instructions from early in the
              conversation may not. That single sentence is the reason persistent rules belong in{" "}
              <code>CLAUDE.md</code> rather than in something you said twenty turns ago.
            </p>
            <p>
              Sessions are independent. Each new one starts with a fresh window and none of the
              previous conversation. Claude carries things forward only through auto memory and files
              you wrote down.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={CONTEXT_CHECK}
            caption="Run /context in your own session in the first ten minutes. Seeing the real numbers does more than any explanation."
          />

          <Prose>
            <p>
              <Link href="/foundations/context">Context engineering</Link> is a whole page, because
              the single constraint that generates almost every best practice in this course is:{" "}
              <em>the context window fills up, and performance degrades as it does.</em>
            </p>
          </Prose>
        </Section>

        <Section id="a-session" title="What a good session actually looks like">
          <Prose>
            <p>
              Specificity is not politeness, it is throughput. The docs are blunt about it: vague
              prompts work, but you will spend more time steering. Compare the two framings of the
              identical task.
            </p>
          </Prose>

          <Grid cols={2}>
            <Card eyebrow="Costs you three turns" title="No anchor, no check" accent="accent">
              <CodeBlock lang="text" code={VAGUE_PROMPT} tone="bad" copy={false} />
              <p>
                Claude has to guess which bug, search broadly to find it, and has nothing to test its
                answer against.
              </p>
            </Card>
            <Card eyebrow="Often lands first try" title="Symptom, location, and a gate" accent="accent">
              <CodeBlock lang="text" code={SPECIFIC_PROMPT} tone="good" copy={false} />
              <p>
                Three pieces of work you did instead of it: what is broken, where to look, and how
                you will both know it is fixed.
              </p>
            </Card>
          </Grid>

          <Transcript
            title="claude — src/payments"
            lines={[
              {
                kind: "user",
                text: "The checkout flow is broken for users with expired cards. Check src/payments/, especially token refresh. Write a failing test first, then fix it.",
              },
              { kind: "tool", text: 'Grep  "refreshToken" src/payments/ — 6 matches in 3 files' },
              { kind: "tool", text: "Read  src/payments/tokens.ts (142 lines)" },
              {
                kind: "claude",
                text: "refreshCard() returns early when expiry < now, so the retry path never runs. Writing the failing test first.",
              },
              { kind: "tool", text: "Write src/payments/__tests__/tokens.expired.test.ts" },
              { kind: "cmd", text: "npm test -- tokens.expired" },
              { kind: "note", text: "1 failing — expected retry() to have been called" },
              { kind: "tool", text: "Edit  src/payments/tokens.ts  +6 −2" },
              { kind: "cmd", text: "npm test -- src/payments" },
              { kind: "note", text: "24 passing, 0 failing" },
              {
                kind: "claude",
                text: "Fixed. The early return skipped the retry for cards that expired mid-session. Test lives at tokens.expired.test.ts. Want me to commit?",
              },
            ]}
            caption="Nine tool calls off one prompt, and the turn ends on a green test rather than on Claude's opinion of its own work. That last part is what makes it reviewable."
          />

          <Prose>
            <p>Now the same task, badly framed. This is what a bad session looks like.</p>
          </Prose>

          <Transcript
            title="claude — the kitchen sink"
            lines={[
              { kind: "user", text: "the checkout is broken, fix it" },
              { kind: "tool", text: "Read  README.md" },
              { kind: "tool", text: 'Grep  "checkout" — 214 matches across 61 files' },
              { kind: "tool", text: "Read  src/checkout/index.ts, src/checkout/cart.ts, src/api/orders.ts, +9 more" },
              {
                kind: "claude",
                text: "I found several potential issues. I added null checks in cart.ts, wrapped the order call in try/catch, and introduced a retry helper.",
              },
              { kind: "user", text: "no, that's not it" },
              { kind: "claude", text: "You're right, let me try a different approach." },
              { kind: "user", text: "still wrong" },
              { kind: "note", text: "context 71% full · no test has been run · 4 files modified" },
            ]}
            caption="Nothing here is a bug in the tool. The prompt had no anchor and no verification, so the loop had nothing to close against and defaulted to plausible-looking defensive code."
          />

          <Callout variant="danger" title="The trust-then-verify gap">
            <p>
              The documented failure mode with the highest cost: Claude produces a plausible-looking
              implementation that does not handle edge cases, and it reads as correct because it is
              well-structured and confident. The fix is not more careful reading. It is that every
              task should come with something that can fail — a test, a script, a screenshot, a type
              check. <strong>If you cannot verify it, do not ship it.</strong>
            </p>
          </Callout>

          <CodeBlock
            lang="text"
            code={VERIFIABLE_PROMPT}
            tone="good"
            label="Verifiable"
            caption="Docs example. The test cases are in the prompt, so the loop has a gate before it ever reaches you."
          />

          <Prose>
            <p>
              And when it does go sideways: after two failed corrections, stop correcting.{" "}
              <code>/clear</code> and write a better opening prompt using what you just learned. A
              third correction lands in a context window that is now full of two wrong approaches,
              which is precisely the material the model will draw on.
            </p>
          </Prose>
        </Section>

        <Section id="not" title="Three things it is not">
          <SubHeading>Not autocomplete</SubHeading>
          <Prose>
            <p>
              Inline assistants see the current file and predict the next lines. Claude Code searches,
              reads across files, runs your build, and reacts to the output. The unit of work is a
              task with an outcome, not a line with a suggestion. If you find yourself accepting or
              rejecting single suggestions, you are holding it wrong.
            </p>
          </Prose>

          <SubHeading>Not a chatbot with file access</SubHeading>
          <Prose>
            <p>
              The distinguishing feature is not that it can read your repo. It is that it takes
              actions with real consequences: it runs shell commands, mutates files, hits your
              database if you let it, and pushes branches. File edits are checkpointed and reversible
              with <Kbd>Esc</Kbd> <Kbd>Esc</Kbd>, but actions that touch remote systems — databases,
              APIs, deployments — cannot be undone. That asymmetry is exactly why the permission
              system exists and why the fourth step of the loop is a gate rather than a formality.
            </p>
          </Prose>

          <SubHeading>Not deterministic</SubHeading>
          <Prose>
            <p>
              Run the same prompt twice and you will get two different paths and sometimes two
              different answers. More importantly, everything you write in prose is{" "}
              <em>advisory</em>. The docs say it directly: unlike CLAUDE.md instructions, which are
              advisory, hooks are deterministic and guarantee the action happens. If a rule must hold
              100% of the time, it belongs in a hook, a permission deny rule, a CI check, or a test —
              never in a paragraph you hope gets read.
            </p>
          </Prose>

          <Callout variant="warn" title="The instructor-side version of this mistake">
            <p>
              If your team leaves an onboarding session believing <code>CLAUDE.md</code> is a
              security control, you have created a future incident. It is a prompt. It competes for
              attention with everything else in the window, and the docs&rsquo; own troubleshooting
              advice for &ldquo;Claude keeps ignoring my rule&rdquo; is that the file is probably too
              long and the rule got lost in it.
            </p>
          </Callout>
        </Section>

        <Section id="strong-weak" title="Where it is genuinely strong, and where it is not">
          <Prose>
            <p>
              The honest summary is that Claude Code is strong wherever there is a{" "}
              <strong>feedback signal it can act on</strong>, and weak wherever there is not. Almost
              every reported success and failure sorts cleanly along that axis.
            </p>
          </Prose>

          <Table
            head={["Strong", "Weak"]}
            rows={[
              [
                <>
                  Well-specified changes in a codebase with tests. The test suite is the loop&rsquo;s
                  fifth step and it closes on its own.
                </>,
                <>
                  Ambiguous requirements. If you cannot say what &ldquo;done&rdquo; means, neither
                  can it, and it will produce something confident and wrong.
                </>,
              ],
              [
                <>
                  Codebase archaeology. &ldquo;Where does X get set?&rdquo;, &ldquo;what breaks if I
                  change this signature?&rdquo; — grep plus reading, which is exactly its shape.
                </>,
                <>
                  Novel architecture decisions. It will happily propose an answer; nothing in the
                  loop can tell it whether that answer will still be right in a year.
                </>,
              ],
              [
                <>
                  Mechanical breadth: a lint rule across 300 files, a codemod, a dependency bump, a
                  test-writing pass over untested code.
                </>,
                <>
                  Anything with no verifiable output. Prose quality, API design taste, performance
                  work without a benchmark.
                </>,
              ],
              [
                <>
                  Reproduce-then-fix bugs. Paste the stack trace or the failing test; do not
                  paraphrase it.
                </>,
                <>
                  Deep, unfamiliar systems work. One public account records seven hours lost to a
                  dependency-removal attempt because the research never went deep enough through the
                  dependency tree.
                </>,
              ],
              [
                <>
                  Onboarding to an unfamiliar repo — one of the most consistently reported wins
                  across Anthropic&rsquo;s own teams.
                </>,
                <>
                  Brownfield complexity in general. You still need at least one person who is an
                  expert in the codebase, and reviewing what the agent produced is real work.
                </>,
              ],
            ]}
            caption="The one-line test before you delegate: what will tell us this is wrong, and how fast?"
          />

          <SubHeading id="metr">The skeptical evidence, presented properly</SubHeading>
          <Prose>
            <p>
              A course that shows only vendor numbers loses the senior engineers in the room, and
              they are the adoption you most need. So here is the study everyone cites. METR ran a
              randomized controlled trial with 16 experienced open-source developers on repositories
              averaging 22k+ stars and over a million lines, across 246 real issues, in early 2025.
              Allowing AI tools <strong>increased</strong> completion time by 19%.
            </p>
            <p>
              The finding that actually matters is the perception gap. Those developers forecast a
              24% speedup beforehand. After finishing, they still estimated a 20% speedup. They were
              19% slower. Self-reported productivity was wrong by roughly 40 percentage points, in
              the confident direction.
            </p>
            <p>
              The follow-up is the part almost nobody cites, and it cuts both ways. In February 2026
              METR published a redesign of the experiment with updated cohorts:
            </p>
          </Prose>

          <Table
            head={["Cohort", "Effect", "Confidence interval"]}
            rows={[
              [<>Early 2025 (the famous result)</>, <>19% slowdown</>, <>+2% to +39%</>],
              [<>Late 2025, original developers</>, <>18% speedup</>, <>&minus;38% to +9%</>],
              [<>Late 2025, new developers</>, <>4% speedup</>, <>&minus;15% to +9%</>],
            ]}
            caption="Note the sign flip — and note that both late-2025 intervals cross zero, so neither is a clean win either."
            dense
          />

          <Prose>
            <p>
              METR also reported that 30% to 50% of developers chose not to submit some tasks because
              they did not want to do them without AI, which biases the estimate downward, and the
              authors say the results likely underestimate the true speedup among the most
              enthusiastic adopters. The DORA 2025 research lands on a compatible framing: AI&rsquo;s
              primary role is as an amplifier, magnifying an organization&rsquo;s existing strengths
              and weaknesses.
            </p>
            <p>
              The lesson is not &ldquo;AI is slow&rdquo; or &ldquo;AI is fast.&rdquo; It is that{" "}
              <strong>self-reported productivity is unreliable in both directions</strong>, which is
              the entire argument for building verification loops instead of trusting how a session
              felt.
            </p>
          </Prose>

          <SubHeading>What separates experts from novices</SubHeading>
          <Prose>
            <p>
              Anthropic&rsquo;s privacy-preserving study of ~400,000 sessions from ~235,000 users
              (October 2025 to April 2026) found the gap is not where you would guess.
            </p>
          </Prose>

          <StatGrid
            stats={[
              {
                value: "70 / 20",
                label: "Planning vs execution decisions",
                note: "Users make ~70% of planning decisions but only ~20% of execution decisions",
              },
              {
                value: "~10",
                label: "Claude actions per prompt",
                note: "In a session averaging about four back-and-forth turns",
              },
              {
                value: "15% vs 4%",
                label: "Recovery after an error",
                note: "Verified success once a session hits trouble: expert vs novice",
              },
              {
                value: "5–7% vs 19%",
                label: "Abandonment rate",
                note: "Experienced users abandon derailed sessions far less often",
              },
            ]}
          />

          <Prose>
            <p>
              First-attempt success differs much less than you would expect. The expertise gap is
              concentrated in <strong>recovery</strong> — what you do when the session goes wrong.
              That is a learnable skill, and most of this site is about it.
            </p>
          </Prose>
        </Section>

        <Section id="how-to-read" title="How to read this site">
          <Prose>
            <p>
              Everything here derives from the loop you just met, plus one constraint: the context
              window fills up and quality degrades as it does. Read in this order and each page
              answers a question the previous one raised.
            </p>
            <ul>
              <li>
                <strong>
                  <Link href="/foundations/setup">Install and first session</Link>
                </strong>{" "}
                — get a working install, pick a permission mode, know where config lives.
              </li>
              <li>
                <strong>
                  <Link href="/foundations/core-loop">The session loop in practice</Link>
                </strong>{" "}
                — explore, plan, code, verify, and when to skip planning.
              </li>
              <li>
                <strong>
                  <Link href="/foundations/context">Context engineering</Link>
                </strong>{" "}
                — the constraint itself, and the moves that manage it.
              </li>
              <li>
                <strong>
                  <Link href="/foundations/permissions">Permissions and safety</Link>
                </strong>{" "}
                — step 4 of the loop, in detail.
              </li>
              <li>
                <strong>
                  <Link href="/foundations/choosing">Which primitive do I use?</Link>
                </strong>{" "}
                — the decision rule before you build anything. Read it before the Building section,
                not after.
              </li>
              <li>
                <strong>
                  <Link href="/building/subagents">Building</Link>
                </strong>{" "}
                — one page per primitive: subagents, skills, hooks, slash commands, MCP, plugins.
              </li>
              <li>
                <strong>
                  <Link href="/use-cases">Use cases</Link>
                </strong>{" "}
                — the same primitives applied to real work, from onboarding to release engineering.
              </li>
              <li>
                <strong>
                  <Link href="/labs">Labs</Link>
                </strong>{" "}
                and{" "}
                <strong>
                  <Link href="/teaching/curriculum">Teaching</Link>
                </strong>{" "}
                — exercises, and the material for running this as a class.
              </li>
            </ul>
          </Prose>

          <Callout variant="tip" title="Do the smallest useful thing first">
            <p>
              Do not build machinery before you have felt the problem it solves. Work by hand until
              something annoys you twice. Nearly every over-engineered Claude Code setup started with
              somebody reading a features list on day one instead of using the tool for a week.
            </p>
          </Callout>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            Claude Code is an agentic tool: you give it a goal, it gathers context, acts, and
            verifies, chaining roughly ten actions per prompt. It is not autocomplete and not a chat
            window with file access.
          </>,
          <>
            Every primitive is an intervention at one of five loop steps.{" "}
            <code>CLAUDE.md</code> and skills shape step 2, subagents change who does steps 2 and 3,
            permissions and hooks gate step 4, hooks and tests feed step 5.
          </>,
          <>
            The model reasons; the harness supplies tools, context, and enforcement. Bad output is
            usually a harness problem, and the harness is the part you own.
          </>,
          <>
            It has access to your whole repo but reads files on demand into a finite window. Access
            is not context, and the window is the resource that governs quality.
          </>,
          <>
            Strong where a failure signal exists (tests, types, stack traces, screenshots). Weak on
            ambiguity, novel architecture, and anything with nothing to check against.
          </>,
          <>
            Prose is advisory. If it must happen every time, it is a hook, a deny rule, or a CI
            check. See <Link href="/foundations/choosing">Which primitive do I use?</Link>
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — How Claude Code works",
            href: "https://code.claude.com/docs/en/how-claude-code-works",
            note: "the agentic loop, the model/harness split, what Claude can access, the context window, checkpoints and permission modes",
          },
          {
            title: "Claude Code docs — Overview",
            href: "https://code.claude.com/docs/en/overview",
            note: "the product definition, the surface list, and the Unix-composability examples",
          },
          {
            title: "Claude Code docs — Quickstart",
            href: "https://code.claude.com/docs/en/quickstart",
            note: "first session, essential commands, and 'Claude Code reads your project files as needed'",
          },
          {
            title: "Claude Code docs — Best practices",
            href: "https://code.claude.com/docs/en/best-practices",
            note: "the five common failure patterns, verification, and the context-window constraint",
          },
          {
            title: "Claude Code docs — Memory (CLAUDE.md)",
            href: "https://code.claude.com/docs/en/memory",
            note: "what belongs in CLAUDE.md, auto memory, and why an over-long file gets ignored",
          },
          {
            title: "Claude Code docs — Feature availability",
            href: "https://code.claude.com/docs/en/feature-availability",
            note: "which surfaces need which plan, and what is available on cloud sessions",
          },
          {
            title: "Anthropic Research — How Claude Code is used in practice",
            href: "https://www.anthropic.com/research/claude-code-expertise",
            note: "~400k sessions, ~235k users: actions per prompt, the 70/20 decision split, and the expertise gap in recovery",
          },
          {
            title: "METR — Measuring the impact of early-2025 AI on experienced open-source developer productivity",
            href: "https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/",
            note: "the 19% slowdown RCT and the perception gap",
          },
          {
            title: "METR — We are changing our developer productivity experiment design",
            href: "https://metr.org/blog/2026-02-24-uplift-update/",
            note: "the late-2025 cohorts, the wide confidence intervals, and the self-selection bias the authors found",
          },
          {
            title: "DORA — State of AI-assisted Software Development 2025",
            href: "https://dora.dev/dora-report-2025/",
            note: "the amplifier thesis: AI magnifies an organization's existing strengths and weaknesses",
          },
          {
            title: "Anthropic — How Anthropic teams use Claude Code",
            href: "https://claude.com/blog/how-anthropic-teams-use-claude-code",
            note: "vendor self-report, but the qualitative patterns (onboarding, incident triage) are the most consistent signal in it",
          },
          {
            title: "Claude Code docs — Hooks",
            href: "https://code.claude.com/docs/en/hooks",
            note: "'unlike CLAUDE.md instructions which are advisory, hooks are deterministic'",
          },
        ]}
      />

      <PageNav href="/foundations/what-is-claude-code" />
    </>
  );
}
