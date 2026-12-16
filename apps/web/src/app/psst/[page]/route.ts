import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { contact, robots, site } from "../site";

// The rules, privacy and terms of Psst: plain pages that work without JavaScript.
export const dynamic = "force-static";
export const dynamicParams = false;

// Change this with the text. When people should agree again, also change AGREED in public/psst/app.js.
const DATE = "16 December 2026";
const PAGES: Record<string, [title: string, about: string]> = {
  rules: ["Rules", "How to be a good stranger on Psst, how to stay safe, and what happens when someone breaks the rules."],
  privacy: ["Privacy", "What Psst knows about you, why, and how long it is kept. There is no account and chats are not saved unless reported."],
  terms: ["Terms", "The agreement for using Psst, a free and anonymous chat with strangers for adults."],
};
export const generateStaticParams = () => Object.keys(PAGES).map((page) => ({ page }));

export async function GET(_: Request, { params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  if (!Object.hasOwn(PAGES, page)) return new Response("Not found", { status: 404 });
  const [title, about] = PAGES[page];
  const read = (name: string) => readFile(join(process.cwd(), "src/app/psst/legal", `${name}.html`), "utf8");
  const [shell, text] = await Promise.all([read("shell"), read(page)]);
  const write = contact
    ? `<p>Write to us at <a href="mailto:${contact}">${contact}</a>.</p>`
    : "<p>We are still setting up an address to write to. Until then, please use the red flag in the chat.</p>";
  const nav = Object.entries(PAGES).map(([name, [label]]) => `<a href="/psst/${name}"${name === page ? ' aria-current="page"' : ""}>${label}</a>`).join("");
  const parts: Record<string, string> = { title, about, robots, site, page, nav, date: DATE, text: text.replace("{{contact}}", write) };
  const html = shell.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => parts[name] ?? "");
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
