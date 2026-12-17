import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // BlindX used to live at /psst, before it was the whole site. Its files are still in public/psst.
  async redirects() {
    return [
      { source: "/psst", destination: "/", permanent: false },
      { source: "/psst/:page(rules|privacy|terms|contact|sponsors|admin)", destination: "/:page", permanent: false },
    ];
  },
  // Nothing is ever loaded from another company.
  async headers() {
    // These never change under the same name, so a second visit doesn't ask for them again.
    const keep = (source: string, seconds: number) => ({ source, headers: [{ key: "Cache-Control", value: `public, max-age=${seconds}` }] });
    return [keep("/psst/fonts/:file*", 31_536_000), keep("/psst/:file(.+\\.(?:png|svg))", 604_800), {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; media-src blob:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" },
        { key: "Referrer-Policy", value: "same-origin" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=(), payment=(), usb=(), display-capture=()" },
      ],
    }];
  },
};

export default nextConfig;
