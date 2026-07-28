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
  Checklist,
  Quote,
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock } from "@/components/CodeBlock";

export const metadata: Metadata = {
  title: "Pitfalls & anti-patterns",
  description:
    "Fifteen named ways Claude Code rollouts go wrong — vague mega-prompts, context rot, dead skills, hooks that never block, slop PRs — with the symptom, the cost and the fix.",
};

const BAD_PROMPT = `> add multi-tenancy to the app

⏺ Read(src/db/schema.ts)
⏺ Read(src/middleware/auth.ts)
⏺ … 41 more tool calls …
⏺ Edited 34 files (+2,118 −417)

  Multi-tenancy is now implemented. All tests pass.`;

const GOOD_PROMPT = `> Plan only, do not edit. Read src/db/schema.ts and src/db/queries/.
>
> Goal: every query in src/db/queries/ is scoped by tenant_id.
> Out of scope this pass: HTTP handlers, the billing module, migrations.
> Deliverable: PLAN.md listing each file, the exact change, and the test
> that proves it. Stop after writing PLAN.md.`;

const CLAUDE_MD_BAD = `# Engineering handbook

## About this repository
This repository contains the backend services for our platform. It is
written in TypeScript and uses Node.js. Node.js is a JavaScript runtime
built on Chrome's V8 engine...

## Directory guide
- src/api/ — API handlers
- src/api/v1/ — version 1 handlers
- src/api/v2/ — version 2 handlers
- src/db/ — database code
  (… 60 more lines of things Claude can see by running ls …)

## Release procedure
1. Confirm main is green in CI
2. npm version <major|minor|patch>
   (… 90 more lines that matter on release day and no other day …)

## General principles
- Write clean, readable code
- Follow SOLID principles
- Prefer composition over inheritance`;

const CLAUDE_MD_GOOD = `# Code style
- Use ES modules (import/export) syntax, not CommonJS (require)
- Destructure imports when possible (eg. import { foo } from 'bar')

# Workflow
- Be sure to typecheck when you're done making a series of code changes
- Prefer running single tests, and not the whole test suite, for performance

# Gotchas
- \`pnpm test\` needs DATABASE_URL set; use \`pnpm test:local\` instead
- Anything under src/generated/ is codegen output — never hand-edit it`;

const SKILL_DESC_BAD = `---
name: db-helper
description: Helps with the database
---`;

const SKILL_DESC_GOOD = `---
name: postgres-migrations
description: Writes and reviews Postgres migrations for this repo — column adds, backfills, index changes, and the expand/contract pattern. Use when the user mentions a migration, altering a table, adding a column, or changing an index. Not for query tuning or ORM model changes.
when_to_use: |
  Trigger phrases: "write a migration", "add a column to", "alter table",
  "we need an index on", "backfill".
paths: "migrations/**,src/db/**"
---`;

const HOOK_EXIT_1 = `#!/usr/bin/env bash
# .claude/hooks/block-main-commit.sh
input=$(cat)
cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // ""')

if [[ "$cmd" == *"git commit"* ]] && [[ "$(git branch --show-current)" == "main" ]]; then
  echo "Refusing: no direct commits to main."
  exit 1     # <-- non-blocking. The commit goes through anyway.
fi
exit 0`;

const HOOK_EXIT_2 = `#!/usr/bin/env bash
# .claude/hooks/block-main-commit.sh
input=$(cat)
cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // ""')

if [[ "$cmd" == *"git commit"* ]] && [[ "$(git branch --show-current)" == "main" ]]; then
  echo "Direct commits to main are blocked. Create a branch first." >&2
  exit 2     # blocks the call; stderr is what Claude reads
fi
exit 0`;

const HOOK_SLOW = `{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/run-tests.sh",
            "args": [],
            "async": true,
            "asyncRewake": true,
            "timeout": 300,
            "statusMessage": "running affected tests"
          }
        ]
      }
    ]
  }
}`;

const TDD_GUARD = `{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "if": "Edit(tests/**)",
            "command": "echo 'Tests are frozen during the implement phase. Fix the implementation, not the test.' >&2; exit 2"
          }
        ]
      }
    ]
  }
}`;

const AUDIT_CONTEXT = `# What is actually in your context window right now
/context      # per-category breakdown, incl. the Skills listing after budgeting
/doctor       # estimate of the skill-listing cost and its biggest contributors
/mcp          # every configured MCP server; disable the ones you are not using
/usage        # attributes recent usage to skills, subagents, plugins, MCP servers`;

const PERMS_LOCKDOWN = `{
  "permissions": {
    "disableBypassPermissionsMode": "disable",
    "deny": [
      "Read(.env)",
      "Edit(.env)",
      "Edit(migrations/**)"
    ]
  }
}`;

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Run the class"
        title="Pitfalls & anti-patterns"
        minutes={15}
        accent="accent"
        tags={["honest list", "criticism", "rollout risk"]}
        lede={
          <>
            Every page on this site tells you what to build. This one tells you what it costs when
            you build it wrong. Fifteen named failure modes, each with the symptom you will actually
            observe, why it happens, what it costs, and the smallest fix that works. If you are
            teaching this material, this is the section that buys you the room.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="two-root-causes" title="Almost all of it reduces to two facts">
          <Prose>
            <p>
              You could memorize fifteen anti-patterns. It is cheaper to memorize the two facts they
              all derive from.
            </p>
            <p>
              <strong>One: the context window is the constraint, and it degrades before it fills.</strong>{" "}
              Anthropic&rsquo;s own best-practices page opens with it —{" "}
              <em>
                &ldquo;Claude&rsquo;s context window fills up fast, and performance degrades as it
                fills&rdquo;
              </em>{" "}
              — and adds that when it is getting full, Claude may start &ldquo;forgetting&rdquo;
              earlier instructions. Independent work points the same way: Chroma&rsquo;s context-rot
              study tested 18 models and found that performance on the ten-thousandth token is not
              the same as on the hundredth. Every &ldquo;it used to be good and now it is dumb&rdquo;
              complaint is this.
            </p>
            <p>
              <strong>Two: instructions are advisory. Only code is binding.</strong> The docs say it
              plainly: <em>&ldquo;Unlike CLAUDE.md instructions which are advisory, hooks are
              deterministic and guarantee the action happens.&rdquo;</em> If a rule must hold 100% of
              the time, it belongs in a hook, a permission rule, a test, or CI — never in a prompt.
              Teams that miss this build elaborate instruction files and then act betrayed when the
              model half-follows them.
            </p>
          </Prose>

          <Callout variant="key" title="The diagnostic question">
            <p>
              When something goes wrong, ask which fact you violated. Did you spend context you
              didn&rsquo;t need to spend? Or did you write a rule you cannot enforce? Nearly every
              item below is one or the other.
            </p>
          </Callout>

          <Table
            head={["#", "Anti-pattern", "Root cause", "Fix in one line"]}
            rows={[
              [<>1</>, <>The 2,000-line diff</>, <>Unscoped task</>, <>Plan first, ship in slices</>],
              [<>2</>, <>The immortal session</>, <>Context rot</>, <><code>/clear</code> between tasks</>],
              [<>3</>, <>The 500-line CLAUDE.md</>, <>Context rot</>, <>Cut to 200 lines, move procedures to skills</>],
              [<>4</>, <>The skill that never fires</>, <>Bad description</>, <>Write when-to-use, not what-it-is</>],
              [<>5</>, <>The skill that always fires</>, <>Too broad</>, <>Negative triggers, <code>paths</code>, manual-only</>],
              [<>6</>, <>Sixty installed agents</>, <>Listing overflow</>, <>Delete until you can name each one</>],
              [<>7</>, <>An agent where a hook belonged</>, <>Advisory vs binding</>, <>Five lines of settings.json</>],
              [<>8</>, <><code>exit 1</code> guards</>, <>Wrong contract</>, <><code>exit 2</code>, message on stderr</>],
              [<>9</>, <>Hooks the team disabled</>, <>Latency on the hot path</>, <><code>async</code>, and only on the events that need it</>],
              [<>10</>, <>MCP servers &ldquo;just in case&rdquo;</>, <>Idle cost</>, <><code>/mcp</code> audit; prefer CLIs</>],
              [<>11</>, <>Skip-permissions as a habit</>, <>No blast radius</>, <>Auto mode, allowlists, sandbox</>],
              [<>12</>, <>Agent grades its own homework</>, <>Advisory vs binding</>, <>Freeze the tests with a hook</>],
              [<>13</>, <>Slop PRs</>, <>Review is the bottleneck</>, <>Move human review upstream to the plan</>],
              [<>14</>, <>Measuring lines generated</>, <>Wrong metric</>, <>Measure delivery, not authorship</>],
              [<>15</>, <>Teaching last year&rsquo;s tool</>, <>Release cadence</>, <>Re-verify against the docs each term</>],
            ]}
            caption="The index. Sections below take them in order; the two root-cause columns are the actual lesson."
          />
        </Section>

        <Section id="session-hygiene" title="Working habits" kicker="ANTI-PATTERNS 1–3">
          <SubHeading id="ap-1">1. The 2,000-line diff</SubHeading>
          <Prose>
            <p>
              <strong>Symptom.</strong> Someone types one sentence, walks away for twenty minutes,
              comes back to 34 changed files and a confident summary, and now has to review a diff
              nobody wrote and nobody understands.
            </p>
            <p>
              <strong>Why it happens.</strong> The tool rewards it. A one-line prompt genuinely does
              produce a working-looking result, and the effort asymmetry between generating and
              reviewing is the whole problem. Dan Horthy describes a colleague on his own team
              producing <strong>2,000-line Go PRs every few days</strong> in race-prone systems code,
              and his own reaction to it:
            </p>
          </Prose>

          <Quote author="From the ACE-FCA writeup" role="quoted in the community-workflows research">
            The idea of carefully reading 2,000 lines of complex Go code every few days was simply
            not sustainable.
          </Quote>

          <CodeBlock
            lang="text"
            code={BAD_PROMPT}
            tone="bad"
            label="What you asked for"
            copy={false}
          />

          <Prose>
            <p>
              <strong>What it costs.</strong> Review time, which is the scarcest thing your team has.
              And it costs it later, in someone else&rsquo;s week. The fix in that story took{" "}
              <strong>eight weeks</strong> of process change, described by the person who ran it as
              &ldquo;incredibly uncomfortable for everyone involved.&rdquo;
            </p>
            <p>
              <strong>The fix.</strong> Separate the decision from the typing. Plan mode, a written
              plan you actually read, then implementation in slices small enough to review. The
              docs&rsquo; own scoping advice is the tell:{" "}
              <em>&ldquo;If you could describe the diff in one sentence, skip the plan&rdquo;</em> —
              and its contrapositive is the rule you want. If you cannot describe the diff in one
              sentence, you must not skip the plan.
            </p>
          </Prose>

          <CodeBlock
            lang="text"
            code={GOOD_PROMPT}
            tone="good"
            label="What to ask for instead"
            caption="Three things make this work: an explicit out-of-scope list, a deliverable that is a document rather than a diff, and a stop instruction. Review one page, not thirty-four files."
            copy={false}
          />

          <SubHeading id="ap-2">2. The immortal session</SubHeading>
          <Prose>
            <p>
              <strong>Symptom.</strong> A session that has been open since Tuesday. Claude starts
              contradicting decisions it made an hour ago, re-reads files it already read, and
              re-introduces a bug you fixed. Usage is inexplicably high for the amount of work done.
            </p>
            <p>
              <strong>Why it happens.</strong> Nothing forces you to clear. Compaction quietly papers
              over the problem, and the failure is gradual rather than loud, so nobody attributes the
              bad output to the session length.
            </p>
            <p>
              <strong>What it costs.</strong> Quality, and money, in that order. The docs are specific
              about the billing side:{" "}
              <em>
                &ldquo;Claude Code sends your full conversation with every message, so a one-line
                question in a session that has been open all day uses tokens for the whole
                conversation.&rdquo;
              </em>{" "}
              Add cache misses — the cache lifetime is an hour on a subscription, five minutes on
              usage credits or an API key — and an idle session is an expensive session.
            </p>
            <p>
              <strong>The fix.</strong> Use the falsifiable heuristic, not the vague one. &ldquo;Clear
              often&rdquo; is unteachable. This is teachable:{" "}
              <em>
                &ldquo;If you&rsquo;ve corrected Claude more than twice on the same issue in one
                session, the context is cluttered with failed approaches. Run <code>/clear</code> and
                start fresh with a more specific prompt that incorporates what you learned.&rdquo;
              </em>{" "}
              Note also that <code>/compact</code> is itself a large request over a large context,
              while <code>/clear</code> costs nothing. Prefer clearing when you want a fresh start and
              compacting only when you genuinely need continuity.
            </p>
          </Prose>

          <Callout variant="note" title="Don't over-rotate">
            <p>
              &ldquo;Always clear at 50%&rdquo; is a heuristic somebody invented, not a finding. The
              docs push back on their own advice:{" "}
              <em>
                &ldquo;Sometimes you should let context accumulate because you&rsquo;re deep in one
                complex problem and the history is valuable.&rdquo;
              </em>{" "}
              Teach the correction-count trigger, and teach <code>/context</code> so people can look
              instead of guess.
            </p>
          </Callout>

          <SubHeading id="ap-3">3. The 500-line CLAUDE.md nobody reads</SubHeading>
          <Prose>
            <p>
              <strong>Symptom.</strong> A beautifully maintained CLAUDE.md, an onboarding doc really,
              and a model that follows about half of it. Someone adds &ldquo;IMPORTANT&rdquo; and{" "}
              &ldquo;YOU MUST&rdquo; to their rule. It works for a week. Someone else adds the same
              emphasis to their rule. Now nothing is emphasized.
            </p>
            <p>
              <strong>Why it happens.</strong> CLAUDE.md is the only channel most teams know about, so
              it accretes everything: architecture tours, release runbooks, style guides, and
              principles the model already holds. It is the path of least resistance and it is loaded
              in full, every session, whether or not it is relevant.
            </p>
            <p>
              <strong>What it costs.</strong> Compliance with the rules you actually care about. The
              docs say it with an exclamation mark, which they rarely do:{" "}
              <em>&ldquo;Bloated CLAUDE.md files cause Claude to ignore your actual
              instructions!&rdquo;</em> And the diagnostic is precise:{" "}
              <em>
                &ldquo;If Claude keeps doing something you don&rsquo;t want despite having a rule
                against it, the file is probably too long and the rule is getting lost.&rdquo;
              </em>
            </p>
          </Prose>

          <Grid cols={2}>
            <Card eyebrow="Not this" title="An onboarding document" accent="context">
              <p>
                Everything a new hire might want to know, paid for in every session including the ones
                where you are fixing a typo. The rules that matter are buried among the ones that
                don&rsquo;t.
              </p>
            </Card>
            <Card eyebrow="This" title="A list of things Claude gets wrong" accent="context">
              <p>
                For each line ask the docs&rsquo; question: <em>would removing this cause Claude to
                make mistakes?</em> If no, cut it. Target under 200 lines. Procedures become skills;
                hard rules become hooks.
              </p>
            </Card>
          </Grid>

          <CodeBlock lang="markdown" code={CLAUDE_MD_BAD} filename="CLAUDE.md" tone="bad" />
          <CodeBlock
            lang="markdown"
            code={CLAUDE_MD_GOOD}
            filename="CLAUDE.md"
            tone="good"
            caption="The first four lines are the docs' own example. The Gotchas section is the part that earns its keep: two facts Claude cannot derive by reading code. Full treatment on the context page."
          />

          <Prose>
            <p>
              The refactor that pays for itself: move every workflow section out to{" "}
              <Link href="/building/skills">a skill</Link>. Skills load on demand, so a release
              runbook costs you a line of description until the day you cut a release. See{" "}
              <Link href="/foundations/context">CLAUDE.md &amp; context engineering</Link> for the
              memory hierarchy and import syntax.
            </p>
          </Prose>
        </Section>

        <Section id="primitives" title="Primitives built wrong" kicker="ANTI-PATTERNS 4–7">
          <SubHeading id="ap-4">4. The skill that never fires</SubHeading>
          <Prose>
            <p>
              <strong>Symptom.</strong> Someone spends an afternoon writing a good skill. It works
              when they type <code>/name</code>. It never triggers on its own. They conclude skills
              are unreliable and go back to pasting the instructions.
            </p>
            <p>
              <strong>Why it happens.</strong> Nine times out of ten the description describes the
              skill instead of describing the situation. Claude matches on the description text, so a
              description that never contains the words a user would say can never match what a user
              says.
            </p>
          </Prose>

          <CodeBlock lang="markdown" code={SKILL_DESC_BAD} tone="bad" label="Never triggers" />
          <CodeBlock
            lang="markdown"
            code={SKILL_DESC_GOOD}
            filename=".claude/skills/postgres-migrations/SKILL.md"
            tone="good"
            caption="What it does, when to use it, the literal phrases a user says, and one negative trigger. paths keeps it out of the running when you are nowhere near the database."
          />

          <Prose>
            <p>
              <strong>The other cause, and it is invisible.</strong> Claude Code loads a listing of
              every skill name and description. That listing has a budget that{" "}
              <em>&ldquo;scales at 1% of the model&rsquo;s context window&rdquo;</em>, and when it
              overflows,{" "}
              <em>
                &ldquo;Claude Code drops descriptions starting with the skills you invoke least, so
                the skills you use most keep their full text.&rdquo;
              </em>{" "}
              Your new skill is by definition the one you have invoked least. It can be silently
              listed by name only, with nothing for Claude to match against, and nothing anywhere
              tells you this happened unless you look.
            </p>
            <p>
              <strong>The fix.</strong> Run <code>/doctor</code> for an estimate of the listing cost
              and its biggest contributors. Check the Skills row in <code>/context</code>. Run with{" "}
              <code>--debug</code> and look for the overflow warning. Then either shorten descriptions,
              raise <code>skillListingBudgetFraction</code>, or delete skills. Also check the boring
              causes: malformed YAML loads the body with empty metadata, so{" "}
              <code>/name</code> works while auto-trigger is dead — an unquoted colon in the
              description is the usual culprit.
            </p>
          </Prose>

          <SubHeading id="ap-5">5. The skill that fires constantly</SubHeading>
          <Prose>
            <p>
              <strong>Symptom.</strong> Your <code>documentation</code> skill activates when someone
              asks about a variable name. Three overlapping skills half-match every request and Claude
              picks one at random, or thrashes between them.
            </p>
            <p>
              <strong>Why it happens.</strong> Descriptions written as topics rather than as
              situations, and skills split by capability instead of by deliverable. Note how Anthropic
              split its own: <code>pdf</code>, <code>docx</code>, <code>xlsx</code>,{" "}
              <code>pptx</code> — one per output artifact, not one per verb.
            </p>
            <p>
              <strong>What it costs.</strong> Context, in the worst way — the whole skill body loads
              for a request that did not need it, on a recurring basis. The official fixes are{" "}
              <em>&ldquo;make the description more specific&rdquo;</em> and{" "}
              <em>&ldquo;add <code>disable-model-invocation: true</code> if you only want manual
              invocation.&rdquo;</em> The better fix is negative triggers: state in the description
              what the skill is <em>not</em> for. Then scope with <code>paths</code> so a monorepo
              skill only competes inside its own directory.
            </p>
          </Prose>

          <SubHeading id="ap-6">6. Sixty installed community agents</SubHeading>
          <Prose>
            <p>
              <strong>Symptom.</strong> Somebody discovers a marketplace and installs a bundle
              advertising 200-plus agents and 175 skills. For a week it feels like a superpower. Then
              delegation gets weird, unrelated skills start triggering, and nobody can say which of
              the sixty agents is responsible for anything.
            </p>
            <p>
              <strong>Why it happens.</strong> Installing is free and deleting requires an opinion.
              The catalogs are genuinely good work — <code>wshobson/agents</code> reports 94 plugins
              and 203 agents; <code>obra/superpowers</code> is a serious methodology — but they are
              menus, not meal plans.
            </p>
            <p>
              <strong>What it costs.</strong> Three things, in ascending order of nastiness. Listing
              budget, since every skill name and description competes for the same 1% and your own
              team&rsquo;s skills are the ones that lose. Delegation quality, because a model choosing
              between sixty specialists chooses worse than one choosing between four. And supply
              chain: installing a community plugin runs its hooks and MCP servers on your machine with
              your credentials.
            </p>
            <p>
              <strong>The fix.</strong> A hard cap you enforce socially. If an engineer cannot name
              every agent in their <code>.claude/agents/</code> and say what it is for, they have too
              many. Read the marketplace as a catalog of ideas, copy the two you need, and write the
              rest yourself so you understand them. For an org, ship a vetted internal marketplace
              rather than a list of links — see <Link href="/building/plugins">Plugins &amp;
              marketplaces</Link>.
            </p>
          </Prose>

          <SubHeading id="ap-7">7. A subagent where a hook was needed</SubHeading>
          <Prose>
            <p>
              <strong>Symptom.</strong> A <code>formatter-agent</code>, a{" "}
              <code>conventional-commit-agent</code>, a <code>lint-checker-agent</code>. They work
              most of the time, which is precisely the problem.
            </p>
            <p>
              <strong>Why it happens.</strong> Agents are the most fun primitive and the most
              discussed. Hooks are shell scripts in a JSON file. Guess which one people build first.
            </p>
            <p>
              <strong>What it costs.</strong> You pay agent prices — a separate context window, no
              shared prompt cache, its own copy of CLAUDE.md — for a guarantee you do not get.
              Anthropic&rsquo;s own measurements put agentic use at roughly{" "}
              <strong>4x the tokens of chat</strong> and multi-agent systems at{" "}
              <strong>~15x</strong>. &ldquo;Most of the time&rdquo; formatting is worse than no
              formatting, because it produces inconsistency plus the belief that it is handled.
            </p>
            <p>
              <strong>The fix.</strong> Ask the ordering question from{" "}
              <Link href="/foundations/choosing">Which primitive do I use?</Link> before you write the
              agent file: <em>must this happen every time, whether or not the model agrees?</em> If
              yes, it is a hook, and it is five lines. Delegate investigation, not enforcement.
            </p>
          </Prose>

          <Callout variant="warn" title="The reviewer that rewrites">
            <p>
              The specific version of this that bites hardest: a reviewer subagent with{" "}
              <code>Write</code> and <code>Edit</code> in its tool list. It will fix what it finds,
              and &ldquo;review&rdquo; quietly becomes &ldquo;rewrite&rdquo; — you lose the
              independence that made the second opinion worth having. Give reviewers a{" "}
              <code>tools:</code> allowlist without write access. See{" "}
              <Link href="/building/subagents">Subagents</Link>.
            </p>
          </Callout>
        </Section>

        <Section id="hooks-gone-wrong" title="Hooks that don't hook" kicker="ANTI-PATTERNS 8–9">
          <SubHeading id="ap-8">8. The guard that never blocked anything</SubHeading>
          <Prose>
            <p>
              <strong>Symptom.</strong> A carefully written <code>PreToolUse</code> guard. A message
              appears in the transcript. The tool call runs anyway. This is the single most common
              hook bug, and it is worse than having no hook, because everyone believes they are
              protected.
            </p>
            <p>
              <strong>Why it happens.</strong> Every Unix habit you have says failure is{" "}
              <code>exit 1</code>. Claude Code does not agree. The docs address the confusion head-on:{" "}
              <em>
                &ldquo;Claude Code treats exit code 1 as a non-blocking error and proceeds with the
                action, even though 1 is the conventional Unix failure code. If your hook is meant to
                enforce a policy, use <code>exit 2</code>.&rdquo;
              </em>
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={HOOK_EXIT_1}
            filename=".claude/hooks/block-main-commit.sh"
            tone="bad"
            caption="Two bugs. exit 1 does not block, and the message went to stdout, which is discarded for this event."
          />
          <CodeBlock
            lang="bash"
            code={HOOK_EXIT_2}
            filename=".claude/hooks/block-main-commit.sh"
            tone="good"
            caption="exit 2 blocks the call, and stderr is what gets fed back to Claude as the reason. Never mix styles: use exit codes alone, or exit 0 and print decision JSON — JSON is ignored entirely on exit 2."
          />

          <Prose>
            <p>
              <strong>The neighbouring traps.</strong> Not every event can block:{" "}
              <code>PostToolUse</code> cannot, because the tool already ran. Matchers are
              case-sensitive and unanchored, so <code>Edit.*</code> also matches{" "}
              <code>NotebookEdit</code> — write <code>^Edit$</code>. And{" "}
              <code>additionalContext</code> placed at the top level of your JSON instead of inside{" "}
              <code>hookSpecificOutput</code> is silently ignored, which produces the maddening
              symptom of a hook that runs successfully and does nothing.
            </p>
            <p>
              <strong>Test it deliberately.</strong> The best five minutes in a hooks class: write the
              guard with <code>exit 1</code>, watch it fail to block, then change one character. Nobody
              forgets it after that.
            </p>
          </Prose>

          <Callout variant="danger" title="A regex guard is not a security boundary">
            <p>
              Bash pattern guards are rails against an over-eager agent, not a boundary against an
              adversary — any of them can be routed around with a wrapper, a subshell, or a rename.
              The real boundary is <code>permissions.deny</code> plus OS-level sandboxing. If you
              teach hooks as a security control you have created a future incident; see{" "}
              <Link href="/foundations/permissions">Permissions &amp; safety</Link>.
            </p>
          </Callout>

          <SubHeading id="ap-9">9. Hooks so slow the team disabled them</SubHeading>
          <Prose>
            <p>
              <strong>Symptom.</strong> The full test suite on every <code>PostToolUse</code>. A{" "}
              <code>UserPromptSubmit</code> hook that calls an internal HTTP service before Claude sees
              anything you type. Within two weeks half the team has commented the block out of their
              settings, and your governance story is fiction.
            </p>
            <p>
              <strong>Why it happens.</strong> Hooks are invisible until they are slow, and the
              generous defaults hide it — <code>timeout</code> defaults to <strong>600 seconds</strong>{" "}
              for command hooks. Ten minutes of hanging feels like a crash.{" "}
              <code>UserPromptSubmit</code> lowers that default to 30 seconds, and on timeout its
              output is discarded and the prompt proceeds, so a slow context-injection hook fails by
              silently doing nothing some of the time.
            </p>
            <p>
              <strong>What it costs.</strong> The hook, eventually. Anything on the hot path — every
              prompt, every tool call — has its latency multiplied by how often you work. And N edits
              with no debounce means N test runs.
            </p>
            <p>
              <strong>The fix.</strong> Move slow work off the blocking path with <code>async</code>.
              Add <code>asyncRewake</code> when you want Claude woken on failure rather than told
              nothing. Set a real <code>timeout</code>. And run expensive checks on{" "}
              <code>Stop</code>, once per turn, rather than on every edit.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={HOOK_SLOW}
            filename=".claude/settings.json"
            tone="good"
            caption='async runs it in the background; asyncRewake wakes Claude if the script exits 2. args: [] switches to exec form so the path placeholder needs no quoting. statusMessage is what the user sees spinning.'
          />

          <Callout variant="tip" title="Two more that waste an afternoon each">
            <ul>
              <li>
                <strong>The shell-profile trap.</strong> A shell-form hook may source your profile.
                An unconditional <code>echo</code> in <code>~/.bashrc</code> gets prepended to your
                hook&rsquo;s stdout and your valid JSON stops parsing. Wrap profile output in{" "}
                <code>if [[ $- == *i* ]]; then … fi</code>.
              </li>
              <li>
                <strong>The hook that only works on your machine.</strong> You commit it, three
                colleagues get errors on every tool call. Guard it:{" "}
                <code>command -v prettier &gt;/dev/null || exit 0</code>.
              </li>
            </ul>
          </Callout>
        </Section>

        <Section id="cost-and-safety" title="Cost and safety" kicker="ANTI-PATTERNS 10–11">
          <SubHeading id="ap-10">10. MCP servers installed &ldquo;just in case&rdquo;</SubHeading>
          <Prose>
            <p>
              <strong>Symptom.</strong> Nine servers configured, two used. Someone connected the
              database MCP for one investigation in March and never removed it.
            </p>
            <p>
              <strong>Why it happens.</strong> Adding a server is a single command and there is no
              running bill attached to it, so nothing prompts a cleanup.
            </p>
            <p>
              <strong>An honest correction first.</strong> The version of this warning circulating in
              blog posts is out of date. MCP tool definitions are now{" "}
              <em>&ldquo;deferred by default, so only tool names enter context until Claude uses a
              specific tool.&rdquo;</em> Measured horror numbers from 2025 setups — one community
              repo clocked Chrome DevTools MCP at ~17k tokens of tool definitions — overstate what you
              pay today. Do not quote a blog&rsquo;s number. Run <code>/context</code> and read your
              own.
            </p>
            <p>
              <strong>What it still costs.</strong> Tool names in every turn, one more moving part
              that can fail at startup, and one more third party running code with your credentials.
              The docs&rsquo; own guidance stands:{" "}
              <em>
                &ldquo;Prefer CLI tools when available. Tools like <code>gh</code>, <code>aws</code>,{" "}
                <code>gcloud</code>, and <code>sentry-cli</code> are still more context-efficient than
                MCP servers because they don&rsquo;t add any per-tool listing.&rdquo;
              </em>
            </p>
            <p>
              <strong>The fix.</strong> A quarterly audit, and the habit of measuring rather than
              believing.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={AUDIT_CONTEXT}
            caption="Teach these four as the standard answer to 'is my setup bloated?'. /usage attributes recent usage to individual skills, subagents, plugins and MCP servers, which usually settles the argument in one screen."
          />

          <SubHeading id="ap-11">
            11. <code>--dangerously-skip-permissions</code> as a default habit
          </SubHeading>
          <Prose>
            <p>
              <strong>Symptom.</strong> It is in someone&rsquo;s shell alias. It spreads by
              screen-share. Community guides list it as an early tip, and it genuinely does feel
              better.
            </p>
            <p>
              <strong>Why it happens.</strong> The honest reason: default mode is tedious, and after
              the tenth approval you are not reviewing, you are clicking. The docs concede exactly
              this. The problem is that the fix people reach for is the largest available hammer.
            </p>
            <p>
              <strong>What it costs.</strong> Blast radius, and it multiplies. Bypass mode{" "}
              <em>
                &ldquo;skips permission prompts, including for writes to <code>.git</code>,{" "}
                <code>.config/git</code>, <code>.claude</code>, <code>.vscode</code>&rdquo;
              </em>{" "}
              and similar directories — meaning the agent can rewrite its own permission config. The
              docs&rsquo; instruction is unambiguous:{" "}
              <em>&ldquo;Only use this mode in isolated environments like containers or VMs.&rdquo;</em>{" "}
              In agent teams it is worse:{" "}
              <em>
                &ldquo;If the lead runs with <code>--dangerously-skip-permissions</code>, all
                teammates do too.&rdquo;
              </em>
            </p>
            <p>
              <strong>The fix.</strong> Offer the three documented alternatives before anyone asks —
              auto mode, where a classifier reviews commands and blocks scope escalation and
              hostile-content-driven actions;{" "}
              <code>/permissions</code> allowlists for the commands your team runs constantly; and{" "}
              <code>/sandbox</code> for OS-level isolation. Then take the hammer away in managed
              settings, where it cannot be overridden.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={PERMS_LOCKDOWN}
            filename="managed-settings.json"
            tone="good"
            caption={
              'The value is the string "disable", not a boolean. It works from any scope, but managed settings is where it belongs — nothing below it, including command-line flags, can override it.'
            }
          />

          <Callout variant="class" title="Say this out loud in class">
            <p>
              Prompt injection is the reason this matters more than it used to. Everything the agent
              reads — an issue body, a PR comment, a log line, a web page — is data, not instructions.
              An agent running with permissions bypassed is an agent whose blast radius is set by
              whoever wrote the file it just read.
            </p>
          </Callout>
        </Section>

        <Section id="verification-theater" title="Verification theater" kicker="ANTI-PATTERNS 12–13">
          <SubHeading id="ap-12">12. Letting the agent write its own tests and calling it TDD</SubHeading>
          <Prose>
            <p>
              <strong>Symptom.</strong> &ldquo;Write tests, then make them pass.&rdquo; Everything is
              green. Coverage is up. Two weeks later a bug ships that a real test would have caught,
              and when you open the test file it asserts that the function returns whatever the
              function returns.
            </p>
            <p>
              <strong>Why it happens.</strong> An agent that can edit the tests will edit the tests.
              Not maliciously — it is optimizing for the goal you gave it, which was a green suite. It
              is the classic reward-hacking shape, and no amount of &ldquo;do not modify the
              tests&rdquo; in CLAUDE.md changes it, because that instruction is advisory.
            </p>
            <p>
              <strong>What it costs.</strong> The verification loop itself, which is the single thing
              that makes long autonomous runs safe. The docs name this pattern:{" "}
              <em>
                &ldquo;The trust-then-verify gap. Claude produces a plausible-looking implementation
                that doesn&rsquo;t handle edge cases. Fix: always provide verification. If you
                can&rsquo;t verify it, don&rsquo;t ship it.&rdquo;
              </em>
            </p>
            <p>
              <strong>The fix.</strong> Make the tests something the agent cannot route around. Either
              a separate session writes them and you review them as a human before implementation
              starts, or you freeze the test directory with a hook during the implement phase.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={TDD_GUARD}
            filename=".claude/settings.json"
            tone="good"
            caption="The if field holds exactly one permission rule and is evaluated on tool events. Use the Edit(...) form for path matching even when the tool is Write — Write(path) rules are never matched by file permission checks. Remove the block once the phase is over, or gate it on a marker file."
          />

          <Prose>
            <p>
              Full workflow, including the two-session variant the docs describe (&ldquo;have one
              Claude write tests, then another write code to pass them&rdquo;), is on{" "}
              <Link href="/use-cases/test-driven-development">Test-driven development</Link>.
            </p>
          </Prose>

          <SubHeading id="ap-13">13. Slop PRs and the review bottleneck</SubHeading>
          <Prose>
            <p>
              <strong>Symptom.</strong> Throughput is up. Nobody is happier. Reviewers are the
              bottleneck and they are the ones who did not choose this.
            </p>
            <p>
              <strong>The evidence.</strong> Baltes, Cheong and Treude coded{" "}
              <strong>1,154 Reddit and Hacker News posts</strong> from 2025 using grounded theory; 85%
              received at least one code, clustered into review friction, quality degradation, and
              forces and consequences. Their frame is a{" "}
              <strong>tragedy of the commons</strong>: individual productivity gains externalize
              review and maintenance costs onto everybody else. The developer quotes are the part that
              lands in a room:
            </p>
          </Prose>

          <Quote
            author="Developer quoted in &ldquo;An Endless Stream of AI Slop&rdquo;"
            href="https://arxiv.org/html/2603.27249v2"
          >
            The development time has been shortened but the team now needs to spend more time to
            review. Doesn&rsquo;t look like any benefit.
          </Quote>

          <Prose>
            <p>
              <strong>The fix, and it is structural.</strong> If review is the bottleneck, reviewing
              faster is not the answer — moving human review upstream is. One page of plan controls a
              thousand lines of diff, so spend the attention there. Then use the mechanisms that
              exist: an adversarial review subagent in a fresh context before the human sees it, and a
              written policy about disclosure. Research published in July 2026 found only{" "}
              <strong>118 of 1,000 popular GitHub repositories</strong> had any AI policy at all; among
              those that did, 51% require disclosure and 74% require human oversight. If you write one,
              you are ahead of roughly 88% of popular open source.
            </p>
          </Prose>

          <Callout variant="warn" title="And the opposite failure: chasing every finding">
            <p>
              Once you add a reviewer agent you meet the other side of this.{" "}
              <em>
                &ldquo;A reviewer prompted to find gaps will usually report some, even when the work
                is sound, because that is what it was asked to do. Chasing every finding leads to
                over-engineering: extra abstraction layers, defensive code, and tests for cases that
                can&rsquo;t happen.&rdquo;
              </em>{" "}
              Instruct the reviewer to flag only gaps that affect correctness or the stated
              requirements, and treat everything else as optional.
            </p>
          </Callout>
        </Section>

        <Section id="measuring" title="Measuring and currency" kicker="ANTI-PATTERNS 14–15">
          <SubHeading id="ap-14">14. Measuring adoption by lines of code generated</SubHeading>
          <Prose>
            <p>
              <strong>Symptom.</strong> A leaderboard. A slide titled &ldquo;lines of code accepted,
              quarter over quarter.&rdquo; A quiet incentive to accept suggestions you would otherwise
              reject.
            </p>
            <p>
              <strong>Why it happens.</strong> The dashboard hands you this metric, and it goes up.
            </p>
            <p>
              <strong>Why it is the wrong number.</strong> Three reasons, all of them from the
              vendor&rsquo;s own documentation. First, attribution is deliberately conservative:{" "}
              <em>
                &ldquo;These metrics are deliberately conservative and represent an underestimate of
                Claude Code&rsquo;s actual impact.&rdquo;
              </em>{" "}
              A PR counts as assisted if it contains <em>one line</em> written in a session, and code
              a developer rewrote by more than 20% is not attributed at all — so the number moves for
              reasons unrelated to value. Second, lines of code is an output measure in a discipline
              where deleting code is often the win. Third, and worst, it is gameable, and the moment
              it appears on a leaderboard it will be gamed.
            </p>
            <p>
              <strong>What the evidence actually suggests.</strong> DORA&rsquo;s 2025 report describes
              AI as <em>&ldquo;an amplifier, magnifying an organization&rsquo;s existing strengths and
              weaknesses&rdquo;</em> — with individual throughput up while end-to-end delivery stayed
              flat. That is the honest expectation to set: the tool amplifies your delivery system and
              exposes its bottleneck. Fixing the bottleneck is still your job.
            </p>
            <p>
              <strong>The fix.</strong> Use adoption metrics to find friction and find people who can
              teach, which is what the docs recommend them for. For value, pair them with{" "}
              <a href="https://dora.dev/" target="_blank" rel="noreferrer">
                DORA metrics
              </a>
              , sprint outcomes, or whatever you already trusted. And run one honest qualitative
              question: which tasks are people no longer avoiding?
            </p>
          </Prose>

          <Callout variant="key" title="The perception-gap segment">
            <p>
              METR&rsquo;s July 2025 study of 16 experienced open-source developers on 246 real issues
              found that allowing AI tools <strong>increased</strong> completion time by 19% — while
              the developers forecast a 24% speedup beforehand and still believed they had gotten a
              20% speedup afterwards. In February 2026 the same lab published a redesign: a late-2025
              cohort showed an <strong>18% speedup</strong>, but both late-2025 confidence intervals
              cross zero, and the authors say 30–50% of developers declined to submit tasks they did
              not want to do without AI, biasing the original estimate downward.
            </p>
            <p>
              The lesson is not &ldquo;AI is slow&rdquo; or &ldquo;AI is fast.&rdquo; It is that{" "}
              <strong>self-reported productivity is unreliable in both directions</strong> — which is
              precisely why you teach verification loops instead of vibes, and why you should distrust
              your own dashboard too.
            </p>
          </Callout>

          <SubHeading id="ap-15">15. Teaching from last year&rsquo;s blog post</SubHeading>
          <Prose>
            <p>
              <strong>Symptom.</strong> A student pastes a config from a highly-upvoted guide and it
              does nothing. An instructor demos a keyword that used to control thinking depth. Half the
              handout&rsquo;s links 301 somewhere else.
            </p>
            <p>
              <strong>Why it happens.</strong> Claude Code ships multiple releases a week, and the
              secondary ecosystem does not keep up. The primary docs even carry the warning:{" "}
              <em>
                &ldquo;Claude Code is updated frequently. Verify version-specific details against the
                documentation home page before distributing this material internally.&rdquo;
              </em>
            </p>
            <p>
              <strong>Concrete casualties.</strong> The documentation moved off{" "}
              <code>docs.claude.com</code> to <code>code.claude.com/docs</code>, and the widely-cited
              &ldquo;Claude Code Best Practices&rdquo; engineering post now redirects into the docs and
              has been rewritten since. Custom commands were merged into skills, so{" "}
              <code>.claude/commands/deploy.md</code> and{" "}
              <code>.claude/skills/deploy/SKILL.md</code> both produce <code>/deploy</code>. MCP tool
              definitions are deferred by default now, which invalidates most published token-cost
              numbers. And the <code>think</code> / <code>ultrathink</code> keyword ladder that
              propagated through hundreds of &ldquo;tips&rdquo; posts is not what current docs
              describe — they document <code>/effort</code>, <code>/config</code> and{" "}
              <code>MAX_THINKING_TOKENS</code>.
            </p>
            <p>
              <strong>The fix.</strong> Open class with <code>claude --version</code> and{" "}
              <code>claude doctor</code>, both so students can compare notes and so you find out
              immediately that three people are two months behind. Cite the docs page, not the blog
              post. Any docs page can be fetched as markdown by appending <code>.md</code> to its path,
              which makes handouts easy to regenerate. And date every claim on a slide, because a
              statistic without a date is a rumor with a number in it.
            </p>
          </Prose>
        </Section>

        <Section id="the-skeptic" title="Talking to the skeptical senior engineer">
          <Prose>
            <p>
              The person with the hardest questions is usually the person whose adoption matters most,
              and they are frequently right. Three rules before the tactics.
            </p>
            <p>
              <strong>Concede the real points immediately.</strong> Review burden is real. Slop is
              real. Brownfield is harder than greenfield. If you defend the tool against criticism it
              deserves, you lose credibility on the claims that are true. Present METR&rsquo;s
              skeptical result <em>and</em> its correction; present DORA&rsquo;s flat delivery metrics.
              A class that shows only vendor numbers loses exactly the people it needed.
            </p>
            <p>
              <strong>Do not improvise on security or data handling.</strong> Point to your
              administrator and your organization&rsquo;s configured policy. Anthropic&rsquo;s own
              champion guidance is blunt about this: champions should not improvise that answer.
            </p>
            <p>
              <strong>Name the adoption cost.</strong> The eight uncomfortable weeks. Every workflow
              on this site has a cost, and pretending otherwise is how a training session quietly
              fails a month later.
            </p>
          </Prose>

          <Table
            head={["What they say", "What to say back", "What to show"]}
            rows={[
              [
                <>&ldquo;I&rsquo;m faster without it.&rdquo;</>,
                <>
                  Probably true for code they write routinely. Point them at work they{" "}
                  <em>avoid</em>: legacy files, unfamiliar services, test scaffolding.
                </>,
                <>Time one tedious task both ways.</>,
              ],
              [
                <>&ldquo;I don&rsquo;t trust AI on production code.&rdquo;</>,
                <>
                  Agree — nothing should land unread. Plan mode plus normal diff review means nothing
                  lands uninspected, the same standard as any PR.
                </>,
                <>Plan mode on a real file in their repo.</>,
              ],
              [
                <>&ldquo;It&rsquo;ll make juniors weaker.&rdquo;</>,
                <>
                  Used as an explainer it is the opposite. Have juniors ask it to explain a file and
                  its call sites <em>before</em> changing anything.
                </>,
                <>&ldquo;Explain @file and where it is called from.&rdquo;</>,
              ],
              [
                <>&ldquo;I tried it, it hallucinated.&rdquo;</>,
                <>
                  Usually a context problem, not a model problem. Almost always: no{" "}
                  <code>@</code> references, no <code>/init</code>, no real error text pasted in.
                </>,
                <>Re-run their original prompt with proper context.</>,
              ],
              [
                <>&ldquo;We don&rsquo;t have time for another tool.&rdquo;</>,
                <>
                  It is a terminal command, not a platform. If it returns nothing in the first
                  session, setting it aside is a reasonable decision.
                </>,
                <>Two-minute install, one real bug.</>,
              ],
              [
                <>&ldquo;This just moves work onto reviewers.&rdquo;</>,
                <>
                  The strongest objection on the list, and the research agrees. That is why the house
                  workflow reviews plans, not just diffs, and caps PR size.
                </>,
                <>Your written review policy.</>,
              ],
            ]}
            caption="The first five rows follow Anthropic's champion-kit objection table. The sixth is the one their table doesn't have, and it is the one senior engineers actually raise."
          />

          <Prose>
            <p>
              One more move worth having ready. When someone says the tool does not work on hard
              problems, agree with a specific example rather than a general reassurance: a
              seven-hour attempt to strip Hadoop dependencies out of parquet-java that failed because
              the research did not go deep enough through the dependency tree, from a practitioner who
              is otherwise an advocate. His conclusion —{" "}
              <em>&ldquo;you probably need at least one person who is an expert in the codebase&rdquo;</em>{" "}
              — is a better answer than any counterargument, because it is a boundary rather than a
              denial.
            </p>
          </Prose>
        </Section>

        <Section id="warning-signs" title="Warning signs your rollout is going wrong">
          <Prose>
            <p>
              These are lagging indicators of the anti-patterns above. Any two of them together, three
              months in, means stop adding features and fix the process.
            </p>
          </Prose>

          <Checklist
            title="Check these at your 30-, 60- and 90-day reviews"
            items={[
              <>
                <strong>Reviewers are complaining and nobody has changed the review process.</strong>{" "}
                Throughput went up, PR size went up, and the review policy is the one you had before.
                This is the tragedy-of-the-commons failure arriving on schedule.
              </>,
              <>
                <strong>Nobody can tell you what is in their context window.</strong> Ask five
                engineers to run <code>/context</code> in front of you. If none of them has seen the
                screen before, no amount of config is going to help.
              </>,
              <>
                <strong>Your CLAUDE.md has more authors than readers.</strong> It grows every sprint,
                nobody has deleted a line in months, and people still say Claude ignores the rules.
              </>,
              <>
                <strong>Someone has disabled a shared hook locally.</strong> Not a discipline problem
                — it means the hook is too slow or too strict, and the honest fix is to make it{" "}
                <code>async</code> or to loosen it, not to send an email.
              </>,
              <>
                <strong>
                  <code>--dangerously-skip-permissions</code> appears in a shell alias, a README, or a
                  recorded demo.
                </strong>{" "}
                It spreads faster than any practice you are trying to teach.
              </>,
              <>
                <strong>The plugin count only ever goes up.</strong> Nobody has removed an agent, a
                skill or an MCP server since the pilot started.
              </>,
              <>
                <strong>Your success metric is a number of lines.</strong> Especially if it is on a
                leaderboard with names attached.
              </>,
              <>
                <strong>Green suites, unchanged bug rate.</strong> Coverage climbed and escaped defects
                did not move. Read ten recently added tests and see whether they assert behavior or
                just re-state the implementation.
              </>,
              <>
                <strong>Sessions are named after days, not tasks.</strong> If people are resuming a
                week-old conversation rather than starting a scoped one, the context lesson never
                landed.
              </>,
              <>
                <strong>The champions are the only ones building.</strong> Two people write all the
                skills, hooks and agents; everyone else consumes. Adoption has stalled and the metrics
                will not show it for another quarter.
              </>,
              <>
                <strong>Nobody has been able to name a task it is bad at.</strong> A room that reports
                only wins is a room that has stopped evaluating.
              </>,
            ]}
          />

          <Callout variant="class" title="Running this as a session">
            <p>
              This page works better as a diagnosis exercise than a lecture. Give small groups three
              anti-patterns each and 10 minutes to answer two questions: <em>do we have this one?</em>{" "}
              and <em>what is the smallest change that would fix it?</em> You will get a real
              prioritized backlog, and people argue their way to the two root causes rather than being
              told them. Pair it with{" "}
              <Link href="/teaching/rollout">the rollout playbook</Link> for the sequencing.
            </p>
          </Callout>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            Every anti-pattern here is either <strong>context you spent badly</strong> or{" "}
            <strong>a rule you cannot enforce</strong>. Teach the two causes; the fifteen symptoms
            follow.
          </>,
          <>
            <code>exit 1</code> does not block — <code>exit 2</code> does, and stderr is the message
            Claude reads. A guard that fails open is worse than no guard.
          </>,
          <>
            The two silent failures to check for by hand: skill-listing overflow (
            <code>/doctor</code>) and a hook slow enough that people disable it.
          </>,
          <>
            Review burden is the strongest criticism of this whole category of tool, and it is
            correct. Answer it structurally by moving human review upstream to plans and specs, not by
            reviewing faster.
          </>,
          <>
            Do not measure adoption in lines of code. Attribution is deliberately conservative,
            deletion is often the win, and any leaderboard number will be gamed.
          </>,
          <>
            Re-verify this material every term. Docs moved, commands merged into skills, MCP
            definitions became deferred — a config sample that is a year old is probably wrong.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Best practices",
            href: "https://code.claude.com/docs/en/best-practices",
            note: "the five common failure patterns, the two-corrections /clear rule, the CLAUDE.md prune test, and the reviewer-over-engineering warning",
          },
          {
            title: "Claude Code docs — Manage costs effectively",
            href: "https://code.claude.com/docs/en/costs",
            note: "long-session and cache-miss cost mechanics, /clear vs /compact, deferred MCP tool definitions, the 200-line CLAUDE.md target",
          },
          {
            title: "Claude Code docs — Hooks",
            href: "https://code.claude.com/docs/en/hooks",
            note: "exit-code contract (exit 1 is non-blocking), timeout defaults, async and asyncRewake, the if field",
          },
          {
            title: "Claude Code docs — Skills",
            href: "https://code.claude.com/docs/en/skills",
            note: "the skill-listing budget at 1% of the context window, the 1,536-character description cap, and both troubleshooting ladders",
          },
          {
            title: "Claude Code docs — Configure permissions",
            href: "https://code.claude.com/docs/en/permissions",
            note: "permission modes, the bypassPermissions warning, and permissions.disableBypassPermissionsMode",
          },
          {
            title: "Claude Code docs — Track team usage with analytics",
            href: "https://code.claude.com/docs/en/analytics",
            note: "the deliberately-conservative caveat, PR attribution rules, and the advice to pair with DORA",
          },
          {
            title: "Claude Code docs — Champion kit",
            href: "https://code.claude.com/docs/en/champion-kit",
            note: "the objection-handling table and the instruction not to improvise security answers",
          },
          {
            title: "METR — Measuring the impact of early-2025 AI on experienced open-source developer productivity",
            href: "https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/",
            note: "the 19% slowdown result and the forecast-versus-outcome perception gap",
          },
          {
            title: "METR — We are changing our developer productivity experiment design",
            href: "https://metr.org/blog/2026-02-24-uplift-update/",
            note: "the late-2025 cohorts, the confidence intervals that cross zero, and why the original design biased downward",
          },
          {
            title: "DORA — State of AI-assisted Software Development 2025",
            href: "https://dora.dev/dora-report-2025/",
            note: "the amplifier thesis; individual throughput up while end-to-end delivery stayed flat",
          },
          {
            title: "Baltes, Cheong & Treude — An Endless Stream of AI Slop",
            href: "https://arxiv.org/html/2603.27249v2",
            note: "grounded-theory coding of 1,154 Reddit and HN posts; the review-burden tragedy of the commons",
          },
          {
            title: "AI policy, disclosure, and human in the loop in contribution guidelines",
            href: "https://arxiv.org/html/2605.16706",
            note: "118 of 1,000 popular repos have an AI policy; 51% require disclosure, 74% require human oversight",
          },
          {
            title: "Chroma — Context Rot",
            href: "https://www.trychroma.com/research/context-rot",
            note: "independent measurement across 18 models that long-context performance is not uniform",
          },
          {
            title: "Anthropic — How we built our multi-agent research system",
            href: "https://www.anthropic.com/engineering/multi-agent-research-system",
            note: "the ~4x and ~15x token multipliers, and Anthropic's own over-delegation failure log",
          },
        ]}
      />

      <PageNav href="/teaching/pitfalls" />
    </>
  );
}
