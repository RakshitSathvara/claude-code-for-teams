import Link from "next/link";
import { NAV, USE_CASES, ACCENT_VAR } from "@/lib/nav";
import { LinkCard } from "@/components/ui";
import { Transcript } from "@/components/CodeBlock";

const PRIMITIVES = [
  {
    name: "Subagents",
    href: "/building/subagents",
    accent: "agent" as const,
    one: "A specialist with its own context window",
    detail:
      "Delegate a bounded job — review this diff, hunt this bug — to an agent with its own system prompt and tool allowlist. The main thread gets the answer, not the 40 files it read.",
    file: ".claude/agents/code-reviewer.md",
  },
  {
    name: "Skills",
    href: "/building/skills",
    accent: "skill" as const,
    one: "Knowledge Claude loads only when it's relevant",
    detail:
      "A folder with a SKILL.md that teaches a procedure — your release process, your API conventions. Only the name and description sit in context until the moment it's needed.",
    file: ".claude/skills/release/SKILL.md",
  },
  {
    name: "Hooks",
    href: "/building/hooks",
    accent: "hook" as const,
    one: "Shell commands that fire on lifecycle events",
    detail:
      "Deterministic guarantees, not polite requests. Format after every edit, block writes to .env, run the test suite when the agent says it's done.",
    file: ".claude/settings.json",
  },
];

const AUDIENCE = [
  {
    q: "I've never opened it",
    a: "Start with the mental model and a 10-minute first session.",
    href: "/foundations/what-is-claude-code",
  },
  {
    q: "I use it, but results are inconsistent",
    a: "The problem is almost always context and workflow, not prompting.",
    href: "/foundations/core-loop",
  },
  {
    q: "I want to automate my team's standards",
    a: "Hooks give you guarantees; plugins ship them to everyone.",
    href: "/building/hooks",
  },
  {
    q: "I'm running the training",
    a: "Take the syllabus, the labs and the rollout plan.",
    href: "/teaching/curriculum",
  },
];

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-5xl">
      {/* Hero ---------------------------------------------------------------- */}
      <section className="animate-rise">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">
          Internal enablement · Engineering
        </p>
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-[1.08] tracking-[-0.025em] text-fg sm:text-[3.4rem]">
          Stop prompting.
          <br />
          Start building the <span className="text-accent">system</span> around the agent.
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
          Most teams plateau at &ldquo;autocomplete with a chat box.&rdquo; The teams that get
          compounding value do something different: they encode their standards into{" "}
          <strong className="font-semibold text-fg">subagents, skills and hooks</strong>, commit them
          to the repo, and let every engineer inherit the same setup. This is the course for that —
          researched from Anthropic&rsquo;s own docs and engineering write-ups, and from how
          practitioners actually work.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href="/foundations/what-is-claude-code"
            className="rounded-lg bg-accent px-4 py-2.5 text-[14px] font-medium text-accent-fg no-underline transition hover:opacity-90"
          >
            Start the course →
          </Link>
          <Link
            href="/use-cases"
            className="rounded-lg border border-line bg-surface px-4 py-2.5 text-[14px] font-medium text-fg no-underline transition hover:border-line-strong"
          >
            Jump to a use case
          </Link>
          <Link
            href="/labs"
            className="rounded-lg px-4 py-2.5 text-[14px] font-medium text-muted no-underline transition hover:text-fg"
          >
            12 hands-on labs
          </Link>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[1.05fr_1fr] lg:items-start">
          <Transcript
            title="~/checkout-service — claude"
            lines={[
              { kind: "user", text: "why does the retry loop double-charge on timeout?" },
              { kind: "tool", text: "Search(pattern: \"retry|idempot\") · 6 matches" },
              { kind: "tool", text: "Read(payments/client.ts, payments/retry.ts)" },
              {
                kind: "claude",
                text: "The idempotency key is regenerated inside the retry closure, so",
              },
              { kind: "claude", text: "attempt 2 looks like a new charge to the PSP. Fix in 3 lines." },
              { kind: "note", text: "…plan mode, then edits, then the post-edit hook runs the tests" },
              { kind: "tool", text: "Bash(npm test -- payments) · 24 passed" },
            ]}
            caption="The interesting part isn't the answer — it's that the test run was not the model's idea. A PostToolUse hook forced it."
          />

          <div className="grid gap-3">
            {AUDIENCE.map((a) => (
              <Link
                key={a.href}
                href={a.href}
                className="group flex items-start gap-4 rounded-xl border border-line bg-surface p-4 no-underline transition hover:border-line-strong hover:shadow-[var(--shadow-sm)]"
              >
                <span className="mt-1 font-mono text-[11px] text-faint">&gt;</span>
                <span className="min-w-0">
                  <span className="block text-[14.5px] font-medium text-fg">{a.q}</span>
                  <span className="mt-1 block text-[13.5px] leading-relaxed text-muted">{a.a}</span>
                </span>
                <span className="ml-auto self-center text-faint transition group-hover:translate-x-0.5 group-hover:text-accent">
                  →
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Primitives ---------------------------------------------------------- */}
      <section className="mt-20 border-t border-line pt-12">
        <h2 className="text-2xl font-semibold tracking-[-0.015em] text-fg">
          Three primitives do most of the work
        </h2>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted">
          Slash commands, MCP servers and plugins matter too — but if your team only learns three
          things this quarter, learn these. They map cleanly onto{" "}
          <em>who does the work</em>, <em>what they know</em>, and <em>what is guaranteed</em>.
        </p>
        <div className="mt-7 grid gap-4 md:grid-cols-3">
          {PRIMITIVES.map((p) => {
            const c = ACCENT_VAR[p.accent];
            return (
              <Link
                key={p.name}
                href={p.href}
                className="group relative flex flex-col overflow-hidden rounded-xl border border-line bg-surface p-5 no-underline shadow-[var(--shadow-sm)] transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)]"
              >
                <span
                  aria-hidden
                  className="absolute inset-x-0 top-0 h-[3px]"
                  style={{ background: c.fg }}
                />
                <h3 className="text-[16px] font-semibold text-fg">{p.name}</h3>
                <p className="mt-1 text-[13px] font-medium" style={{ color: c.fg }}>
                  {p.one}
                </p>
                <p className="mt-3 flex-1 text-[14px] leading-relaxed text-muted">{p.detail}</p>
                <code className="mt-4 block truncate rounded-md border border-line bg-surface-2 px-2 py-1.5 font-mono text-[11.5px] text-faint">
                  {p.file}
                </code>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Use cases ----------------------------------------------------------- */}
      <section className="mt-20 border-t border-line pt-12">
        <div className="flex flex-wrap items-baseline gap-3">
          <h2 className="text-2xl font-semibold tracking-[-0.015em] text-fg">
            Pick the job you have today
          </h2>
          <Link href="/use-cases" className="text-[13.5px] font-medium text-accent no-underline">
            See all {USE_CASES.length} →
          </Link>
        </div>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {USE_CASES.slice(0, 6).map((u) => (
            <LinkCard key={u.href} item={u} />
          ))}
        </div>
      </section>

      {/* Full contents ------------------------------------------------------- */}
      <section className="mt-20 border-t border-line pt-12">
        <h2 className="text-2xl font-semibold tracking-[-0.015em] text-fg">Everything in the course</h2>
        <div className="mt-7 space-y-8">
          {NAV.map((group) => (
            <div key={group.id} className="grid gap-4 sm:grid-cols-[210px_1fr]">
              <div>
                <h3 className="text-[14px] font-semibold text-fg">{group.title}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-faint">{group.summary}</p>
              </div>
              <ul className="grid gap-px overflow-hidden rounded-xl border border-line bg-line">
                {group.items.map((item) => {
                  const c = ACCENT_VAR[item.accent ?? "accent"];
                  return (
                    <li key={item.href} className="bg-surface">
                      <Link
                        href={item.href}
                        className="flex items-baseline gap-3 px-4 py-2.5 no-underline transition hover:bg-surface-2"
                      >
                        <span
                          aria-hidden
                          className="size-1.5 shrink-0 translate-y-[-2px] rounded-full"
                          style={{ background: c.fg }}
                        />
                        <span className="text-[14px] font-medium text-fg">{item.title}</span>
                        <span className="hidden truncate text-[13px] text-faint sm:block">
                          {item.blurb}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <footer className="mt-20 border-t border-line py-8 text-[13px] leading-relaxed text-faint">
        <p>
          Built as internal enablement material. Claude Code ships fast — every page lists its
          sources, and{" "}
          <Link href="/reference/sources" className="text-muted underline underline-offset-4">
            /reference/sources
          </Link>{" "}
          collects them. Verify against the official docs before you teach anything load-bearing.
        </p>
      </footer>
    </div>
  );
}
