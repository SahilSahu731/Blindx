import { readFile } from "node:fs/promises";
import { join } from "node:path";

// The owner's page. It is empty until the key is right: everything on it comes from /api/psst/review.
export const dynamic = "force-static";

export async function GET() {
  const html = await readFile(join(process.cwd(), "src/app/psst/admin/admin.html"), "utf8");
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex, nofollow" } });
}
