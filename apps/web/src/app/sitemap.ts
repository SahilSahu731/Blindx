import type { MetadataRoute } from "next";

import { site } from "./site";

export default function sitemap(): MetadataRoute.Sitemap {
  if (process.env.NEXT_PUBLIC_ALLOW_INDEXING !== "true") return [];
  return ["", "/rules", "/privacy", "/terms", "/contact", "/sponsors"].map((page) => ({ url: `${site}${page || "/"}`, changeFrequency: page ? "monthly" : "daily", priority: page ? 0.5 : 1 }));
}
