"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ACCENT_VAR, ALL_PAGES, NAV } from "@/lib/nav";
import { CommandPalette } from "./CommandPalette";
import { OnThisPage } from "./OnThisPage";

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="pb-16">
      {NAV.map((group) => (
        <div key={group.id} className="mb-7">
          <p className="mb-2 px-3 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-faint">
            {group.title}
          </p>
          <ul className="space-y-px">
            {group.items.map((item) => {
              const active = pathname === item.href;
              const c = ACCENT_VAR[item.accent ?? "accent"];
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`group flex items-center gap-2.5 rounded-lg px-3 py-[7px] text-[13.5px] no-underline transition ${
                      active
                        ? "bg-surface-2 font-medium text-fg"
                        : "text-muted hover:bg-surface-2/70 hover:text-fg"
                    }`}
                  >
                    <span
                      aria-hidden
                      className="size-1.5 shrink-0 rounded-full transition"
                      style={{
                        background: active ? c.fg : "var(--border-strong)",
                      }}
                    />
                    <span className="truncate">{item.title}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  // Navigation always happens through a link that closes the drawer, or through
  // the palette, which closes it on open — so no effect is needed to sync this
  // to the pathname.
  const openPalette = useCallback(() => {
    setMobileOpen(false);
    setPaletteOpen(true);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setMobileOpen(false);
        setPaletteOpen((v) => !v);
      }
      if (e.key === "/" && !paletteOpen) {
        const el = document.activeElement;
        const typing =
          el instanceof HTMLElement &&
          (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
        if (!typing) {
          e.preventDefault();
          openPalette();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paletteOpen, openPalette]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const index = ALL_PAGES.findIndex((p) => p.href === pathname);
  const progress = index >= 0 ? ((index + 1) / ALL_PAGES.length) * 100 : 0;

  return (
    <div className="min-h-screen">
      {/* Top bar ------------------------------------------------------------ */}
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation"
            aria-expanded={mobileOpen}
            className="flex size-8 items-center justify-center rounded-lg border border-line bg-surface text-muted lg:hidden"
          >
            <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8">
              {mobileOpen ? (
                <path strokeLinecap="round" d="m5 5 10 10M15 5 5 15" />
              ) : (
                <path strokeLinecap="round" d="M3 6h14M3 10h14M3 14h14" />
              )}
            </svg>
          </button>

          <Link href="/" className="flex items-center gap-2.5 no-underline">
            <span
              aria-hidden
              className="flex size-7 items-center justify-center rounded-md border border-accent-border bg-accent-soft font-mono text-[13px] font-bold text-accent"
            >
              ✻
            </span>
            <span className="hidden text-[14px] font-semibold tracking-tight text-fg sm:block">
              Claude Code <span className="text-faint">for Teams</span>
            </span>
          </Link>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={openPalette}
              className="flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12.5px] text-faint transition hover:border-line-strong hover:text-muted"
            >
              <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6">
                <circle cx="7" cy="7" r="4.5" />
                <path strokeLinecap="round" d="m10.5 10.5 3 3" />
              </svg>
              <span className="hidden sm:inline">Search pages</span>
              <kbd className="hidden rounded border border-line bg-surface-2 px-1.5 font-mono text-[10.5px] sm:inline">
                ⌘K
              </kbd>
            </button>
          </div>
        </div>
        <div className="h-px w-full bg-line">
          <div
            className="h-px bg-accent transition-[width] duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1600px]">
        {/* Sidebar --------------------------------------------------------- */}
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-[272px] shrink-0 overflow-y-auto border-r border-line px-3 py-6 lg:block scrollbar-thin">
          <SidebarNav />
        </aside>

        {/* Mobile drawer --------------------------------------------------- */}
        {mobileOpen && (
          <div className="fixed inset-0 top-14 z-30 lg:hidden">
            <div
              className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
              onClick={closeMobile}
              aria-hidden
            />
            <div className="scrollbar-thin absolute inset-y-0 left-0 w-[85vw] max-w-[300px] overflow-y-auto border-r border-line bg-bg px-3 py-5 shadow-[var(--shadow-lg)]">
              <SidebarNav onNavigate={closeMobile} />
            </div>
          </div>
        )}

        {/* Content --------------------------------------------------------- */}
        <main ref={mainRef} className="min-w-0 flex-1 px-5 py-10 sm:px-8 lg:px-12 lg:py-14">
          {children}
        </main>

        {/* On this page ---------------------------------------------------- */}
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-[228px] shrink-0 overflow-y-auto py-14 pr-6 xl:block scrollbar-thin">
          <OnThisPage key={pathname} />
        </aside>
      </div>

      {/* Mounted only while open, so its state resets naturally each time. */}
      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
    </div>
  );
}
