// Who meets whom. Both people have to fit what the other asked for. Nobody is ever given someone
// they didn't ask for: when there is no one, the page offers changes and the person decides.
const SECOND = 1000;
const HOUR = 60 * 60 * SECOND;

const wants = (a, b) => a.mode === b.mode && (a.want === "any" || a.want === b.me) && (a.to === "any" || a.to === b.from);
export const fit = (a, b) => wants(a, b) && wants(b, a);

const avoids = (a, b, now) => (a.avoid.get(b) || 0) > now;
const free = (person, one, now) => one !== person && one.waiting && one.socket && !avoids(person, one, now) && !avoids(one, person, now);

/** The best of the people who fit, or undefined. */
export const choose = (person, all, now = Date.now()) => {
  const score = (one) => {
    // Whoever has waited longest goes first.
    let points = now - one.since;
    // Someone who asked for something particular fits fewer people, so they get a chance others don't need.
    if (one.seek.want !== "any") points += 20 * SECOND;
    if (one.seek.to !== "any") points += 20 * SECOND;
    // A new face beats one from the last hour, and another network beats the same one, unless that's all there is.
    if (now - (person.met.get(one) ?? -Infinity) < HOUR) points -= HOUR;
    if (one.mark === person.mark) points -= 2 * HOUR;
    return points;
  };
  // One pass and nothing copied, because thousands can be waiting.
  let best; let most = -Infinity;
  for (const one of all) {
    if (!fit(person.seek, one.seek) || !free(person, one, now)) continue;
    const points = score(one);
    if (points > most) { most = points; best = one; }
  }
  return best;
};

/** Which single changes would find someone who is waiting right now. Only yes or no, never who or how many. */
export const ideas = (person, all, now = Date.now()) => {
  const others = [...all].filter((one) => free(person, one, now)); const { seek } = person;
  const helps = (change) => others.some((one) => fit({ ...seek, ...change }, one.seek));
  return {
    want: seek.want !== "any" && helps({ want: "any" }),
    to: seek.to !== "any" && helps({ to: "any" }),
    mode: helps({ mode: seek.mode === "date" ? "friend" : "date" }),
  };
};
