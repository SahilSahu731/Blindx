import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { contact, officer, robots, site } from "../site";

// The rules, privacy, terms, contact and sponsors pages of Blindr. Only the two forms need JavaScript.
export const dynamic = "force-static";
export const dynamicParams = false;

// Change this with the text. When people should agree again, also change AGREED in public/psst/app.js.
const DATE = "16 December 2026";
const PAGES: Record<string, [title: string, about: string]> = {
  rules: ["Rules", "How to be a good stranger on Blindr, how to stay safe, and what happens when someone breaks the rules."],
  privacy: ["Privacy", "What Blindr knows about you, why, and how long it is kept. There is no account and chats are not saved unless reported."],
  terms: ["Terms", "The agreement for using Blindr, a free and anonymous chat with strangers for adults."],
  contact: ["Contact", "Write to the people behind Blindr about safety, a problem, an idea or your privacy. No account needed."],
  sponsors: ["Sponsors", "Put your logo on Blindr and help keep it free. What you get, what we never share, and how to ask."],
};
export const generateStaticParams = () => Object.keys(PAGES).map((page) => ({ page }));

export async function GET(_: Request, { params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  if (!Object.hasOwn(PAGES, page)) return new Response("Not found", { status: 404 });
  const [title, about] = PAGES[page];
  const read = (name: string) => readFile(join(process.cwd(), "src/app/legal", `${name}.html`), "utf8");
  const [shell, text] = await Promise.all([read("shell"), read(page)]);
  const own = page === "contact" || page === "sponsors"; // a form of its own, and not an agreement
  const mail = contact && `<a href="mailto:${contact}">${contact}</a>`;
  const inCharge = officer && `<p>The person in charge of complaints is ${officer}.</p>`;
  const write = own
    ? `${mail && `<p>You can also email us at ${mail}.</p>`}${inCharge}`
    : `<p>Write to us on the <a href="/contact">contact page</a>${mail && ` or at ${mail}`}.</p>${inCharge}`;
  const since = own ? "" : `<p class="date">In force since ${DATE}</p>`;
  const nav = Object.entries(PAGES).map(([name, [label]]) => `<a href="/${name}"${name === page ? ' aria-current="page"' : ""}>${label}</a>`).join("");
  const parts: Record<string, string> = { title, about, robots, site, page, nav, since, text: text.replace("{{contact}}", write) };
  const html = shell.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => parts[name] ?? "");
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
