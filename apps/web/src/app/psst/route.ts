import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Psst is a plain page outside the Curevo layout. Only the parts search engines and link
// previews need are filled in here, because those want full addresses.
export const dynamic = "force-static";

const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const strip = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();

export async function GET() {
  const page = await readFile(join(process.cwd(), "src/app/psst/page.html"), "utf8");
  const about = strip(page.match(/<meta name="description" content="([^"]+)"/)?.[1] ?? "");
  const facts = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication", name: "Psst", url: `${site}/psst`, description: about, image: `${site}/psst/share.png`,
        applicationCategory: "SocialNetworkingApplication", operatingSystem: "Any", browserRequirements: "Needs JavaScript",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      },
      {
        // The same questions people can read on the page.
        "@type": "FAQPage",
        mainEntity: [...page.matchAll(/<summary>(.*?)<\/summary>\s*<p>(.*?)<\/p>/g)].map(([, question, answer]) => ({
          "@type": "Question", name: strip(question), acceptedAnswer: { "@type": "Answer", text: strip(answer) },
        })),
      },
    ],
  };
  const html = page
    .replaceAll("{{site}}", site)
    .replace("{{robots}}", process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true" ? "index,follow,max-image-preview:large" : "noindex")
    .replace("{{facts}}", () => JSON.stringify(facts).replace(/</g, "\\u003c"));
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
