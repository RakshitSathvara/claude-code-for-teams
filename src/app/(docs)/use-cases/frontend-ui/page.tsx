import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader, Section, SubHeading, Prose, Callout, Steps, Step, Table, Checklist, Quote,
  PromptBox, FileTree, Takeaways, Sources, PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Frontend & UI work",
  description:
    "Give the agent eyes. Playwright MCP, pasted mockups, Claude in Chrome, and the implement-screenshot-compare-refine loop that makes a UI change converge instead of drift.",
};

/* -------------------------------------------------------------------------- */
/* Code samples                                                               */
/* -------------------------------------------------------------------------- */

const SETUP = `# 1 — a real browser the agent drives itself.
#     Everything after -- is passed to the server untouched.
claude mcp add --transport stdio playwright \\
  -- npx -y @playwright/mcp@latest --isolated --viewport-size "1280x800"

# 2 — confirm it actually connected before you build a workflow on it
claude mcp list          # want: playwright  ✔ Connected

# 3 — optional: your own logged-in Chrome instead of a fresh one
claude --chrome          # then /chrome for status, permissions, "Enabled by default"

# 4 — optional: the design source, if your team really works in Figma
claude mcp add --transport http figma https://mcp.figma.com/mcp`;

const MCP_JSON = `{
  "mcpServers": {
    "playwright": {
      "type": "stdio",
      "command": "npx",
      "args": [
        "-y", "@playwright/mcp@latest",
        "--isolated",
        "--viewport-size", "1280x800",
        "--output-dir", ".claude/screens"
      ]
    }
  }
}`;

const STORAGE_STATE = `# Sign in once, by hand, and save the cookies for the agent to reuse.
npx playwright open --save-storage=.claude/auth.json http://localhost:3000/login

# Then point the server at that file instead of --isolated.
claude mcp add --transport stdio playwright \\
  -- npx -y @playwright/mcp@latest --storage-state .claude/auth.json`;

const PERMS = `{
  "permissions": {
    "allow": [
      "mcp__playwright__browser_navigate",
      "mcp__playwright__browser_snapshot",
      "mcp__playwright__browser_take_screenshot",
      "mcp__playwright__browser_resize",
      "mcp__playwright__browser_console_messages",
      "Bash(npm run build)",
      "Bash(npx tsc --noEmit)"
    ],
    "ask": [
      "mcp__playwright__browser_click",
      "mcp__playwright__browser_type",
      "mcp__playwright__browser_fill_form"
    ]
  }
}`;

const CLAUDE_MD = `# UI work

## Components

\`src/components/ui.tsx\` is the component library. Compose from it.

Before you add a new component, list the existing ones you considered and say in
one line why each is wrong for this case. If you cannot name one, you do not
need a new component. A new bespoke \`<div className="rounded-xl border …">\` when
Card, Callout, Table or Checklist already does the job is a bug, not a shortcut.

## Tokens

Colors are CSS custom properties in \`globals.css\`, read through Tailwind's
\`@theme inline\`. There is no \`tailwind.config.js\`. Never write a hex literal or
an arbitrary value like \`text-[#3b82f6]\` in a component — reuse a token or add
one deliberately.

## Layout

The \`(docs)\` route group owns the \`max-w-3xl\` column. Pages must not add their
own width wrapper.

## Verifying UI

\`npm run build\` is the real gate; it typechecks. It says nothing about whether
the page looks right. For anything visual, screenshot the route at 1280 and 390
wide in both themes and compare against the stated target before you call it
done. "It compiles" is not evidence.`;

const UI_CHECK = `---
name: ui-check
description: Screenshot a route at the viewports and themes that matter, diff it against a target, and report the differences without fixing them.
argument-hint: <route> [path-to-target-image]
disable-model-invocation: true
allowed-tools: mcp__playwright__browser_navigate mcp__playwright__browser_resize mcp__playwright__browser_take_screenshot mcp__playwright__browser_snapshot
---

Target: $1
If that argument is empty, use the image or the written acceptance criteria
already in this conversation. If there is no target at all, say so and stop —
there is nothing to compare against and "looks fine" is not a finding.

## Capture

Navigate to http://localhost:3000$0 and screenshot into .claude/screens/ at
1280x800 and 390x844, light and dark. Switch themes by clicking the theme
toggle — do not set \`data-theme\` from the console, that tests a state no user
can reach. Take one browser_snapshot too: the accessibility tree shows heading
order, roles and accessible names, none of which appear in a screenshot.

## Report

One table, no prose: element · expected · actual · file:line · severity.

- **blocking** — wrong content, unreadable contrast, a control with no
  accessible name, anything that clips below 400px wide.
- **polish** — spacing, weight, a few pixels of alignment. Cap these at five.

Do not fix anything. I decide which differences matter.`;

const AGENT = `---
name: ui-verifier
description: Screenshots a running local route and reports visual and accessibility differences against a target. Use after a UI change, when asked whether something matches a design, and before opening a front-end PR.
tools: Read, Glob, Grep, mcp__playwright__browser_navigate, mcp__playwright__browser_resize, mcp__playwright__browser_take_screenshot, mcp__playwright__browser_snapshot, mcp__playwright__browser_console_messages
model: inherit
color: cyan
---

You look at rendered UI and report what is wrong with it. You never edit files.

## Method

1. Establish the target first: an attached image, a file under .claude/design/,
   or written acceptance criteria. No target means no verification — say so and
   stop rather than inventing one.
2. Navigate to the route. Screenshot at 1280x800 and 390x844, both themes.
3. Take a browser_snapshot. Check heading order, that every control has an
   accessible name, and that nothing interactive is a bare div.
4. Read browser_console_messages. A key warning or a hydration mismatch is a
   finding even though it is invisible in the screenshot.
5. Open the component source for anything you are about to report. A difference
   you cannot attach a file:line to is a description, not a finding.

## Report

One table: element · expected · actual · file:line · severity. If you found
nothing, write "no differences at 1280x800 and 390x844, light and dark" — name
the viewports, because that sentence is a claim about coverage, not a verdict.

## Never

- Never edit. You report; the calling session fixes.
- Never narrate your screenshots back in prose. The table is the whole output.
- Never claim pixel accuracy. You are comparing renders by eye. Say "roughly
  8px tighter", not "8px tighter".`;

const BAD_TSX = `// The default failure: a new one-off panel that drifts from the system
// within two sprints. Nothing here is wrong. Everything here is duplicated.
export function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      <p className="text-xs uppercase tracking-wide text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-[#111827]">{value}</p>
    </div>
  );
}`;

const GOOD_TSX = `// Same visual result, composed from what already exists. Dark mode, token
// changes and the shared border radius all keep working for free.
import { StatGrid } from "@/components/ui";

<StatGrid
  stats={[
    { value: "41s", label: "Median review", note: "background subagent" },
    { value: "2", label: "Findings per PR", note: "after the nit cap" },
    { value: "94%", label: "Accept rate", note: "rolling 30 days" },
  ]}
/>;`;

const A11Y_HOOK = `#!/usr/bin/env bash
# .claude/hooks/a11y-gate.sh — Stop hook. Blocks the turn when axe finds
# violations on the dev server, and does nothing at all when there is no server.
set -uo pipefail
INPUT=$(cat)

# MANDATORY: never block a turn this hook already caused to continue.
if [ "$(printf '%s' "$INPUT" | jq -r '.stop_hook_active')" = "true" ]; then
  exit 0
fi

# No dev server means no audit. Do not fail a turn over missing infrastructure.
curl -sf -o /dev/null http://localhost:3000 || exit 0

OUT=$(npx --no-install @axe-core/cli http://localhost:3000 \\
        --tags wcag2a,wcag2aa --exit --stdout 2>&1) && exit 0

jq -nc --arg r "axe found WCAG A/AA violations on http://localhost:3000.
Fix the markup. Do not disable rules and do not add aria-hidden to make the
violation disappear:
$OUT" '{decision: "block", reason: $r}'
exit 0`;

const HOOK_JSON = `{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/a11y-gate.sh",
            "timeout": 120
          }
        ]
      }
    ]
  }
}`;

const SCREENSHOT_TEST = `// e2e/billing.spec.ts — the actual answer to "make it pixel perfect".
// Playwright diffs the bytes; no model is involved and no model can be talked
// out of the result.
import { test, expect } from "@playwright/test";

for (const theme of ["light", "dark"] as const) {
  for (const width of [1280, 390]) {
    test(\`billing card — \${theme} @ \${width}\`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/billing");
      await page.emulateMedia({ colorScheme: theme });
      await expect(page.getByTestId("plan-card")).toHaveScreenshot();
    });
  }
}`;

/* -------------------------------------------------------------------------- */

const PASSES = [
  { n: "Pass 1", got: "Structure", note: "The right elements in roughly the right places.", w: "88%" },
  { n: "Pass 2", got: "Proportion", note: "Type scale, spacing, weight, color roles.", w: "55%" },
  { n: "Pass 3", got: "States", note: "Narrow viewport, dark theme, empty and loading.", w: "22%" },
  { n: "Pass 4+", got: "Churn", note: "It moves things sideways and calls it progress.", w: "20%" },
];

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Use case"
        title="Frontend & UI work"
        minutes={18}
        accent="mcp"
        tags={["Playwright MCP", "screenshots", "design references"]}
        lede={
          <>
            Every other job on this site has a check the agent can read: a test, an exit code, a
            stack trace. UI work has one too, and it is a picture. Hand the agent a way to see the
            thing it just built and the loop closes on its own. Skip that and you become the
            renderer, one screenshot at a time.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="the-job" title="The job" kicker="THE CHECK IS A PICTURE">
          <Prose>
            <p>
              A model writing CSS is working blind. It has a strong prior about what{" "}
              <code>gap-4</code> looks like and no way to find out whether this particular{" "}
              <code>gap-4</code>, inside this flex container, at 390 pixels wide, in dark mode,
              looks like the thing you asked for. So it does what anything does without feedback: it
              produces something plausible, declares it done, and waits for you to tell it what is
              wrong. You are the verification loop, and you are slow.
            </p>
            <p>
              The fix is the same one that makes{" "}
              <Link href="/use-cases/test-driven-development">TDD</Link> work, applied to pixels.
              Give it a target and a way to look at the result, and it can grade itself. The docs
              put this in their table of before-and-after prompts, and the after column is the whole
              recipe on this page:
            </p>
          </Prose>

          <Quote
            author="Claude Code docs"
            role="Best practices — verify UI changes visually"
            href="https://code.claude.com/docs/en/best-practices"
          >
            [paste screenshot] implement this design. take a screenshot of the result and compare it
            to the original. list differences and fix them
          </Quote>

          <Prose>
            <p>
              Three clauses, and every one of them is load-bearing.{" "}
              <em>Paste screenshot</em> supplies the target. <em>Take a screenshot of the result</em>{" "}
              supplies the observation. <em>List differences</em> forces the comparison to be
              enumerable rather than a vibe — the difference between &ldquo;close enough&rdquo; and
              six rows you can argue with. Drop any one and you are back to guessing.
            </p>
          </Prose>

          <Figure
            title="One pass of the visual loop"
            caption="The arrow that matters is the one going back. A single implement-and-look is not a loop; it is a screenshot. The target box is the one teams skip, and skipping it is why the output looks generic."
          >
            <div className="min-w-[680px] space-y-4">
              <div className="grid grid-cols-4 gap-3">
                {[
                  { k: "0", t: "Target", d: "A mock, a reference component, or written acceptance criteria. Checked in, not in someone's clipboard.", c: "var(--accent)" },
                  { k: "1", t: "Implement", d: "Code the change. Compose from the existing system.", c: "var(--c-mcp)" },
                  { k: "2", t: "Capture", d: "Screenshot the route at the viewports, themes and states that matter.", c: "var(--c-mcp)" },
                  { k: "3", t: "Compare", d: "Enumerate differences against the target. A list, with severities.", c: "var(--c-mcp)" },
                ].map((s) => (
                  <div key={s.k} className="rounded-lg border border-line bg-surface p-4">
                    <p className="font-mono text-[10.5px] uppercase tracking-[0.12em]" style={{ color: s.c }}>
                      {s.k} · {s.t}
                    </p>
                    <p className="mt-2 text-[12.5px] leading-snug text-muted">{s.d}</p>
                  </div>
                ))}
              </div>
              <p className="text-center font-mono text-[11px] text-faint">
                3 → 1, until the list is empty or you stop believing it
              </p>
              <div className="space-y-2 rounded-lg border border-line bg-surface p-4">
                {PASSES.map((p) => (
                  <div key={p.n} className="flex items-center gap-3">
                    <span className="w-[62px] shrink-0 font-mono text-[11px] text-faint">{p.n}</span>
                    <span className="w-[92px] shrink-0 text-[12.5px] font-medium text-fg">{p.got}</span>
                    <span className="h-2 shrink-0 rounded-full bg-mcp/70" style={{ width: p.w }} />
                    <span className="flex-1 text-[11.5px] leading-snug text-faint">{p.note}</span>
                  </div>
                ))}
              </div>
            </div>
          </Figure>

          <Prose>
            <p>
              Anthropic&rsquo;s original engineering write-up on Claude Code made the iteration
              count explicit: outputs improve markedly with iteration, and after two or three passes
              the result typically looks much better than the first version. That matches what
              people report in practice, and so does the other half nobody prints on the slide —{" "}
              <strong>the fourth pass is usually worse than the third</strong>. Once structure,
              proportion and states are right, further passes trade one arbitrary choice for another
              and burn tokens doing it. Budget three, inspect, and stop.
            </p>
          </Prose>

          <Callout variant="key" title="No target, no loop">
            <p>
              A screenshot loop with nothing to compare against does not converge on anything. It
              converges on the model&rsquo;s average of every dashboard on the internet: a centered
              card, a blue primary button, generous rounding, and absolutely no point of view. That
              output is fast, competent, and forgettable. If you cannot produce a mock, write five
              sentences of acceptance criteria — &ldquo;price is the largest thing on the card, the
              plan badge sits above the title, everything collapses to one column under 640px&rdquo;
              — and make the agent diff against those. Written criteria are a weaker target than an
              image. They are enormously better than none.
            </p>
          </Callout>
        </Section>

        <Section id="eyes" title="Three ways to give it eyes" kicker="PICK ONE, NOT ALL THREE">
          <Prose>
            <p>
              These are not competing products; they answer different questions. The first is
              &ldquo;here is what I want.&rdquo; The second is &ldquo;go look at what you
              built.&rdquo; The third is &ldquo;go look at what you built, while signed in as
              me,&rdquo; which is powerful and is also the one with a blast radius.
            </p>
          </Prose>

          <Table
            head={["Way in", "Setup", "What it can see", "Where it stops"]}
            rows={[
              [<>Paste or drag an image</>, <>None</>,
                <>One frame, frozen at the moment you pasted it. Mockups, a bug screenshot, a competitor&rsquo;s layout, a whiteboard photo.</>,
                <>It cannot re-check its own work. This is a target, not a loop.</>],
              [<>Playwright MCP</>, <>One line in <code>.mcp.json</code></>,
                <>A fresh browser it drives itself: navigate, resize, screenshot, plus the accessibility tree and the console.</>,
                <>Under <code>--isolated</code> it has no login state, so it will happily screenshot your login page and describe it as the dashboard.</>],
              [<>Claude in Chrome</>, <>Extension + <code>claude --chrome</code></>,
                <>Your actual browser, your actual sessions. Staging behind SSO, an admin panel, a real user&rsquo;s data.</>,
                <>Direct Anthropic plan only. Stays off when you authenticate with an API key or a <code>setup-token</code>, and is unavailable on Bedrock, Google Cloud&rsquo;s Agent Platform, Microsoft Foundry, or WSL.</>],
              [<>Figma MCP</>, <><code>claude mcp add --transport http figma https://mcp.figma.com/mcp</code></>,
                <>The design itself — frames, variables, Code Connect mappings — rather than a render of it.</>,
                <>Only pays off if design genuinely lives in Figma and the file is tidy. A messy file produces messy code, faster.</>],
            ]}
            caption="Anthropic's own Product Design team runs the second and fourth together: feed Figma files to Claude Code, then let it write the feature, run tests and iterate in a loop. That is the mature version of this page."
          />

          <Callout variant="warn" title="Pick one browser server, not two">
            <p>
              Playwright MCP and Chrome DevTools MCP overlap heavily, and installing both roughly
              doubles the browser tool surface while making tool selection measurably worse — Claude
              spends turns deciding which navigate tool to call. Same for running Playwright MCP
              alongside <code>--chrome</code>. Choose per workflow, not per curiosity. The{" "}
              <Link href="/building/mcp">MCP page</Link> has the full argument, including what
              browser tooling actually costs in context.
            </p>
          </Callout>
        </Section>

        <Section id="setup" title="The setup" kicker="FOUR FILES, TEN MINUTES">
          <FileTree
            nodes={[
              { name: ".mcp.json", accent: "mcp", note: "playwright, committed so the whole team gets it" },
              { name: ".claude/settings.json", note: "allow the read-shaped browser tools, ask for the rest" },
              { name: "CLAUDE.md", accent: "context", note: "the design-system rules — the highest-value file here" },
              { name: ".claude/commands/ui-check.md", accent: "command", note: "/ui-check <route> — the capture-and-diff pass" },
              { name: ".claude/agents/ui-verifier.md", accent: "agent", note: "same job, own context window" },
              { name: ".claude/design/", note: "checked-in targets: plan-card.png, empty-state.png" },
              { name: ".claude/screens/", note: "output — gitignore this" },
            ]}
            caption="Nothing here is a service you have to operate. The only long-running process is your dev server, which you were already running."
          />

          <CodeBlock
            lang="bash"
            code={SETUP}
            caption="claude mcp add writes config and exits — it never verifies that the server works. Step 2 is not optional; a placeholder that fails to connect looks identical to a working setup until the first screenshot."
          />

          <Prose>
            <p>
              Commit the project-scoped form so a new hire gets the same browser on their first
              clone. Note <code>--output-dir</code>: without it, screenshots land somewhere you did
              not choose and you will find them in a diff three weeks later.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={MCP_JSON}
            filename=".mcp.json"
            tone="good"
            label="Commit this"
            caption="--isolated keeps the browser profile in memory so sessions never leak between runs. --caps adds opt-in groups (vision, network, storage, testing, devtools, pdf) on top of the core tools; leave it off until you need one, since every group you enable is more tools competing for selection."
          />

          <Prose>
            <p>
              The moment your app needs a login, <code>--isolated</code> becomes the problem it was
              meant to solve. Do not give the agent credentials and ask it to type them. Sign in once
              yourself and hand it the cookies:
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={STORAGE_STATE}
            caption="Add .claude/auth.json to .gitignore before you run this. It is a session token in a file, and it will end up in a commit exactly once per team."
          />

          <SubHeading id="perms">Permissions: reading is cheap, clicking is not</SubHeading>
          <Prose>
            <p>
              Navigating, resizing and screenshotting are read-shaped: worst case you waste a few
              seconds. Clicking and typing change state — in your app, and in whatever else the
              browser can reach. Allow the first group so the loop does not stop four times a
              minute, and leave the second on <code>ask</code> until you have watched it work.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={PERMS}
            filename=".claude/settings.json"
            tone="good"
            caption="MCP allow rules are anchored: globs are only legal after a literal mcp__<server>__ prefix. mcp__playwright__browser_* would work; mcp__*__browser_take_screenshot is silently skipped and approves nothing. See Permissions for the full asymmetry."
          />

          <Callout variant="note" title="Plan mode already knows the difference">
            <p>
              With Chrome integration, read-only browser calls — reading the page, getting page
              text, finding an element, reading console messages or network requests, taking a
              screenshot — run in <Link href="/foundations/core-loop">plan mode</Link> without a
              prompt, while clicks, typing, navigation and tab management still ask. So{" "}
              <code>Shift+Tab</code> into plan mode is a legitimate way to let the agent go look at
              something before it is allowed to touch anything.
            </p>
          </Callout>
        </Section>

        <Section id="loop" title="The loop">
          <Steps>
            <Step n={1} title="Put the target somewhere durable">
              <p>
                Drag the mock into the prompt, or save it to{" "}
                <code>.claude/design/plan-card.png</code> and reference the path. Three ways to
                attach an image: drag and drop, <code>Ctrl+V</code> (on macOS <code>Cmd+V</code>{" "}
                also works in iTerm2), or just give the path —{" "}
                <code>Analyze this image: /path/to/mock.png</code>. Checking the target into the
                repo means the next person can re-run the comparison; a pasted image is gone the
                moment you <code>/clear</code>.
              </p>
            </Step>

            <Step n={2} title="Name the reference component in the same breath">
              <p>
                This is the single highest-leverage sentence in a front-end prompt, and it is the
                subject of the next section. Point at a real file that already does the thing
                correctly. &ldquo;Follow the pattern in <code>src/components/ui.tsx</code>&rdquo;
                beats any amount of &ldquo;match our design system.&rdquo;
              </p>
            </Step>

            <Step n={3} title="Implement — and let the build be the first gate">
              <p>
                Types and the build catch a whole class of failure before a browser is involved, and
                they cost seconds. Put the command in the prompt so it runs without being asked:{" "}
                <code>npx tsc --noEmit</code> while iterating, <code>npm run build</code> before
                claiming anything.
              </p>
            </Step>

            <Step n={4} title="Capture the states that break, not the one that works">
              <p>
                Left alone, it screenshots the desktop, light-mode, happy path — the one state you
                already know is fine. Name the matrix: two widths, two themes, and whichever of
                empty, loading, error and long-content actually exists. Four screenshots is the
                floor for anything with a theme toggle.
              </p>
            </Step>

            <Step n={5} title="Force an enumerated diff, and forbid the fix">
              <p>
                Ask for a table before any edits. &ldquo;Does it match?&rdquo; gets you{" "}
                <em>yes, looks good</em> roughly always. &ldquo;List every difference with a
                file:line and a severity&rdquo; gets you six rows, two of which you disagree with —
                which is the point, because now you are choosing instead of accepting.
              </p>
            </Step>

            <Step n={6} title="Pick, fix, re-shoot. Three passes.">
              <p>
                You choose which differences matter; it fixes only those. Re-capture and diff again.
                If pass three still produces blocking rows, the problem is the target or the
                approach, not the CSS — stop iterating and go re-read the component.
              </p>
            </Step>

            <Step n={7} title="Freeze it into something that runs without you">
              <p>
                The loop above is a session. A screenshot test, an axe run, or a Stop hook is a
                property of the repo. Convert the checks you ran manually into ones CI runs forever
                — otherwise the next change quietly undoes this one.
              </p>
            </Step>
          </Steps>

          <PromptBox label="The prompt that produces a diff instead of a compliment">
            <p>
              [Image #1] is the target for the plan card on /billing.
            </p>
            <p>
              src/components/ui.tsx is our component library — compose from it, and before adding
              anything new, tell me which existing components you rejected and why.
            </p>
            <p>
              implement it, run npx tsc --noEmit, then screenshot localhost:3000/billing at 1280x800
              and 390x844 in both themes.
            </p>
            <p>
              list every difference from the image as a table: element, expected, actual, file:line,
              and blocking vs polish. do not fix anything yet.
            </p>
          </PromptBox>

          <Callout variant="tip" title="Run the browser inside a subagent">
            <p>
              Screenshots are images and accessibility snapshots are long. A three-pass visual loop
              in your main thread can spend tens of thousands of tokens on pictures you will never
              refer to again, and{" "}
              <Link href="/foundations/context">a full context window degrades everything after it</Link>
              . A <Link href="/building/subagents">subagent</Link> burns its own window on the
              looking and hands back the table. The <code>ui-verifier</code> agent below exists
              almost entirely for this reason.
            </p>
          </Callout>

          <CodeBlock
            lang="markdown"
            code={UI_CHECK}
            filename=".claude/commands/ui-check.md"
            tone="good"
            label="/ui-check"
            caption="disable-model-invocation: true keeps Claude from deciding to spin up a browser on its own. $0 is the route, $1 the optional target path. Commands and skills have converged — .claude/skills/ui-check/SKILL.md would give you the same /ui-check."
          />

          <CodeBlock
            lang="markdown"
            code={AGENT}
            filename=".claude/agents/ui-verifier.md"
            tone="good"
            label="Reporter, not fixer"
            caption="Omitting Edit and Write is capability isolation, not manners: a verifier that can edit will eventually fix something quietly and report success. Only name and description are required in the frontmatter; tools, model and color are the ones worth setting here."
          />
        </Section>

        <Section id="worked" title="A worked example">
          <Prose>
            <p>
              A pricing card against a mock. Watch what the human does: nothing except decide which
              of six differences are real. Two of them get left alone on purpose.
            </p>
          </Prose>

          <Transcript
            title="claude — feat/billing-card"
            lines={[
              { kind: "user", text: "[Image #1] target for the plan card on /billing." },
              { kind: "user", text: "compose from src/components/ui.tsx. name what you rejected." },
              { kind: "user", text: "implement, tsc, then screenshot 1280x800 and 390x844, both themes." },
              { kind: "user", text: "list differences as a table. do not fix." },
              { kind: "tool", text: "Read(src/components/ui.tsx) — 552 lines" },
              { kind: "claude", text: "Using Card + StatGrid + Pill. Rejected Table (not tabular data)" },
              { kind: "claude", text: "and Callout (semantic weight is wrong). No new primitives." },
              { kind: "tool", text: "Edit(src/app/(docs)/billing/page.tsx)" },
              { kind: "cmd", text: "npx tsc --noEmit   →   0 errors" },
              { kind: "tool", text: "Task(ui-verifier) — running in background" },
              { kind: "tool", text: "browser_navigate → localhost:3000/billing" },
              { kind: "tool", text: "browser_resize 1280x800 · take_screenshot · toggle theme · take_screenshot" },
              { kind: "tool", text: "browser_resize 390x844 · take_screenshot · toggle theme · take_screenshot" },
              { kind: "note", text: "4 screenshots, 1 snapshot, ~19k tokens — all of it inside the subagent" },
              { kind: "claude", text: "Pass 1 — 6 differences" },
              { kind: "claude", text: "  price      32px tabular   24px semibold   page.tsx:41   blocking" },
              { kind: "claude", text: "  badge      above title    right of title  page.tsx:33   blocking" },
              { kind: "claude", text: "  cards@390  one column     3-up, clips     page.tsx:28   blocking" },
              { kind: "claude", text: "  border     visible dark   invisible dark  page.tsx:30   blocking" },
              { kind: "claude", text: "  grid gap   24px           16px            page.tsx:28   polish" },
              { kind: "claude", text: "  footer     accent link    muted link      page.tsx:52   polish" },
              { kind: "claude", text: "Console: 1 warning — missing key on the feature list map." },
              { kind: "user", text: "fix the four blocking rows and the key warning. leave the two polish rows." },
              { kind: "user", text: "then re-shoot and diff again." },
              { kind: "claude", text: "Pass 2 — 1 difference: price is 32px but not tabular;" },
              { kind: "claude", text: "  font-variant-numeric: tabular-nums missing. page.tsx:41" },
              { kind: "user", text: "fix it, re-shoot, then stop." },
              { kind: "claude", text: "Pass 3 — no differences at 1280x800 and 390x844, light and dark." },
            ]}
            caption="Pass 1 finds structure, pass 2 finds the detail that hid behind it, pass 3 confirms. There is no pass 4 because there is nothing left that a screenshot can tell you."
          />

          <Prose>
            <p>
              The interesting line is the second one in the transcript. Without it, this is what you
              get — and it type-checks, renders correctly, and passes review from anyone who is not
              looking for it:
            </p>
          </Prose>

          <CodeBlock lang="tsx" code={BAD_TSX} tone="bad" filename="src/components/StatCard.tsx" />

          <CodeBlock
            lang="tsx"
            code={GOOD_TSX}
            tone="good"
            filename="src/app/(docs)/billing/page.tsx"
            caption="The bad version is not ugly. That is exactly the problem: it looks right today, hardcodes gray-200 and a hex literal, and silently opts out of every future token change. Design-system rot arrives as a hundred of these, none of which was worth blocking a PR over."
          />
        </Section>

        <Section id="design-system" title="Making it reuse instead of invent" kicker="THE PART THAT ACTUALLY DECAYS">
          <Prose>
            <p>
              Left to itself, a model writes new components. It is not being lazy — it genuinely does
              not know your <code>Card</code> exists unless something puts it in front of it, and
              fresh markup is always the locally cheaper move. The cost is deferred onto somebody
              else, which is the definition of a thing you enforce rather than request. Two
              mechanisms, and you want both: a <strong>prompt pattern</strong> that names a real
              file, and a <strong>CLAUDE.md rule</strong> so you stop having to type it.
            </p>
          </Prose>

          <Table
            head={["What you say", "What you get"]}
            rows={[
              [<>&ldquo;Match our design system&rdquo;</>,
                <>A new component that matches the model&rsquo;s idea of a design system.</>],
              [<>&ldquo;Use our existing components&rdquo;</>,
                <>Two of them, plus a new one for the third thing, because it never looked.</>],
              [<>&ldquo;Read <code>src/components/ui.tsx</code>. Compose from it.&rdquo;</>,
                <>Composition, mostly — until it hits something the library does not cover.</>],
              [<>&ldquo;Read <code>src/components/ui.tsx</code>. Before adding anything new, list the
                existing components you rejected and why.&rdquo;</>,
                <>An inventory pass first. The rejection list is short, checkable, and usually
                contains one entry that makes you say &ldquo;no, use that one.&rdquo;</>],
            ]}
            caption="The last row is the docs' own 'reference existing patterns' advice with a receipt attached. Making it justify the new component out loud is what turns the instruction from advisory into observable."
          />

          <Prose>
            <p>
              Then move the rule into <Link href="/foundations/context">CLAUDE.md</Link> so it
              applies to every session including the ones you are not watching. Keep it short. A
              bloated memory file is one Claude starts ignoring, and the rule you care about is the
              one that gets lost.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={CLAUDE_MD}
            filename="CLAUDE.md"
            tone="good"
            label="The whole UI section"
            caption="This is the front-end section of this site's own CLAUDE.md, lightly trimmed. Four rules, every one of which exists because something went wrong without it. If you cannot point at the incident behind a rule, cut the rule."
          />

          <Callout variant="warn" title="CLAUDE.md is advisory. Hooks are not.">
            <p>
              A rule in <code>CLAUDE.md</code> is a strong suggestion competing with everything else
              in the context window, and on turn forty of a long session it loses. If a constraint
              genuinely must hold every time — no hex literals in components, no new files under{" "}
              <code>src/components/</code> without review — that is a{" "}
              <Link href="/building/hooks">PostToolUse hook</Link> that greps the edit and exits 2.
              Only exit code 2 blocks; exit 1 is treated as a non-blocking error and the edit
              stands, which is the single most common reason a &ldquo;working&rdquo; guard hook
              guards nothing.
            </p>
          </Callout>
        </Section>

        <Section id="limits" title="What this is not" kicker="THE HONEST PART">
          <SubHeading id="pixel-perfect">Pixel-perfect is not the job</SubHeading>
          <Prose>
            <p>
              The agent is comparing two renders by eye. It has no pixel diff, no overlay, no
              subpixel measurement — when it says &ldquo;8px tighter&rdquo; it is estimating, and it
              will estimate wrong in the direction of confidence. Push a visual loop toward exact
              matching and you get four passes of a number moving between 22 and 26 while it insists
              each one is correct. If you need byte-level equality, use the thing that does
              byte-level equality: Playwright&rsquo;s screenshot assertions diff images
              deterministically, fail in CI, and cannot be talked out of the result.
            </p>
          </Prose>

          <CodeBlock
            lang="typescript"
            code={SCREENSHOT_TEST}
            filename="e2e/billing.spec.ts"
            caption="Have the agent write these; do not have it be these. A committed baseline image plus a failing CI job is a regression gate. A model saying 'looks the same to me' is a mood."
          />

          <SubHeading id="a11y">Accessibility is not free, and it will not volunteer</SubHeading>
          <Prose>
            <p>
              A screenshot cannot show you that the toggle is a <code>div</code> with an{" "}
              <code>onClick</code>, that the heading order jumps h2 to h4, that the icon button has
              no accessible name, or that your muted text is 3.1:1 against the surface. The
              accessibility tree can — <code>browser_snapshot</code> returns roles, names and
              structure rather than pixels, which is exactly why the <code>ui-verifier</code> agent
              takes one. But it only looks if you tell it to. Ask, and you get a decent pass. Do not
              ask, and you get markup with the same accessibility profile as the average of its
              training data, which is not good. The deterministic version is a real audit, wired to
              the Stop hook so a turn cannot end on a violation:
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={A11Y_HOOK}
            filename=".claude/hooks/a11y-gate.sh"
            tone="good"
            caption="The stop_hook_active guard is mandatory: without it a hook that blocks can re-trigger itself until Claude Code force-ends the turn. Bailing out when curl fails matters just as much — a gate that fails closed on a missing dev server gets disabled within a week."
          />

          <CodeBlock lang="json" code={HOOK_JSON} filename=".claude/settings.json" />

          <Callout variant="danger" title="An agent driving your signed-in browser is an agent acting as you">
            <p>
              <code>claude --chrome</code> shares your browser&rsquo;s login state by design — that
              is the feature. It also means a mis-scoped instruction, or a page that contains text
              addressed to the model, can produce clicks in your admin console, your production
              dashboard, or your email, under your session, with your name in the audit log. Web
              pages are untrusted input: a &ldquo;helpful&rdquo; instruction embedded in a rendered
              comment thread is a prompt-injection vector, and the model reads it in the same
              context as your prompt.
            </p>
            <p>
              Concretely: keep destructive browser tools on <code>ask</code>, do not point it at
              production when a staging URL exists, do not run <code>bypassPermissions</code> with a
              browser attached, and manage site-level permissions in the Chrome extension rather
              than assuming the session scopes them for you. If a task needs a logged-in browser but
              not <em>your</em> logged-in browser, use Playwright with a scoped test account and{" "}
              <code>--storage-state</code>.
            </p>
          </Callout>

          <SubHeading id="behavior">A screenshot proves the render, not the behavior</SubHeading>
          <Prose>
            <p>
              Every capture in this page&rsquo;s loop is a still frame. Focus order, keyboard traps,
              scroll restoration, animation jank, a hover state that never appears on touch, a
              layout that only breaks after the font loads — none of that survives being turned into
              a PNG. The loop is genuinely excellent at layout, spacing, color and responsive
              breakage, and genuinely blind to interaction. Keep{" "}
              <Link href="/use-cases/code-review">a human reviewer</Link> on anything a user has to
              operate rather than look at.
            </p>
          </Prose>
        </Section>

        <Section id="humans" title="Where humans stay in the loop">
          <Prose>
            <p>
              The agent can converge on a target. It cannot tell you the target was wrong, and it
              has no opinion worth having about whether the thing is good. Those are the two jobs
              that stay yours.
            </p>
          </Prose>

          <Checklist
            title="Non-delegable"
            items={[
              <><strong>Setting the target.</strong> The mock, or the five sentences of criteria.
                Everything downstream is optimization against whatever you supplied, including the
                parts you supplied by accident.</>,
              <><strong>Choosing which differences matter.</strong> Pass 1 will list six. Three are
                real, two are taste, one is the mock being wrong. Only you can sort them.</>,
              <><strong>Looking at it yourself, once, in a real browser.</strong> Not the screenshots
                it took — the actual page. Fifteen seconds, and it catches the class of problem that
                only exists in motion.</>,
              <><strong>Keyboard and screen-reader checks on anything interactive.</strong> Tab
                through it. axe catches maybe a third of what matters; the rest needs a person and
                takes a minute.</>,
              <><strong>Approving new components.</strong> A PR that adds a file under{" "}
                <code>src/components/</code> is a design-system change, not a feature change, and
                belongs to whoever owns the system.</>,
              <><strong>Deciding when to stop.</strong> Three passes is a heuristic. If pass three
                still has blocking rows, the answer is a conversation about the approach, not a
                fourth pass.</>,
            ]}
          />
        </Section>

        <Section id="fails" title="How this fails">
          <Table
            head={["Failure", "What you see", "Fix"]}
            rows={[
              [<>No target</>,
                <>Competent, generic output. Centered card, blue button, no point of view.</>,
                <>Paste a mock, or write five sentences of acceptance criteria and diff against those.</>],
              [<>Screenshot with no diff</>,
                <>&ldquo;I took a screenshot and it looks correct.&rdquo;</>,
                <>Demand an enumerated table with file:line and severity, and forbid fixing in the same turn.</>],
              [<>It screenshots the login page</>,
                <>Confident description of a dashboard that is actually an auth wall.</>,
                <><code>--storage-state</code> with a saved session, or a test account. Not credentials in the prompt.</>],
              [<>Context blows up</>,
                <>Auto-compaction mid-task; it forgets the target it was matching.</>,
                <>Run the browser inside a subagent. Screenshots belong in a window you throw away.</>],
              [<>Pass four and onward</>,
                <>Numbers oscillating, each pass confidently better, output getting worse.</>,
                <>Stop at three. If it has not converged, the target or the approach is wrong.</>],
              [<>New component every feature</>,
                <><code>src/components/</code> grows a <code>StatCard</code>, a <code>MetricBox</code> and a <code>NumberPanel</code>.</>,
                <>Name the reference file in the prompt, put the rule in <code>CLAUDE.md</code>, and hook the hard constraint.</>],
              [<>Two browser servers</>,
                <>It picks the wrong navigate tool, or spends a turn deciding.</>,
                <>One browser integration per workflow. Toggle the other off in <code>/mcp</code>.</>],
              [<>Accessibility regressions</>,
                <>Div buttons, skipped headings, 3:1 text — none of it visible in any screenshot.</>,
                <>Ask for <code>browser_snapshot</code> in the loop; gate on <code>@axe-core/cli</code> in a Stop hook and in CI.</>],
            ]}
            caption="The first two rows account for most disappointing sessions. Both are prompt problems, and both are free to fix."
          />

          <Prose>
            <p>
              One honest note to close on. This loop is excellent at making a thing match a
              reference and mediocre at making a thing worth referencing. It will faithfully
              implement a bad layout, and it will tell you the bad layout matches — because it does.
              Taste is still the input, and no amount of screenshotting produces it. What you get
              back is the hour you used to spend nudging padding, which is a genuinely good trade
              and not the same as a design capability.
            </p>
          </Prose>
        </Section>
      </div>

      <Takeaways
        items={[
          <>Give it a target and a way to look at the result, and UI work gets the same self-closing
            loop tests give backend work. Without both halves, you are the renderer.</>,
          <>Force an <strong>enumerated diff</strong> — element, expected, actual, file:line,
            severity — and forbid fixing in the same turn. &ldquo;Does it match?&rdquo; always
            returns yes.</>,
          <>Budget three passes. Structure, then proportion, then states. Pass four moves things
            sideways and calls it progress.</>,
          <>Name a real reference component and make it list what it rejected. That one sentence
            prevents more design-system rot than any review checklist.</>,
          <>Run the browser in a <Link href="/building/subagents">subagent</Link>. Screenshots and
            accessibility snapshots are large, and they belong in a window you discard.</>,
          <>Pixel-perfect is a screenshot test, not an agent. Accessibility is an <code>axe</code>{" "}
            run in a Stop hook, not a hope. Neither is free, and both are cheap.</>,
        ]}
      />

      <Sources
        sources={[
          { title: "Claude Code docs — Best practices", href: "https://code.claude.com/docs/en/best-practices",
            note: "the verification table including 'verify UI changes visually', and the ways to provide rich content such as pasted images" },
          { title: "Claude Code docs — Common workflows", href: "https://code.claude.com/docs/en/common-workflows",
            note: "Work with images: drag and drop, Ctrl+V (Cmd+V in iTerm2 on macOS), or a file path, plus the design-mockup prompt examples" },
          { title: "Claude Code docs — Use Claude Code with Chrome", href: "https://code.claude.com/docs/en/chrome",
            note: "--chrome and /chrome, shared browser login state, plan-mode read-only browser calls, and the plan/provider/WSL restrictions" },
          { title: "Claude Code docs — MCP", href: "https://code.claude.com/docs/en/mcp",
            note: "claude mcp add syntax, project scope and .mcp.json, and the mcp__server__tool naming used in the permission rules" },
          { title: "Claude Code docs — Permissions", href: "https://code.claude.com/docs/en/permissions",
            note: "allow/ask/deny arrays and the rule that MCP allow globs must sit behind a literal server prefix" },
          { title: "Claude Code docs — Hooks", href: "https://code.claude.com/docs/en/hooks",
            note: "the Stop event, the stop_hook_active guard, decision: block, and exit code 2 as the only blocking exit code" },
          { title: "Claude Code docs — Subagents", href: "https://code.claude.com/docs/en/sub-agents",
            note: "frontmatter reference — name and description required, tools/model/color optional — and separate context windows for exploration" },
          { title: "Playwright MCP", href: "https://github.com/microsoft/playwright-mcp",
            note: "the install command, --isolated, --viewport-size, --output-dir, --storage-state, the --caps capability groups, and the browser_* tool names" },
          { title: "Figma MCP server — remote installation", href: "https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/",
            note: "the mcp.figma.com/mcp endpoint and the exact claude mcp add command" },
          { title: "@axe-core/cli", href: "https://github.com/dequelabs/axe-core-npm/blob/develop/packages/cli/README.md",
            note: "--tags, --exit (fail with code 1 when a rule fails), --stdout and --save" },
          { title: "Playwright — visual comparisons", href: "https://playwright.dev/docs/test-snapshots",
            note: "toHaveScreenshot and committed baselines — the deterministic answer to pixel matching" },
          { title: "Anthropic engineering — Claude Code best practices", href: "https://www.anthropic.com/engineering/claude-code-best-practices",
            note: "the original statement that outputs improve markedly with iteration and typically look much better after two or three passes" },
          { title: "How Anthropic teams use Claude Code", href: "https://claude.com/blog/how-anthropic-teams-use-claude-code",
            note: "Product Design feeding Figma files into autonomous loops that write, test and iterate" },
        ]}
      />

      <PageNav href="/use-cases/frontend-ui" />
    </>
  );
}
