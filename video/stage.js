// Draws any moment of the video. frame(t) always gives the same picture for the same second.
import { person } from "/psst/people.js";
import { build } from "/video/story.js";

const $ = (id) => document.getElementById(id);
const W = innerWidth, H = innerHeight, tall = H > W;
const log = await (await fetch("/shots/log.json")).json();
const story = build(log, tall);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const inOut = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const out = (x) => 1 - (1 - clamp(x)) ** 4;
const spring = (x) => (x <= 0 ? 0 : 1 - Math.exp(-7.5 * x) * Math.cos(9.5 * x)); // x in seconds, settles near .6
const noise = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/* ---------- the setting ---------- */
const stars = Array.from({ length: 46 }, (_, i) => { const s = document.createElement("i"); const size = 3 + noise(i) * 5; s.style.cssText = `left:${noise(i + 50) * 100}%;top:${noise(i + 90) * 100}%;width:${size}px;height:${size}px`; $("stars").append(s); return s; });

/* ---------- phones ---------- */
const phones = ["her", "him"].map((name) => {
  const box = document.createElement("div"); box.className = "phone"; const canvas = document.createElement("canvas"); canvas.width = 975; canvas.height = 2110; box.append(canvas); $("phones").append(box);
  return { name, box, pen: canvas.getContext("2d"), times: log[name], shown: -1 };
});
const nearest = (times, at) => { let a = 0, b = times.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (times[m] <= at) a = m; else b = m - 1; } return a; };
const showShot = async (phone, at) => {
  const n = nearest(phone.times, at); if (n === phone.shown) return;
  const bitmap = await createImageBitmap(await (await fetch(`/shots/${phone.name}/${n}.jpg`)).blob()); phone.pen.drawImage(bitmap, 0, 0, 975, 2110); bitmap.close(); phone.shown = n;
};
// Between two keys the phone glides. A key is [time, x, y, scale, turn, how long the move takes].
const pose = (keys, t) => {
  let now = keys[0].slice(1, 5);
  for (const [at, ...rest] of keys.slice(1)) { if (t <= at) break; const p = inOut(clamp((t - at) / (rest[4] ?? 0.8))); now = now.map((v, i) => mix(v, rest[i], p)); }
  return now;
};

/* ---------- words ---------- */
const BAND = '<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M93 12 106 3l-3 13 5 10-15 0Z" fill="#e8b90c"/><path d="M0 5Q50-1 94 4V36Q50 41 0 35Z" fill="#ffd83b"/><path d="M6 12q42-5 82-1M10 29q36 4 74 0" fill="none" stroke="#151a45" stroke-opacity=".16" stroke-width="1.6" stroke-linecap="round"/></svg>';
const captions = story.captions.map((c) => {
  const box = document.createElement("div"); box.className = "words"; const size = c.size ?? (tall ? 92 : 98);
  box.style.cssText = `left:${c.x}px;top:${c.y}px;width:${c.w}px;font-size:${size}px;text-align:${c.align ?? (tall ? "center" : "left")};z-index:1`;
  const parts = []; for (const [i, line] of c.lines.entries()) {
    const row = document.createElement("div"); box.append(row);
    for (const [j, word] of line.split(" ").entries()) { const el = document.createElement("span"); el.className = "w"; const band = word.startsWith("["); const text = word.replace(/[[\]]/g, "").replaceAll("_", " "); if (j) row.append(" "); if (j && band) el.style.marginLeft = ".12em"; if (band && line.split(" ")[j + 1]) el.style.marginRight = ".62em"; if (band) { el.classList.add("band"); el.innerHTML = `${BAND}<span></span>`; el.lastChild.textContent = text; } else el.textContent = text; row.append(el); parts.push({ el, band, at: c.at + (c.beat ?? 0.07) * parts.length }); }
    if (i < c.lines.length - 1) row.style.marginBottom = ".06em";
  }
  let small; if (c.small) { small = document.createElement("small"); small.textContent = c.small; small.style.cssText = `font-size:${size * 0.4}px;margin-top:${size * 0.34}px`; box.append(small); }
  $("text").append(box); return { ...c, box, parts, sub: small };
});

/* ---------- the two people, without a phone ---------- */
const cast = story.cast.map((c) => { const el = document.createElement("div"); el.className = "who"; el.innerHTML = person(c.seed); el.style.width = `${c.size}px`; $("cast").append(el); return { ...c, el, fold: el.querySelector(".fold") }; });
const bits = story.bits.flatMap((b) => Array.from({ length: b.many }, (_, i) => { const el = document.createElement("span"); el.className = "bit"; el.textContent = b.icons[i % b.icons.length]; el.style.fontSize = `${b.size * (0.6 + noise(i + 7) * 0.8)}px`; $("bits").append(el); return { ...b, i, el }; }));

/* ---------- the cloth that sweeps over the screen ---------- */
const cloth = (t) => {
  const s = story.cloths.find((one) => t >= one && t <= one + 1.1); if (s === undefined) { $("cloth").innerHTML = ""; return; }
  const p = (t - s) / 1.1; const x = mix(-1.75 * W, 1.25 * W, p < 0.5 ? 0.5 * inOut(p * 2) ** 0.9 : 0.5 + 0.5 * (1 - inOut((1 - p) * 2) ** 0.9)); const w = 1.5 * W; const wave = (k) => Math.sin(p * 9 + k) * 26;
  const yo = -60, yb = H + 60; const folds = [0.16, 0.36, 0.58, 0.8].map((f, i) => `<path d="M${x + 40} ${H * f + wave(i)}Q${x + w / 2} ${H * f - 70 + wave(i + 2)} ${x + w - 60} ${H * f + 20 + wave(i + 4)}" fill="none" stroke="#151a45" stroke-opacity=".11" stroke-width="12" stroke-linecap="round"/>`).join("");
  $("cloth").setAttribute("viewBox", `0 0 ${W} ${H}`); $("cloth").innerHTML = `<path d="M${x} ${yo}Q${x - 90 + wave(0)} ${H * 0.25} ${x} ${H * 0.5}T${x} ${yb}H${x + w}Q${x + w + 100 + wave(1)} ${H * 0.75} ${x + w} ${H * 0.5}T${x + w} ${yo}Z" fill="#ffd83b"/>${folds}`;
};

let last = -1;
window.LENGTH = story.length;
window.frame = async (t) => {
  $("rays").style.transform = `rotate(${t * 4}deg)`; $("rays").style.opacity = 0.05 + 0.1 * story.glow.reduce((sum, [a, b]) => sum + clamp((t - a) / 0.3) * clamp((b - t) / 0.8), 0);
  stars.forEach((s, i) => { s.style.opacity = 0.16 + 0.4 * (0.5 + 0.5 * Math.sin(t * (1 + noise(i)) * 1.7 + i)); });
  // which piece of the recording plays now
  const clip = t < story.gone && story.clips.findLast((c) => t >= c.at); const source = clip ? Math.min(clip.from + (t - clip.at) * log.K * (clip.rate ?? 1), clip.to ?? Infinity) : 0;
  await Promise.all(phones.map(async (phone) => {
    const [x, y, scale, turn] = pose(story.phones[phone.name], t); const seen = x + 260 * scale > 0 && x - 260 * scale < W && y + 480 * scale > 0 && y - 480 * scale < H;
    phone.box.style.display = seen && clip ? "" : "none"; if (!seen || !clip) return;
    const bump = story.bumps.reduce((sum, at) => sum + (t > at && t < at + 0.5 ? Math.sin((t - at) * 6.28) * 0.022 * (1 - (t - at) * 2) : 0), 0);
    phone.box.style.transform = `translate(${x - 195}px,${y - 422 + Math.sin(t * 1.3 + (phone.name === "him" ? 2 : 0)) * 5}px) rotate(${turn}deg) scale(${scale * (1 + bump)})`; await showShot(phone, source);
  }));
  for (const c of captions) {
    const on = t >= c.at - 0.01 && t < c.end; c.box.style.display = on ? "" : "none"; if (!on) continue;
    const leave = c.cut ? 0 : inOut(clamp((t - (c.end - 0.3)) / 0.3)); c.box.style.transform = `translateY(${-50 * leave}px)`; c.box.style.opacity = 1 - leave;
    for (const { el, band, at } of c.parts) { const s = spring(t - at); el.style.opacity = clamp((t - at) / 0.12); el.style.transform = `translateY(${(1 - s) * 60}px) rotate(${(1 - s) * 5}deg)`; if (band) { const p = out((t - at - 0.12) / 0.4); el.firstChild.style.clipPath = `inset(-20% ${100 - p * 120}% -20% -20%)`; el.style.color = p > 0.35 ? "#151a45" : "#fff"; } }
    if (c.sub) { const p = out((t - c.at - 0.45) / 0.5); c.sub.style.opacity = p; c.sub.style.transform = `translateY(${(1 - p) * 24}px)`; }
  }
  for (const c of cast) {
    const on = t >= c.at && t < c.end; c.el.style.display = on ? "" : "none"; if (!on) continue;
    const s = spring((t - c.at) * 0.8); const sway = Math.sin(t * 2.1 + c.x) * 1.6; const off = c.unfold === undefined ? 0 : clamp((t - c.unfold) / 0.75);
    c.el.style.transform = `translate(${c.x - c.size / 2}px,${c.y + (1 - s) * (c.size * 1.5)}px) rotate(${sway + (c.lean ?? 0) * Math.sin(clamp((t - c.at - 0.9) / 0.5) * Math.PI / 2)}deg)`; c.el.style.transformOrigin = "50% 100%";
    c.fold.style.transform = `translate(${off ** 1.2 * 120 * (c.way ?? 1)}px,${-260 * off + 90 * off * off}px) rotate(${off * 70 * (c.way ?? 1)}deg)`; c.fold.style.transformOrigin = "100px 100px"; c.fold.style.opacity = 1 - clamp((off - 0.6) / 0.4);
  }
  for (const b of bits) {
    const age = t - b.at; const on = age > 0 && age < b.lasts; b.el.style.display = on ? "" : "none"; if (!on) continue;
    const angle = -Math.PI * (0.02 + noise(b.i + 3) * 0.96); const far = b.reach * (0.45 + noise(b.i + 21) * 0.75); const p = out(age / 1.3); const y = b.y + Math.sin(angle) * far * p + 260 * age * age * 0.5;
    b.el.style.transform = `translate(${b.x + Math.cos(angle) * far * p}px,${y}px) rotate(${(noise(b.i) - 0.5) * 260 * age}deg) scale(${spring(age * 1.6)})`; b.el.style.opacity = clamp((b.lasts - age) / 0.5);
  }
  const l = story.logos.find((one) => t >= one.at && t < one.end); $("logo").style.display = l ? "" : "none";
  if (l) { const s = spring(t - l.at); const g = $("logo"); g.firstChild.style.width = `${l.size}px`; g.lastChild.style.fontSize = `${l.size * 1.15}px`; g.style.gap = `${l.size * 0.16}px`; g.style.left = `${l.x}px`; g.style.top = `${l.y}px`; g.style.transform = `translate(-50%,-50%) scale(${mix(0.5, 1, s)}) rotate(${(1 - s) * -8}deg)`; g.style.opacity = clamp((t - l.at) / 0.12); g.firstChild.style.transform = `rotate(${Math.sin(t * 5) * 4}deg)`; }
  cloth(t);
  $("flash").style.opacity = story.flashes.reduce((sum, at) => sum + (t >= at ? 0.75 * clamp(1 - (t - at) / 0.35) ** 2 : 0), 0);
  last = t;
};
window.sounds = story.sounds; window.voice = story.voice; await document.fonts.load("800 90px 'Rethink Sans'"); await document.fonts.load("500 40px 'Rethink Sans'"); await document.fonts.load("90px 'Covered By Your Grace'"); await document.fonts.ready; window.ready = true;
