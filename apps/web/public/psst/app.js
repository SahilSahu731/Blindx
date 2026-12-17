import { COUNTRIES, ownCountry } from "./countries.js";
import { FAVS, ROUNDS } from "./games.js";
import { makeGlobe } from "./globe.js";
import { record, shrink, upload } from "./media.js";
import { face, person } from "./people.js";
import { TAPS } from "./questions.js";
import { REACTIONS } from "./reactions.js";
import { COFFEE, JOIN, SPONSORS } from "./support.js";
import { APPS, logo, profile, username } from "./socials.js";
import { catchIt, THINGS, throwAt } from "./throw.js";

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
  document.body.classList.toggle("talking", next === "chat"); $("crowd").hidden = $("foot").hidden = next !== "home"; $("coffee").hidden = next !== "home" && !COFFEE;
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

/* ---------- photos and voice messages ---------- */
// What this page has loaded: message number → where the file is. A new chat starts empty.
let files = new Map(); let opened = new Set();
const forgetFiles = () => { for (const url of files.values()) void url.then((each) => each && URL.revokeObjectURL(each)); files = new Map(); opened = new Set(); quietVoice(); };
const fileOf = (n) => {
  if (!files.has(n)) {
    files.set(n, ask("fetch", { n }).then((answer) => {
      if (!answer.ok) { if (answer.code !== "EXPIRED") files.delete(n); return null; }
      return URL.createObjectURL(new Blob([answer.data], { type: answer.type }));
    }));
  }
  return files.get(n);
};
const clockOf = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
let playing = null; // one voice at a time
const quietVoice = () => { playing?.stop(); playing = null; };
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.8906 12.846C18.5371 14.189 16.8667 15.138 13.5257 17.0361C10.296 18.8709 8.6812 19.7884 7.37983 19.4196C6.8418 19.2671 6.35159 18.9776 5.95624 18.5787C5 17.6139 5 15.7426 5 12C5 8.2574 5 6.3861 5.95624 5.42132C6.35159 5.02245 6.8418 4.73288 7.37983 4.58042C8.6812 4.21165 10.296 5.12907 13.5257 6.96393C16.8667 8.86197 18.5371 9.811 18.8906 11.154C19.0365 11.7084 19.0365 12.2916 18.8906 12.846Z"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7C4 5.58579 4 4.87868 4.43934 4.43934C4.87868 4 5.58579 4 7 4C8.41421 4 9.12132 4 9.56066 4.43934C10 4.87868 10 5.58579 10 7V17C10 18.4142 10 19.1213 9.56066 19.5607C9.12132 20 8.41421 20 7 20C5.58579 20 4.87868 20 4.43934 19.5607C4 19.1213 4 18.4142 4 17V7Z"/><path d="M14 7C14 5.58579 14 4.87868 14.4393 4.43934C14.8787 4 15.5858 4 17 4C18.4142 4 19.1213 4 19.5607 4.43934C20 4.87868 20 5.58579 20 7V17C20 18.4142 20 19.1213 19.5607 19.5607C19.1213 20 18.4142 20 17 20C15.5858 20 14.8787 20 14.4393 19.5607C14 19.1213 14 18.4142 14 17V7Z"/></svg>';
const fillPhoto = (li, { mine, n, url, size }) => {
  li.classList.add("photo");
  const button = document.createElement("button"); button.type = "button"; const img = document.createElement("img"); const hint = document.createElement("span");
  // The space is right before the photo is, so the chat doesn't jump.
  const scale = Math.min(1, 260 / size[0], 300 / size[1]); button.style.width = `${Math.max(120, Math.round(size[0] * scale))}px`; button.style.aspectRatio = `${size[0]} / ${size[1]}`;
  img.alt = mine ? "Your photo" : "Their photo"; button.append(img, hint); li.append(button);
  const cover = (on) => { button.classList.toggle("covered", on); hint.textContent = on ? "Tap to see" : ""; button.ariaLabel = on ? "Photo. Tap to see it" : "Open the photo"; };
  cover(!mine && !opened.has(n));
  Promise.resolve(url ?? fileOf(n)).then((each) => { if (each) img.src = each; else { hint.textContent = "This photo is gone"; button.disabled = true; } });
  button.onclick = (event) => {
    event.stopPropagation(); if (!img.src) return;
    // Strangers send all sorts of things, so nothing shows until they choose to look.
    if (button.classList.contains("covered")) { cover(false); opened.add(n); return; }
    showPhoto(img.src);
  };
};
const fillVoice = (li, { mine, n, url, seconds, shape }) => {
  li.classList.add("voice");
  const button = document.createElement("button"); button.type = "button"; const wave = document.createElement("span"); const time = document.createElement("small");
  wave.className = "wave"; wave.ariaHidden = "true"; time.textContent = clockOf(seconds);
  wave.append(...(shape?.length ? shape : [50]).map((level) => { const bar = document.createElement("i"); bar.style.height = `${Math.max(12, level)}%`; return bar; }));
  const draw = (on, done = 0) => {
    button.innerHTML = on ? PAUSE : PLAY; button.ariaLabel = `${on ? "Pause" : "Play"} ${mine ? "your" : "their"} voice message, ${seconds} seconds`;
    [...wave.children].forEach((bar, i, all) => bar.classList.toggle("heard", done * all.length > i));
  };
  let audio; let timer;
  const stop = () => { audio?.pause(); clearInterval(timer); draw(false, audio && !audio.ended ? audio.currentTime / seconds : 0); };
  button.onclick = async (event) => {
    event.stopPropagation();
    if (playing?.li === li) { quietVoice(); return; }
    quietVoice(); const me = { li, stop }; playing = me;
    const src = audio?.src ?? await (url ?? fileOf(n));
    if (playing !== me) return;
    if (!src) { playing = null; time.textContent = "Gone"; button.disabled = true; return; }
    if (!audio) { audio = new Audio(src); audio.onended = () => { if (playing === me || playing?.li === li) quietVoice(); time.textContent = clockOf(seconds); }; }
    try { await audio.play(); } catch { if (playing === me) playing = null; draw(false); note("This browser can't play that voice message.", 5000); return; }
    if (playing !== me) { audio.pause(); return; }
    draw(true, audio.currentTime / seconds);
    timer = setInterval(() => { draw(true, audio.currentTime / seconds); time.textContent = clockOf(audio.currentTime); }, 100);
  };
  draw(false); li.append(button, wave, time);
};
const fill = (li, media) => (media.kind === "photo" ? fillPhoto : fillVoice)(li, media);

/* ---------- messages ---------- */
// Messages one after another from the same person sit close together, and only the last one has a tail.
const CLOSE = 3 * 60_000;
const group = () => {
  let before = null;
  for (const li of $("log").children) {
    if (li === dots) continue;
    const bubble = Boolean(li.at); const same = bubble && before && li.classList.contains("mine") === before.classList.contains("mine") && li.at - before.at < CLOSE;
    li.classList.toggle("more", Boolean(same)); if (same) before.classList.remove("tail");
    if (bubble) li.classList.add("tail");
    before = bubble ? li : null;
  }
};
const slip = ({ text, mine, n, marks, media, url, ago = 0 }) => {
  const li = document.createElement("li"); const words = document.createElement("span"); const time = document.createElement("time");
  li.at = Date.now() - ago; words.textContent = text; words.dir = "auto"; time.textContent = new Date(li.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (text) li.append(words);
  if (media) fill(li, { ...media, mine, n, url });
  // One to three emoji and nothing else are shown big.
  if (/^[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{RI}\u200d\ufe0f\s]+$/u.test(text) && [...new Intl.Segmenter().segment(text.replace(/\s/g, ""))].length < 4) li.classList.add("big3");
  if (mine) li.classList.add("mine"); else li.style.backgroundColor = TINTS[hash(chat.them) % TINTS.length];
  li.tabIndex = 0; if (n) li.dataset.n = n;
  const log = $("log");
  const stuck = log.scrollHeight - log.scrollTop - log.clientHeight < 120;
  li.append(time); log.append(li); group();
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
$("log").onkeydown = (event) => { if (event.target.closest(".photo button,.voice button")) return; const li = lineOf(event); if (li && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); showMarks(li); $("marks").firstChild.focus(); } };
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
// A puff of little pictures, thrown out of one spot.
const burst = (x, y, pictures, many, reach) => {
  if (calm.matches || document.hidden) return;
  for (let i = 0; i < many; i += 1) {
    const bit = document.createElement("i"); bit.className = "bit"; bit.ariaHidden = "true"; bit.textContent = pictures[i % pictures.length];
    bit.style.left = `${x - 12}px`; bit.style.top = `${y - 12}px`; document.body.append(bit);
    const angle = -Math.PI * (0.04 + (i / (many - 1)) * 0.92); const far = reach * (0.55 + Math.random() * 0.6);
    bit.animate([
      { transform: "scale(.2)", opacity: 0 }, { opacity: 1, offset: 0.12 },
      { transform: `translate(${Math.cos(angle) * far}px,${Math.sin(angle) * far}px) scale(${0.8 + Math.random() * 0.7}) rotate(${Math.random() * 120 - 60}deg)`, opacity: 1, offset: 0.55, easing: "ease-in" },
      { transform: `translate(${Math.cos(angle) * far * 1.15}px,${Math.sin(angle) * far + reach * 0.6}px) scale(.6) rotate(${Math.random() * 240 - 120}deg)`, opacity: 0 },
    ], { duration: 1300 + Math.random() * 600, easing: "cubic-bezier(.1,.8,.3,1)", fill: "both" }).onfinish = () => bit.remove();
  }
};
// The match: the plane lands where they are, then the two of you run in and bump. A tap skips it.
const meet = (now, known) => {
  let skip; const skipped = new Promise((done) => { skip = done; });
  const rest = (ms) => Promise.race([skipped, new Promise((done) => { setTimeout(done, document.hidden ? 0 : ms); })]);
  const still = () => chat === now && screen === "wait"; const date = chat.mode === "date";
  const say = (title, ...line) => {
    $("waith").textContent = title; $("waitp").replaceChildren(...line);
    if (!calm.matches) $("waith").animate([{ scale: 0.6, opacity: 0 }, { scale: 1.1, opacity: 1, offset: 0.6 }, { scale: 1 }], { duration: 420, easing: "ease-out" });
  };
  const land = () => { const name = document.createElement("span"); name.textContent = country(chat.country); const icon = document.createElement("i"); icon.className = "flag"; icon.ariaHidden = "true"; icon.textContent = flag(chat.country); return [icon, name]; };
  const scene = async () => {
    clearTimeout(patience); $("waitb").classList.add("off"); $("globe").classList.add("near");
    if (known || !chat.country) say(`${chat.them} is here!`); else say("Found someone!", "Flying to", ...land());
    await Promise.race([skipped, globe.found(chat.country)]);
    if (!still()) return;
    await rest(250);
    if (!still()) return;
    $("metyou").innerHTML = person(seedOf(chat.you)); $("metthem").innerHTML = person(seedOf(chat.them));
    $("metyoun").textContent = "You"; $("metthemn").textContent = chat.them;
    $("spark").textContent = date ? "💘" : "🙌";
    $("met").classList.toggle("seen", Boolean(known)); $("met").hidden = false;
    await rest(calm.matches ? 0 : 560);
    if (!still()) return;
    if (known || !chat.country) say(`${chat.them} is back!`); else say(date ? "It's a date!" : "Here they are!", "They're from", ...land());
    const box = $("spark").getBoundingClientRect();
    burst(box.left + box.width / 2, box.top + box.height / 2, date ? ["💖", "✨", "💘", "💛", "💕", "🌸"] : ["🎉", "✨", "💚", "🌟", "💛", "🎈"], 30, Math.min(330, innerWidth * 0.5));
    try { navigator.vibrate?.([30, 50, 60]); } catch { /* not on this phone */ }
    await rest(2000);
  };
  $("wait").addEventListener("pointerdown", skip);
  return scene().finally(() => $("wait").removeEventListener("pointerdown", skip));
};
// You both pressed Match: the blindfolds come off. A tap, Escape or the end of the chat closes it.
let shut = () => {};
const unmask = async () => {
  const now = chat; const box = $("reveal"); let open = true; let skip;
  const skipped = new Promise((done) => { skip = done; });
  const rest = (ms) => Promise.race([skipped, new Promise((done) => { setTimeout(done, document.hidden ? 0 : ms); })]);
  shut = () => { open = false; skip(); };
  const escape = (event) => { if (event.key === "Escape") shut(); };
  $("revyou").innerHTML = person(seedOf(chat.you)); $("revthem").innerHTML = person(seedOf(chat.them)); $("revthemn").textContent = chat.them;
  $("revealh").textContent = "It's a match!"; $("revealp").textContent = "Blindfolds off in three, two, one…"; $("revspark").textContent = now.mode === "date" ? "💞" : "🤝";
  box.className = ""; box.hidden = false;
  box.addEventListener("pointerdown", shut); addEventListener("keydown", escape);
  await rest(calm.matches ? 600 : 1250);
  if (open) { box.classList.add("tug"); await rest(calm.matches ? 0 : 950); }
  if (open) {
    box.classList.remove("tug"); box.classList.add("off", ...(calm.matches ? ["seen"] : []));
    $("revealh").textContent = "There you are!"; $("revealp").textContent = `${now.them} is in your friends now, and you can send each other photos.`;
    if (!calm.matches) $("revealh").animate([{ scale: 0.6, opacity: 0 }, { scale: 1.1, opacity: 1, offset: 0.6 }, { scale: 1 }], { duration: 420, easing: "ease-out" });
    const spot = $("revspark").getBoundingClientRect();
    burst(spot.left + spot.width / 2, spot.top + spot.height / 2, now.mode === "date" ? ["💖", "✨", "💞", "💛", "🌸", "💕"] : ["🎉", "✨", "💚", "🌟", "💛", "🎈"], 34, Math.min(380, innerWidth * 0.55));
    await rest(3400);
  }
  box.removeEventListener("pointerdown", shut); removeEventListener("keydown", escape);
  if (!calm.matches && !document.hidden) await Promise.race([box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220 }).finished, new Promise((done) => { setTimeout(done, 350); })]);
  box.hidden = true; $("revyou").replaceChildren(); $("revthem").replaceChildren();
  if (chat === now) $("face").classList.add("seen");
};
const openChat = async (data, fresh) => {
  shut();
  const searching = screen === "wait";
  const known = data.friend && friends.find((friend) => friend.key === data.friend);
  chat = { ...data, them: known?.name ?? data.them, you: known?.you ?? data.you, over: false, away: !data.here, since: Date.now() - (data.age || 0) };
  clearInterval(aging); aging = setInterval(showAge, 1000); showAge();
  const now = chat;
  hideKnock(); document.querySelectorAll("dialog[open]").forEach((dialog) => dialog.close());
  $("name").textContent = chat.them;
  // A drawing made from their made-up name. The blindfold stays on until you keep each other.
  $("face").innerHTML = face(seedOf(chat.them)); $("face").classList.toggle("seen", Boolean(data.friend));
  hush(); hideMarks(); $("log").replaceChildren(); $("text").value = ""; showEmojis(false); drawIdeas();
  if (fresh) forgetFiles(); else quietVoice();
  data.said.forEach(slip);
  chat.game = null; hideStage(); drawGame(data.game, fresh); showThings(false);
  if (data.swapped) drawSwapped(data.swapped);
  if (data.swap) drawSwap();
  for (const id of ["top", "note", "say", "starters"]) $(id).hidden = false;
  $("after").hidden = true;
  drawKeep();
  if (fresh) ping("(!) Someone is here");
  if (searching && fresh) {
    await meet(now, known);
    if (chat !== now || screen !== "wait") return;
    if (!calm.matches && !document.hidden) {
      const out = $("wait").animate([{ opacity: 1 }, { opacity: 0, scale: 1.08 }], { duration: 240, easing: "ease-in", fill: "forwards" });
      // A timer too: a tab that just went to the background never finishes its animations.
      await Promise.race([out.finished, new Promise((done) => { setTimeout(done, 400); })]);
      if (chat === now) show("chat");
      out.cancel();
      if (chat !== now) return;
      $("chat").animate([{ opacity: 0, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], { duration: 320, easing: "cubic-bezier(.2,.8,.3,1)" });
      $("face").animate([{ scale: 0.3, rotate: "-25deg" }, { scale: 1.2, rotate: "6deg", offset: 0.6 }, { scale: 1, rotate: "0deg" }], { duration: 520, easing: "ease-out" });
    }
  }
  show("chat"); drawArrows(); $("log").scrollTop = $("log").scrollHeight;
  if (chat.over) return;
  note(chat.away ? awayText() : fresh ? `You're ${chat.you}. ${known ? `${chat.them} is back.` : "Say hi, or press Play."}` : "", chat.away ? 0 : 7000);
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
const HEART = '<svg class="full" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8.69444C2 13.0348 7.58942 17.858 10.4107 19.9677C11.3601 20.6776 12.6399 20.6776 13.5893 19.9677C16.4106 17.858 22 13.0348 22 8.69444C22 5.82563 19.8947 3.5 17 3.5C15.5 3.5 14 4 12 6C10 4 8.5 3.5 7 3.5C4.10526 3.5 2 5.82563 2 8.69444Z"/></svg>';
const HANDS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 8.49951C13.6329 8.93304 11.1118 9.66731 8.63166 9.5941C7.98001 9.57486 7.5 9.01526 7.5 8.36333C7.5 7.83928 7.81029 7.36341 8.28079 7.13264C9.28416 6.64049 10.867 5.81798 12.2709 5.05868C13.1233 4.5977 13.5495 4.3672 13.8726 4.25809C14.7383 3.96573 15.4351 3.95453 16.3097 4.21893C16.6362 4.3176 17.0283 4.51365 17.8124 4.90573L18.7167 5.35787C18.7884 5.39372 18.8243 5.41165 18.861 5.42651C18.9555 5.46475 19.0553 5.48831 19.1569 5.49637C19.1964 5.49951 19.2365 5.49951 19.3167 5.49951C19.9522 5.49951 20.2699 5.49951 20.5302 5.57107C21.2102 5.75804 21.7415 6.28929 21.9284 6.96928C22 7.22956 22 7.5473 22 8.18279V13.7138C22 14.4239 21.4244 14.9995 20.7143 14.9995C20.5752 14.9995 20.4398 15.0446 20.3286 15.1281L20 15.3745C19.3066 15.8945 18.9599 16.1546 18.5624 16.3051C18.4871 16.3336 18.4108 16.359 18.3335 16.3814C17.9251 16.4995 17.4917 16.4995 16.625 16.4995H14"/><path d="M14.5 8.49902L17.5713 11.9775C18.0912 12.5494 18.0703 13.4287 17.5238 13.9752C16.9584 14.5407 16.0416 14.5407 15.4762 13.9752C16.0285 14.5275 16.0523 15.4467 15.5 15.999C14.9477 16.5513 14.0523 16.5513 13.5 15.999L13 15.499C13.5523 16.0513 13.5523 16.9467 13 17.499C12.4477 18.0513 11.5523 18.0513 11 17.499C11.5523 18.0513 11.5523 18.9467 11 19.499L10.9393 19.5597C10.658 19.841 10.2765 19.999 9.87868 19.999H9.75C9.26978 19.999 8.80923 19.8083 8.46967 19.4687L4.41421 15.4132C4.149 15.148 3.78929 14.999 3.41421 14.999C2.63317 14.999 2 14.3659 2 13.5848L2 9.49902C2 7.61341 2 6.6706 2.58579 6.08481C3.17157 5.49902 4.11438 5.49902 6 5.49902L11 5.49902"/></svg>';
const drawKeep = () => {
  $("photo").classList.toggle("locked", !chat.friend); $("photo").ariaLabel = chat.friend ? "Send a photo" : "Photos are locked until you both press Match"; $("photo").dataset.tip = chat.friend ? "Photo" : "Photos unlock when you match";
  $("keep").hidden = Boolean(chat.friend) || chat.over;
  $("keep").disabled = chat.kept;
  $("keep").innerHTML = `${chat.mode === "date" ? HEART : HANDS}<b>${chat.kept ? "Waiting" : "Match"}</b>`;
  $("keep").dataset.tip = $("keep").ariaLabel = chat.kept ? "Waiting for them to press Match" : "Match, if you want to keep them";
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
  shut(); chat.over = true; chat.away = false; status(); stopRecording(); if (choosing) $("big").close();
  drop(); showMenu(false); showGames(false); showFavs(false); showThings(false); hideStage();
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
// One sponsor for each search, taking turns. Nothing shows while there are none.
let turn = Math.floor(Math.random() * SPONSORS.length);
const drawBacker = () => {
  const backer = SPONSORS[turn % SPONSORS.length]; $("backer").hidden = !backer;
  if (!backer) return;
  turn += 1; $("backer").href = backer.url;
  const name = document.createElement("b"); name.textContent = backer.name;
  if (backer.logo) { const img = document.createElement("img"); img.src = backer.logo; img.alt = ""; $("backer").replaceChildren("Supported by", img, name); } else $("backer").replaceChildren("Supported by", name);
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
  "Don't know what to say? Press Play and let a game start it.",
  "If you both press Match, the blindfolds come off.",
  "If only you press Match, they're never told.",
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

/* ---------- games ---------- */
const make = (tag, text = "", className = "") => { const one = document.createElement(tag); one.textContent = text; one.className = className; if (tag === "button") one.type = "button"; return one; };
const choices = (...buttons) => { const row = make("div", "", "row"); row.append(...buttons); return row; };
const GAMES = { same: ["⚡", "Same or not?", "Pick at the same time. Do you match?"], truth: ["🍾", "Truth or dare", "Spin the bottle and see who's up."], draw: ["🎨", "Draw together", "One board, two pens."] };
const doing = async (event, data) => { const now = chat; const answer = await ask(event, data); if (chat === now && !chat.over && !answer.ok) note(fail(answer), 4000); return answer.ok; };
const pop = (menu, button, open) => {
  menu.hidden = !open; button.setAttribute("aria-expanded", String(open));
  if (open && !calm.matches) menu.animate([{ opacity: 0, transform: "translateY(-8px) scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "cubic-bezier(.2,1.4,.4,1)" });
};
const showGames = (open) => pop($("games"), $("play"), open);
$("play").onclick = () => {
  if (!chat || chat.over) return;
  showThings(false);
  if (chat.game && !chat.game.done) { note("Finish this game first, or stop it.", 4000); return; }
  showMenu(false); showFavs(false); showGames($("games").hidden);
};
const play = (type) => { showGames(false); return doing("play", { type }); };
$("games").append(...Object.entries(GAMES).map(([type, [icon, name, about]]) => {
  const button = document.createElement("button"); button.type = "button";
  const text = document.createElement("span"); const line = document.createElement("small"); line.textContent = about; text.append(name, line);
  const tile = document.createElement("i"); tile.textContent = icon; tile.ariaHidden = "true";
  button.append(tile, text); button.onclick = () => play(type); return button;
}));
/* ---------- throwing things ---------- */
const showThings = (open) => pop($("things"), $("toss"), open);
$("toss").onclick = () => { if (!chat || chat.over) return; showMenu(false); showGames(false); showFavs(false); showThings($("things").hidden); };
const toss = async (thing, from) => {
  if (!await doing("toss", { thing }) || !chat || chat.over) return;
  note(`You threw a ${THINGS[thing][1].toLowerCase()} at ${chat.them}.`, 3000); if (!calm.matches) throwAt(thing, from, $("face"), burst);
};
$("things").append(...Object.entries(THINGS).map(([thing, [icon, name]]) => {
  const button = make("button"); const tile = make("i", icon); tile.ariaHidden = "true"; button.append(tile, name);
  // The shelf stays open, so you can throw a few.
  button.onclick = () => toss(thing, button);
  return button;
}));
/* ---------- favs: one tap asks for their favourite ---------- */
const showFavs = (open) => pop($("favs"), $("fav"), open);
$("fav").onclick = () => { if (!chat || chat.over) return; showMenu(false); showGames(false); showThings(false); showFavs($("favs").hidden); };
const askFav = (thing) => { if (!chat || chat.over) return; showFavs(false); send(`What's your fav ${thing}?`); };
$("favlist").append(...FAVS.map(([icon, name]) => {
  const button = document.createElement("button"); button.type = "button";
  const picture = document.createElement("i"); picture.textContent = icon; picture.ariaHidden = "true"; button.append(picture, name);
  button.onclick = () => askFav(name); return button;
}));
$("favown").onsubmit = (event) => {
  event.preventDefault(); const thing = $("favtext").value.trim().replace(/[?\s]+$/, "");
  if (!thing) { $("favtext").focus(); return; }
  $("favtext").value = ""; askFav(thing);
};
let holding = 0; // while an answer is being shown, the next round waits
let board; // the canvas being drawn on
const COLOURS = ["#3350e6", "#ff4f8b"];
const SIZE = [1000, 560];
const ink = ({ colour, points }) => {
  if (!board) return;
  const pen = board.getContext("2d"); pen.strokeStyle = COLOURS[colour]; pen.lineWidth = 9; pen.lineCap = pen.lineJoin = "round";
  pen.beginPath(); pen.moveTo(points[0], points[1]);
  for (let i = 0; i < points.length; i += 2) pen.lineTo(points[i], points[i + 1]);
  pen.stroke();
};
const hideStage = () => { clearTimeout(holding); holding = 0; board = null; $("stage").hidden = true; $("stage").replaceChildren(); document.body.classList.remove("drawing"); };
const setStage = (title, side, ...rest) => {
  const { game } = chat; const top = make("div", "", "stagetop");
  const close = make("button", game.done ? "Close" : "Stop"); close.onclick = () => { if (!game.done) ask("quit"); chat.game = game.done ? game : null; hideStage(); };
  top.append(make("strong", title), make("span", side), close);
  $("stage").replaceChildren(top, ...rest); $("stage").hidden = false; $("log").scrollTop = $("log").scrollHeight;
};
const again = (type, text) => { const button = make("button", text, "go"); button.onclick = () => play(type); return button; };

const tile = (text) => { const button = make("button", "", "tile"); const at = text.indexOf(" "); const icon = make("i", text.slice(0, at)); icon.ariaHidden = "true"; button.append(icon, make("span", text.slice(at + 1))); return button; };
const drawSame = (game) => {
  const score = `${game.score} the same`; const say = make("p");
  if (game.done) {
    const verdict = ["Total opposites. That can be fun.", "Very different. Ask why!", "A bit alike.", "You two get each other.", "Almost the same person!", "Are you twins?!"][Math.round((game.score / ROUNDS) * 5)];
    const big = make("p", `${game.score} out of ${ROUNDS}`, "score");
    say.textContent = verdict; setStage("Same or not?", "", big, say, choices(again("same", "Play again"))); return;
  }
  const row = make("div", "", "tiles");
  row.append(...game.pair.map((text, side) => {
    const button = tile(text); button.ariaPressed = String(game.picked === side); button.disabled = game.picked !== null;
    button.onclick = () => { button.ariaPressed = "true"; for (const one of row.children) one.disabled = true; void doing("choose", { round: game.round, side }); };
    return button;
  }));
  say.textContent = game.picked !== null ? `Waiting for ${them()}…` : game.waiting ? `${they()[0]} picked already. Your turn!` : "Pick one. It stays secret until you both do.";
  setStage("Same or not?", `${game.round + 1} of ${ROUNDS} · ${score}`, row, say);
};
const drawMatch = (game) => {
  const { last } = game; const same = last.mine === last.theirs; const row = make("div", "", "tiles shown");
  row.append(...last.pair.map((text, side) => {
    const button = tile(text); button.disabled = true; button.classList.toggle("hit", same && last.mine === side);
    const who = [last.mine === side && "You", last.theirs === side && they()[0]].filter(Boolean);
    if (who.length) button.append(make("b", who.length === 2 ? "Both of you" : who[0]));
    if (!who.length) button.classList.add("miss");
    if (!calm.matches) button.animate([{ transform: "rotateY(90deg)" }, { transform: "none" }], { duration: 380, delay: side * 90, fill: "backwards", easing: "cubic-bezier(.2,1.4,.4,1)" });
    return button;
  }));
  setStage("Same or not?", `${game.round} of ${ROUNDS} · ${game.score} the same`, row, make("p", same ? "Same! 🎉" : "Opposites! 😄", "verdict"));
};

const drawTruth = (game, fresh) => {
  const heads = make("div", "", "spin"); const bottle = make("div", "", "bottle"); const landed = game.mine ? -90 : 90;
  bottle.innerHTML = '<svg viewBox="0 0 24 64" aria-hidden="true"><path fill="#1fa869" d="M9 3h6v15c0 5 6 7 6 14v25a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V32c0-7 6-9 6-14Z"/><path fill="#ffd83b" d="M8 1h8v6H8zM3 36h18v14H3z"/></svg>';
  heads.append(...[chat.you, null, chat.them].map((name, i) => { if (!name) return bottle; const head = make("div", "", "head"); head.innerHTML = face(seedOf(name)); head.classList.toggle("up", (i === 0) === game.mine); return head; }));
  bottle.style.transform = `rotate(${landed}deg)`;
  const say = make("p"); const rest = [heads, say]; let spinning = 0;
  if (!game.kind) {
    const row = choices(...(game.mine ? [["truth", "Truth"], ["dare", "Dare"]].map(([kind, name]) => { const button = make("button", name, "go"); button.onclick = () => doing("dare", { kind }); return button; }) : []));
    const land = () => { say.textContent = game.mine ? "It's you! Truth or dare?" : `It landed on ${them()}. Truth or dare?`; heads.classList.add("landed"); row.hidden = !game.mine; };
    rest.push(row); row.hidden = true;
    if (fresh && !calm.matches) {
      say.textContent = "Who's it going to be…"; spinning = 2600;
      bottle.animate([{ transform: "rotate(0deg)" }, { transform: `rotate(${1440 + landed}deg)` }], { duration: spinning, easing: "cubic-bezier(.12,.7,.1,1)" });
    }
    if (spinning) setTimeout(() => { if (chat?.game === game) land(); }, spinning); else land();
  } else {
    heads.classList.add("landed");
    rest.splice(1, 1, make("p", game.text, "prompt"), say);
    if (game.done) { say.textContent = game.mine ? `${they()[0]} gave you a ${game.cheer}` : `You gave ${them()} a ${game.cheer}`; rest.push(choices(again("truth", "Spin again"))); }
    else if (game.mine) { say.textContent = "Answer in the chat."; const other = make("button", "Another one"); other.onclick = () => doing("dare", { kind: game.kind }); rest.push(choices(other)); }
    else { say.textContent = `How did ${they()[0].toLowerCase()} do?`; rest.push(choices(...REACTIONS.map((emoji) => { const button = make("button", emoji, "cheer"); button.ariaLabel = `Give ${emoji}`; button.onclick = () => doing("cheer", { emoji }); return button; }))); }
  }
  setStage("Truth or dare", game.kind ? (game.kind === "truth" ? "Truth" : "Dare") : "", ...rest);
};

const savePicture = (game) => {
  const sheet = document.createElement("canvas"); sheet.width = SIZE[0]; sheet.height = SIZE[1] + 110; const pen = sheet.getContext("2d");
  pen.fillStyle = "#3350e6"; pen.fillRect(0, 0, sheet.width, sheet.height); pen.fillStyle = "#fff"; pen.fillRect(0, 0, ...SIZE); pen.drawImage(board, 0, 0);
  const font = getComputedStyle(document.body).fontFamily; pen.textBaseline = "middle";
  pen.font = `800 32px ${font}`; pen.fillText(game.prompt, 32, SIZE[1] + 40, 936); pen.font = `500 23px ${font}`; pen.fillText("drawn by two strangers on BlindX", 32, SIZE[1] + 79);
  sheet.toBlob((blob) => { const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = "psst-drawing.png"; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 10_000); });
};
const drawBoard = (game) => {
  const canvas = make("canvas"); [canvas.width, canvas.height] = SIZE; canvas.ariaLabel = `The board: ${game.prompt}`; canvas.role = "img"; board = canvas;
  document.body.classList.toggle("drawing", !game.done);
  if (!game.done) {
    let points = null; let timer; let line = Math.max(-1, ...game.strokes.filter((one) => one.colour === game.colour).map((one) => one.line));
    const at = (event) => { const box = canvas.getBoundingClientRect(); return [(event.clientX - box.left) / box.width * SIZE[0], (event.clientY - box.top) / box.height * SIZE[1]].map((value, i) => Math.round(Math.max(0, Math.min(SIZE[i], value)))); };
    // A few times a second, so the other person sees the line grow.
    const flush = () => {
      if (!points || points.length < 2) return;
      const part = { colour: game.colour, line, points }; game.strokes.push(part); ink(part); points = points.slice(-2);
      void doing("stroke", { line, points: part.points });
    };
    canvas.onpointerdown = (event) => {
      if (event.button) return;
      event.preventDefault(); canvas.setPointerCapture(event.pointerId); line += 1; points = at(event); ink({ colour: game.colour, points }); clearInterval(timer); timer = setInterval(() => { if (points?.length > 2) flush(); }, 120);
    };
    canvas.onpointermove = (event) => {
      if (!points) return;
      const next = at(event); const last = points.slice(-2); if (Math.hypot(next[0] - last[0], next[1] - last[1]) < 4) return;
      points.push(...next); ink({ colour: game.colour, points: [...last, ...next] }); if (points.length >= 300) flush();
    };
    canvas.onpointerup = canvas.onpointercancel = () => { if (!points) return; clearInterval(timer); if (points.length > 2 || !game.strokes.some((one) => one.colour === game.colour && one.line === line)) flush(); points = null; };
  }
  const undo = make("button", "Undo"); undo.onclick = () => { if (game.strokes.some((one) => one.colour === game.colour)) void doing("undraw"); }; const done = make("button", "Done", "go"); done.onclick = () => doing("finish");
  const keep = make("button", "Save picture", "go"); keep.onclick = () => savePicture(game); const more = again("draw", "Draw again"); more.className = "";
  const key = make("p", "", "key"); key.append(...[["You", game.colour], [they()[0], 1 - game.colour]].map(([name, colour]) => { const one = make("span", name); one.style.setProperty("--pen", COLOURS[colour]); return one; }));
  const row = game.done ? choices(...(game.strokes.length ? [keep] : []), more) : choices(undo, done); row.prepend(key);
  setStage(game.prompt, "", canvas, row);
  game.strokes.forEach(ink);
};
const drawGame = (game, loud = true) => {
  const before = chat.game; chat.game = game;
  if (!game) { hideStage(); return; }
  showGames(false);
  if (holding && game.id === before?.id) return;
  const draw = () => ({ same: drawSame, truth: drawTruth, draw: drawBoard })[chat.game.type](chat.game, loud && before?.id !== game.id);
  clearTimeout(holding); holding = 0;
  if (game.type !== "draw") { board = null; document.body.classList.remove("drawing"); }
  // Show how you matched before moving on.
  if (loud && game.type === "same" && game.last && before?.id === game.id && before.round !== game.round) { drawMatch(game); holding = setTimeout(() => { holding = 0; if (chat?.game?.id === game.id && !chat.over) draw(); }, 2200); return; }
  draw();
};

/* ---------- swapping socials ---------- */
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
  $("menup").textContent = `Pick one, or just ask ${them()}`; $("askany").textContent = `Ask ${them()}`;
  pop($("menu"), $("social"), open);
};
$("four").innerHTML = ["instagram", "snapchat", "facebook", "whatsapp"].map(logo).join("");
$("apps").append(...Object.keys(APPS).map((app) => {
  const button = make("button"); button.innerHTML = `${logo(app)}<span>${APPS[app].name}</span>`; button.onclick = () => askFor([app]); return button;
}));
$("askany").onclick = () => askFor([]);
$("social").onclick = () => {
  if (!chat || chat.over) return;
  if (chat.swap) { $("log").scrollTop = $("log").scrollHeight; note(chat.swap.mine ? `${chat.them} hasn't answered yet.` : `Answer ${chat.them} first.`, 4000); return; }
  showGames(false); showFavs(false); showThings(false); showMenu($("menu").hidden);
};
document.addEventListener("pointerdown", (event) => { if (!$("menu").hidden && !event.target.closest("#menu,#social")) showMenu(false); if (!$("games").hidden && !event.target.closest("#games,#play")) showGames(false); if (!$("favs").hidden && !event.target.closest("#favs,#fav")) showFavs(false); if (!$("things").hidden && !event.target.closest("#things,#toss")) showThings(false); });
$("card").onkeydown = (event) => { if (event.key === "Escape" && !$("menu").hidden) { showMenu(false); $("social").focus(); } if (event.key === "Escape" && !$("games").hidden) { showGames(false); $("play").focus(); } if (event.key === "Escape" && !$("favs").hidden) { showFavs(false); $("fav").focus(); } if (event.key === "Escape" && !$("things").hidden) { showThings(false); $("toss").focus(); } };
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
const socket = window.io("/psst", { transports: ["websocket", "polling"], tryAllTransports: true, auth: (give) => give({ token: load(sessionStorage, "psst.token", undefined) }) });
const ask = async (event, data) => {
  try { return await socket.timeout(10_000).emitWithAck(event, ...(data === undefined ? [] : [data])); } catch { return { ok: false }; }
};

const look = async () => {
  save(sessionStorage, "psst.seek", seek);
  endOffer(); chat = null; show("wait"); waiting(); drawBacker(); clock(); offerLater(); globe.start(seek.from, seek.to);
  $("waitb").classList.remove("off"); $("met").hidden = true; $("globe").classList.remove("near"); $("widen").hidden = true; clearTimeout(patience);
  if (seek.to !== "any") patience = setTimeout(() => { $("widen").hidden = !$("offer").hidden; }, 12_000);
  $("waith").focus({ preventScroll: true });
  const first = !load(localStorage, "psst.counted", false);
  const answer = await ask("find", { ...seek, adult: true, ...(first ? { first } : {}) });
  if (answer.ok && first) save(localStorage, "psst.counted", true);
  if (answer.ok || screen !== "wait") return;
  home(); $("err").textContent = fail(answer);
};
/* After three minutes without anyone, ask. The search goes on behind the question. If nobody answers
   for two more minutes it stops, so that no one is matched with an empty chair. */
const LIMIT = 3 * 60_000; const ANSWER = 2 * 60_000;
let paused = false; let offering; let looking;
const endOffer = () => { paused = false; clearTimeout(offering); clearInterval(looking); $("offer").hidden = true; $("waitb").classList.remove("asking", "paused"); };
const CHANGES = {
  want: () => seek.want !== "any" && ["Meet anyone", { want: "any" }],
  to: () => seek.to !== "any" && ["Search the whole world", { to: "any" }],
  mode: () => (seek.mode === "date" ? ["Try a blind friendship", { mode: "friend" }] : ["Try a blind date", { mode: "date" }]),
};
const drawOffer = async () => {
  const answer = paused ? {} : await ask("ideas");
  if (screen !== "wait" || chat || $("offer").hidden) return;
  // What would find someone right now comes first.
  const rows = Object.entries(CHANGES).map(([name, what]) => [what(), answer[name] === true]).filter(([what]) => what).sort(([, a], [, b]) => b - a);
  const ready = rows.some(([, now]) => now);
  $("offerp").textContent = paused ? "We stopped so nobody meets an empty chair. Carry on, or change something first."
    : ready ? "Someone is waiting who fits if you change one thing." : online < 2 ? "You're the only one here right now. Keep going, or invite a friend." : "Nobody here fits what you picked yet. Changing one thing can help.";
  const had = document.activeElement?.dataset?.change;
  $("changes").replaceChildren(...rows.map(([[label, change], now]) => {
    const button = document.createElement("button"); button.type = "button"; button.dataset.change = label; button.append(label); button.classList.toggle("now", now);
    if (now) { const tag = document.createElement("small"); tag.textContent = "Someone's here"; button.append(tag); }
    button.onclick = () => { seek = { ...seek, ...change }; look(); };
    return button;
  }));
  if (had) [...$("changes").children].find((button) => button.dataset.change === had)?.focus();
};
const offer = () => {
  if (screen !== "wait" || chat) return;
  $("offerh").textContent = "Nobody yet. Try something else?"; $("widen").hidden = true; $("offer").hidden = false; $("waitb").classList.add("asking");
  $("offerh").focus({ preventScroll: true }); ping("(?) Still searching"); void drawOffer(); looking = setInterval(() => { void drawOffer(); }, 10_000);
  offering = setTimeout(() => {
    if (screen !== "wait" || chat) return;
    paused = true; clearInterval(looking); clearInterval(ticking); ask("stop"); globe.stop();
    $("waith").textContent = "Search paused"; $("offerh").textContent = "Are you still there?"; $("waitb").classList.add("paused"); void drawOffer();
  }, ANSWER);
};
const offerLater = () => { clearTimeout(offering); offering = setTimeout(offer, LIMIT); };
$("keepon").onclick = () => { if (paused) { look(); return; } endOffer(); offerLater(); $("widen").hidden = seek.to === "any"; $("waith").focus({ preventScroll: true }); };
const home = () => { clearTimeout(patience); endOffer(); chat = null; show("home"); };

// The loading screen goes once we know where you were: the home page, or a chat that is still open.
let loaded = false; let lift; const lifted = new Promise((done) => { lift = done; });
const reveal = () => {
  if (loaded) return;
  loaded = true;
  // On a fast connection it stays just long enough not to flash.
  setTimeout(() => { $("load").classList.add("off"); setTimeout(lift, 250); setTimeout(() => $("load").remove(), 450); }, Math.max(0, 700 - performance.now()));
};
setTimeout(reveal, 3000);
socket.on("hello", (data) => {
  reveal();
  save(sessionStorage, "psst.token", data.token); count(data.here, data.total);
  if (friends.length) ask("friends", { keys: friends.map((friend) => friend.key) });
  if (data.chat) openChat(data.chat, false);
  else if (screen === "chat") closeChat("This chat has ended", "The connection dropped for too long.");
  else if (screen === "wait" && !data.waiting && !chat && !paused) look();
  // Refreshed while searching: carry on, rather than meet someone from the home page.
  else if (screen === "home" && data.waiting) { if (seek) look(); else ask("stop"); }
});
socket.on("connect_error", (error) => {
  reveal();
  sayHere("");
  if (screen !== "chat") { $("err").textContent = error.message === "CLOSED" ? "BlindX is closed for now. Come back soon." : error.message === "CROWDED" ? "Too many people are using BlindX from your network. Try again later." : "We can't reach BlindX right now. Still trying."; }
});
socket.on("connect", () => { if (screen === "home") $("err").textContent = ""; });
socket.on("disconnect", (reason) => {
  if (reason === "io server disconnect") { if (screen === "chat") closeChat("This chat moved", "It's open somewhere else now."); else { home(); $("err").textContent = "BlindX is open in another tab now."; } return; }
  if (screen === "chat" && !chat.over) note("Your connection dropped. Reconnecting…");
});
// The dot is only for the live number, not for messages in the same place.
const sayHere = (text, live = false) => { $("here").textContent = text; $("here").classList.toggle("live", live); };
// Phones show only the dot and the number; the words are still there for screen readers.
const drawLive = (here) => {
  sayHere("", true); $("here").classList.toggle("solo", here < 2);
  const number = document.createElement("b"); number.textContent = Math.max(1, here).toLocaleString("en", { notation: "compact", maximumFractionDigits: 1 });
  const words = document.createElement("span"); words.textContent = here < 2 ? "Just you" : " live now";
  $("here").append(number, words);
};
let joined = 0; let shown = 0; let climbing;
const drawTotal = async (total) => {
  if (!total || total === joined) return;
  joined = total;
  const number = $("total").querySelector("b");
  const write = (n) => { shown = n; number.textContent = n.toLocaleString(); };
  $("total").lastElementChild.textContent = total === 1 ? "person has joined" : "people have joined";
  if ($("faces").childElementCount < Math.min(total, 4)) $("faces").innerHTML = [5, 22, 41, 63].slice(0, total).map((seed) => `<i>${face(seed)}</i>`).join("");
  // Room for the final number from the start, so nothing beside it moves.
  const from = shown; $("total").hidden = false; number.style.minWidth = ""; write(total); number.style.minWidth = `${Math.ceil(number.getBoundingClientRect().width)}px`; write(from);
  // It races up once the loading screen is out of the way, and slows down just before the end.
  await lifted;
  if (joined !== total) return;
  cancelAnimationFrame(climbing);
  if (calm.matches || document.hidden) { write(total); return; }
  const length = total - from > 20 ? 1600 : 500; const began = performance.now();
  const climb = (time) => {
    const done = Math.min(1, Math.max(0, (time - began) / length)); write(Math.round(from + (total - from) * (1 - (1 - done) ** 4)));
    if (done < 1) climbing = requestAnimationFrame(climb);
    else number.animate([{ scale: 1 }, { scale: 1.22 }, { scale: 1 }], { duration: 320, easing: "ease-out" });
  };
  climbing = requestAnimationFrame(climb);
  // A window in the background may draw no frames at all.
  setTimeout(() => { if (joined === total && shown !== total) { cancelAnimationFrame(climbing); write(total); } }, length + 400);
};
const count = (here, total) => {
  const crowded = online > 1;
  online = here; drawLive(here); drawTotal(total);
  if (screen === "wait" && !chat && (online > 1) !== crowded) { if ($("offer").hidden) waiting(); else void drawOffer(); }
};
socket.on("online", (data) => count(data.here, data.total));
socket.on("met", (data) => openChat(data, true));
let typing;
socket.on("game", (data) => {
  if (!chat || chat.over) return;
  if (!data && chat.game && !chat.game.done) note(`${chat.them} stopped the game.`, 4000);
  if (data && data.id !== chat.game?.id) ping(`(!) ${chat.them} wants to play`);
  drawGame(data);
});
socket.on("stroke", ({ id, ...line }) => { if (chat?.game?.id === id && chat.game.type === "draw") { chat.game.strokes.push(line); ink(line); } });
socket.on("undraw", ({ id, colour, line }) => {
  if (chat?.game?.id !== id || chat.game.type !== "draw") return;
  const { strokes } = chat.game; strokes.splice(0, strokes.length, ...strokes.filter((one) => one.colour !== colour || one.line !== line));
  board?.getContext("2d").clearRect(0, 0, ...SIZE); strokes.forEach(ink);
});
socket.on("swap", (data) => {
  if (!chat || chat.over) return;
  showMenu(false); chat.swap = { ...data, mine: false }; drawSwap(); ping(`(!) ${chat.them} asked for your socials`);
});
socket.on("unswap", () => { if (chat && !chat.over) { drop(); note(`${chat.them} took the question back.`, 4000); } });
socket.on("noswap", () => { if (chat && !chat.over) { drop(); note(`${chat.them} would rather not right now.`, 5000); } });
socket.on("swapped", (data) => { if (chat && !chat.over) { chat.swap = null; drawSwapped(data); ping(`(!) ${chat.them} gave you their social`); } });
socket.on("tossed", ({ thing }) => {
  if (!chat || chat.over || !Object.hasOwn(THINGS, thing)) return;
  note(`${chat.them} threw a ${THINGS[thing][1].toLowerCase()} at you!`, 7000);
  const back = make("button", `${THINGS[thing][0]} Throw one back`); back.id = "back"; back.onclick = () => toss(thing, $("toss")); $("note").append(back);
  ping(`(!) ${chat.them} threw something at you`);
  if (!calm.matches && !document.hidden) catchIt(thing, $("chat"), burst);
});
socket.on("typing", () => { if (!chat || chat.over) return; showDots(); });
socket.on("reacted", ({ n, emoji }) => { const li = $("log").querySelector(`[data-n="${n}"]`); if (li && chat && !chat.over) drawMarks(li, { theirs: emoji }); });
socket.on("said", (data) => { if (!chat || chat.over) return; hush(); note(""); slip({ ...data, mine: false }); swapIdea(data.text); ping(`(!) ${chat.them} ${data.media ? `sent a ${data.media.kind === "photo" ? "photo" : "voice message"}` : "wrote back"}`); });
socket.on("away", () => { if (chat) { chat.away = true; hush(); status(); note(awayText()); } });
socket.on("back", () => { if (chat) { chat.away = false; status(); note(`${chat.them} is back.`, 2500); } });
socket.on("over", () => closeChat(`${chat?.them} left`));
socket.on("stopped", (data) => { home(); $("err").textContent = data.error; });

/* ---------- friends ---------- */
const drawFriends = () => {
  const near = friends.filter((friend) => present.has(friend.key)).length;
  $("friends").hidden = !friends.length;
  $("friends").classList.toggle("on", near > 0);
  $("near").hidden = !near; $("near").textContent = near; $("friends").ariaLabel = near ? `Friends: ${near} here now` : "Friends";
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
  drawFriends();
  if (!chat || chat.over) return;
  chat.friend = data.key; drawKeep(); ping("(!) It's a match!");
  note(`It's a match! ${data.name} is in your friends now, and you can send photos.`, 12_000);
  void unmask();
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
socket.on("busy", (data) => { const friend = friends.find((one) => one.key === data.key); if (friend) { drawFriends(); sayHere(`${friend.name} can't talk right now`); } });
$("yes").onclick = async () => { const own = knocking; $("list").close(); hideKnock(); const answer = await ask("answer", { key: own, yes: true }); if (!answer.ok) { sayHere(fail(answer)); } };
$("no").onclick = () => { ask("answer", { key: knocking, yes: false }); hideKnock(); };
$("friends").onclick = () => { drawFriends(); $("list").showModal(); };

/* ---------- buttons ---------- */
// The version of the rules people agreed to. Change it when they should read and agree again.
const AGREED = "2026-12-16";
$("adult").checked = load(localStorage, "psst.agreed", "") === AGREED;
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
    : !$("adult").checked ? "Tick the box if you're 18 or older and agree to the rules." : "";
  if ($("err").textContent) return;
  save(localStorage, "psst.agreed", AGREED); save(localStorage, "psst.seek", seek);
  look();
};
$("widen").onclick = () => { seek = { ...seek, to: "any" }; look(); };
$("stop").onclick = () => { ask("stop"); home(); };
const INVITE = "Invite a friend";
// The plane takes off from the button, with a puff of hearts and stars.
const launch = (button) => {
  if (calm.matches) return;
  const plane = button.querySelector(".plane"); const box = plane.getBoundingClientRect();
  const fly = plane.cloneNode(true); fly.setAttribute("class", "flying"); fly.style.left = `${box.left}px`; fly.style.top = `${box.top}px`; document.body.append(fly);
  const far = Math.min(innerWidth * 0.75, innerWidth - box.left + 60);
  fly.animate([
    { transform: "none" }, { transform: "translate(-10px,5px) rotate(-8deg)", offset: 0.14, easing: "ease-in" },
    { transform: `translate(${far * 0.45}px,${-box.top * 0.35}px) scale(1.9) rotate(-6deg)`, offset: 0.6 }, { transform: `translate(${far}px,${-box.top - 80}px) scale(2.6) rotate(-24deg)` },
  ], { duration: 1300, easing: "ease-in-out", fill: "forwards" }).onfinish = () => fly.remove();
  burst(box.left + 12, box.top + 12, ["💛", "💌", "✨", "💕"], 12, 130);
  button.classList.add("away"); setTimeout(() => button.classList.remove("away"), 1500);
};
for (const id of ["link", "link2"]) {
  const button = $(id); const label = button.querySelector("span"); let back;
  const say = (text, done) => {
    clearTimeout(back); label.textContent = text; button.classList.toggle("sent", done);
    back = setTimeout(() => { label.textContent = INVITE; button.classList.remove("sent"); }, 3500);
  };
  button.onclick = async () => {
    const url = `${location.origin}/`;
    // Phones open their own share sheet; everything else copies the link.
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title: "BlindX.", text: "Date someone you can't see.", url }); launch(button); say("Invite sent!", true); } catch { /* They closed it. */ } return; }
    try { await navigator.clipboard.writeText(url); launch(button); say("Link copied!", true); } catch { say(location.host, false); }
  };
}

/* ---------- below the first screen ---------- */
const glide = (to) => to.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "start" });
// Away from the home page these open in a new tab, so a chat is never lost.
$("sponsor").onclick = (event) => { if (screen !== "home") { event.preventDefault(); window.open("/sponsors", "_blank", "noopener"); } };
$("coffee").onclick = () => { if (screen === "home") glide($("support")); else window.open(COFFEE, "_blank", "noopener,noreferrer"); };
$("tohow").onclick = (event) => { event.preventDefault(); glide($("about")); };
$("totop").onclick = () => $("home").scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" });
// The people in the crowd can be poked, so the page passes its wheel and taps along.
$("crowd").addEventListener("wheel", (event) => { $("home").scrollTop += event.deltaY; }, { passive: true });
$("home").onclick = (event) => { if (event.target.matches("#home,.first")) document.elementsFromPoint(event.clientX, event.clientY).map((one) => one.closest("#crowd>div")).find(Boolean)?.click(); };
if (COFFEE) $("buy").href = COFFEE; else { $("buy").lastElementChild.textContent = "Coming soon"; $("buy").ariaDisabled = "true"; }
if (JOIN) $("join").href = JOIN; else $("join").hidden = true;
if (SPONSORS.length) $("sponp").textContent = "Thank you for keeping BlindX free.";
$("sponsors").append(...SPONSORS.map(({ name, url, logo: src }) => {
  const li = document.createElement("li"); const link = document.createElement("a"); link.href = url; link.target = "_blank"; link.rel = "sponsored noopener noreferrer";
  if (src) { const img = document.createElement("img"); img.src = src; img.alt = name; img.loading = "lazy"; link.append(img); } else link.textContent = name;
  li.append(link); return li;
}), ...Array.from({ length: Math.max(0, 3 - SPONSORS.length) }, () => { const li = document.createElement("li"); li.className = "free"; const spot = document.createElement(JOIN ? "a" : "span"); spot.textContent = "Your logo"; if (JOIN) { spot.href = JOIN; spot.target = "_blank"; spot.rel = "noopener noreferrer"; spot.ariaLabel = "Put your logo here"; } li.append(spot); return li; }));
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
  li.remove(); group();
  if (chat !== now) return;
  if (answer.code === "ADULTS") { closeChat("This chat has ended", answer.error); return; }
  if (!$("text").value) $("text").value = text;
  note(fail(answer), 7000);
};
// A photo is shown once more before it goes.
let choosing = null;
const showPhoto = (src, made = null) => {
  choosing = made; $("bigi").src = src; $("bigi").alt = made ? "The photo you picked" : "The photo";
  for (const id of ["bigh", "bigp", "bigo"]) $(id).hidden = !made;
  $("big").querySelector("[data-close]").textContent = made ? "Cancel" : "Close"; $("big").showModal();
};
$("big").onclose = () => { choosing = null; };
$("big").onclick = (event) => { if (event.target === $("big")) $("big").close(); };
const share = async (made, about) => {
  const now = chat; const url = URL.createObjectURL(made.blob);
  const li = slip({ text: "", mine: true, media: about, url }); li.classList.add("sending");
  const answer = await upload(ask, made.blob, about);
  li.classList.remove("sending");
  if (answer.ok) { li.dataset.n = answer.n; if (chat === now) files.set(answer.n, Promise.resolve(url)); return; }
  li.remove(); group(); URL.revokeObjectURL(url); if (chat === now && !chat.over) note(fail(answer), 6000);
};
const choosePhoto = async (file) => {
  const now = chat; if (!file || !chat || chat.over) return;
  try { const made = await shrink(file); if (chat === now && !chat.over) showPhoto(URL.createObjectURL(made.blob), made); } catch { note("We couldn't open that picture. Try a different one.", 5000); }
};
const locked = () => {
  if (!chat || chat.friend) return false;
  note("Photos unlock when you both press Match.", 5000);
  if (!calm.matches) for (const id of ["keep", "photo"]) $(id).animate([{ rotate: "0deg" }, { rotate: "-7deg" }, { rotate: "7deg" }, { rotate: "-4deg" }, { rotate: "0deg" }], { duration: 420 });
  return true;
};
$("photo").onclick = () => { if (locked()) return; showEmojis(false); $("file").click(); };
$("file").onchange = () => { const [file] = $("file").files; $("file").value = ""; void choosePhoto(file); };
// Typing anywhere in the chat writes in the message box: focus moves before the letter lands, so
// the first one isn't lost. Space, Enter and shortcuts stay with whatever has focus, and so does
// typing into another box or while something is open on top. Pasting works the same way.
document.addEventListener("keydown", (event) => {
  const { key, target } = event; const shortcut = (event.ctrlKey || event.metaKey || event.altKey) && !event.getModifierState("AltGraph");
  const pasting = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && key.toLowerCase() === "v";
  if (event.defaultPrevented || event.isComposing || (shortcut ? !pasting : key.length !== 1 || key === " ")) return;
  if (!chat || chat.over || $("chat").hidden || !$("rec").hidden || !$("menu").hidden || !$("reveal").hidden || document.querySelector("dialog[open]")) return;
  if (target.closest?.("input,textarea,select,[contenteditable]")) return;
  $("text").focus();
});
$("text").onpaste = (event) => { const file = [...event.clipboardData.files].find((each) => each.type.startsWith("image/")); if (file) { event.preventDefault(); if (!locked()) void choosePhoto(file); } };
$("bigo").onclick = () => { const made = choosing; $("big").close(); if (made && chat && !chat.over) void share(made, { kind: "photo", size: made.size }); };

let recording = null; let starting = false;
const drawRecording = (on) => { $("say").classList.toggle("recording", on); $("rec").hidden = $("recgo").hidden = !on; $("rect").textContent = "0:00"; $("recw").replaceChildren(); };
const stopRecording = () => { starting = false; recording?.cancel(); recording = null; drawRecording(false); };
$("mic").onclick = async () => {
  if (starting || recording || !chat || chat.over) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { note("Voice only works on a secure page (https).", 6000); return; }
  const now = chat; starting = true; showEmojis(false); quietVoice();
  try {
    const made = await record((seconds, loud) => {
      $("rect").textContent = clockOf(seconds);
      const bar = document.createElement("i"); bar.style.height = `${Math.max(10, Math.round(loud * 100))}%`; $("recw").append(bar); if ($("recw").children.length > 160) $("recw").firstChild.remove();
      if (Date.now() - (typing || 0) > 2500) { typing = Date.now(); socket.emit("typing"); }
    });
    if (!starting || chat !== now || chat.over) { made.cancel(); return; }
    recording = made; drawRecording(true); $("recgo").focus();
  } catch (error) { note(error?.name === "NotAllowedError" ? "Allow the microphone in your browser to send a voice message." : "We couldn't find a microphone.", 6000); } finally { starting = false; }
};
$("recx").onclick = () => { stopRecording(); $("mic").focus(); };
$("recgo").onclick = async () => {
  const made = recording; if (!made) return;
  recording = null; drawRecording(false); typing = 0; const now = chat; const voice = await made.finish();
  if (chat !== now || chat.over) return;
  if (voice.length < 0.7 || !voice.blob.size) { note("That was too short.", 3000); return; }
  void share(voice, { kind: "voice", seconds: voice.seconds, shape: voice.shape });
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
