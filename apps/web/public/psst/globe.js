import { COUNTRIES } from "./countries.js";

// Rough coastlines as longitude,latitude pairs. Drawn by hand for this page: good enough for dots.
const LAND = `-168 66,-156 71,-130 70,-115 68,-95 69,-82 69,-87 64,-94 60,-92 57,-82 55,-80 51,-78 54,-78 58,-77 62,-70 61,-65 58,-56 52,-60 49,-66 50,-65 46,-60 46,-66 43,-70 43,-70 41,-75 39,-76 35,-81 31,-80 26,-82 28,-84 30,-90 29,-97 27,-97 22,-95 18,-91 19,-90 21,-87 21,-88 16,-83 15,-83 10,-79 9,-77 8,-83 8,-88 13,-95 16,-105 20,-106 23,-112 30,-114 31,-110 23,-115 30,-118 34,-124 40,-124 48,-130 54,-140 60,-150 60,-158 56,-165 55,-158 59,-166 62
-120 72,-105 73,-90 77,-75 83,-62 82,-80 74,-62 67,-66 62,-75 65,-90 71,-105 69,-118 70
-73 78,-60 82,-30 83,-20 78,-22 70,-40 65,-43 60,-50 62,-54 68,-58 75
-78 8,-72 12,-62 10,-52 5,-50 0,-44 -2,-35 -6,-39 -14,-41 -22,-48 -26,-54 -34,-57 -36,-62 -39,-65 -43,-68 -50,-69 -55,-74 -52,-75 -46,-73 -38,-71 -30,-70 -19,-76 -14,-81 -6,-80 0,-77 4
-17 15,-17 21,-10 29,-6 35,10 37,11 33,20 31,25 32,33 31,35 27,37 21,43 12,51 12,48 5,41 -2,39 -7,41 -15,35 -20,35 -24,32 -27,28 -33,20 -35,18 -32,14 -22,12 -16,14 -10,9 -1,10 4,5 6,-8 4,-13 8
44 -16,50 -12,50 -16,47 -25,44 -24
-9 37,-9 43,-2 43,-1 46,-5 48,2 51,8 54,8 57,11 57,10 54,20 54,24 58,30 60,22 60,22 64,25 66,17 61,19 60,16 56,13 55,11 59,6 58,5 62,14 68,25 71,40 67,33 66,40 64,45 67,60 69,68 68,73 72,80 73,105 78,113 74,130 71,140 73,160 70,180 69,178 63,163 60,162 55,157 51,156 57,163 62,155 59,142 59,136 54,141 53,140 48,132 43,128 40,129 35,126 35,125 39,121 40,118 38,122 37,119 35,122 31,120 26,115 22,108 21,106 18,109 13,105 9,101 13,100 9,104 2,101 3,98 9,98 16,94 17,91 22,87 21,80 15,80 11,77 8,73 17,72 21,67 25,57 26,50 30,48 30,51 25,56 26,59 22,54 17,44 13,39 21,35 28,34 31,36 36,28 37,27 40,35 42,41 41,38 45,33 46,29 44,28 41,23 40,23 37,21 38,19 42,13 46,13 43,18 40,16 38,12 42,8 44,3 43,0 39,-5 36
-5 50,1 51,0 54,-3 58,-6 57,-3 54,-5 52
-10 52,-6 52,-6 55,-9 54
-24 65,-20 63,-14 65,-17 66,-22 66
130 32,135 34,140 35,142 40,145 43,142 45,140 42,139 38,133 35
95 5,104 -2,106 -6,101 -3
105 -6,114 -7,114 -9,106 -8
109 1,114 5,117 7,119 5,116 -4,110 -3
119 -5,120 1,125 2,121 -1,123 -4,121 -5
131 -1,138 -2,147 -6,150 -10,143 -9,138 -8,133 -4
120 18,122 18,124 13,126 7,122 7,121 13
80 10,82 7,80 6
-85 23,-74 20,-68 18,-72 18,-78 20
173 -35,178 -38,175 -41,171 -46,167 -46,172 -41,174 -39
114 -22,122 -18,130 -12,136 -12,140 -17,142 -11,146 -19,153 -26,150 -37,140 -38,135 -34,129 -32,115 -35
145 -41,148 -41,147 -43`.split("\n").map((line) => line.split(",").map((pair) => pair.split(" ").map(Number)));

const RAD = Math.PI / 180;
const inside = (x, y, shape) => {
  let odd = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i, i += 1) {
    const [ax, ay] = shape[i]; const [bx, by] = shape[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) odd = !odd;
  }
  return odd;
};
const point = (lat, lon) => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
const place = (code) => (COUNTRIES[code] ? point(COUNTRIES[code][1], COUNTRIES[code][2]) : null);
// Where the land is takes a slow phone a while to work out, so that waits until a globe is wanted.
let dots;
const findLand = () => {
  if (dots) return;
  dots = [];
  const shapes = LAND.map((shape) => { const [xs, ys] = [0, 1].map((i) => shape.map((pair) => pair[i])); return { shape, west: Math.min(...xs), east: Math.max(...xs), south: Math.min(...ys), north: Math.max(...ys) }; });
  for (let lat = -82; lat <= 82; lat += 2.4) {
    const near = shapes.filter(({ south, north }) => lat >= south && lat <= north); const around = Math.round(150 * Math.cos(lat * RAD));
    for (let i = 0; i < around; i += 1) {
      const lon = (i + (Math.round(lat / 2.4) % 2 ? 0.5 : 0)) / around * 360 - 180;
      if (lat < -74 || near.some(({ shape, west, east }) => lon >= west && lon <= east && inside(lon, lat, shape))) dots.push(point(lat, lon));
    }
  }
};
const along = (a, b, t) => {
  const angle = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  if (angle < 0.001) return a;
  const [p, q] = [Math.sin((1 - t) * angle) / Math.sin(angle), Math.sin(t * angle) / Math.sin(angle)];
  return a.map((value, i) => value * p + b[i] * q);
};
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
const codes = Object.keys(COUNTRIES);
const anywhere = () => place(codes[Math.floor(Math.random() * codes.length)]);

export function makeGlobe(canvas) {
  const pen = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0; let home = null; let goal = null; let spot = null; let landed = 0;
  let leg = null; let trail = []; let look = [0, 0, 1]; let size = 0;

  const fly = (from, to, ms) => { leg = { from, to, ms, start: performance.now() }; };
  // With one country chosen the plane circles it; otherwise it hops around the world.
  const wander = (now) => {
    const from = leg ? leg.to : home;
    const to = goal ? (() => { const swing = Math.random() * 6.3; const p = goal.map((v, i) => v + 0.2 * [Math.cos(swing), Math.sin(swing), Math.sin(swing * 2)][i]); const n = Math.hypot(...p); return p.map((v) => v / n); })() : anywhere();
    const far = Math.acos(Math.max(-1, Math.min(1, from[0] * to[0] + from[1] * to[1] + from[2] * to[2])));
    leg = { from, to, ms: 1100 + far * 1300, start: now };
  };

  const draw = (now) => {
    const box = canvas.clientWidth; const scale = Math.min(2, devicePixelRatio || 1);
    if (box && size !== box * scale) { size = box * scale; canvas.width = canvas.height = size; }
    if (!size) return;
    const R = size * 0.42; const C = size / 2;
    let t = 1; let at = spot ?? home;
    if (leg) { t = Math.min(1, (now - leg.start) / leg.ms); at = along(leg.from, leg.to, ease(t)); }
    if (leg && t === 1 && !landed) { if (spot) landed = now; else wander(now); }

    // The camera drifts after the plane, and settles on the person once found.
    const pull = calm.matches ? 1 : spot ? 0.09 : 0.035;
    look = look.map((v, i) => v + (at[i] - v) * pull); const length = Math.hypot(...look) || 1; look = look.map((v) => v / length);
    const lon = Math.atan2(look[0], look[2]); const lat = Math.asin(Math.max(-0.75, Math.min(0.75, look[1])));
    const [sl, cl, sp, cp] = [Math.sin(lon), Math.cos(lon), Math.sin(lat), Math.cos(lat)];
    const turn = ([x, y, z], up = 1) => { const a = x * cl - z * sl; const b = x * sl + z * cl; return [C + a * R * up, C - (y * cp - b * sp) * R * up, y * sp + b * cp]; };

    pen.clearRect(0, 0, size, size);
    const air = pen.createRadialGradient(C, C, R * 0.98, C, C, R * 1.17);
    air.addColorStop(0, "#a9c0ff8c"); air.addColorStop(0.35, "#8ea8ff3d"); air.addColorStop(1, "#8ea8ff00");
    pen.fillStyle = air; pen.beginPath(); pen.arc(C, C, R * 1.17, 0, 7); pen.fill();
    const sea = pen.createRadialGradient(C - R * 0.3, C - R * 0.5, R * 0.1, C, C, R);
    sea.addColorStop(0, "#2d48d6"); sea.addColorStop(1, "#182a96");
    pen.fillStyle = sea; pen.beginPath(); pen.arc(C, C, R, 0, 7); pen.fill();
    // Painting them one by one is faster than joining them into one big shape.
    const radius = size * 0.0042; pen.fillStyle = "#fffefb";
    for (const [dx, dy, dz] of dots) {
      const b = dx * sl + dz * cl; const depth = dy * sp + b * cp;
      if (depth < 0.02) continue;
      pen.globalAlpha = 0.3 + depth * 0.7; pen.beginPath();
      pen.arc(C + (dx * cl - dz * sl) * R, C - (dy * cp - b * sp) * R, radius * (0.55 + depth * 0.6), 0, 7); pen.fill();
    }
    pen.globalAlpha = 1;

    const pin = (where, colour, rings) => {
      const [x, y, depth] = turn(where);
      if (depth < 0) return;
      if (rings && !calm.matches) for (const lag of [0, 0.5]) {
        const grow = ((now / 1300) + lag) % 1;
        pen.globalAlpha = 1 - grow; pen.strokeStyle = colour; pen.lineWidth = size * 0.006;
        pen.beginPath(); pen.arc(x, y, size * (0.015 + grow * 0.075), 0, 7); pen.stroke();
      }
      pen.globalAlpha = 1; pen.fillStyle = colour; pen.strokeStyle = "#151a45"; pen.lineWidth = size * 0.005;
      pen.beginPath(); pen.arc(x, y, size * 0.015, 0, 7); pen.fill(); pen.stroke();
    };
    pin(home, "#ff9fc0", false);
    if (goal && !spot) pin(goal, "#ffd83b", true);
    if (landed) {
      // Touchdown: a flash, and waves running out over the sea.
      const [x, y, depth] = turn(spot); const age = now - landed;
      if (depth > 0 && age < 1500 && !calm.matches) {
        if (age < 420) { pen.globalAlpha = 1 - age / 420; pen.fillStyle = "#fff6c9"; pen.beginPath(); pen.arc(x, y, size * (0.02 + age / 420 * 0.1), 0, 7); pen.fill(); }
        for (const [lag, colour] of [[0, "#ffd83b"], [160, "#ff9fc0"], [320, "#fffefb"]]) {
          const grow = (age - lag) / 1100; if (grow <= 0 || grow >= 1) continue;
          pen.globalAlpha = 1 - grow; pen.strokeStyle = colour; pen.lineWidth = size * 0.014 * (1 - grow);
          pen.beginPath(); pen.arc(x, y, size * (0.02 + (1 - (1 - grow) ** 3) * 0.3), 0, 7); pen.stroke();
        }
      }
      pin(spot, "#ffd83b", true);
    }
    if (landed || calm.matches) return;

    const height = 1.04 + Math.sin(Math.PI * t) * 0.13;
    trail.push([at, height]); if (trail.length > 90) trail.shift();
    pen.strokeStyle = "#ffd83b"; pen.lineWidth = size * 0.007; pen.lineCap = "round";
    for (let i = 4; i < trail.length; i += 8) {
      const [a, b] = [turn(...trail[i - 4]), turn(...trail[i])];
      if (a[2] < -0.1 || b[2] < -0.1) continue;
      pen.globalAlpha = i / trail.length; pen.beginPath(); pen.moveTo(a[0], a[1]); pen.lineTo(b[0], b[1]); pen.stroke();
    }
    pen.globalAlpha = 1;
    const [x, y, depth] = turn(at, height); const ahead = turn(along(leg.from, leg.to, Math.min(1, ease(t) + 0.02)), height);
    if (depth < -0.25) return;
    const dx = ahead[0] - x; const dy = ahead[1] - y;
    if (Math.hypot(dx, dy) > 0.2) leg.heading = Math.atan2(dy, dx);
    pen.save(); pen.translate(x, y); pen.rotate(leg.heading ?? 0);
    if (Math.cos(leg.heading ?? 0) < 0) pen.scale(1, -1);
    const unit = size * 0.00105 * (0.8 + depth * 0.35); pen.scale(unit, unit); pen.rotate(0.28); pen.translate(-62, -38);
    for (const [colour, path] of [["#aab4e0", "M46 50 106 4 40 76Z"], ["#d8def5", "M46 50 106 4 64 72Z"], ["#fffefb", "M4 34 106 4 46 50Z"]]) { pen.fillStyle = colour; pen.fill(new Path2D(path)); }
    pen.restore();
  };
  const loop = (now) => { draw(now); frame = requestAnimationFrame(loop); };

  // Usually ready long before anyone presses the button.
  if (window.requestIdleCallback) setTimeout(() => requestIdleCallback(findLand), 2500);

  return {
    start(from, to) {
      findLand(); cancelAnimationFrame(frame);
      home = place(from) ?? [0, 0, 1]; goal = place(to); spot = null; landed = 0; trail = []; leg = null; look = home;
      if (calm.matches) look = goal ?? home; else wander(performance.now());
      frame = requestAnimationFrame(loop);
    },
    /** Flies to where the person really is. Resolves on touchdown, at once in a tab nobody is looking at. */
    found(code) {
      spot = place(code) ?? home;
      const now = performance.now(); const t = leg ? Math.min(1, (now - leg.start) / leg.ms) : 1; const ms = calm.matches ? 1 : 1400;
      fly(leg ? along(leg.from, leg.to, ease(t)) : home, spot, ms);
      return new Promise((resolve) => { setTimeout(resolve, document.hidden ? 0 : ms); });
    },
    stop() { cancelAnimationFrame(frame); frame = 0; },
  };
}
