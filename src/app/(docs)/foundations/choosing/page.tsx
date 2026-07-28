import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader,
  Section,
  Prose,
  Callout,
  Table,
  Card,
  Grid,
  Takeaways,
  Sources,
  PageNav,
  SubHeading,
} from "@/components/ui";
import { CodeBlock } from "@/components/CodeBlock";
import { PrimitiveDecisionTree } from "@/components/diagrams";
import { PrimitivePicker } from "@/components/PrimitivePicker";

export const metadata: Metadata = {
  title: "Which primitive do I use?",
  description:
    "A decision rule for choosing between CLAUDE.md, skills, slash commands, subagents, hooks, MCP servers and plugins — with the cases where the obvious answer is wrong.",
};

const CONVERGENCE = `.claude/commands/deploy.md          →  /deploy
.claude/skills/deploy/SKILL.md      →  /deploy

# Same command. Same behavior. The skill directory can also carry
# scripts/, references/ and assets/ alongside SKILL.md — the single
# file cannot.`;

const HOOK_NOT_AGENT = `{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "jq -r '.tool_input.file_path // empty' | xargs -r npx prettier --write" }
        ]
      }
    ]
  }
}`;

const SKILL_NOT_CLAUDEMD = `---
name: release
description: Our release procedure — version bump, changelog, tag, deploy gate. Use when the user asks to cut a release, ship a version, or prepare release notes.
disable-model-invocation: true
---

# Cutting a release

1. Confirm \`main\` is green in CI before anything else.
2. \`npm version <major|minor|patch>\` — never hand-edit package.json.
3. Regenerate the changelog from the commit range since the last tag.
...`;

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Start here"
        title="Which primitive do I use?"
        minutes={10}
        accent="accent"
        tags={["decision rule", "comparison"]}
        lede={
          <>
            Claude Code gives you seven ways to change its behavior, and they overlap enough that
            most teams pick wrong at least once. This page is the rule, the flowchart, and the three
            cases where the obvious answer is the wrong one.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="the-rule" title="The rule, in one paragraph">
          <Prose>
            <p>
              Ask what kind of thing you are actually adding.{" "}
              <strong>A fact</strong> goes in CLAUDE.md. <strong>A procedure</strong> becomes a
              skill. <strong>A procedure you want to trigger yourself</strong> becomes a skill you
              mark as manual-only, which is what a slash command now is.{" "}
              <strong>A big investigation</strong> goes to a subagent, so its reading never enters
              your context. <strong>A guarantee</strong> is a hook, because hooks are shell commands
              and shell commands are not subject to the model changing its mind.{" "}
              <strong>Access to a system</strong> is an MCP server.{" "}
              <strong>Distribution to a hundred engineers</strong> is a plugin.
            </p>
            <p>
              Then apply the tiebreaker: <strong>take the cheapest thing that works.</strong> A
              markdown file beats a running process. A hook beats an agent you have to trust. Most
              over-engineering in this space is someone building a subagent for a job a five-line
              hook would have guaranteed.
            </p>
          </Prose>

          <PrimitiveDecisionTree />
        </Section>

        <Section id="picker" title="Try it on your own problem">
          <Prose>
            <p>
              Answer three questions about something that is genuinely annoying you this week.
              Instructors: this works well as a two-minute exercise before the deep dives, because it
              gives everyone a concrete thing to build later.
            </p>
          </Prose>

          <PrimitivePicker />
        </Section>

        <Section id="compare" title="The full comparison">
          <Prose>
            <p>
              The column that decides most arguments is <strong>context cost when idle</strong>. A
              skill costs roughly its name and description until it triggers. An MCP server costs its
              entire tool schema in every single turn, forever, whether or not you use it. That
              asymmetry is why experienced users end up with many skills and few MCP servers.
            </p>
          </Prose>

          <Table
            head={["Primitive", "What it provides", "Who invokes it", "Idle context cost", "Guaranteed?"]}
            rows={[
              [
                <>CLAUDE.md</>,
                <>Always-on facts about this repo</>,
                <>Nobody — it is just always there</>,
                <>Its full length, every session</>,
                <>No, advisory</>,
              ],
              [
                <>Skill</>,
                <>Procedural knowledge, loaded on demand</>,
                <>Claude, when the description matches</>,
                <>Name + description only</>,
                <>No, advisory</>,
              ],
              [
                <>Slash command</>,
                <>The same, but you decide when</>,
                <>You, by typing <code>/name</code></>,
                <>Same as a skill</>,
                <>No, but the timing is yours</>,
              ],
              [
                <>Subagent</>,
                <>Delegated work in a separate context window</>,
                <>Claude delegates; you can also invoke it</>,
                <>Its description in the delegation list</>,
                <>No</>,
              ],
              [
                <>Hook</>,
                <>A shell command on a lifecycle event</>,
                <>The harness, deterministically</>,
                <>None — it is not in context at all</>,
                <>Yes</>,
              ],
              [
                <>MCP server</>,
                <>Tools that reach external systems</>,
                <>Claude calls the tools</>,
                <>Every tool schema, every turn</>,
                <>No</>,
              ],
              [
                <>Plugin</>,
                <>A bundle of all of the above</>,
                <>Whatever it contains</>,
                <>The sum of its parts</>,
                <>Inherits from its parts</>,
              ],
            ]}
            caption="Idle cost is the number that compounds. Everything else you can change later."
          />

          <Callout variant="key" title="The one-line version for a slide">
            <p>
              CLAUDE.md is what Claude always knows. A skill is what it can look up. A subagent is
              someone else doing the reading. A hook is the part that is not up for negotiation.
            </p>
          </Callout>
        </Section>

        <Section id="confused-three" title="The three that get confused constantly">
          <Prose>
            <p>
              CLAUDE.md, skills and hooks are the trio people mix up, because all three feel like
              &ldquo;telling Claude how we do things here.&rdquo; They differ on two axes that
              matter: when they cost you tokens, and whether they can actually enforce anything.
            </p>
          </Prose>

          <Table
            head={["", "CLAUDE.md", "Skill", "Hook"]}
            rows={[
              [
                <>Loaded</>,
                <>Always, every session</>,
                <>Description always; body on trigger</>,
                <>Never — it is shell, not context</>,
              ],
              [<>Enforces?</>, <>No, advisory</>, <>No, advisory</>, <>Yes, deterministic</>],
              [
                <>Good for</>,
                <>
                  Short universal facts — &ldquo;we use pnpm&rdquo;
                </>,
                <>Procedures, domain knowledge, workflows</>,
                <>
                  Hard rules — &ldquo;never commit to main&rdquo;
                </>,
              ],
            ]}
            dense
          />

          <Prose>
            <p>
              The documented failure mode makes the distinction concrete. If a skill seems to stop
              influencing behavior after the first response, the docs suggest strengthening its
              description and instructions <em>or</em> using hooks to enforce the behavior
              deterministically. That <em>or</em> is the whole lesson: prompting harder is one
              option, and making it not a prompt at all is the other.
            </p>
          </Prose>

          <Grid cols={2}>
            <Card eyebrow="Wrong tool" title="A 300-line procedure in CLAUDE.md" accent="context">
              <p>
                You pay for every one of those lines in every session, including the ones where
                nobody is cutting a release. And the model half-follows it, because it is buried in
                a wall of other instructions.
              </p>
            </Card>
            <Card eyebrow="Right tool" title="The same procedure as a skill" accent="skill">
              <p>
                Idle cost drops to a line. The body loads in full at the moment it is relevant, so
                it competes with nothing. Moving a procedure out of CLAUDE.md is a pure win whenever
                it is not needed in every session.
              </p>
            </Card>
          </Grid>

          <CodeBlock
            lang="markdown"
            code={SKILL_NOT_CLAUDEMD}
            filename=".claude/skills/release/SKILL.md"
            tone="good"
            label="Procedure → skill"
            caption="disable-model-invocation: true means Claude will not decide on its own that now is a good time to cut a release. You type /release. That is exactly the guidance the docs give for anything with side effects."
          />
        </Section>

        <Section id="commands-are-skills" title="Slash commands and skills have converged">
          <Prose>
            <p>
              This trips up anyone working from older material. In current Claude Code, custom
              commands were merged into skills. A file at{" "}
              <code>.claude/commands/deploy.md</code> and a skill directory at{" "}
              <code>.claude/skills/deploy/SKILL.md</code> both produce <code>/deploy</code>, and they
              work the same way.
            </p>
          </Prose>

          <CodeBlock lang="bash" code={CONVERGENCE} copy={false} />

          <Prose>
            <p>
              So the real choice is not &ldquo;command or skill&rdquo; — it is{" "}
              <strong>who gets to invoke it</strong>, which you set in frontmatter. Two fields cover
              every case: <code>disable-model-invocation: true</code> means only you can run it, and{" "}
              <code>user-invocable: false</code> means only Claude can. Leave both unset and either
              of you can.
            </p>
            <p>
              Use the single-file form when it is genuinely one prompt. Use the directory form when
              you want to bundle scripts, reference material or templates alongside the
              instructions — that is the only capability the flat file lacks.
            </p>
          </Prose>
        </Section>

        <Section id="compose" title="They compose, in both directions">
          <Prose>
            <p>
              Skills and subagents are not alternatives. They plug into each other, and knowing both
              directions saves you from rebuilding one as the other.
            </p>
          </Prose>

          <Grid cols={2}>
            <Card eyebrow="Direction A" title="Skill drives a subagent" accent="skill">
              <p>
                Set <code>context: fork</code> in a skill and it runs in a forked subagent context.
                You write the task in the skill and pick which agent type executes it. The system
                prompt comes from the agent type.
              </p>
            </Card>
            <Card eyebrow="Direction B" title="Subagent preloads skills" accent="agent">
              <p>
                Set <code>skills:</code> in a subagent and those skills are injected at startup. The
                subagent&rsquo;s own markdown body is the system prompt. Note that preloading injects
                the <strong>full</strong> skill content, not just the description.
              </p>
            </Card>
          </Grid>

          <Callout variant="warn" title="Preloading is not free">
            <p>
              In a normal session a skill costs its description until it triggers. A subagent with
              preloaded skills works differently — the entire body lands in its context at startup,
              every time that subagent runs. Preload two long skills into an agent you invoke fifty
              times a day and you have quietly built the thing progressive disclosure exists to
              avoid.
            </p>
          </Callout>
        </Section>

        <Section id="scenarios" title="Six real decisions">
          <Prose>
            <p>
              Read these as worked examples. Two of them have an obvious answer that is wrong, and
              those two are the ones worth arguing about in class.
            </p>
          </Prose>

          <SubHeading>1. &ldquo;Claude keeps using npm and we are a pnpm shop&rdquo;</SubHeading>
          <Prose>
            <p>
              <strong>CLAUDE.md.</strong> One sentence, true in every session, zero machinery. If it
              still slips through after that, escalate to a <code>PreToolUse</code> hook that blocks{" "}
              <code>Bash</code> calls starting with <code>npm </code>. Do not write a skill for this.
            </p>
          </Prose>

          <SubHeading>2. &ldquo;Nobody runs the formatter before committing&rdquo;</SubHeading>
          <Prose>
            <p>
              <strong>Hook, not agent.</strong> This is the case people most often get wrong. A
              formatting instruction in CLAUDE.md is followed most of the time, which is the worst
              possible outcome — you get inconsistency plus a false sense that it is handled. Five
              lines of settings and it is simply always true.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={HOOK_NOT_AGENT}
            filename=".claude/settings.json"
            tone="good"
            label="Guarantee"
            caption="PostToolUse fires after the edit lands. The hook reads the edited path from the JSON on stdin — there is no magic environment variable holding it — and the formatter runs whether or not Claude thought of it."
          />

          <SubHeading>3. &ldquo;Review my diff before I push&rdquo;</SubHeading>
          <Prose>
            <p>
              <strong>Subagent.</strong> A thorough review reads far more than it reports — the diff,
              the surrounding code, the tests, maybe the history. All of that reading is throwaway.
              A subagent burns its own window on it and hands back the findings. Run the same review
              in your main thread and you have spent half your context to learn three things.
            </p>
          </Prose>

          <SubHeading>4. &ldquo;We need Claude to see our Sentry errors&rdquo;</SubHeading>
          <Prose>
            <p>
              <strong>Probably MCP — but check first.</strong> The honest question is whether a CLI
              already exists. If your team can get the same data with a shell command, a skill that
              shells out costs nothing when idle, while an MCP server costs its full tool schema in
              every turn forever. Reach for MCP when there is no CLI, or when the structured tool is
              genuinely better than parsing text.
            </p>
          </Prose>

          <SubHeading>
            5. &ldquo;Everyone should follow our incident runbook&rdquo;
          </SubHeading>
          <Prose>
            <p>
              <strong>Skill, then plugin.</strong> The runbook is a procedure, so it is a skill. But
              a skill in one engineer&rsquo;s <code>~/.claude/</code> helps one engineer. Commit it
              to the repo for that team, and package it as a plugin when three teams want it.
              Distribution is a separate problem from capability, and it is the one that decides
              whether any of this survives past the pilot.
            </p>
          </Prose>

          <SubHeading>6. &ldquo;Claude should never touch the migrations folder&rdquo;</SubHeading>
          <Prose>
            <p>
              <strong>Deny rule first, hook second.</strong> A <code>deny</code> entry in{" "}
              <code>permissions</code> is declarative and needs no script. Reach for a{" "}
              <code>PreToolUse</code> hook when the condition is conditional — blocked during a
              release freeze, allowed otherwise — because that is logic, and logic wants code.
            </p>
          </Prose>
        </Section>

        <Section id="anti-rules" title="Three rules that will save you a quarter">
          <Prose>
            <ul>
              <li>
                <strong>Do not build the machinery first.</strong> Work by hand until something
                annoys you twice. The primitive you need is usually obvious by the third time, and
                you will have avoided building the other six.
              </li>
              <li>
                <strong>If it must always happen, it is a hook.</strong> No amount of instruction
                makes a language model deterministic. Every team relearns this; you can skip it.
              </li>
              <li>
                <strong>Prefer the thing you can delete.</strong> A markdown file you can remove in
                one commit is a better first bet than a server, a marketplace entry, or a fleet of
                agents.
              </li>
            </ul>
          </Prose>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            Fact → CLAUDE.md. Procedure → skill. Investigation → subagent. Guarantee → hook. System
            access → MCP. Distribution → plugin.
          </>,
          <>
            Idle context cost is the tiebreaker: skills cost a line, MCP servers cost their whole
            schema in every turn.
          </>,
          <>
            Slash commands and skills are the same thing now; the real choice is{" "}
            <code>disable-model-invocation</code> versus <code>user-invocable</code>.
          </>,
          <>
            Skills and subagents compose in both directions — but preloading a skill into a subagent
            injects its full body, not just its description.
          </>,
          <>
            The most common mistake is building a subagent for something a hook would have
            guaranteed. Read <Link href="/building/hooks">Hooks</Link> before you write your first
            agent.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Skills",
            href: "https://code.claude.com/docs/en/skills",
            note: "frontmatter reference, invocation control, the commands-merged-into-skills note, and the 'use hooks to enforce' guidance",
          },
          {
            title: "Claude Code docs — Subagents",
            href: "https://code.claude.com/docs/en/sub-agents",
            note: "the skills field, context: fork, and how the two directions relate",
          },
          {
            title: "Claude Code docs — Hooks",
            href: "https://code.claude.com/docs/en/hooks",
            note: "events, matcher groups and the deterministic-control framing",
          },
          {
            title: "Claude Code docs — Settings",
            href: "https://code.claude.com/docs/en/settings",
            note: "permissions object, allow/ask/deny, and settings precedence",
          },
          {
            title: "Claude Code docs — MCP",
            href: "https://code.claude.com/docs/en/mcp",
            note: "transports, scopes and how MCP tools are named",
          },
          {
            title: "Anthropic — Skills explained",
            href: "https://claude.com/blog/skills-explained",
            note: "the official skills / prompts / projects / subagents / MCP comparison",
          },
          {
            title: "Agent Skills specification",
            href: "https://agentskills.io/specification",
            note: "the open standard the SKILL.md format follows",
          },
          {
            title: "Simon Willison — Claude Skills",
            href: "https://simonwillison.net/2025/Oct/16/claude-skills/",
            note: "the clearest public statement of the skills-versus-MCP context-cost argument",
          },
        ]}
      />

      <PageNav href="/foundations/choosing" />
    </>
  );
}
