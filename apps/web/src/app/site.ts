// What both the BlindX page and its small print need to know.
export const site = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.NODE_ENV === "production" ? "https://blindx.site" : "http://localhost:3000")).replace(/\/$/, "");
export const robots = process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true" ? "index,follow,max-image-preview:large" : "noindex";
// The address people write to about privacy, safety and the law. It is shown in public.
const asked = (process.env.NEXT_PUBLIC_PSST_CONTACT || "").trim();
export const contact = /^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(asked) ? asked : "";
// Some countries, India among them, want a named person for complaints. It is shown in public, so it stays empty until you choose.
export const officer = (process.env.NEXT_PUBLIC_PSST_OFFICER || "").trim().replace(/[<>&"{}]/g, "").slice(0, 80);
