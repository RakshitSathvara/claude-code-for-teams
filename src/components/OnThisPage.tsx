"use client";

import { useEffect, useState } from "react";

type Heading = { id: string; text: string; level: number };

/**
 * Builds the right-hand contents rail from whatever <Section> headings the page
 * rendered, so pages never have to declare their own table of contents.
 */
export function OnThisPage() {
  const [headings, setHeadings] = useState<Heading[]>([]);
  const [activeId, setActiveId] = useState<string>("");

  useEffect(() => {
    let observer: IntersectionObserver | undefined;

    // Deferred to the next frame so the state update lands in a callback rather
    // than synchronously in the effect body, and so the page has painted before
    // we measure it.
    const frame = requestAnimationFrame(() => {
      const nodes = Array.from(
        document.querySelectorAll<HTMLElement>("main h2[id], main section[id] > h2"),
      );
      const seen = new Set<string>();
      const found: Heading[] = nodes
        .map((n) => {
          const id = n.id || n.closest("section")?.id || "";
          return { id, text: (n.textContent ?? "").replace(/#$/, "").trim(), level: 2 };
        })
        .filter((h) => {
          if (!h.id || !h.text || seen.has(h.id)) return false;
          seen.add(h.id);
          return true;
        });

      setHeadings(found);
      if (found.length === 0) return;

      observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((e) => e.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          if (visible[0]) setActiveId(visible[0].target.id);
        },
        { rootMargin: "-80px 0px -70% 0px", threshold: 0 },
      );

      for (const h of found) {
        const el = document.getElementById(h.id);
        if (el) observer.observe(el);
      }
    });

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, []);

  if (headings.length < 2) return null;

  return (
    <div className="text-[13px]">
      <p className="mb-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">
        On this page
      </p>
      <ul className="space-y-1 border-l border-line">
        {headings.map((h) => (
          <li key={h.id}>
            <a
              href={`#${h.id}`}
              className={`-ml-px block border-l py-1 pl-3 leading-snug no-underline transition ${
                activeId === h.id
                  ? "border-accent font-medium text-fg"
                  : "border-transparent text-faint hover:border-line-strong hover:text-muted"
              }`}
            >
              {h.text}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
