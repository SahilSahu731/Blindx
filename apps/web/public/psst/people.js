// Cartoon strangers, put together from parts. The same seed always gives the same person.
const INK = "#151a45";
const SKIN = [["#ffdcc2", "#f0b596"], ["#f3c19b", "#dd9a70"], ["#d99a6c", "#bd7a4c"], ["#b0713f", "#91562b"], ["#83502e", "#673a1d"], ["#5c3722", "#432513"]];
const HAIR = ["#1d1a2b", "#1d1a2b", "#33211a", "#5b3420", "#8a4b25", "#d98a3d", "#f2cf78", "#e2574c", "#b9b6c9"];
const TOPS = ["#ff9fc0", "#ffd83b", "#8fe0a8", "#ff8f6b", "#a9e3ff", "#c9b5ff", "#fffefb", "#ff6f7d", "#49c7b8", "#ffb84d"];
const BANDS = ["#ffd83b", "#fffefb", "#ff6f9f", "#8fe0a8", "#a9e3ff", "#ff8f6b"];

const circles = (list) => list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("");
const CROP = '<path d="M53 100C46 52 74 36 104 38c38 2 50 30 43 62-3-18-14-28-30-32-20 6-46 4-56 8-5 6-7 14-8 24Z"/>';
// Each style is [behind the head, in front of it].
const STYLES = [
  ["", CROP],
  ['<path d="M46 100C38 38 162 38 154 100l8 88c-22 14-102 14-124 0Z"/>', '<path d="M53 100C50 56 82 42 104 44c32 0 46 26 43 56-14-8-26-20-34-36-12 18-38 30-60 36Z"/>'],
  ['<circle cx="100" cy="82" r="68"/>', '<path d="M54 98c4-34 88-34 92 0-16-20-76-20-92 0Z"/>'],
  ['<circle cx="100" cy="26" r="21"/>', '<path d="M54 98C50 54 78 40 100 40s50 14 46 58c-8-22-26-30-46-30s-38 8-46 30Z"/>'],
  [circles([[56, 88, 24], [52, 120, 22], [60, 146, 18], [144, 88, 24], [148, 120, 22], [140, 146, 18], [70, 60, 25], [100, 48, 27], [130, 60, 25]]), circles([[66, 72, 14], [84, 62, 16], [105, 59, 16], [125, 64, 15], [138, 78, 11]])],
  ["", ""],
  ['<path d="M100 36C50 36 40 82 44 120c2 34-8 56-18 78h148c-10-22-20-44-18-78 4-38-6-84-56-84Z"/>', '<path fill-rule="evenodd" d="M100 44c-40 0-52 32-50 66 2 36 22 58 50 58s48-22 50-58c2-34-10-66-50-66Zm0 24c26 0 36 18 36 42s-14 44-36 44-36-20-36-44 10-42 36-42Z"/>'],
  ["", '<path d="M50 92C36 40 82 22 106 24c44 2 58 36 44 68-20-22-80-22-100 0Z"/><path d="M56 74C76 50 110 36 136 40M52 88C84 60 126 54 150 72" fill="none" stroke="#151a45" stroke-opacity=".22" stroke-width="5" stroke-linecap="round"/>'],
  ["", '<path d="M52 82C48 28 152 28 148 82Z"/><circle cx="100" cy="30" r="13"/><rect x="46" y="72" width="108" height="20" rx="10"/><path d="M66 74v16M84 74v16M102 74v16M120 74v16M136 74v16" stroke="#151a45" stroke-opacity=".18" stroke-width="4"/>'],
  ["", '<path d="M52 104C40 58 68 30 110 34c40 2 50 36 40 68-4-14-8-28-22-36-22 14-54 8-66 16-6 6-8 12-10 22Z"/>'],
  [`${circles([[50, 118, 15], [47, 142, 14], [46, 165, 13], [47, 186, 11], [150, 118, 15], [153, 142, 14], [154, 165, 13], [153, 186, 11]])}<path d="M46 106C40 40 160 40 154 106Z"/>`, '<path d="M54 100C50 56 80 42 100 42c0 18-20 44-46 58ZM146 100c4-44-26-58-46-58 0 18 20 44 46 58Z"/>'],
  ['<path d="M44 104C36 36 164 36 156 104l2 42c-10 8-106 8-116 0Z"/>', '<path d="M52 96C46 54 80 40 100 40s54 14 48 56c-30-8-66-8-96 0Z"/>'],
];
const MOUTHS = [
  `<path d="M84 134q16 15 32 0" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`,
  `<path d="M82 132h36q-3 19-18 19t-18-19Z" fill="${INK}"/><path d="M86 133h28l-1 5H87Z" fill="#fff"/>`,
  `<ellipse cx="100" cy="138" rx="6" ry="7.5" fill="${INK}"/>`,
  `<path d="M88 138q13 5 25-5" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`,
];

/** The picture of one person as SVG. Blindfolded, with eyes waiting underneath. */
export function person(seed, look) {
  // Stir the seed first, or neighbouring numbers give near twins.
  let s = ((Math.imul(seed ^ (seed >>> 15), 2246822519) >>> 0) % 2147483646) + 1;
  const next = () => (s = (s * 48271) % 2147483647) / 2147483647;
  next(); next();
  const pick = (list) => list[Math.floor(next() * list.length)];
  const [skin, shade] = pick(SKIN); const style = look ?? Math.floor(next() * STYLES.length); const [behind, front] = STYLES[style];
  const top = pick(TOPS); const cloth = [6, 7, 8].includes(style);
  const hair = cloth ? pick(TOPS.filter((colour) => colour !== top)) : pick(HAIR);
  const band = pick(BANDS.filter((colour) => colour !== top && colour !== hair)); const mouth = pick(MOUTHS); const pattern = Math.floor(next() * 5);
  const beard = (style === 5 || style === 7 || [0, 8, 9].includes(style) && next() > 0.6);
  const beardColour = cloth || style === 5 ? "#1d1a2b" : hair;
  const ring = !beard && style !== 6 && next() > 0.5;
  const id = `p${seed}-${Math.floor(Math.random() * 1e9)}`;
  return `<svg viewBox="0 0 200 270" aria-hidden="true"><g fill="${hair}">${behind}</g>
<path d="M78 140h44v42q-22 18-44 0Z" fill="${shade}"/>
<clipPath id="${id}"><path d="M4 460V270c0-66 34-90 72-94 8 14 40 14 48 0 38 4 72 28 72 94v190Z"/></clipPath>
<g clip-path="url(#${id})"><rect width="200" height="300" y="165" fill="${top}"/>${[
    "", `<path d="M0 200h200M0 224h200M0 248h200" stroke="${INK}" stroke-opacity=".8" stroke-width="7"/>`,
    `<g fill="#fff" fill-opacity=".75">${circles([[40, 215, 6], [70, 235, 6], [100, 212, 6], [130, 235, 6], [160, 215, 6], [40, 256, 6], [100, 256, 6], [160, 256, 6]])}</g>`,
    `<path d="M74 172 100 206l26-34v-10H74Z" fill="${skin}"/><path d="M72 172 100 208l28-36" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="7"/>`,
    `<path d="M58 170v100M142 170v100" stroke="${INK}" stroke-width="15"/><path d="M50 222h100v240H50Z" fill="${INK}"/>`,
  ][pattern]}</g>
<circle cx="54" cy="108" r="11" fill="${skin}"/><circle cx="146" cy="108" r="11" fill="${skin}"/>${ring ? `<circle cx="53" cy="124" r="6" fill="none" stroke="#ffd83b" stroke-width="3.5"/><circle cx="147" cy="124" r="6" fill="none" stroke="#ffd83b" stroke-width="3.5"/>` : ""}
<path d="M54 96c0-62 92-62 92 0 0 40-20 64-46 64S54 136 54 96Z" fill="${skin}"/>
${beard ? `<path d="M54 112c2 40 20 56 46 56s44-16 46-56c-8 14-18 14-28 14q-18-8-36 0c-10 0-20 0-28-14Z" fill="${beardColour}"/><path d="M84 128h32q-2 18-16 18t-16-18Z" fill="${INK}"/><path d="M87 129h26l-1 5H88Z" fill="#fff"/>` : `<g fill="#ff6f7d" fill-opacity=".3"><circle cx="71" cy="126" r="9"/><circle cx="129" cy="126" r="9"/></g>${mouth}`}
<path d="M101 108q7 11-3 13" fill="none" stroke="${shade}" stroke-width="4.5" stroke-linecap="round"/>
<g class="eyes" fill="${INK}"><ellipse cx="82" cy="103" rx="5" ry="6.5"/><ellipse cx="118" cy="103" rx="5" ry="6.5"/><circle cx="84" cy="100.5" r="1.8" fill="#fff"/><circle cx="120" cy="100.5" r="1.8" fill="#fff"/></g>
<g fill="${hair}">${front}</g>
<g class="fold"><path d="M142 98l34-14-7 17 13 13-38-4Z" fill="${band}"/><path d="M142 98l34-14-7 17 13 13-38-4Z" fill="${INK}" fill-opacity=".16"/><path d="M49 88q51-9 102 0v27q-51-8-102 0Z" fill="${band}"/><path d="M58 98q42-7 84 0M66 108q34-5 60-1" fill="none" stroke="${INK}" stroke-opacity=".2" stroke-width="3" stroke-linecap="round"/></g></svg>`;
}

/** Only the head, for small round pictures. */
export const face = (seed) => person(seed).replace('viewBox="0 0 200 270"', 'viewBox="16 12 168 168"');
