import type { MetadataRoute } from "next";

import { site } from "./site";

export default function robots(): MetadataRoute.Robots {
  const open = process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true";
  return { rules: open ? { userAgent: "*", allow: "/", disallow: ["/admin", "/api"] } : { userAgent: "*", disallow: "/" }, sitemap: open ? `${site}/sitemap.xml` : undefined };
}
