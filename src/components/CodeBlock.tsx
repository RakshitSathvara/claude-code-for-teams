import { highlight, type Lang } from "@/lib/highlight";
import { CopyButton } from "./CopyButton";

type Tone = "default" | "good" | "bad";

const TONE_RING: Record<Tone, string> = {
  default: "border-code-line",
  good: "border-emerald-500/40",
  bad: "border-rose-500/40",
};

const TONE_TAG: Record<Tone, string | null> = {
  default: null,
  good: "Do this",
  bad: "Not this",
};

export async function CodeBlock({
  code,
  lang = "bash",
  filename,
  caption,
  numbered = false,
  copy = true,
  tone = "default",
  label,
}: {
  code: string;
  lang?: Lang;
  /** Rendered in the panel header — usually the path the file belongs at. */
  filename?: string;
  /** Explanatory line rendered under the panel. */
  caption?: string;
  numbered?: boolean;
  copy?: boolean;
  tone?: Tone;
  /** Overrides the tone tag in the header. */
  label?: string;
}) {
  const html = await highlight(code, lang);
  const tag = label ?? TONE_TAG[tone];

  return (
    <figure className="my-5">
      <div
        className={`overflow-hidden rounded-xl border bg-code-bg shadow-[var(--shadow-md)] ${TONE_RING[tone]}`}
      >
        {(filename || tag || copy) && (
          <div className="flex items-center gap-3 border-b border-white/8 bg-white/[0.03] px-3 py-2">
            {filename ? (
              <span className="truncate font-mono text-[11.5px] text-white/55">{filename}</span>
            ) : (
              <span className="font-mono text-[11.5px] uppercase tracking-wider text-white/35">
                {lang}
              </span>
            )}
            {tag && (
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  tone === "bad"
                    ? "bg-rose-500/15 text-rose-300"
                    : tone === "good"
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-white/10 text-white/60"
                }`}
              >
                {tag}
              </span>
            )}
            <div className="ml-auto flex items-center">{copy && <CopyButton text={code} />}</div>
          </div>
        )}
        <div
          className={`shiki-wrap scrollbar-thin ${numbered ? "numbered" : ""}`}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
      {caption && (
        <figcaption className="mt-2 text-[13px] leading-relaxed text-faint">{caption}</figcaption>
      )}
    </figure>
  );
}

/**
 * A stylized transcript of a Claude Code session. `lines` alternate between
 * what the human types and what the agent does, so a reader can see the shape
 * of an interaction without us pretending to screenshot real output.
 */
export type TranscriptLine =
  | { kind: "user"; text: string }
  | { kind: "claude"; text: string }
  | { kind: "tool"; text: string }
  | { kind: "note"; text: string }
  | { kind: "cmd"; text: string };

export function Transcript({
  lines,
  title = "claude",
  caption,
}: {
  lines: TranscriptLine[];
  title?: string;
  caption?: string;
}) {
  return (
    <figure className="my-5">
      <div className="overflow-hidden rounded-xl border border-code-line bg-code-bg shadow-[var(--shadow-md)]">
        <div className="flex items-center gap-2 border-b border-white/8 bg-white/[0.03] px-3 py-2">
          <span className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-rose-400/60" />
            <span className="size-2.5 rounded-full bg-amber-400/60" />
            <span className="size-2.5 rounded-full bg-emerald-400/60" />
          </span>
          <span className="ml-1 font-mono text-[11.5px] text-white/45">{title}</span>
        </div>
        <div className="scrollbar-thin overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed">
          {lines.map((line, i) => {
            if (line.kind === "user") {
              return (
                <div key={i} className="flex gap-2 py-0.5">
                  <span className="select-none text-emerald-400/80">&gt;</span>
                  <span className="text-white/90">{line.text}</span>
                </div>
              );
            }
            if (line.kind === "cmd") {
              return (
                <div key={i} className="flex gap-2 py-0.5">
                  <span className="select-none text-sky-400/70">$</span>
                  <span className="text-white/80">{line.text}</span>
                </div>
              );
            }
            if (line.kind === "tool") {
              return (
                <div key={i} className="flex gap-2 py-0.5 text-white/45">
                  <span className="select-none text-amber-400/70">⏺</span>
                  <span>{line.text}</span>
                </div>
              );
            }
            if (line.kind === "note") {
              return (
                <div key={i} className="py-1 pl-4 text-[11.5px] italic text-white/30">
                  {line.text}
                </div>
              );
            }
            return (
              <div key={i} className="flex gap-2 py-0.5">
                <span className="select-none text-[var(--accent)]">✻</span>
                <span className="text-white/70">{line.text}</span>
              </div>
            );
          })}
          <div className="flex gap-2 pt-1">
            <span className="select-none text-emerald-400/80">&gt;</span>
            <span className="cursor-blink text-white/60">▊</span>
          </div>
        </div>
      </div>
      {caption && (
        <figcaption className="mt-2 text-[13px] leading-relaxed text-faint">{caption}</figcaption>
      )}
    </figure>
  );
}
