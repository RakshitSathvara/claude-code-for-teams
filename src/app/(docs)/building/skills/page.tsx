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
  Steps,
  Step,
  Quote,
  Checklist,
  FileTree,
  Takeaways,
  Sources,
  PageNav,
} from "@/components/ui";
import { CodeBlock } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Agent Skills",
  description:
    "SKILL.md, progressive disclosure and its three token tiers, the exact frontmatter, and how to write a description that actually triggers.",
};

/* -------------------------------------------------------------------------- */
/* Code samples                                                                */
/* -------------------------------------------------------------------------- */

const MINIMAL_SKILL = `---
name: template-skill
description: Replace with description of the skill and when Claude should use it.
---

# Insert instructions below`;

const BAD_YAML = `---
name: pr-review
description: Reviews pull requests. Use when: the user asks for a review
---

# Reviewing a pull request
...`;

const GOOD_YAML = `---
name: pr-review
description: "Reviews pull requests. Use when: the user asks for a review"
---

# Reviewing a pull request
...`;

const BAD_DESCRIPTIONS = `description: Helps with documents
description: Processes data
description: Does stuff with files`;

const GOOD_DESCRIPTIONS = `description: Extract text and tables from PDF files, fill forms, merge documents. Use when working with PDF files or when the user mentions PDFs, forms, or document extraction.

description: Analyze Excel spreadsheets, create pivot tables, generate charts. Use when analyzing Excel files, spreadsheets, tabular data, or .xlsx files.

description: Generate descriptive commit messages by analyzing git diffs. Use when the user asks for help writing commit messages or reviewing staged changes.`;

const DESCRIPTION_TEMPLATE = `description: >-
  <Verb the capability: "Extracts…", "Generates…", "Reviews…">.
  Use when <situation>, when the user mentions <the literal words they would type>,
  or when working with <file types / systems / artifacts>.
  Do NOT use for <the neighboring skill's territory>.`;

const XLSX_DESCRIPTION = `description: "Use this skill any time a spreadsheet file is the primary input or output. This means any task where the user wants to: open, read, edit, or fix an existing .xlsx, .xlsm, .xltx, .csv, or .tsv file (e.g., adding columns, computing formulas, formatting, charting, cleaning messy data); create a new spreadsheet from scratch or from other data sources; or convert between tabular file formats. Trigger especially when the user references a spreadsheet file by name or path — even casually (like \\"the xlsx in my downloads\\") — and wants something done to it or produced from it. Also trigger for cleaning or restructuring messy tabular data files (malformed rows, misplaced headers, junk data) into proper spreadsheets. The deliverable must be a spreadsheet file. Do NOT trigger when the primary deliverable is a Word document, HTML report, standalone Python script, database pipeline, or Google Sheets API integration, even if tabular data is involved."`;

const WHEN_TO_USE = `---
name: incident-runbook
description: Runs the production incident triage procedure for the payments service.
when_to_use: >-
  Use when the user says any of: "payments is down", "pay-api 5xx", "checkout errors",
  "incident", "sev1", "sev2", "page went off", "customers can't pay",
  or when a Datadog/PagerDuty alert for pay-api is pasted into the conversation.
---`;

const LISTING_SETTINGS = `{
  "skillListingBudgetFraction": 0.02,
  "skillOverrides": {
    "legacy-context": "name-only",
    "old-deploy": "off"
  }
}`;

const FREEDOM_HIGH = `## Code review process

1. Analyze the code structure and organization
2. Check for potential bugs or edge cases
3. Suggest improvements for readability and maintainability
4. Verify adherence to project conventions`;

const FREEDOM_LOW = `## Database migration

Run exactly this script:

\`\`\`bash
python scripts/migrate.py --verify --backup
\`\`\`

Do not modify the command or add additional flags.`;

const SKILL_DIR_PATTERN = `---
name: render-chart
description: Render a chart from a CSV file
allowed-tools: Bash(\${CLAUDE_SKILL_DIR}/scripts/render.sh *)
---

Run \`\${CLAUDE_SKILL_DIR}/scripts/render.sh <csv-file>\` to render the chart.`;

const RELEASE_SKILL = `---
name: release
description: "Cuts a release of this service: preflight checks, version bump, changelog, tag, and the staged deploy gate. Use when the user asks to cut a release, ship a version, tag a build, or prepare release notes."
disable-model-invocation: true
argument-hint: "[major|minor|patch]"
allowed-tools: Bash(\${CLAUDE_SKILL_DIR}/scripts/preflight.sh *) Bash(git tag *) Bash(gh release *)
---

# Cutting a release

## Current state

- Branch: !\`git rev-parse --abbrev-ref HEAD\`
- Last tag: !\`git describe --tags --abbrev=0\`
- Commits since that tag: !\`git log $(git describe --tags --abbrev=0)..HEAD --oneline\`

## Steps

1. Run \`\${CLAUDE_SKILL_DIR}/scripts/preflight.sh\`. If it exits non-zero, stop and
   report which check failed. Do not work around a failing check.
2. Bump the version with \`npm version $0\`. Never hand-edit \`package.json\`.
3. Write the changelog entry from the commit list above. Group by
   Added / Changed / Fixed. One line per user-visible change; omit refactors,
   dependency bumps, and CI-only commits.
4. Tag with \`git tag -a v<version> -m "v<version>"\` and push the tag alone:
   \`git push origin v<version>\`. Do not push \`main\` as part of this step.
5. Create the GitHub release with \`gh release create v<version> --notes-file <file>\`.
6. Stop. Deployment to production is a human action in the deploy dashboard.
   Tell the user the tag is live and what to click.

## Gotchas that have burned us

- \`npm version\` creates its own commit and tag. If step 4 says the tag already
  exists, that is why — verify it points at the right commit rather than deleting it.
- The changelog is parsed by the release bot. Headings must be exactly
  \`### Added\`, \`### Changed\`, \`### Fixed\`.
- A failing preflight on \`origin/main\` sync almost always means someone merged
  while you were working. Rebase and rerun; do not force.

## Rolling back

See [references/rollback.md](references/rollback.md). Read it only if a release
has already shipped and needs reverting.`;

const PREFLIGHT_SCRIPT = `#!/usr/bin/env bash
set -euo pipefail

fail() { echo "FAIL: $1" >&2; exit 1; }

[ -z "$(git status --porcelain)" ] || fail "working tree is dirty"
[ "$(git rev-parse --abbrev-ref HEAD)" = "main" ] || fail "not on main"

git fetch --quiet origin
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] \\
  || fail "local main is behind or ahead of origin/main"

gh run list --branch main --limit 1 --json conclusion --jq '.[0].conclusion' \\
  | grep -qx success || fail "the latest CI run on main is not green"

echo "OK: clean tree, on main, in sync with origin, CI green"`;

const FORK_SKILL = `---
name: deep-research
description: Research a topic thoroughly
context: fork
agent: Explore
---

Research $ARGUMENTS thoroughly:

1. Find relevant files using Glob and Grep
2. Read and analyze the code
3. Summarize findings with specific file references`;

const PATHS_SKILL = `---
name: terraform-conventions
description: Terraform module conventions for this org. Use when writing or reviewing .tf files.
paths:
  - "infra/**/*.tf"
  - "modules/**/*.tf"
---`;

const EVALS_JSON = `{
  "skill_name": "example-skill",
  "evals": [
    {
      "id": 1,
      "prompt": "User's example prompt",
      "expected_output": "Description of expected result",
      "files": ["evals/files/sample1.pdf"],
      "expectations": [
        "The output includes X",
        "The skill used script Y"
      ]
    }
  ]
}`;

const INSTALL_OFFICIAL = `# Anthropic's public skills repo
/plugin marketplace add anthropics/skills
/plugin install document-skills@anthropic-agent-skills
/plugin install example-skills@anthropic-agent-skills

# The meta-skill that writes and evaluates skills
/plugin install skill-creator@claude-plugins-official`;

/* -------------------------------------------------------------------------- */
/* Bespoke diagram data                                                        */
/* -------------------------------------------------------------------------- */

const DISCLOSURE = [
  {
    n: "1",
    label: "Metadata",
    when: "always, at startup",
    cost: "~100 tokens / skill",
    what: "name and description from the YAML frontmatter, nothing else",
  },
  {
    n: "2",
    label: "Instructions",
    when: "when the skill is invoked",
    cost: "under 5k tokens",
    what: "the SKILL.md body — the docs cap this at 500 lines",
  },
  {
    n: "3+",
    label: "Resources",
    when: "only if Claude opens them",
    cost: "nothing until accessed",
    what: "bundled files: reference docs enter context when read, scripts contribute only their output",
  },
];

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Build the primitives"
        title="Agent Skills"
        minutes={25}
        accent="skill"
        tags={["SKILL.md", "progressive disclosure", "frontmatter"]}
        lede={
          <>
            A skill is a folder with a <code>SKILL.md</code> in it. The frontmatter says what it does
            and when to use it; the body says how. Getting the folder right takes ten minutes.
            Getting the description right is the entire job, and it is where almost every skill
            fails.
          </>
        }
      />

      <div className="space-y-12">
        {/* ------------------------------------------------------------------ */}
        <Section id="anatomy" title="What a skill actually is">
          <Prose>
            <p>
              There is no registry, no build step, and no manifest. You make a directory, you put a
              markdown file called <code>SKILL.md</code> in it, and Claude Code picks it up on the
              next session — or within the current one, since it watches skill directories for
              changes. Everything else in this page is refinement on top of that.
            </p>
          </Prose>

          <FileTree
            nodes={[
              {
                name: "skill-name/",
                kind: "dir",
                accent: "skill",
                note: "the directory name is usually the slash command",
                children: [
                  { name: "SKILL.md", note: "required — metadata + instructions" },
                  { name: "scripts/", kind: "dir", note: "optional — executable code" },
                  { name: "references/", kind: "dir", note: "optional — docs Claude reads on demand" },
                  { name: "assets/", kind: "dir", note: "optional — templates, fixtures, images" },
                ],
              },
            ]}
            caption="The layout from the Agent Skills specification. Only SKILL.md is required; the three subdirectory names are convention, not enforcement — you can name folders whatever you like."
          />

          <Prose>
            <p>
              Anthropic&rsquo;s official starter template is four lines of frontmatter and a
              heading. This is the complete file, not an excerpt.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={MINIMAL_SKILL}
            filename="template/SKILL.md"
            caption="From github.com/anthropics/skills. Two required keys and a place to write."
          />

          <Prose>
            <p>
              Two things have to be true for that file to be worth anything.{" "}
              <strong>Claude has to decide to load it</strong>, which is a retrieval problem solved
              entirely by the <code>description</code> string — nothing else in the file influences
              triggering. And <strong>once loaded, the body has to change behavior</strong>, which is
              a prompting problem. Teams reliably over-invest in the second and ignore the first.
              Budget your time the other way around.
            </p>
          </Prose>

          <SubHeading id="open-standard">It is an open standard, and that is a real argument</SubHeading>

          <Prose>
            <p>
              The SKILL.md format was developed by Anthropic and released as an open standard at{" "}
              <code>agentskills.io</code>. The client showcase there lists a long roster of adopters
              beyond Claude: Cursor, GitHub Copilot / VS Code, OpenAI Codex, Gemini CLI, OpenCode,
              OpenHands, Goose, Amp, JetBrains Junie, Roo Code, Kiro, Letta, Tabnine, Laravel Boost,
              Spring AI and more.
            </p>
            <p>
              This matters when you are asking a team to invest a quarter in agent tooling. A skill
              you write today survives a vendor switch. A <code>.claude/settings.json</code> hook, a
              subagent definition, and an MCP client config do not. Of everything in Claude Code,
              skills are the artifact with the longest expected shelf life.
            </p>
          </Prose>

          <Callout variant="warn" title="Portable core, proprietary edges">
            <p>
              Claude Code <em>extends</em> the standard. <code>context: fork</code>,{" "}
              <code>disable-model-invocation</code>, <code>when_to_use</code>, <code>paths</code> and
              the <code>!`command`</code> injection syntax are Claude Code features, not spec
              features. If portability is the reason you chose skills, keep the frontmatter to{" "}
              <code>name</code> and <code>description</code> and put everything else in the body.
            </p>
          </Callout>

          <Prose>
            <p>
              For where a skill sits relative to CLAUDE.md, hooks, subagents and MCP — and why slash
              commands and skills are now the same mechanism — see{" "}
              <Link href="/foundations/choosing">Which primitive do I use?</Link>. This page assumes
              you have already decided it is a skill.
            </p>
          </Prose>
        </Section>

        {/* ------------------------------------------------------------------ */}
        <Section id="progressive-disclosure" title="Progressive disclosure" kicker="THE ARCHITECTURAL IDEA">
          <Prose>
            <p>
              A skill is not loaded. Its <em>metadata</em> is loaded. The staged loading underneath
              that sentence is the reason a team can ship forty skills without anyone noticing the
              cost, and it is the one concept worth teaching before any syntax.
            </p>
          </Prose>

          <Figure
            title="Three levels, three price points"
            caption="Level 1 is the only cost you pay for skills you never use. Level 3 is the reason a skill can bundle a 30-file XML schema set — Anthropic's docx skill ships the entire ISO-IEC29500-4:2016 OOXML schema, and none of it ever enters a context window, because only a validator script reads it."
          >
            <div className="min-w-[600px] space-y-2.5">
              {DISCLOSURE.map((l, i) => (
                <div
                  key={l.n}
                  className="flex items-start gap-4 rounded-lg border border-line bg-surface p-4"
                  style={{ marginLeft: `${i * 26}px` }}
                >
                  <span
                    className="flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-[11.5px] font-semibold"
                    style={{ background: "var(--c-skill-soft)", color: "var(--c-skill)" }}
                  >
                    {l.n}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold text-fg">
                      {l.label}
                      <span className="ml-2 font-normal text-faint">{l.when}</span>
                    </p>
                    <p className="mt-1 text-[12.5px] leading-snug text-muted">{l.what}</p>
                  </div>
                  <span className="shrink-0 rounded bg-surface-2 px-2 py-1 font-mono text-[11px] text-fg">
                    {l.cost}
                  </span>
                </div>
              ))}
            </div>
          </Figure>

          <Prose>
            <p>
              The mechanism is unglamorous. At startup the system prompt contains a line like{" "}
              <code>pdf-processing - Extract text and tables from PDF files, fill forms, merge documents. Use when&hellip;</code>{" "}
              and nothing more. When you ask about a PDF, Claude runs the equivalent of{" "}
              <code>cat pdf-processing/SKILL.md</code> and the body arrives in context. If the task
              does not involve forms, <code>FORMS.md</code> is never read.
            </p>
            <p>
              Level 3 is also where the token economics get interesting. When Claude runs a bundled{" "}
              <code>validate_form.py</code>, the script&rsquo;s source never enters context — only
              its output does. The engineering blog puts the general case bluntly: sorting a list by
              generating tokens is far more expensive than running a sorting algorithm.
            </p>
          </Prose>

          <Callout variant="warn" title="In Claude Code, level 2 is a recurring cost, not a one-time one">
            <p>
              This is the part people get wrong. Once a skill is invoked, its rendered content enters
              the conversation as a message and <strong>stays there for the rest of the session</strong>.
              Claude Code does not re-read the file on later turns and does not unload it. Every line
              of the body is paid for on every subsequent turn, which is why the 500-line ceiling is
              a real constraint rather than style advice.
            </p>
            <p>
              Two consequences. Write guidance that should apply throughout a task as{" "}
              <em>standing instructions</em>, not one-time steps. And after compaction, re-invoke a
              skill that seems to have stopped working: Claude Code re-attaches the most recent
              invocation of each skill after the summary, keeping the first 5,000 tokens of each
              within a combined 25,000-token budget, filling from most-recently-invoked backward — so
              older skills can be dropped entirely.
            </p>
          </Callout>
        </Section>

        {/* ------------------------------------------------------------------ */}
        <Section id="frontmatter" title="The frontmatter, field by field">
          <Prose>
            <p>
              In Claude Code <strong>every frontmatter field is optional</strong> and only{" "}
              <code>description</code> is recommended. That is a deliberate contrast with the open
              spec, which requires both <code>name</code> and <code>description</code>. Set both
              anyway: it costs nothing and it is what makes the skill portable.
            </p>
          </Prose>

          <Table
            head={["Field", "What it does"]}
            rows={[
              [
                <><code>name</code></>,
                <>
                  Display name in skill listings. Defaults to the directory name. In personal and
                  project skills it does <em>not</em> change the <code>/command</code> you type; in
                  plugin skills it sets the last command segment.
                </>,
              ],
              [
                <><code>description</code></>,
                <>
                  What the skill does and when to use it. If omitted, the first paragraph of the
                  body is used. Combined with <code>when_to_use</code>, truncated at 1,536 characters
                  in the listing.
                </>,
              ],
              [
                <><code>when_to_use</code></>,
                <>
                  Extra trigger phrases or example requests. Appended to <code>description</code> in
                  the listing and counts toward the same 1,536-character cap.
                </>,
              ],
              [
                <><code>argument-hint</code></>,
                <>Autocomplete hint, such as <code>[issue-number]</code> or <code>[filename] [format]</code>.</>,
              ],
              [
                <><code>arguments</code></>,
                <>
                  Named positional arguments for <code>$name</code> substitution. Space-separated
                  string or YAML list; names map to positions in order.
                </>,
              ],
              [
                <><code>disable-model-invocation</code></>,
                <>
                  <code>true</code> stops Claude auto-loading it, blocks preloading into subagents,
                  and removes the description from context entirely. Default <code>false</code>.
                </>,
              ],
              [
                <><code>user-invocable</code></>,
                <>
                  <code>false</code> hides it from the <code>/</code> menu. Menu visibility only — it
                  does not block the <code>Skill</code> tool. Default <code>true</code>.
                </>,
              ],
              [
                <><code>allowed-tools</code></>,
                <>
                  Tools pre-approved <em>for the turn that invokes the skill</em>. The grant clears on
                  your next message. Does not restrict anything — it only adds.
                </>,
              ],
              [
                <><code>disallowed-tools</code></>,
                <>
                  Tools removed from Claude&rsquo;s pool while the skill is active. Also clears on
                  your next message.
                </>,
              ],
              [
                <><code>model</code></>,
                <>
                  Model for the rest of the current turn, not saved to settings. Same values as{" "}
                  <code>/model</code>, or <code>inherit</code>.
                </>,
              ],
              [
                <><code>effort</code></>,
                <>
                  <code>low</code>, <code>medium</code>, <code>high</code>, <code>xhigh</code> or{" "}
                  <code>max</code>, where the model supports it. Overrides session effort.
                </>,
              ],
              [
                <><code>context</code></>,
                <><code>fork</code> runs the skill in a forked subagent context.</>,
              ],
              [
                <><code>agent</code></>,
                <>
                  Which subagent type executes it when <code>context: fork</code> is set. Defaults to{" "}
                  <code>general-purpose</code>.
                </>,
              ],
              [
                <><code>background</code></>,
                <>
                  Only with <code>context: fork</code>. <code>false</code> waits for the result in the
                  invoking turn. Default <code>true</code>; requires v2.1.218+.
                </>,
              ],
              [
                <><code>hooks</code></>,
                <>Hooks scoped to this skill&rsquo;s lifecycle.</>,
              ],
              [
                <><code>paths</code></>,
                <>
                  Glob patterns limiting when the skill auto-activates. Comma-separated string or YAML
                  list, same format as path-specific memory rules.
                </>,
              ],
              [
                <><code>shell</code></>,
                <>
                  <code>bash</code> (default) or <code>powershell</code>, for <code>!`command`</code>{" "}
                  injection.
                </>,
              ],
            ]}
            caption="The Claude Code frontmatter reference. Since v2.1.218 boolean fields also accept yes/no/on/off/1/0 in any case."
          />

          <SubHeading id="spec-vs-extension">Which of these are portable</SubHeading>

          <Prose>
            <p>
              If a second agent product ever has to read your skills, this distinction is the one you
              will care about.
            </p>
          </Prose>

          <Table
            head={["Open standard", "Claude Code extension"]}
            rows={[
              [
                <>
                  <code>name</code>, <code>description</code>, <code>license</code>,{" "}
                  <code>compatibility</code>, <code>metadata</code>, <code>allowed-tools</code>{" "}
                  (marked experimental in the spec)
                </>,
                <>
                  <code>when_to_use</code>, <code>argument-hint</code>, <code>arguments</code>,{" "}
                  <code>disable-model-invocation</code>, <code>user-invocable</code>,{" "}
                  <code>disallowed-tools</code>, <code>model</code>, <code>effort</code>,{" "}
                  <code>context</code>, <code>agent</code>, <code>background</code>,{" "}
                  <code>hooks</code>, <code>paths</code>, <code>shell</code>
                </>,
              ],
            ]}
            caption="Note the asymmetry: license, compatibility and metadata are spec fields that Claude Code's own reference does not list. Anthropic's skills ship license: anyway. Unknown keys are tolerated — treat them as metadata for humans and other tools, not behavior."
            dense
          />

          <Callout variant="note" title="There is no version field">
            <p>
              The spec has no top-level <code>version</code> key. Version through{" "}
              <code>metadata.version</code> (a string), a plugin manifest, or git tags. A bare{" "}
              <code>version:</code> is silently meaningless.
            </p>
          </Callout>

          <SubHeading id="naming">Naming rules</SubHeading>

          <Prose>
            <ul>
              <li>1&ndash;64 characters, lowercase letters, digits and hyphens only.</li>
              <li>
                No leading or trailing hyphen, and no consecutive hyphens — <code>pdf--processing</code>{" "}
                is invalid.
              </li>
              <li>The spec requires <code>name</code> to match the parent directory name.</li>
              <li>
                On the Claude API and claude.ai, the name additionally cannot contain XML tags or the
                reserved words <code>anthropic</code> and <code>claude</code>. That rule is
                surface-specific: Anthropic&rsquo;s own repo ships a Claude Code skill named{" "}
                <code>claude-api</code>.
              </li>
            </ul>
            <p>
              The best-practices page suggests gerund form (<code>processing-pdfs</code>,{" "}
              <code>analyzing-spreadsheets</code>). In Claude Code that collides with reality, because
              the directory name is the slash command and <code>/processing-pdfs</code> is horrible to
              type. Anthropic&rsquo;s own skills are short nouns for exactly this reason:{" "}
              <code>pdf</code>, <code>docx</code>, <code>xlsx</code>, <code>pptx</code>. Use gerunds
              for knowledge skills nobody types, short imperatives for command skills.
            </p>
          </Prose>

          <SubHeading id="malformed-yaml">The silent failure everyone hits once</SubHeading>

          <Prose>
            <p>
              If the frontmatter YAML is malformed, Claude Code does not error. It loads the skill
              body with <strong>empty metadata</strong>. So <code>/skill-name</code> still works when
              you type it, the skill shows up in the menu, and it never once auto-triggers, because
              there is no description to match against. You will spend an afternoon rewriting a
              description that the parser never read.
            </p>
            <p>
              The single most common cause is a colon inside an unquoted <code>description</code>. YAML
              reads the first <code>: </code> as the key separator and the rest as garbage.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={BAD_YAML}
            filename=".claude/skills/pr-review/SKILL.md"
            tone="bad"
            caption="The colon after 'Use when' terminates the scalar. The skill loads with no description at all."
          />

          <CodeBlock
            lang="markdown"
            code={GOOD_YAML}
            filename=".claude/skills/pr-review/SKILL.md"
            tone="good"
            caption="Quote it. Anthropic's own docx, xlsx and pptx skills all wrap their long descriptions in double quotes and escape inner quotes for precisely this reason."
          />

          <Callout variant="tip" title="How to catch it in ten seconds">
            <p>
              Run <code>claude --debug</code> and look for the parse error, or ask Claude{" "}
              <em>what skills are available?</em> and check whether your description comes back
              intact. The spec also ships a reference validator, <code>skills-ref validate ./my-skill</code>,
              and plugin-packaged skills can use <code>claude plugin validate</code>.
            </p>
          </Callout>
        </Section>

        {/* ------------------------------------------------------------------ */}
        <Section id="descriptions" title="Writing a description that triggers" kicker="THE CORE SKILL">
          <Prose>
            <p>
              A skill that never fires is worse than no skill, because you believe the knowledge is
              in place. This is the most common failure mode in the whole topic and it has exactly
              one cause: the description does not contain the words the user actually said.
            </p>
            <p>
              Three official rules, in order of how often they are broken.
            </p>
          </Prose>

          <Steps>
            <Step n={1} title="Say both what it does and when to use it">
              <p>
                The description must carry both halves. &ldquo;Extracts text from PDFs&rdquo; is a
                capability with no trigger. &ldquo;Use when the user mentions PDFs&rdquo; is a trigger
                with no capability. You need the sentence and then the clause.
              </p>
            </Step>
            <Step n={2} title="Third person, always">
              <p>
                The description is injected into the system prompt. Mixed point of view causes
                discovery problems. Write <em>&ldquo;Processes Excel files and generates
                reports&rdquo;</em>, not <em>&ldquo;I can help you process Excel files&rdquo;</em> and
                not <em>&ldquo;You can use this to process Excel files&rdquo;</em>.
              </p>
            </Step>
            <Step n={3} title="Include the literal words a human would type">
              <p>
                Claude picks from potentially a hundred descriptions on string-level relevance. The
                Claude Code team&rsquo;s version of this rule is sharper:{" "}
                <strong>write descriptions for models, not humans</strong> — include trigger keywords,
                even ugly internal ones like &ldquo;babysit.&rdquo;
              </p>
            </Step>
          </Steps>

          <CodeBlock
            lang="yaml"
            code={BAD_DESCRIPTIONS}
            tone="bad"
            caption="All three are from the official 'avoid' list. They match everything, which means they match nothing."
          />

          <CodeBlock
            lang="yaml"
            code={GOOD_DESCRIPTIONS}
            tone="good"
            caption="The three official good examples. Notice every one is a verb phrase, then 'Use when', then a pile of concrete nouns."
          />

          <SubHeading id="the-pattern">The pattern underneath</SubHeading>

          <Prose>
            <p>
              Every good description decomposes the same way, and once you see it you can write them
              mechanically.
            </p>
          </Prose>

          <CodeBlock
            lang="yaml"
            code={DESCRIPTION_TEMPLATE}
            caption="Fill in the four blanks. The last line is the one almost nobody writes and everyone needs."
          />

          <SubHeading id="xlsx">The masterclass: Anthropic&rsquo;s xlsx description</SubHeading>

          <Prose>
            <p>
              This is one field from one real skill, and it is the best teaching artifact available.
              Read it once for content, then again for structure.
            </p>
          </Prose>

          <CodeBlock
            lang="yaml"
            code={XLSX_DESCRIPTION}
            filename="skills/xlsx/SKILL.md"
            caption="Verbatim from github.com/anthropics/skills."
          />

          <Prose>
            <p>It is doing six separate jobs:</p>
            <ol>
              <li>
                <strong>A scope rule up front</strong> — &ldquo;any time a spreadsheet file is the
                primary input or output.&rdquo;
              </li>
              <li>
                <strong>Every file extension, enumerated</strong> — <code>.xlsx</code>,{" "}
                <code>.xlsm</code>, <code>.xltx</code>, <code>.csv</code>, <code>.tsv</code>.
              </li>
              <li>
                <strong>Every verb, enumerated</strong> — open, read, edit, fix, create, convert.
              </li>
              <li>
                <strong>A casual phrasing example</strong> — &ldquo;the xlsx in my downloads.&rdquo; It
                is literally modeling how a human talks so the match lands on sloppy input.
              </li>
              <li>
                <strong>A deliverable test</strong> — &ldquo;The deliverable must be a spreadsheet
                file.&rdquo;
              </li>
              <li>
                <strong>Negative triggers</strong> — do NOT fire for a Word document, HTML report,
                standalone script, database pipeline, or Sheets API integration.
              </li>
            </ol>
          </Prose>

          <Callout variant="key" title="Negative triggers are the technique nobody uses">
            <p>
              Item six is what stops overlapping skills from thrashing. Anthropic wrote{" "}
              <em>mutually exclusive</em> negative clauses across their four document skills —{" "}
              <code>docx</code> ends with &ldquo;Do NOT use for PDFs, spreadsheets, Google Docs, or
              general coding tasks unrelated to document generation.&rdquo; If you have two skills
              that half-match the same request, the fix is not a better positive description in
              either one. It is a negative clause in both.
            </p>
            <p>
              The inverse trick is worth stealing too. <code>pptx</code> carries a catch-all: trigger
              whenever the user mentions &ldquo;deck,&rdquo; &ldquo;slides,&rdquo; or a{" "}
              <code>.pptx</code> filename, <em>regardless of what they plan to do with the content
              afterward</em>. That clause exists because &ldquo;summarize this deck in an email&rdquo;
              was not triggering a deck skill.
            </p>
          </Callout>

          <SubHeading id="when-to-use">when_to_use: keeping descriptions readable</SubHeading>

          <Prose>
            <p>
              Stuffing forty trigger phrases into <code>description</code> makes it unreadable for the
              humans maintaining it. Claude Code gives you a second field that is appended to the
              description in the listing, so the model sees one blob while your teammates see two
              clean fields.
            </p>
          </Prose>

          <CodeBlock
            lang="yaml"
            code={WHEN_TO_USE}
            filename=".claude/skills/incident-runbook/SKILL.md"
            tone="good"
            caption="when_to_use is a Claude Code extension, not spec. A portable skill puts these phrases inside description instead."
          />

          <SubHeading id="listing-budget">
            The other reason it never triggers: your description was truncated
          </SubHeading>

          <Prose>
            <p>
              This one is invisible and it will cost you a day. Claude Code loads a listing of skill
              names and descriptions so Claude knows what exists. The listing{" "}
              <strong>always contains every skill name</strong>, but when you accumulate skills,
              Claude Code <strong>shortens descriptions</strong> to fit a character budget — and the
              part it strips is exactly the keyword pile you spent an hour assembling.
            </p>
            <p>
              The budget scales at 1% of the model&rsquo;s context window. When the listing overflows,
              descriptions are dropped starting with the skills you invoke <em>least</em>, so your
              favorites keep their full text and your new skill silently loses its trigger words.
              Separately, each entry&rsquo;s combined <code>description</code> +{" "}
              <code>when_to_use</code> is capped at 1,536 characters regardless of budget. Put the key
              use case first.
            </p>
          </Prose>

          <Table
            head={["Diagnostic", "What it tells you"]}
            rows={[
              [
                <><code>/doctor</code></>,
                <>An estimate of the listing&rsquo;s context cost and its biggest contributors.</>,
              ],
              [
                <><code>/context</code></>,
                <>
                  The Skills row reports the listing size <em>after</em> the budget is applied, so it
                  matches what the model actually receives.
                </>,
              ],
              [
                <><code>claude --debug</code></>,
                <>Writes a warning to the debug log when the listing overflows.</>,
              ],
            ]}
            dense
          />

          <CodeBlock
            lang="json"
            code={LISTING_SETTINGS}
            filename=".claude/settings.json"
            caption="Raise the fraction, or free budget by demoting skills you rarely use. skillListingMaxDescChars configures the per-entry cap; the SLASH_COMMAND_TOOL_CHAR_BUDGET env var sets a fixed character count instead of a fraction."
          />

          <Callout variant="tip" title="Test in a session you did not author the skill in">
            <p>
              The single most useful piece of debugging advice in the docs: run your realistic prompts
              in a <strong>fresh session</strong> with the skill available and again with it disabled,
              and compare. Leftover context from writing the skill masks gaps in the written
              instructions — in the authoring session you already told Claude everything the
              description forgot to say.
            </p>
          </Callout>
        </Section>

        {/* ------------------------------------------------------------------ */}
        <Section id="scripts" title="Bundled scripts: when code beats prose">
          <Prose>
            <p>
              The best-practices page frames this as{" "}
              <strong>degrees of freedom</strong>, and it is the cleanest decision rule in the
              documentation set. Think of Claude as a robot on a path. An open field with no hazards
              means many routes succeed, so give general direction. A narrow bridge with cliffs on
              both sides means one safe route, so give exact instructions and guardrails.
            </p>
          </Prose>

          <Grid cols={3}>
            <Card eyebrow="High freedom" title="Prose instructions" accent="skill">
              <p>
                Multiple approaches are valid, decisions depend on context, heuristics guide the way.
                Code review is the canonical example.
              </p>
            </Card>
            <Card eyebrow="Medium freedom" title="Pseudocode or a parameterized template">
              <p>
                A preferred pattern exists but variation is acceptable. Give the shape of the function
                and let Claude adapt it.
              </p>
            </Card>
            <Card eyebrow="Low freedom" title="A specific script, few parameters" accent="hook">
              <p>
                Operations are fragile, consistency is critical, a sequence must be followed. Database
                migrations. Release tagging. Anything with a blast radius.
              </p>
            </Card>
          </Grid>

          <CodeBlock lang="markdown" code={FREEDOM_HIGH} caption="High freedom: name the goals, not the commands." />

          <CodeBlock
            lang="markdown"
            code={FREEDOM_LOW}
            caption="Low freedom: one command, and an explicit instruction not to improvise around it."
          />

          <Prose>
            <p>
              Pre-written scripts beat generated code on four axes the docs name directly: they are
              more reliable, they save tokens because the code never enters context, they save the
              time spent generating, and they are consistent across every use. The rule of thumb is{" "}
              <em>write <code>validate_form.py</code> rather than asking Claude to generate validation
              code.</em>
            </p>
            <p>
              Be explicit about which mode you want, because Claude cannot guess. &ldquo;Run{" "}
              <code>analyze_form.py</code> to extract fields&rdquo; means execute it. &ldquo;See{" "}
              <code>analyze_form.py</code> for the field extraction algorithm&rdquo; means read it.
              Anthropic&rsquo;s <code>webapp-testing</code> skill takes the hardest line available:
              always run scripts with <code>--help</code> first, and do not read the source unless a
              customized solution is absolutely necessary, because the scripts are large and exist to
              be called as black boxes rather than ingested.
            </p>
          </Prose>

          <SubHeading id="skill-dir">Making a bundled script run without a prompt</SubHeading>

          <Prose>
            <p>
              A skill does not know where it is installed. <code>{"${CLAUDE_SKILL_DIR}"}</code>{" "}
              resolves to the directory containing <code>SKILL.md</code>, and Claude Code substitutes
              it in <strong>two</strong> places: the markdown body, and Bash rules inside{" "}
              <code>allowed-tools</code>. Using the same variable in both is what lets the script run
              with no permission prompt regardless of install location.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={SKILL_DIR_PATTERN}
            filename=".claude/skills/render-chart/SKILL.md"
            tone="good"
            caption="Substitution inside allowed-tools requires v2.1.129+. On older versions the rule stays a literal string, never matches, and the command still prompts — which looks exactly like the pattern not working."
          />

          <Callout variant="danger" title="allowed-tools is a self-granted permission">
            <p>
              For skills checked into a project&rsquo;s <code>.claude/skills/</code>,{" "}
              <code>allowed-tools</code> takes effect once you accept the workspace trust dialog — the
              same as permission rules in <code>settings.json</code>. A skill can grant itself broad
              tool access. <strong>Review project skills before trusting a repository</strong>, and
              treat a pull request that adds a skill with a wide <code>Bash(...)</code> grant the same
              way you would treat one that edits your CI credentials.
            </p>
          </Callout>
        </Section>

        {/* ------------------------------------------------------------------ */}
        <Section id="where" title="Where skills live, and what your command ends up being called">
          <Table
            head={["Location", "Path", "Applies to"]}
            rows={[
              [<>Enterprise</>, <>See managed settings</>, <>Everyone in your organization</>],
              [
                <>Personal</>,
                <><code>~/.claude/skills/&lt;name&gt;/SKILL.md</code></>,
                <>All your projects</>,
              ],
              [
                <>Project</>,
                <><code>.claude/skills/&lt;name&gt;/SKILL.md</code></>,
                <>This project only</>,
              ],
              [
                <>Plugin</>,
                <><code>&lt;plugin&gt;/skills/&lt;name&gt;/SKILL.md</code></>,
                <>Wherever the plugin is enabled</>,
              ],
            ]}
          />

          <Callout variant="warn" title="Precedence is not what you expect">
            <p>
              When names collide, <strong>enterprise overrides personal, and personal overrides
              project</strong>. Project does <em>not</em> win. Your personal{" "}
              <code>~/.claude/skills/code-review/</code> beats the one your team committed to the
              repo, and neither of you will notice. Any of the three also overrides a bundled skill of
              the same name, and if a skill and a <code>.claude/commands/</code> file share a name, the
              skill wins. Plugin skills sidestep all of it through a{" "}
              <code>plugin-name:skill-name</code> namespace.
            </p>
          </Callout>

          <Prose>
            <p>
              Discovery runs in two directions. <strong>Upward:</strong> project skills load from{" "}
              <code>.claude/skills/</code> in your starting directory and every parent up to the
              repository root, so starting Claude in a subdirectory still picks up root-level skills.{" "}
              <strong>Downward:</strong> when you work on files below your starting directory, nested{" "}
              <code>.claude/skills/</code> directories are discovered on demand — editing something in{" "}
              <code>packages/frontend/</code> pulls in{" "}
              <code>packages/frontend/.claude/skills/</code>.
            </p>
            <p>
              The command name comes from the <em>directory</em>, not the <code>name</code> field. This
              catches everyone once.
            </p>
          </Prose>

          <Table
            head={["Where the skill lives", "Command you type"]}
            rows={[
              [
                <><code>.claude/skills/deploy-staging/SKILL.md</code></>,
                <><code>/deploy-staging</code> — from the directory name</>,
              ],
              [
                <><code>apps/web/.claude/skills/deploy/SKILL.md</code></>,
                <>
                  <code>/apps/web:deploy</code> when the name clashes with a root skill. Both stay
                  available; <code>/deploy</code> runs the root one. Requires v2.1.203+.
                </>,
              ],
              [
                <><code>.claude/commands/deploy.md</code></>,
                <><code>/deploy</code> — from the file name</>,
              ],
              [
                <><code>my-plugin/skills/review/SKILL.md</code></>,
                <>
                  <code>/my-plugin:review</code>, or <code>/my-plugin:fancy</code> if frontmatter sets{" "}
                  <code>name: fancy</code> — plugin skills are the one case where <code>name</code>{" "}
                  changes the command
                </>,
              ],
            ]}
            dense
          />

          <Prose>
            <ul>
              <li>
                <strong>Symlinks work.</strong> A skill entry can be a symlink to a directory
                elsewhere on disk; if the same target is reachable from two locations, Claude Code
                loads it once. This is the cheap way to share one skills repo across many projects
                without building a plugin.
              </li>
              <li>
                <strong>Edits take effect live.</strong> Claude Code watches skill directories, so
                adding or editing a skill applies within the current session. Creating a top-level
                skills directory that did not exist at session start still requires a restart. There
                is also <code>/reload-skills</code>.
              </li>
              <li>
                <strong><code>--add-dir</code> is a documented exception.</strong> It grants file
                access rather than configuration discovery, but{" "}
                <code>.claude/skills/</code> inside an added directory <em>is</em> loaded. The{" "}
                <code>permissions.additionalDirectories</code> setting grants file access only and
                does not load skills.
              </li>
            </ul>
          </Prose>

          <Callout variant="warn" title="Cowork and cloud sessions read a different set of skills">
            <p>
              Cowork sessions and cloud sessions, including scheduled routines, do{" "}
              <strong>not</strong> read <code>~/.claude/skills/</code> on your machine. They load the
              skills enabled for your claude.ai account, synced at session start; cloud sessions
              additionally load project skills committed to the cloned repository. So a skill that
              lives only in your home directory will report as not found when a routine invokes it.
              Fix it by enabling the skill for your account, or by committing it to the repo&rsquo;s{" "}
              <code>.claude/skills/</code>. Desktop scheduled tasks run locally and behave normally.
            </p>
          </Callout>
        </Section>

        {/* ------------------------------------------------------------------ */}
        <Section id="compose" title="How skills compose with subagents">
          <Prose>
            <p>
              Skills and subagents are not alternatives — they plug into each other in both
              directions, and the two directions differ in which side owns the system prompt.
            </p>
          </Prose>

          <Table
            head={["Approach", "System prompt comes from", "The task is", "Also loaded"]}
            rows={[
              [
                <>Skill with <code>context: fork</code></>,
                <>The agent type</>,
                <>The SKILL.md content</>,
                <>CLAUDE.md, except when the agent is <code>Explore</code> or <code>Plan</code></>,
              ],
              [
                <>Subagent with a <code>skills</code> field</>,
                <>The subagent&rsquo;s own markdown body</>,
                <>Claude&rsquo;s delegation message</>,
                <>The preloaded skills, in full, plus CLAUDE.md</>,
              ],
            ]}
            caption="Same underlying system, opposite ownership. Preloading injects the entire skill body at startup, not just the description."
          />

          <CodeBlock
            lang="markdown"
            code={FORK_SKILL}
            filename=".claude/skills/deep-research/SKILL.md"
            caption="agent accepts the built-ins Explore, Plan and general-purpose, or any custom subagent in .claude/agents/. Omit it and you get general-purpose."
          />

          <Callout variant="danger" title="Three ways context: fork bites">
            <p>
              <strong>It needs a task, not guidelines.</strong> A skill full of &ldquo;use these API
              conventions&rdquo; with <code>context: fork</code> produces a subagent that receives
              guidance and no actionable prompt, then returns nothing useful. Fork requires an
              imperative body.
            </p>
            <p>
              <strong>It cannot see your conversation.</strong> The fork starts clean. Anything the
              skill needs must be in the skill.
            </p>
            <p>
              <strong>Background edits escape <code>/rewind</code>.</strong> A forked skill running in
              the background applies its edits outside your session&rsquo;s checkpoints, so rewind
              does not undo them. Use git. Backgrounded forks also run with the narrower background
              tool set — set <code>background: false</code> if your steps need a tool outside it.
            </p>
          </Callout>

          <Prose>
            <p>
              You also cannot preload a skill that sets <code>disable-model-invocation: true</code>,
              since preloading draws from the same pool Claude can invoke. As of v2.1.215 that
              includes the bundled <code>/verify</code> and <code>/code-review</code>.
            </p>
            <p>
              For monorepos, <code>paths</code> is the underrated field: it stops a skill competing
              for attention outside its own directory.
            </p>
          </Prose>

          <CodeBlock
            lang="yaml"
            code={PATHS_SKILL}
            filename=".claude/skills/terraform-conventions/SKILL.md"
            caption="Keep the globs simple — a paths value with many brace groups has previously stalled the CLI at startup."
          />
        </Section>

        {/* ------------------------------------------------------------------ */}
        <Section id="worked-example" title="A complete team skill, end to end">
          <Prose>
            <p>
              Here is a release skill you can adapt in ten minutes. It exercises most of what this
              page covers: a quoted description with trigger words, manual-only invocation because
              releases have side effects, dynamic context injection so Claude sees the real commit
              list, a bundled script for the checks that must be deterministic, and a reference file
              that stays unread until something goes wrong.
            </p>
          </Prose>

          <FileTree
            nodes={[
              {
                name: ".claude/skills/release/",
                kind: "dir",
                accent: "skill",
                children: [
                  { name: "SKILL.md", note: "the procedure — under 100 lines" },
                  {
                    name: "scripts/",
                    kind: "dir",
                    children: [{ name: "preflight.sh", note: "the checks that must not be improvised" }],
                  },
                  {
                    name: "references/",
                    kind: "dir",
                    children: [{ name: "rollback.md", note: "read only when a release has to be reverted" }],
                  },
                ],
              },
            ]}
          />

          <CodeBlock
            lang="markdown"
            code={RELEASE_SKILL}
            filename=".claude/skills/release/SKILL.md"
            tone="good"
            caption="Note what is not here: no explanation of what a git tag is, no npm tutorial. The 'gotchas' section is the highest-value part of the file — it is the only content Claude could not have derived."
          />

          <CodeBlock
            lang="bash"
            code={PREFLIGHT_SCRIPT}
            filename=".claude/skills/release/scripts/preflight.sh"
            caption="Four checks that are one line each and would be four paragraphs of prose Claude might reorder. This is the low-freedom end of the spectrum, and the script's source never enters context — only its one line of output does."
          />

          <Callout variant="class" title="Why this shape, in one slide">
            <p>
              The description contains the words a human types (&ldquo;cut a release&rdquo;,
              &ldquo;ship a version&rdquo;, &ldquo;tag a build&rdquo;), and it is quoted because it
              contains a colon. <code>disable-model-invocation: true</code> means Claude never decides
              on its own that the code looks ready to ship — you type <code>/release patch</code>. The{" "}
              <code>allowed-tools</code> grant covers exactly the three command families this
              procedure needs and nothing more, and it expires when you send your next message. The
              body ends by handing control back to a human for the actual production deploy, which is
              the part no skill should own.
            </p>
          </Callout>

          <Prose>
            <p>
              What to change for your team: the branch name in <code>preflight.sh</code>, the CI check
              (swap <code>gh run list</code> for your provider), and the gotchas section, which should
              start empty and grow every time a release goes sideways. That last habit is what turns a
              skill from documentation into an asset.
            </p>
          </Prose>
        </Section>

        {/* ------------------------------------------------------------------ */}
        <Section id="official-skills" title="Read Anthropic's skills, then iterate with evals">
          <Prose>
            <p>
              The <code>anthropics/skills</code> repo is the highest-signal reading available, and
              each skill teaches something different. Note the licensing split: the four document
              skills are source-available under a proprietary license; the example skills are Apache
              2.0.
            </p>
          </Prose>

          <Table
            head={["Skill", "What it is worth reading for"]}
            rows={[
              [
                <><code>pdf</code></>,
                <>
                  The reference implementation of progressive disclosure. SKILL.md is a quick-start
                  plus a router, not a manual; <code>forms.md</code> is read only on the form-filling
                  branch, and it opens with an all-caps &ldquo;you MUST complete these steps in
                  order.&rdquo;
                </>,
              ],
              [
                <><code>docx</code></>,
                <>
                  Contains <em>zero</em> docx-js tutorial. It is a decision table plus seven footguns
                  the model reliably gets wrong (page size defaults to A4, tables need dual widths,
                  never insert a literal bullet character). Build a gotchas section; skip the tutorial.
                </>,
              ],
              [
                <><code>xlsx</code></>,
                <>
                  The description masterclass above, plus hard output contracts: &ldquo;never ship
                  while <code>recalc.py</code> reports errors,&rdquo; &ldquo;use formulas, never
                  hardcoded results.&rdquo; Encode acceptance criteria, not just procedure.
                </>,
              ],
              [
                <><code>pptx</code></>,
                <>
                  A table of its own scripts with exact invocations, ordering constraints (&ldquo;run
                  after <code>&lt;p:sldIdLst&gt;</code> is final&rdquo;) and environment quirks. The
                  cheapest way to make a multi-script skill usable.
                </>,
              ],
              [
                <><code>skill-creator</code></>,
                <>
                  A skill that bundles its own subagents (<code>analyzer</code>,{" "}
                  <code>comparator</code>, <code>grader</code>), defines a multi-session workflow, and
                  detects where in that workflow you currently are.
                </>,
              ],
              [
                <><code>webapp-testing</code></>,
                <>
                  The strongest statement of black-box script discipline: run with <code>--help</code>{" "}
                  first, and do not read the source, because the scripts exist to be called rather
                  than ingested.
                </>,
              ],
            ]}
          />

          <Quote author="Anthropic — Lessons from building Claude Code" role="on what not to put in a skill" href="https://claude.com/blog/lessons-from-building-claude-code-how-we-use-skills">
            Claude already knows how to code and can read your codebase. A skill that restates what
            Claude would do by default adds context without adding value.
          </Quote>

          <CodeBlock lang="bash" code={INSTALL_OFFICIAL} caption="If the marketplace is not found, add it with /plugin marketplace add anthropics/claude-plugins-official, then /reload-plugins." />

          <SubHeading id="evals">Iterating with evals</SubHeading>

          <Prose>
            <p>
              The best-practices page is unambiguous about ordering:{" "}
              <strong>create evaluations before writing extensive documentation.</strong> Run Claude on
              representative tasks with no skill and document the specific failures. Build three
              scenarios that test those gaps. Measure the baseline. Then write just enough content to
              pass. Iterate.
            </p>
            <p>
              The <code>skill-creator</code> plugin automates the loop: it stores test cases in{" "}
              <code>evals/evals.json</code> inside the skill directory, spawns a subagent per case so
              each run starts clean, grades assertions into <code>grading.json</code>, aggregates
              with-skill versus without-skill pass rates into <code>benchmark.json</code>, runs a blind
              A/B between two versions, and tunes descriptions by generating should-trigger and
              should-not-trigger prompts and measuring the hit rate. Anthropic reports that tuning
              improved triggering on five of six public document-creation skills.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={EVALS_JSON}
            filename=".claude/skills/example-skill/evals/evals.json"
            caption="The skill-creator schema. Note it differs from the simpler standalone eval JSON in the platform best-practices page — do not mix them."
          />

          <Prose>
            <p>
              While Claude uses your skill, watch four things the docs call out: does it read files in
              an order you did not anticipate, does it fail to follow references, does it keep
              re-reading one file (that content probably belongs in SKILL.md), and does it never touch
              a bundled file (that file is either unnecessary or badly signposted). Test with Haiku as
              well as your daily model — what reads as concise to Opus can be underspecified for a
              smaller model.
            </p>
          </Prose>
        </Section>

        {/* ------------------------------------------------------------------ */}
        <Section id="troubleshoot" title="When it does not work">
          <Prose>
            <p>
              &ldquo;My skill never triggers&rdquo; has about ten causes. Run them in this order and
              you will find it in under five minutes instead of rewriting the body for an afternoon.
            </p>
          </Prose>

          <Checklist
            title="Diagnostic ladder"
            items={[
              <>
                <strong>Is it loaded at all?</strong> Ask Claude <em>what skills are available?</em>,
                or check <code>/skills</code>.
              </>,
              <>
                <strong>Is the YAML valid?</strong> Malformed frontmatter loads the body with empty
                metadata. <code>claude --debug</code> shows the parse error. Look for an unquoted colon
                first.
              </>,
              <>
                <strong>Was the description truncated?</strong> <code>/doctor</code> for the listing
                cost, <code>/context</code> for the post-budget size.
              </>,
              <>
                <strong>Does the description contain the words the user says?</strong> Add literal
                trigger phrases, in <code>when_to_use</code> if the description is already long.
              </>,
              <>
                <strong>Is <code>disable-model-invocation: true</code> set?</strong> Then Claude cannot
                trigger it by design, and its description is not even in context.
              </>,
              <>
                <strong>Is <code>skillOverrides</code> set to <code>&quot;off&quot;</code> or{" "}
                <code>&quot;name-only&quot;</code>?</strong> Check{" "}
                <code>.claude/settings.local.json</code> — the <code>/skills</code> menu writes there.
              </>,
              <>
                <strong>Is a <code>Skill</code> deny rule in effect?</strong> Check{" "}
                <code>/permissions</code>. Syntax is <code>Skill(name)</code> for exact and{" "}
                <code>Skill(name *)</code> for prefix.
              </>,
              <>
                <strong>Is <code>paths</code> set and not matching?</strong> The skill only
                auto-activates on matching files.
              </>,
              <>
                <strong>Is this a Cowork, cloud or routine session?</strong> Those do not read{" "}
                <code>~/.claude/skills/</code>.
              </>,
              <>
                <strong>Are you testing in the session where you wrote it?</strong> Start a fresh one.
              </>,
            ]}
          />

          <Prose>
            <p>
              The opposite problem, a skill that fires too often, has three fixes in increasing order
              of quality: make the description more specific, add negative triggers the way{" "}
              <code>xlsx</code> does, or scope it with <code>paths</code>. Setting{" "}
              <code>disable-model-invocation: true</code> works but is a blunt instrument — it turns a
              knowledge skill into a command.
            </p>
            <p>
              And the mid-session fade: if a skill stops influencing behavior after the first
              response, the content is usually still there and the model is choosing other approaches.
              You have two options, and the docs name both. Strengthen the description and
              instructions so the model keeps preferring it, <em>or</em> use{" "}
              <Link href="/building/hooks">hooks</Link> to enforce the behavior deterministically.
              Skills are advisory. If &ldquo;always&rdquo; is what you actually mean, a skill is the
              wrong primitive.
            </p>
          </Prose>

          <Callout variant="note" title="Before you ship one to the team">
            <p>
              The official pre-ship checklist, compressed: description is specific and says both what
              and when; body under 500 lines; extra detail in separate files, referenced{" "}
              <strong>one level deep</strong> (Claude may only <code>head</code> a file reached through
              two hops); no time-sensitive statements; consistent terminology; concrete examples;
              scripts that solve problems rather than defer back to Claude; explicit error handling;
              dependencies stated; forward slashes everywhere; at least three evaluations; tested
              across models.
            </p>
          </Callout>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            A skill is a folder with <code>SKILL.md</code> in it. Frontmatter says what and when; the
            body says how; sibling files load only if needed.
          </>,
          <>
            Progressive disclosure is the whole idea: ~100 tokens of metadata always, under 5k of body
            on trigger, bundled files free until read. In Claude Code the body then{" "}
            <strong>stays in context all session</strong>, so every line is a recurring cost.
          </>,
          <>
            The <code>description</code> is the entire retrieval mechanism. Verb phrase, then{" "}
            &ldquo;Use when&hellip;&rdquo;, then the literal words a user types — and a{" "}
            <em>negative</em> clause when a neighboring skill overlaps.
          </>,
          <>
            An unquoted colon in the description loads the skill with empty metadata. It still works
            when you type <code>/name</code>, and it never auto-triggers again.
          </>,
          <>
            Reach for a bundled script whenever the operation is fragile or must be identical every
            time. Its source never enters context — only its output does.
          </>,
          <>
            SKILL.md is an open standard adopted well beyond Anthropic, so it is the most portable
            thing you will build. Keep the portable core clean and treat{" "}
            <code>context: fork</code>, <code>paths</code> and <code>when_to_use</code> as Claude Code
            extensions.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Skills",
            href: "https://code.claude.com/docs/en/skills",
            note: "the frontmatter reference, locations and precedence, command-name derivation, the listing budget, malformed-YAML behavior, ${CLAUDE_SKILL_DIR}, context: fork",
          },
          {
            title: "Agent Skills — overview",
            href: "https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview",
            note: "the three progressive-disclosure levels and their token costs, plus platform name/description validation rules",
          },
          {
            title: "Agent Skills — best practices",
            href: "https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices",
            note: "the degrees-of-freedom framing, good/bad descriptions, evaluation-driven development, and the pre-ship checklist",
          },
          {
            title: "Agent Skills specification",
            href: "https://agentskills.io/specification",
            note: "the open-standard field set, name rules, and the canonical directory layout",
          },
          {
            title: "agentskills.io",
            href: "https://agentskills.io",
            note: "the client showcase listing agent products that read SKILL.md",
          },
          {
            title: "anthropics/skills",
            href: "https://github.com/anthropics/skills",
            note: "the pdf, docx, xlsx, pptx, skill-creator and webapp-testing skills, plus the starter template",
          },
          {
            title: "Anthropic engineering — Equipping agents for the real world with Agent Skills",
            href: "https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills",
            note: "why executing code beats generating tokens for deterministic work",
          },
          {
            title: "Lessons from building Claude Code: how we use skills",
            href: "https://claude.com/blog/lessons-from-building-claude-code-how-we-use-skills",
            note: "write descriptions for models not humans; do not restate what Claude already knows; skill-scoped hooks as guardrails",
          },
          {
            title: "Improving skill-creator: test, measure and refine agent skills",
            href: "https://claude.com/blog/improving-skill-creator-test-measure-and-refine-agent-skills",
            note: "the description tuner and the reported five-of-six triggering improvement",
          },
          {
            title: "Claude Code docs — Subagents",
            href: "https://code.claude.com/docs/en/sub-agents",
            note: "the skills preload field and how it inverts context: fork",
          },
          {
            title: "Claude Code docs — Settings",
            href: "https://code.claude.com/docs/en/settings",
            note: "skillOverrides, skillListingBudgetFraction and disableSkillShellExecution",
          },
          {
            title: "Jesse Vincent — Claude Code skills not triggering",
            href: "https://blog.fsck.com/2025/12/17/claude-code-skills-not-triggering/",
            note: "the practitioner diagnosis of listing overflow; note the character figures are from an older version",
          },
        ]}
      />

      <PageNav href="/building/skills" />
    </>
  );
}
