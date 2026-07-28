---
name: add-teaching-page
description: Adds a new page to the Claude Code training site — nav entry, route, page skeleton and verification. Use when asked to add, create or scaffold a page, lesson, chapter or use-case for this site.
argument-hint: "[route] [title]"
allowed-tools: Read Edit Write Glob Grep Bash(npx tsc --noEmit)
---

# Add a teaching page

Pages in this site are wired up from one place. Do these steps in order — skipping step 1 is
the usual cause of a page that exists but is unreachable.

## 1. Register it in the sitemap

Edit `src/lib/nav.ts` and add a `NavItem` to the correct `NavGroup`:

```ts
{
  href: "/use-cases/my-topic",
  title: "My topic",
  blurb: "One sentence, present tense, describing the job this page does for the reader.",
  accent: "hook",          // accent | agent | skill | hook | command | mcp | context
  minutes: 18,
  keywords: ["search", "terms", "for", "the", "palette"],
}
```

Order inside the group is the reading order — it drives the prev/next footer.

## 2. Create the route

`src/app/(docs)/<route>/page.tsx`. The `(docs)` route group already supplies the measured
column, so do not add a width wrapper.

## 3. Write it against the existing components

Import from `@/components/ui`, `@/components/CodeBlock` and `@/components/diagrams`. Read
`src/app/(docs)/use-cases/page.tsx` for the house pattern. Required elements:

- `<PageHeader>` with `eyebrow`, `title`, `minutes`, `accent`, `lede`
- sections wrapped in `<div className="space-y-12">`, each a `<Section id title>`
- at least four `<CodeBlock>`s with real, runnable content
- one `<Callout variant="warn">` or `"danger"` naming a real failure mode
- `<Takeaways>`, then `<Sources>`, then `<PageNav href="<this route>" />`

## 4. Verify

```bash
npx tsc --noEmit
```

Then read the page in the dev server and check the right-hand contents rail picked up every
section heading. If a section is missing from it, the `<Section id>` is missing or duplicated.

## 5. Fact-check

Delegate to the `page-auditor` subagent. Do not skip this for pages that contain config
samples — the whole value of this site is that students can copy-paste from it.
