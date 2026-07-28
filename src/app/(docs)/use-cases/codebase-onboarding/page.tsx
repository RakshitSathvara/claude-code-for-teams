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
  PromptBox,
  Checklist,
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Onboarding to a codebase",
  description:
    "A recipe for getting a working mental model of an unfamiliar or legacy repo: read-only setup, a question ladder, a traced request, and a written artifact you can check.",
};

const READ_ONLY_SETTINGS = `{
  "permissions": {
    "defaultMode": "plan",
    "deny": [
      "Read(./**/dist/**)",
      "Read(./**/build/**)",
      "Read(./**/*.generated.*)",
      "Read(./vendor/**)"
    ]
  }
}`;

const CLAUDE_MD_EXCLUDES = `{
  "claudeMdExcludes": [
    "**/packages/legacy-*/**",
    "**/vendor/**/CLAUDE.md"
  ]
}`;

const TOUR_SKILL = `---
name: tour
description: Trace one request end to end through this codebase and report the call path with file:line citations. Use when onboarding to an unfamiliar service or explaining how a feature is wired.
context: fork
agent: Explore
---

Trace $ARGUMENTS from its entry point to the datastore and back.

1. Find the route or handler that receives it with Glob and Grep. Do not guess
   from naming conventions.
2. Follow every hop in order: middleware, service layer, data access, outbound
   calls to other services.
3. For each hop cite \`path/to/file.ext:LINE\` and quote the one line that proves
   the hop happens.
4. List every place you could NOT resolve statically — dynamic dispatch, DI
   containers, config-driven routing — and say so instead of inferring.`;

const ARCHITECTURE_NOTE = `# Orders service — onboarding notes

_Written by Claude 2026-07-20, corrected by me 2026-07-22.
Every claim cites a file. Unverified claims are marked._

## The request path (POST /orders)
| # | Hop | File:line | Confidence |
|---|---|---|---|
| 1 | Rack router | config/routes.rb:88 | verified |
| 2 | OrdersController#create | app/controllers/orders_controller.rb:31 | verified |
| 3 | PricingService | app/services/pricing.rb:12 | verified |
| 4 | Tax lookup | app/services/tax_client.rb:44 | UNVERIFIED — bound through a DI container, not resolvable statically |
| 5 | orders INSERT | app/models/order.rb:120 | verified |

## Things that would surprise a new engineer
## Open questions for a human`;

const EDITED_CLAUDE_MD = `# Orders service

Legacy Rails 5.2 app on Ruby 2.7. Do not use 3.x syntax — it will not boot.

## Commands
- Tests: \`bundle exec rspec spec/\` (the \`rake test\` target is dead)
- Boot locally: \`bin/dev\` — needs DATABASE_URL and REDIS_URL from .env.example
- Migrations: \`bundle exec rails db:migrate\`; never edit a migration that shipped

## Gotchas
- \`app/services/\` is the live code. \`app/legacy/\` is dead but still autoloaded,
  so deleting from it can break constant resolution elsewhere.
- Money is integer cents everywhere except \`Invoice#total\`, which is a float for
  historical reasons. Do not "fix" it without reading docs/adr/014-money.md.
- The orders table has no foreign key to customers. Joins happen in Ruby.
- Anything under app/api/v1/ is frozen: a partner integration depends on the
  exact JSON shape, including the key order.`;

const GIT_ARCHAEOLOGY = `# Who touches this file now, and who used to?
git shortlog -sn --since='2 years ago' -- app/services/pricing.rb

# When did this constant appear, and in which commit?
git log -S 'LEGACY_TAX_RATE' --oneline -- app/

# What did the authors say they were doing, in order?
git log --follow --date=short --format='%h %ad %an%n  %s%n%b' \\
  -- app/services/pricing.rb`;

const CHARACTERIZATION_TEST = `// CHARACTERIZATION TEST — describes what the code does today, not what it
// should do. Confirmed passing against the implementation before anyone
// touched it. A failing assertion here is a DECISION, not a bug: someone must
// decide whether the old behavior was load-bearing before changing it.

describe('calculateShipping (as-is)', () => {
  it('returns 0 for orders over 5000 cents, including cancelled ones', () => {
    expect(calculateShipping({ totalCents: 5001, status: 'cancelled' })).toBe(0);
  });

  it('rounds half down, which contradicts the README', () => {
    expect(calculateShipping({ totalCents: 2550, status: 'open' })).toBe(255);
  });
});`;

const PASSES: [string, string, string, string, string][] = [
  ["Pass 1", "Breadth, read-only", "8–10 questions, no edits, no plan", "cheap: answers only", "var(--c-context)"],
  ["Pass 2", "Depth on one path", "one real request, traced by a subagent", "isolated: the reading never hits your window", "var(--c-agent)"],
  ["Pass 3", "Write it down, then configure", "an onboarding note, then /init, then edit it", "permanent: it outlives the session", "var(--accent)"],
];

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Use case"
        title="Onboarding to a codebase"
        minutes={15}
        accent="context"
        tags={["/init", "CLAUDE.md", "Explore subagent"]}
        lede={
          <>
            You joined a team on Monday, or you inherited a service nobody has opened in two years.
            You need a mental model by Friday. This is the recipe: start read-only, ask breadth
            before depth, make Claude produce a document rather than a conversation, and configure
            the repo <em>last</em>, once you know enough to judge what it wrote.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="the-job" title="The job">
          <Prose>
            <p>
              The docs are unusually blunt about this one. Asking a codebase questions is a
              first-class use of Claude Code, not a party trick:{" "}
              <em>
                &ldquo;Using Claude Code this way is an effective onboarding workflow, improving
                ramp-up time and reducing load on other engineers. No special prompting required:
                ask questions directly.&rdquo;
              </em>{" "}
              Anthropic&rsquo;s own Infrastructure team points new data scientists at the whole
              codebase and lets Claude explain pipeline dependencies and upstream sources —
              replacing, in their words, traditional data catalog tools.
            </p>
            <p>
              What makes onboarding different from every other playbook on this site is that{" "}
              <strong>you cannot yet tell when the answer is wrong.</strong> In feature work you
              have tests. In debugging you have a reproducing case. Here your only verification is a
              file you have not read. So the whole recipe is built around forcing citations and
              producing artifacts a human can check later, rather than accumulating a comfortable
              feeling in a chat window.
            </p>
          </Prose>

          <Figure
            title="Three passes over the same repo"
            caption="Do not merge these. Pass 1 in plan mode with no delegation, so you learn the vocabulary. Pass 2 delegated, so the file dumps stay out of your window. Pass 3 is where value stops evaporating when the session ends."
          >
            <ol className="min-w-[600px] space-y-2">
              {PASSES.map(([n, label, you, cost, tint]) => (
                <li
                  key={n}
                  className="flex items-center gap-4 rounded-lg border border-line bg-surface p-3.5"
                >
                  <span
                    className="w-[4.5rem] shrink-0 rounded px-2 py-1 text-center font-mono text-[11px] font-semibold"
                    style={{ background: "var(--surface-2)", color: tint }}
                  >
                    {n}
                  </span>
                  <span className="w-[14rem] shrink-0 text-[13.5px] font-semibold text-fg">
                    {label}
                  </span>
                  <span className="flex-1 text-[12.5px] text-muted">{you}</span>
                  <span className="w-[17rem] shrink-0 text-right text-[12px] text-faint">
                    {cost}
                  </span>
                </li>
              ))}
            </ol>
          </Figure>
        </Section>

        <Section id="setup" title="Set up a read-only session first" kicker="THE SETUP">
          <Prose>
            <p>
              Two minutes of configuration buys you a session that cannot damage a repo you do not
              understand, and that does not waste its window on build output. Put this in the repo
              if the team agrees, or in <code>.claude/settings.local.json</code> if you are the only
              one who wants it.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={READ_ONLY_SETTINGS}
            filename=".claude/settings.json"
            tone="good"
            label="Day one"
            caption="permissions.defaultMode: plan starts every session read-only — Claude reads files and answers questions without editing. The deny rules keep compiled and vendored code from ever entering context."
          />

          <Callout variant="warn" title="Deny rules are not a sandbox">
            <p>
              A <code>Read()</code> deny rule covers the built-in file tools and the Bash file
              commands Claude Code recognizes (<code>cat</code>, <code>head</code>,{" "}
              <code>tail</code>, <code>sed</code>). It does not cover arbitrary subprocesses — a
              Python script that opens the same file walks straight past it. For an unfamiliar repo
              that is usually fine, because you are protecting your context window, not secrets. If
              you are protecting secrets, you want sandboxing.
            </p>
          </Callout>

          <SubHeading>Where you launch decides what Claude can see</SubHeading>
          <Prose>
            <p>
              This is the single most common surprise in a monorepo, and it is worth whiteboarding
              before anyone types anything.
            </p>
          </Prose>

          <Table
            head={["Start from", "File access", "CLAUDE.md loaded at launch"]}
            rows={[
              [<>Repository root</>, <>Every file</>, <>Root only; subdirectory files load on demand</>],
              [<>A subdirectory</>, <>That subtree only</>, <>That directory&rsquo;s, plus every ancestor&rsquo;s</>],
            ]}
            caption="And the asymmetry that catches people: project settings in .claude/settings.json load only from your starting directory. They are not inherited from parent directories the way CLAUDE.md files are."
            dense
          />

          <Prose>
            <p>
              In a big monorepo you also want to skip other teams&rsquo; instruction files. They are
              not wrong, they are just noise that competes with the ones you care about.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={CLAUDE_MD_EXCLUDES}
            filename=".claude/settings.local.json"
            caption="claudeMdExcludes takes glob patterns or absolute paths, matched against the absolute path of each CLAUDE.md. Keep it in settings.local.json — it is your preference, not the team's."
          />

          <SubHeading>Install code intelligence for the repo&rsquo;s language</SubHeading>
          <Prose>
            <p>
              This is the highest-return install for onboarding to a typed codebase. A language
              server gives Claude go-to-definition, find-references and call hierarchies instead of
              grep, and feeds it diagnostics automatically after every edit. Fewer speculative file
              reads means a window that lasts the whole afternoon.
            </p>
            <p>
              Run <code>/plugin install typescript-lsp@claude-plugins-official</code>, substituting
              your language: <code>pyright-lsp</code>, <code>gopls-lsp</code>,{" "}
              <code>rust-analyzer-lsp</code>, <code>jdtls-lsp</code>, <code>clangd-lsp</code>,{" "}
              <code>csharp-lsp</code>, <code>kotlin-lsp</code>, <code>lua-lsp</code>,{" "}
              <code>php-lsp</code>, <code>swift-lsp</code>. Each needs the matching language-server
              binary already on your PATH — the plugin does not install it.
            </p>
          </Prose>
        </Section>

        <Section id="ladder" title="The question ladder" kicker="THE LOOP">
          <Prose>
            <p>
              Ask breadth-first. Any question you ask before you have the vocabulary is a question
              whose answer you cannot evaluate, so spend the first ten minutes buying vocabulary.
              The rungs run from &ldquo;what is this&rdquo; to &ldquo;where would I add X&rdquo;, and
              rung 7 is the exit exam. Run rungs 1 and 2 yourself, in plan mode, with no delegation:
              you want to watch the file names go past, because that is how you learn where things
              live.
            </p>
          </Prose>

          <SubHeading>Rung 1 — What is this?</SubHeading>
          <PromptBox>
            <p>give me an overview of this codebase</p>
            <p>explain the main architecture patterns used here</p>
          </PromptBox>

          <SubHeading>Rung 2 — What are the nouns and the doors?</SubHeading>
          <PromptBox>
            <p>what are the key data models?</p>
            <p>how is authentication handled?</p>
            <p>how does logging work?</p>
          </PromptBox>

          <SubHeading>Rung 3 — How do the pieces connect?</SubHeading>
          <PromptBox>
            <p>find the files that handle user authentication</p>
            <p>how do these authentication files work together?</p>
          </PromptBox>

          <SubHeading>Rung 4 — Trace one real path end to end</SubHeading>
          <PromptBox>
            <p>trace the login process from front-end to database</p>
            <p>
              use subagents to investigate how our authentication system handles token refresh, and
              whether we have any existing OAuth utilities I should reuse
            </p>
          </PromptBox>

          <SubHeading>Rung 5 — What is weird here?</SubHeading>
          <Prose>
            <p>
              This is the rung nobody thinks to ask, and it is the one that pays. A senior engineer
              onboarding you would spend most of their time here — not on the architecture diagram,
              but on the four things that will bite you in week two.
            </p>
          </Prose>
          <PromptBox>
            <p>
              what would surprise a new engineer here? name specific files and cite the lines that
              show it
            </p>
            <p>
              what edge cases does CustomerOnboardingFlowImpl handle, and which of them look
              deliberate versus accidental?
            </p>
          </PromptBox>

          <SubHeading>Rung 6 — Why is it like this?</SubHeading>
          <Prose>
            <p>
              The docs give the best prompt rewrite in the whole corpus here. Instead of{" "}
              <em>&ldquo;why does ExecutionFactory have such a weird api?&rdquo;</em>, ask{" "}
              <em>
                &ldquo;look through ExecutionFactory&rsquo;s git history and summarize how its api
                came to be.&rdquo;
              </em>{" "}
              The first has no grounding, so the answer is a plausible story. The second names a
              source Claude can actually read. Internalize the pattern, not the phrase: whenever you
              want a <em>why</em>, name the evidence.
            </p>
          </Prose>

          <SubHeading>Rung 7 — The exit exam</SubHeading>
          <PromptBox>
            <p>how do I make a new API endpoint here? walk me through it using an existing one</p>
            <p>
              if I had to add a &ldquo;cancel order&rdquo; feature, which files would change and
              which would I have to be careful about?
            </p>
          </PromptBox>

          <Callout variant="tip" title="Use /btw for the throwaway questions">
            <p>
              Halfway down the ladder you will want to ask something small — what a flag does, what
              a gem is for. Ask it with <code>/btw</code> and the answer appears in a dismissible
              overlay that never enters conversation history. Your main session stays about the
              architecture.
            </p>
          </Callout>
        </Section>

        <Section id="tour" title="The guided tour: one request, end to end" kicker="WORKED EXAMPLE">
          <Prose>
            <p>
              Rung 4 deserves its own machinery. Tracing a single real request is the highest-value
              thing you can do on day one, and it is also the most expensive: a thorough trace reads
              twenty files to report six lines. That is exactly the shape a subagent exists for.
            </p>
            <p>
              Save it as a skill so you can run it on the next service too. A skill with{" "}
              <code>context: fork</code> and <code>agent: Explore</code> runs in a fresh isolated
              window with a read-only agent — <code>Explore</code> has <code>Write</code> and{" "}
              <code>Edit</code> denied — and returns only the summary.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={TOUR_SKILL}
            filename=".claude/skills/tour/SKILL.md"
            tone="good"
            label="Reusable"
            caption="Step 4 is the load-bearing one. Without it you get a clean-looking call graph that quietly papers over every dynamic dispatch. Invoke with /tour POST /orders."
          />

          <Callout variant="note" title="Explore does not read your CLAUDE.md">
            <p>
              The built-in <code>Explore</code> and <code>Plan</code> agents skip the CLAUDE.md
              hierarchy and the parent session&rsquo;s git status, to keep research cheap. That is
              fine on day one when CLAUDE.md is empty or wrong. It matters later: a forked skill
              using <code>agent: Explore</code> sees only the SKILL.md body plus the agent&rsquo;s
              own system prompt, so anything the skill needs has to be written into the skill.
            </p>
          </Callout>

          <Transcript
            title="claude — orders-service"
            lines={[
              { kind: "user", text: "/tour POST /orders" },
              { kind: "tool", text: "Skill(tour) → forked to Explore agent, isolated context" },
              { kind: "note", text: "41 files read, 9 greps run — none of it enters this window" },
              { kind: "claude", text: "Call path for POST /orders (5 hops):" },
              { kind: "claude", text: "  1 config/routes.rb:88 → orders#create" },
              { kind: "claude", text: "  2 app/controllers/orders_controller.rb:31 → PricingService.call" },
              { kind: "claude", text: "  3 app/services/pricing.rb:12 → TaxClient (injected)" },
              { kind: "claude", text: "  4 UNRESOLVED: TaxClient is bound in config/initializers/di.rb:22" },
              { kind: "claude", text: "     by a string lookup. I cannot prove which class runs at runtime." },
              { kind: "claude", text: "  5 app/models/order.rb:120 → orders INSERT" },
              { kind: "user", text: "boot the app and print the actual class of TaxClient." },
              { kind: "cmd", text: "bin/rails runner 'puts Rails.application.config.tax_client.class'" },
              { kind: "tool", text: "Bash → StubTaxClient" },
              { kind: "claude", text: "Development resolves to StubTaxClient. Production sets it at" },
              { kind: "claude", text: "config/environments/production.rb:44 to Vertex::TaxClient. Both verified." },
            ]}
            caption="The useful moment is hop 4. A trace that never says 'unresolved' is a trace you have to double-check line by line; one that flags its own gaps tells you exactly where to spend your five minutes."
          />
        </Section>

        <Section id="artifact" title="Make it write something down" kicker="THE ARTIFACT">
          <Prose>
            <p>
              A chat session evaporates. An hour of good questions leaves you with a warm feeling
              and nothing your teammate can read. So end every onboarding session by asking for a
              file, and specify the shape — including a confidence column, which is the part that
              makes the document reviewable instead of merely readable.
            </p>
          </Prose>

          <PromptBox label="The artifact prompt">
            <p>
              write docs/onboarding-notes.md describing what you have learned about this service.
              Required sections: what it does, the POST /orders request path as a table, things that
              would surprise a new engineer, open questions for a human. Every row of the path table
              needs a file:line citation and a confidence value of verified or UNVERIFIED. Do not
              include anything you could not cite.
            </p>
          </PromptBox>

          <CodeBlock
            lang="markdown"
            code={ARCHITECTURE_NOTE}
            filename="docs/onboarding-notes.md"
            caption="Row 4 is why this format is worth the extra sentence in the prompt. An unverified row is a question for standup, not a defect."
          />

          <Callout variant="class" title="Teaching note">
            <p>
              Run this as a timed exercise. Give students 20 minutes on a repo none of them have
              seen, require the notes file at the end, then have them swap files and try to falsify
              three claims each using <code>grep</code>. The false ones are always in the rows
              without citations. Students stop trusting uncited prose permanently after about ten
              minutes of this, which is the actual learning objective.
            </p>
          </Callout>
        </Section>

        <Section id="init" title="Run /init last, then edit what it wrote" kicker="CONFIGURE">
          <Steps>
            <Step n={1} title="Run /init after you have asked, not before">
              <p>
                <code>/init</code> analyzes the codebase to detect build systems, test frameworks
                and code patterns, and writes a starting CLAUDE.md. If one already exists it
                suggests improvements rather than overwriting. It also reads Cursor rules (
                <code>.cursor/rules/</code>, <code>.cursorrules</code>) and Copilot instructions (
                <code>.github/copilot-instructions.md</code>) and folds relevant parts in — useful
                in a repo where someone already did this work for a different tool.
              </p>
              <p>
                Set <code>CLAUDE_CODE_NEW_INIT=1</code> for the interactive multi-phase flow: it
                asks which artifacts to set up, explores with a subagent, asks follow-up questions,
                and shows you a reviewable proposal before writing anything. It also picks up{" "}
                <code>AGENTS.md</code>, <code>.windsurfrules</code> and <code>.clinerules</code>.
              </p>
            </Step>

            <Step n={2} title="Delete most of it, then add what only a human learned">
              <p>
                Generated CLAUDE.md files skew toward describing the repository — directory layouts,
                dependency lists, architecture summaries. Claude derives all of that by reading the
                code. What it cannot derive is the reasoning, and that is what the file is for. Ask
                of every line: <em>would removing this cause Claude to make mistakes?</em> If not,
                cut it. Bloated CLAUDE.md files cause Claude to ignore your actual instructions.
              </p>
              <p>
                Then put everything you found on rung 5 in. Target under 200 lines, and check it
                into git: the next hire starts where you finished.
              </p>
            </Step>

            <Step n={3} title="Verify it actually loaded">
              <p>
                Run <code>/context</code> and look at the list under <strong>Memory files</strong>.
                If a file is not in that list, Claude cannot see it, and no amount of rewording will
                help. <code>/memory</code> lists every memory file location across user and project
                scope and opens them for editing.
              </p>
            </Step>
          </Steps>

          <CodeBlock
            lang="markdown"
            code={EDITED_CLAUDE_MD}
            filename="CLAUDE.md"
            tone="good"
            label="After editing"
            caption="Note what is absent: no directory tree, no dependency list, no description of what Rails is. Every line is something Claude would get wrong without being told."
          />

          <Table
            head={["Keep in CLAUDE.md", "Cut it"]}
            rows={[
              [<>Bash commands Claude cannot guess</>, <>Anything derivable by reading the code</>],
              [<>Code style rules that differ from defaults</>, <>Conventions the language implies</>],
              [<>Testing instructions and preferred runner</>, <>Detailed API docs — link instead</>],
              [<>Repository etiquette: branches, PRs</>, <>Information that changes frequently</>],
              [<>Architectural decisions specific to this repo</>, <>Long explanations and tutorials</>],
              [<>Environment quirks and required env vars</>, <>File-by-file codebase descriptions</>],
              [<>Common gotchas and non-obvious behavior</>, <>Advice like &ldquo;write clean code&rdquo;</>],
            ]}
            caption="From the docs' own include/exclude table. On v2.1.206 and later, /doctor will propose these trims for you: it cuts what Claude can derive and keeps pitfalls, rationale and conventions that differ from tool defaults."
            dense
          />

          <Callout variant="note" title="CLAUDE.md is advice, not policy">
            <p>
              Its content is delivered as a user message after the system prompt, not as part of the
              system prompt. Claude reads it and tries to follow it, but there is no guarantee of
              strict compliance, especially for vague or conflicting instructions. If something must
              happen every time — never touch <code>app/legacy/</code>, never run the destructive
              seed task — that is a deny rule or a <Link href="/building/hooks">hook</Link>, not a
              sentence in a markdown file.
            </p>
          </Callout>
        </Section>

        <Section id="legacy" title="No tests, no docs, half of it dead" kicker="LEGACY MODE">
          <Prose>
            <p>
              The recipe above assumes a repo with some structure. The harder case is the service
              nobody has opened since 2024: no test suite, a README describing a rewrite that never
              happened, and three directories that look live but are not. Three moves get you value
              anyway.
            </p>
          </Prose>

          <SubHeading>1. Use git history as the documentation</SubHeading>
          <Prose>
            <p>
              The commit log is the only artifact in a dead repo that cannot lie about what happened
              — it is a record of what people actually did. Feed it in rather than asking Claude to
              speculate.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={GIT_ARCHAEOLOGY}
            caption="Then: 'read that output and summarize how pricing.rb's API came to be, in date order. Quote commit messages rather than paraphrasing them.' History-based answers are checkable; speculation is not."
          />

          <SubHeading>2. Pin the behavior before you touch it</SubHeading>
          <Prose>
            <p>
              With no tests you have no verification loop, and the docs are unambiguous that this is
              the failure mode that ships bugs:{" "}
              <em>if you can&rsquo;t verify it, don&rsquo;t ship it.</em> Characterization tests are
              the cheapest way to manufacture a verification loop out of nothing. They do not assert
              correct behavior. They assert <em>current</em> behavior, so that a later change makes
              noise.
            </p>
          </Prose>

          <PromptBox>
            <p>
              read app/services/shipping.rb and write characterization tests that pin its CURRENT
              behavior, including behavior that looks wrong. Do not fix anything. Cover the branches
              you can reach. Then run them and confirm they pass against the code as it is today.
            </p>
          </PromptBox>

          <CodeBlock
            lang="typescript"
            code={CHARACTERIZATION_TEST}
            filename="test/shipping.characterization.test.ts"
            caption="The header comment matters as much as the assertions. Six months from now someone will see the second test fail and 'fix' it, unless the file says out loud that the weird behavior was deliberate to record."
          />

          <SubHeading>3. Find the dead code, then confirm it with a human</SubHeading>
          <Prose>
            <p>
              Claude is good at proposing candidates for dead code — files with no inbound
              references, routes with no callers, feature flags that are hardcoded — and bad at
              being sure, because reflection, dynamic dispatch and cron jobs defeat static
              reasoning. Ask for candidates and the evidence, then check the evidence.
            </p>
          </Prose>

          <PromptBox>
            <p>
              list files under app/ with no inbound references. For each one show the grep you ran
              that found nothing, and note whether it could still be reached dynamically
              (metaprogramming, a cron entry, a background job, a config string). Rank by
              confidence.
            </p>
          </PromptBox>

          <Callout variant="warn" title="Scope every investigation or it will eat the window">
            <p>
              The documented failure here has a name: <strong>the infinite exploration</strong>. You
              ask Claude to &ldquo;investigate&rdquo; something without scoping it, it reads
              hundreds of files, and the context fills before you get an answer. In a legacy repo
              with no structure this happens on the first prompt. Scope narrowly — one directory,
              one endpoint, one class — or delegate to a subagent so the reading happens somewhere
              else.
            </p>
          </Callout>
        </Section>

        <Section id="humans" title="Where a human still has to look">
          <Prose>
            <p>
              Onboarding has the weakest automatic verification of any playbook here, so these
              checkpoints are not politeness. They are the only error correction in the loop.
            </p>
          </Prose>

          <Checklist
            title="Before you act on anything Claude told you this week"
            items={[
              <>
                <strong>Spot-check three citations per document.</strong> Open the file, go to the
                line. If a citation is wrong, distrust the whole section, not just that row.
              </>,
              <>
                <strong>Read the /init diff line by line.</strong> Treat it as a pull request from a
                contractor who skimmed the repo, because that is what it is.
              </>,
              <>
                <strong>Ask one teammate the &ldquo;why&rdquo; questions.</strong> Anything on rung
                6 that the git history did not answer needs a person. Bring the specific question,
                not &ldquo;can you walk me through the codebase.&rdquo;
              </>,
              <>
                <strong>Confirm the dead-code list before deleting anything.</strong> One
                dynamically dispatched call is enough to make a confident static analysis wrong.
              </>,
              <>
                <strong>Get the onboarding note reviewed by whoever owns the service.</strong> Their
                corrections are the highest-value CLAUDE.md content you will ever collect.
              </>,
            ]}
          />
        </Section>

        <Section id="fails" title="How this fails">
          <Callout variant="danger" title="Leading questions manufacture architecture">
            <p>
              Ask &ldquo;how does the retry middleware work?&rdquo; in a repo that has no retry
              middleware and you will often get a fluent, specific, entirely fabricated answer,
              assembled from the patterns that <em>are</em> in the repo. It reads exactly like a
              correct answer. This is the single biggest risk in onboarding, because you have no
              independent knowledge to contradict it.
            </p>
            <p>
              Two habits fix it. <strong>Ask neutral questions:</strong> &ldquo;is there any retry
              handling in this service? if yes, cite the files; if no, say no.&rdquo; And{" "}
              <strong>demand citations for every structural claim</strong>, then check one at
              random. A model that has to produce <code>file:line</code> for each hop invents far
              less than one narrating freely, and the claims it does invent are trivially
              falsifiable with <code>grep</code>.
            </p>
          </Callout>

          <SubHeading>It cannot tell you why unless the repo recorded why</SubHeading>
          <Prose>
            <p>
              &ldquo;Why did we choose Kafka here?&rdquo; has an answer only if that answer is in a
              commit message, a PR description, an ADR, or a comment. Otherwise you get a
              reconstruction: a set of plausible reasons an engineer <em>might</em> have had, which
              is not the same species of fact as the ones above and is much harder to spot because
              it is usually also reasonable. Constrain the question:{" "}
              <em>
                &ldquo;search the repo and git history for any recorded rationale. If none exists,
                say &lsquo;not recorded&rsquo; and stop.&rdquo;
              </em>
            </p>
          </Prose>

          <SubHeading>The other three ways this goes wrong</SubHeading>
          <Prose>
            <ul>
              <li>
                <strong>The kitchen-sink session.</strong> You explore auth, then ask about the
                build, then go back to auth. Context is full of things you are not using. Run{" "}
                <code>/clear</code> between unrelated areas — and if you have corrected Claude twice
                on the same point, <code>/clear</code> and restate the question with what you
                learned. A clean session with a better prompt almost always beats a long session
                with accumulated corrections.
              </li>
              <li>
                <strong>Treating /init output as finished.</strong> It is a starting file, and it
                describes the repo as it appears, including the dead parts. On a legacy service it
                will confidently document a directory nobody has run since 2023.
              </li>
              <li>
                <strong>Believing the tour without running the app.</strong> Static tracing cannot
                resolve dependency injection, dynamic dispatch or config-driven routing. When it
                matters, boot the thing and print the class, as in the transcript above.
              </li>
            </ul>
          </Prose>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            Start read-only. <code>permissions.defaultMode: &quot;plan&quot;</code> plus a few{" "}
            <code>Read()</code> deny rules gives you a session that cannot break a repo you do not
            understand.
          </>,
          <>
            Breadth before depth. Rungs 1–3 buy vocabulary; only then can you evaluate the answers
            to rungs 4–7.
          </>,
          <>
            Delegate the trace. A <code>context: fork</code> skill on <code>agent: Explore</code>{" "}
            reads forty files and hands back six lines — the reading never touches your window.
          </>,
          <>
            End with an artifact, not a conversation. Require <code>file:line</code> citations and a
            confidence column so the document is reviewable.
          </>,
          <>
            <code>/init</code> comes last, and most of what it writes should be deleted. Keep
            gotchas and rationale; cut anything Claude can derive by reading the code.
          </>,
          <>
            The failure mode to fear is a confident description of code that does not exist. Neutral
            questions plus one spot-checked citation per section is the whole defense.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Best practices",
            href: "https://code.claude.com/docs/en/best-practices",
            note: "the onboarding framing, the senior-engineer questions, the ExecutionFactory prompt rewrite, the CLAUDE.md include/exclude table, and the failure patterns",
          },
          {
            title: "Claude Code docs — Common workflows",
            href: "https://code.claude.com/docs/en/common-workflows",
            note: "the verbatim breadth-first question set and the trace-a-flow prompts",
          },
          {
            title: "Claude Code docs — Manage Claude's memory",
            href: "https://code.claude.com/docs/en/memory",
            note: "/init behavior, CLAUDE_CODE_NEW_INIT, the 200-line target, /memory, and verifying loads with /context",
          },
          {
            title: "Claude Code docs — Work with large codebases",
            href: "https://code.claude.com/docs/en/large-codebases",
            note: "launch-directory table, layered CLAUDE.md files, claudeMdExcludes, and Read() deny patterns",
          },
          {
            title: "Claude Code docs — Subagents",
            href: "https://code.claude.com/docs/en/sub-agents",
            note: "the built-in Explore agent, its read-only tool set, and its skipping of CLAUDE.md and git status",
          },
          {
            title: "Claude Code docs — Skills",
            href: "https://code.claude.com/docs/en/skills",
            note: "context: fork, the agent field, $ARGUMENTS, and the research-skill example /tour is modeled on",
          },
          {
            title: "Claude Code docs — Permission modes",
            href: "https://code.claude.com/docs/en/permission-modes",
            note: "what each mode allows and the permissions.defaultMode JSON for defaulting a project to plan mode",
          },
          {
            title: "Claude Code docs — Permissions",
            href: "https://code.claude.com/docs/en/permissions",
            note: "Read() rule syntax and the limit that deny rules do not cover arbitrary subprocesses",
          },
          {
            title: "Claude Code docs — Settings",
            href: "https://code.claude.com/docs/en/settings",
            note: "claudeMdExcludes and settings file precedence",
          },
          {
            title: "Claude Code docs — Discover plugins",
            href: "https://code.claude.com/docs/en/discover-plugins",
            note: "the code intelligence LSP plugins and the binaries each one requires",
          },
          {
            title: "Anthropic — How Anthropic teams use Claude Code",
            href: "https://claude.com/blog/how-anthropic-teams-use-claude-code",
            note: "Infrastructure using Claude Code in place of a data catalog; Product Engineering treating it as their first stop in unfamiliar code",
          },
        ]}
      />

      <PageNav href="/use-cases/codebase-onboarding" />
    </>
  );
}
