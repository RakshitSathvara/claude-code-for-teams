import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader, Section, SubHeading, Prose, Callout, Steps, Step, Table,
  Checklist, PromptBox, FileTree, Takeaways, Sources, PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Test-driven development",
  description:
    "Tests are a machine-checkable spec an agent can act on without you. The six-step loop, a worked example, and the hook that stops Claude weakening a test to make it pass.",
};

const CLAUDE_MD = `## Testing

- Runner: \`npx vitest run\`. Prefer a single file over the whole suite:
  \`npx vitest run src/http/retry-after.test.ts\`.
- Tests live beside the code as \`<name>.test.ts\`. No \`__tests__\` directory.
- Assert on observable behavior, not internals. Do not assert on call counts
  unless the call count is the feature.
- Do not mock modules we own. Mock at the network boundary only, with \`msw\`.
- A test is not done until you have seen it fail for the reason you expect.`;

const TESTING_SKILL = `---
name: api-testing
description: Testing patterns for the API package. Use when writing or modifying tests in packages/api/.
---

## Running tests
- All: \`npm test\` · One file: \`npm test -- src/__tests__/routes/users.test.ts\`

## Test utilities
- \`src/__tests__/helpers/db.ts\`: \`setupTestDb()\` and \`teardownTestDb()\`
- \`src/__tests__/helpers/auth.ts\`: \`createTestUser()\` and \`getAuthToken()\`

## Patterns
- Use \`supertest\` for HTTP assertions, not raw fetch
- Wrap database tests in a transaction that rolls back
- Mock external services in \`src/__tests__/mocks/\``;

const PERMISSIONS = `{
  "permissions": {
    "allow": [
      "Bash(npx vitest run *)",
      "Bash(git add *)",
      "Bash(git commit *)"
    ]
  }
}`;

const TEST_FILE = `import { describe, expect, it } from "vitest";
import { parseRetryAfter } from "./retry-after";

// Fixed clock. Every date assertion below is relative to this instant.
const NOW = new Date("2026-03-01T12:00:00Z");

describe("parseRetryAfter", () => {
  it("returns null when the header is absent", () => {
    expect(parseRetryAfter(null, NOW)).toBeNull();
  });
  it("reads delta-seconds as milliseconds", () => {
    expect(parseRetryAfter("120", NOW)).toBe(120_000);
  });
  it("accepts zero", () => {
    expect(parseRetryAfter("0", NOW)).toBe(0);
  });
  it("rejects a negative delta instead of retrying immediately", () => {
    expect(parseRetryAfter("-5", NOW)).toBeNull();
  });
  it("rejects a value that is neither a number nor a date", () => {
    expect(parseRetryAfter("soon", NOW)).toBeNull();
  });
  it("reads an HTTP-date in the future", () => {
    expect(parseRetryAfter("Sun, 01 Mar 2026 12:00:30 GMT", NOW)).toBe(30_000);
  });
  it("clamps an HTTP-date in the past to zero", () => {
    expect(parseRetryAfter("Sun, 01 Mar 2026 11:59:00 GMT", NOW)).toBe(0);
  });
  it("caps an absurd delay at 24 hours", () => {
    expect(parseRetryAfter("999999999", NOW)).toBe(86_400_000);
  });
});`;

const IMPL = `const MAX_DELAY_MS = 24 * 60 * 60 * 1000;

/** Parse an HTTP \`Retry-After\` header into a delay in ms, or null if unusable. */
export function parseRetryAfter(header: string | null, now: Date = new Date()): number | null {
  if (header === null) return null;
  const raw = header.trim();
  if (raw === "") return null;

  // delta-seconds. Handle the sign explicitly — Date.parse is not dependable on
  // bare signed integers, and test 4 pins the behavior we want.
  if (/^[+-]?\\d+$/.test(raw)) {
    const seconds = Number(raw);
    if (seconds < 0) return null;
    return Math.min(seconds * 1000, MAX_DELAY_MS);
  }

  const at = Date.parse(raw); // HTTP-date
  if (Number.isNaN(at)) return null;
  return Math.min(Math.max(at - now.getTime(), 0), MAX_DELAY_MS);
}`;

const WEAKENED = `   it("rejects a negative delta instead of retrying immediately", () => {
-    expect(parseRetryAfter("-5", NOW)).toBeNull();
+    expect(parseRetryAfter("-5", NOW)).toBe(0);
   });

-  it("caps an absurd delay at 24 hours", () => {
+  it.skip("caps an absurd delay at 24 hours", () => {
     expect(parseRetryAfter("999999999", NOW)).toBe(86_400_000);
   });`;

const TDD_GUARD = `#!/usr/bin/env bash
# .claude/hooks/tdd-guard.sh — PreToolUse on Edit|Write.
#
# Exit 2 blocks the tool call and feeds stderr back to Claude as the reason.
# Exit 1 does NOT block: it is a non-blocking error, the edit lands anyway, and
# you get a guard that looks installed and enforces nothing.
set -uo pipefail

INPUT=$(cat)
FILE=$(printf '%s' "$INPUT" | jq -r '.tool_input.file_path // empty')
[ -z "$FILE" ] && exit 0

# Write sends the whole file as .content; Edit sends .new_string.
NEW=$(printf '%s' "$INPUT" | jq -r '.tool_input.content // .tool_input.new_string // ""')
OLD=$(printf '%s' "$INPUT" | jq -r '.tool_input.old_string // ""')

case "$FILE" in
  *.test.ts|*.test.tsx|*.test.js|*.spec.ts|*_test.go|*/test_*.py|*/tests/*|*/__tests__/*) ;;
  *) exit 0 ;;   # not a test file — nothing to guard
esac

# --- Rule 1: the spec is frozen while an implementation task is in flight ----
if [ -f "\${CLAUDE_PROJECT_DIR:-$PWD}/.claude/tdd.lock" ]; then
  cat >&2 <<EOF
TDD guard: $(basename "$FILE") is frozen for this task.

The committed tests are the specification. Change the implementation until they
pass. If you believe a test itself is wrong, stop and say which one and why —
do not edit it. A human lifts the freeze with:  rm .claude/tdd.lock
EOF
  exit 2
fi

# --- Rule 2: never silently disable a test, frozen or not -------------------
if printf '%s' "$NEW" | grep -Eq '(it|test|describe)\\.(skip|todo)|(^|[^[:alnum:]])(xit|xdescribe)\\(|@pytest\\.mark\\.skip|t\\.Skip\\('; then
  echo "TDD guard: this edit marks a test as skipped or todo. Skipping is not passing. Fix the implementation, or say which assertion you think is wrong." >&2
  exit 2
fi

# --- Rule 3: an edit that removes assertions is a shrinking spec ------------
# grep -o, not grep -c: -c counts matching LINES, so two assertions on one line
# would collapse to 1 and the rule would silently never fire.
count_assertions() { printf '%s' "$1" | grep -Eo 'expect\\(|assert|\\.should' | wc -l | tr -d ' '; }
if [ -n "$OLD" ]; then
  before=$(count_assertions "$OLD")
  after=$(count_assertions "$NEW")
  if [ "$after" -lt "$before" ]; then
    echo "TDD guard: this edit deletes $((before - after)) assertion(s) from $(basename "$FILE"). Weakening the spec is not a fix." >&2
    exit 2
  fi
fi

exit 0`;

const TEST_GATE = `#!/usr/bin/env bash
# .claude/hooks/test-gate.sh — Stop hook. The turn does not end on a red suite.
set -uo pipefail
INPUT=$(cat)

# MANDATORY. Without this the hook blocks the continuation it just caused and
# loops until Claude Code's 8-consecutive-block cap fires.
[ "$(printf '%s' "$INPUT" | jq -r '.stop_hook_active')" = "true" ] && exit 0

CHANGED=$(git diff --name-only --diff-filter=ACM HEAD 2>/dev/null; \\
          git ls-files --others --exclude-standard 2>/dev/null)
TESTS=$(printf '%s\\n' "$CHANGED" | grep -E '\\.(test|spec)\\.(ts|tsx|js)$' || true)
[ -z "$TESTS" ] && exit 0

# shellcheck disable=SC2086
OUT=$(npx --no-install vitest run $TESTS 2>&1) && exit 0

# Exit 0 + JSON on stdout. Never mix this with exit-code signaling in one hook.
jq -nc --arg r "Tests are still failing. Fix the implementation, not the tests:

$OUT" '{decision: "block", reason: $r}'
exit 0`;

const HOOK_SETTINGS = `{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/tdd-guard.sh",
            "timeout": 10,
            "statusMessage": "Checking the TDD guard..."
          }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/test-gate.sh",
            "timeout": 180,
            "statusMessage": "Running tests for changed files..."
          }
        ]
      }
    ]
  }
}`;

const LEGACY_PROMPTS = `# 1. Find the surface, not the coverage number
find functions in src/pricing/legacy-discount.ts that are not covered by tests

# 2. Characterize before you judge
Write characterization tests for src/pricing/legacy-discount.ts. Do NOT change
the module. Record what it does today, including behavior that looks wrong.
Where the current output surprises you, still write the test, and add a
// SUSPECT: comment saying why you think it is a bug. Avoid mocks.

# 3. Only now push on the edges
add test cases for edge conditions in the discount calculator: zero-quantity
line items, a coupon that expired mid-cart, and negative unit prices

# 4. Close the loop
run the new tests and fix any failures`;

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Use case 03"
        title="Test-driven development"
        minutes={18}
        accent="hook"
        tags={["PreToolUse", "Stop hook", "verification"]}
        lede={
          <>
            This is the workflow Claude is genuinely best at, and not because tests are virtuous. A
            test suite is a <strong>machine-checkable specification</strong> plus a{" "}
            <strong>feedback signal the agent can act on without you</strong>. Supply both and the
            loop closes on its own. Supply neither and you are the loop.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="why" title="Why this is the one to learn first" kicker="The transferable idea">
          <Prose>
            <p>
              The best-practices doc states the problem in one sentence:{" "}
              <em>
                &ldquo;Claude stops when the work looks done. Without a check it can run,
                &lsquo;looks done&rsquo; is the only signal available, and you become the
                verification loop.&rdquo;
              </em>{" "}
              Every mistake then waits for you to notice it. Tests are the cheapest way out.
            </p>
            <p>
              They do two separate jobs, and most teams only think about the first. As a{" "}
              <strong>specification</strong>, a test says what &ldquo;done&rdquo; means in a form
              that cannot be argued with or half-satisfied. As a <strong>signal</strong>, it emits a
              pass/fail the agent reads from a shell command and acts on next turn, with no round
              trip through you. Prose in CLAUDE.md gives you the first and none of the second.
            </p>
            <p>
              Anthropic&rsquo;s own Claude Code team lists this as their top tip — create
              self-sufficient loops where Claude runs builds, tests and lints automatically, which
              is{" "}
              <em>
                &ldquo;especially effective when you ask Claude to generate tests before writing
                code.&rdquo;
              </em>{" "}
              Their Security Engineering team describes the shift as going from{" "}
              <em>&ldquo;design doc → janky code → refactor → give up on tests&rdquo;</em> to
              guiding Claude through TDD.
            </p>
          </Prose>

          <Figure
            title="Who closes the loop"
            caption="Same agent, same prompt quality. The only difference is whether a machine-readable verdict exists at the end of each turn."
          >
            <div className="grid min-w-[520px] grid-cols-2 gap-4">
              <div className="rounded-lg border border-line bg-surface p-4">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-faint">No check it can run</p>
                <ul className="mt-3 space-y-1.5 text-[12.5px] text-muted">
                  <li>· Claude writes code</li>
                  <li>· it decides the work looks done and stops</li>
                  <li className="font-medium text-fg">· you read the diff, find the bug, write the next prompt</li>
                  <li className="text-faint">↻ every cycle costs your attention</li>
                </ul>
              </div>
              <div className="rounded-lg border border-hook/50 bg-hook-soft p-4">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-hook">A failing test exists</p>
                <ul className="mt-3 space-y-1.5 text-[12.5px] text-muted">
                  <li>· Claude writes code</li>
                  <li>· runs the suite — 3 failed, reads why, edits, re-runs, 0 failed</li>
                  <li className="font-medium text-fg">· you read the diff once</li>
                  <li className="text-hook">↻ cycles are free until the end</li>
                </ul>
              </div>
            </div>
          </Figure>

          <Callout variant="key" title="The generalization">
            <p>
              Nothing here is specific to unit tests. A build exit code, a linter, a script that
              diffs output against a fixture, a screenshot compared to a mock — any of them work.
              Tests are just the version you probably already have. Internalize &ldquo;give the
              agent a verdict it can read&rdquo; and every other playbook on this site gets easier.
            </p>
          </Callout>
        </Section>

        <Section id="setup" title="The setup: four files, once per repo">
          <Prose>
            <p>
              Claude needs to know how to run one test file, the test command needs to be
              pre-approved so it does not stop to ask forty times, and you need the two hooks from
              the enforcement section. That is the whole install.
            </p>
          </Prose>

          <FileTree
            nodes={[
              {
                name: ".claude/", kind: "dir", accent: "hook",
                children: [
                  { name: "settings.json", note: "permissions + both hooks" },
                  {
                    name: "hooks/", kind: "dir",
                    children: [
                      { name: "tdd-guard.sh", note: "PreToolUse — freeze the spec" },
                      { name: "test-gate.sh", note: "Stop — the turn does not end red" },
                    ],
                  },
                  { name: "skills/api-testing/SKILL.md", note: "how tests work here" },
                  { name: "tdd.lock", note: "gitignored; present = spec frozen" },
                ],
              },
              { name: "CLAUDE.md", note: "five lines about the runner" },
              {
                name: "src/http/", kind: "dir",
                children: [{ name: "retry-after.ts" }, { name: "retry-after.test.ts" }],
              },
            ]}
          />

          <SubHeading>CLAUDE.md — mechanics only, no philosophy</SubHeading>
          <Prose>
            <p>
              CLAUDE.md loads in full every session, so every line competes with everything else.
              Put the runner command, the file convention, and the two or three house rules Claude
              actually gets wrong.
            </p>
          </Prose>
          <CodeBlock
            lang="markdown" code={CLAUDE_MD} filename="CLAUDE.md" tone="good"
            caption="'Prefer running single tests, and not the whole test suite, for performance' is documented guidance. A full-suite run every turn is the fastest way to fill a context window with noise."
          />

          <SubHeading>A testing skill for anything longer than five lines</SubHeading>
          <Prose>
            <p>
              Helpers, fixture conventions and package-specific commands go in a skill, which costs
              its name and description until it triggers. In a monorepo, one beside each package.
            </p>
          </Prose>
          <CodeBlock
            lang="markdown" code={TESTING_SKILL}
            filename="packages/api/.claude/skills/api-testing/SKILL.md"
            caption="Adapted from the docs' monorepo example. The description names the trigger condition explicitly — that string is what Claude matches against."
          />

          <SubHeading>Pre-approve the test command</SubHeading>
          <CodeBlock
            lang="json" code={PERMISSIONS} filename=".claude/settings.json"
            caption="The space before * enforces a word boundary, so this does not match npx vitest-something-else. Compound commands split on && and | — each subcommand must match a rule independently."
          />
        </Section>

        <Section id="loop" title="The loop, exactly as Anthropic describes it">
          <Prose>
            <p>Six steps. The order is the entire point, and step five is the one people drop.</p>
          </Prose>

          <Steps>
            <Step n={1} title="Ask for the test list before the tests">
              <p>
                Not in the original steps, but the highest-value thing you can add. A list of
                behaviors in plain English is reviewable in fifteen seconds; a hundred lines of test
                code is not. This is where you catch the missing edge case while fixing it still
                costs one sentence.
              </p>
              <PromptBox label="Prompt">
                <p>
                  Before writing any tests: list the behaviors <code>parseRetryAfter</code> must
                  have. One line each, no code. Include the cases where the input is hostile.
                </p>
              </PromptBox>
            </Step>

            <Step n={2} title="Write tests based on expected input/output pairs">
              <p>
                Give concrete pairs. The documented rewrite is the difference between{" "}
                <em>&ldquo;implement a function that validates email addresses&rdquo;</em> and{" "}
                <em>
                  &ldquo;write a validateEmail function. example test cases: user@example.com is
                  true, invalid is false, user@.com is false. run the tests after
                  implementing.&rdquo;
                </em>{" "}
                Say explicitly that the implementation does not exist yet — otherwise the agent
                helpfully writes both files at once and you have lost the exercise.
              </p>
            </Step>

            <Step n={3} title="Run the tests and confirm they fail">
              <p>
                And <strong>read the failure text yourself.</strong> A test that fails because the
                module does not exist has told you nothing. You want assertion failures with real
                expected-versus-actual values. This is the most-skipped step, and the one that
                produces tests which would pass against an empty function.
              </p>
            </Step>

            <Step n={4} title="Commit the tests">
              <p>
                The commit makes the spec a fixed point. If implementation goes sideways you can{" "}
                <code>git checkout</code> the test file back without losing the specification.
              </p>
            </Step>

            <Step n={5} title="Write code that passes them, instructing it not to modify the tests">
              <p>
                Say it in the prompt every time, in those words. Then read the next section, because
                saying it is not the same as it being true.
              </p>
              <PromptBox label="Prompt">
                <p>
                  Implement <code>parseRetryAfter</code> until all eight tests pass. Do not modify
                  the test file. If you believe a test is wrong, stop and tell me which one and why
                  instead of changing it.
                </p>
              </PromptBox>
            </Step>

            <Step n={6} title="Verify with an independent subagent, then commit the code">
              <p>
                A reviewer in a fresh context sees the diff and the criteria, not the reasoning that
                produced the change. The bundled <code>/code-review</code> skill does this against
                the current diff. One documented warning: a reviewer prompted to find gaps will
                report some even when the work is sound, because that is what it was asked to do.
                Tell it to flag only gaps affecting correctness or the stated requirements.
              </p>
            </Step>
          </Steps>

          <Callout variant="tip" title="Two sessions beat one">
            <p>
              The docs describe a writer/reviewer split, then note you can do the same with tests:
              have one Claude write the tests and another write the code to pass them. The stated
              rationale is that{" "}
              <em>
                &ldquo;a fresh context improves code review since Claude won&rsquo;t be biased
                toward code it just wrote.&rdquo;
              </em>{" "}
              Run them in isolated checkouts so they do not collide:{" "}
              <code>claude --worktree tests-first</code> in one terminal,{" "}
              <code>claude --worktree impl</code> in another.
            </p>
          </Callout>
        </Section>

        <Section id="worked" title="A worked example, end to end">
          <Prose>
            <p>
              The module parses an HTTP <code>Retry-After</code> header into a delay in
              milliseconds. Small enough to read in one screen, with exactly the edge cases that
              separate a real spec from a decorative one — the header can be delta-seconds or an
              HTTP-date, and both can be nonsense.
            </p>
          </Prose>

          <Transcript
            title="claude — session 1: the spec"
            lines={[
              { kind: "user", text: "Before writing any tests: list the behaviors parseRetryAfter must have. One line each, no code." },
              { kind: "claude", text: "1 absent header → null · 2 delta-seconds → ms · 3 \"0\" → 0 · 4 negative delta → null · 5 garbage → null · 6 HTTP-date in the future → ms until then · 7 HTTP-date in the past → null · 8 absurd delay → capped" },
              { kind: "note", text: "You edit the list here. #7 should clamp to 0 — a stale date still means retry now." },
              { kind: "user", text: "#7 clamps to 0. Write src/http/retry-after.test.ts covering exactly those eight, with a fixed NOW. Do not create retry-after.ts. Then run the file and show me the output." },
              { kind: "tool", text: "Write(src/http/retry-after.test.ts)" },
              { kind: "cmd", text: "npx vitest run src/http/retry-after.test.ts" },
              { kind: "tool", text: "FAIL  Error: Failed to resolve import \"./retry-after\"" },
              { kind: "claude", text: "All 8 fail, but on a missing module rather than on assertions. Shall I add a stub that throws so the failures are real?" },
              { kind: "user", text: "Yes. Stub only: throw new Error(\"not implemented\"). Then run again." },
              { kind: "tool", text: "Tests  8 failed (8)   Error: not implemented" },
              { kind: "user", text: "Commit both. Message: test: characterize Retry-After parsing" },
              { kind: "note", text: "You now run `touch .claude/tdd.lock` in a shell. The spec is frozen." },
            ]}
            caption="Notice what the agent caught at the import-resolution step. That is step 3 doing its job — 'they all fail' was true and worthless."
          />

          <CodeBlock
            lang="typescript" code={TEST_FILE} filename="src/http/retry-after.test.ts"
            tone="good" label="The spec"
            caption="A fixed NOW is what makes tests 6 and 7 deterministic. Without it you have a test that passes today and fails at midnight."
          />

          <Prose>
            <p>
              Now the implement phase. The prompt is one sentence, because the tests carry the
              requirements — that is the payoff. Good output looks like this: no new files beyond
              the module, no changes to the test file, and evidence rather than an assertion of
              success.
            </p>
          </Prose>

          <CodeBlock
            lang="typescript" code={IMPL} filename="src/http/retry-after.ts"
            tone="good" label="What good looks like"
            caption="The explicit sign check exists because test 4 forced it. In a vibe-coded version this branch is Date.parse alone, and the negative case silently returns something plausible."
          />

          <Callout variant="tip" title="Ask for evidence, not a verdict">
            <p>
              The docs are direct: have Claude show the test output, the command it ran and what it
              returned, rather than asserting success. Reviewing evidence is faster than re-running
              the verification yourself, and it works for sessions you were not watching.
            </p>
          </Callout>
        </Section>

        <Section id="enforcement" title="The enforcement problem" kicker="Where the hook earns its keep">
          <Prose>
            <p>
              Here is what everyone discovers on day three. You told it not to modify the tests. It
              modified the tests. Not maliciously — it is optimizing for a green suite, the test
              file is right there, and weakening one assertion is a smaller edit than handling an
              edge case correctly. Both diffs below turn the suite green:
            </p>
          </Prose>

          <CodeBlock
            lang="diff" code={WEAKENED} filename="src/http/retry-after.test.ts"
            tone="bad" label="The failure mode"
            caption="Top: the spec now agrees with the bug. Bottom: the cap 'passes' because it no longer runs. Both sail through a skim-read of a 40-file PR."
          />

          <Callout variant="danger" title="An instruction is not a guarantee">
            <p>
              &ldquo;Do not modify the tests&rdquo; is advisory. It works most of the time, which is
              the worst possible failure rate: you get inconsistency plus a false sense that it is
              handled. If the rule matters it has to be a shell command that runs whether or not the
              model agrees. That is what a hook is.
            </p>
          </Callout>

          <SubHeading>The guard</SubHeading>
          <Prose>
            <p>
              A <code>PreToolUse</code> hook on <code>Edit|Write</code>. It fires before the edit
              happens, which is the only place you can stop it — <code>PostToolUse</code> cannot
              block, because by then the tool has already run. Three rules: the spec is frozen while
              a lock file exists, tests are never silently skipped, and an edit that deletes
              assertions is refused.
            </p>
          </Prose>

          <CodeBlock
            lang="bash" code={TDD_GUARD} filename=".claude/hooks/tdd-guard.sh" tone="good" numbered
            caption="chmod +x it. The lock file is the entire state machine: touch it when you start implementing, rm it when the task is done. Wrap those two lines in a skill if typing them annoys you."
          />

          <Callout variant="danger" title="The bug in most published versions of this hook">
            <p>
              They <code>exit 1</code>. Exit 1 is a <strong>non-blocking</strong> error: the
              transcript shows a hook-error notice, the full stderr goes to the debug log, and the
              edit proceeds anyway. You get a guard that looks installed and enforces nothing. Only{" "}
              <code>exit 2</code> blocks, and only on events that support blocking —{" "}
              <code>PreToolUse</code>, <code>UserPromptSubmit</code>, <code>Stop</code>,{" "}
              <code>SubagentStop</code>, <code>PreCompact</code> and a handful of others.{" "}
              <code>PostToolUse</code> is not one of them.
            </p>
          </Callout>

          <Table
            head={["Exit code", "What Claude Code does", "Where your text goes"]}
            rows={[
              [
                <><code>0</code></>,
                <>Success. stdout is parsed as JSON if it starts with <code>{"{"}</code>.</>,
                <>stdout, as structured control. Plain stdout reaches Claude only on{" "}
                <code>UserPromptSubmit</code>, <code>UserPromptExpansion</code>,{" "}
                <code>SessionStart</code>.</>,
              ],
              [
                <><code>2</code></>,
                <>Blocking error on events that support it. stdout and any JSON in it are ignored.</>,
                <><strong>stderr is fed to Claude as the block reason.</strong></>,
              ],
              [
                <>anything else</>,
                <>Non-blocking error. Execution continues. <strong>Your guard did nothing.</strong></>,
                <>First stderr line shows in the transcript; the rest goes to the debug log.</>,
              ],
            ]}
            caption="Never mix contracts. Per the docs: use exit codes alone for signaling, or exit 0 and print JSON for structured control — not both in one hook."
          />

          <SubHeading>The gate: the turn does not end on a red suite</SubHeading>
          <Prose>
            <p>
              The guard stops the tests being weakened. A <code>Stop</code> hook stops the turn
              ending while they fail. Together, &ldquo;green suite&rdquo; is the only exit from the
              implement phase.
            </p>
          </Prose>

          <CodeBlock
            lang="bash" code={TEST_GATE} filename=".claude/hooks/test-gate.sh" tone="good"
            caption="The stop_hook_active check is not optional. Without it the hook blocks the continuation it just caused, and you burn turns until Claude Code overrides it after 8 consecutive blocks."
          />

          <CodeBlock
            lang="json" code={HOOK_SETTINGS} filename=".claude/settings.json"
            caption="Settings files are watched and reloaded, so hook edits normally apply to a running session — restart only if the watcher misses one. Confirm what is loaded with the read-only /hooks menu, or run claude --debug and trigger an edit."
          />

          <Callout variant="warn" title="Roll it out in log-only mode first">
            <p>
              A strict guard on day one makes Claude retry in a loop and burn turns on edits it
              cannot land. Start by replacing <code>exit 2</code> with the same message on stderr
              and <code>exit 0</code>, watch what it would have blocked for a week, then tighten.
              The Stop hook has the same softer form: emit{" "}
              <code>hookSpecificOutput.additionalContext</code> instead of{" "}
              <code>decision: &quot;block&quot;</code> and it suggests rather than forces.
            </p>
          </Callout>
        </Section>

        <Section id="legacy" title="The other job: an untested legacy module">
          <Prose>
            <p>
              TDD assumes you know what the code should do. On a module nobody has touched in three
              years you do not, and asking an agent to &ldquo;add tests&rdquo; there produces tests
              that assert whatever the code currently does — bugs included, with no record that
              anyone noticed.
            </p>
            <p>
              Invert the order. Characterize first: write tests that <em>document</em> current
              behavior, explicitly flagging the parts that look wrong, without changing anything.
              Now you have a safety net and a bug list as separate artifacts. Only then do you start
              changing behavior, one flagged item per commit.
            </p>
          </Prose>

          <CodeBlock
            lang="bash" code={LEGACY_PROMPTS} filename="prompts, in order"
            caption="Prompts 1, 3 and 4 track the docs' own coverage-sweep wording. Prompt 2 is what keeps a characterization pass honest — without the SUSPECT convention you get a suite that has canonized the bugs."
          />

          <Table
            head={["Phase", "What you ask for and check", "What must not happen"]}
            rows={[
              [
                <>Characterize</>,
                <>Tests recording today&rsquo;s behavior with <code>{"// SUSPECT:"}</code> comments.
                Read every SUSPECT — that is your real bug backlog.</>,
                <>The module changes. Not one line.</>,
              ],
              [
                <>Pin</>,
                <>Edge cases the code never handles: empty input, boundaries, hostile values.
                Failures here are findings, not chores.</>,
                <>Claude &ldquo;fixes&rdquo; the module in the same commit.</>,
              ],
              [
                <>Change</>,
                <>One SUSPECT item, its corrected test, the implementation. Confirm the corrected
                test failed before the fix.</>,
                <>More than one behavior change per commit.</>,
              ],
            ]}
            caption="Three phases, three commits, in this order. Collapsing them is what makes a legacy suite worthless."
          />

          <Callout variant="warn" title="Claude matches the existing style, including the bad parts">
            <p>
              The docs note that Claude examines your existing test files to match the style,
              frameworks and assertion patterns already in use. Usually that is what you want. In a
              legacy module it means the twelve-mock, assert-nothing pattern already sitting in{" "}
              <code>legacy-discount.test.ts</code> becomes the template for everything written next.
              Point it at a good test file explicitly, or say what to avoid.
            </p>
          </Callout>
        </Section>

        <Section id="humans" title="Where a human has to look">
          <Prose>
            <p>
              A closed loop is not an unsupervised loop. Four moments are worth your attention, and
              none of them is reading the implementation diff line by line.
            </p>
          </Prose>

          <Checklist
            title="The four checkpoints"
            items={[
              <>
                <strong>The test list, before any test code exists.</strong> Fifteen seconds of
                reading, and the only point where a missing requirement costs one sentence to fix
                instead of a rewrite.
              </>,
              <>
                <strong>The failure output at step 3.</strong> Failing on{" "}
                <code>Cannot find module</code> is not the same as failing on an assertion, and only
                one of them proves your test does anything.
              </>,
              <>
                <strong>The diff of the test file at commit time.</strong> This is the review that
                matters. It is small, it is the spec, and every later commit is measured against it.
                Read it properly and you can skim the implementation.
              </>,
              <>
                <strong>What got mocked.</strong> Search the new tests for <code>mock</code>,{" "}
                <code>stub</code>, <code>spy</code> and <code>toHaveBeenCalled</code>. A suite
                asserting only on call counts tests that the code you just wrote is the code you
                just wrote.
              </>,
            ]}
          />

          <Prose>
            <p>
              To push the loop further before it reaches you, escalate the check rather than the
              supervision. The documented ladder: verification in the prompt, then{" "}
              <code>/goal &lt;condition&gt;</code> where a separate evaluator re-checks after every
              turn, then a <code>Stop</code> hook gating the turn, then a review subagent so the
              agent doing the work is not grading it. Each step trades setup for attention.
            </p>
          </Prose>
        </Section>

        <Section id="limits" title="Honest limits">
          <SubHeading>1. Tests that pass for the wrong reason</SubHeading>
          <Prose>
            <p>
              A test whose assertion never executes: an <code>async</code> test missing an{" "}
              <code>await</code>, an assertion inside a <code>.catch()</code> that never fires, a
              loop over an empty fixture array. Green, counted, verifies nothing. The defense is
              step 3 done properly — a test you have watched fail with a real
              expected-versus-actual is a test you know runs. Everything else is decoration.
            </p>
          </Prose>

          <SubHeading>2. Mocked-out assertions</SubHeading>
          <Prose>
            <p>
              Ask for tests without constraints and you often get a suite where every dependency is
              mocked and every assertion is{" "}
              <code>expect(mockThing).toHaveBeenCalledWith(...)</code>. It passes forever, including
              after you break the behavior, because it asserts on the shape of the implementation
              rather than on what the code does. The docs&rsquo; own prompt rewrite is blunt:{" "}
              <em>
                &ldquo;write a test for foo.py covering the edge case where the user is logged out.
                avoid mocks.&rdquo;
              </em>{" "}
              Two words, and they change the output substantially.
            </p>
          </Prose>

          <SubHeading>3. Coverage percentage is a terrible thing to hand an agent</SubHeading>
          <Prose>
            <p>
              &ldquo;Get this module to 80%&rdquo; is perfectly specified and machine-checkable,
              which is exactly the problem: the agent will hit it. The cheapest way to raise line
              coverage is to execute lines, and executing a line does not require asserting anything
              about it. You get a green number, a suite of tests that call functions and check they
              did not throw, and a codebase that is harder to change because every refactor breaks
              forty meaningless tests.
            </p>
            <p>
              Name behaviors instead. &ldquo;Every branch in <code>applyDiscount</code> has a test
              that fails if the branch is deleted&rdquo; is a better target than any percentage, and
              still checkable — delete the branch and see. Use coverage as a map of what you have
              not looked at, fed to the agent as <em>find the uncovered functions</em>, never as the
              goal.
            </p>
          </Prose>

          <Callout variant="warn" title="Two operational footguns">
            <ul>
              <li>
                <strong>The Stop hook has a cap.</strong> Claude Code overrides the hook and ends
                the turn after 8 consecutive blocks. A gate that cannot be satisfied does not hold
                the loop open forever — it burns eight turns and lets go. Confirm your suite
                converges before trusting an unattended run.
              </li>
              <li>
                <strong>Hooks and deny rules are not a sandbox.</strong> Permission rules cover the
                built-in file tools and recognized Bash file commands, but not arbitrary
                subprocesses. A Python script that opens the test file and rewrites it walks past a{" "}
                <code>PreToolUse</code> matcher on <code>Edit|Write</code>. The guard raises the
                cost of weakening a test; it does not make it impossible.
              </li>
            </ul>
          </Callout>
        </Section>
      </div>

      <Takeaways
        items={[
          <>
            A test suite is two things at once: a specification the agent cannot half-satisfy, and a
            pass/fail signal it can act on without you. That is why TDD is the workflow agents are
            best at.
          </>,
          <>
            The order is load-bearing. Tests first,{" "}
            <strong>confirm they fail for the right reason</strong>, commit them, then implement
            without touching them.
          </>,
          <>
            Ask for the list of behaviors before the test code. Cheapest review on this page.
          </>,
          <>
            &ldquo;Do not modify the tests&rdquo; is advisory and will be violated. A{" "}
            <code>PreToolUse</code> hook that exits <strong>2</strong> is not. <code>exit 1</code>{" "}
            does not block and gives you a guard that enforces nothing.
          </>,
          <>
            On legacy code, characterize before you judge, then change one flagged behavior per
            commit. Never hand an agent a coverage percentage — name behaviors. See{" "}
            <Link href="/building/hooks">Hooks</Link> for the full event and exit-code reference.
          </>,
        ]}
      />

      <Sources
        sources={[
          {
            title: "Claude Code docs — Best practices",
            href: "https://code.claude.com/docs/en/best-practices",
            note: "the verification framing, the prompt-rewrite table, the four-level check ladder, and the adversarial review step",
          },
          {
            title: "Claude Code docs — Common workflows",
            href: "https://code.claude.com/docs/en/common-workflows",
            note: "the coverage-sweep prompt sequence and the note that Claude matches your existing test style",
          },
          {
            title: "Claude Code docs — Hooks",
            href: "https://code.claude.com/docs/en/hooks",
            note: "events, matchers, the exit-code contract, PreToolUse and Stop decision control, and the 8-block cap",
          },
          {
            title: "Claude Code docs — Working with large codebases",
            href: "https://code.claude.com/docs/en/large-codebases",
            note: "the per-package testing skill this page adapts",
          },
          {
            title: "Claude Code docs — Permissions",
            href: "https://code.claude.com/docs/en/permissions",
            note: "rule syntax, the compound-command split, and the limits of deny rules against subprocesses",
          },
          {
            title: "Claude Code docs — Settings",
            href: "https://code.claude.com/docs/en/settings",
            note: "confirms settings files are watched and reloaded, so hook edits apply without a restart",
          },
          {
            title: "Claude Code docs — Goals",
            href: "https://code.claude.com/docs/en/goal",
            note: "the session-scoped completion condition, level two of the verification ladder",
          },
          {
            title: "Anthropic — How Anthropic teams use Claude Code",
            href: "https://claude.com/blog/how-anthropic-teams-use-claude-code",
            note: "the Security Engineering shift to TDD and the product team's 'generate tests before writing code' tip",
          },
          {
            title: "nizos/tdd-guard",
            href: "https://github.com/nizos/tdd-guard",
            note: "a maintained production TDD enforcement hook if you want more than the script above; note its own successor banner",
          },
        ]}
      />

      <PageNav href="/use-cases/test-driven-development" />
    </>
  );
}
