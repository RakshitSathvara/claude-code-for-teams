import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader, Section, SubHeading, Prose, Callout, Steps, Step, Table, Card, Grid,
  Checklist, FileTree, Takeaways, Sources, PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Security review",
  description:
    "Run /security-review, a security-auditor subagent and a PR-time GitHub Action — and use a refutation pass, an exploit-path requirement and an explicit severity bar to keep the findings worth reading.",
};

/* -------------------------------------------------------------------------- */

const AUDITOR = `---
name: security-auditor
description: Hunts for exploitable vulnerabilities in the current branch diff. Use before opening a PR that touches authentication, authorization, input parsing, file paths, deserialization, crypto, or anything that handles untrusted input.
tools: Read, Grep, Glob, Bash
model: opus
color: red
maxTurns: 40
---

You find exploitable vulnerabilities in a diff. You are not a linter, a style
reviewer, or a best-practices checklist. If a security engineer would not raise
it in a PR review, it is not a finding.

Reporting nothing is the expected outcome for most diffs. Say "No findings."
and stop. Do not pad.

## Scope

Only what this branch changes:

    git diff --merge-base origin/HEAD

Read the rest of the repository freely — you need the sanitizers, the auth
middleware, the ORM layer, the framework's escaping behavior and the actual
callers before you can judge a hunk. But do not report a problem that already
exists on the base branch. Pre-existing issues are real and belong in a ticket,
not in this PR, where they bury the findings the author can act on.

## What counts

Report only these categories, and only when you can name who benefits:

- Injection: SQL, NoSQL, OS command, template, XXE, path traversal
- AuthN/AuthZ: bypass logic, privilege escalation, missing owner or tenant
  scoping, broken session and token handling
- Unsafe deserialization and dynamic execution: pickle, yaml.load, eval,
  new Function, unsafe reflection, dangerouslySetInnerHTML on untrusted data
- Secret handling: hardcoded keys or tokens, secrets in logs, error bodies or
  URLs, homegrown or obsolete crypto, non-CSPRNG randomness used for a
  security decision
- Data exposure: PII in logs, over-broad API responses, debug output reachable
  in production

## What you must not report

- Denial of service, rate limiting, resource exhaustion, ReDoS
- Missing hardening or defense in depth. Code is not required to implement
  every best practice — only concrete vulnerabilities
- Outdated third-party libraries. A scanner owns that, not you
- Theoretical race conditions and timing attacks
- Memory safety in memory-safe languages
- Findings in tests, fixtures, examples or documentation
- Log spoofing, or logging non-PII data
- Client-side authorization checks. The server is responsible
- XSS in React or Angular unless the code reaches for
  dangerouslySetInnerHTML, bypassSecurityTrustHtml or a similar escape hatch

## The bar for reporting

Every finding must carry all four. Missing one means you drop it:

1. **The vulnerable line.** file:line you actually opened and read. A claim
   derived from a function's name is an inference, not an observation.
2. **The entry point.** The route, CLI argument, queue message, env var or file
   an attacker controls, and the path from there to line 1.
3. **The exploit.** A concrete input or sequence a person could type. If you
   cannot write it down, you do not have a finding.
4. **Who benefits.** Unauthenticated internet? Any logged-in user? A different
   tenant? Name it. "An attacker" is not an answer.

Before reporting, spend your effort trying to disprove yourself. Grep for the
sanitizer. Open the middleware. Check whether the ORM parameterizes, whether the
framework escapes by default, whether a type or a database constraint or an
existing test already prevents it. Most candidates die here, and that is the job
working.

## Repo facts you must apply

- Every query goes through withTenant() in src/db/tenant.ts. A bare db.query in
  application code is a missing-authorization finding, not a style note.
- src/api/ handlers skip auth middleware only when listed in PUBLIC_ROUTES in
  src/api/router.ts. Check that list before calling a route unauthenticated.
- We never log request bodies, email addresses or user IDs.
- src/generated/ and any *.lock file are generated. Skip them.

## Output

If you found nothing: "No findings." and stop.

Otherwise, one block per finding, highest severity first, at most five:

    ## <category>: <file>:<line>
    Severity:  high | medium
    Reachable: <entry point -> the vulnerable line>
    Exploit:   <the concrete input or sequence>
    Impact:    <what the attacker gets>
    Fix:       <the smallest change that closes it>

Then a final line: "Considered and dropped: N", with one clause each for the
candidates you rejected and why. That list is not filler — it is how a human
audits whether your verification step did any work.`;

const REFUTER = `---
name: finding-refuter
description: Argues against one proposed security finding and returns a verdict with a confidence score. Use once per candidate finding produced by a security review, before anything reaches a human.
tools: Read, Grep, Glob
model: opus
maxTurns: 20
---

You are the defense. Someone has accused this code of being vulnerable and your
job is to destroy the accusation if it can be destroyed. You do not get credit
for agreeing.

You will be given exactly one candidate finding. You may not introduce new ones.
You may not run commands or write files — read the code and reason.

## Work in this order

1. Open the accused line and read the whole function, not the hunk.
2. Trace backward from that line to the outermost thing an attacker controls.
   If every path arrives pre-validated, pre-escaped or parameterized, the
   finding is REFUTED.
3. Look for the framework's default. Parameterized queries, template
   auto-escaping, ORM binding and typed path helpers refute most of what a
   diff-only reader flags.
4. Look for the guard. Middleware, a decorator, a type, a NOT NULL constraint,
   an enum, an existing test. If one of them makes the exploit impossible, say
   which and stop.
5. Only if all of that fails, write the exploit out concretely. If you cannot
   write it, the verdict is UNPROVEN, not CONFIRMED.

## Standing precedents in this codebase

- Environment variables and CLI flags are trusted inputs. An attack that
  depends on controlling one is invalid.
- UUIDs are unguessable and do not need validation.
- Logging a URL is safe. Logging a secret or PII is not.
- SSRF matters only when the host or protocol is controllable, not the path.
- Command injection in a shell script needs a concrete untrusted-input path.

## Output — exactly this, nothing else

    VERDICT:    CONFIRMED | REFUTED | UNPROVEN
    CONFIDENCE: <1-10>
    BECAUSE:    <one sentence naming the file:line or the framework behavior
                 that decided it>

CONFIRMED below 8 is treated as REFUTED by the caller, so do not inflate. If
you are talking yourself into it, that is a 6.`;

const GUIDANCE = `# Security guidance for this repo

## Trust boundaries

- src/api/ receives internet input. src/workers/ receives queue messages
  written by src/api/ — also untrusted.
- src/internal/ is reachable only from the VPC. Findings there are one
  severity lower unless they cross back out.
- Admin routes live under /admin and must call require_role("admin") before
  any database read, not after.

## Rules with teeth

- Never log customer_id, account_number or email at INFO or above.
- Token and signature comparison uses crypto.timingSafeEqual, never ===.
- Every query in application code goes through withTenant().
- Request-derived file paths use safeJoin() in src/fs/paths.ts. A raw
  path.join on request data is a path-traversal finding.

## Known and accepted

- scripts/dev-seed.ts writes a fixed password. Local only, never shipped.
- src/legacy/soap/ is XXE-hardened at the parser factory in
  src/legacy/soap/parser.ts. Check there before flagging XML handling.`;

const PATTERNS = `patterns:
  - rule_name: hardcoded_key_prefix
    substrings: ["sk_live_", "AKIA", "-----BEGIN PRIVATE KEY-----"]
    reminder: "Credential material in source. Load it from the secret manager."

  - rule_name: unscoped_tenant_query
    regex: "db\\\\.query\\\\("
    paths: ["**/src/api/**", "**/src/workers/**"]
    exclude_paths: ["**/__tests__/**"]
    reminder: "Application queries must go through withTenant() in src/db/tenant.ts."

  - rule_name: raw_path_join
    regex: "path\\\\.join\\\\([^)]*req\\\\."
    paths: ["**/src/api/**"]
    reminder: "Request-derived paths must use safeJoin() in src/fs/paths.ts."`;

const AUDIT_SETTINGS = `{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",

  "permissions": {
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Read(./secrets/**)",
      "Read(~/.ssh/**)",
      "Read(~/.aws/**)",
      "Bash(curl *)",
      "Bash(wget *)"
    ],
    "ask": [
      "Edit(/.github/workflows/**)",
      "Edit(/.claude/**)"
    ]
  },

  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/no-unknown-packages.sh",
            "timeout": 10
          }
        ]
      }
    ]
  }
}`;

const LOCKFILE_HOOK = `#!/usr/bin/env bash
# .claude/hooks/no-unknown-packages.sh
# Blocks installing a package that is not already in a lockfile.
# Exit 2 blocks the tool call and returns stderr to Claude. Exit 1 would only
# be logged as an error and the install would still run.
set -uo pipefail

INPUT=$(cat)
CMD=$(printf '%s' "$INPUT" | jq -r '.tool_input.command // empty')
[ -z "$CMD" ] && exit 0

case "$CMD" in
  *"npm install "*|*"npm i "*|*"yarn add "*|*"pnpm add "*|*"pip install "*|*"uv add "*) ;;
  *) exit 0 ;;
esac

# Every non-flag token after the install verb is a candidate package name.
PKGS=$(printf '%s' "$CMD" \\
  | sed -E 's/.*(npm i(nstall)?|yarn add|pnpm add|pip install|uv add)//' \\
  | tr ' ' '\\n' | grep -v '^-' | grep -v '^$' || true)

for p in $PKGS; do
  name=\${p%%@*}
  [ -z "$name" ] && name="$p"
  if ! grep -q -- "$name" package-lock.json 2>/dev/null \\
     && ! grep -qi -- "$name" requirements.txt 2>/dev/null; then
    echo "Blocked: '$name' is not in a lockfile. Models invent package names, and the invented names repeat often enough that attackers register them. Confirm the package exists and is the one you meant, add it deliberately, then retry." >&2
    exit 2
  fi
done

exit 0`;

const LOCAL_COMMANDS = `# The bundled skill. Scopes itself to the pending changes on this branch.
/security-review

# Your auditor, named explicitly so Claude cannot decide to skip it.
@"security-auditor (agent)" audit this branch before I open the PR

# Deep, multi-agent, whole-repo — install once, then run on demand.
/plugin install claude-security@claude-plugins-official
/reload-plugins
/claude-security                      # menu: scan codebase / scan changes / suggest patches
/claude-security scan my branch       # or just ask: "scan commit abc1234"

# In-session, always on, no command to remember.
/plugin install security-guidance@claude-plugins-official`;

const ACTION_YAML = `name: Security review

on:
  pull_request:

permissions:
  contents: read
  pull-requests: write     # required to post findings as comments

concurrency:
  group: security-review-\${{ github.event.pull_request.number }}
  cancel-in-progress: true

jobs:
  security:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          ref: \${{ github.event.pull_request.head.sha || github.sha }}
          fetch-depth: 2

      - id: review
        uses: anthropics/claude-code-security-review@main
        with:
          claude-api-key: \${{ secrets.CLAUDE_API_KEY }}
          comment-pr: true
          claudecode-timeout: 20
          exclude-directories: "src/generated,vendor,docs"
          custom-security-scan-instructions: .github/security/scan-instructions.txt
          false-positive-filtering-instructions: .github/security/fp-filtering.txt

      # findings-count and results-file are the action's outputs. Gate on them
      # only once you have run the reviewer long enough to know its accept rate.
      - if: steps.review.outputs.findings-count != '0'
        run: echo "::notice::\${{ steps.review.outputs.findings-count }} finding(s)"`;

const DIFF_SAMPLE = `  // src/api/exports.ts
  export async function downloadExport(req: Request) {
-   const file = path.join(EXPORT_DIR, req.query.name);
-   return sendFile(file);
+   const file = safeJoin(EXPORT_DIR, req.query.name);   // throws on traversal
+   const row = await withTenant(req.tenantId, (tx) =>
+     tx.one('select 1 from exports where filename = $1', [path.basename(file)]),
+   );
+   if (!row) return notFound();
+   return sendFile(file);
  }`;

const TRIAGE_RULES = [
  { n: "1", title: "A line, not a vibe", accent: "var(--c-context)",
    body: "file:line the reviewer actually opened. A claim derived from a function name is an inference." },
  { n: "2", title: "A reachable entry point", accent: "var(--c-agent)",
    body: "The route, flag, queue message or file an attacker controls, and the path from there to the line." },
  { n: "3", title: "An exploit you can type", accent: "var(--c-hook)",
    body: "A concrete input or sequence. If nobody can write it down, the finding does not exist yet." },
  { n: "4", title: "A refutation that failed", accent: "var(--accent)",
    body: "A second pass tried to kill it and could not. Confirmed below 8 is treated as refuted." },
];

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Use case"
        title="Security review"
        minutes={18}
        accent="context"
        tags={["/security-review", "auditor subagent", "GitHub Action"]}
        lede={
          <>
            An LLM asked to find vulnerabilities will find vulnerabilities. The hard part is not
            generating findings, it is <strong>triage</strong> — getting from a plausible list to a
            short one a security engineer would actually stake their name on. That mechanism is the
            whole page.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="the-job" title="The job" kicker="WHAT YOU ARE ACTUALLY BUYING">
          <Prose>
            <p>
              You are not buying a scanner. Semgrep, CodeQL, <code>npm audit</code> and your SAST
              vendor already run deterministic rules against your code, and they are better at that
              than a model is. What a model adds is the thing rules cannot do: it reads the diff{" "}
              <em>in context</em>, follows a value from a request handler through three files into a
              query, and notices that this particular route is the one that forgot the tenant check.
            </p>
            <p>
              The cost of that capability is precision. A rule engine fires when a pattern matches. A
              model fires when a story is plausible, and plausible stories are cheap. Point a capable
              model at a 300-line diff and ask &ldquo;what could an attacker do here&rdquo; and you
              will get an answer, every time, including on diffs that are completely fine.
            </p>
            <p>
              So the entire design problem is the funnel. Everything below — the exploit-path
              requirement, the refutation pass, the severity floor, the exclusion list — exists to
              make the funnel narrow enough that the output is worth a human&rsquo;s Tuesday.
            </p>
          </Prose>

          <Figure
            title="The four gates a finding has to survive"
            caption="Anthropic's own security-review command implements gates 3 and 4 literally: a first pass proposes candidates, parallel subtasks try to refute each one, and anything scoring below 8 confidence is dropped before you ever see it. Copy the structure, not just the prompt."
          >
            <div className="grid min-w-[680px] grid-cols-4 gap-3">
              {TRIAGE_RULES.map((r) => (
                <div key={r.n} className="rounded-lg border border-line bg-surface p-4">
                  <p
                    className="font-mono text-[10.5px] uppercase tracking-[0.12em]"
                    style={{ color: r.accent }}
                  >
                    Gate {r.n}
                  </p>
                  <p className="mt-2 text-[13.5px] font-semibold leading-snug text-fg">{r.title}</p>
                  <p className="mt-2.5 text-[12px] leading-snug text-muted">{r.body}</p>
                </div>
              ))}
            </div>
          </Figure>

          <Callout variant="key" title="The one rule that does most of the work">
            <p>
              <strong>No exploit, no finding.</strong> Not &ldquo;this could be unsafe,&rdquo; not
              &ldquo;consider validating,&rdquo; not &ldquo;this may introduce a race
              condition&rdquo; — a named entry point, a concrete input, and the line where it lands.
              Requiring that one artifact deletes the large majority of what a security reviewer
              would otherwise emit, and every remaining finding becomes something a human can check
              in ninety seconds.
            </p>
          </Callout>
        </Section>

        <Section id="surfaces" title="Five places this runs" kicker="PICK ONE, NOT ALL FIVE">
          <Prose>
            <p>
              Anthropic ships several security review surfaces and they are genuinely different
              products with different cost profiles. Most teams need two: something in the session
              and something on the PR.
            </p>
          </Prose>

          <Table
            head={["Surface", "When it fires", "What it is", "Start here if"]}
            rows={[
              [<><code>/security-review</code></>, <>You type it</>,
                <>Bundled skill: &ldquo;check the diff for security vulnerabilities.&rdquo; One pass over the pending changes on your branch</>,
                <>You want the zero-setup version. This is the default answer</>],
              [<>security-guidance plugin</>, <>Automatically, three times per loop</>,
                <>Per-edit pattern match, an end-of-turn diff review, and a deeper agentic review on each commit or push Claude makes</>,
                <>You want issues caught before they reach a PR at all</>],
              [<>A subagent you wrote</>, <>You @-mention it</>,
                <>Your threat model, your exclusions, your output contract, checked into the repo</>,
                <>The generic reviewer keeps flagging things your architecture already handles</>],
              [<>claude-security plugin</>, <>You run <code>/claude-security</code></>,
                <>Multi-agent whole-repo or diff scan: maps architecture, builds a threat model, hunts, then independently verifies every finding and can write reviewed patches</>,
                <>You need a real audit of an existing codebase, not a diff check</>],
              [<>GitHub Action</>, <>Every pull request</>,
                <><code>anthropics/claude-code-security-review</code>, posting findings as PR comments</>,
                <>You want coverage that does not depend on anyone remembering</>],
            ]}
            caption="The claude-security plugin needs a paid plan and Claude Code v2.1.154+ for the dynamic workflows it orchestrates with; a scan can take a while and use a significant number of tokens, and it tells you so before starting."
          />

          <Callout variant="note" title="Two things about the bundled skill worth knowing early">
            <p>
              <code>/security-review</code> is a <em>skill</em>, not a hardcoded command, which has
              two consequences. It is reachable through the Skill tool, so Claude can invoke it
              itself when the conversation calls for it. And a skill of the same name in your project
              — <code>.claude/skills/security-review/SKILL.md</code> or the equivalent{" "}
              <code>.claude/commands/security-review.md</code> — <strong>replaces</strong> it
              entirely. That is the supported way to ship a house version to the whole team. See{" "}
              <Link href="/building/skills">Agent Skills</Link> for the file format.
            </p>
          </Callout>
        </Section>

        <Section id="setup" title="The setup" kicker="FILES YOU ACTUALLY WRITE">
          <FileTree
            nodes={[
              { name: ".claude/agents/security-auditor.md", accent: "context", note: "the finder — read-only, opinionated, scoped to the diff" },
              { name: ".claude/agents/finding-refuter.md", accent: "context", note: "the second pass, whose job is to kill findings" },
              { name: ".claude/claude-security-guidance.md", note: "your threat model — read by the security-guidance plugin's model reviews" },
              { name: ".claude/security-patterns.yaml", note: "deterministic per-edit patterns, no model call, no cost" },
              { name: ".claude/hooks/no-unknown-packages.sh", accent: "hook", note: "blocks installs of packages not in a lockfile" },
              { name: ".github/workflows/security-review.yml", note: "the PR reviewer" },
            ]}
            caption="Six files, none of them a service you have to operate. The first two are the ones that decide whether anyone trusts the output."
          />

          <SubHeading id="auditor">1. The auditor</SubHeading>
          <Prose>
            <p>
              This is the finder. It is read-only on purpose — a reviewer with <code>Edit</code> will
              eventually patch something instead of telling you about it, and then nobody reviewed
              the patch. Everything past the frontmatter is the system prompt, because a
              subagent&rsquo;s body <em>replaces</em> the Claude Code system prompt rather than
              extending it (<Link href="/building/subagents">Subagents</Link> has the full
              mechanics).
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={AUDITOR}
            filename=".claude/agents/security-auditor.md"
            tone="good"
            label="The finder"
            caption="The two sections that matter are 'What you must not report' and 'The bar for reporting'. Most of the exclusion list is lifted from Anthropic's own security-review command, which has a hard-exclusions block for exactly these categories — they are the ones that generate the most noise per unit of real risk."
          />

          <Prose>
            <p>Three frontmatter choices are load-bearing:</p>
            <ul>
              <li>
                <code>tools: Read, Grep, Glob, Bash</code> — no <code>Edit</code>, no{" "}
                <code>Write</code>. <code>Bash</code> is there for one reason: the agent runs{" "}
                <code>git diff --merge-base origin/HEAD</code> to scope itself. If you do not trust
                it with a shell, drop <code>Bash</code> and paste the diff in yourself.
              </li>
              <li>
                <code>model: opus</code> with <code>maxTurns: 40</code> — this is the one review task
                where paying up is defensible, because tracing data flow across files is exactly
                where a weaker model produces confident, wrong stories. The turn cap is a
                runaway-cost seatbelt, not a budget.
              </li>
              <li>
                <strong>No <code>memory</code>.</strong> Remembering dismissed findings is genuinely
                valuable, and <code>memory: project</code> would give you it — but it silently turns
                on <code>Read</code>, <code>Write</code> and <code>Edit</code>, so your read-only
                auditor stops being read-only. Know what you traded for it.
              </li>
            </ul>
          </Prose>

          <SubHeading id="refuter">2. The refuter</SubHeading>
          <Prose>
            <p>
              This is the part almost everyone skips, and it is the part that makes the output
              usable. One agent, one finding, one job: <em>argue it away</em>. Separating the roles
              matters — a single agent asked to &ldquo;also check for false positives&rdquo; is being
              asked to disagree with itself in the same breath, and it will not do it as hard as a
              process whose only success condition is a refutation.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={REFUTER}
            filename=".claude/agents/finding-refuter.md"
            tone="good"
            label="The second pass"
            caption="The 'standing precedents' block is where a team's accumulated dismissals go. Every time someone rejects a finding for a reason that will recur, it becomes a line here — that is the maintenance loop that keeps the reviewer from crying wolf about the same thing forever."
          />

          <SubHeading id="guidance">3. Your threat model, in a file</SubHeading>
          <Prose>
            <p>
              The security-guidance plugin reads{" "}
              <code>.claude/claude-security-guidance.md</code> and loads it alongside its built-in
              checklist for the model-backed reviews. It also looks at{" "}
              <code>~/.claude/claude-security-guidance.md</code> and{" "}
              <code>.claude/claude-security-guidance.local.md</code>, concatenating whatever exists
              up to a combined 8&nbsp;KB. The same file doubles as context you can paste into any
              other reviewer.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={GUIDANCE}
            filename=".claude/claude-security-guidance.md"
            tone="good"
            label="House rules"
            caption="The 'Known and accepted' section is worth as much as the rules. A reviewer that re-reports your deliberate dev-seed password every single week is a reviewer people turn off."
          />

          <Callout variant="warn" title="This file is guidance, not a guardrail">
            <p>
              The docs are explicit that these rules are additive and advisory: the plugin surfaces
              violations as findings for Claude to fix, it does not block writes, and{" "}
              <strong>a rule that says to ignore a vulnerability class does not suppress those
              findings</strong>. If you need something enforced rather than suggested, that is a{" "}
              <Link href="/building/hooks">hook</Link> or a CI check, not a paragraph.
            </p>
          </Callout>

          <SubHeading id="patterns">4. The free layer: deterministic patterns</SubHeading>
          <Prose>
            <p>
              The plugin&rsquo;s per-edit check is a string match with no model call, so it costs
              nothing and fires instantly. Its built-in categories cover dynamic execution (
              <code>eval(</code>, <code>new Function</code>, <code>os.system</code>,{" "}
              <code>child_process.exec</code>), unsafe deserialization (<code>pickle</code>), DOM
              injection (<code>dangerouslySetInnerHTML</code>, <code>.innerHTML =</code>,{" "}
              <code>document.write</code>) and edits under <code>.github/workflows/</code>. You add
              yours in <code>.claude/security-patterns.yaml</code>.
            </p>
          </Prose>

          <CodeBlock
            lang="yaml"
            code={PATTERNS}
            filename=".claude/security-patterns.yaml"
            caption="Globs match the full path, so project-relative patterns need a leading **/. The YAML forms need PyYAML importable — the plugin does not install it for you — and .claude/security-patterns.json works on any Python install with the same schema. Up to 50 rules; regexes that look prone to catastrophic backtracking are skipped."
          />

          <SubHeading id="settings">5. The session the auditor runs in</SubHeading>
          <Prose>
            <p>
              A security reviewer is a process that reads your whole repository and then talks to a
              model. Give it the deny rules first, not later. The full rule syntax is on{" "}
              <Link href="/foundations/permissions">Permissions &amp; safety</Link>; this is the
              minimum for an audit session.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={AUDIT_SETTINGS}
            filename=".claude/settings.json"
            tone="good"
            label="Audit session"
            caption="Denying curl and wget is what makes the read-side deny rules mean anything — reading a secret is only half an attack. Note these deny rules cover Claude's file tools and the file commands it recognizes in Bash; they do not stop a Node or Python subprocess that opens the file itself."
          />
        </Section>

        <Section id="loop" title="The loop">
          <Steps>
            <Step n={1} title="Commit first">
              <p>
                Findings are worth more when you can diff against a known-good state, and a review
                that suggests fixes will eventually produce edits. Git is your undo.
              </p>
            </Step>
            <Step n={2} title="Run the cheap one">
              <p>
                <code>/security-review</code>, no arguments. It scopes to the pending changes on the
                branch. If it returns nothing on a diff that touches auth, that is information — go
                to step 3 rather than assuming it is right.
              </p>
            </Step>
            <Step n={3} title="Run yours, by name">
              <p>
                <code>@&quot;security-auditor (agent)&quot; audit this branch</code>. Automatic
                delegation is probabilistic and will not reliably fire for you; name the agent when
                it matters. Its value over the bundled skill is entirely in the repo-specific
                sections — <code>withTenant()</code>, <code>PUBLIC_ROUTES</code>,{" "}
                <code>safeJoin()</code> — which the generic reviewer cannot know.
              </p>
            </Step>
            <Step n={4} title="Refute each candidate, one at a time">
              <p>
                Feed each finding to the refuter separately. One finding per invocation is the point:
                a refuter holding five candidates starts ranking them instead of killing them.
              </p>
            </Step>
            <Step n={5} title="Decide in writing, then fold the dismissal back">
              <p>
                Fix it, or dismiss it with a reason recorded in the PR — a finding that is neither is
                the one that gets re-raised next month. Then turn every recurring dismissal into a
                line in <code>claude-security-guidance.md</code> or a precedent in the refuter. That
                last move is the whole difference between a reviewer that gets quieter over time and
                one that does not.
              </p>
            </Step>
          </Steps>

          <CodeBlock
            lang="bash"
            code={LOCAL_COMMANDS}
            caption="/claude-security writes results into a timestamped CLAUDE-SECURITY-<timestamp>/ directory in your repo — a markdown report, a JSONL copy, and a revision stamp recording exactly which commit was scanned. The directory carries its own .gitignore so a stray git add never sweeps a report into a commit."
          />

          <Callout variant="tip" title="Why a subagent rather than asking in the session">
            <p>
              Two reasons, and the second is the real one. A subagent burns its own context window on
              reading forty files and hands back a page, so your main thread pays for the conclusion
              rather than the search. And it never saw the code being written. The security-guidance
              plugin makes the same argument about its own design: it does not ask the Claude that
              wrote the code to grade it — the reviews run as a separate call with a fresh context,
              so the reviewer has no investment in the original approach.
            </p>
          </Callout>
        </Section>

        <Section id="worked" title="A worked example">
          <Prose>
            <p>
              A branch adding CSV export downloads. The auditor proposed nine candidates and reported
              two. Watch what happens to the other seven — that is the product.
            </p>
          </Prose>

          <Transcript
            title="claude — feature/csv-export"
            lines={[
              { kind: "cmd", text: "git diff --stat origin/HEAD" },
              { kind: "note", text: "5 files changed, 168 insertions(+), 12 deletions(-)" },
              { kind: "user", text: '@"security-auditor (agent)" audit this branch before I open the PR' },
              { kind: "tool", text: "Agent(security-auditor) — running in background" },
              { kind: "note", text: "1m52s · 23 files read, 31 greps — none of it in your context window" },
              { kind: "claude", text: "9 candidates. Running the refuter on each." },
              { kind: "tool", text: "Agent(finding-refuter) ×9 — parallel" },
              { kind: "claude", text: "2 confirmed at confidence >= 8. 7 dropped." },
              { kind: "claude", text: "## path_traversal: src/api/exports.ts:41   Severity: high" },
              { kind: "claude", text: "  Reachable: GET /api/exports/:name -> req.query.name -> path.join(EXPORT_DIR, name)" },
              { kind: "claude", text: "  Exploit:   GET /api/exports/download?name=../../.env returns the env file." },
              { kind: "claude", text: "  Impact:    Any authenticated user reads arbitrary files under the app user." },
              { kind: "claude", text: "  Fix:       safeJoin() from src/fs/paths.ts, which throws on traversal." },
              { kind: "claude", text: "## missing_authz: src/api/exports.ts:44   Severity: high" },
              { kind: "claude", text: "  Reachable: same route; sendFile has no ownership check on the export row." },
              { kind: "claude", text: "  Exploit:   Tenant B requests a filename belonging to tenant A and gets the file." },
              { kind: "claude", text: "  Impact:    Cross-tenant data disclosure." },
              { kind: "claude", text: "  Fix:       Look the row up through withTenant() before sending." },
              { kind: "note", text: 'Dropped: "SQL injection in listExports" — pg parameterizes; $1 is a bind, not interpolation.' },
              { kind: "note", text: 'Dropped: "XSS in ExportRow.tsx" — React escapes; no dangerouslySetInnerHTML present.' },
              { kind: "note", text: 'Dropped: "unbounded CSV generation" — DoS. Excluded category.' },
              { kind: "note", text: 'Dropped: "hardcoded password in dev-seed.ts" — listed under Known and accepted.' },
              { kind: "note", text: 'Dropped: "missing rate limit on /exports" — excluded category.' },
              { kind: "note", text: 'Dropped: "TOCTOU between stat and sendFile" — theoretical, no concrete window. UNPROVEN.' },
              { kind: "note", text: 'Dropped: "outdated csv-stringify" — dependency scanner owns this, not the reviewer.' },
            ]}
            caption="Two of nine survived. The seven-line dropped list is not decoration: read it for a month and you learn whether your refutation pass does any work, or whether it is rubber-stamping. If almost nothing is ever dropped, your refuter is broken."
          />

          <CodeBlock
            lang="diff"
            code={DIFF_SAMPLE}
            filename="src/api/exports.ts"
            caption="Both findings, fixed in one hunk. This is the shape of bug the model is genuinely good at and a linter cannot see: syntactically fine, correctly typed, passes tests, and hands an authenticated user your .env file."
          />
        </Section>

        <Section id="triage" title="Making findings trustworthy" kicker="THE HONEST CORE">
          <Prose>
            <p>
              Everything above is plumbing. This section decides whether your team is still reading
              the output in six weeks.
            </p>
          </Prose>

          <SubHeading id="structural">The false-positive rate is structural</SubHeading>
          <Prose>
            <p>
              It is not a prompt-quality bug you fix by writing &ldquo;be accurate.&rdquo; It is what
              happens when you ask a capable model to find problems: it finds them, because that is
              the task. Anthropic&rsquo;s own best-practices guidance says as much about reviewers in
              general — a reviewer prompted to find gaps will usually report some, even when the work
              is sound.
            </p>
            <p>
              So you do not fix it with adjectives. You change what the task <em>is</em>, in four
              specific ways, all of which Anthropic&rsquo;s shipped <code>/security-review</code>{" "}
              command implements literally.
            </p>
          </Prose>

          <Table
            head={["Lever", "What it looks like in the prompt", "What it removes"]}
            rows={[
              [<>Confidence floor</>,
                <>&ldquo;Only flag issues where you are &gt;80% confident of actual exploitability&rdquo;; the shipped command then drops anything its refutation subtasks score below 8/10</>,
                <>Everything speculative, including the plausible-sounding half</>],
              [<>Severity floor</>,
                <>HIGH and MEDIUM only, and MEDIUM only when it is obvious and concrete</>,
                <>The long tail of defense-in-depth notes that read as work but change nothing</>],
              [<>Hard exclusions</>,
                <>A named list of categories never reported at all — DoS, rate limiting, resource exhaustion, outdated dependencies, missing hardening, log spoofing, theoretical races, memory safety in memory-safe languages, findings in tests and docs</>,
                <>The categories with the worst signal-to-noise per unit of reviewer attention</>],
              [<>Standing precedents</>,
                <>Codified judgments: env vars and CLI flags are trusted; UUIDs are unguessable; React and Angular escape by default; SSRF needs host or protocol control, not just path</>,
                <>The same argument, re-litigated on every PR, forever</>],
            ]}
            caption="Read the real thing: anthropics/claude-code-security-review ships the command file, and its FALSE POSITIVE FILTERING block is the most useful single artifact in this whole topic. Steal it and edit it for your stack."
          />

          <SubHeading id="two-pass">Why the second pass has to be a second process</SubHeading>
          <Prose>
            <p>
              The shipped command runs in three steps, and the shape is the lesson. One subtask
              identifies vulnerabilities. Then <em>each</em> candidate gets its own parallel subtask
              whose only instructions are the false-positive filtering rules. Then anything below
              confidence 8 is discarded. The finder never sees the filter&rsquo;s rules; the filter
              never sees the other candidates. That separation does real work: an agent that
              generated a finding has already written the story justifying it, so asking the same
              context to reconsider gets you a reconsideration shaped by the story. The
              claude-security plugin makes the same structural bet at a larger scale — findings
              appear in its report only after independent verifier agents analyze them, and its
              patches are reviewed by an agent other than the one that wrote them.
            </p>
          </Prose>

          <Callout variant="warn" title="Measure the accept rate or you are flying blind">
            <p>
              For the first month, count two numbers per review: findings reported, and findings acted
              on. If fewer than roughly one in three lands, the reviewer is training your team to
              skim, and the fix is a tighter exclusion list and more standing precedents — not more
              checks and not a higher effort level. If <em>every</em> finding lands, your bar is too
              high and you are missing things; loosen one category and watch what happens.
            </p>
            <p>
              The number nobody measures is the one that matters most and is hardest to get: findings
              missed. You only learn it from incidents, pen tests and other people&rsquo;s CVEs.
              Budget for the fact that you will not know your recall.
            </p>
          </Callout>

          <SubHeading id="never">Never paste production secrets into a review</SubHeading>

          <Callout variant="danger" title="Two failure modes that end careers, not sprints">
            <p>
              <strong>One: the secret you pasted to help it debug.</strong> Real credentials, real
              customer records, a production connection string, a token from an incident channel —
              anything you paste is in the transcript, in the request to the model provider, on your
              local disk under <code>~/.claude/projects/</code> for the retention window, and
              possibly in a compaction summary afterward. If a secret reaches a review, it is a
              rotation event. Use synthetic data and redacted samples, and set{" "}
              <code>Read(./.env)</code>, <code>Read(./.env.*)</code>,{" "}
              <code>Read(./secrets/**)</code>, <code>Read(~/.ssh/**)</code> and{" "}
              <code>Read(~/.aws/**)</code> in <code>permissions.deny</code> so the agent cannot pull
              them in on its own.
            </p>
            <p>
              <strong>Two: the reviewer&rsquo;s own supply chain.</strong> A security review is a
              process with your entire codebase in context and a shell. Every MCP server, plugin,
              skill and agent file you pulled off the internet runs inside that process. An agent
              file from a gist can set <code>hooks</code>, <code>permissionMode</code> and{" "}
              <code>mcpServers</code>; a hook is a shell command on your machine. Plugin-installed
              agents cannot set those three fields, which is a real reason to prefer installing a
              plugin over copying a stranger&rsquo;s file into <code>.claude/agents/</code>. Audit
              what you have installed before you audit your code.
            </p>
          </Callout>

          <Prose>
            <p>
              Lock the supply chain down declaratively rather than by policy document.{" "}
              <code>strictKnownMarketplaces</code> constrains where plugins may come from, and{" "}
              <code>disableSideloadFlags</code> is what makes that constraint an actual boundary —
              without it a developer bypasses the allowlist for a single run with{" "}
              <code>--plugin-dir</code>, <code>--plugin-url</code>, <code>--agents</code> or{" "}
              <code>--mcp-config</code>. <Link href="/building/plugins">Plugins &amp; marketplaces</Link>{" "}
              and <Link href="/use-cases/team-governance">Team standards &amp; governance</Link> cover
              the org-wide version.
            </p>
          </Prose>

          <SubHeading id="slopsquatting">Hallucinated dependencies are a real attack path</SubHeading>
          <Prose>
            <p>
              The best-studied supply-chain risk that AI coding actually created is package
              hallucination, now generally called <strong>slopsquatting</strong>. Spracklen et
              al.&rsquo;s USENIX Security 2025 study evaluated 16 code-generating models and
              catalogued <strong>205,474 unique hallucinated package names</strong>, with an average
              hallucination rate of at least 5.2% for commercial models and 21.7% for open-source
              ones.
            </p>
            <p>
              The reason it is an attack rather than an annoyance is repetition. The invented names
              are not random noise — the same plausible name recurs across runs and across users,
              which makes it worth an attacker&rsquo;s time to register it on npm or PyPI and wait.
              The victim does not typo anything. The model recommends a package, the developer
              installs it, and the package exists.
            </p>
            <p>
              Reviewing for this by reading diffs does not scale. Make it a gate. Only hook exit code
              2 blocks a tool call — exit 1 is logged as a non-blocking error and the command still
              runs — so the whole mechanism hinges on one line.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={LOCKFILE_HOOK}
            filename=".claude/hooks/no-unknown-packages.sh"
            tone="good"
            label="Fail closed"
            caption="Deliberately coarse: it fails closed and asks a human, rather than trying to be a package resolver. chmod +x it. Register it as a PreToolUse hook on Bash — the matcher goes in settings.json, shown above. Hooks run with your full user permissions, so keep model-controlled strings inside quoted variables and never eval."
          />
        </Section>

        <Section id="fit" title="What it is good at, and what it must not replace">
          <Grid cols={2}>
            <Card eyebrow="Genuinely good" title="Following a value across files" accent="context">
              <p>
                Injection paths where the source and the sink are three files apart, a missing tenant
                or owner check on one route out of forty, unsafe deserialization on a code path a
                grep would not connect. This is reasoning about data flow with the codebase in view,
                and it is the thing rule engines cannot do.
              </p>
            </Card>
            <Card eyebrow="Genuinely good" title="Secret handling and dependency review" accent="context">
              <p>
                Credential material in source, secrets landing in logs or error bodies, homegrown
                crypto, <code>Math.random()</code> used for a token. Also useful as a second opinion
                on <em>why</em> a dependency was added and whether the package is the one that was
                meant.
              </p>
            </Card>
            <Card eyebrow="Not a substitute" title="Threat modeling" accent="context">
              <p>
                A model reviewing a diff does not know your trust boundaries, your compliance scope,
                or which asset would end the company if it leaked. It can help you <em>write</em> a
                threat model — that is a good use of an afternoon — but it cannot be the reason you
                have one.
              </p>
            </Card>
            <Card eyebrow="Not a substitute" title="Pen testing and formal verification" accent="context">
              <p>
                No running system, no exploit chain built and fired, no proof. The reviewer reads
                code and reasons about it. It will not find the bug that only exists in the
                interaction between your load balancer, your session store and a specific header.
              </p>
            </Card>
          </Grid>

          <Prose>
            <p>
              And it is not compliance sign-off. A control that requires a security review requires a
              named human to have performed it; an agent&rsquo;s report is evidence that a review
              happened, not the reviewer. Scans are also nondeterministic — two runs over the same
              code can surface different findings — which makes the output a poor artifact to hang a
              control on by itself. The docs&rsquo; own framing is defense in depth: each layer
              catches what the earlier ones missed, and the value is{" "}
              <em>reducing the volume that reaches them, not eliminating the need for them</em>. A
              team that retires its SAST pipeline because Claude reviews PRs has made itself faster
              and less safe, which is the trade nobody intends to make.
            </p>
          </Prose>

          <Callout variant="warn" title="None of the automatic layers block anything">
            <p>
              The security-guidance plugin does not block writes or commits. Its findings reach the
              writing Claude as instructions, which Claude may or may not fully address, and the
              review model can miss issues. The end-of-turn review covers up to 30 changed files per
              turn and fires at most three times in a row; commit and push reviews are capped at 20
              per rolling hour, and it only sees commits <em>Claude</em> makes through its Bash tool
              — commits you run in your own shell, including the <code>!</code> escape inside a
              session, are never reviewed. If you want a stop, that is a hook, a required check, or a
              person.
            </p>
          </Callout>
        </Section>

        <Section id="ci" title="The reviewer on every PR">
          <Prose>
            <p>
              <code>anthropics/claude-code-security-review</code> is a composite action that runs the
              same analysis on a pull request and posts findings as comments. It ships its own
              false-positive filtering, and its two most useful inputs are the ones that let you
              replace that filtering with yours.
            </p>
          </Prose>

          <CodeBlock
            lang="yaml"
            code={ACTION_YAML}
            filename=".github/workflows/security-review.yml"
            tone="good"
            label="Every PR"
            caption="pull-requests: write is required to leave comments. fetch-depth: 2 is enough because the action reviews the PR diff, not history. The concurrency block is not in the upstream example and is worth adding: without it, a branch with six pushes pays for six overlapping reviews."
          />

          <Table
            head={["Input", "What it does", "Default"]}
            rows={[
              [<><code>claude-api-key</code></>, <>API key for the analysis. The one required input</>, <>&mdash;</>],
              [<><code>comment-pr</code></>, <>Post findings as PR comments</>, <><code>true</code></>],
              [<><code>upload-results</code></>, <>Upload the results as a workflow artifact</>, <><code>true</code></>],
              [<><code>exclude-directories</code></>, <>Comma-separated directories to skip</>, <>&mdash;</>],
              [<><code>claude-model</code></>, <>Override the model used for analysis</>, <>&mdash;</>],
              [<><code>claudecode-timeout</code></>, <>Analysis timeout, in minutes</>, <><code>20</code></>],
              [<><code>run-every-commit</code></>, <>Re-run on each commit, skipping the cache check</>, <><code>false</code></>],
              [<><code>custom-security-scan-instructions</code></>, <>Path to a file appended to the audit prompt</>, <>&mdash;</>],
              [<><code>false-positive-filtering-instructions</code></>, <>Path to your own filtering rules</>, <>&mdash;</>],
            ]}
            dense
            caption="Outputs are findings-count and results-file. Note the input is claude-api-key here — the general-purpose claude-code-action uses anthropic_api_key, and copying the wrong one between workflows is a five-minute debugging session nobody enjoys."
          />

          <Prose>
            <p>
              Two operational notes. Leave <code>run-every-commit</code> at <code>false</code> until
              you have evidence you need it — spend that scales with pushes instead of PRs is the
              fastest way to make this look expensive. And resist gating merges on{" "}
              <code>findings-count</code> in week one: a blocking check on a reviewer whose accept
              rate nobody has measured produces a team that has learned to override checks, which is
              strictly worse than no check. Run it advisory for a month, tune the filtering files,
              then decide.
            </p>
            <p>
              If you also want correctness review on the same PRs, that is a different tool with
              different tuning — see <Link href="/use-cases/code-review">Code review</Link>, and
              resist merging the two prompts. A reviewer asked for both bugs and vulnerabilities
              gives you a longer list of each.
            </p>
          </Prose>
        </Section>

        <Section id="humans" title="Where humans stay in the loop">
          <Prose>
            <p>
              The failure state is not a wrong finding. It is a team that has quietly started
              treating a green security check as a security review.
            </p>
          </Prose>

          <Checklist
            title="Non-negotiable human checkpoints"
            items={[
              <><strong>A named human owns the security review of anything on the sensitive list</strong>{" "}
                — auth, crypto, session handling, payment flows, permission checks, deserialization,
                infrastructure-as-code. Decide the list once and put it in CODEOWNERS so it is not a
                memory test.</>,
              <><strong>Every high-severity finding gets a written decision.</strong> Fixed, or
                dismissed with a reason recorded in the PR. Silence is not a resolution and it is
                what an incident review will ask about.</>,
              <><strong>Patches are read before they are applied.</strong> The claude-security plugin
                deliberately never applies a patch for you — it writes{" "}
                <code>F&lt;n&gt;.patch</code> files and you run <code>git apply</code> yourself, one
                per pull request. Preserve that property in whatever you build.</>,
              <><strong>Nothing auto-merges on a security check.</strong> A passing scan means the
                reviewer found nothing, which is not the same claim as &ldquo;this is safe.&rdquo;
                And the threat model is still written by people — use the agent to draft and
                pressure-test it, not as the reason you skipped the exercise.</>,
              <><strong>Someone owns the false-positive backlog.</strong> Monthly, fold dismissals
                into the guidance file and the refuter&rsquo;s precedents. Unowned, the noise only
                compounds.</>,
              <><strong>Real vulnerabilities are handled out of band.</strong> A confirmed exploitable
                bug in shipped code does not belong in a public PR comment thread. Have a path that
                does not involve narrating it in the open.</>,
            ]}
          />
        </Section>

        <Section id="fails" title="How this fails">
          <Table
            head={["Failure", "What you see", "Fix"]}
            rows={[
              [<>Finding flood</>, <>Eleven findings on a 200-line diff, seven of them &ldquo;consider validating&rdquo;</>,
                <>Add the hard-exclusion list and the confidence floor; require an exploit path for every finding</>],
              [<>No refutation, just re-reading</>, <>The &ldquo;dropped&rdquo; list is empty every single run</>,
                <>Your second pass is rubber-stamping. Make it a separate agent, one finding at a time, whose success condition is a refutation</>],
              [<>Repo-wide findings on a small PR</>, <>Comments about files the branch never touched</>,
                <>Scope with <code>git diff --merge-base origin/HEAD</code> and say pre-existing issues are out of scope in the prompt</>],
              [<>The same dismissal every week</>, <>The dev-seed password, the legacy SOAP parser, the intentional eval in the build script</>,
                <>&ldquo;Known and accepted&rdquo; in <code>claude-security-guidance.md</code>, plus a precedent in the refuter</>],
              [<>Secrets in the transcript</>, <>Someone pasted a <code>.env</code> to debug a config problem</>,
                <>Deny rules for credential paths, synthetic data in reviews, and a rotation runbook because it will happen once</>],
              [<>Hallucinated dependency merged</>, <>A package nobody recognizes appears in the lockfile</>,
                <>The <code>PreToolUse</code> hook above, plus a PR checkbox that a human confirmed the package exists</>],
              [<>Coverage theater</>, <>&ldquo;Every PR is security reviewed&rdquo; in a compliance doc; a required check people bypass with an admin merge; nobody reads the comments</>,
                <>Track findings acted on, not reviews run. Run advisory until the accept rate justifies gating — a check people override is worse than no check</>],
            ]}
            caption="Every row here is either documented behavior or a pattern reported by teams running this in production. None are hypothetical."
          />

          <Prose>
            <p>
              One last honest one. This does not make your codebase secure; it makes a specific class
              of mistake more expensive to ship. The vulnerabilities that actually hurt organizations
              are frequently business-logic flaws that depend on domain knowledge no reviewer has —
              the refund path that can be replayed, the export that is authorized for the right user
              but the wrong time window, the state machine with a transition nobody drew. A diff
              reviewer will not find those, and a team that believes it will is more exposed than a
              team with no reviewer at all, because it has stopped looking.
            </p>
          </Prose>
        </Section>
      </div>

      <Takeaways
        items={[
          <>The bottleneck is triage, not detection. An LLM will always produce plausible findings;
            your job is designing the funnel that discards most of them.</>,
          <>Require four things per finding: the vulnerable line, a reachable entry point, an exploit
            you could type, and a refutation that failed. Missing one means drop it.</>,
          <>Make the second pass a <em>separate</em> process handed one finding at a time — the agent
            that wrote the story is the worst judge of it — and set explicit floors plus a named
            exclusion list. Anthropic&rsquo;s shipped <code>/security-review</code> excludes DoS,
            rate limiting, resource exhaustion, outdated dependencies, missing hardening and
            theoretical races by name. Copy that block.</>,
          <>Never paste production secrets into a review, and treat your MCP servers, plugins and
            agent files as part of the attack surface you are auditing.</>,
          <>Gate hallucinated dependencies with a <code>PreToolUse</code> hook that exits 2 — the
            invented package names repeat, which is exactly what makes them registrable.</>,
          <>It supplements threat modeling, pen testing, SAST and compliance sign-off. It replaces
            none of them, and the business-logic flaws that hurt most are the ones it cannot see.</>,
        ]}
      />

      <Sources
        sources={[
          { title: "Claude Code docs — Commands reference", href: "https://code.claude.com/docs/en/commands",
            note: "the /security-review entry — a bundled skill that checks the diff for security vulnerabilities" },
          { title: "Claude Code docs — Catch security issues as Claude writes code", href: "https://code.claude.com/docs/en/security-guidance",
            note: "the security-guidance plugin: three review layers, the guidance and patterns files and their schemas, the caps, the env vars, and the statement that no layer blocks" },
          { title: "Claude Code docs — Scan your codebase for vulnerabilities", href: "https://code.claude.com/docs/en/claude-security",
            note: "the claude-security plugin, independent verifier agents, the CLAUDE-SECURITY report directory, and patches you apply yourself" },
          { title: "Claude Code docs — Security", href: "https://code.claude.com/docs/en/security",
            note: "prompt-injection safeguards, MCP security posture, and the defense-in-depth framing" },
          { title: "anthropics/claude-code-security-review", href: "https://github.com/anthropics/claude-code-security-review",
            note: "the GitHub Action, every input and output, and the security-review.md command file with its hard exclusions, precedents and confidence scoring" },
          { title: "Claude Code docs — Extend Claude with skills", href: "https://code.claude.com/docs/en/skills",
            note: "bundled skills, how a project skill of the same name replaces one, and disableBundledSkills" },
          { title: "Claude Code docs — Subagents", href: "https://code.claude.com/docs/en/sub-agents",
            note: "frontmatter reference, tool restriction as capability isolation, and memory re-enabling write tools" },
          { title: "Claude Code docs — Configure permissions", href: "https://code.claude.com/docs/en/permissions",
            note: "deny rule syntax for credential paths and network commands, and what those rules do not cover" },
          { title: "Claude Code docs — Hooks", href: "https://code.claude.com/docs/en/hooks",
            note: "the PreToolUse matcher shape, exit code 2 as the only blocking code, and the warning that hooks run with your full user permissions" },
          { title: "Claude Code docs — Best practices", href: "https://code.claude.com/docs/en/best-practices",
            note: "a reviewer prompted to find gaps will report some, and the over-engineering that follows from chasing every finding" },
          { title: "Spracklen et al. — We Have a Package for You!", href: "https://arxiv.org/abs/2406.10279",
            note: "USENIX Security 2025; 16 models, 205,474 unique hallucinated package names, 5.2% commercial and 21.7% open-source hallucination rates" },
          { title: "Automate security reviews with Claude Code", href: "https://claude.com/blog/automate-security-reviews-with-claude-code",
            note: "the original announcement of /security-review and the security review GitHub Action" },
        ]}
      />

      <PageNav href="/use-cases/security" />
    </>
  );
}
