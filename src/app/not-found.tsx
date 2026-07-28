import Link from "next/link";
import { NAV } from "@/lib/nav";

export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-2xl py-10">
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">404</p>
      <h1 className="mt-4 text-3xl font-semibold tracking-[-0.02em] text-fg">
        No page at that path
      </h1>
      <p className="mt-4 text-[15px] leading-relaxed text-muted">
        Press <kbd className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[12px]">⌘K</kbd>{" "}
        to search every page, or start from one of these.
      </p>
      <div className="mt-8 space-y-6">
        {NAV.map((g) => (
          <div key={g.id}>
            <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">
              {g.title}
            </p>
            <ul className="flex flex-wrap gap-2">
              {g.items.map((i) => (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    className="inline-block rounded-lg border border-line bg-surface px-3 py-1.5 text-[13px] text-muted no-underline transition hover:border-line-strong hover:text-fg"
                  >
                    {i.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
