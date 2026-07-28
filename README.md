# Claude Code for Teams

A Next.js training site for running an internal class on Claude Code — how developers actually use
it, and how to build the things that make it reliable: subagents, skills, hooks, slash commands,
MCP servers and plugins.

Built for an AI Strategy Manager to teach from. Every page is written as teaching material:
a concept, real copy-paste-able config, a worked example, the failure mode, and cited sources.

## Run it

```bash
npm install
npm run dev
```

Then open <http://localhost:3000>.

```bash
npm run build   # production build — this is the real gate, it typechecks
npm run lint
```

## What's in it

| Section | What it covers |
| --- | --- |
| **Start here** | What Claude Code is, install & setup, the core working loop, which primitive to reach for |
| **Context & control** | CLAUDE.md and context engineering; permissions, sandboxing and safety |
| **Build the primitives** | Subagents, Agent Skills, hooks, slash commands, MCP servers, plugins, orchestration |
| **Use cases** | Twelve playbooks — onboarding, features, TDD, review, debugging, migrations, docs, security, UI, data/DevOps, git, governance |
| **Run the class** | Twelve hands-on labs, a four-session curriculum, a rollout playbook, and an honest pitfalls page |
| **Reference** | A printable cheatsheet and every source the site relies on |

Press <kbd>⌘K</kbd> anywhere to search pages.

## This repo is also the demo

The class teaches configuring Claude Code. So this repo is configured — students can read
`.claude/` and see the primitives in their natural habitat:

```
CLAUDE.md                                  project memory (imports AGENTS.md)
.claude/settings.json                      permissions + two hooks
.claude/hooks/protect-paths.sh             PreToolUse — blocks edits to .env and lockfiles (exit 2)
.claude/hooks/typecheck-changed.sh         PostToolUse — runs tsc after any .ts/.tsx edit
.claude/agents/page-auditor.md             subagent that fact-checks a teaching page
.claude/skills/add-teaching-page/SKILL.md  the procedure for adding a page
.claude/commands/verify.md                 /verify — typecheck, lint, build
```

Try it: open Claude Code in this directory and run `/verify`, or ask it to add a new page and watch
the skill fire.

## Architecture

- `src/lib/nav.ts` is the **single source of truth for the sitemap**. The sidebar, ⌘K palette,
  prev/next footer, home-page directory and `sitemap.ts` are all derived from it.
- Pages live at `src/app/(docs)/<route>/page.tsx`. The `(docs)` route group supplies the measured
  reading column.
- `src/components/ui.tsx` is the content component library; `src/components/diagrams.tsx` holds the
  teaching diagrams. `src/components/PrimitivePicker.tsx` is the interactive decision widget.
- Code samples are syntax-highlighted at build time by [shiki](https://shiki.style) via
  `src/lib/highlight.ts`. Code panels stay dark against the light page on purpose.
- The site is light-only — no dark mode, no theme toggle. The palette is CSS custom properties on
  `:root` in `globals.css`, surfaced to Tailwind v4 through `@theme inline`. There is no
  `tailwind.config.js`.

## Accuracy

Claude Code ships weekly and the docs move. Every page carries a **Sources** section, and
`/reference/sources` collects them. Before you teach anything load-bearing from this site, check it
against <https://code.claude.com/docs>. Where this site describes something version-dependent, it
says so.
