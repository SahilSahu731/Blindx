import type { Metadata } from "next";

// Only the "not found" page uses this. Every other page is a plain html file with its own head.
export const metadata: Metadata = { title: "Not found | BlindX", robots: "noindex", icons: "/psst/favicon.svg" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="/psst/fonts.css" />
        <link rel="stylesheet" href="/psst/legal.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
