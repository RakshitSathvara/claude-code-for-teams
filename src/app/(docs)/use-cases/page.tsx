import type { Metadata } from "next";
import Link from "next/link";
import { USE_CASES, ACCENT_VAR } from "@/lib/nav";
import { PageHeader, LinkCard, Prose, Section, Callout, PageNav, Table } from "@/components/ui";

export const metadata: Metadata = {
  title: "Use cases",
  description:
    "Twelve Claude Code playbooks organized by the job you have today — onboarding, features, TDD, review, debugging, migrations, docs, security, UI, infra, git and governance.",
};

const PRIMITIVE_MATRIX: [string, string, string][] = [
  ["Onboarding to a codebase", "/use-cases/codebase-onboarding", "CLAUDE.md · /init · read-only session"],
  ["Feature development", "/use-cases/feature-development", "Plan mode · slash command · reviewer subagent"],
  ["Test-driven development", "/use-cases/test-driven-development", "PostToolUse hook · Stop hook"],
  ["Code review", "/use-cases/code-review", "Subagent · GitHub Action · /review"],
  ["Debugging & incidents", "/use-cases/debugging", "Sentry MCP · bash tools · debugger subagent"],
  ["Refactoring & migrations", "/use-cases/refactoring-migrations", "Headless mode · fan-out · worktrees"],
  ["Documentation", "/use-cases/documentation", "Skill · PostToolUse hook"],
  ["Security review", "/use-cases/security", "/security-review · auditor subagent · deny rules"],
  ["Frontend & UI", "/use-cases/frontend-ui", "Playwright MCP · screenshots · visual loop"],
  ["Data & DevOps", "/use-cases/data-devops", "Bash allowlist · MCP · scheduled headless runs"],
  ["Git & release", "/use-cases/git-release", "Slash commands · worktrees · commit hooks"],
  ["Team standards", "/use-cases/team-governance", "Plugin · managed settings · audit hooks"],
];

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Use cases"
        title="Pick the job you have today"
        minutes={3}
        lede={
          <>
            Feature tours teach features. This section teaches <em>jobs</em>. Each page is a recipe:
            the setup files, the prompts, the checkpoints where a human has to look, and the failure
            mode that catches teams out.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="all" title="All twelve playbooks">
          <div className="grid gap-4 sm:grid-cols-2">
            {USE_CASES.map((u) => (
              <LinkCard key={u.href} item={u} />
            ))}
          </div>
        </Section>

        <Section id="matrix" title="Which primitives each one uses">
          <Prose>
            <p>
              A useful way to read this section: notice how few distinct building blocks appear.
              Twelve very different jobs, assembled out of the same six primitives. Learn the
              primitives once and every playbook becomes obvious.
            </p>
          </Prose>
          <Table
            head={["Playbook", "Primitives it leans on"]}
            rows={PRIMITIVE_MATRIX.map(([title, href, prims]) => [
              <Link key={href} href={href} className="text-fg no-underline hover:text-accent">
                {title}
              </Link>,
              <span key={`${href}-p`} className="text-[13.5px]">
                {prims}
              </span>,
            ])}
            dense
          />
        </Section>

        <Section id="teaching" title="How to teach this section">
          <Prose>
            <p>
              Do not walk a class through all twelve. Pick the three that match what your team
              shipped last quarter, run them as live demos on a real repo, and let people read the
              rest. The playbooks are written to survive being read alone.
            </p>
          </Prose>
          <Callout variant="class" title="Suggested trio by team type">
            <ul>
              <li>
                <strong>Product engineering:</strong> feature development, code review, TDD.
              </li>
              <li>
                <strong>Platform / infra:</strong> data &amp; DevOps, refactoring &amp; migrations,
                team standards.
              </li>
              <li>
                <strong>A team drowning in legacy:</strong> onboarding, debugging, documentation.
              </li>
            </ul>
          </Callout>
        </Section>

        <Section id="legend" title="Color legend">
          <Prose>
            <p>
              Each card is tinted by the primitive it depends on most, and the same colors are used
              across the whole site.
            </p>
          </Prose>
          <div className="my-5 flex flex-wrap gap-2">
            {(
              [
                ["agent", "Subagents"],
                ["skill", "Skills"],
                ["hook", "Hooks"],
                ["command", "Slash commands"],
                ["mcp", "MCP & plugins"],
                ["context", "Context & policy"],
              ] as const
            ).map(([k, label]) => (
              <span
                key={k}
                className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[12.5px] text-muted"
              >
                <span
                  aria-hidden
                  className="size-2 rounded-full"
                  style={{ background: ACCENT_VAR[k].fg }}
                />
                {label}
              </span>
            ))}
          </div>
        </Section>
      </div>

      <PageNav href="/use-cases" />
    </>
  );
}
