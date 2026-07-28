import type { ReactNode } from "react";

/* -------------------------------------------------------------------------- */
/* Shared frame                                                                */
/* -------------------------------------------------------------------------- */

export function Figure({
  title,
  caption,
  children,
}: {
  title?: string;
  caption?: string;
  children: ReactNode;
}) {
  return (
    <figure className="my-7 overflow-hidden rounded-xl border border-line bg-surface-2">
      {title && (
        <div className="border-b border-line bg-surface px-4 py-2.5">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">{title}</p>
        </div>
      )}
      <div className="scrollbar-thin overflow-x-auto p-5">{children}</div>
      {caption && (
        <figcaption className="border-t border-line bg-surface px-4 py-2.5 text-[12.5px] leading-relaxed text-faint">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* The agent loop                                                              */
/* -------------------------------------------------------------------------- */

const LOOP_STEPS = [
  { n: "1", label: "You state a goal", sub: "a prompt, a slash command, a ticket" },
  { n: "2", label: "Claude gathers context", sub: "grep, read files, run commands, call MCP tools" },
  { n: "3", label: "Claude proposes actions", sub: "edits, bash, subagent delegation" },
  { n: "4", label: "Permissions gate them", sub: "allow / ask / deny — hooks can also veto" },
  { n: "5", label: "Results feed back in", sub: "test output, type errors, hook messages" },
];

export function AgentLoop() {
  return (
    <Figure
      title="The loop, once per turn"
      caption="Everything you configure — CLAUDE.md, permissions, hooks, agents, skills — is an intervention at one of these five points. That is the whole mental model."
    >
      <ol className="flex min-w-[640px] items-stretch gap-2">
        {LOOP_STEPS.map((s, i) => (
          <li key={s.n} className="relative flex-1">
            <div className="h-full rounded-lg border border-line bg-surface p-3.5">
              <span className="font-mono text-[11px] font-semibold text-accent">{s.n}</span>
              <p className="mt-1.5 text-[13px] font-semibold leading-snug text-fg">{s.label}</p>
              <p className="mt-1 text-[11.5px] leading-snug text-faint">{s.sub}</p>
            </div>
            {i < LOOP_STEPS.length - 1 && (
              <span
                aria-hidden
                className="absolute -right-[11px] top-1/2 z-10 -translate-y-1/2 text-faint"
              >
                →
              </span>
            )}
          </li>
        ))}
      </ol>
      <p className="mt-3 text-center font-mono text-[11px] text-faint">
        ↻ repeats until the goal is met, you interrupt, or it hits a limit
      </p>
    </Figure>
  );
}

/* -------------------------------------------------------------------------- */
/* Context window budget                                                       */
/* -------------------------------------------------------------------------- */

const CONTEXT_ROWS: { label: string; pct: number; color: string; note: string }[] = [
  { label: "System prompt & tool definitions", pct: 14, color: "var(--fg-faint)", note: "fixed cost, grows with every MCP server you add" },
  { label: "CLAUDE.md (all levels, merged)", pct: 8, color: "var(--c-context)", note: "you control this — keep it tight" },
  { label: "Skill metadata (name + description only)", pct: 3, color: "var(--c-skill)", note: "bodies load on demand" },
  { label: "Files, greps and command output", pct: 45, color: "var(--c-command)", note: "the biggest and least disciplined consumer" },
  { label: "Conversation so far", pct: 20, color: "var(--accent)", note: "grows every turn; /clear resets it" },
  { label: "Headroom", pct: 10, color: "var(--border)", note: "when this hits zero, quality falls off a cliff" },
];

export function ContextBudget() {
  return (
    <Figure
      title="Where the context window actually goes"
      caption="Illustrative proportions, not measured values — run /context in your own session for the real numbers. The lesson holds either way: file reads and conversation history dominate, which is why /clear and subagents beat clever prompting."
    >
      <div className="min-w-[520px]">
        <div className="flex h-9 overflow-hidden rounded-lg border border-line">
          {CONTEXT_ROWS.map((r) => (
            <div
              key={r.label}
              style={{ width: `${r.pct}%`, background: r.color }}
              className="h-full"
              title={`${r.label} — ${r.pct}%`}
            />
          ))}
        </div>
        <ul className="mt-4 space-y-2">
          {CONTEXT_ROWS.map((r) => (
            <li key={r.label} className="flex items-baseline gap-3 text-[13px]">
              <span
                aria-hidden
                className="size-2.5 shrink-0 translate-y-[1px] rounded-sm"
                style={{ background: r.color }}
              />
              <span className="w-[16ch] shrink-0 font-mono text-[11.5px] text-faint">{r.pct}%</span>
              <span className="font-medium text-fg">{r.label}</span>
              <span className="text-faint">— {r.note}</span>
            </li>
          ))}
        </ul>
      </div>
    </Figure>
  );
}

/* -------------------------------------------------------------------------- */
/* Delegation                                                                  */
/* -------------------------------------------------------------------------- */

export function DelegationDiagram() {
  return (
    <Figure
      title="Why a subagent saves context"
      caption="The subagent burns its own window on exploration and hands back a conclusion. Your main thread pays for the summary, not the search — but it also never sees the details, so the summary has to be good."
    >
      <div className="grid min-w-[560px] grid-cols-[1fr_auto_1fr] items-center gap-4">
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-accent">
            Main thread
          </p>
          <ul className="mt-3 space-y-1.5 text-[12.5px] text-muted">
            <li>· your task &amp; conversation</li>
            <li>· CLAUDE.md</li>
            <li>· the files you&rsquo;re editing</li>
            <li className="font-medium text-ok">· ← &ldquo;3 issues found, here they are&rdquo;</li>
          </ul>
        </div>

        <div className="flex flex-col items-center gap-1 text-faint">
          <span className="font-mono text-[11px]">delegate</span>
          <span className="text-lg">⇄</span>
          <span className="font-mono text-[11px]">report</span>
        </div>

        <div className="rounded-xl border border-dashed border-agent/60 bg-agent-soft p-4">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-agent">
            Subagent · fresh window
          </p>
          <ul className="mt-3 space-y-1.5 text-[12.5px] text-muted">
            <li>· its own system prompt</li>
            <li>· only the tools you allowed</li>
            <li>· 40 files read, 12 greps run</li>
            <li className="text-faint">· discarded when it finishes</li>
          </ul>
        </div>
      </div>
    </Figure>
  );
}

/* -------------------------------------------------------------------------- */
/* Hook lifecycle                                                              */
/* -------------------------------------------------------------------------- */

const CADENCES: {
  cadence: string;
  note: string;
  events: { event: string; when: string; blocks?: string }[];
}[] = [
  {
    cadence: "Once per session",
    note: "setup and teardown",
    events: [
      { event: "SessionStart", when: "session begins or resumes", blocks: "can inject context" },
      { event: "SessionEnd", when: "session terminates" },
    ],
  },
  {
    cadence: "Once per turn",
    note: "the human-facing boundary",
    events: [
      {
        event: "UserPromptSubmit",
        when: "you submit a prompt, before Claude sees it",
        blocks: "can block or add context",
      },
      { event: "Stop", when: "Claude finishes responding", blocks: "can force it to continue" },
      { event: "StopFailure", when: "the turn ends on an API error" },
    ],
  },
  {
    cadence: "Every tool call",
    note: "inside the agentic loop — where the guarantees live",
    events: [
      { event: "PreToolUse", when: "before a tool call executes", blocks: "can deny the call" },
      { event: "PostToolUse", when: "after a tool call succeeds", blocks: "can feed output back" },
      { event: "PostToolUseFailure", when: "after a tool call fails" },
    ],
  },
];

export function HookLifecycle() {
  return (
    <Figure
      title="The three cadences — start here, not with the full event list"
      caption="Claude Code documents roughly 30 hook events (SubagentStart, PermissionRequest, FileChanged, PreCompact, WorktreeCreate and more). Nobody learns 30. Teach the cadences, then look up the specific event when a need appears."
    >
      <div className="min-w-[560px] space-y-4">
        {CADENCES.map((c) => (
          <div key={c.cadence} className="rounded-lg border border-line bg-surface p-4">
            <p className="text-[13px] font-semibold text-hook">
              {c.cadence}
              <span className="ml-2 font-normal text-faint">— {c.note}</span>
            </p>
            <ul className="mt-3 space-y-1.5">
              {c.events.map((e) => (
                <li key={e.event} className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
                  <code className="font-mono font-semibold text-fg">{e.event}</code>
                  <span className="text-muted">{e.when}</span>
                  {e.blocks && (
                    <span className="rounded bg-hook-soft px-1.5 py-0.5 text-[11px] text-hook">
                      {e.blocks}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Figure>
  );
}

/* -------------------------------------------------------------------------- */
/* Which primitive?                                                            */
/* -------------------------------------------------------------------------- */

const DECISIONS: {
  q: string;
  yes: string;
  href: string;
  accent: string;
}[] = [
  {
    q: "Must it happen every single time, whether or not the model agrees?",
    yes: "Hook",
    href: "/building/hooks",
    accent: "var(--c-hook)",
  },
  {
    q: "Do you want to trigger it yourself, by name, with arguments?",
    yes: "Slash command",
    href: "/building/slash-commands",
    accent: "var(--c-command)",
  },
  {
    q: "Is it a big job that would flood your context with intermediate reading?",
    yes: "Subagent",
    href: "/building/subagents",
    accent: "var(--c-agent)",
  },
  {
    q: "Is it knowledge or a procedure Claude should pull in when it becomes relevant?",
    yes: "Skill",
    href: "/building/skills",
    accent: "var(--c-skill)",
  },
  {
    q: "Does it need to reach a system Claude can't touch from a shell?",
    yes: "MCP server",
    href: "/building/mcp",
    accent: "var(--c-mcp)",
  },
  {
    q: "Do you need to hand the whole bundle to 200 engineers?",
    yes: "Plugin",
    href: "/building/plugins",
    accent: "var(--c-mcp)",
  },
];

export function PrimitiveDecisionTree() {
  return (
    <Figure
      title="Ask these in order — take the first yes"
      caption="Order matters. Most teams reach for a subagent when a hook would have been simpler, cheaper and actually guaranteed."
    >
      <ol className="min-w-[520px] space-y-2">
        {DECISIONS.map((d, i) => (
          <li key={d.yes} className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3">
            <span className="font-mono text-[11px] text-faint">{String(i + 1).padStart(2, "0")}</span>
            <span className="flex-1 text-[13.5px] leading-snug text-fg">{d.q}</span>
            <span aria-hidden className="text-faint">
              →
            </span>
            <a
              href={d.href}
              className="shrink-0 rounded-md px-2.5 py-1 text-[12.5px] font-semibold no-underline"
              style={{ color: d.accent, background: "color-mix(in oklab, currentColor 12%, transparent)" }}
            >
              {d.yes}
            </a>
          </li>
        ))}
      </ol>
    </Figure>
  );
}

/* -------------------------------------------------------------------------- */
/* Config precedence                                                           */
/* -------------------------------------------------------------------------- */

export function PrecedenceStack({
  title,
  caption,
  layers,
}: {
  title: string;
  caption?: string;
  layers: { label: string; path: string; note: string }[];
}) {
  return (
    <Figure title={title} caption={caption}>
      <div className="min-w-[480px] space-y-1.5">
        <p className="mb-2 text-center font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">
          highest precedence
        </p>
        {layers.map((l, i) => (
          <div
            key={l.path}
            className="flex items-baseline gap-3 rounded-lg border border-line bg-surface px-4 py-2.5"
            style={{ marginInline: `${i * 10}px` }}
          >
            <span className="w-[9ch] shrink-0 text-[12.5px] font-semibold text-fg">{l.label}</span>
            <code className="shrink-0 font-mono text-[12px] text-accent">{l.path}</code>
            <span className="text-[12.5px] text-faint">{l.note}</span>
          </div>
        ))}
        <p className="pt-2 text-center font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">
          lowest precedence
        </p>
      </div>
    </Figure>
  );
}
