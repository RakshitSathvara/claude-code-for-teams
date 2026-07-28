import { createHighlighter, type Highlighter } from "shiki";

export const LANGS = [
  "bash",
  "shell",
  "json",
  "jsonc",
  "yaml",
  "markdown",
  "typescript",
  "tsx",
  "javascript",
  "python",
  "diff",
  "sql",
  "hcl",
  "toml",
  "ini",
  "docker",
  "html",
  "css",
] as const;

export type Lang = (typeof LANGS)[number] | "text";

let highlighterPromise: Promise<Highlighter> | null = null;

/**
 * Shiki is expensive to boot, so every code block on every page shares one
 * highlighter instance. Pages are statically rendered, so this all happens at
 * build time and ships as plain HTML.
 */
function getHighlighter() {
  highlighterPromise ??= createHighlighter({
    themes: ["github-dark-default"],
    langs: [...LANGS],
  });
  return highlighterPromise;
}

export async function highlight(code: string, lang: Lang): Promise<string> {
  const source = code.replace(/\t/g, "  ").replace(/\n+$/, "");
  if (lang === "text") {
    return `<pre class="shiki"><code>${source
      .split("\n")
      .map(
        (line) =>
          `<span class="line">${line
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")}</span>`,
      )
      .join("\n")}</code></pre>`;
  }

  const hl = await getHighlighter();
  return hl.codeToHtml(source, {
    lang,
    theme: "github-dark-default",
  });
}
