// Acts out the two people on the real site in slow motion, and saves every frame and tap. See README.md.
import { createRequire } from "node:module"; import fs from "node:fs";
const { chromium } = createRequire(process.cwd() + "/package.json")("playwright");
const K = Number(process.env.K || 6), D = process.env.HOME + "/.cache/psst-video", S = 2.5, W = 390, H = 844, only = process.env.UNTIL;
fs.rmSync(D + "/shots", { recursive: true, force: true }); const marks = []; let count = 0; const mark = (name) => { marks.push([name, Date.now() / 1000]); console.log(name); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms * K));
const shim = (K) => { if (window === top) return; const now = performance.now.bind(performance), dn = Date.now, t0 = dn(), st = setTimeout, si = setInterval, raf = requestAnimationFrame.bind(window);
  performance.now = () => now() / K; Date.now = () => t0 + (dn() - t0) / K; window.setTimeout = (f, ms = 0, ...a) => st(f, ms * K, ...a); window.setInterval = (f, ms = 0, ...a) => si(f, ms * K, ...a); window.requestAnimationFrame = (f) => raf((t) => f(t / K));
  Object.defineProperty(window, "devicePixelRatio", { get: () => 2.5 }); };
class Phone {
  constructor(name, zone) { this.name = name; this.zone = zone; this.frames = []; }
  async open() {
    this.b = await chromium.launch({ channel: "chrome", args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"] });
    const c = await this.b.newContext({ viewport: { width: W * S, height: H * S }, hasTouch: true, bypassCSP: true, timezoneId: this.zone, locale: "en-US" }); const p = this.p = await c.newPage();
    p.on("pageerror", (e) => console.log(this.name, "page error", e.message)); await p.addInitScript(shim, K);
    await p.route("**/*", async (r) => { const u = new URL(r.request().url());
      if (u.pathname === "/__host") return r.fulfill({ contentType: "text/html", body: `<style>*{margin:0}body{overflow:hidden;background:#3350e6}iframe{border:0;width:${W}px;height:${H}px;transform:scale(${S});transform-origin:0 0}i{position:fixed;width:130px;height:130px;margin:-65px;border-radius:50%;background:#151a45;border:5px solid #fff;opacity:0;pointer-events:none;z-index:9}</style><iframe id=f src="/"></iframe>` });
      if (r.request().resourceType() === "document") { const a = await r.fetch(); const h = a.headers(); delete h["x-frame-options"]; delete h["content-security-policy"]; return r.fulfill({ response: a, headers: h }); } return r.continue(); });
    await p.goto("http://localhost:3108/__host"); this.f = p.frames()[1]; await this.f.waitForSelector("#start"); const s = this.s = await c.newCDPSession(p); await s.send("Animation.enable"); await s.send("Animation.setPlaybackRate", { playbackRate: 1 / K });
    fs.mkdirSync(`${D}/shots/${this.name}`, { recursive: true });
    s.on("Page.screencastFrame", ({ data, metadata, sessionId }) => { s.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); const n = this.frames.length; this.frames.push(metadata.timestamp); fs.writeFile(`${D}/shots/${this.name}/${n}.jpg`, Buffer.from(data, "base64"), () => {}); });
    await this.f.waitForFunction(() => !document.getElementById("load"), null, { timeout: 60000 }); await s.send("Page.startScreencast", { format: "jpeg", quality: 92 });
  }
  async spot(sel, text) { const h = await this.f.waitForFunction(([sel, text]) => { const e = [...document.querySelectorAll(sel)].find((x) => (!text || x.textContent.includes(text)) && x.getClientRects().length && !x.disabled); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, [sel, text], { timeout: 60000 }); return h.jsonValue(); }
  async dot(x, y) { marks.push([`tap ${++count} ${this.name}`, Date.now() / 1000]); await this.p.evaluate(([x, y]) => { const i = document.createElement("i"); i.style.left = x + "px"; i.style.top = y + "px"; document.body.append(i); i.animate([{ transform: "scale(1.3)", opacity: 0 }, { transform: "scale(.8)", opacity: .45, offset: .35 }, { transform: "scale(1.5)", opacity: 0 }], { duration: 480, easing: "ease-out" }).onfinish = () => i.remove(); }, [x, y]); }
  async tap(sel, text) { const [x, y] = await this.spot(sel, text); await this.dot(x * S, y * S); await wait(150); await this.p.touchscreen.tap(x * S, y * S); }
  async type(text, pace = 42) { await this.f.evaluate(() => document.getElementById("text").focus({ preventScroll: true })); for (const c of [...text]) { await this.p.keyboard.insertText(c); marks.push([`key ${++count}`, Date.now() / 1000]); await wait(pace); } }
  async say(text, pace) { await this.type(text, pace); await wait(160); await this.p.keyboard.press("Enter"); mark(`say ${++count} ${this.name}`); }
  async draw(points, ms) { const b = await this.f.evaluate(() => { const r = document.querySelector("#stage canvas").getBoundingClientRect(); const c = document.querySelector("#stage canvas"); return [r.left, r.top, r.width / c.width, r.height / c.height]; }); const at = ([x, y]) => [(b[0] + x * b[2]) * S, (b[1] + y * b[3]) * S]; const m = this.p.mouse; await m.move(...at(points[0])); await m.down(); const t0 = Date.now(); for (let i = 1; i < points.length; i += 1) { await m.move(...at(points[i])); const due = t0 + ms * K * i / (points.length - 1); await new Promise((r) => setTimeout(r, Math.max(0, due - Date.now()))); } await m.up(); }
  async end() { await this.s.send("Page.stopScreencast"); await new Promise((r) => setTimeout(r, 500)); await this.b.close(); }
}
const her = new Phone("her", "Asia/Kolkata"), him = new Phone("him", "America/Sao_Paulo"); await Promise.all([her.open(), him.open()]);
const curve = (f, n = 40) => Array.from({ length: n + 1 }, (_, i) => f(i / n).map(Math.round));
try {
  await wait(1200); mark("home"); await wait(900);
  await him.tap('label:has([name=me][value=man])'); await him.tap('label:has([name=want][value=woman])');
  await her.tap('label:has([name=me][value=woman])'); await wait(450); await her.tap('label:has([name=want][value=man])'); await wait(450); 
  for (const one of [him, her]) await one.f.evaluate(() => { const h = document.getElementById("home"); h.scrollTop = 0; });
  await him.f.evaluate(() => document.getElementById("adult").click()); await him.f.evaluate(() => document.getElementById("go").scrollIntoView({ block: "center" }));
  const steps = 30; const far = await her.f.evaluate(() => { const g = document.getElementById("go").getBoundingClientRect(); return Math.max(0, g.bottom - innerHeight + 110); });
  for (let i = 1; i <= steps; i += 1) { await her.f.evaluate((y) => { document.getElementById("home").scrollTop = y; scrollTo(0, y); }, far * (1 - (1 - i / steps) ** 3)); await wait(20); }
  await wait(200); const a = await her.f.evaluate(() => { const b = document.getElementById("adult").getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }); await her.dot(a[0] * S, a[1] * S); await wait(150); await her.f.evaluate(() => document.getElementById("adult").click()); await wait(500);
  mark("go"); await her.tap("#go"); await her.f.waitForSelector("#wait:not([hidden])"); mark("search"); await wait(2600); await him.f.evaluate(() => document.getElementById("go").click());
  await her.f.waitForFunction(() => !document.getElementById("met").hidden, null, { timeout: 90000 }); mark("met"); await Promise.all([her, him].map((o) => o.f.waitForSelector("#chat:not([hidden])", { timeout: 90000 }))); mark("chat"); console.log(await her.f.evaluate(() => document.getElementById("name").textContent), "/", await him.f.evaluate(() => document.getElementById("name").textContent));
  if (only !== "chat") {
  await wait(900); mark("talk"); await him.say("hi stranger 👋"); await wait(350); await her.say("hi! I can't see a thing 🙈"); await wait(350); await him.say("good. I look like a potato"); await wait(350); await her.say("my favourite vegetable 🥔"); await wait(500);
  const line = await him.spot("#log li", "vegetable"); await him.dot(line[0] * S, line[1] * S); await him.p.touchscreen.tap(line[0] * S, line[1] * S); await wait(350); mark("react"); await him.tap("#marks button"); await wait(1300);
  mark("games"); await her.tap("#play"); await wait(600); await her.tap("#games button", "Same"); await Promise.all([her, him].map((o) => o.f.waitForSelector("#stage .tiles"))); await wait(700);
  for (let r = 0; r < 5; r += 1) { const side = [1, 1, 0, 0, 0][r]; const n = side + 1; mark(`round${r}`); await her.tap(`#stage .tiles:not(.shown) button:nth-child(${n})`); await wait(r < 2 ? 450 : 100); await him.tap(`#stage .tiles:not(.shown) button:nth-child(${n})`); await her.f.waitForSelector("#stage .verdict,#stage .score"); mark(`same${r}`); await wait(2000); if (r < 4) await Promise.all([her, him].map((o) => o.f.waitForSelector("#stage .tiles:not(.shown)"))); await wait(200); }
  await her.f.waitForSelector("#stage .score"); mark("score"); await wait(1800);
  for (const o of [her, him]) await o.f.evaluate(() => [...document.querySelectorAll("#stage button")].find((b) => b.textContent === "Close")?.click()); await wait(500);
  await him.tap("#play"); await wait(500); await him.tap("#games button", "Draw"); await Promise.all([her, him].map((o) => o.f.waitForSelector("#stage canvas"))); await wait(700); mark("draw");
  const size = await her.f.evaluate(() => { const c = document.querySelector("#stage canvas"); return [c.width, c.height]; }); console.log("board", size); const u = size[1] / 100, cx = size[0] / 2;
  const heart = (d) => curve((t) => { const a = Math.PI * t; return [cx + d * 2.3 * u * 16 * Math.sin(a) ** 3, 47 * u - 2.3 * u * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; }, 60);
  await Promise.all([her.draw(heart(-1), 1900), him.draw(heart(1), 1900)]);
  const ring = (x, y, r) => curve((t) => [x + r * Math.cos(t * 6.4), y + r * Math.sin(t * 6.4)], 20);
  await Promise.all([her.draw(ring(cx - 12 * u, 38 * u, 4 * u), 420), him.draw(ring(cx + 12 * u, 38 * u, 4 * u), 420)]);
  await Promise.all([her.draw(curve((t) => [cx - 14 * u + 28 * u * t, 52 * u + 12 * u * Math.sin(Math.PI * t)], 24), 550), him.draw(curve((t) => [cx + 35 * u + 22 * u * t, 40 * u - 22 * u * t + 6 * u * Math.sin(t * 12)], 24), 550)]);
  await Promise.all([her.draw(curve((t) => [cx - 35 * u - 22 * u * t, 40 * u - 22 * u * t + 6 * u * Math.sin(t * 12)], 24), 550), him.draw([[cx + 6 * u, 84 * u], [cx + 9 * u, 97 * u], [cx + 18 * u, 97 * u]].map((q) => q.map(Math.round)), 380)]); await her.draw([[cx - 6 * u, 84 * u], [cx - 9 * u, 97 * u], [cx - 18 * u, 97 * u]].map((q) => q.map(Math.round)), 380);
  mark("drawn"); for (const o of [her, him]) await o.p.mouse.move(195 * S, 4 * S); await wait(900); await him.tap("#stage button", "Done"); await wait(1200); mark("finished"); await wait(400); for (const o of [her, him]) await o.f.evaluate(() => [...document.querySelectorAll("#stage button")].find((b) => b.textContent === "Close")?.click()); await wait(700);
  mark("rose"); await him.tap("#toss"); await wait(450); await him.tap("#things button", "Rose"); mark("thrown"); await wait(250); await him.f.evaluate(() => document.getElementById("title2").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))); await wait(3600); mark("smooth"); await her.say("ok that was smooth"); await wait(500); mark("kiss"); await her.tap("#toss"); await wait(400); await her.tap("#things button", "Kiss"); mark("kissed"); await wait(250); await her.f.evaluate(() => document.getElementById("title2").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))); await wait(2800);
  mark("match"); await her.say("can I see you?"); await wait(600); await her.tap("#keep"); mark("hers"); await wait(1100); await him.tap("#keep"); await her.f.waitForSelector("#reveal:not([hidden])"); mark("reveal"); await her.f.waitForSelector("#reveal", { state: "hidden", timeout: 120000 }); mark("seen"); await wait(700); await him.say("so… not a potato?"); await wait(350); await her.say("not a potato 💛"); await wait(1500); } mark("end");
} catch (e) { console.log("FAILED", e.message.slice(0, 500)); await her.p.screenshot({ path: D + "/fail1.png" }); await him.p.screenshot({ path: D + "/fail2.png" }); }
fs.writeFileSync(D + "/shots/log.json", JSON.stringify({ K, marks, her: her.frames, him: him.frames })); await Promise.all([her.end(), him.end()]);
for (const o of [her, him]) { const g = o.frames.slice(1).map((t, i) => (t - o.frames[i]) / K * 1000).sort((a, b) => a - b); console.log(o.name, o.frames.length, "frames; gap ms median", g[g.length >> 1].toFixed(1), "95%", g[Math.floor(g.length * .95)].toFixed(1)); }
