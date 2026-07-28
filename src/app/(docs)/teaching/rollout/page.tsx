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
  Card,
  Grid,
  Checklist,
  Quote,
  StatGrid,
  FileTree,
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock } from "@/components/CodeBlock";

export const metadata: Metadata = {
  title: "Rollout playbook",
  description:
    "Pilot to org-wide: how to pick the pilot, what a team plan costs, what actually drives spend, the evidence on both sides, and the metrics that do not get gamed.",
};

const PILOT_BASELINE = `# Capture the baseline BEFORE the first install.
# You cannot reconstruct it afterwards without an argument.

gh pr list \\
  --repo acme/payments-api \\
  --state merged \\
  --limit 500 \\
  --json number,title,createdAt,mergedAt,additions,deletions,reviews \\
  > baseline-pre-pilot.json

# Run the identical query on day 45 into baseline-day45.json.
# The numbers you compare are cycle time (createdAt -> mergedAt) and
# review turnaround. Not additions. Never additions.`;

const COST_HOOK_SETTINGS = `{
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

const COST_HOOK_SCRIPT = `#!/bin/bash
input=$(cat)
cmd=$(echo "$input" | jq -r '.tool_input.command')

# If running tests, filter to show only failures
if [[ "$cmd" =~ ^(npm test|pytest|go test) ]]; then
  filtered_cmd="$cmd 2>&1 | grep -A 5 -E '(FAIL|ERROR|error:)' | head -100"
  echo "{\\"hookSpecificOutput\\":{\\"hookEventName\\":\\"PreToolUse\\",\\"permissionDecision\\":\\"allow\\",\\"updatedInput\\":{\\"command\\":\\"$filtered_cmd\\"}}}"
else
  echo "{}"
fi`;

const USAGE_OUTPUT = `Total cost:            $0.55
Total duration (API):  6m 20s
Total duration (wall): 6h 33m 10s
Total code changes:    0 lines added, 0 lines removed
Usage by model:
   claude-sonnet-4-6:  1.2k input, 5.3k output, 940.0k cache read, 50.0k cache write ($0.55)`;

const ADOPTION_QUERY = `# Numerator: merged PRs that contain Claude Code-assisted lines.
# The label is applied automatically once the GitHub app is installed
# and analytics is enabled on a Team or Enterprise org.
gh pr list --repo acme/payments-api --state merged --limit 500 \\
  --label claude-code-assisted --json number,mergedAt | jq 'length'

# Denominator: all merged PRs over the same window.
gh pr list --repo acme/payments-api --state merged --limit 500 \\
  --json number,mergedAt | jq 'length'

# Report the ratio. A numerator on its own is a vanity metric, and
# everyone in the room knows it.`;

const TEAM_SETTINGS = `{
  "permissions": {
    "allow": [
      "Bash(pnpm test:*)",
      "Bash(pnpm lint:*)",
      "Bash(pnpm typecheck)",
      "Bash(git status)",
      "Bash(git diff:*)"
    ],
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Read(./secrets/**)",
      "Bash(git push:*)"
    ]
  }
}`;

const MARKETPLACE = `{
  "name": "company-tools",
  "owner": {
    "name": "DevTools Team",
    "email": "devtools@example.com"
  },
  "plugins": [
    {
      "name": "code-formatter",
      "source": "./plugins/formatter",
      "description": "Automatic code formatting on save",
      "version": "2.1.0",
      "author": {
        "name": "DevTools Team"
      }
    },
    {
      "name": "deployment-tools",
      "source": {
        "source": "github",
        "repo": "company/deploy-plugin"
      },
      "description": "Deployment automation tools"
    }
  ]
}`;

const PR_TEMPLATE = `## What changed

<!-- One paragraph. Assume the reviewer has not read the ticket. -->

## How it was verified

<!-- Paste the test output or the command you ran. Not "tests pass". -->

## AI assistance

- [ ] An AI coding assistant contributed to this change
- [ ] I have read every line of this diff and can explain why each one is there
- [ ] This change touches auth, payments, migrations or infrastructure
      (if checked, a second human reviewer is required)`;

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Run the class"
        title="Rollout playbook"
        minutes={20}
        accent="accent"
        tags={["pilot", "licensing", "evidence", "30/60/90"]}
        lede={
          <>
            This page is for the person who has to stand in front of a budget holder and a room of
            skeptical senior engineers and justify the spend. It covers choosing a pilot, what a
            team plan actually costs, the evidence on both sides including the study that says the
            tool made experienced developers slower, and a set of metrics you would still defend six
            months later.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="pilot" title="Choose a pilot that can fail in public" kicker="Days 1–30">
          <Prose>
            <p>
              Most pilots fail at selection, not at execution. The two classic errors are picking
              the team that is already excited (their result does not generalize) and picking a
              greenfield service (the tool looks great on code that has no history and no
              constraints). Pick the boring thing you actually have to maintain.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="One team, whole team, 6–12 engineers">
              Not the platform team. Platform engineers will spend the pilot building machinery
              instead of using the tool, and you will end up measuring their taste in abstractions.
              Take the whole team rather than volunteers: a pilot run by the enthusiastic half
              produces a number you cannot extrapolate, and the interesting data comes from the
              engineer who does not want to be there.
            </Step>
            <Step n={2} title="One repo, with tests that gate merges">
              The agent{"'"}s value is bounded by how fast it can find out it was wrong. A repo with
              a green-in-ten-minutes test suite and CI that actually blocks merges gives you a real
              signal. A repo with no tests turns the pilot into a code-review argument, and you will
              lose that argument regardless of the tool{"'"}s merit.
            </Step>
            <Step n={3} title="Six weeks minimum, and the first two are not data">
              Weeks one and two are install friction, proxy problems, permission prompts and people
              relearning what a terminal is. If you report on a four-week pilot you are reporting on
              onboarding. Six weeks gives you four weeks of steady state.
            </Step>
            <Step n={4} title="Capture the baseline before the first install">
              This is the step everybody skips and nobody can recover from. Sixty days of merged
              PRs, cycle time, review turnaround, revert count, and the percentage of PRs that pass
              CI on the first run. Save it as a file, in the repo, with a date.
            </Step>
            <Step n={5} title="Name one owner for the pilot channel for the first 48 hours">
              The launch-communications guidance is blunt about this and it matches experience:
              unanswered questions on launch day kill momentum, and momentum is most of what a pilot
              is measuring.
            </Step>
          </Steps>

          <CodeBlock
            lang="bash"
            code={PILOT_BASELINE}
            caption="Run this twice: once before anyone installs, once on day 45. The diff between the two files is your pilot report."
            tone="good"
            label="Baseline"
          />

          <Callout variant="class" title="Say this to the pilot team on day one">
            <p>
              &ldquo;We are not measuring you. We are measuring whether this tool is worth buying
              for 400 people. If it is bad, the most useful thing you can do is document exactly how
              it was bad.&rdquo; Teams that believe they are being evaluated will use the tool
              performatively, and you will get a beautiful number that means nothing.
            </p>
          </Callout>
        </Section>

        <Section id="licensing" title="Licensing, with a date on it" kicker="Plans">
          <Callout variant="warn" title="Prices and plan features change faster than this page">
            <p>
              Everything in this section was checked against{" "}
              <a href="https://claude.com/pricing">claude.com/pricing</a> and the feature-availability
              docs on <strong>26 July 2026</strong>. Re-verify before it goes on a slide or into a
              procurement document. Quoting a stale price to a finance team is the single fastest way
              to lose the room.
            </p>
          </Callout>

          <Table
            head={["Plan", "Price (checked 26 Jul 2026)", "What it means for a rollout"]}
            rows={[
              [
                <>Free</>,
                <>$0</>,
                <>Does not include Claude Code. Not a pilot option.</>,
              ],
              [
                <>Pro</>,
                <>$17/mo annual, $20/mo monthly</>,
                <>
                  Fine for one engineer evaluating. No analytics, no server-managed settings, no
                  SSO — so it does not scale to a team you have to govern.
                </>,
              ],
              [
                <>Max</>,
                <>From $100/mo</>,
                <>
                  An individual plan with a larger usage multiplier. Useful for a heavy pilot user;
                  still has none of the admin surface.
                </>,
              ],
              [
                <>Team — Standard seat</>,
                <>$20/seat/mo annual, $25 monthly</>,
                <>
                  The first tier that is actually a rollout: analytics dashboard, server-managed
                  settings, SSO, Code Review.
                </>,
              ],
              [
                <>Team — Premium seat</>,
                <>$100/seat/mo annual, $125 monthly</>,
                <>Larger per-seat allowance. Mix tiers; not everyone needs a premium seat.</>,
              ],
              [
                <>Enterprise</>,
                <>$20/seat + usage at API rates (self-serve), or custom</>,
                <>
                  Adds SCIM, the Enterprise Analytics API, the Compliance API, and Zero Data
                  Retention for qualified accounts.
                </>,
              ],
            ]}
            caption="Claude Code is included on Pro, Max, Team and Enterprise. It is not included on Free."
          />

          <Prose>
            <p>
              The seat model is the part people misread. On Team and Enterprise, each member{"'"}s
              usage draws from a per-seat allowance that resets on a rolling five-hour window and a
              weekly window, and that allowance is <strong>shared with Claude chat and Cowork</strong>.
              An engineer who spends the morning in chat has less Claude Code allowance in the
              afternoon. Budget a coding seat higher than a chat seat: one debugging session carries
              file contents, tool calls and multi-step reasoning, and can consume more than a day of
              chat.
            </p>
          </Prose>

          <SubHeading id="capabilities">The rows that decide the plan</SubHeading>

          <Table
            dense
            head={["Capability you need to run a rollout", "Pro / Max", "Team", "Enterprise"]}
            rows={[
              [<>Analytics dashboard + contribution metrics</>, <>✗</>, <>✓</>, <>✓</>],
              [<>Server-managed settings</>, <>✗</>, <>✓</>, <>✓</>],
              [<>SSO</>, <>✗</>, <>✓</>, <>✓</>],
              [<>Code Review</>, <>✗</>, <>✓</>, <>✓</>],
              [<>SCIM</>, <>✗</>, <>✗</>, <>✓</>],
              [<>Enterprise Analytics API</>, <>✗</>, <>✗</>, <>✓</>],
              [<>Compliance API</>, <>✗</>, <>✗</>, <>✓</>],
              [
                <>Zero Data Retention</>,
                <>✗</>,
                <>✗</>,
                <>✓ — separate enablement, qualified accounts</>,
              ],
            ]}
            caption="From the feature-availability docs. Note the first row: on Pro and Max you cannot see adoption data at all, which makes a Pro-based pilot unmeasurable by design."
          />

          <Callout variant="danger" title="The cloud-provider trap that eats rollouts">
            <p>
              Deploying through Amazon Bedrock, Google Cloud{"'"}s Agent Platform or Microsoft
              Foundry does not give you the whole product. On all three you lose{" "}
              <strong>the analytics dashboard</strong> and <strong>server-managed settings</strong>,
              plus everything that requires a claude.ai account: Claude Code on the web, Routines,
              Code Review, Remote Control and the Chrome extension. Bedrock additionally drops web
              search, fast mode, Advisor and Channels; Microsoft Foundry additionally drops GitHub
              Actions and GitLab CI/CD.
            </p>
            <p>
              Read that first item again. Enterprises pick a cloud provider for compliance
              inheritance, then discover in month four that the adoption numbers they promised the
              CFO do not exist. If you go this route, plan for OpenTelemetry export or an LLM
              gateway as your measurement path from day one, and budget separately for whether
              developers also need Team or Enterprise seats.
            </p>
          </Callout>
        </Section>

        <Section id="cost" title="What actually drives cost" kicker="Budget">
          <Prose>
            <p>
              Start the budget conversation with the documented number rather than a model of your
              own, because a number you cannot source will be picked apart in the meeting.
            </p>
          </Prose>

          <StatGrid
            stats={[
              {
                value: "$13",
                label: "Per developer, per active day",
                note: "Documented average across enterprise deployments. Active day, not calendar day.",
              },
              {
                value: "$150–250",
                label: "Per developer, per month",
                note: "Same source. Budget the top of the range.",
              },
              {
                value: "<$30",
                label: "Per active day, for 90% of users",
                note: "The tail is thin but real. Find your outliers in week two and ask what they are running.",
              },
              {
                value: "~7x",
                label: "Token multiplier for agent teams",
                note: "When teammates run in plan mode. Off by default, and this is why.",
              },
            ]}
          />

          <Prose>
            <p>
              The important property of these numbers is their variance. Cost is not a fixed
              per-head fee, it is a function of workflow, and workflow choices move it by an order of
              magnitude in either direction. That is good news for the person owning the budget: it
              means cost is a design variable you can teach, not a tax you have to accept.
            </p>
          </Prose>

          <Table
            head={["What drives spend", "Why", "The lever"]}
            rows={[
              [
                <>Long context</>,
                <>
                  The full conversation is sent with every message, so a one-line question in a
                  session that has been open all day pays for the whole day.
                </>,
                <>
                  <code>/clear</code> between unrelated tasks. It costs nothing.{" "}
                  <code>/compact</code> is not free — it reads the conversation it summarizes.
                </>,
              ],
              [
                <>Cache misses</>,
                <>
                  The first message after a long break reprocesses the full context. Cache lifetime
                  is an hour on a subscription, five minutes once you are drawing on usage credits
                  or using an API key.
                </>,
                <>
                  Work in contiguous blocks. Do not leave a session parked over lunch and then ask
                  it one question.
                </>,
              ],
              [
                <>Model left on Opus</>,
                <>
                  Unexpectedly high spend on API and cloud plans usually traces back to long
                  uncleaned sessions or Opus as the default.
                </>,
                <>
                  Sonnet as the default, Opus for architecture and multi-step reasoning,{" "}
                  <code>model: haiku</code> for mechanical subagents.
                </>,
              ],
              [
                <>Agent teams</>,
                <>
                  Each teammate carries its own context window. Roughly 7x a standard session when
                  teammates run in plan mode.
                </>,
                <>
                  They are disabled by default. Leave them that way during a pilot; turn them on
                  deliberately, with small teams and focused spawn prompts.
                </>,
              ],
              [
                <>Extended thinking</>,
                <>
                  On by default, billed as output tokens, and the default budget can run to tens of
                  thousands of tokens per request.
                </>,
                <>
                  Lower the effort level with <code>/effort</code>, or set{" "}
                  <code>MAX_THINKING_TOKENS</code> on fixed-budget models. Adaptive-reasoning models
                  ignore nonzero budgets, so use effort there.
                </>,
              ],
              [
                <>CLAUDE.md bloat</>,
                <>
                  Loaded into context at session start, every session, whether or not it is
                  relevant.
                </>,
                <>
                  Under 200 lines. Move workflow instructions into skills, which load on demand. See{" "}
                  <Link href="/foundations/context">context engineering</Link>.
                </>,
              ],
              [
                <>MCP servers you forgot you installed</>,
                <>
                  Tool definitions are deferred by default so only names enter context, but a CLI
                  adds no per-tool listing at all.
                </>,
                <>
                  <code>/context</code> to see what is consuming space, <code>/mcp</code> to disable
                  what you are not using. Prefer <code>gh</code>, <code>aws</code>,{" "}
                  <code>gcloud</code>.
                </>,
              ],
            ]}
          />

          <SubHeading id="cost-hook">The demo that makes the lever concrete</SubHeading>
          <Prose>
            <p>
              This is the cost hook from the docs, and it is the best five minutes in any rollout
              deck. It rewrites test commands before they run so only failures come back, which turns
              a ten-thousand-line log into a few hundred tokens. It also happens to be the clearest
              possible demonstration of why <Link href="/building/hooks">hooks</Link> exist: no
              amount of instructing the model to &ldquo;keep output short&rdquo; achieves this
              reliably.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={COST_HOOK_SETTINGS}
            filename=".claude/settings.json"
            tone="good"
            label="Cost lever"
          />

          <CodeBlock
            lang="bash"
            code={COST_HOOK_SCRIPT}
            filename="~/.claude/hooks/filter-test-output.sh"
            caption="chmod +x it, then verify with /hooks, or run claude --debug and a test command — the debug log prints 'modified tool input keys: [command]' when the rewrite fires."
          />

          <SubHeading id="usage">Teach people to read their own meter</SubHeading>

          <CodeBlock
            lang="text"
            code={USAGE_OUTPUT}
            caption="The Session block from /usage."
            copy={false}
          />

          <Prose>
            <p>
              Three caveats to say out loud, because otherwise someone will quote this figure at you
              in a budget review. The dollar amount is computed locally from token counts at standard
              list rates, so it ignores contracted discounts and{" "}
              <strong>may differ from your actual bill</strong>. For subscribers it is not a billing
              figure at all. And the totals are computed from local session history on that machine
              only, so a developer who works on a laptop and a devbox sees two partial pictures.
            </p>
            <p>
              What is genuinely useful: on Pro, Max, Team and Enterprise plans,{" "}
              <code>/usage</code> attributes recent usage to skills, subagents, plugins and
              individual MCP servers, and flags any behavior accounting for 10% or more of recent
              usage. That is how an engineer finds out that one MCP server is eating a fifth of their
              week.
            </p>
          </Prose>
        </Section>

        <Section id="evidence" title="The evidence, including the parts that hurt" kicker="Credibility">
          <Prose>
            <p>
              Raise the skeptical study first. Someone in the room already knows about it, and if
              they introduce it after you have shown only vendor numbers, you have lost the
              audience for the rest of the session. Present it properly, then present what happened
              next.
            </p>
          </Prose>

          <SubHeading id="metr">METR, and the correction almost nobody cites</SubHeading>
          <Prose>
            <p>
              In July 2025 METR published a randomized controlled trial of 16 experienced
              open-source developers across 246 real issues on repos they averaged around five years
              of familiarity with. Allowing AI tools <strong>increased completion time by 19%</strong>{" "}
              (confidence interval +2% to +39%). The tools were mostly Cursor Pro with Claude 3.5 and
              3.7 Sonnet, in early 2025.
            </p>
            <p>
              The number that should actually change your rollout design is not the 19%. It is the
              perception gap. Those developers <strong>forecast a 24% speedup</strong> beforehand,
              and after finishing the study — having personally experienced the slowdown — they still{" "}
              <strong>estimated a 20% speedup</strong>. They were wrong about their own lived
              experience by roughly 39 percentage points.
            </p>
            <p>
              In February 2026 METR published an update to the experiment design. Their late-2025
              cohorts flipped sign: an estimated <strong>18% speedup</strong> for the original
              developers (CI −38% to +9%) and <strong>4%</strong> for newly recruited ones (CI −15%
              to +9%). Both intervals cross zero, so neither is a clean win either. More importantly,
              METR explained why they are changing the method: 30% to 50% of developers told them
              they were declining to submit tasks they did not want to do without AI, which biases
              the estimate downward. In their own words, the data is{" "}
              <em>only very weak evidence</em> for the size of the increase.
            </p>
          </Prose>

          <Table
            head={["Source", "What it found", "What it does not show"]}
            rows={[
              [
                <>METR RCT, Jul 2025</>,
                <>
                  +19% completion time for 16 experienced OSS developers on mature repos, using
                  early-2025 tooling.
                </>,
                <>
                  METR explicitly declines to claim that AI does not speed up most developers, that
                  the result generalizes outside this setting, or that better ways of using the
                  tools do not exist.
                </>,
              ],
              [
                <>METR design update, Feb 2026</>,
                <>
                  Late-2025 cohorts estimate 18% and 4% speedups, both with intervals crossing zero;
                  severe task-selection bias documented.
                </>,
                <>
                  Not a clean reversal. The authors say the selection effects are severe enough that
                  the size of any speedup is weakly evidenced.
                </>,
              ],
              [
                <>DORA, State of AI-assisted Software Development 2025</>,
                <>
                  AI acts as an amplifier of the organization you already have; returns come from
                  the surrounding system, not the tool.
                </>,
                <>
                  Not a per-developer productivity number. Do not quote the widely circulated
                  throughput figures without opening the report yourself.
                </>,
              ],
              [
                <>Anthropic, ~400k sessions / ~235k users, Jun 2026</>,
                <>
                  Users make about 70% of planning decisions but only 20% of execution decisions.
                  The novice/expert gap concentrates in <em>recovery</em>: 4% vs 15% verified success
                  after a session hits errors, and 19% vs 5–7% abandonment.
                </>,
                <>
                  Descriptive, not causal, and it is the vendor{"'"}s own telemetry. It says nothing
                  about whether the code was worth writing.
                </>,
              ],
              [
                <>Baltes, Cheong &amp; Treude, &ldquo;An Endless Stream of AI Slop&rdquo;</>,
                <>
                  Grounded-theory coding of 1,154 Reddit and Hacker News posts. Frames AI-assisted
                  contribution as a tragedy of the commons: authoring gets cheaper, review and
                  maintenance get more expensive, and the costs land on different people.
                </>,
                <>
                  It is a study of discourse, not of code. It measures what practitioners report and
                  complain about, which is exactly why it predicts your objections well.
                </>,
              ],
            ]}
          />

          <Quote
            author="DORA, State of AI-assisted Software Development 2025"
            href="https://dora.dev/research/2025/dora-report/"
          >
            AI&rsquo;s primary role is as an amplifier, magnifying an organization&rsquo;s existing
            strengths and weaknesses.
          </Quote>

          <SubHeading id="reading">The reading that survives both sides</SubHeading>
          <Prose>
            <ul>
              <li>
                <strong>Self-reported productivity is unreliable in both directions.</strong> METR{"'"}s
                subjects overestimated their own gain by a wide margin; METR then found their own
                design underestimated it. If your rollout report is built on a survey asking
                &ldquo;how much time did this save you,&rdquo; you have measured mood.
              </li>
              <li>
                <strong>The gain accrues to the author, the cost accrues to the reviewer.</strong>{" "}
                This is the single most predictive fact about whether a rollout works. If you ship
                the tool and change nothing about review, you convert a coding bottleneck into a
                review bottleneck and measure a flat delivery curve.
              </li>
              <li>
                <strong>The tool amplifies the delivery system you already have.</strong> A team
                whose constraint is a two-day review queue will not get faster. Find the constraint
                first; the honest ROI answer to a CFO is that the tool exposes it.
              </li>
              <li>
                <strong>The trainable skill is recovery, not first-attempt success.</strong> The gap
                between novices and experts is largest when a session goes wrong. That is a
                curriculum, not a personality trait, and it is why the{" "}
                <Link href="/labs">labs</Link> deliberately derail sessions.
              </li>
            </ul>
          </Prose>
        </Section>

        <Section id="metrics" title="Measure something you would defend in a postmortem" kicker="Metrics">
          <Prose>
            <p>
              Every metric here has a pre-pilot baseline from the same repo. Comparing your team to
              an industry benchmark is theater; comparing your team to itself eight weeks ago is
              evidence.
            </p>
          </Prose>

          <Checklist
            title="The honest five"
            items={[
              <>
                <strong>Cycle time, first commit to merge.</strong> Per repo, against your own
                baseline. This is the only throughput number that survives contact with a skeptic,
                because it includes review.
              </>,
              <>
                <strong>Change failure rate.</strong> Reverts, rollbacks and hotfixes per merged PR.
                Throughput without this is a half-truth, and volunteering it first is what makes the
                rest of your numbers believable.
              </>,
              <>
                <strong>Review depth.</strong> Comments per hundred lines changed. Watch for it going{" "}
                <em>down</em> while volume goes up. That is the slop signal, and it shows up months
                before the incident does.
              </>,
              <>
                <strong>First-run CI pass rate.</strong> Cheap to compute, hard to game, and it
                moves in the right direction when people are actually using verification loops
                rather than vibes.
              </>,
              <>
                <strong>Weekly retention, not weekly actives.</strong> The fraction of licensed
                seats that used it in each of the last four weeks. Adoption is people coming back,
                not people trying it once.
              </>,
            ]}
          />

          <Table
            head={["Metric", "Why it lies"]}
            rows={[
              [
                <>Lines of code accepted</>,
                <>
                  The dashboard reports it, which is exactly why people reach for it. It rewards
                  verbosity, it is an activity count rather than an outcome, and the fastest way to
                  raise it is to stop deleting code.
                </>,
              ],
              [
                <>&ldquo;Percentage of our code written by AI&rdquo;</>,
                <>
                  A measurement artifact. Attribution uses a 21-day window, excludes lock files and
                  build directories, counts only lines over three characters, and drops anything a
                  developer rewrote by more than 20%. The docs describe the numbers as{" "}
                  &ldquo;deliberately conservative&rdquo; and an underestimate. It is a floor, not a
                  fraction.
                </>,
              ],
              [
                <>Suggestion accept rate</>,
                <>
                  Accepting more is not better. A rising accept rate is equally consistent with
                  better prompting and with people rubber-stamping diffs.
                </>,
              ],
              [
                <>PRs merged per engineer</>,
                <>
                  Rises mechanically when PRs get smaller, which is a good thing you should
                  encourage and a terrible thing to take credit for.
                </>,
              ],
              [
                <>The leaderboard</>,
                <>
                  The dashboard ships a top-ten. It is genuinely useful for finding people who can
                  help others. The moment it appears in a performance conversation, you have taught
                  400 engineers to generate tokens they do not need.
                </>,
              ],
              [
                <>Self-reported hours saved</>,
                <>
                  See METR. The people in that study were off by roughly 39 percentage points about
                  work they had just personally done.
                </>,
              ],
            ]}
            caption="None of these are useless. All of them are dangerous as headline numbers."
          />

          <Callout variant="warn" title="Do not put the leaderboard in a performance review">
            <p>
              This is the fastest way to destroy your own measurement. Usage becomes a target, the
              numbers detach from delivery, and the engineers whose judgment you most need — the
              ones who correctly decided not to use it for a given task — look like laggards. If a
              manager asks for per-person usage data, ask what decision they intend to make with it,
              and if the answer is a rating, decline.
            </p>
          </Callout>

          <CodeBlock
            lang="bash"
            code={ADOPTION_QUERY}
            caption="Requires the Claude GitHub app and analytics enabled on a Team or Enterprise org. Not available with Zero Data Retention."
          />
        </Section>

        <Section id="enablement" title="Enablement mechanics" kicker="Days 31–60">
          <Prose>
            <p>
              Adoption does not come from the launch email. It comes from one person on each team
              using it visibly and answering questions in public. The mistake is turning that person
              into a help desk, at which point they burn out in five weeks and adoption goes with
              them.
            </p>
          </Prose>

          <SubHeading id="champions">Champions, on a published budget</SubHeading>

          <Table
            dense
            head={["Activity", "Time per week", "How to keep it cheap"]}
            rows={[
              [
                <>Posting wins and prompts</>,
                <>~15 min</>,
                <>
                  Screenshot plus one or two sentences, captured in the moment. The instant it
                  becomes a write-up, it stops happening.
                </>,
              ],
              [
                <>Answering questions in a shared channel</>,
                <>~20 min</>,
                <>Answer publicly once, then link back when it recurs.</>,
              ],
              [
                <>Weekly show-and-tell thread</>,
                <>~5 min</>,
                <>The champion posts the opening prompt; the team supplies the content.</>,
              ],
              [
                <>Optional pairing</>,
                <>0–30 min</>,
                <>Reserve for genuinely blocked colleagues, not for demos.</>,
              ],
            ]}
            caption="Roughly 40 minutes a week, from the champion kit. Take this table to the engineering manager: a published budget is a far easier ask than an open-ended 'be our champion'."
          />

          <Prose>
            <p>
              The champion kit{"'"}s success signals are better leading indicators than anything on
              the analytics dashboard, because they are behavioral, observable and free. Week two:{" "}
              <strong>someone other than the champion posts an example.</strong> Week four:{" "}
              <strong>questions get answered by people other than the champion.</strong> If week four
              never arrives, you do not have adoption, you have one enthusiast.
            </p>
            <p>
              One rule to give champions explicitly: security and data-handling questions go to the
              administrator, not to the champion. The docs are unusually firm about this and they are
              right — a champion improvising an answer about where code goes is how a rollout
              acquires a compliance incident.
            </p>
            <p>
              There is also a shortcut worth demoing. Running <code>/team-onboarding</code> in a
              project someone has used heavily scans their recent sessions, commands and MCP servers
              and produces a setup guide a new teammate can paste as their first message. It is the
              artifact most enablement programs try to hand-write and then fail to maintain.
            </p>
          </Prose>

          <SubHeading id="golden-path">A golden-path repo with a committed .claude/</SubHeading>
          <Prose>
            <p>
              &ldquo;Golden path&rdquo; is not a product feature, it is a repo you point people at.
              The point is that a new team should be able to copy a directory and inherit your
              conventions rather than rediscovering them.
            </p>
          </Prose>

          <FileTree
            nodes={[
              {
                name: "acme-golden-path/",
                kind: "dir",
                children: [
                  { name: "CLAUDE.md", note: "under 200 lines: commands, conventions, gotchas" },
                  {
                    name: ".claude/",
                    kind: "dir",
                    accent: "context",
                    children: [
                      { name: "settings.json", note: "committed; team permissions and hooks" },
                      {
                        name: "settings.local.json",
                        note: "gitignored; personal overrides",
                      },
                      {
                        name: "skills/",
                        kind: "dir",
                        accent: "skill",
                        children: [
                          { name: "ship/SKILL.md", note: "tests + lint before commit" },
                          { name: "standup/SKILL.md", note: "summarize today from git log" },
                        ],
                      },
                      {
                        name: "agents/",
                        kind: "dir",
                        accent: "agent",
                        children: [{ name: "security-reviewer.md" }],
                      },
                      {
                        name: "hooks/",
                        kind: "dir",
                        accent: "hook",
                        children: [{ name: "filter-test-output.sh" }],
                      },
                    ],
                  },
                  { name: ".mcp.json", note: "project-scope MCP servers, reviewed by the platform team" },
                  {
                    name: ".github/",
                    kind: "dir",
                    children: [{ name: "pull_request_template.md", note: "AI disclosure checkbox" }],
                  },
                ],
              },
            ]}
            caption="Everything here is a plain file in git. That property is also your answer to the lock-in question later on this page."
          />

          <CodeBlock
            lang="json"
            code={TEAM_SETTINGS}
            filename=".claude/settings.json"
            caption="The committed team file. Allow the commands your build actually runs so the pilot is not a permission-prompt simulator; deny the things that should never be reachable. Full treatment in Team standards & governance."
            tone="good"
          />

          <SubHeading id="library">A shared skill and agent library</SubHeading>
          <Prose>
            <p>
              Skills and subagents copied by hand between repos drift within a quarter. The
              distribution mechanism is a plugin marketplace: one internal git repo, owned by a
              platform team, containing the org{"'"}s shared skills, subagents and hooks as plugins.
              Engineers run <code>/plugin marketplace add</code> once and{" "}
              <code>/plugin install</code> per plugin.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={MARKETPLACE}
            filename=".claude-plugin/marketplace.json"
            caption="Required top-level fields: name (kebab-case), owner (with a name), and plugins. Each plugin entry needs name and source."
          />

          <Callout variant="warn" title="Plugin subagents silently drop three fields">
            <p>
              Subagents distributed through a plugin do not support <code>hooks</code>,{" "}
              <code>mcpServers</code> or <code>permissionMode</code>. Those fields are ignored for
              security reasons, and they are ignored <em>quietly</em> — no error, no warning. If your
              org{"'"}s security-reviewer agent relies on a bundled hook, it will appear to install
              correctly and then simply not enforce anything. Test a plugin-installed agent end to
              end before you tell 200 people it is available. See{" "}
              <Link href="/building/plugins">Plugins &amp; marketplaces</Link>.
            </p>
          </Callout>

          <SubHeading id="pr-policy">A policy on AI-assisted PRs</SubHeading>
          <Prose>
            <p>
              A July 2026 study of contribution guidelines found that of 1,000 popular GitHub
              repositories, only 118 had any AI policy at all. Among those that did,{" "}
              <strong>78% allow</strong> AI-assisted contributions, <strong>51% require
              disclosure</strong>, and <strong>74% require human oversight</strong>. If you write one
              at all you are ahead of most of open source, which also means there is no settled
              convention to copy — you are making a local decision.
            </p>
            <p>
              The cheapest mechanism is the one you get for free: merged PRs containing Claude
              Code-assisted lines are labeled <code>claude-code-assisted</code> in GitHub
              automatically, once the GitHub app and analytics are on. Use that for measurement.
              Use a template checkbox for the thing that actually matters, which is not whether AI
              was used but whether a human can explain the diff.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={PR_TEMPLATE}
            filename=".github/pull_request_template.md"
            caption="The second checkbox is the load-bearing one. 'I used AI' is a disclosure; 'I can explain every line' is a commitment, and it is the only one that changes reviewer behavior."
          />

          <Grid cols={2}>
            <Card eyebrow="Decide before launch" title="Where AI assistance is out of scope">
              <p>
                Name the areas explicitly: cryptography, authentication, payment flows, database
                migrations, infrastructure-as-code, and anything vendored under a license you did not
                write. &ldquo;Use judgment&rdquo; is not a policy.
              </p>
            </Card>
            <Card eyebrow="Decide before launch" title="Whether extra checks actually gate">
              <p>
                If AI-assisted PRs get an extra SAST or dependency-review job, confirm branch
                protection evaluates it before merge. An advisory check that nobody blocks on is
                worse than no check, because it manufactures confidence.
              </p>
            </Card>
          </Grid>
        </Section>

        <Section id="plan" title="The 30/60/90" kicker="Sequence">
          <Table
            head={["Window", "What you ship", "Owner", "Green light", "Stop and fix"]}
            rows={[
              [
                <>Days 1–30</>,
                <>
                  One team, one repo, baseline captured, <code>#claude-code</code> channel with a
                  named owner, a starter CLAUDE.md from <code>/init</code>, one champion on the
                  40-minute budget.
                </>,
                <>Pilot lead + one champion</>,
                <>
                  Someone other than the champion posts an example. The same engineers come back in
                  week three rather than trying it once.
                </>,
                <>
                  Everyone is still fighting permission prompts in week three. Fix{" "}
                  <Link href="/foundations/permissions">permissions</Link> before you conclude
                  anything about the tool.
                </>,
              ],
              [
                <>Days 31–60</>,
                <>
                  Golden-path repo with committed <code>.claude/</code>, the internal plugin
                  marketplace, a written AI-assisted PR policy, weekly office hours, a second and
                  third team onboarded.
                </>,
                <>Platform team + champions</>,
                <>
                  Questions get answered by people other than the champion. Teams are copying the
                  golden-path config rather than inventing their own.
                </>,
                <>
                  Review turnaround is climbing. Stop onboarding teams and fix review — smaller PRs,
                  plan review, evidence in the description — before you scale the problem.
                </>,
              ],
              [
                <>Days 61–90</>,
                <>
                  Org-wide seats, managed settings and permission policy, analytics enabled, a
                  quarterly pruning ritual for the shared library, the pilot report with baseline
                  comparison.
                </>,
                <>Admin + platform team</>,
                <>
                  Cycle time improved against your own baseline without change failure rate rising.
                  Retention holds above half of licensed seats.
                </>,
                <>
                  Cost per developer sits far above $250/month. Do not cut licenses first — look at
                  session hygiene and default model, which move it more.
                </>,
              ],
            ]}
            caption="Ninety days is enough to know whether it works. It is not enough to know what it did to your codebase; schedule a six-month look at change failure rate and review depth."
          />

          <Callout variant="tip" title="The four habits worth putting in the launch email">
            <p>
              People who bounce off the tool have usually skipped one of these: start in plan mode
              for anything touching multiple files; run <code>/init</code> early; review diffs before
              committing; and verify anything on a critical path. The framing to use is the one from
              the communications kit — treat it like a sharp junior, not an oracle. Pair it with the{" "}
              <Link href="/teaching/curriculum">curriculum</Link> if you are running a class
              alongside the rollout.
            </p>
          </Callout>
        </Section>

        <Section id="objections" title="The objections you will hear" kicker="Answers, not rebuttals">
          <Prose>
            <p>
              These are answers, not counterarguments. Several of the objections are correct, and
              saying so is what buys you the room for the ones that are not.
            </p>
          </Prose>

          <Table
            head={["The objection", "The honest answer"]}
            rows={[
              [
                <>&ldquo;Where does our code go?&rdquo;</>,
                <>
                  The CLI runs on the developer{"'"}s machine and sends context to Anthropic{"'"}s
                  API; there is no third-party service in the path. Beyond that, refer to your
                  administrator rather than improvising — your org{"'"}s retention and training
                  posture depends on your plan and contract, and Zero Data Retention is Enterprise
                  only, separately enabled, for qualified accounts. Champions should never answer
                  this one.
                </>,
              ],
              [
                <>&ldquo;It will write insecure code and we will merge it.&rdquo;</>,
                <>
                  Partly true, and the fix is not a prompt. Instructions in CLAUDE.md are advisory;
                  the model can and will drift from them. Anything that must hold every time belongs
                  in a <Link href="/building/hooks">hook</Link>, a deny rule, or a CI check. Pair
                  that with the excluded-areas list in your PR policy and a{" "}
                  <Link href="/use-cases/security">security review</Link> step. You are not relying
                  on the model{"'"}s good behavior; you are relying on the same gates you already
                  have.
                </>,
              ],
              [
                <>&ldquo;Review burden will eat the gains.&rdquo;</>,
                <>
                  This is the strongest objection and it has research behind it. Authoring gets
                  cheaper while review does not, and if you change nothing the queue absorbs the
                  gain. The answer is to move human attention upstream: review the plan, not just
                  the diff. One page of plan governs a thousand lines of output, and reviewing it
                  costs minutes. Then insist on evidence in the PR description — the actual test
                  output, not an assertion that tests pass.
                </>,
              ],
              [
                <>&ldquo;Juniors will stop learning.&rdquo;</>,
                <>
                  The risk is real but it is a review-policy failure, not a tool property. If a
                  junior merges code they cannot explain, that is the same failure as merging a
                  copy-pasted Stack Overflow answer, and your PR template checkbox addresses it
                  directly. The countervailing evidence: the measured novice/expert gap is
                  concentrated in recovering from a session that went wrong, which is a teachable
                  skill. Have juniors ask for an explanation of a file and its call sites before
                  asking for a change.
                </>,
              ],
              [
                <>&ldquo;I am faster without it.&rdquo;</>,
                <>
                  Probably true for code they write routinely, and the METR result is on their side
                  for exactly that case: experienced developers, on repos they know deeply. Do not
                  argue. Suggest they point it at work they avoid — legacy files, an unfamiliar
                  service, test scaffolding — and time one tedious task both ways.
                </>,
              ],
              [
                <>&ldquo;This is vendor lock-in.&rdquo;</>,
                <>
                  Look at what you would actually have to move. CLAUDE.md is a markdown file. Skills
                  are markdown in a documented open format. MCP is an open protocol. Hooks are shell
                  scripts your OS runs. All of it lives in your repo. What is genuinely
                  non-portable is the harness behavior and the habits your team builds around it,
                  and that switching cost is measured in days of relearning, not quarters of
                  migration. Be honest that it is not zero.
                </>,
              ],
              [
                <>&ldquo;We cannot predict the cost.&rdquo;</>,
                <>
                  You can bound it. On Team and Enterprise the seat allowance is the default
                  ceiling. On Console you set workspace spend limits. On a cloud provider you use
                  your own budget controls plus OpenTelemetry for per-user attribution. The
                  documented average is around $13 per developer per active day, and the variance is
                  driven by workflow — session hygiene and default model move it far more than
                  headcount does.
                </>,
              ],
              [
                <>&ldquo;We tried it and it hallucinated.&rdquo;</>,
                <>
                  Usually a context problem rather than a model problem, and it is worth re-running
                  their original prompt with the relevant files @-mentioned and the actual error
                  pasted in. But do not oversell this: it does hallucinate, including package names
                  that do not exist. Gate dependency additions on a human or a hook, and never let
                  an agent add a package that is not already in your lockfile without a check.
                </>,
              ],
            ]}
          />

          <Prose>
            <p>
              For the failure modes themselves — what goes wrong once people are using it daily, and
              how to spot it in a diff — see{" "}
              <Link href="/teaching/pitfalls">Pitfalls &amp; anti-patterns</Link>.
            </p>
          </Prose>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            Pick a pilot that can fail in public: one whole team, one maintained repo with tests
            that gate merges, six weeks, and a baseline captured <strong>before</strong> the first
            install.
          </>,
          <>
            Team is the first plan that is actually a rollout — analytics, server-managed settings
            and SSO start there. Deploying via Bedrock, Google Cloud or Foundry costs you the
            analytics dashboard and server-managed settings entirely.
          </>,
          <>
            Around $13 per developer per active day is the documented average, but workflow moves
            cost by an order of magnitude. <code>/clear</code> is free, <code>/compact</code> is not,
            and agent teams run roughly 7x.
          </>,
          <>
            Raise METR yourself, then the 2026 update. The durable lesson is not the direction of
            the effect; it is that self-reported productivity is unreliable in both directions.
          </>,
          <>
            Measure cycle time, change failure rate, review depth, first-run CI pass rate and weekly
            retention. Do not measure lines accepted, and never put the leaderboard in a performance
            review.
          </>,
          <>
            Enablement is a champion on a published 40-minute budget, a golden-path repo with a
            committed <code>.claude/</code>, and an internal plugin marketplace — not a launch email.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Manage costs effectively",
            href: "https://code.claude.com/docs/en/costs",
            note: "the $13/active day and $150–250/month figures, the cost drivers, the filter-test-output hook, /usage caveats, and the rate-limit table",
          },
          {
            title: "Claude Code docs — Track team usage with analytics",
            href: "https://code.claude.com/docs/en/analytics",
            note: "dashboard metrics, PR attribution rules, the claude-code-assisted label, and the 'deliberately conservative' caveat",
          },
          {
            title: "Claude Code docs — Feature availability",
            href: "https://code.claude.com/docs/en/feature-availability",
            note: "the per-plan table and the per-provider summary that names what Bedrock, Google Cloud and Foundry lose",
          },
          {
            title: "Claude Code docs — Champion kit",
            href: "https://code.claude.com/docs/en/champion-kit",
            note: "the weekly time budget, the thirty-day playbook with behavioral success signals, and the objection table",
          },
          {
            title: "Claude Code docs — Communications kit",
            href: "https://code.claude.com/docs/en/communications-kit",
            note: "pre-launch checklist, the exec-sponsor announcement variant, and the four habits",
          },
          {
            title: "Claude Code docs — Plugins",
            href: "https://code.claude.com/docs/en/plugins",
            note: "marketplace.json shape and the fields plugin subagents silently ignore",
          },
          {
            title: "Claude pricing",
            href: "https://claude.com/pricing",
            note: "plan prices as checked on 26 July 2026 — re-verify before quoting",
          },
          {
            title: "METR — Measuring the impact of early-2025 AI on experienced open-source developer productivity",
            href: "https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/",
            note: "the 19% slowdown, the forecast-versus-actual perception gap, and METR's own stated limits",
          },
          {
            title: "METR — We are changing our developer productivity experiment design",
            href: "https://metr.org/blog/2026-02-24-uplift-update/",
            note: "the late-2025 cohorts, the confidence intervals that cross zero, and the task-selection bias",
          },
          {
            title: "METR study preprint (arXiv:2507.09089)",
            href: "https://arxiv.org/abs/2507.09089",
            note: "the full write-up of the randomized trial",
          },
          {
            title: "DORA — State of AI-assisted Software Development 2025",
            href: "https://dora.dev/research/2025/dora-report/",
            note: "the amplifier thesis and the argument that returns come from the surrounding system",
          },
          {
            title: "Anthropic — How Claude Code is used in practice",
            href: "https://www.anthropic.com/research/claude-code-expertise",
            note: "~400k sessions, the 70/20 planning-versus-execution split, and the novice/expert recovery gap",
          },
          {
            title: "Anthropic — How AI is transforming work at Anthropic",
            href: "https://www.anthropic.com/research/how-ai-is-transforming-work-at-anthropic",
            note: "vendor self-report with methodology and its own stated caveats, including a citation of METR",
          },
          {
            title: "Baltes, Cheong & Treude — An endless stream of AI slop",
            href: "https://arxiv.org/html/2603.27249v2",
            note: "grounded-theory study of 1,154 posts; the review-burden and tragedy-of-the-commons framing",
          },
          {
            title: "AI policy, disclosure, and human in the loop (arXiv:2605.16706)",
            href: "https://arxiv.org/html/2605.16706",
            note: "118 of 1,000 popular repos have an AI policy; 78% allow, 51% require disclosure, 74% require human oversight",
          },
        ]}
      />

      <PageNav href="/teaching/rollout" />
    </>
  );
}
