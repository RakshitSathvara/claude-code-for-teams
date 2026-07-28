import Link from "next/link";
import type { ReactNode } from "react";
import { ACCENT_VAR, neighbours, type Accent, type NavItem } from "@/lib/nav";

/* -------------------------------------------------------------------------- */
/* Text                                                                        */
/* -------------------------------------------------------------------------- */

export function Prose({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`prose-body space-y-4 [&_h4]:mt-6 [&_h4]:text-[15px] [&_h4]:font-semibold [&_h4]:text-fg [&_li]:mt-1.5 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 ${className}`}
    >
      {children}
    </div>
  );
}

export function Lede({ children }: { children: ReactNode }) {
  return (
    <p className="max-w-3xl text-lg leading-relaxed text-muted [&_strong]:font-semibold [&_strong]:text-fg">
      {children}
    </p>
  );
}

/* -------------------------------------------------------------------------- */
/* Page chrome                                                                 */
/* -------------------------------------------------------------------------- */

export function PageHeader({
  eyebrow,
  title,
  lede,
  minutes,
  accent = "accent",
  tags,
}: {
  eyebrow?: string;
  title: string;
  lede?: ReactNode;
  minutes?: number;
  accent?: Accent;
  tags?: string[];
}) {
  const c = ACCENT_VAR[accent];
  return (
    <header className="mb-10 border-b border-line pb-8">
      <div className="flex flex-wrap items-center gap-3 text-[12px] font-medium">
        {eyebrow && (
          <span
            className="rounded-full px-2.5 py-1 uppercase tracking-[0.12em]"
            style={{ background: c.soft, color: c.fg }}
          >
            {eyebrow}
          </span>
        )}
        {minutes !== undefined && (
          <span className="text-faint">
            {minutes >= 60 ? `${Math.round(minutes / 60)} hr` : `${minutes} min`} read
          </span>
        )}
        {tags?.map((t) => (
          <span key={t} className="rounded-full border border-line px-2.5 py-1 text-faint">
            {t}
          </span>
        ))}
      </div>
      <h1 className="mt-4 text-4xl font-semibold tracking-[-0.02em] text-fg sm:text-[2.75rem] sm:leading-[1.1]">
        {title}
      </h1>
      {lede && <div className="mt-5 max-w-3xl text-lg leading-relaxed text-muted">{lede}</div>}
    </header>
  );
}

export function Section({
  id,
  title,
  kicker,
  children,
}: {
  id: string;
  title: string;
  kicker?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-28 border-t border-line pt-10 first:border-t-0 first:pt-0">
      {kicker && (
        <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.16em] text-faint">{kicker}</p>
      )}
      <h2 className="group mb-5 text-2xl font-semibold tracking-[-0.015em] text-fg">
        <a href={`#${id}`} className="no-underline">
          {title}
          <span className="ml-2 text-faint opacity-0 transition group-hover:opacity-100">#</span>
        </a>
      </h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export function SubHeading({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h3 id={id} className="mt-8 scroll-mt-28 text-[17px] font-semibold tracking-[-0.01em] text-fg">
      {children}
    </h3>
  );
}

/* -------------------------------------------------------------------------- */
/* Callouts                                                                    */
/* -------------------------------------------------------------------------- */

type CalloutVariant = "note" | "tip" | "warn" | "danger" | "key" | "class";

const CALLOUT: Record<CalloutVariant, { label: string; fg: string; bg: string; icon: string }> = {
  note: { label: "Note", fg: "var(--c-command)", bg: "var(--c-command-soft)", icon: "i" },
  tip: { label: "Tip", fg: "var(--ok)", bg: "var(--ok-soft)", icon: "✦" },
  warn: { label: "Watch out", fg: "var(--warn)", bg: "var(--warn-soft)", icon: "!" },
  danger: { label: "Danger", fg: "var(--danger)", bg: "var(--danger-soft)", icon: "✕" },
  key: { label: "Key idea", fg: "var(--accent)", bg: "var(--accent-soft)", icon: "★" },
  class: { label: "Teaching note", fg: "var(--c-skill)", bg: "var(--c-skill-soft)", icon: "✎" },
};

export function Callout({
  variant = "note",
  title,
  children,
}: {
  variant?: CalloutVariant;
  title?: string;
  children: ReactNode;
}) {
  const c = CALLOUT[variant];
  return (
    <aside
      className="my-5 flex gap-3 rounded-xl border p-4"
      style={{ background: c.bg, borderColor: `color-mix(in oklab, ${c.fg} 28%, transparent)` }}
    >
      <span
        aria-hidden
        className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
        style={{ background: c.fg, color: "var(--bg)" }}
      >
        {c.icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold" style={{ color: c.fg }}>
          {title ?? c.label}
        </p>
        <div className="prose-body mt-1.5 space-y-2 text-[14.5px] leading-relaxed [&_li]:mt-1 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
          {children}
        </div>
      </div>
    </aside>
  );
}

/* -------------------------------------------------------------------------- */
/* Structure                                                                   */
/* -------------------------------------------------------------------------- */

export function Steps({ children }: { children: ReactNode }) {
  return <ol className="my-6 space-y-0 border-l border-line pl-0">{children}</ol>;
}

export function Step({
  n,
  title,
  children,
}: {
  n: number | string;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="relative list-none pb-7 pl-8 last:pb-0">
      <span className="absolute -left-[13px] top-0 flex size-[26px] items-center justify-center rounded-full border border-line bg-surface text-[12px] font-semibold text-muted">
        {n}
      </span>
      <h4 className="mb-2 text-[15px] font-semibold text-fg">{title}</h4>
      <div className="prose-body space-y-3 text-[15px] [&_li]:mt-1 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        {children}
      </div>
    </li>
  );
}

export function Grid({ cols = 2, children }: { cols?: 2 | 3 | 4; children: ReactNode }) {
  const cls =
    cols === 2
      ? "sm:grid-cols-2"
      : cols === 3
        ? "sm:grid-cols-2 lg:grid-cols-3"
        : "sm:grid-cols-2 lg:grid-cols-4";
  return <div className={`my-5 grid gap-4 ${cls}`}>{children}</div>;
}

export function Card({
  title,
  eyebrow,
  accent,
  children,
}: {
  title?: string;
  eyebrow?: string;
  accent?: Accent;
  children: ReactNode;
}) {
  const c = accent ? ACCENT_VAR[accent] : null;
  return (
    <div className="rounded-xl border border-line bg-surface p-5 shadow-[var(--shadow-sm)]">
      {eyebrow && (
        <p
          className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.14em]"
          style={{ color: c?.fg ?? "var(--fg-faint)" }}
        >
          {eyebrow}
        </p>
      )}
      {title && <h4 className="mb-2 text-[15px] font-semibold text-fg">{title}</h4>}
      <div className="prose-body space-y-2 text-[14.5px] [&_li]:mt-1 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        {children}
      </div>
    </div>
  );
}

export function LinkCard({ item }: { item: NavItem }) {
  const c = ACCENT_VAR[item.accent ?? "accent"];
  return (
    <Link
      href={item.href}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-line bg-surface p-5 no-underline shadow-[var(--shadow-sm)] transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[var(--shadow-md)]"
    >
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 h-[3px] opacity-70 transition group-hover:opacity-100"
        style={{ background: c.fg }}
      />
      <h3 className="text-[15px] font-semibold text-fg">{item.title}</h3>
      <p className="mt-2 flex-1 text-[14px] leading-relaxed text-muted">{item.blurb}</p>
      <span className="mt-4 flex items-center gap-2 text-[12px] font-medium" style={{ color: c.fg }}>
        Open
        <span className="transition group-hover:translate-x-0.5">→</span>
        {item.minutes !== undefined && (
          <span className="ml-auto font-normal text-faint">
            {item.minutes >= 60 ? `${Math.round(item.minutes / 60)} hr` : `${item.minutes} min`}
          </span>
        )}
      </span>
    </Link>
  );
}

export function Pill({ children, accent = "accent" }: { children: ReactNode; accent?: Accent }) {
  const c = ACCENT_VAR[accent];
  return (
    <span
      className="inline-flex items-center rounded-full px-2 py-0.5 text-[11.5px] font-medium"
      style={{ background: c.soft, color: c.fg }}
    >
      {children}
    </span>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex min-w-[1.6em] items-center justify-center rounded border border-line-strong bg-surface-2 px-1.5 py-0.5 font-mono text-[11.5px] font-medium text-fg shadow-[0_1px_0_var(--border-strong)]">
      {children}
    </kbd>
  );
}

/* -------------------------------------------------------------------------- */
/* Tables                                                                      */
/* -------------------------------------------------------------------------- */

export function Table({
  head,
  rows,
  caption,
  dense = false,
}: {
  head: ReactNode[];
  rows: ReactNode[][];
  caption?: string;
  dense?: boolean;
}) {
  const pad = dense ? "px-3 py-2" : "px-4 py-3";
  return (
    <figure className="my-6">
      <div className="scrollbar-thin overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full border-collapse text-left text-[14px]">
          <thead>
            <tr className="border-b border-line bg-surface-2">
              {head.map((h, i) => (
                <th
                  key={i}
                  className={`${pad} text-[12px] font-semibold uppercase tracking-wider text-faint`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-line last:border-0 align-top">
                {r.map((cell, j) => (
                  <td
                    key={j}
                    className={`${pad} leading-relaxed ${
                      j === 0 ? "font-medium text-fg" : "text-muted"
                    } [&_code]:rounded [&_code]:border [&_code]:border-line [&_code]:bg-surface-2 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[12.5px] [&_code]:text-fg`}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {caption && <figcaption className="mt-2 text-[13px] text-faint">{caption}</figcaption>}
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* Specialised blocks                                                          */
/* -------------------------------------------------------------------------- */

export function PromptBox({
  label = "Try this prompt",
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  return (
    <div className="my-5 rounded-xl border border-accent-border bg-accent-soft/60 p-4">
      <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-accent">{label}</p>
      <div className="space-y-2 font-mono text-[13.5px] leading-relaxed text-fg [&_p]:before:mr-2 [&_p]:before:text-accent [&_p]:before:content-['>']">
        {children}
      </div>
    </div>
  );
}

export function Quote({
  children,
  author,
  role,
  href,
}: {
  children: ReactNode;
  author: string;
  role?: string;
  href?: string;
}) {
  return (
    <figure className="my-6 border-l-2 border-accent pl-5">
      <blockquote className="text-[16px] leading-relaxed text-fg italic">{children}</blockquote>
      <figcaption className="mt-2 text-[13px] text-faint">
        {href ? (
          <a href={href} target="_blank" rel="noreferrer" className="text-muted hover:text-accent">
            {author}
          </a>
        ) : (
          <span className="text-muted">{author}</span>
        )}
        {role && <span> — {role}</span>}
      </figcaption>
    </figure>
  );
}

export function Checklist({ items, title }: { items: ReactNode[]; title?: string }) {
  return (
    <div className="my-5 rounded-xl border border-line bg-surface-2 p-5">
      {title && <p className="mb-3 text-[13px] font-semibold text-fg">{title}</p>}
      <ul className="space-y-2">
        {items.map((it, i) => (
          <li key={i} className="flex gap-3 text-[14.5px] leading-relaxed text-muted">
            <span className="mt-[3px] flex size-4 shrink-0 items-center justify-center rounded border border-line-strong bg-surface text-[10px] text-ok">
              ✓
            </span>
            <span className="[&_code]:rounded [&_code]:border [&_code]:border-line [&_code]:bg-surface [&_code]:px-1 [&_code]:font-mono [&_code]:text-[12.5px] [&_code]:text-fg [&_strong]:font-semibold [&_strong]:text-fg">
              {it}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Takeaways({ items }: { items: ReactNode[] }) {
  return (
    <div className="my-8 rounded-xl border border-accent-border bg-accent-soft/50 p-5">
      <p className="mb-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-accent">
        Key takeaways
      </p>
      <ul className="space-y-2.5">
        {items.map((it, i) => (
          <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-fg">
            <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-accent" />
            <span className="[&_code]:rounded [&_code]:border [&_code]:border-line [&_code]:bg-surface [&_code]:px-1 [&_code]:font-mono [&_code]:text-[12.5px] [&_strong]:font-semibold">
              {it}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StatGrid({
  stats,
}: {
  stats: { value: string; label: string; note?: string }[];
}) {
  return (
    <div className="my-6 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="bg-surface p-5">
          <p className="font-mono text-2xl font-semibold tracking-tight text-fg">{s.value}</p>
          <p className="mt-1 text-[13.5px] font-medium text-fg">{s.label}</p>
          {s.note && <p className="mt-1.5 text-[12px] leading-snug text-faint">{s.note}</p>}
        </div>
      ))}
    </div>
  );
}

/* File tree ---------------------------------------------------------------- */

export type TreeNode = {
  name: string;
  kind?: "dir" | "file";
  note?: string;
  accent?: Accent;
  children?: TreeNode[];
};

function TreeRows({ nodes, depth = 0 }: { nodes: TreeNode[]; depth?: number }) {
  return (
    <>
      {nodes.map((n) => {
        const isDir = n.kind === "dir" || !!n.children;
        const c = n.accent ? ACCENT_VAR[n.accent] : null;
        return (
          <div key={`${depth}-${n.name}`}>
            <div className="flex items-baseline gap-2 py-[3px]">
              <span
                className="shrink-0 font-mono text-[13px]"
                style={{ paddingLeft: `${depth * 1.15}rem`, color: c?.fg ?? "var(--fg)" }}
              >
                <span className="mr-1.5 text-faint">{isDir ? "▸" : "·"}</span>
                {n.name}
              </span>
              {n.note && (
                <span className="truncate text-[12.5px] text-faint">— {n.note}</span>
              )}
            </div>
            {n.children && <TreeRows nodes={n.children} depth={depth + 1} />}
          </div>
        );
      })}
    </>
  );
}

export function FileTree({ nodes, caption }: { nodes: TreeNode[]; caption?: string }) {
  return (
    <figure className="my-5">
      <div className="scrollbar-thin overflow-x-auto rounded-xl border border-line bg-surface-2 p-4">
        <TreeRows nodes={nodes} />
      </div>
      {caption && <figcaption className="mt-2 text-[13px] text-faint">{caption}</figcaption>}
    </figure>
  );
}

/* Sources ------------------------------------------------------------------ */

export type Source = { title: string; href: string; note?: string };

export function Sources({ sources }: { sources: Source[] }) {
  return (
    <section className="mt-14 border-t border-line pt-8">
      <h2 className="mb-4 font-mono text-[11px] uppercase tracking-[0.16em] text-faint">
        Sources for this page
      </h2>
      <ul className="space-y-2.5">
        {sources.map((s) => (
          <li key={s.href} className="text-[14px] leading-relaxed">
            <a
              href={s.href}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-fg underline decoration-line-strong underline-offset-4 hover:text-accent hover:decoration-accent"
            >
              {s.title}
            </a>
            {s.note && <span className="text-faint"> — {s.note}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* Prev / next -------------------------------------------------------------- */

export function PageNav({ href }: { href: string }) {
  const { prev, next } = neighbours(href);
  if (!prev && !next) return null;
  return (
    <nav className="mt-14 grid gap-3 border-t border-line pt-8 sm:grid-cols-2">
      {prev ? (
        <Link
          href={prev.href}
          className="group rounded-xl border border-line bg-surface p-4 no-underline transition hover:border-line-strong hover:shadow-[var(--shadow-sm)]"
        >
          <span className="text-[11.5px] text-faint">← Previous</span>
          <span className="mt-1 block text-[14.5px] font-medium text-fg group-hover:text-accent">
            {prev.title}
          </span>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link
          href={next.href}
          className="group rounded-xl border border-line bg-surface p-4 text-right no-underline transition hover:border-line-strong hover:shadow-[var(--shadow-sm)] sm:col-start-2"
        >
          <span className="text-[11.5px] text-faint">Next →</span>
          <span className="mt-1 block text-[14.5px] font-medium text-fg group-hover:text-accent">
            {next.title}
          </span>
        </Link>
      )}
    </nav>
  );
}
