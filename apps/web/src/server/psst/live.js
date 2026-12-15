import crypto from "node:crypto";

import { ipKeyGenerator } from "express-rate-limit";
import { z } from "zod";

import { COUNTRIES } from "../../../public/psst/countries.js";
import { QUESTIONS } from "../../../public/psst/questions.js";
import { REACTIONS } from "../../../public/psst/reactions.js";
import { APPS, username } from "../../../public/psst/socials.js";
import { normalize, saysMinor, scan } from "../pile/safety.js";
import PsstReport, { REASONS } from "./report.model.js";

// Everything here lives in this process's memory and is gone when people leave. It also
// means the site must run as a single process: two would not see each other's visitors.
const DAY = 24 * 60 * 60 * 1000;
const MINUTE = 60 * 1000;
const GRACE = Number(process.env.PSST_GRACE_MS || 25_000);
const LOG = 30;
const MAX_MESSAGE = 300;
const REPORTS_TO_BLOCK = 3;

const FIRST = "Quiet Sleepy Brave Curious Gentle Lucky Tiny Clever Lost Happy Shy Wild Cosy Bright Odd Kind Mellow Swift Dreamy Salty".split(" ");
const SECOND = "Otter Fox Owl Panda Heron Moth Badger Whale Robin Gecko Yak Lynx Puffin Hare Koala Wren Bison Newt Crane Seal".split(" ");
const pick = (list) => list[crypto.randomInt(list.length)];
const makeName = () => `${pick(FIRST)} ${pick(SECOND)}`;
const token = () => crypto.randomBytes(24).toString("base64url");

const key = z.string().regex(/^[\w-]{32}$/);
const GENDERS = ["woman", "man", "nonbinary"];
const country = z.string().refine((code) => Object.hasOwn(COUNTRIES, code));
const app = z.enum(Object.keys(APPS));
const given = z.array(z.object({ app, name: z.string().max(80) }).strict()).max(Object.keys(APPS).length);
const SHAPES = {
  find: z.object({
    mode: z.enum(["date", "friend"]), me: z.enum(GENDERS), want: z.enum([...GENDERS, "any"]),
    from: country, to: z.union([country, z.literal("any")]), adult: z.literal(true),
  }).strict(),
  say: z.object({ text: z.string().max(2000) }).strict(),
  react: z.object({ n: z.number().int().positive(), emoji: z.enum(REACTIONS).nullable() }).strict(),
  swap: z.object({ want: z.array(app).min(1).max(Object.keys(APPS).length), give: given }).strict(),
  swapback: z.object({ give: given }).strict(),
  report: z.object({ reason: z.enum(REASONS) }).strict(),
  friends: z.object({ keys: z.array(key).max(100) }).strict(),
  friend: z.object({ key }).strict(),
  answer: z.object({ key, yes: z.boolean() }).strict(),
};

const REFUSED = {
  ABUSE: "That one wasn't sent. Keep it kind.",
  PRIVATE: "That one wasn't sent. No links, numbers or handles here. Tap a social icon at the top instead.",
  SLOW: "Slow down a little.",
  ADULTS: "This place is only for people 18 and over, so this chat has ended.",
  BLOCKED: "You can't join right now. Try again tomorrow.",
  GONE: "They aren't here any more.",
  OLD: "That message is too old to react to.",
  USERNAME: "Use just the username. No links or phone numbers.",
  ASKED: "You've asked a few times already. Give it some time.",
  OPEN: "There's already a swap waiting for an answer.",
  CLOSED: "That swap isn't open any more.",
  INVALID: "That request didn't look right.",
  FAILED: "Something broke on our side. Try again.",
};
class Refusal extends Error { constructor(code) { super(code); this.code = code; } }

// Addresses become marks made with a random key that changes daily and is never saved.
let salt = crypto.randomBytes(32);
let blocked = new Set();
let reporters = new Map();
const people = new Map(); // resume token → person
const presence = new Map(); // friend key → people here who hold it
const suspects = new Map(); // report id → mark, so a reviewer can block someone they never see
setInterval(() => { salt = crypto.randomBytes(32); blocked = new Set(); reporters = new Map(); suspects.clear(); }, DAY).unref();

const addressOf = (socket) => String(socket.handshake.headers["x-forwarded-for"] || "").split(",").at(-1).trim() || socket.handshake.address || "";
const markOf = (socket) => crypto.createHmac("sha256", salt).update(ipKeyGenerator(addressOf(socket))).digest("base64");
const frozen = () => process.env.NODE_ENV === "production" && process.env.ALLOW_PRODUCTION_WRITES !== "true";

const send = (person, event, data = {}) => { person.socket?.emit(event, data); };
const other = (person) => person.chat?.people.find((one) => one !== person);
const here = () => [...people.values()].filter((person) => person.socket).length;

const tooMany = (person, kind, max, windowMs) => {
  const now = Date.now();
  const times = (person.times[kind] || []).filter((time) => now - time < windowMs);
  person.times[kind] = [...times, now];
  return times.length >= max;
};

/** What one person sees of the chat: a made-up name and a country, never who the other is. */
const view = (person) => {
  const { chat } = person;
  const them = other(person);
  return {
    you: chat.names.get(person), them: chat.names.get(them), here: Boolean(them.socket),
    country: chat.friend ? null : chat.countries.get(them), mode: chat.mode, question: chat.question, age: Date.now() - chat.began,
    friend: chat.friend, kept: chat.keep.has(person),
    said: chat.log.map(({ by, n, text, marks }) => ({ n, text, mine: by === person, marks: { mine: marks.get(person) ?? null, theirs: marks.get(them) ?? null } })),
    swap: chat.swap && { mine: chat.swap.by === person, want: chat.swap.want, offers: Object.keys(chat.swap.give) },
    swapped: chat.given && { theirs: chat.given.get(them), yours: chat.given.get(person) },
  };
};

// Usernames stay out of the log, so a report never includes them. They go when the chat does.
const usernames = (give) => Object.fromEntries(give.map(({ app: each, name: raw }) => {
  const name = username(raw);
  if (!name || scan(name) === "ABUSE") throw new Refusal("USERNAME");
  return [each, name];
}));

const begin = (a, b, friend = null) => {
  const names = new Map([[a, makeName()], [b, makeName()]]);
  while (names.get(a) === names.get(b)) names.set(b, makeName());
  const mode = friend ? "friend" : a.seek.mode;
  const countries = new Map([[a, a.seek?.from], [b, b.seek?.from]]);
  const chat = { people: [a, b], names, countries, mode, question: pick(QUESTIONS[mode]), log: [], count: 0, began: Date.now(), keep: new Set(), swap: null, given: null, friend };
  for (const person of chat.people) Object.assign(person, { chat, waiting: false });
  for (const person of chat.people) send(person, "met", view(person));
};

const end = (person, why = "left") => {
  const { chat } = person;
  if (!chat) return;
  const them = other(person);
  for (const one of chat.people) Object.assign(one, { chat: null, last: chat });
  person.avoid.set(them, Date.now() + 5 * MINUTE);
  send(them, "over", { why });
};

const forget = (person) => {
  clearTimeout(person.timer);
  end(person);
  for (const each of person.keys) leaveFriend(person, each);
  people.delete(person.token);
};

const tellFriends = (shared) => {
  const holders = presence.get(shared) || new Set();
  for (const person of holders) send(person, "friend", { key: shared, here: [...holders].some((one) => one !== person && one.socket) });
};
const joinFriend = (person, shared) => {
  const holders = presence.get(shared) || new Set();
  if (person.keys.size >= 100) return;
  person.keys.add(shared);
  presence.set(shared, holders.add(person));
  tellFriends(shared);
};
const leaveFriend = (person, shared) => {
  const holders = presence.get(shared);
  person.keys.delete(shared);
  if (!holders?.delete(person)) return;
  if (holders.size) tellFriends(shared); else presence.delete(shared);
};

// Both sides have to fit: what you want, and what they want.
const suits = (a, b) => a.mode === b.mode && (a.want === "any" || a.want === b.me) && (a.to === "any" || a.to === b.from);
const match = (person) => {
  const now = Date.now();
  const avoids = (a, b) => (a.avoid.get(b) || 0) > now;
  const open = [...people.values()].filter((one) => one !== person && one.waiting && one.socket
    && suits(person.seek, one.seek) && suits(one.seek, person.seek) && !avoids(person, one) && !avoids(one, person));
  if (open.length) begin(person, pick(open));
};

const block = (mark) => {
  blocked.add(mark);
  for (const person of people.values()) {
    if (person.mark !== mark) continue;
    end(person);
    person.waiting = false;
    send(person, "stopped", { code: "BLOCKED", error: REFUSED.BLOCKED });
  }
};
export const blockReported = (reportId) => {
  const mark = suspects.get(reportId);
  if (!mark) return false;
  block(mark);
  return true;
};
export const isActive = (reportId) => suspects.has(reportId);

const ACTIONS = {
  find(person, { adult, ...seek }) {
    if (blocked.has(person.mark)) throw new Refusal("BLOCKED");
    if (tooMany(person, "find", 30, 5 * MINUTE)) throw new Refusal("SLOW");
    end(person);
    Object.assign(person, { seek, waiting: adult });
    match(person);
  },
  stop(person) { person.waiting = false; },
  say(person, { text: raw }) {
    const { chat } = person;
    const text = normalize(raw);
    if (!chat) throw new Refusal("GONE");
    if (!text || [...text].length > MAX_MESSAGE) throw new Refusal("INVALID");
    if (tooMany(person, "say", 12, 10_000)) throw new Refusal("SLOW");
    if (saysMinor(text)) { end(person); block(person.mark); throw new Refusal("ADULTS"); }
    const problem = scan(text);
    if (problem && !(problem === "PRIVATE" && chat.friend)) throw new Refusal(problem);
    chat.log = [...chat.log, { by: person, n: chat.count += 1, text, marks: new Map() }].slice(-LOG);
    send(other(person), "said", { n: chat.count, text });
    return { n: chat.count, text };
  },
  // One each per message. Choosing again changes it, null takes it away.
  react(person, { n, emoji }) {
    const { chat } = person;
    if (!chat) throw new Refusal("GONE");
    if (tooMany(person, "react", 20, 10_000)) throw new Refusal("SLOW");
    const line = chat.log.find((one) => one.n === n);
    if (!line) throw new Refusal("OLD");
    if (emoji) line.marks.set(person, emoji); else line.marks.delete(person);
    send(other(person), "reacted", { n, emoji });
  },
  // One asks and may offer their own. Nothing is shown until the other gives something too.
  swap(person, { want, give }) {
    const { chat } = person;
    if (!chat) throw new Refusal("GONE");
    if (chat.swap) throw new Refusal("OPEN");
    const mine = usernames(give);
    if (tooMany(person, "swap", 4, 5 * MINUTE)) throw new Refusal("ASKED");
    chat.swap = { by: person, want: [...new Set(want)], give: mine };
    send(other(person), "swap", { want: chat.swap.want, offers: Object.keys(mine) });
  },
  // Giving nothing is a no.
  swapback(person, { give }) {
    const { chat } = person;
    if (!chat) throw new Refusal("GONE");
    if (!chat.swap || chat.swap.by === person) throw new Refusal("CLOSED");
    const yours = usernames(give);
    const asker = chat.swap.by; const theirs = chat.swap.give;
    chat.swap = null;
    if (!give.length) { send(asker, "noswap"); return; }
    const before = (one) => chat.given?.get(one) ?? {};
    chat.given = new Map([[person, { ...before(person), ...yours }], [asker, { ...before(asker), ...theirs }]]);
    for (const one of chat.people) send(one, "swapped", { theirs: chat.given.get(other(one)), yours: chat.given.get(one) });
  },
  unswap(person) {
    const { chat } = person;
    if (chat?.swap?.by !== person) return;
    chat.swap = null;
    send(other(person), "unswap");
  },
  typing(person) { if (person.chat && !tooMany(person, "typing", 10, 10_000)) send(other(person), "typing"); },
  leave(person) { end(person); },
  // A fresh question lands in front of both of them.
  question(person) {
    const { chat } = person;
    if (!chat) throw new Refusal("GONE");
    if (tooMany(person, "question", 5, 20_000)) throw new Refusal("SLOW");
    const now = chat.question;
    chat.question = pick(QUESTIONS[chat.mode].filter((each) => each !== now));
    for (const one of chat.people) send(one, "question", { text: chat.question, mine: one === person });
  },
  // Nobody is told they were kept unless they keep the other person too.
  keep(person) {
    const { chat } = person;
    if (!chat) throw new Refusal("GONE");
    chat.keep.add(person);
    if (chat.friend || chat.keep.size < 2) return;
    chat.friend = token();
    for (const one of chat.people) {
      joinFriend(one, chat.friend);
      send(one, "friends", { key: chat.friend, name: chat.names.get(other(one)), you: chat.names.get(one) });
    }
    tellFriends(chat.friend);
  },
  friends(person, { keys }) {
    if (tooMany(person, "friends", 30, MINUTE)) throw new Refusal("SLOW");
    for (const shared of keys) joinFriend(person, shared);
  },
  unfriend(person, { key: shared }) { leaveFriend(person, shared); },
  knock(person, { key: shared }) {
    if (blocked.has(person.mark)) throw new Refusal("BLOCKED");
    if (!person.keys.has(shared)) throw new Refusal("GONE");
    if (tooMany(person, "knock", 6, MINUTE)) throw new Refusal("SLOW");
    const friends = [...(presence.get(shared) || [])].filter((one) => one !== person && one.socket);
    if (!friends.length) throw new Refusal("GONE");
    person.knocking = { key: shared, until: Date.now() + MINUTE };
    for (const friend of friends) send(friend, "knocked", { key: shared });
  },
  answer(person, { key: shared, yes }) {
    if (!person.keys.has(shared)) throw new Refusal("GONE");
    const friend = [...(presence.get(shared) || [])].find((one) => one !== person && one.socket && one.knocking?.key === shared && one.knocking.until > Date.now());
    if (!friend) throw new Refusal("GONE");
    friend.knocking = null;
    if (!yes) { send(friend, "busy", { key: shared }); return; }
    for (const one of [person, friend]) { end(one); ACTIONS.stop(one); }
    begin(person, friend, shared);
  },
  async report(person, { reason }) {
    const chat = person.chat || person.last;
    if (!chat) throw new Refusal("GONE");
    if (tooMany(person, "report", 5, 60 * MINUTE)) throw new Refusal("SLOW");
    const them = chat.people.find((one) => one !== person);
    const messages = chat.log.map(({ by, text }) => ({ by: by === person ? "reporter" : "reported", text }));
    if (person.chat) end(person);
    person.last = null;
    person.avoid.set(them, Infinity);
    if (chat.friend) leaveFriend(person, chat.friend);
    const now = Date.now();
    const saved = await PsstReport.create({ reason, messages, day: new Date(now).toISOString().slice(0, 10), expiresAt: new Date(now + 30 * DAY) });
    suspects.set(saved._id, them.mark);
    // Three different addresses reporting one person in a day is enough to stop them without waiting for a reviewer.
    const from = (reporters.get(them.mark) || new Set()).add(person.mark);
    reporters.set(them.mark, from);
    if (from.size >= REPORTS_TO_BLOCK) block(them.mark);
  },
};
const SHAPE = { find: "find", say: "say", react: "react", swap: "swap", swapback: "swapback", report: "report", friends: "friends", unfriend: "friend", knock: "friend", answer: "answer" };

export function openPsst(io) {
  const room = io.of("/psst");
  let announced = 0;
  const count = () => { if (here() !== announced) { announced = here(); room.emit("online", { here: announced }); } };
  setInterval(count, 3000).unref();

  room.use((socket, next) => next(frozen() ? new Error("CLOSED") : undefined));
  room.on("connection", (socket) => {
    const asked = key.safeParse(socket.handshake.auth?.token);
    let person = asked.success ? people.get(asked.data) : undefined;
    if (person) {
      // Same tab, new connection: phones drop them whenever the screen locks.
      clearTimeout(person.timer);
      const old = person.socket;
      person.socket = socket;
      old?.disconnect(true);
    } else {
      person = { token: token(), socket, chat: null, last: null, waiting: false, seek: null, avoid: new Map(), keys: new Set(), times: {} };
      people.set(person.token, person);
    }
    person.mark = markOf(socket);
    send(person, "hello", { token: person.token, here: here(), waiting: person.waiting, chat: person.chat ? view(person) : null });
    if (person.chat) send(other(person), "back");
    for (const shared of person.keys) tellFriends(shared);
    if (person.waiting) match(person);

    for (const [name, act] of Object.entries(ACTIONS)) {
      socket.on(name, async (payload, done) => {
        const answer = typeof done === "function" ? done : typeof payload === "function" ? payload : () => undefined;
        if (person.socket !== socket) return;
        try {
          const data = SHAPE[name] ? SHAPES[SHAPE[name]].parse(payload) : undefined;
          answer({ ok: true, ...(await act(person, data)) });
        } catch (error) {
          const code = error instanceof Refusal ? error.code : error instanceof z.ZodError ? "INVALID" : "FAILED";
          // Never log what was said.
          if (code === "FAILED") console.error("Psst event failed:", name, error?.name || "Error");
          answer({ ok: false, code, error: REFUSED[code] });
        }
      });
    }

    socket.on("disconnect", () => {
      if (person.socket !== socket) return;
      person.socket = null;
      if (person.chat) send(other(person), "away");
      for (const shared of person.keys) tellFriends(shared);
      person.timer = setTimeout(() => forget(person), GRACE);
      person.timer.unref?.();
    });
  });
}
