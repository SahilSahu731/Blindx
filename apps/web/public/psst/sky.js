// Their sky: what time it is where each of you is, and what the sky looks like there.
// It is worked out on this device from the country they already see, so nothing new is sent.
import { COUNTRIES, ZONES } from "./countries.js";

const minutesAhead = (zone, at) => {
  const part = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(at).map(({ type, value }) => [type, Number(value)]));
  return Math.round((Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute) - at.getTime()) / 60_000);
};
const works = (zone) => { try { minutesAhead(zone, new Date()); return true; } catch { return false; } };
// Where the sun's longitude points at the wrong city.
const MAIN = { CN: "Asia/Shanghai", ES: "Europe/Madrid", PT: "Europe/Lisbon", MX: "America/Mexico_City", CL: "America/Santiago", AR: "America/Argentina/Buenos_Aires", BR: "America/Sao_Paulo", KZ: "Asia/Almaty", RU: "Europe/Moscow", CD: "Africa/Kinshasa", MN: "Asia/Ulaanbaatar", GL: "America/Nuuk", US: "America/New_York", CA: "America/Toronto", AU: "Australia/Sydney", ID: "Asia/Jakarta", NZ: "Pacific/Auckland", EC: "America/Guayaquil" };
const found = new Map();

/** A country's clock: its zone, and a city's name when the country has more than one time. */
export const clockOf = (code) => {
  if (!Object.hasOwn(ZONES, code)) return null;
  if (!found.has(code)) {
    const zones = ZONES[code].split(" ").filter(works); const now = new Date(); const year = now.getUTCFullYear();
    const standard = (zone) => Math.min(minutesAhead(zone, new Date(Date.UTC(year, 0, 1))), minutesAhead(zone, new Date(Date.UTC(year, 6, 1))));
    const far = (zone) => Math.abs(standard(zone) - COUNTRIES[code][2] * 4);
    const zone = zones.includes(MAIN[code]) ? MAIN[code] : zones.reduce((best, one) => (far(one) < far(best) ? one : best), zones[0]);
    const many = new Set(zones.map((one) => minutesAhead(one, now))).size > 1;
    found.set(code, zone ? { zone, city: many ? zone.split("/").at(-1).replaceAll("_", " ") : "" } : null);
  }
  return found.get(code);
};

export const partOf = (hour) => (hour < 5 || hour >= 21 ? "night" : hour < 8 ? "dawn" : hour < 17 ? "day" : "dusk");

const el = (tag, name, text = "") => { const one = document.createElement(tag); one.className = name; one.textContent = text; return one; };
const half = (label, zone, at) => {
  const hour = (((at.getTime() / 60_000 + minutesAhead(zone, at)) % 1440) + 1440) % 1440 / 60; const part = partOf(hour);
  const box = el("div", `half ${part}`); const words = el("p", ""); words.append(el("span", "", label), el("b", "", at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", timeZone: zone })));
  const air = el("i", "air"); air.ariaHidden = "true";
  // The sun and the moon rise on the left, stand high in the middle and set on the right.
  const gone = part === "night" ? ((hour + 3) % 24) / 8 : (hour - 5) / 16; const orb = el("i", part === "night" ? "moon" : "sun");
  orb.style.left = `${8 + gone * 74}%`; orb.style.top = `${74 - Math.sin(gone * Math.PI) * 36}%`;
  if (part === "night") for (let i = 0; i < 9; i += 1) { const star = el("i", "star"); star.style.cssText = `left:${(i * 37 + 9) % 97}%;top:${(i * 23 + 11) % 82}%;animation-delay:${(i % 5) * -0.7}s`; air.append(star); }
  else air.append(el("i", "cloud"), el("i", "cloud two"));
  air.append(orb); box.append(air, words); return box;
};

/** Draws both skies into `box`. Returns their hour, or null when we don't know where they are. */
export const drawSky = (box, code, name) => {
  const clock = code && clockOf(code); box.hidden = !clock;
  if (!clock) return null;
  const at = new Date(); const own = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const same = minutesAhead(own, at) === minutesAhead(clock.zone, at);
  box.replaceChildren(...(same ? [half("Same time for you both", own, at)] : [half("You", own, at), half(`In ${clock.city || name}`, clock.zone, at)]));
  return Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: clock.zone }).format(at));
};
