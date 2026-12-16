// The owner's page: sign in with the key, then look at what was reported.
const $ = (id) => document.getElementById(id);
const make = (tag, text = "", name = "") => { const one = document.createElement(tag); one.textContent = text; one.className = name; return one; };
const REASONS = { minor: "May be under 18", threat: "Threats", sexual: "Sexual messages", hate: "Hate or bullying", scam: "Scam or spam", other: "Something else" };
const URGENT = ["minor", "threat"];

const call = async (path, data) => {
  const options = { credentials: "same-origin", cache: "no-store" };
  try {
    if (data) {
      const { csrfToken } = await (await fetch("/api/auth/csrf", options)).json();
      Object.assign(options, { method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify(data) });
    }
    const answer = await fetch(`/api/psst/${path}`, options);
    const said = await answer.json().catch(() => ({}));
    if (answer.status === 401 && path !== "door") showDoor("You were signed out. Enter your key again.");
    return { ...said, ok: answer.ok && said.success !== false, error: said.error || "That didn't work. Try again." };
  } catch { return { ok: false, error: "We can't reach Psst right now. Try again." }; }
};

/* ---------- the door ---------- */
let trying = false;
const drawDots = () => { const { length } = $("key").value; [...$("dots").children].forEach((dot, i) => { dot.classList.toggle("on", i < length); dot.classList.toggle("at", i === Math.min(length, 5)); }); };
const showDoor = (why = "") => {
  // Nothing that was reported stays behind on a signed-out page.
  clearInterval(refreshing); $("reports").replaceChildren(); $("sum").textContent = "";
  $("inside").hidden = $("out").hidden = true; $("door").hidden = false; $("no").textContent = why; $("key").value = ""; drawDots(); $("key").focus();
};
const enter = async () => {
  if (trying) return;
  trying = true; $("no").textContent = "Checking…";
  const answer = await call("door", { key: $("key").value });
  trying = false;
  if (answer.ok) { await showInside(); return; }
  $("no").textContent = answer.error; $("key").value = ""; drawDots(); $("key").focus();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) $("dots").animate([0, -9, 8, -5, 0].map((x) => ({ translate: `${x}px 0` })), { duration: 320 });
};
$("key").oninput = () => { $("key").value = $("key").value.replace(/\D/g, "").slice(0, 6); drawDots(); if ($("key").value.length === 6) void enter(); };
$("door").onsubmit = (event) => { event.preventDefault(); if ($("key").value.length === 6) void enter(); };
$("out").onclick = async () => { await call("door/close", {}); showDoor("You're signed out."); };

/* ---------- the reports ---------- */
let refreshing; const shown = new Map(); // report id → the part of the page it has
const day = (value) => new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const openFile = async (button, report, at, kind) => {
  button.disabled = true; const answer = await call(`review/${report.id}/media/${at}`);
  if (!answer.ok) { button.disabled = false; button.textContent = answer.error; return; }
  const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(answer.data), (char) => char.charCodeAt(0))], { type: answer.type }));
  const file = document.createElement(kind === "photo" ? "img" : "audio"); file.src = url;
  if (kind === "photo") file.alt = "Sent by the reported person"; else { file.controls = true; file.ariaLabel = "Sent by the reported person"; }
  button.replaceWith(file);
};
const drawing = (lines) => {
  const NS = "http://www.w3.org/2000/svg"; const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 1000 560"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "What they drew together");
  for (const { by, points } of lines) {
    const path = document.createElementNS(NS, "path"); path.setAttribute("stroke", by === "reported" ? "#ff4f8b" : "#3350e6");
    path.setAttribute("d", `M${points.slice(0, 2).join(" ")}L${points.join(" ")}`); svg.append(path);
  }
  return svg;
};
const drawReport = (report) => {
  const li = make("li", "", "report"); const top = make("div", "", "top"); const said = make("p", "", "said"); said.role = "status";
  top.append(make("h2", REASONS[report.reason] ?? report.reason));
  if (URGENT.includes(report.reason)) top.append(make("span", "Look at this first", "tag"));
  top.append(make("span", report.held ? `${day(report.day)}, kept until ${day(report.until)}` : day(report.day), "when"));
  const chat = make("ul", "", "chat"); chat.tabIndex = 0; chat.ariaLabel = "The last messages";
  for (const { by, text } of report.messages) {
    const line = make("li", text, by === "reported" ? "them" : ""); line.dir = "auto"; const who = make("span", by === "reported" ? "Reported: " : "Reporter: ", "sr"); line.prepend(who); chat.append(line);
  }
  if (!report.messages.length) chat.append(make("li", "They hadn't written anything."));
  li.append(top, make("p", "Pink is the person who was reported. Blue is the person who reported them.", "key"), chat);
  if (report.media.length) {
    const files = make("div", "", "files");
    report.media.forEach((kind, at) => { const button = make("button", kind === "photo" ? "Show photo" : "Open voice message"); button.type = "button"; button.onclick = () => openFile(button, report, at, kind); files.append(button); });
    li.append(make("p", "They sent these. They may be upsetting to look at or hear.", "key"), files);
  }
  if (report.drawing.length) li.append(drawing(report.drawing));
  const acts = make("div", "", "acts"); let held = report.held;
  const act = (action, label, name, sure) => {
    const button = make("button", label, name); button.type = "button"; let asked;
    button.onclick = async () => {
      if (sure && !asked) { button.textContent = held ? "It's kept for the police. Delete anyway?" : "Delete for good?"; asked = setTimeout(() => { asked = 0; button.textContent = label; }, 4000); return; }
      clearTimeout(asked); asked = 0; button.disabled = true; button.textContent = label;
      const answer = await call(`review/${report.id}`, { action });
      if (!answer.ok) { button.disabled = action === "block"; said.textContent = answer.error; return; }
      if (action === "close") { li.remove(); shown.delete(report.id); void refresh(); return; }
      said.textContent = action === "block" ? "Blocked until the next day at most." : "Kept for a year, for the police or a child-safety body.";
      if (action === "hold") { held = true; button.remove(); top.append(make("span", "Kept", "tag kept")); }
    };
    acts.append(button); return button;
  };
  const block = act("block", report.canBlock ? "Block this person today" : "Too late to block", "block"); block.disabled = !report.canBlock;
  if (!report.held) act("hold", "Keep for the police", ""); else top.append(make("span", "Kept", "tag kept"));
  act("close", "Delete report", "", true);
  li.append(acts, said); return li;
};
const refresh = async () => {
  const answer = await call("review"); if ($("inside").hidden && !answer.ok) return;
  if (!answer.ok) { $("sum").textContent = answer.error; return; }
  const { count, reports, here, total } = answer;
  $("sum").textContent = `${count ? `${count} report${count === 1 ? "" : "s"} to look at` : "Nothing to look at"}. ${here} here now, ${total.toLocaleString()} joined.`;
  // What is already on the page stays as it is, so an opened photo doesn't close by itself.
  const ids = new Set(reports.map(({ id }) => id));
  for (const [id, li] of shown) if (!ids.has(id) || !li.isConnected) { li.remove(); shown.delete(id); }
  $("reports").querySelector(".empty")?.remove();
  reports.forEach((report, i) => { let li = shown.get(report.id); if (!li) { li = drawReport(report); shown.set(report.id, li); } if ($("reports").children[i] !== li) $("reports").insertBefore(li, $("reports").children[i] ?? null); });
  if (!reports.length) $("reports").append(make("li", "Nothing has been reported. You're all caught up.", "empty"));
};
const showInside = async () => {
  $("door").hidden = true; $("inside").hidden = $("out").hidden = false; $("title").focus();
  await refresh(); clearInterval(refreshing); refreshing = setInterval(() => { if (!document.hidden) void refresh(); }, 30_000);
};

const now = await call("door");
if (now.ok && now.open) await showInside(); else showDoor(now.ok ? "" : now.error);
