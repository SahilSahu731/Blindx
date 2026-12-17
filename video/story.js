// What happens when. Times are seconds in the finished video; `cut` times are seconds in the recording.
const hash = (text) => [...text].reduce((sum, char) => (sum * 31 + char.codePointAt(0)) >>> 0, 7);
const HER = hash("Dreamy Panda") % 1e9, HIM = hash("Lucky Puffin") % 1e9;

export const build = (log, tall) => {
  const t0 = log.marks.find(([name]) => name === "home")[1];
  // [video second, recording second, speed]
  const rec = (name) => (log.marks.find(([one]) => one === name)[1] - t0) / log.K; // when it happened in the recording
  const cut = [[6.3, 0.75], [14 - (rec("met") - rec("go") + 0.86), rec("go") - 0.86], [16.85, rec("talk") - 0.54, 1.15], [24.5, rec("round0") - 0.6], [27.2, rec("round1") - 0.3], [29.4, rec("score") - 0.46], [31.2, rec("draw") - 0.57, 1.13], [36.6, rec("rose") - 0.2], [40.4, rec("smooth") - 0.04], [44.9, rec("reveal") + 2.1 - 5.1], [53.4, rec("seen") + 0.8]];
  const clips = cut.map(([at, from, rate]) => ({ at, from: t0 + from * log.K, rate }));
  // When something from the recording happens in the video, if it is in there at all.
  const when = (stamp) => { const s = (stamp - t0) / log.K; for (const [i, [at, from, rate = 1]] of cut.entries()) { const t = at + (s - from) / rate; if (s >= from && t < (cut[i + 1]?.[0] ?? 57)) return t; } return null; };
  const mark = (name) => when(log.marks.find(([one]) => one === name)[1]);

  const C = tall ? { x: 60, y: 150, w: 960 } : { x: 120, y: 360, w: 900, size: 122 }; // beside one phone
  const D = tall ? { x: 50, y: 235, w: 980 } : { x: 90, y: 360, w: 690, size: 104 }; // beside two
  const mid = tall ? { x: 60, y: 520, w: 960, align: "center", size: 124 } : { x: 160, y: 170, w: 1600, align: "center", size: 140 };
  const captions = [
    { ...mid, at: 0.15, end: 3.95, cut: true, lines: tall ? ["What if you", "met someone"] : ["What if you met someone"], beat: 0.16 },
    { ...mid, y: mid.y + (tall ? 280 : 165), at: 2, end: 3.95, cut: true, lines: ["without [seeing_them?]"], beat: 0.18, size: tall ? 98 : mid.size },
    { ...mid, y: tall ? 1010 : 640, at: 4.75, end: 6.35, lines: ["Blind dates with strangers."], size: tall ? 72 : 76, beat: 0.09 },
    { ...C, at: 6.8, end: 9.75, lines: ["Say who you'd", "like to [meet.]"], small: "No account. No name. No photo." },
    { ...C, at: 10, end: 13.6, lines: ["Fly to a", "[stranger.]"], small: "Near you, or anywhere in the world." },
    { ...C, at: 14, end: 16.5, lines: ["It's a [date!]"], size: tall ? 120 : 136 },
    { ...D, at: 17.1, end: 24.35, lines: tall ? ["Just talk. [No_faces.]"] : ["Just talk.", "[No_faces.]"], small: "They see a made-up name and your country. That's all." },
    { ...D, at: 24.7, end: 31.05, lines: tall ? ["Play something [silly.]"] : ["Play", "something", "[silly.]"], small: "Pick in secret. See if you think alike." },
    { ...D, at: 31.4, end: 36.45, lines: tall ? ["Draw [together,] live."] : ["Draw", "[together,]", "live."], small: "One colour each." },
    { ...D, at: 36.9, end: 41.6, lines: tall ? ["Throw a [rose.]"] : ["Throw", "a [rose.]"] },
    { ...D, at: 42.1, end: 44.75, lines: tall ? ["Get a [kiss] back."] : ["Get a [kiss]", "back."] },
    { ...D, at: 45.2, end: 49.6, lines: tall ? ["Both press [Match…]"] : ["Both press", "[Match…]"], small: "If only you press it, they never know." },
    { ...D, at: 50, end: 53.2, lines: tall ? ["and the blindfolds", "come [off!]"] : ["and the", "blindfolds", "come [off!]"], size: 104 },
    { ...D, at: 53.7, end: 56.98, cut: true, lines: tall ? ["Not a [potato.]"] : ["Not a", "[potato.]"] },
    { ...mid, y: tall ? 560 : 300, at: 57.7, end: 99, lines: ["Go on a [blind_date.]"], size: tall ? 100 : 124, small: "Free. No account. 18 and over." },
  ];

  const one = tall ? [540, 1190, 1.62, 0] : [1390, 548, 1.18, 2]; // one phone
  const near = tall ? [540, 1165, 1.76, 0] : [1400, 400, 1.55, 0]; // close to the two people on the globe
  const two = (y, scale) => (tall ? [[280, 1150, 1.24, 0], [800, 1150, 1.24, 0]] : [[1075, y, scale, 0], [1630, y, scale, 0]]);
  const chat = two(475, 1.32), top = two(615, 1.32), whole = two(540, 1.2), love = tall ? [[280, 1150, 1.28, 0], [800, 1150, 1.28, 0]] : two(528, 1.25);
  const below = (p) => [p[0], tall ? 2900 : 1900, p[2], 8];
  const phones = tall ? {
    // One big phone, so the chat can be read. The second one comes in for the kiss and the match.
    her: [[0, ...below(one)], [6.35, ...one, 0.95], [12.9, ...near, 1.1], [16.35, ...one, 0.85], [41.75, -800, 1190, 1.62, -8, 0.7], [44.65, ...chat[0], 0.8], [47.75, ...one, 0.9]],
    him: [[0, 1900, 1190, 1.62, 8], [41.75, ...one, 0.7], [44.65, ...chat[1], 0.8], [47.75, 1700, 1190, 1.4, 8, 0.9]],
  } : {
    her: [[0, ...below(one)], [6.35, ...one, 0.95], [12.9, ...near, 1.1], [16.35, ...chat[0], 0.85], [24.2, ...top[0], 0.8], [36.4, ...whole[0], 0.7], [44.6, ...whole[0], 0.6], [49.4, ...love[0], 0.7], [53.2, ...whole[0], 0.5]],
    him: [[0, tall ? 1600 : 2500, chat[1][1], chat[1][2], 12], [16.45, ...chat[1], 0.95], [24.25, ...top[1], 0.8], [36.45, ...whole[1], 0.7], [49.4, ...love[1], 0.7], [53.2, ...whole[1], 0.5]],
  };

  const pair = (at, end, size, gap, base, unfold) => [{ seed: HER, at, way: -1, x: -gap }, { seed: HIM, at: at + 0.12, way: 1, x: gap }].map((c) => ({ ...c, end, size, unfold, lean: c.x < 0 ? 4 : -4, x: (tall ? 540 : 960) + c.x, y: base }));
  const cast = tall
    ? [...pair(1.1, 4.05, 520, 235, 1920 - 690), ...pair(57.1, 99, 520, 235, 1920 - 690, 58.9)]
    : [...pair(1.1, 4.05, 440, 235, 1080 - 560), ...pair(57.1, 99, 400, 215, 1080 - 500, 58.9)];
  const logos = [{ at: 4.05, end: 6.35, size: tall ? 250 : 270, x: tall ? 540 : 960, y: tall ? 840 : 450 }, { at: 57.15, end: 99, size: tall ? 170 : 130, x: tall ? 540 : 960, y: tall ? 400 : 180 }];
  const centre = tall ? 540 : 960;
  const bits = [
    { at: 4.1, x: centre, y: tall ? 840 : 450, icons: ["💛", "✨", "💘", "🌹", "💬", "✈️"], many: 26, reach: tall ? 640 : 820, size: 62, lasts: 2 },
    { at: 14, x: tall ? 540 : 1400, y: tall ? 1150 : 560, icons: ["💖", "✨", "💘", "💛"], many: 16, reach: 700, size: 52, lasts: 1.7 },
    { at: 50, x: tall ? 540 : 1352, y: tall ? 1250 : 600, icons: ["💖", "✨", "💞", "💛", "🌸"], many: 34, reach: tall ? 800 : 950, size: 62, lasts: 2.1 },
    { at: 59, x: centre, y: tall ? 1300 : 620, icons: ["💖", "✨", "💛", "🌹", "💘"], many: 34, reach: tall ? 800 : 1000, size: 62, lasts: 2.4 },
  ];

  const sounds = [];
  for (const [name, stamp] of log.marks) { const t = when(stamp); if (t === null) continue; if (name.startsWith("key")) sounds.push([t, "key"]); if (name.startsWith("tap")) sounds.push([t + 0.13, "tap"]); if (name.startsWith("say")) sounds.push([t, name.endsWith("him") ? "pop1" : "pop2"]); }
  sounds.push([mark("same0"), "yes"], [mark("same1"), "yes"], [mark("score"), "win"], [mark("drawn") + 0.1, "yes"], [mark("reveal"), "yes"], [mark("thrown"), "whoosh"], [mark("thrown") + 0.72, "land"], [mark("kissed"), "whoosh"], [mark("kissed") + 0.72, "kiss"], [11.9, "fly"], [14, "win"], [50, "off"], [50.02, "win"], [59, "off"], [3.45, "cloth"], [56.4, "cloth"], [6.35, "whoosh"], [16.4, "whoosh"], [24.2, "whoosh"], [36.4, "whoosh"], [24.5, "pop1"], [29.4, "pop1"], [31.2, "pop1"]);
  // What she says, and when. voice.py turns these into voice.wav.
  const voice = [
    [0.5, "What if you met someone... without seeing them?"], [4.15, "BlindX. Blind dates with strangers."], [7, "Say who you would like to meet. No name, no photo."],
    [10.2, "Then fly to a stranger, near you, or anywhere in the world."], [14.1, "It's a date!"], [17.3, "Just talk. They only see a made-up name, and your country."],
    [24.8, "Play something silly. Pick in secret, and see if you think alike."], [31.6, "Draw together, live."], [37, "Throw a rose..."], [42.2, "and get a kiss back."],
    [45.4, "If you both press Match..."], [47.6, "If only you do, they'll never know."], [50.1, "the blindfolds come off!"], [53.8, "Not a potato."], [57.8, "BlindX. Go on a blind date. It's free."],
  ];
  return { length: 62, voice, clips, captions, phones, cast, logos, bits, gone: 56.98, cloths: [3.5, 56.45], flashes: [50], bumps: [24.5, 29.4, 31.2], glow: [[13.9, 16], [49.9, 53], [58.9, 63]], sounds };
};
