// The apps two people can swap. Shared with the server, so both agree on what a username looks like.
const full = (path) => `<g transform="translate(5.400 5.400) scale(.55)"><path fill="#fff" d="${path}"/></g>`;
export const APPS = {
  instagram: { name: "Instagram", url: "https://www.instagram.com/", bg: "#e1306c", art: '<g fill="none" stroke="#fff" stroke-width="1.700"><rect x="5.700" y="5.700" width="12.600" height="12.600" rx="3.800"/><circle cx="12" cy="12" r="3"/></g><circle cx="15.600" cy="8.400" r="1" fill="#fff"/>' },
  snapchat: { name: "Snapchat", url: "https://www.snapchat.com/add/", bg: "#fffc00", art: '<path fill="#fff" stroke="#151a45" stroke-width="1.100" stroke-linejoin="round" d="M12 5c2.300 0 3.700 1.700 3.700 4v1.600l1.300-.2c.6 0 .8.7.2 1l-1.200.7c.4 1.500 1.300 2.400 2.600 2.800.5.2.4.7-.1.9l-1.600.4-.4 1c-1.400-.3-2 .1-2.700.6-1.100.8-2.500.8-3.600 0-.7-.5-1.300-.9-2.700-.6l-.4-1-1.600-.4c-.5-.2-.6-.7-.1-.9 1.300-.4 2.200-1.300 2.600-2.800l-1.200-.7c-.6-.3-.4-1 .2-1l1.300.2V9c0-2.300 1.400-4 3.700-4z"/>' },
  whatsapp: { name: "WhatsApp", url: "https://wa.me/", bg: "#25d366", art: '<path fill="none" stroke="#fff" stroke-width="1.500" stroke-linejoin="round" d="M5.700 18.300l.9-3.200a6.400 6.400 0 1 1 2.500 2.400z"/><path fill="#fff" d="M9.600 9c-.5.500-.6 1.300 0 2.400.8 1.500 2 2.700 3.500 3.400 1.100.500 1.900.300 2.300-.2.300-.4.300-.9-.1-1.100l-1.200-.7c-.3-.2-.6-.1-.8.2l-.3.400c-1-.4-1.800-1.200-2.200-2.100l.4-.4c.200-.2.300-.5.100-.8L10.700 9c-.3-.4-.8-.4-1.100 0z"/>' },
  facebook: { name: "Facebook", url: "https://www.facebook.com/", bg: "#1877f2", art: '<path fill="#fff" d="M13.300 19.500v-6.300h2.200l.4-2.600h-2.600V9.100c0-.8.4-1.400 1.500-1.400H16V5.500c-.5-.1-1.200-.1-1.800-.1-2.100 0-3.500 1.200-3.500 3.500v1.700H8.500v2.600h2.200v6.300z"/>' },
  discord: { name: "Discord", bg: "#5865f2", art: full("M20.317 4.370a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.211.375-.445.865-.608 1.250-1.845-.276-3.680-.276-5.487 0-.164-.393-.406-.874-.618-1.250a.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.370a.070.070 0 0 0-.032.028C.533 9.046-.319 13.580.099 18.058a.082.082 0 0 0 .031.056c2.053 1.508 4.041 2.423 5.993 3.029a.078.078 0 0 0 .084-.028c.462-.630.873-1.295 1.226-1.994a.076.076 0 0 0-.042-.106c-.653-.248-1.274-.550-1.872-.892a.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .078-.011c3.928 1.793 8.180 1.793 12.061 0a.074.074 0 0 1 .079.010c.120.099.246.198.373.292a.077.077 0 0 1-.007.128 12.299 12.299 0 0 1-1.873.891.077.077 0 0 0-.041.107c.360.698.772 1.363 1.225 1.993a.076.076 0 0 0 .084.029c1.961-.607 3.950-1.522 6.002-3.029a.077.077 0 0 0 .031-.055c.500-5.177-.838-9.674-3.549-13.660a.061.061 0 0 0-.031-.029zM8.020 15.331c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.211 0 2.176 1.095 2.157 2.419 0 1.333-.956 2.419-2.157 2.419zm7.975 0c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.211 0 2.176 1.095 2.157 2.419 0 1.333-.946 2.419-2.157 2.419z") },
  telegram: { name: "Telegram", url: "https://t.me/", bg: "#2aabee", art: '<path fill="#fff" d="M5.300 11.500 17.900 6.600c.6-.2 1.100.1.900 1l-2.100 10c-.15.7-.6.9-1.200.5l-3.200-2.400-1.600 1.500c-.3.3-.6.3-.7-.3l-.9-3.500-3.700-1.200c-.7-.2-.7-.5-.1-.7z"/><path fill="none" stroke="#2aabee" stroke-width="1" stroke-linecap="round" d="M9.600 13.200l6-3.900-4.700 4.800-.3 2"/>' },
  x: { name: "X", url: "https://x.com/", bg: "#0f1419", art: full("M18.901 1.153h3.680l-8.040 9.190L24 22.846h-7.406l-5.800-7.584-6.638 7.584H.474l8.600-9.830L0 1.154h7.594l5.243 6.932ZM17.610 20.644h2.039L6.486 3.240H4.298Z") },
  tiktok: { name: "TikTok", url: "https://www.tiktok.com/@", bg: "#111", art: full("M12.525.020c1.310-.020 2.610-.010 3.910-.020.080 1.530.630 3.090 1.750 4.170 1.120 1.110 2.700 1.620 4.240 1.790v4.030c-1.440-.050-2.890-.350-4.200-.970-.570-.260-1.100-.590-1.620-.930-.010 2.920.010 5.840-.020 8.750-.080 1.400-.540 2.790-1.350 3.940-1.310 1.920-3.580 3.170-5.910 3.210-1.430.080-2.860-.310-4.080-1.030-2.020-1.190-3.440-3.370-3.650-5.710-.020-.500-.030-1-.010-1.490.180-1.900 1.120-3.720 2.580-4.960 1.660-1.440 3.980-2.130 6.150-1.720.020 1.480-.040 2.960-.040 4.440-.990-.320-2.150-.230-3.020.370-.630.410-1.110 1.040-1.360 1.750-.210.510-.150 1.070-.140 1.610.240 1.640 1.820 3.020 3.500 2.870 1.120-.010 2.190-.660 2.770-1.610.190-.330.400-.670.410-1.060.100-1.790.060-3.570.070-5.360.010-4.030-.010-8.050.020-12.070z") },
  spotify: { name: "Spotify", url: "https://open.spotify.com/user/", bg: "#1ed760", art: '<g fill="none" stroke="#10251a" stroke-linecap="round"><path stroke-width="2" d="M6 9q6-2 12 1.200"/><path stroke-width="1.700" d="M6.700 12.500q5.300-1.600 10.300 1.200"/><path stroke-width="1.400" d="M7.400 15.700q4.400-1.200 8.500 1.100"/></g>' },
  reddit: { name: "Reddit", url: "https://www.reddit.com/user/", bg: "#ff4500", art: '<g fill="#fff"><circle cx="6.200" cy="11.700" r="1.700"/><circle cx="17.800" cy="11.700" r="1.700"/><circle cx="15.800" cy="6.300" r="1.300"/><ellipse cx="12" cy="13.700" rx="6.300" ry="4.500"/></g><path fill="none" stroke="#fff" stroke-linecap="round" d="M12 9.500l.8-3.500 2.500.4"/><circle cx="9.700" cy="13" r="1.100" fill="#ff4500"/><circle cx="14.300" cy="13" r="1.100" fill="#ff4500"/><path fill="none" stroke="#ff4500" stroke-linecap="round" d="M9.900 15.700q2.100 1.200 4.200 0"/>' },
};
export const logo = (app) => `<svg class="logo" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6.500" fill="${APPS[app].bg}"/>${APPS[app].art}</svg>`;

// Where each app keeps its profiles: its sites, and what comes before the username in the address.
const LINKS = {
  instagram: [/(^|\.)(instagram\.com|instagr\.am)$/, /^\/(?:_u\/)?([^/]+)/],
  snapchat: [/(^|\.)snapchat\.com$/, /^\/(?:add\/|@)([^/]+)/],
  facebook: [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, /^\/(?:people\/[^/]+\/)?([^/]+)/],
  telegram: [/(^|\.)(t\.me|telegram\.me)$/, /^\/([^/]+)/],
  x: [/(^|\.)(x\.com|twitter\.com)$/, /^\/([^/]+)/],
  tiktok: [/(^|\.)tiktok\.com$/, /^\/@([^/]+)/],
  spotify: [/(^|\.)open\.spotify\.com$/, /^\/(?:intl-\w+\/)?user\/([^/]+)/],
  reddit: [/(^|\.)reddit\.com$/, /^\/(?:u|user)\/([^/]+)/],
  whatsapp: [/(^|\.)(wa\.me|whatsapp\.com)$/, /^\/(\+?\d+)/],
};
// Pages of those sites that look like a username but aren't one.
const PAGES = /^(p|s|c|reels?|stories|explore|share|sharer|groups|events|watch|pages|marketplace|story\.php|photo\.php|home|i|search|hashtag|intent|joinchat|accounts|login)$/i;
const fromLink = (text, app) => {
  let link;
  try { link = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); } catch { return null; }
  const [site, path] = LINKS[app] ?? [];
  if (!site?.test(link.hostname.toLowerCase())) return null;
  // Facebook people without a username, and WhatsApp's longer links.
  const number = { facebook: link.pathname === "/profile.php" && link.searchParams.get("id"), whatsapp: link.searchParams.get("phone") }[app];
  if (number) return /^[+ ]?\d{5,20}$/.test(number) ? number.trim() : null;
  let found;
  try { found = decodeURIComponent(link.pathname.match(path)?.[1] ?? "").replace(/^@/, ""); } catch { return null; }
  return found && !PAGES.test(found) && found !== "profile.php" ? found : null;
};

/** A username, whether it was typed or the whole profile link was pasted. Null when it is neither. Only WhatsApp takes a number. */
export const username = (value, app) => {
  const text = String(value).normalize("NFKC").trim();
  const linked = text.includes("/") ? fromLink(text, app) : undefined;
  const name = (linked === undefined ? text : linked ?? "").replace(/^@/, "");
  if (app === "whatsapp") { const digits = name.replace(/[\s().+-]/g, ""); return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null; }
  // Typed digits are probably a phone number. In a link they are a real account.
  return /^[\p{L}\p{M}\p{N}._-]{2,40}$/u.test(name) && (linked || !/^[\d._-]{7,}$/.test(name)) ? name : null;
};
/** The address of a profile. Discord has none. */
export const profile = (app, name) => APPS[app].url && APPS[app].url + encodeURIComponent(name.replace("+", ""));
