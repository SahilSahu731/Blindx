import { COUNTRIES, ownCountry } from "./countries.js";
import { makeGlobe } from "./globe.js";
import { face, person } from "./people.js";
import { TAPS } from "./questions.js";
import { REACTIONS } from "./reactions.js";
import { APPS, logo, profile, username } from "./socials.js";

const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const hash = (text) => [...text].reduce((sum, char) => (sum * 31 + char.codePointAt(0)) >>> 0, 7);
const load = (store, key, fallback) => { try { return JSON.parse(store.getItem(key)) ?? fallback; } catch { return fallback; } };
const save = (store, key, value) => { try { store.setItem(key, JSON.stringify(value)); } catch { /* private browsing */ } };

let screen = "home"; // home, wait, chat
let chat = null; // { you, them, friend, kept, over }
let seek = load(sessionStorage, "psst.seek", null); // what you asked for: { mode, me, want, from, to }. This tab keeps it through a reload.
let online = 0;
let knocking = null;
// Only this browser knows who your friends are. The key is what lets two of them find each other.
let friends = load(localStorage, "psst.friends", []).filter((friend) => typeof friend?.key === "string" && typeof friend.name === "string")
  // Two windows of one browser can be each other's friend, so each window also remembers the names it knows.
  .map((friend) => ({ ...friend, ...load(sessionStorage, "psst.names", {})[friend.key] }));
const present = new Set();

const show = (next) => {
  screen = next;
  for (const id of ["home", "wait", "chat"]) $(id).hidden = id !== next;
  if (next !== "wait") globe.stop();
  document.body.classList.toggle("talking", next === "chat"); $("crowd").hidden = $("foot").hidden = next !== "home";
};

/* ---------- the crowd: drawings, not the people who are here ---------- */
const party = Math.floor(Math.random() * 1e6);
let crowdWidth = 0;
const gather = () => {
  if (innerWidth === crowdWidth) return;
  crowdWidth = innerWidth;
  const size = innerWidth < 560 ? 104 : Math.min(176, 120 + innerWidth / 26); const step = size * 0.78;
  const each = Math.ceil(innerWidth / step) + 1; const all = [];
  for (const row of [0, 1, 2]) for (let i = 0; i < each; i += 1) {
    const x = (i - (row % 2 ? 0.75 : 0.25)) * step; const edge = Math.abs((x + size / 2) / innerWidth - 0.5) * 2;
    const n = row * each + i; const one = document.createElement("div");
    // Higher at the sides, so the middle stays clear for the form.
    const up = (2 - row) * size * 0.5 + edge * edge * size * 0.75 - size * 0.32 + ((n * 37) % 11) * size * 0.012;
    one.style.cssText = `width:${size}px;left:${x}px;bottom:${up}px;--wait:${-((n * 53) % 40) / 10}s;--in:${((n * 29) % 50) / 100}s`;
    one.innerHTML = person(party + n * 101, (n * 5 + row) % 12);
    one.onclick = () => { one.classList.add("peek"); setTimeout(() => one.classList.remove("peek"), 1500); };
    all.push(one);
  }
  $("crowd").replaceChildren(...all);
};
const hop = () => {
  if (calm.matches) return;
  for (const one of $("crowd").children) one.firstChild.animate([{ translate: "0 0" }, { translate: `0 -${14 + Math.random() * 26}px` }, { translate: "0 0" }], { duration: 380, delay: Math.random() * 220, easing: "ease-in-out" });
};
gather(); addEventListener("resize", gather);
// The buttons: a girl and a boy on a date, two boys as friends.
const boy = (seed, look) => person(seed, look).replace(/<circle[^>]*stroke="#ffd83b"[^>]*>/g, "");
$("duo1").innerHTML = `${person(12, 1)}${boy(7, 9)}<svg class="love" viewBox="0 0 24 22"><path d="M12 21C-6 9 4-4 12 5c8-9 18 4 0 16Z" fill="#f0264f"/></svg>`;
$("duo2").innerHTML = boy(2, 9) + boy(12, 0);
const seedOf = (name) => hash(name) % 1e9;

const TINTS = ["#ffd0e0", "#fff0a8", "#d3f1ff", "#cdf5d7", "#ffddb8", "#e6dcff"];

/* ---------- messages ---------- */
const slip = ({ text, mine, n, marks }) => {
  const li = document.createElement("li");
  li.textContent = text; li.dir = "auto";
  // One to three emoji and nothing else are shown big.
  if (/^[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{RI}\u200d\ufe0f\s]+$/u.test(text) && [...new Intl.Segmenter().segment(text.replace(/\s/g, ""))].length < 4) li.classList.add("big3");
  if (mine) li.classList.add("mine"); else li.style.backgroundColor = TINTS[hash(chat.them) % TINTS.length];
  li.tabIndex = 0; if (n) li.dataset.n = n;
  const log = $("log");
  const stuck = log.scrollHeight - log.scrollTop - log.clientHeight < 120;
  log.append(li);
  if (marks) drawMarks(li, marks);
  if (stuck || mine) log.scrollTop = log.scrollHeight;
  if (!calm.matches) li.animate([{ opacity: 0, transform: "translateY(16px) scale(.92)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(.2,1.2,.5,1)" });
  return li;
};
/* Reactions: point at a message, or tap it on a phone. */
let marking = null; let fading;
const drawMarks = (li, change) => {
  li.marks = { mine: null, theirs: null, ...li.marks, ...change };
  const { mine, theirs } = li.marks; const log = $("log");
  const stuck = log.scrollHeight - log.scrollTop - log.clientHeight < 120;
  li.querySelector(".marks")?.remove(); li.classList.toggle("marked", Boolean(mine || theirs));
  if (!mine && !theirs) return;
  const badge = document.createElement("span"); badge.className = "marks"; badge.role = "img";
  badge.textContent = mine === theirs ? `${mine} 2` : `${theirs ?? ""}${mine ?? ""}`;
  badge.ariaLabel = [theirs && `They reacted ${theirs}`, mine && `You reacted ${mine}`].filter(Boolean).join(", ");
  li.append(badge);
  if (stuck) log.scrollTop = log.scrollHeight;
  if (!calm.matches) badge.animate([{ scale: 0 }, { scale: 1.35 }, { scale: 1 }], { duration: 300, easing: "ease-out" });
};
const hideMarks = () => { clearTimeout(fading); marking = null; $("marks").hidden = true; };
const showMarks = (li) => {
  clearTimeout(fading);
  if (marking === li || !li?.dataset.n || !chat || chat.over) return;
  marking = li; const bar = $("marks"); bar.hidden = false;
  for (const button of bar.children) button.setAttribute("aria-pressed", String(button.textContent === li.marks?.mine));
  const box = li.getBoundingClientRect(); const top = $("log").getBoundingClientRect().top;
  // Above the message, or under it when there is no room.
  bar.style.top = `${box.top - bar.offsetHeight + 4 > top ? box.top - bar.offsetHeight + 4 : box.bottom - 4}px`;
  const left = li.classList.contains("mine") ? box.right - bar.offsetWidth : box.left;
  bar.style.left = `${Math.max(8, Math.min(left, innerWidth - bar.offsetWidth - 8))}px`;
};
$("marks").append(...REACTIONS.map((emoji) => {
  const button = document.createElement("button"); button.type = "button"; button.textContent = emoji;
  button.onclick = async () => {
    const li = marking; if (!li) return;
    const was = li.marks?.mine ?? null; const now = was === emoji ? null : emoji;
    hideMarks(); drawMarks(li, { mine: now });
    const answer = await ask("react", { n: Number(li.dataset.n), emoji: now });
    if (!answer.ok && li.isConnected) { drawMarks(li, { mine: was }); note(fail(answer), 4000); }
  };
  return button;
}));
const lineOf = (event) => event.target.closest("#log li:not(#dots)");
const fadeMarks = (event) => { if (event.pointerType === "mouse") { clearTimeout(fading); fading = setTimeout(hideMarks, 220); } };
$("log").onpointerover = (event) => { if (event.pointerType === "mouse") { const li = lineOf(event); if (li) showMarks(li); else fadeMarks(event); } };
$("log").onpointerleave = fadeMarks;
$("marks").onpointerenter = () => clearTimeout(fading);
$("marks").onpointerleave = fadeMarks;
$("log").onclick = (event) => { if (event.pointerType !== "mouse") { const li = lineOf(event); if (li && li !== marking) showMarks(li); else hideMarks(); } };
// Holding works too, instead of the phone's own menu.
$("log").oncontextmenu = (event) => { if (event.pointerType === "touch" && lineOf(event)) { event.preventDefault(); showMarks(lineOf(event)); } };
$("log").onscroll = hideMarks;
$("log").onkeydown = (event) => { const li = lineOf(event); if (li && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); showMarks(li); $("marks").firstChild.focus(); } };
$("marks").onkeydown = (event) => { if (event.key === "Escape") { const li = marking; hideMarks(); li?.focus(); } };
document.addEventListener("pointerdown", (event) => { if (marking && !event.target.closest("#marks,#log")) hideMarks(); });

// Three moving dots where their next message will land. Gone if they stop for a few seconds.
const dots = document.createElement("li"); dots.id = "dots";
dots.innerHTML = '<span class="sr"></span><i></i><i></i><i></i>';
let resting;
// The line under their name.
// How long this chat has been going, next to their country.
const age = document.createElement("span"); let aging;
const showAge = () => {
  if (!chat || chat.over) { clearInterval(aging); return; }
  const seconds = Math.max(0, Math.floor((Date.now() - chat.since) / 1000));
  age.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};
const status = () => {
  $("dot").className = !chat || chat.over ? "off" : chat.away ? "away" : "";
  if (!chat) return;
  if (dots.isConnected) { $("place").textContent = "typing…"; return; }
  const where = document.createElement("span"); where.textContent = chat.country ? COUNTRIES[chat.country][0] : "Your friend";
  $("place").replaceChildren(...(chat.country ? [place(chat.country)[0]] : []), where, age);
};
const hush = () => { clearTimeout(resting); dots.remove(); status(); };
const showDots = () => {
  clearTimeout(resting); resting = setTimeout(hush, 3500);
  if (dots.isConnected) return;
  const log = $("log"); const stuck = log.scrollHeight - log.scrollTop - log.clientHeight < 120;
  dots.firstChild.textContent = `${chat.them} is typing`;
  dots.style.backgroundColor = TINTS[hash(chat.them) % TINTS.length];
  log.append(dots); status();
  if (stuck) log.scrollTop = log.scrollHeight;
};
let quiet;
const note = (text, ms) => { clearTimeout(quiet); $("note").textContent = text; if (ms) quiet = setTimeout(() => { $("note").textContent = chat?.away ? awayText() : ""; }, ms); };
const awayText = () => `${chat.them} lost their connection. Waiting for them…`;

const ping = (title) => {
  if (!document.hidden) return;
  document.title = title;
  try {
    const audio = new AudioContext(); const tone = audio.createOscillator(); const volume = audio.createGain();
    tone.frequency.value = 660; volume.gain.setValueAtTime(0.08, audio.currentTime); volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.35);
    tone.connect(volume).connect(audio.destination); tone.start(); tone.stop(audio.currentTime + 0.36);
    tone.onended = () => audio.close();
  } catch { /* no sound allowed */ }
};
const TITLE = document.title;
document.addEventListener("visibilitychange", () => { if (!document.hidden) document.title = TITLE; });

/* ---------- screens ---------- */
const globe = makeGlobe($("globe"));
const THE = /^(?:United|Netherlands|Philippines|Bahamas|Maldives|Gambia|Dominican Republic|Central African|DR Congo|Caribbean|US |British Virgin|.* Islands$)/;
const country = (code) => { const name = COUNTRIES[code]?.[0] ?? ""; return THE.test(name) ? `the ${name}` : name; };
const openChat = async (data, fresh) => {
  const searching = screen === "wait";
  const known = data.friend && friends.find((friend) => friend.key === data.friend);
  chat = { ...data, them: known?.name ?? data.them, you: known?.you ?? data.you, over: false, away: !data.here, since: Date.now() - (data.age || 0) };
  clearInterval(aging); aging = setInterval(showAge, 1000); showAge();
  const now = chat;
  hideKnock(); document.querySelectorAll("dialog[open]").forEach((dialog) => dialog.close());
  $("name").textContent = chat.them;
  $("ask").textContent = data.question;
  // A drawing made from their made-up name. The blindfold stays on until you keep each other.
  $("face").innerHTML = face(seedOf(chat.them)); $("face").classList.toggle("seen", Boolean(data.friend));
  hush(); hideMarks(); $("log").replaceChildren(); $("text").value = ""; showEmojis(false); drawIdeas();
  data.said.forEach(slip);
  if (data.swapped) drawSwapped(data.swapped);
  if (data.swap) drawSwap();
  for (const id of ["top", "note", "say", "starters"]) $(id).hidden = false;
  $("after").hidden = true;
  drawKeep();
  if (fresh) ping("(!) Someone is here");
  if (searching && fresh) {
    // The plane lands in the country of the person it really found.
    $("waith").textContent = known ? `${chat.them} is here!` : `Found someone in ${country(chat.country)}!`;
    $("waitp").textContent = known ? "" : `You'll know them as ${chat.them}.`; $("waitb").classList.add("off");
    const arrival = globe.found(chat.country);
    setTimeout(() => {
      if (chat !== now || screen !== "wait") return;
      $("met").innerHTML = person(seedOf(chat.them)); $("met").classList.toggle("seen", Boolean(known)); $("met").hidden = false;
    }, document.hidden ? 0 : 1300);
    await arrival;
    if (chat !== now || screen !== "wait") return;
  }
  show("chat"); drawArrows(); $("log").scrollTop = $("log").scrollHeight;
  if (chat.over) return;
  note(chat.away ? awayText() : fresh ? `You're ${chat.you}. ${known ? `${chat.them} is back.` : "You could both answer the question."}` : "", chat.away ? 0 : 7000);
  if (matchMedia("(hover:hover)").matches) $("text").focus(); else $("name").focus();
};
// Conversation starters above the message box. One tap sends it and a new one takes its place.
const SHOWN = 8;
let left = []; let gone = new Set(); let tapped = false;
const shuffled = (list) => list.map((text) => [Math.random(), text]).sort((a, b) => a[0] - b[0]).map(([, text]) => text);
const nextIdea = () => {
  const showing = [...$("ideas").children].map((button) => button.textContent);
  // Dealt them all: go round again, without the ones already asked in this chat.
  if (!left.length) left = shuffled(TAPS[chat.mode === "date" ? "date" : "friend"].filter((text) => !gone.has(text) && !showing.includes(text)));
  return left.pop();
};
const popIn = (button, delay = 0) => { if (!calm.matches) button.animate([{ opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1 }], { duration: 260, delay, fill: "backwards", easing: "ease-out" }); };
const drawArrows = () => {
  const row = $("ideas"); const far = row.scrollWidth - row.clientWidth;
  $("strip").classList.toggle("before", row.scrollLeft >= 4); $("strip").classList.toggle("after", row.scrollLeft <= far - 4);
};
const swapIdea = (text) => {
  gone.add(text); left = left.filter((one) => one !== text);
  for (const button of [...$("ideas").children]) {
    if (button.textContent !== text) continue;
    const next = nextIdea();
    if (next) { button.textContent = next; popIn(button); } else button.remove();
  }
  drawArrows();
};
const dealIdeas = (first = []) => {
  const list = [...first]; $("ideas").replaceChildren();
  while (list.length < SHOWN) { const next = nextIdea(); if (!next || list.includes(next)) break; list.push(next); }
  $("ideas").append(...list.map((text, i) => {
    const button = document.createElement("button"); button.type = "button"; button.textContent = text;
    button.onclick = () => {
      // A double tap must not send two.
      if (tapped || !chat || chat.over) return;
      tapped = true; setTimeout(() => { tapped = false; }, 900);
      const said = button.textContent; send(said); swapIdea(said);
    };
    popIn(button, i * 30);
    return button;
  }));
  $("ideas").scrollLeft = 0; drawArrows();
};
const drawIdeas = () => {
  left = []; gone = new Set(chat.said.map(({ text }) => text));
  dealIdeas(chat.said.length ? [] : shuffled(TAPS.hello).slice(0, 2));
};
const slide = (way) => $("ideas").scrollBy({ left: way * $("ideas").clientWidth * 0.8, behavior: calm.matches ? "auto" : "smooth" });
$("prev").onclick = () => slide(-1);
$("more").onclick = () => slide(1);
$("fresh").onclick = () => {
  if (!calm.matches) $("fresh").firstChild.animate([{ rotate: "0deg" }, { rotate: "360deg" }], { duration: 450, easing: "ease-out" });
  dealIdeas();
};
$("ideas").onscroll = drawArrows; addEventListener("resize", drawArrows);
const HEART = '<svg class="full" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S3.500 15 3.500 9a4.600 4.600 0 0 1 8.500-2.500A4.600 4.600 0 0 1 20.500 9c0 6-8.500 11-8.500 11Z"/></svg>';
const HANDS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 17l2 2a1 1 0 1 0 3-3"/><path d="M14 14l2.500 2.500a1 1 0 1 0 3-3l-3.880-3.880a3 3 0 0 0-4.240 0l-.880.880a1 1 0 1 1-3-3l2.810-2.810a5.790 5.790 0 0 1 7.060-.870l.470.280a2 2 0 0 0 1.420.250L21 4"/><path d="M21 3l1 11h-2M3 3L2 14l6.500 6.500a1 1 0 1 0 3-3M3 4h8"/></svg>';
const drawKeep = () => {
  $("keep").hidden = Boolean(chat.friend) || chat.over;
  $("keep").disabled = chat.kept;
  $("keep").innerHTML = chat.mode === "date" ? HEART : HANDS;
  $("keep").dataset.tip = $("keep").ariaLabel = chat.kept ? "Waiting for them" : "Keep in touch";
};
// Ending a chat can't be undone, so these two ask once more.
const sure = (id, act) => {
  const button = $(id); const label = button.querySelector("span"); const text = label.textContent; let asking;
  const reset = () => { clearTimeout(asking); asking = 0; label.textContent = text; button.classList.remove("sure"); };
  button.onclick = () => {
    if (asking) { reset(); act(); return; }
    label.textContent = "Sure?"; button.classList.add("sure"); asking = setTimeout(reset, 3000);
  };
  button.onblur = reset;
};
const closeChat = (why, more) => {
  hush(); hideMarks();
  if (!chat || chat.over) return;
  chat.over = true; chat.away = false; status();
  drop(); showMenu(false);
  for (const id of ["top", "say", "starters"]) $(id).hidden = true;
  const minutes = Math.floor((Date.now() - chat.since) / 60_000);
  $("endface").innerHTML = $("face").innerHTML;
  $("endh").textContent = why; $("endp").textContent = more ?? (minutes ? `You two talked for ${minutes} minute${minutes === 1 ? "" : "s"}.` : "That was a quick one.");
  $("next").hidden = !seek; $("done").classList.toggle("go", !seek);
  $("after").hidden = $("report2").hidden = false;
  note(""); $("note").hidden = true;
  $("log").scrollTop = $("log").scrollHeight;
  $("endh").focus({ preventScroll: true });
};
let patience;
const waiting = () => {
  const who = { woman: "Women", man: "Men", nonbinary: "Non-binary people", any: "Anyone" }[seek.want];
  $("waith").textContent = seek.mode === "date" ? "Finding your date" : "Finding your friend";
  const kind = document.createElement("span"); kind.textContent = seek.to === "any" ? `${who}, anywhere in the world` : `${who} from ${country(seek.to)}`;
  $("waitp").replaceChildren(place(seek.to)[0], kind);
  tip(0);
};
const TIPS = [
  "You'll meet as soon as someone fits what you want, and you fit what they want.",
  "They can't see your face, and you can't see theirs.",
  "You'll both get the same question, so nobody has to start with hi.",
  "If you both press Keep in touch, the blindfolds come off.",
  "If only you press Keep in touch, they're never told.",
  "You can open another tab. We'll make a sound when someone comes.",
];
const tip = (n) => {
  // When nobody else is here, say so first.
  const text = online < 2 && n % 2 === 0 ? "You're the only one here right now. Leave this page open, or invite someone." : TIPS[n % TIPS.length];
  if ($("tip").textContent === text) return;
  $("tip").textContent = text;
  if (!calm.matches) $("tip").animate([{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }], { duration: 350, easing: "ease-out" });
};
let ticking = 0;
const clock = () => {
  clearInterval(ticking);
  const began = Date.now(); let shown = 0;
  const draw = () => {
    if (screen !== "wait" || chat) { clearInterval(ticking); return; }
    const seconds = Math.floor((Date.now() - began) / 1000);
    $("time").textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    if (Math.floor(seconds / 6) !== shown) { shown = Math.floor(seconds / 6); tip(shown); }
  };
  draw(); ticking = setInterval(draw, 1000);
};
$("sky").replaceChildren(...Array.from({ length: 70 }, (_, i) => {
  const star = document.createElement("i"); const size = 2 + (i * 7) % 4;
  star.style.cssText = `left:${(i * 61.8034) % 100}%;top:${(i * 37.7 + (i * i) % 11) % 78}%;width:${size}px;height:${size}px;--wait:${-((i * 13) % 50) / 10}s`;
  return star;
}));
const fail = (answer) => {
  if (answer.code === "CRISIS") { $("help").showModal(); return ""; }
  return answer.error || "We can't reach the page right now. Check your connection and try again.";
};

/* ---------- swapping socials ---------- */
const make = (tag, text = "", className = "") => { const one = document.createElement(tag); one.textContent = text; one.className = className; if (tag === "button") one.type = "button"; return one; };
const listed = (apps) => new Intl.ListFormat("en").format(apps.map((app) => APPS[app].name));
const logos = (apps) => { const row = make("div", "", "logos"); row.innerHTML = apps.map(logo).join(""); return row; };
const swapCard = (title, text, ...rest) => {
  // An open ask is replaced. Usernames already swapped stay until newer ones arrive.
  $("log").querySelector(".swap:not(.done)")?.remove();
  const card = make("li", "", "swap"); card.append(make("strong", title), ...(text ? [make("p", text)] : []), ...rest);
  $("log").append(card); $("log").scrollTop = $("log").scrollHeight;
  if (!calm.matches) card.animate([{ opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1 }], { duration: 320, easing: "cubic-bezier(.2,1.4,.4,1)" });
  return card;
};
const drop = () => { chat.swap = null; $("log").querySelector(".swap:not(.done)")?.remove(); };
const choices = (...buttons) => { const row = make("div", "", "row"); row.append(...buttons); return row; };

// Nobody is told the other person's gender. This only repeats who you asked to meet.
const they = () => (!chat.friend && { woman: ["She", "her", "her", "wants"], man: ["He", "him", "his", "wants"] }[seek?.want]) || ["They", "them", "their", "want"];
const them = () => they()[1];
const askFor = async (want) => {
  showMenu(false); const now = chat; const answer = await ask("swap", { want });
  if (chat !== now || chat.over) return;
  if (!answer.ok) { note(fail(answer), 5000); return; }
  chat.swap = { mine: true, want }; drawSwap();
};
/** What they get: the apps asked for, or a free choice. They give any of them, or reject. */
const giveCard = (want) => {
  const form = make("form"); form.noValidate = true;
  const pick = make("div", "", "pick"); const names = make("div", "", "names"); const oops = make("p", "", "oops"); oops.role = "alert";
  const go = make("button", "Give social", "go"); go.type = "submit";
  const no = make("button", "Reject"); no.onclick = () => { ask("swapback", { give: [] }); drop(); };
  const toggle = (button, focus) => {
    const { app } = button.dataset; const there = names.querySelector(`[name="${app}"]`); oops.textContent = "";
    button.ariaPressed = String(!there);
    if (there) there.closest("label").remove();
    else {
      const row = make("label"); const input = make("input"); const number = app === "whatsapp";
      Object.assign(input, { name: app, maxLength: 400, autocomplete: "off", spellcheck: false, placeholder: number ? "+91 98… your phone number" : `${APPS[app].name} username or link`, inputMode: number ? "tel" : "text", ariaLabel: number ? "Your WhatsApp phone number" : `Your ${APPS[app].name} username or link` });
      const tidy = () => { const name = input.value.includes("/") && username(input.value, app); if (name) { input.value = name; oops.textContent = ""; } };
      input.onpaste = () => setTimeout(tidy); input.onchange = tidy;
      input.setAttribute("autocapitalize", "none");
      row.innerHTML = logo(app); row.append(input); names.append(row);
      if (focus) input.focus();
    }
    go.disabled = !names.children.length;
    $("log").scrollTop = $("log").scrollHeight;
  };
  pick.append(...[...want, ...Object.keys(APPS).filter((app) => !want.includes(app))].map((app) => {
    const button = make("button"); button.dataset.app = app; button.ariaPressed = "false"; button.ariaLabel = button.title = APPS[app].name;
    button.innerHTML = logo(app); button.onclick = () => toggle(button, true); return button;
  }));
  form.onsubmit = async (event) => {
    event.preventDefault();
    const inputs = [...names.querySelectorAll("input")]; const filled = inputs.filter((input) => input.value.trim());
    const bad = filled.find((input) => !username(input.value, input.name)) ?? (filled.length ? null : inputs[0]);
    if (bad) { oops.textContent = !filled.length ? "Type at least one first." : bad.name === "whatsapp" ? "Use the full number with country code, like +91." : `Type your ${APPS[bad.name].name} username, or paste the link to your profile.`; bad.focus(); $("log").scrollTop = $("log").scrollHeight; return; }
    const now = chat; go.disabled = true;
    const answer = await ask("swapback", { give: filled.map((input) => ({ app: input.name, name: input.value })) });
    go.disabled = false;
    if (chat === now && !chat.over && !answer.ok) oops.textContent = fail(answer);
  };
  form.append(pick, names, oops, choices(go, no));
  swapCard(`${they()[0]} ${they()[3]} your ${want.length ? listed(want) : "social"}`, want.length ? "Give it, pick another, or reject." : "Pick any you want to give, or reject.", form);
  go.disabled = true; for (const app of want) toggle(pick.querySelector(`[data-app="${app}"]`));
};
const drawSwap = () => {
  const { swap } = chat;
  if (!swap.mine) { giveCard(swap.want); return; }
  const cancel = make("button", "Cancel"); cancel.onclick = () => { ask("unswap"); drop(); };
  swapCard(`You asked for ${swap.want.length ? `${they()[2]} ${listed(swap.want)}` : `${they()[2]} social`}`, `Waiting for ${them()} to choose.`, ...(swap.want.length ? [logos(swap.want)] : []), choices(cancel));
};
const showMenu = (open) => {
  $("menu").hidden = !open; $("social").setAttribute("aria-expanded", String(open));
  if (!open) return;
  $("menup").textContent = `Pick one, or just ask ${them()}`; $("askany").textContent = `Ask ${them()}`;
  if (!calm.matches) $("menu").animate([{ opacity: 0, transform: "translateY(-8px) scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "cubic-bezier(.2,1.4,.4,1)" });
};
$("four").innerHTML = ["instagram", "snapchat", "facebook", "whatsapp"].map(logo).join("");
$("apps").append(...Object.keys(APPS).map((app) => {
  const button = make("button"); button.innerHTML = `${logo(app)}<span>${APPS[app].name}</span>`; button.onclick = () => askFor([app]); return button;
}));
$("askany").onclick = () => askFor([]);
$("social").onclick = () => {
  if (!chat || chat.over) return;
  if (chat.swap) { $("log").scrollTop = $("log").scrollHeight; note(chat.swap.mine ? `${chat.them} hasn't answered yet.` : `Answer ${chat.them} first.`, 4000); return; }
  showMenu($("menu").hidden);
};
document.addEventListener("pointerdown", (event) => { if (!$("menu").hidden && !event.target.closest("#menu,#social")) showMenu(false); });
$("card").onkeydown = (event) => { if (event.key === "Escape" && !$("menu").hidden) { showMenu(false); $("social").focus(); } };
const drawSwapped = ({ theirs, yours }) => {
  const rows = Object.entries(theirs).map(([app, name], i) => {
    const row = make("div", "", "handle"); row.innerHTML = logo(app);
    const url = profile(app, name);
    const copy = make("button", "Copy"); copy.ariaLabel = `Copy their ${APPS[app].name}`;
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(url || name); copy.textContent = "Copied"; } catch { getSelection().selectAllChildren(row.querySelector("b")); copy.textContent = "Selected"; }
      setTimeout(() => { copy.textContent = "Copy"; }, 1800);
    };
    const text = make("b", name); if (url) text.append(make("small", url.replace(/^https:\/\/(www\.)?/, "")));
    row.append(text, copy);
    if (url) {
      const link = make("a", "Open"); link.href = url; link.target = "_blank"; link.rel = "noopener noreferrer"; link.ariaLabel = `Open their ${APPS[app].name}`;
      row.append(link);
    }
    // Each one flips over, one after another.
    if (!calm.matches) row.animate([{ transform: "rotateX(90deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, delay: 250 + i * 160, fill: "backwards", easing: "cubic-bezier(.2,1.4,.4,1)" });
    return row;
  });
  const gave = Object.keys(yours); $("log").querySelector(".swap.done")?.remove();
  const back = make("button", `Ask ${them()} back`, "go"); back.onclick = () => askFor([]);
  if (rows.length) swapCard(`${they()[0]} gave you`, "", ...rows, make("p", "Save this now. It's gone when the chat closes.")).classList.add("done");
  else swapCard(`You gave your ${listed(gave)}`, `${they()[0]} can see it now.`, choices(back)).classList.add("done");
};
/* ---------- talking to the server ---------- */
const socket = window.io("/psst", { transports: ["websocket"], auth: (give) => give({ token: load(sessionStorage, "psst.token", undefined) }) });
const ask = async (event, data) => {
  try { return await socket.timeout(10_000).emitWithAck(event, ...(data === undefined ? [] : [data])); } catch { return { ok: false }; }
};

const look = async () => {
  save(sessionStorage, "psst.seek", seek);
  chat = null; show("wait"); waiting(); clock(); globe.start(seek.from, seek.to);
  $("waitb").classList.remove("off"); $("met").hidden = true; $("widen").hidden = true; clearTimeout(patience);
  if (seek.to !== "any") patience = setTimeout(() => { $("widen").hidden = false; }, 12_000);
  $("waith").focus({ preventScroll: true });
  const answer = await ask("find", { ...seek, adult: true });
  if (answer.ok || screen !== "wait") return;
  home(); $("err").textContent = fail(answer);
};
const home = () => { clearTimeout(patience); chat = null; show("home"); };

socket.on("hello", (data) => {
  save(sessionStorage, "psst.token", data.token); count(data.here);
  if (friends.length) ask("friends", { keys: friends.map((friend) => friend.key) });
  if (data.chat) openChat(data.chat, false);
  else if (screen === "chat") closeChat("This chat has ended", "The connection dropped for too long.");
  else if (screen === "wait" && !data.waiting && !chat) look();
});
socket.on("connect_error", (error) => {
  $("here").textContent = "";
  if (screen !== "chat") { $("err").textContent = error.message === "CLOSED" ? "Psst is closed for now. Come back soon." : "We can't reach Psst right now. Still trying."; }
});
socket.on("connect", () => { if (screen === "home") $("err").textContent = ""; });
socket.on("disconnect", (reason) => {
  if (reason === "io server disconnect") { if (screen === "chat") closeChat("This chat moved", "It's open somewhere else now."); else { home(); $("err").textContent = "Psst is open in another tab now."; } return; }
  if (screen === "chat" && !chat.over) note("Your connection dropped. Reconnecting…");
});
const count = (here) => {
  const crowded = online > 1;
  online = here; $("here").textContent = here > 1 ? `${here} here now` : "Just you for now";
  if (screen === "wait" && !chat && (online > 1) !== crowded) waiting();
};
socket.on("online", (data) => count(data.here));
socket.on("met", (data) => openChat(data, true));
let typing;
socket.on("question", (data) => {
  if (!chat || chat.over) return;
  $("ask").textContent = data.text;
  if (!calm.matches) $("ask").animate([{ transform: "rotateX(80deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "ease-out" });
  if (!data.mine) note(`${chat.them} picked a new question.`, 4000);
});
socket.on("swap", (data) => {
  if (!chat || chat.over) return;
  showMenu(false); chat.swap = { ...data, mine: false }; drawSwap(); ping(`(!) ${chat.them} asked for your socials`);
});
socket.on("unswap", () => { if (chat && !chat.over) { drop(); note(`${chat.them} took the question back.`, 4000); } });
socket.on("noswap", () => { if (chat && !chat.over) { drop(); note(`${chat.them} would rather not right now.`, 5000); } });
socket.on("swapped", (data) => { if (chat && !chat.over) { chat.swap = null; drawSwapped(data); ping(`(!) ${chat.them} gave you their social`); } });
socket.on("typing", () => { if (!chat || chat.over) return; showDots(); });
socket.on("reacted", ({ n, emoji }) => { const li = $("log").querySelector(`[data-n="${n}"]`); if (li && chat && !chat.over) drawMarks(li, { theirs: emoji }); });
socket.on("said", (data) => { if (!chat || chat.over) return; hush(); note(""); slip({ ...data, mine: false }); swapIdea(data.text); ping(`(!) ${chat.them} wrote back`); });
socket.on("away", () => { if (chat) { chat.away = true; hush(); status(); note(awayText()); } });
socket.on("back", () => { if (chat) { chat.away = false; status(); note(`${chat.them} is back.`, 2500); } });
socket.on("over", () => closeChat(`${chat?.them} left`));
socket.on("stopped", (data) => { home(); $("err").textContent = data.error; });

/* ---------- friends ---------- */
const drawFriends = () => {
  const near = friends.filter((friend) => present.has(friend.key)).length;
  $("friends").hidden = !friends.length;
  $("friends").classList.toggle("on", near > 0);
  $("friends").textContent = near ? `Friends: ${near} here` : "Friends";
  $("people").replaceChildren(...friends.map((friend) => {
    const li = document.createElement("li"); const who = document.createElement("span");
    const name = document.createElement("b"); const state = document.createElement("small");
    name.textContent = friend.name; state.textContent = present.has(friend.key) ? "Here now" : "Not here right now";
    who.append(name, state);
    const call = document.createElement("button"); call.type = "button"; call.className = "go"; call.textContent = "Knock";
    call.disabled = !present.has(friend.key) || chat?.friend === friend.key && !chat.over;
    call.onclick = async () => {
      call.disabled = true; const answer = await ask("knock", { key: friend.key });
      state.textContent = answer.ok ? "Knocked. They have a minute to answer." : fail(answer);
    };
    const drop = document.createElement("button"); drop.type = "button"; drop.textContent = "Forget";
    drop.onclick = () => {
      if (drop.dataset.sure) { friends = friends.filter((one) => one !== friend); save(localStorage, "psst.friends", friends); ask("unfriend", { key: friend.key }); drawFriends(); if (!friends.length) $("list").close(); return; }
      drop.dataset.sure = "1"; drop.textContent = "Forget for good?";
    };
    li.append(who, call, drop); return li;
  }));
};
socket.on("friends", (data) => {
  friends = [{ key: data.key, name: data.name, you: data.you }, ...friends].slice(0, 100);
  save(localStorage, "psst.friends", friends);
  save(sessionStorage, "psst.names", { ...load(sessionStorage, "psst.names", {}), [data.key]: { name: data.name, you: data.you } });
  if (chat) { chat.friend = data.key; drawKeep(); $("face").classList.add("seen"); }
  note(`You both chose to keep in touch. ${data.name} is in your friends now.`, 8000);
  drawFriends();
});
socket.on("friend", (data) => { if (data.here) present.add(data.key); else present.delete(data.key); drawFriends(); });
const hideKnock = () => { $("knock").hidden = true; knocking = null; };
socket.on("knocked", (data) => {
  const friend = friends.find((one) => one.key === data.key);
  if (!friend) return;
  knocking = data.key; $("who").textContent = `${friend.name} is knocking.${chat && !chat.over ? " Letting them in ends this chat." : ""}`;
  $("knock").hidden = false; ping(`(!) ${friend.name} is knocking`);
  setTimeout(() => { if (knocking === data.key) hideKnock(); }, 60_000);
});
socket.on("busy", (data) => { const friend = friends.find((one) => one.key === data.key); if (friend) { drawFriends(); $("here").textContent = `${friend.name} can't talk right now`; } });
$("yes").onclick = async () => { const own = knocking; $("list").close(); hideKnock(); const answer = await ask("answer", { key: own, yes: true }); if (!answer.ok) { $("here").textContent = fail(answer); } };
$("no").onclick = () => { ask("answer", { key: knocking, yes: false }); hideKnock(); };
$("friends").onclick = () => { drawFriends(); $("list").showModal(); };

/* ---------- buttons ---------- */
$("adult").checked = load(localStorage, "psst.adult", false) === true;
const picked = (name) => document.querySelector(`input[name=${name}]:checked`)?.value ?? "";
const past = load(localStorage, "psst.seek", {});
const options = Object.entries(COUNTRIES).map(([code, [name]]) => new Option(name, code));
const own = ownCountry();
$("to").append(new Option("Anywhere in the world", "any"), ...options);
$("to").value = COUNTRIES[past.to] ? past.to : "any";
const GLOBE = '<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="12" fill="#3f8cff"/><path d="M5 6.500c3-3 8-4.500 10-3 1 2-2 2.500-2 4.500s-2 2-3 4 2 2 3 4-1 5-3 6c-2-2-1-4-3-6s-4-2-5-4c0-2 1-4 3-5.500ZM19 9c2-1 4 0 5.500 1.500 1 3 .5 7-2 9.500-2 0-1-3-3-4s-3-5-.5-7Z" fill="#5fd38a"/></svg>';
// Two letters become a flag. Where a device has no flag pictures (Windows), the letters show instead.
const flag = (code) => String.fromCodePoint(...[...code].map((letter) => 127397 + letter.charCodeAt(0)));
const place = (code) => {
  const icon = document.createElement("i"); icon.className = "flag"; icon.ariaHidden = "true";
  if (code === "any") icon.innerHTML = GLOBE; else icon.textContent = flag(code);
  const name = document.createElement("span"); name.textContent = code === "any" ? "Anywhere in the world" : COUNTRIES[code][0];
  return [icon, name];
};
const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const drawPlace = () => $("place2").replaceChildren(...place($("to").value));
const choosePlace = (code) => { $("to").value = code; drawPlace(); $("where").close(); };
// Anywhere first, then their own country, then everyone else.
const places = [...new Set(["any", ...(own ? [own] : []), ...Object.keys(COUNTRIES)])].map((code) => {
  const li = document.createElement("li"); const button = document.createElement("button");
  button.type = "button"; button.append(...place(code)); button.onclick = () => choosePlace(code); li.append(button);
  return { code, li, button, words: plain(code === "any" ? "anywhere in the world global" : `${COUNTRIES[code][0]} ${{ GB: "uk england britain", US: "usa america", AE: "uae" }[code] ?? ""}`) };
});
$("places").append(...places.map(({ li }) => li));
const sift = () => {
  const words = plain($("seekc").value.trim()); let some = false;
  for (const each of places) { each.li.hidden = !each.words.includes(words); some ||= !each.li.hidden; }
  $("nowhere").textContent = some ? "" : "No country with that name."; $("places").scrollTop = 0;
};
$("seekc").oninput = sift;
$("seekc").onkeydown = (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  const first = places.find(({ li }) => !li.hidden); if (first && $("seekc").value.trim()) choosePlace(first.code);
};
$("place2").onclick = () => {
  $("seekc").value = ""; sift();
  for (const { code, button } of places) button.setAttribute("aria-pressed", String(code === $("to").value));
  $("where").showModal();
  places.find(({ code }) => code === $("to").value).li.scrollIntoView({ block: "center" });
};
$("where").onclick = (event) => { if (event.target === $("where")) $("where").close(); };
drawPlace();
// Asked only when the device gives no clue at all.
$("ours").hidden = Boolean(own);
$("from").append(new Option("Choose your country", ""), ...options.map((option) => option.cloneNode(true)));
$("from").value = own;
$("known").textContent = own ? `They'll see a made-up name and your country: ${country(own)}` : "They'll see a made-up name and your country";
for (const name of ["mode", "me", "want"]) for (const input of document.getElementsByName(name)) if (input.value === past[name]) input.checked = true;
const drawMode = () => {
  const date = picked("mode") === "date";
  $("title").textContent = date ? "Go on a blind date." : "Make a blind friend.";
  $("go").textContent = date ? "Find my date" : "Find my friend";
};
for (const input of document.getElementsByName("mode")) input.onchange = () => { drawMode(); hop(); };
drawMode();
$("start").onsubmit = (event) => {
  event.preventDefault();
  seek = { mode: picked("mode"), me: picked("me"), want: picked("want"), from: $("from").value, to: $("to").value };
  $("err").textContent = !seek.me ? "Tell us who you are first." : !seek.want ? "Choose who you want to meet." : !seek.from ? "Choose the country you're in."
    : !$("adult").checked ? "Psst is only for people 18 and over. Tick the box if that's you." : "";
  if ($("err").textContent) return;
  save(localStorage, "psst.adult", true); save(localStorage, "psst.seek", seek);
  look();
};
$("widen").onclick = () => { seek = { ...seek, to: "any" }; look(); };
$("ask2").onclick = async () => { $("ask2").disabled = true; const answer = await ask("question"); $("ask2").disabled = false; if (!answer.ok) note(fail(answer), 4000); };
$("stop").onclick = () => { ask("stop"); home(); };
const INVITE = "Invite a friend";
$("link").textContent = INVITE;
$("link").onclick = async () => {
  const url = `${location.origin}/psst`;
  // Phones open their own share sheet; everything else copies the link.
  if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title: "Psst.", url }); } catch { /* They closed it. */ } return; }
  try { await navigator.clipboard.writeText(url); $("link").textContent = "Link copied"; } catch { $("link").textContent = `${location.host}/psst`; }
  setTimeout(() => { $("link").textContent = INVITE; }, 4000);
};
$("say").onsubmit = (event) => {
  event.preventDefault();
  const text = $("text").value.trim();
  if (!text || !chat || chat.over) return;
  $("text").value = ""; showEmojis(false); send(text);
};
const EMOJI = "😂 😊 😍 🥰 😘 😉 😏 😅 🤣 😭 🥺 😳 🙈 😎 🤔 🙄 😴 🤯 😱 😇 🤭 🤫 😋 😜 🤗 🫣 🫠 🥲 😢 😤 😬 🤨 ❤️ 💕 💖 💔 🔥 ✨ 🎉 💯 👍 👎 👏 🙏 🙌 👋 ✌️ 🤞 🤝 💪 👀 💀 🌹 🌸 🌙 ☀️ 🌧️ 🌍 ☕ 🍕 🍦 🍫 🍿 🎵 🎮 🎬 📚 ⚽ 🐶 🐱 ✈️ 🏖️".split(" ");
const showEmojis = (open) => { $("emojis").hidden = !open; $("smile").setAttribute("aria-expanded", String(open)); };
$("emojis").append(...EMOJI.map((emoji) => {
  const button = document.createElement("button"); button.type = "button"; button.textContent = emoji;
  button.onclick = () => {
    const box = $("text");
    if (box.value.length - (box.selectionEnd - box.selectionStart) + emoji.length > box.maxLength) return;
    box.setRangeText(emoji, box.selectionStart, box.selectionEnd, "end"); box.dispatchEvent(new Event("input"));
  };
  return button;
}));
// A mouse opens it by pointing and closes it by moving away. A click keeps it open; touch only taps.
let pinned = false; let leaving;
$("smile").onclick = () => { pinned = $("emojis").hidden || !pinned; showEmojis(pinned); };
for (const id of ["smile", "emojis"]) {
  $(id).onpointerenter = (event) => {
    if (event.pointerType !== "mouse") return;
    clearTimeout(leaving); if ($("emojis").hidden) { pinned = false; showEmojis(true); }
  };
  $(id).onpointerleave = (event) => {
    if (event.pointerType === "mouse" && !pinned) leaving = setTimeout(() => showEmojis(false), 300);
  };
}
document.addEventListener("pointerdown", (event) => { if (!$("emojis").hidden && !event.target.closest("#say")) showEmojis(false); });
$("say").onkeydown = (event) => { if (event.key === "Escape" && !$("emojis").hidden) { showEmojis(false); $("smile").focus(); } };
const send = async (text) => {
  const now = chat;
  typing = 0; const li = slip({ text, mine: true }); li.classList.add("sending");
  const answer = await ask("say", { text });
  li.classList.remove("sending");
  if (answer.ok) { li.dataset.n = answer.n; return; }
  li.remove();
  if (chat !== now) return;
  if (answer.code === "ADULTS") { closeChat("This chat has ended", answer.error); return; }
  if (!$("text").value) $("text").value = text;
  note(fail(answer), 7000);
};
$("text").oninput = () => { const now = Date.now(); if ($("text").value.trim() && now - (typing || 0) > 2500) { typing = now; socket.emit("typing"); } };
$("report2").onclick = () => $("report").click();
sure("leave", () => { ask("leave"); closeChat(`You left ${chat.them}`); });
sure("skip", () => { ask("leave"); closeChat(""); if (seek) look(); else home(); });
$("keep").onclick = async () => {
  chat.kept = true; drawKeep();
  const answer = await ask("keep");
  if (!answer.ok) { chat.kept = false; drawKeep(); note(fail(answer), 5000); return; }
  if (!chat.friend) note(`If ${chat.them} chooses it too, you'll be friends. They won't be told you asked.`, 9000);
};
$("next").onclick = () => (seek ? look() : home());
$("done").onclick = home;
const REASONS = { sexual: "Sexual messages", minor: "They may be under 18", threat: "Threats or wanting to hurt someone", hate: "Hate or bullying", scam: "A scam or spam", other: "Something else" };
$("reasons").append(...Object.entries(REASONS).map(([reason, label]) => {
  const button = document.createElement("button"); button.type = "button"; button.textContent = label;
  button.onclick = async () => {
    $("why").close(); const answer = await ask("report", { reason });
    if (!answer.ok) { note(fail(answer), 5000); return; }
    if (chat.friend) { friends = friends.filter((friend) => friend.key !== chat.friend); save(localStorage, "psst.friends", friends); drawFriends(); }
    closeChat(""); $("endh").textContent = "Thank you for telling us"; $("endp").textContent = "The chat has ended and a person will look at it."; $("report2").hidden = true;
  };
  return button;
}));
$("report").onclick = () => $("why").showModal();
document.querySelectorAll("[data-close]").forEach((button) => { button.onclick = () => button.closest("dialog").close(); });
drawFriends();
