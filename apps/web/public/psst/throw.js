// Throwing things at each other.

/** What can be thrown: its picture, its name, what it does when it lands, and the bits it leaves. The server only takes these. */
export const THINGS = {
  rose: ["🌹", "Rose", "petals", ["🌹", "🌸", "❤️"]],
  kiss: ["💋", "Kiss", "kisses", ["💋", "💕", "💖"]],
  teddy: ["🧸", "Teddy", "bounce", ["💛", "✨", "🧸"]],
  coffee: ["☕", "Coffee", "bounce", ["🤎", "✨", "☕"]],
  pizza: ["🍕", "Pizza", "stick", ["🍕", "🧀", "🍅"]],
  feather: ["🪶", "Feather", "bounce", ["🪶", "🪶", "☁️"]],
  water: ["🎈", "Water balloon", "splash", ["💧", "💦", "💧"]],
  tomato: ["🍅", "Tomato", "splat", ["🍅", "💥", "🍅"]],
};

// A tab in the background never finishes its animations, so a timer clears up too.
const bit = (text, name) => { const one = document.createElement("i"); one.className = name; one.ariaHidden = "true"; one.textContent = text; document.body.append(one); setTimeout(() => one.remove(), 5000); return one; };
const middle = (element) => { const { left, top, width, height } = element.getBoundingClientRect(); return [left + width / 2, top + height / 2]; };

// Petals drift down over the whole screen.
const petals = () => {
  for (let i = 0; i < 34; i += 1) {
    const one = bit("", "petal"); const x = Math.random() * innerWidth; const sway = 30 + Math.random() * 70; const size = 0.7 + Math.random() * 0.8; const turn = Math.random() * 360;
    one.style.backgroundColor = ["#e5284f", "#ff5c83", "#ff8fb3", "#c9173f"][i % 4];
    one.animate([
      { transform: `translate(${x}px,-30px) rotate(${turn}deg) scale(${size})`, opacity: 1 },
      { transform: `translate(${x + sway}px,${innerHeight * 0.35}px) rotate(${turn + 140}deg) scale(${size})`, offset: 0.35 },
      { transform: `translate(${x - sway * 0.6}px,${innerHeight * 0.7}px) rotate(${turn + 260}deg) scale(${size})`, opacity: 1, offset: 0.72 },
      { transform: `translate(${x + sway * 0.4}px,${innerHeight + 30}px) rotate(${turn + 400}deg) scale(${size})`, opacity: 0.5 },
    ], { duration: 2400 + Math.random() * 1500, delay: Math.random() * 700, easing: "linear", fill: "both" }).onfinish = () => one.remove();
  }
};
// One kiss turns into lipstick marks all around it.
const kisses = (x, y) => [[-105, -70, -22], [100, -50, 18], [-80, 85, 12], [92, 92, -14], [0, -135, 6]].forEach(([dx, dy, turn], i) => {
  const one = bit("💋", "thrown"); const at = `translate(${x + dx}px,${y + dy}px) rotate(${turn}deg)`;
  one.animate([{ transform: `${at} scale(2)`, opacity: 0 }, { transform: `${at} scale(.9)`, opacity: 1, offset: 0.12 }, { transform: `${at} scale(1)`, opacity: 1, offset: 0.7 }, { transform: `${at} scale(1)`, opacity: 0 }], { duration: 1700, delay: 130 + i * 130, fill: "both", easing: "ease-out" }).onfinish = () => one.remove();
});

/** It leaves your hand and gets smaller on its way to them. */
export const throwAt = (thing, from, face, burst) => {
  const [picture, , , bits] = THINGS[thing]; const [x, y] = middle(from); const [toX, toY] = middle(face); const one = bit(picture, "thrown");
  one.animate([
    { transform: `translate(${x}px,${y}px) scale(.5)` },
    { transform: `translate(${(x + toX) / 2}px,${Math.max(y, toY) + 190}px) scale(1.15) rotate(200deg)`, offset: 0.45, easing: "ease-in" },
    { transform: `translate(${toX}px,${toY}px) scale(.3) rotate(540deg)` },
  ], { duration: 620, easing: "ease-out" }).onfinish = () => {
    one.remove(); burst(toX, toY, bits, 7, 70);
    face.animate([{ rotate: "0deg" }, { rotate: "-18deg", scale: 1.15 }, { rotate: "14deg" }, { rotate: "0deg" }], { duration: 420, easing: "ease-out" });
  };
};

/** It comes out of the distance at your screen and hits it. */
export const catchIt = (thing, screen, burst) => {
  const [picture, , hit, bits] = THINGS[thing]; const one = bit(picture, "thrown big");
  const x = innerWidth * (0.3 + Math.random() * 0.4); const y = innerHeight * (0.34 + Math.random() * 0.2); const side = Math.random() < 0.5 ? -1 : 1;
  const at = `translate(${x}px,${y}px)`;
  one.animate([
    { transform: `translate(${x + side * innerWidth * 0.35}px,${y - 60}px) scale(.08)`, opacity: 0 }, { opacity: 1, offset: 0.2 },
    { transform: `translate(${x + side * innerWidth * 0.16}px,${y - 190}px) scale(.5) rotate(${side * 260}deg)`, offset: 0.55, easing: "ease-in" },
    { transform: `${at} scale(1.25) rotate(${side * 360}deg)`, opacity: 1 },
  ], { duration: 720, easing: "ease-out", fill: "forwards" }).onfinish = () => {
    burst(x, y, bits, hit === "splash" ? 22 : 14, hit === "splash" ? 230 : 170);
    screen.animate([{ translate: "0 0" }, { translate: `${side * 7}px 4px` }, { translate: `${side * -6}px -2px` }, { translate: "0 0" }], { duration: 260 });
    navigator.vibrate?.(35);
    if (hit === "splash") { one.remove(); return; }
    if (hit === "petals") petals(); if (hit === "kisses") kisses(x, y);
    if (hit === "splat") { one.textContent = ""; one.classList.add("splat"); }
    const end = hit === "bounce" || hit === "petals"
      ? one.animate([{ transform: `${at} scale(1.25)` }, { transform: `translate(${x - side * 40}px,${y - 70}px) scale(1) rotate(${side * -60}deg)`, easing: "ease-in" }, { transform: `translate(${x - side * 130}px,${innerHeight + 90}px) scale(.9) rotate(${side * -260}deg)` }], { duration: 900, easing: "ease-out", fill: "forwards" })
      : one.animate([{ transform: `${at} scale(.5)` }, { transform: `${at} scale(1.5)`, offset: 0.1 }, { transform: `${at} scale(1.35)`, opacity: 1, offset: 0.55 }, { transform: `translate(${x}px,${y + (hit === "splat" ? 150 : 24)}px) scale(1.3,1.45)`, opacity: 0 }], { duration: 2000, easing: "ease-in", fill: "forwards" });
    end.onfinish = () => one.remove();
  };
};
