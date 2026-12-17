// Renders the video: node video/render.mjs wide|tall [still seconds…]
import { createRequire } from "node:module"; import { createServer } from "node:http"; import { spawnSync } from "node:child_process"; import fs from "node:fs"; import path from "node:path";
const root = path.resolve(import.meta.dirname, ".."); const cache = process.env.SHOTS || `${process.env.HOME}/.cache/psst-video`;
const { chromium } = createRequire(`${root}/package.json`)("playwright");
const [shape = "wide", ...stills] = process.argv.slice(2); const [width, height] = shape === "tall" ? [1080, 1920] : [1920, 1080]; const FPS = Number(process.env.FPS || 60); const WORKERS = Number(process.env.WORKERS || 6);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const FROM = { video: `${root}/video`, psst: `${root}/apps/web/public/psst`, shots: `${cache}/shots` };
const server = createServer((req, res) => {
  const [, top, ...rest] = decodeURIComponent(new URL(req.url, "http://x").pathname).split("/"); const file = FROM[top] && path.join(FROM[top], ...rest);
  if (!file || !file.startsWith(FROM[top]) || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "max-age=600" }); fs.createReadStream(file).pipe(res);
});
await new Promise((done) => server.listen(0, "127.0.0.1", done)); const url = `http://127.0.0.1:${server.address().port}/video/stage.html`;
const open = async () => { const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"] }); const page = await browser.newPage({ viewport: { width, height } }); page.on("pageerror", (e) => console.log("page error:", e.message)); await page.goto(url); await page.waitForFunction(() => window.ready, null, { timeout: 30_000 }); return { browser, page }; };
const out = `${cache}/${shape}`; fs.mkdirSync(out, { recursive: true });
const first = await open(); const length = await first.page.evaluate(() => window.LENGTH); fs.writeFileSync(`${cache}/sounds.json`, JSON.stringify({ length, sounds: await first.page.evaluate(() => window.sounds), voice: await first.page.evaluate(() => window.voice) }));
if (stills.length) { for (const at of stills) { await first.page.evaluate((t) => window.frame(t), Number(at)); await first.page.screenshot({ path: `${cache}/still-${shape}-${at}.jpg`, type: "jpeg", quality: 92 }); } await first.browser.close(); } else {
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out); const total = Math.round(length * FPS); let next = 0; const began = Date.now();
  await Promise.all(Array.from({ length: WORKERS }, async (_, i) => { const { browser, page } = i ? await open() : first; while (next < total) { const n = next; next += 1; await page.evaluate((t) => window.frame(t), n / FPS); await page.screenshot({ path: `${out}/${String(n).padStart(5, "0")}.jpg`, type: "jpeg", quality: 95 }); if (n % 600 === 0) console.log(n, "of", total, `${Math.round((Date.now() - began) / 1000)}s`); } await browser.close(); }));
  const done = spawnSync("ffmpeg", ["-y", "-v", "error", "-framerate", String(FPS), "-i", `${out}/%05d.jpg`, "-i", `${cache}/sound.wav`, "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", `${root}/video/blindx-${shape}.mp4`], { stdio: "inherit" }); console.log("video", done.status);
}
server.close();
