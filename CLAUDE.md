@AGENTS.md

# Claude Code for Teams — project memory

A Next.js training site that teaches engineers how to use Claude Code: subagents, skills,
hooks, slash commands, MCP servers and plugins.

This repo is also a **worked example** of the thing it teaches. The `.claude/` directory
contains a real agent, skill, command and hook set. Students are meant to read it.

## Commands

- `npm run dev` — dev server on :3000
- `npm run build` — production build (this is the real gate; it typechecks)
- `npx tsc --noEmit` — fast typecheck, use this while iterating
- `npm run lint` — eslint

## Architecture

- `src/lib/nav.ts` is the **single source of truth for the sitemap**. Sidebar, command palette,
  prev/next links, the home directory and `sitemap.ts` are all derived from it. Adding a page
  means adding a `NavItem` here first.
- Pages live at `src/app/(docs)/<route>/page.tsx`. The `(docs)` route group supplies the
  `max-w-3xl` column — pages must not add their own width wrapper.
- `src/components/ui.tsx` is the content component library. `src/components/diagrams.tsx` holds
  bespoke teaching diagrams. Prefer composing these over writing new one-off markup.
- Code samples are highlighted at build time by shiki via `src/lib/highlight.ts`. Code panels are
  dark against the light page, on purpose.
- **The site is light-only.** There is no dark mode, no theme toggle, no `data-theme` attribute
  and no `prefers-color-scheme` branch. The palette is the CSS custom properties on `:root` in
  `globals.css`, which Tailwind v4 reads through `@theme inline`. There is no
  `tailwind.config.js`. Do not add `dark:` utilities — the variant is not configured, so they
  would silently fall back to Tailwind's `prefers-color-scheme` default.

## Conventions

- Every teaching page ends with `<Sources sources={...} />` then `<PageNav href="..." />`.
- Never state a Claude Code fact that is not traceable to `code.claude.com/docs`,
  `platform.claude.com/docs`, `anthropic.com/engineering` or a named practitioner. Claude Code
  ships weekly; assume anything you remember is stale and check.
- American spelling. No em-dash pile-ups. Say what breaks, not just what works.
- Escape apostrophes in JSX text — eslint runs `react/no-unescaped-entities`.
