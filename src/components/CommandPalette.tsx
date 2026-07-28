"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ACCENT_VAR, NAV } from "@/lib/nav";

type Row = {
  href: string;
  title: string;
  blurb: string;
  group: string;
  accent: keyof typeof ACCENT_VAR;
  haystack: string;
};

const ROWS: Row[] = NAV.flatMap((g) =>
  g.items.map((i) => ({
    href: i.href,
    title: i.title,
    blurb: i.blurb,
    group: g.title,
    accent: (i.accent ?? "accent") as keyof typeof ACCENT_VAR,
    haystack: [i.title, i.blurb, g.title, ...(i.keywords ?? [])].join(" ").toLowerCase(),
  })),
);

function score(row: Row, q: string): number {
  if (!q) return 1;
  const title = row.title.toLowerCase();
  if (title === q) return 100;
  if (title.startsWith(q)) return 80;
  if (title.includes(q)) return 60;
  // Every whitespace-separated term must appear somewhere in the row.
  const terms = q.split(/\s+/).filter(Boolean);
  if (terms.every((t) => row.haystack.includes(t))) return 30;
  return 0;
}

/** Rendered only while open — Shell unmounts it on close, so state resets. */
export function CommandPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ROWS.map((r) => ({ r, s: score(r, q) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 40)
      .map((x) => x.r);
  }, [query]);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function go(href: string) {
    onClose();
    router.push(href);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Search pages"
    >
      <div className="absolute inset-0 bg-black/45 backdrop-blur-[3px]" onClick={onClose} aria-hidden />
      <div className="animate-fade-up relative w-full max-w-xl overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[var(--shadow-lg)]">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <svg viewBox="0 0 16 16" className="size-4 text-faint" fill="none" stroke="currentColor" strokeWidth="1.6">
            <circle cx="7" cy="7" r="4.5" />
            <path strokeLinecap="round" d="m10.5 10.5 3 3" />
          </svg>
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, results.length - 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              }
              if (e.key === "Enter" && results[active]) {
                e.preventDefault();
                go(results[active].href);
              }
            }}
            placeholder="Search hooks, skills, use cases…"
            className="h-12 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-faint"
          />
          <kbd className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10.5px] text-faint">
            esc
          </kbd>
        </div>

        <div ref={listRef} className="scrollbar-thin max-h-[52vh] overflow-y-auto p-2">
          {results.length === 0 && (
            <p className="px-3 py-8 text-center text-[14px] text-faint">
              Nothing matches “{query}”.
            </p>
          )}
          {results.map((r, i) => {
            const c = ACCENT_VAR[r.accent];
            return (
              <button
                key={r.href}
                data-index={i}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(r.href)}
                className={`flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                  i === active ? "bg-surface-2" : ""
                }`}
              >
                <span
                  aria-hidden
                  className="mt-[7px] size-1.5 shrink-0 rounded-full"
                  style={{ background: c.fg }}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="truncate text-[14px] font-medium text-fg">{r.title}</span>
                    <span className="ml-auto shrink-0 text-[11px] text-faint">{r.group}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-[12.5px] text-muted">{r.blurb}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-4 border-t border-line bg-surface-2 px-4 py-2 text-[11.5px] text-faint">
          <span>↑↓ navigate</span>
          <span>⏎ open</span>
          <span className="ml-auto">{results.length} pages</span>
        </div>
      </div>
    </div>
  );
}
