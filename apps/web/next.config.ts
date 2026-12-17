import type { NextConfig } from "next";

import { PAGE_HEADERS } from "./src/server/utils/pageHeaders.js";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // BlindX used to live at /psst, before it was the whole site. Its files are still in public/psst.
  async redirects() {
    return [
      { source: "/psst", destination: "/", permanent: false },
      { source: "/psst/:page(rules|privacy|terms|contact|sponsors|admin)", destination: "/:page", permanent: false },
    ];
  },
  async headers() {
    // These never change under the same name, so a second visit doesn't ask for them again.
    const keep = (source: string, seconds: number) => ({ source, headers: [{ key: "Cache-Control", value: `public, max-age=${seconds}` }] });
    return [keep("/psst/fonts/:file*", 31_536_000), keep("/psst/:file(.+\\.(?:png|svg))", 604_800), {
      source: "/:path*",
      headers: PAGE_HEADERS,
    }];
  },
};

export default nextConfig;
