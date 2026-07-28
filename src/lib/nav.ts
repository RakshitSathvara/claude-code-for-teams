/**
 * Single source of truth for the sitemap.
 *
 * Everything else — sidebar, mobile nav, command palette, prev/next footer,
 * the home-page directory and the use-case index — is derived from this array,
 * so adding a page here wires it up everywhere.
 */

export type Accent =
  | "accent"
  | "agent"
  | "skill"
  | "hook"
  | "command"
  | "mcp"
  | "context";

export type NavItem = {
  href: string;
  title: string;
  /** Shown under the title in cards, palettes and indexes. */
  blurb: string;
  /** Primitive color used for badges and rails. */
  accent?: Accent;
  /** Rough time to work through the page in a class setting. */
  minutes?: number;
  /** Extra search terms for the ⌘K palette. */
  keywords?: string[];
};

export type NavGroup = {
  id: string;
  title: string;
  /** One line describing what the whole group is for. */
  summary: string;
  items: NavItem[];
};

export const NAV: NavGroup[] = [
  {
    id: "start",
    title: "Start here",
    summary: "What the tool is, how to install it, and how a session actually flows.",
    items: [
      {
        href: "/foundations/what-is-claude-code",
        title: "What Claude Code is",
        blurb:
          "An agentic coding tool that lives in your terminal, IDE and browser — and the mental model that makes it click.",
        accent: "accent",
        minutes: 12,
        keywords: ["overview", "mental model", "agent loop", "terminal", "ide"],
      },
      {
        href: "/foundations/setup",
        title: "Install & set up",
        blurb:
          "Install paths, authentication, IDE extensions, /doctor, and a 10-minute first session that proves it works.",
        accent: "accent",
        minutes: 15,
        keywords: ["install", "npm", "login", "vs code", "jetbrains", "auth", "setup"],
      },
      {
        href: "/foundations/core-loop",
        title: "The core working loop",
        blurb:
          "Explore → plan → code → verify → commit. The single habit that separates good results from slop.",
        accent: "accent",
        minutes: 18,
        keywords: ["workflow", "plan mode", "tdd", "explore plan code commit"],
      },
      {
        href: "/foundations/choosing",
        title: "Which primitive do I use?",
        blurb:
          "A decision rule for agents vs. skills vs. hooks vs. slash commands vs. MCP — with a flowchart you can teach from.",
        accent: "accent",
        minutes: 10,
        keywords: ["decision", "compare", "flowchart", "when to use"],
      },
    ],
  },
  {
    id: "control",
    title: "Context & control",
    summary: "The two things that decide whether an agent is useful or dangerous.",
    items: [
      {
        href: "/foundations/context",
        title: "CLAUDE.md & context engineering",
        blurb:
          "Memory hierarchy, imports, /compact vs /clear, and how to keep a long session from rotting.",
        accent: "context",
        minutes: 20,
        keywords: ["claude.md", "memory", "compact", "clear", "context window", "init"],
      },
      {
        href: "/foundations/permissions",
        title: "Permissions & safety",
        blurb:
          "Allow/ask/deny rules, permission modes, sandboxing, and what to do about --dangerously-skip-permissions.",
        accent: "context",
        minutes: 18,
        keywords: ["permissions", "security", "sandbox", "settings.json", "deny", "yolo"],
      },
    ],
  },
  {
    id: "build",
    title: "Build the primitives",
    summary: "One deep dive per building block, each with copy-paste-ready files.",
    items: [
      {
        href: "/building/subagents",
        title: "Subagents",
        blurb:
          "Specialists with their own context window, system prompt and tool allowlist. Format, delegation, cost.",
        accent: "agent",
        minutes: 25,
        keywords: ["subagent", "agents", "task tool", "delegation", ".claude/agents"],
      },
      {
        href: "/building/skills",
        title: "Agent Skills",
        blurb:
          "SKILL.md, progressive disclosure, and writing a description that actually triggers.",
        accent: "skill",
        minutes: 25,
        keywords: ["skills", "skill.md", "progressive disclosure", "frontmatter"],
      },
      {
        href: "/building/hooks",
        title: "Hooks",
        blurb:
          "Deterministic shell commands on lifecycle events. Every event, the JSON contract, and 12 working recipes.",
        accent: "hook",
        minutes: 30,
        keywords: ["hooks", "pretooluse", "posttooluse", "settings.json", "exit code 2"],
      },
      {
        href: "/building/slash-commands",
        title: "Slash commands",
        blurb:
          "Turn a repeated prompt into a versioned team command with arguments, bash injection and file refs.",
        accent: "command",
        minutes: 18,
        keywords: ["slash commands", "prompts", "$ARGUMENTS", ".claude/commands"],
      },
      {
        href: "/building/mcp",
        title: "MCP servers",
        blurb:
          "Give Claude your real tools — GitHub, Sentry, Playwright, Postgres — plus the token cost nobody mentions.",
        accent: "mcp",
        minutes: 22,
        keywords: ["mcp", "model context protocol", ".mcp.json", "servers", "integrations"],
      },
      {
        href: "/building/plugins",
        title: "Plugins & marketplaces",
        blurb:
          "Package your commands, agents, skills, hooks and MCP servers into one installable unit for the team.",
        accent: "mcp",
        minutes: 18,
        keywords: ["plugins", "marketplace", "distribution", "plugin.json"],
      },
      {
        href: "/building/orchestration",
        title: "Orchestration & automation",
        blurb:
          "Parallel agents, git worktrees, headless mode, GitHub Actions and the SDK — Claude Code without a human at the keyboard.",
        accent: "agent",
        minutes: 28,
        keywords: ["headless", "worktrees", "ci", "github actions", "sdk", "parallel", "-p"],
      },
    ],
  },
  {
    id: "use-cases",
    title: "Use cases",
    summary: "One page per job-to-be-done, each a runnable recipe rather than a description.",
    items: [
      {
        href: "/use-cases",
        title: "All use cases",
        blurb: "The index — pick by the job you have today.",
        accent: "accent",
        minutes: 3,
        keywords: ["index", "directory", "playbooks"],
      },
      {
        href: "/use-cases/codebase-onboarding",
        title: "Onboarding to a codebase",
        blurb: "Turn a week of ramp-up into an afternoon of guided questions and a written map.",
        accent: "context",
        minutes: 15,
        keywords: ["onboarding", "legacy", "architecture", "ramp up", "/init"],
      },
      {
        href: "/use-cases/feature-development",
        title: "Feature development",
        blurb: "Ticket to merged PR: plan mode, implementation, verification, review.",
        accent: "accent",
        minutes: 20,
        keywords: ["feature", "ticket", "pr", "plan mode", "implementation"],
      },
      {
        href: "/use-cases/test-driven-development",
        title: "Test-driven development",
        blurb: "The workflow Claude is genuinely best at — and a hook that stops it cheating.",
        accent: "hook",
        minutes: 18,
        keywords: ["tdd", "tests", "coverage", "red green refactor", "tdd guard"],
      },
      {
        href: "/use-cases/code-review",
        title: "Code review",
        blurb: "A reviewer subagent locally, a review bot in CI, and how to keep both from crying wolf.",
        accent: "agent",
        minutes: 18,
        keywords: ["review", "pr", "github action", "reviewer agent", "/review"],
      },
      {
        href: "/use-cases/debugging",
        title: "Debugging & incident response",
        blurb: "Stack trace to root cause, log triage, git bisect, and on-call with Sentry MCP.",
        accent: "mcp",
        minutes: 18,
        keywords: ["debug", "incident", "oncall", "sentry", "bisect", "stack trace"],
      },
      {
        href: "/use-cases/refactoring-migrations",
        title: "Refactoring & migrations",
        blurb: "Hundreds of files, one pattern: the fan-out recipe that keeps diffs reviewable.",
        accent: "agent",
        minutes: 20,
        keywords: ["refactor", "migration", "codemod", "upgrade", "batch", "fan out"],
      },
      {
        href: "/use-cases/documentation",
        title: "Documentation",
        blurb: "Generate docs people actually read, then hook them so they never go stale.",
        accent: "skill",
        minutes: 15,
        keywords: ["docs", "readme", "adr", "changelog", "docstrings"],
      },
      {
        href: "/use-cases/security",
        title: "Security review",
        blurb: "/security-review, an auditor subagent, and triaging findings without drowning in false positives.",
        accent: "context",
        minutes: 18,
        keywords: ["security", "vulnerability", "audit", "sast", "secrets"],
      },
      {
        href: "/use-cases/frontend-ui",
        title: "Frontend & UI work",
        blurb: "Give the agent eyes: screenshots, Playwright MCP, design references and visual iteration.",
        accent: "mcp",
        minutes: 18,
        keywords: ["frontend", "ui", "playwright", "screenshot", "figma", "visual"],
      },
      {
        href: "/use-cases/data-devops",
        title: "Data & DevOps",
        blurb: "Pipelines, Kubernetes, Terraform and dashboards — how Anthropic's own infra teams use it.",
        accent: "command",
        minutes: 18,
        keywords: ["data", "devops", "kubernetes", "terraform", "sql", "pipeline", "infra"],
      },
      {
        href: "/use-cases/git-release",
        title: "Git & release workflow",
        blurb: "Commits, PR descriptions, changelogs, conflict resolution and worktree parallelism.",
        accent: "command",
        minutes: 15,
        keywords: ["git", "commit", "pr", "changelog", "rebase", "conflict", "worktree"],
      },
      {
        href: "/use-cases/team-governance",
        title: "Team standards & governance",
        blurb: "Shared config, managed settings, audit hooks and cost control for a whole engineering org.",
        accent: "context",
        minutes: 22,
        keywords: ["governance", "enterprise", "policy", "cost", "audit", "standards", "team"],
      },
    ],
  },
  {
    id: "teach",
    title: "Run the class",
    summary: "Everything the instructor needs: labs, a schedule, and the failure modes to pre-empt.",
    items: [
      {
        href: "/labs",
        title: "Hands-on labs",
        blurb: "Twelve exercises with objectives, steps and success criteria. Bring a laptop.",
        accent: "accent",
        minutes: 240,
        keywords: ["labs", "exercises", "workshop", "hands on", "practice"],
      },
      {
        href: "/teaching/curriculum",
        title: "Class curriculum",
        blurb: "A four-session syllabus and a one-day intensive, with timings and learning objectives.",
        accent: "accent",
        minutes: 15,
        keywords: ["curriculum", "syllabus", "agenda", "schedule", "training"],
      },
      {
        href: "/teaching/rollout",
        title: "Rollout playbook",
        blurb: "Pilot to org-wide: licensing, golden-path repos, champions, metrics and what the evidence says.",
        accent: "accent",
        minutes: 20,
        keywords: ["rollout", "adoption", "pilot", "metrics", "roi", "change management"],
      },
      {
        href: "/teaching/pitfalls",
        title: "Pitfalls & anti-patterns",
        blurb: "The honest list: where this goes wrong, what it costs, and how to answer the sceptic in row three.",
        accent: "accent",
        minutes: 15,
        keywords: ["pitfalls", "anti-patterns", "mistakes", "criticism", "risks", "slop"],
      },
    ],
  },
  {
    id: "reference",
    title: "Reference",
    summary: "Print these.",
    items: [
      {
        href: "/reference/cheatsheet",
        title: "Cheatsheet",
        blurb: "Commands, shortcuts, file locations, frontmatter fields and hook events on one page.",
        accent: "accent",
        minutes: 5,
        keywords: ["cheatsheet", "reference", "shortcuts", "quick", "commands"],
      },
      {
        href: "/reference/sources",
        title: "Sources",
        blurb: "Every claim on this site, traced back to primary docs and named practitioners.",
        accent: "accent",
        minutes: 5,
        keywords: ["sources", "links", "bibliography", "further reading", "docs"],
      },
    ],
  },
];

/** Flat, ordered list of every page — drives prev/next and the palette. */
export const ALL_PAGES: NavItem[] = NAV.flatMap((g) => g.items);

export function findGroup(href: string): NavGroup | undefined {
  return NAV.find((g) => g.items.some((i) => i.href === href));
}

export function findItem(href: string): NavItem | undefined {
  return ALL_PAGES.find((i) => i.href === href);
}

export function neighbours(href: string): { prev?: NavItem; next?: NavItem } {
  const i = ALL_PAGES.findIndex((p) => p.href === href);
  if (i === -1) return {};
  return { prev: ALL_PAGES[i - 1], next: ALL_PAGES[i + 1] };
}

/** Use-case pages minus the index, for the /use-cases directory grid. */
export const USE_CASES = (NAV.find((g) => g.id === "use-cases")?.items ?? []).filter(
  (i) => i.href !== "/use-cases",
);

export const ACCENT_VAR: Record<Accent, { fg: string; soft: string }> = {
  accent: { fg: "var(--accent)", soft: "var(--accent-soft)" },
  agent: { fg: "var(--c-agent)", soft: "var(--c-agent-soft)" },
  skill: { fg: "var(--c-skill)", soft: "var(--c-skill-soft)" },
  hook: { fg: "var(--c-hook)", soft: "var(--c-hook-soft)" },
  command: { fg: "var(--c-command)", soft: "var(--c-command-soft)" },
  mcp: { fg: "var(--c-mcp)", soft: "var(--c-mcp-soft)" },
  context: { fg: "var(--c-context)", soft: "var(--c-context-soft)" },
};
