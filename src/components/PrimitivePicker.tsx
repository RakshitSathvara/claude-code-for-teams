"use client";

import Link from "next/link";
import { useState } from "react";

type Key = "hook" | "command" | "agent" | "skill" | "mcp" | "plugin" | "claudemd";

const RESULTS: Record<
  Key,
  { name: string; href: string; color: string; why: string; build: string }
> = {
  hook: {
    name: "A hook",
    href: "/building/hooks",
    color: "var(--c-hook)",
    why: "You need a guarantee, not a suggestion. Hooks are shell commands the harness runs on lifecycle events, so they fire whether or not the model thinks they should.",
    build: "Add it to .claude/settings.json under the event you care about.",
  },
  command: {
    name: "A slash command / user-invoked skill",
    href: "/building/slash-commands",
    color: "var(--c-command)",
    why: "You want to fire it deliberately, by name, with arguments. Keeping it out of the model's hands makes it predictable and keeps it from triggering when you did not want it.",
    build: "Create .claude/commands/<name>.md, or a skill with disable-model-invocation: true.",
  },
  agent: {
    name: "A subagent",
    href: "/building/subagents",
    color: "var(--c-agent)",
    why: "The job involves reading a lot to produce a little. A subagent burns its own context window on the search and hands your main thread the conclusion.",
    build: "Create .claude/agents/<name>.md with a description, a tool allowlist and a system prompt.",
  },
  skill: {
    name: "A skill",
    href: "/building/skills",
    color: "var(--c-skill)",
    why: "It is procedural knowledge that only matters sometimes. Skills cost roughly a line of context until Claude decides they are relevant, then load in full.",
    build: "Create .claude/skills/<name>/SKILL.md with a description that names the trigger conditions.",
  },
  mcp: {
    name: "An MCP server",
    href: "/building/mcp",
    color: "var(--c-mcp)",
    why: "Claude needs to reach a system it cannot drive from a shell — or one where a purpose-built tool beats scraping a CLI.",
    build: "claude mcp add, or commit a .mcp.json so the whole team gets it.",
  },
  plugin: {
    name: "A plugin",
    href: "/building/plugins",
    color: "var(--c-mcp)",
    why: "The problem is not capability, it is distribution. A plugin bundles commands, agents, skills, hooks and MCP servers into one installable unit.",
    build: "Package the .claude/ pieces you already have and publish a marketplace entry.",
  },
  claudemd: {
    name: "A line in CLAUDE.md",
    href: "/foundations/context",
    color: "var(--c-context)",
    why: "It is a short, always-relevant fact — the package manager you use, the command that runs tests. Do not build machinery for something a sentence solves.",
    build: "Add it with the # shortcut, or edit ./CLAUDE.md directly. Keep it under a page.",
  },
};

type Question = {
  id: string;
  q: string;
  options: { label: string; hint?: string; next?: string; result?: Key }[];
};

const QUESTIONS: Record<string, Question> = {
  start: {
    id: "start",
    q: "What are you trying to fix?",
    options: [
      {
        label: "Claude keeps forgetting a fact about our repo",
        hint: "wrong package manager, wrong test command",
        next: "fact",
      },
      {
        label: "Claude does a multi-step procedure inconsistently",
        hint: "our release process, our API conventions",
        next: "procedure",
      },
      {
        label: "Something must happen every time and sometimes does not",
        hint: "formatting, tests, blocking a protected file",
        result: "hook",
      },
      {
        label: "Claude cannot see or reach a system it needs",
        hint: "Sentry, a database, a browser, Jira",
        result: "mcp",
      },
    ],
  },
  fact: {
    id: "fact",
    q: "Is it one or two sentences, and true in essentially every session?",
    options: [
      { label: "Yes — it is a short, always-relevant fact", result: "claudemd" },
      {
        label: "No — it is pages of reference material",
        hint: "an API surface, a style guide, a schema",
        result: "skill",
      },
    ],
  },
  procedure: {
    id: "procedure",
    q: "Who should decide when it runs?",
    options: [
      {
        label: "Claude, when it notices the task calls for it",
        result: "skill",
      },
      {
        label: "Me, explicitly, by typing something",
        result: "command",
      },
      {
        label: "It is a big investigation that would flood my context",
        hint: "audit the whole repo, review a 900-line diff",
        result: "agent",
      },
      {
        label: "Everyone on the team, from one install",
        result: "plugin",
      },
    ],
  },
};

export function PrimitivePicker() {
  const [path, setPath] = useState<string[]>(["start"]);
  const [result, setResult] = useState<Key | null>(null);

  const currentId = path[path.length - 1];
  const question = QUESTIONS[currentId];

  function reset() {
    setPath(["start"]);
    setResult(null);
  }

  return (
    <div className="my-7 overflow-hidden rounded-xl border border-line bg-surface-2">
      <div className="flex items-center gap-3 border-b border-line bg-surface px-4 py-2.5">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">
          Interactive · which primitive?
        </p>
        {(result || path.length > 1) && (
          <button
            type="button"
            onClick={reset}
            className="ml-auto text-[12px] text-muted underline underline-offset-2 hover:text-fg"
          >
            Start over
          </button>
        )}
      </div>

      <div className="p-5">
        {result ? (
          <div>
            <p
              className="text-[13px] font-semibold uppercase tracking-wider"
              style={{ color: RESULTS[result].color }}
            >
              Reach for
            </p>
            <h4 className="mt-1 text-xl font-semibold text-fg">{RESULTS[result].name}</h4>
            <p className="mt-3 text-[14.5px] leading-relaxed text-muted">{RESULTS[result].why}</p>
            <p className="mt-3 rounded-lg border border-line bg-surface px-3 py-2 font-mono text-[12.5px] text-fg">
              {RESULTS[result].build}
            </p>
            <Link
              href={RESULTS[result].href}
              className="mt-4 inline-block text-[13.5px] font-medium no-underline"
              style={{ color: RESULTS[result].color }}
            >
              Read the deep dive →
            </Link>
          </div>
        ) : (
          <div>
            <h4 className="text-[15px] font-semibold text-fg">{question.q}</h4>
            <div className="mt-3 space-y-2">
              {question.options.map((o) => (
                <button
                  key={o.label}
                  type="button"
                  onClick={() => {
                    if (o.result) setResult(o.result);
                    else if (o.next) setPath((p) => [...p, o.next!]);
                  }}
                  className="group flex w-full items-start gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-left transition hover:border-line-strong hover:shadow-[var(--shadow-sm)]"
                >
                  <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-line-strong transition group-hover:bg-accent" />
                  <span>
                    <span className="block text-[14px] font-medium text-fg">{o.label}</span>
                    {o.hint && (
                      <span className="mt-0.5 block text-[12.5px] text-faint">{o.hint}</span>
                    )}
                  </span>
                </button>
              ))}
            </div>
            {path.length > 1 && (
              <button
                type="button"
                onClick={() => setPath((p) => p.slice(0, -1))}
                className="mt-4 text-[12.5px] text-faint hover:text-muted"
              >
                ← Back
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
