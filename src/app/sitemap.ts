import type { MetadataRoute } from "next";
import { ALL_PAGES } from "@/lib/nav";

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: BASE, changeFrequency: "monthly", priority: 1 },
    ...ALL_PAGES.map((p) => ({
      url: `${BASE}${p.href}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
