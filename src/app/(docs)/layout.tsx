import type { ReactNode } from "react";

/**
 * Every teaching page is a measured column. The home page sits outside this
 * route group so it can use the full width.
 */
export default function DocsLayout({ children }: { children: ReactNode }) {
  return <article className="mx-auto w-full max-w-3xl pb-10">{children}</article>;
}
