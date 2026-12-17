// One set of flat icons in BlindX's colours, drawn on a 48 x 48 grid. Emoji stay only where people send them.
const B = "#3350e6", P = "#e0336f", Y = "#ffd83b", W = "#fff", I = "#151a45", L = "#c9d3ff", G = "#2fb36b";
const heart = (x, y, s, fill) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 5C0-1 8-3 10 3c2-6 10-4 10 2 0 6-10 12-10 12S0 11 0 5Z" fill="${fill}"/>`;

export const ICONS = {
  // The front page
  find: `<circle cx="20" cy="20" r="14" fill="${L}"/><circle cx="20" cy="20" r="14" fill="none" stroke="${B}" stroke-width="5"/><path d="M30 30l11 11" stroke="${B}" stroke-width="7" stroke-linecap="round"/>${heart(12.5, 14, 0.75, P)}`,
  rocket: `<g transform="rotate(45 24 24)"><path d="M24 3c8 6 10 15 8 27H16C14 18 16 9 24 3Z" fill="${B}"/><path d="M16 22l-7 9v6l8-4ZM32 22l7 9v6l-8-4Z" fill="${P}"/><circle cx="24" cy="18" r="4.5" fill="${Y}" stroke="${W}" stroke-width="2.5"/><path d="M18 32h12l-2 5h-8Z" fill="${I}"/><path d="M20 38q4 9 4 9t4-9Z" fill="${Y}"/></g>`,
  chat: `<path d="M5 9a5 5 0 0 1 5-5h18a5 5 0 0 1 5 5v11a5 5 0 0 1-5 5H15l-7 6v-6a5 5 0 0 1-3-4.600Z" fill="${B}"/><path d="M43 21a5 5 0 0 0-5-5H22a5 5 0 0 0-5 5v10a5 5 0 0 0 5 5h11l7 6v-6.300A5 5 0 0 0 43 31Z" fill="${P}"/><circle cx="24" cy="26" r="2.200" fill="${W}"/><circle cx="30" cy="26" r="2.200" fill="${W}"/><circle cx="36" cy="26" r="2.200" fill="${W}"/>`,
  coffee: `<path d="M17 4c-3 3 3 5 0 8M24 4c-3 3 3 5 0 8" stroke="${B}" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M36 21h3a6 6 0 0 1 0 12h-4" stroke="${B}" stroke-width="4.500" fill="none"/><path d="M6 16h32v14a12 12 0 0 1-12 12h-8A12 12 0 0 1 6 30Z" fill="${B}"/>${heart(14.5, 23, 0.75, P)}`,
  // The chat buttons
  dice: `<rect x="17" y="4" width="25" height="25" rx="6" transform="rotate(14 29 16)" fill="${P}"/><circle cx="25" cy="10" r="2.400" fill="${W}"/><circle cx="35" cy="22" r="2.400" fill="${W}"/><rect x="5" y="17" width="27" height="27" rx="7" fill="${B}"/><circle cx="12" cy="24" r="2.700" fill="${W}"/><circle cx="18.500" cy="30.500" r="2.700" fill="${W}"/><circle cx="25" cy="37" r="2.700" fill="${W}"/>`,
  star: `<path d="M24 4l5.900 12.300 13.500 1.800-9.800 9.400 2.400 13.400L24 34.400l-12 6.500 2.400-13.400-9.800-9.400 13.500-1.800Z" fill="${Y}" stroke="#f0a800" stroke-width="2.500" stroke-linejoin="round"/><circle cx="19" cy="23" r="1.800" fill="${I}"/><circle cx="29" cy="23" r="1.800" fill="${I}"/><path d="M20.500 28q3.500 3 7 0" stroke="${I}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  rose: `<path d="M24 26v19" stroke="${G}" stroke-width="4" stroke-linecap="round"/><path d="M24 36c-6 0-10-3-11-7 6 0 10 2 11 7ZM24 33c5 0 8-3 9-6-5 0-8 2-9 6Z" fill="${G}"/><path d="M12 10c0 10 5 17 12 17s12-7 12-17l-6 4-6-9-6 9Z" fill="${P}"/><path d="M18 14l6-9 6 9c-2 3-4 4-6 4s-4-1-6-4Z" fill="#ff6f9c"/>`,
  // The games
  bolt: `<path d="M27 3 9 27h13l-3 18 20-26H26Z" fill="${Y}" stroke="#f0a800" stroke-width="2.500" stroke-linejoin="round"/>`,
  bottle: `<g transform="rotate(-30 24 24)"><rect x="20" y="2" width="8" height="5" rx="1.500" fill="${P}"/><path d="M20 7h8v7c5 3 7 7 7 12v16a4 4 0 0 1-4 4H17a4 4 0 0 1-4-4V26c0-5 2-9 7-12Z" fill="${G}"/><rect x="13" y="26" width="22" height="11" fill="${Y}"/><path d="M18 31.500h12" stroke="${P}" stroke-width="2.500" stroke-linecap="round"/></g>`,
  palette: `<path d="M24 4C12 4 4 12 4 23s9 21 19 21c4 0 5-2 5-4 0-3-2-4-2-6s2-4 5-4h5c5 0 8-3 8-8C44 11 35 4 24 4Z" fill="${Y}"/><circle cx="14" cy="21" r="3.500" fill="${P}"/><circle cx="20" cy="12" r="3.500" fill="${B}"/><circle cx="30" cy="12" r="3.500" fill="${G}"/><circle cx="14" cy="32" r="3.500" fill="${W}"/>`,
  // Favs
  song: `<path d="M18 33V9l22-5v24" stroke="${B}" stroke-width="4.500" fill="none" stroke-linejoin="round"/><path d="M18 14l22-5" stroke="${B}" stroke-width="4.500"/><ellipse cx="12.500" cy="34" rx="7" ry="5.500" fill="${P}"/><ellipse cx="34.500" cy="29" rx="7" ry="5.500" fill="${P}"/>`,
  film: `<rect x="5" y="19" width="38" height="24" rx="4" fill="${B}"/><path d="M5 12l36-8 1.500 7-36 8Z" fill="${I}"/><path d="M12 10.400l5 6.400M21 8.400l5 6.400M30 6.400l5 6.400" stroke="${W}" stroke-width="3"/><path d="M20 26v10l9-5Z" fill="${Y}"/>`,
  food: `<path d="M24 44 6 10c11-6 25-6 36 0Z" fill="${Y}"/><path d="M6 10c11-6 25-6 36 0l-2.500 5c-10-5-21-5-31 0Z" fill="#e8a33c"/><circle cx="19" cy="20" r="3.500" fill="${P}"/><circle cx="29" cy="22" r="3.500" fill="${P}"/><circle cx="24" cy="32" r="3" fill="${P}"/>`,
  place: `<path d="M24 45s15-14 15-26a15 15 0 0 0-30 0c0 12 15 26 15 26Z" fill="${P}"/><circle cx="24" cy="19" r="6" fill="${W}"/>`,
  colour: `<path d="M24 4s14 15 14 25a14 14 0 0 1-28 0C10 19 24 4 24 4Z" fill="${B}"/><path d="M17 30a7 7 0 0 0 6 7" stroke="${L}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  show: `<path d="M18 5l6 7 6-7" stroke="${I}" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="4" y="12" width="40" height="29" rx="6" fill="${B}"/><rect x="9" y="17" width="25" height="19" rx="3" fill="${L}"/><circle cx="39" cy="21" r="2" fill="${Y}"/><circle cx="39" cy="28" r="2" fill="${P}"/>`,
  singer: `<path d="M30 25 14 41a3.500 3.500 0 0 1-5-5l16-16" fill="${I}"/><circle cx="32" cy="16" r="12" fill="${B}"/><path d="M24 8l16 16" stroke="${L}" stroke-width="2.500"/>${heart(26, 10, 0.55, P)}`,
  game: `<path d="M14 12h20c6 0 9 4 10 12l1 9c.500 5-5 8-9 4l-5-5H17l-5 5c-4 4-9.500 1-9-4l1-9c1-8 4-12 10-12Z" fill="${B}"/><path d="M14 18v10M9 23h10" stroke="${W}" stroke-width="3.500" stroke-linecap="round"/><circle cx="32" cy="20" r="2.800" fill="${Y}"/><circle cx="37" cy="26" r="2.800" fill="${P}"/>`,
  book: `<path d="M24 11c-5-4-12-5-19-4v31c7-1 14 0 19 4Z" fill="${B}"/><path d="M24 11c5-4 12-5 19-4v31c-7-1-14 0-19 4Z" fill="${P}"/><path d="M24 11v31" stroke="${W}" stroke-width="2"/>`,
  season: `<path d="M8 40C6 22 18 6 42 6c0 24-14 36-34 34Z" fill="#f08a24"/><path d="M8 40 30 18M18 30h10M23 25v-9" stroke="${Y}" stroke-width="3" stroke-linecap="round" fill="none"/>`,
  snack: `<circle cx="14" cy="13" r="6" fill="${Y}"/><circle cx="24" cy="9" r="6.500" fill="${Y}"/><circle cx="34" cy="13" r="6" fill="${Y}"/><path d="M8 16h32l-4 28H12Z" fill="${W}" stroke="${P}" stroke-width="2"/><path d="M16 16l1.500 28M24 16v28M32 16l-1.500 28" stroke="${P}" stroke-width="3.500"/>`,
  animal: `<ellipse cx="24" cy="33" rx="10" ry="9" fill="${B}"/><ellipse cx="10" cy="22" rx="4.500" ry="5.500" fill="${B}"/><ellipse cx="38" cy="22" rx="4.500" ry="5.500" fill="${B}"/><ellipse cx="18" cy="11" rx="4.500" ry="5.500" fill="${B}"/><ellipse cx="30" cy="11" rx="4.500" ry="5.500" fill="${B}"/>`,
  drink: `<path d="M10 14h28l-4 30H14Z" fill="${P}"/><path d="M12 22h24" stroke="${W}" stroke-width="3"/><path d="M27 14 31 3h6" stroke="${B}" stroke-width="3.500" fill="none" stroke-linecap="round"/><rect x="8" y="10" width="32" height="6" rx="3" fill="${B}"/>`,
  sport: `<circle cx="24" cy="24" r="19" fill="${W}" stroke="${I}" stroke-width="3"/><path d="M24 16l7.600 5.500-2.900 9h-9.400l-2.900-9Z" fill="${I}"/><path d="M24 16V6M31.600 21.500l9-3M28.700 30.500l5.500 8M19.300 30.500l-5.500 8M16.400 21.500l-9-3" stroke="${I}" stroke-width="2.500"/>`,
  memory: `<path d="M12 31a9 9 0 0 1-1-18 11 11 0 0 1 20-3 9 9 0 0 1 9 15 7 7 0 0 1-7 6Z" fill="${L}"/><circle cx="11" cy="38" r="3.500" fill="${L}"/><circle cx="5.500" cy="44" r="2" fill="${L}"/>${heart(15, 13, 0.65, P)}`,
  // When two people meet, and when they match
  cupid: `${heart(4, 8, 2, P)}<path d="M4 40 42 8" stroke="${Y}" stroke-width="3.500" stroke-linecap="round"/><path d="M42 8l-9 1 5 5Z" fill="${Y}"/><path d="M4 40l2-7M4 40l7-2" stroke="${Y}" stroke-width="3" stroke-linecap="round"/>`,
  hearts: `${heart(2, 12, 1.5, P)}${heart(18, 4, 1.4, "#ff8ab0")}`,
  sparkle: `<path d="M20 4c2 10 6 14 16 16-10 2-14 6-16 16-2-10-6-14-16-16 10-2 14-6 16-16Z" fill="${Y}"/><path d="M38 28c1 5 3 7 8 8-5 1-7 3-8 8-1-5-3-7-8-8 5-1 7-3 8-8Z" fill="${W}"/>`,
  friends: `${heart(2, 10, 1.4, Y)}${heart(18, 8, 1.4, W)}`,
};

// An <svg> for one icon, for code that builds the page.
export const icon = (name) => { const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("viewBox", "0 0 48 48"); svg.setAttribute("aria-hidden", "true"); svg.innerHTML = ICONS[name]; return svg; };
export const svg = (name) => `<svg viewBox="0 0 48 48" aria-hidden="true">${ICONS[name]}</svg>`;
