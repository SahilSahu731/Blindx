import crypto from "node:crypto";

import { ipKeyGenerator } from "express-rate-limit";
import { z } from "zod";

import { COUNTRIES } from "../../../public/psst/countries.js";
import { THINGS } from "../../../public/psst/throw.js";
import { REACTIONS } from "../../../public/psst/reactions.js";
import { APPS, username } from "../../../public/psst/socials.js";
import { normalize, saysMinor, scan } from "./safety.js";
import { clientAddress } from "../utils/clientAddress.js";
import { MOVES, startGame, TYPES, viewGame } from "./games.js";
import { choose, ideas } from "./matching.js";
import { collect, forReport, NAMES, SECONDS, trim, typeOf, weigh } from "./media.js";
import PsstReport, { REASONS } from "./report.model.js";
import { addOne, readTotal } from "./total.model.js";

// Everything here lives in this process's memory and is gone when people leave. It also
// means the site must run as a single process: two would not see each other's visitors.
const DAY = 24 * 60 * 60 * 1000;
const MINUTE = 60 * 1000;
const GRACE = Number(process.env.PSST_GRACE_MS || 25_000);
const LOG = 30;
const MAX_MESSAGE = 300;
const REPORTS_TO_BLOCK = 3;
const REPORTS_A_DAY = 20; // from one address
const PEOPLE_PER_ADDRESS = 120; // a whole school, or a part of a phone network, can share one
const APART = 5 * MINUTE; // how long two people who left each other are kept apart
const FILES_HELD = Number(process.env.PSST_FILES_MB || 120) * 1_000_000; // in memory, over all chats
const AFTERWARDS = Number(process.env.PSST_AFTER_MS || 10 * MINUTE); // how long an ended chat can still be reported

const FIRST = "Quiet Sleepy Brave Curious Gentle Lucky Tiny Clever Lost Happy Shy Wild Cosy Bright Odd Kind Mellow Swift Dreamy Salty".split(" ");
const SECOND = "Otter Fox Owl Panda Heron Moth Badger Whale Robin Gecko Yak Lynx Puffin Hare Koala Wren Bison Newt Crane Seal".split(" ");
const pick = (list) => list[crypto.randomInt(list.length)];
const makeName = () => `${pick(FIRST)} ${pick(SECOND)}`;
const token = () => crypto.randomBytes(24).toString("base64url");

const key = z.string().regex(/^[\w-]{32}$/);
const GENDERS = ["woman", "man", "nonbinary"];
const country = z.string().refine((code) => Object.hasOwn(COUNTRIES, code));
const app = z.enum(Object.keys(APPS));
const given = z.array(z.object({ app, name: z.string().max(400) }).strict()).max(Object.keys(APPS).length);
const SHAPES = {
  find: z.object({
    mode: z.enum(["date", "friend"]), me: z.enum(GENDERS), want: z.enum([...GENDERS, "any"]),
    from: country, to: z.union([country, z.literal("any")]), adult: z.literal(true), first: z.boolean().optional(),
  }).strict(),
  say: z.object({ text: z.string().max(2000) }).strict(),
  share: z.object({
    id: z.number().int().min(0), kind: z.enum(["photo", "voice"]), part: z.instanceof(Buffer).refine((part) => part.length > 0), last: z.boolean(),
    seconds: z.number().int().min(1).max(SECONDS).optional(), shape: z.array(z.number().int().min(0).max(100)).max(40).optional(),
    size: z.tuple([z.number().int().min(1).max(4000), z.number().int().min(1).max(4000)]).optional(),
  }).strict(),
  fetch: z.object({ n: z.number().int().positive() }).strict(),
  react: z.object({ n: z.number().int().positive(), emoji: z.enum(REACTIONS).nullable() }).strict(),
  swap: z.object({ want: z.array(app).max(Object.keys(APPS).length) }).strict(),
  swapback: z.object({ give: given }).strict(),
  play: z.object({ type: z.enum(TYPES) }).strict(),
  choose: z.object({ round: z.number().int().min(0), side: z.union([z.literal(0), z.literal(1)]) }).strict(),
  dare: z.object({ kind: z.enum(["truth", "dare"]) }).strict(),
  cheer: z.object({ emoji: z.enum(REACTIONS) }).strict(),
  stroke: z.object({ line: z.number().int().min(0).max(10_000), points: z.array(z.number().int().min(0).max(1000)).min(2).max(400).refine((list) => list.length % 2 === 0) }).strict(),
  toss: z.object({ thing: z.enum(Object.keys(THINGS)) }).strict(),
  report: z.object({ reason: z.enum(REASONS) }).strict(),
  friends: z.object({ keys: z.array(key).max(100) }).strict(),
  friend: z.object({ key }).strict(),
  answer: z.object({ key, yes: z.boolean() }).strict(),
};

const REFUSED = {
  ABUSE: "That one wasn't sent. Keep it kind.",
  PRIVATE: "That one wasn't sent. No links, numbers or handles here. Use Get social at the top instead.",
  SLOW: "Slow down a little.",
  ADULTS: "This place is only for people 18 and over, so this chat has ended.",
  BLOCKED: "You can't join right now. Try again tomorrow.",
  GONE: "They aren't here any more.",
  OLD: "That message is too old to react to.",
  FILE: "That one couldn't be sent. Try a different one.",
  LOCKED: "Photos unlock when you both press Match.",
  FULL: "Too many files are being sent right now. Try again in a minute.",
  EXPIRED: "That one isn't here any more.",
  USERNAME: "Use the username or the link to your profile. WhatsApp needs the full number with country code.",
  ASKED: "You've asked a few times already. Give it some time.",
  PLAYING: "Finish this game first, or stop it.",
  ENDED: "That game has moved on.",
  OPEN: "There's already a question waiting for an answer.",
  CLOSED: "They took the question back.",
  INVALID: "That request didn't look right.",
  FAILED: "Something broke on our side. Try again.",
};
class Refusal extends Error { constructor(code) { super(code); this.code = code; } }

// Addresses become marks made with a random key that changes daily and is never saved.
let salt = crypto.randomBytes(32);
let blocked = new Set();
let reporters = new Map();
let filed = new Map(); // mark → reports sent today
let counted = new Map(); // mark → how many new people it brought today
let total = 0;
const people = new Map(); // resume token → person
const queue = new Set(); // everyone waiting, so a search never looks through the people who are talking
const again = []; // who to look for once more, and when: [time, person], soonest first
const presence = new Map(); // friend key → people here who hold it
const suspects = new Map(); // report id → mark, so a reviewer can block someone they never see
setInterval(() => { salt = crypto.randomBytes(32); blocked = new Set(); reporters = new Map(); counted = new Map(); filed = new Map(); suspects.clear(); }, DAY).unref();

const addressOf = (socket) => clientAddress(socket.handshake.headers["x-forwarded-for"], socket.handshake.address);
const markOf = (socket) => crypto.createHmac("sha256", salt).update(ipKeyGenerator(addressOf(socket))).digest("base64");
// Set PSST_CLOSED=true to close the chats in a hurry. The pages, the contact form and the admin page stay open.
const closed = () => process.env.PSST_CLOSED === "true";

const send = (person, event, data = {}) => { person.socket?.emit(event, data); };
const wait = (person, waiting) => { person.waiting = waiting; if (waiting) queue.add(person); else queue.delete(person); };
const other = (person) => person.chat?.people.find((one) => one !== person);
const here = () => { let many = 0; for (const person of people.values()) if (person.socket) many += 1; return many; };

const tooMany = (person, kind, max, windowMs) => {
  const now = Date.now();
  const times = (person.times[kind] || []).filter((time) => now - time < windowMs);
  person.times[kind] = [...times, now];
  return times.length >= max;
};

const tellGame = (chat) => { for (const one of chat.people) send(one, "game", viewGame(chat, one)); };
const move = (name, limit) => (person, data) => {
  const { chat } = person;
  if (!chat) throw new Refusal("GONE");
  if (tooMany(person, name, limit, 10_000)) throw new Refusal("SLOW");
  if (!MOVES[name](chat, person, data)) throw new Refusal("ENDED");
  // Lines come and go on their own, so nobody's pen is interrupted.
  const line = chat.game && { id: chat.game.id, colour: chat.people.indexOf(person) };
  if (name === "stroke") send(other(person), "stroke", { ...line, ...data });
  else if (name === "undraw") for (const one of chat.people) send(one, "undraw", { ...line, line: chat.game.undone });
  else tellGame(chat);
};

// Everything about a photo or voice message except the file itself, which is fetched on its own.
const shown = (media) => (media ? { kind: media.kind, seconds: media.seconds, shape: media.shape, size: media.size } : undefined);

// Each browser says once that it's new. A shared address may bring a few people, but not hundreds.
const NEW_A_DAY = 5;
const welcome = async (person) => {
  const before = counted.get(person.mark) || 0;
  if (before >= NEW_A_DAY || person.counted) return;
  person.counted = true;
  counted.set(person.mark, before + 1);
  try { total = Math.max(total, await addOne()); } catch (error) { console.error("BlindX total failed:", error?.name || "Error"); }
};

/** What one person sees of the chat: a made-up name and a country, never who the other is. */
const view = (person) => {
  const { chat } = person;
  const them = other(person);
  return {
    you: chat.names.get(person), them: chat.names.get(them), here: Boolean(them.socket),
    country: chat.friend ? null : chat.countries.get(them), mode: chat.mode, age: Date.now() - chat.began,
    game: viewGame(chat, person),
    friend: chat.friend, kept: chat.keep.has(person),
    said: chat.log.map(({ by, n, text, media, at, marks }) => ({ n, text, ago: Date.now() - at, media: shown(media), mine: by === person, marks: { mine: marks.get(person) ?? null, theirs: marks.get(them) ?? null } })),
    swap: chat.swap && { mine: chat.swap.by === person, want: chat.swap.want },
    swapped: chat.given && { theirs: chat.given.get(them), yours: chat.given.get(person) },
  };
};

// Usernames stay out of the log, so a report never includes them. They go when the chat does.
const usernames = (give) => Object.fromEntries(give.map(({ app: each, name: raw }) => {
  const name = username(raw, each);
  if (!name || scan(name) === "ABUSE") throw new Refusal("USERNAME");
  return [each, name];
}));

const begin = (a, b, friend = null) => {
  const names = new Map([[a, makeName()], [b, makeName()]]);
  while (names.get(a) === names.get(b)) names.set(b, makeName());
  const mode = friend ? "friend" : a.seek.mode;
  const countries = new Map([[a, a.seek?.from], [b, b.seek?.from]]);
  const chat = { people: [a, b], names, countries, mode, log: [], count: 0, began: Date.now(), keep: new Set(), swap: null, given: null, game: null, played: 0, used: {}, friend };
  for (const person of chat.people) { person.chat = chat; wait(person, false); }
  a.met.set(b, Date.now()); b.met.set(a, Date.now());
  for (const person of chat.people) send(person, "met", view(person));
};

const end = (person, why = "left") => {
  const { chat } = person;
  if (!chat) return;
  const them = other(person);
  // Usernames go at once. The messages stay a few minutes more, so either of them can still report the chat.
  Object.assign(chat, { swap: null, given: null });
  for (const one of chat.people) {
    Object.assign(one, { chat: null, last: chat, upload: null });
    setTimeout(() => { if (one.last === chat) one.last = null; }, AFTERWARDS).unref();
  }
  person.avoid.set(them, Date.now() + APART);
  again.push([Date.now() + APART, person]);
  send(them, "over", { why });
};

const forget = (person) => {
  clearTimeout(person.timer);
  end(person);
  wait(person, false);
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

const match = (person) => {
  const found = choose(person, queue);
  if (found) begin(person, found);
};
// Two people who skipped each other can fit again later, with nobody new arriving to set it off. Everyone
// else was already compared when the second of them arrived, so only these need another look.
const sweep = () => {
  while (again.length && again[0][0] <= Date.now()) {
    const [, person] = again.shift();
    if (person.waiting && person.socket) match(person);
  }
};

const block = (mark) => {
  blocked.add(mark);
  for (const person of people.values()) {
    if (person.mark !== mark) continue;
    end(person);
    wait(person, false);
    send(person, "stopped", { code: "BLOCKED", error: REFUSED.BLOCKED });
  }
};
export const blockReported = (reportId) => {
  const mark = suspects.get(reportId);
  if (!mark) return false;
  block(mark);
  return true;
};
export const numbers = () => ({ here: here(), total });
export const isActive = (reportId) => suspects.has(reportId);

const ACTIONS = {
  find(person, { adult, first, ...seek }) {
    if (blocked.has(person.mark)) throw new Refusal("BLOCKED");
    if (tooMany(person, "find", 30, 5 * MINUTE)) throw new Refusal("SLOW");
    end(person);
    if (first) void welcome(person);
    // Changing the search keeps your place in the queue.
    Object.assign(person, { seek, since: person.waiting ? person.since : Date.now() });
    wait(person, adult);
    match(person);
  },
  stop(person) { wait(person, false); },
  // Asked while searching: what could they change to meet someone who is here now?
  ideas(person) {
    if (!person.waiting) return { want: false, to: false, mode: false };
    if (tooMany(person, "ideas", 15, MINUTE)) throw new Refusal("SLOW");
    return ideas(person, queue);
  },
  say(person, { text: raw }) {
    const { chat } = person;
    const text = normalize(raw);
    if (!chat) throw new Refusal("GONE");
    if (!text || [...text].length > MAX_MESSAGE) throw new Refusal("INVALID");
    if (tooMany(person, "say", 12, 10_000)) throw new Refusal("SLOW");
    if (saysMinor(text)) { end(person); block(person.mark); throw new Refusal("ADULTS"); }
    const problem = scan(text);
    if (problem && !(problem === "PRIVATE" && chat.friend)) throw new Refusal(problem);
    chat.log = [...chat.log, { by: person, n: chat.count += 1, text, at: Date.now(), marks: new Map() }].slice(-LOG);
    send(other(person), "said", { n: chat.count, text });
    return { n: chat.count, text };
  },
  // A photo or a voice message, piece by piece. The page shrinks photos first, which also drops where they were taken.
  share(person, { seconds, shape, size, ...piece }) {
    const { chat } = person;
    if (!chat) { person.upload = null; throw new Refusal("GONE"); }
    // Strangers can't send pictures. Both have to choose each other first.
    if (piece.kind === "photo" && !chat.friend) throw new Refusal("LOCKED");
    if (person.upload?.id !== piece.id) {
      if (tooMany(person, "share", 6, MINUTE)) throw new Refusal("SLOW");
      if (weigh([...people.values()]) > FILES_HELD) throw new Refusal("FULL");
    }
    const data = collect(person, piece);
    if (data === null) return undefined;
    const type = data && typeOf(piece.kind, data);
    if (!type || (piece.kind === "voice" ? !seconds : !size)) throw new Refusal("FILE");
    const media = { kind: piece.kind, type, data, seconds, shape, size };
    chat.log = [...chat.log, { by: person, n: chat.count += 1, text: "", media, at: Date.now(), marks: new Map() }].slice(-LOG);
    trim(chat.log);
    send(other(person), "said", { n: chat.count, text: "", media: shown(media) });
    return { n: chat.count };
  },
  fetch(person, { n }) {
    const media = person.chat?.log.find((one) => one.n === n)?.media;
    if (!media?.data) throw new Refusal("EXPIRED");
    if (tooMany(person, "fetch", 40, MINUTE)) throw new Refusal("SLOW");
    return { type: media.type, data: media.data };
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
  // Ask for some of their socials, or for any when nothing is picked.
  swap(person, { want }) {
    const { chat } = person;
    if (!chat) throw new Refusal("GONE");
    if (chat.swap) throw new Refusal("OPEN");
    if (tooMany(person, "swap", 4, 5 * MINUTE)) throw new Refusal("ASKED");
    chat.swap = { by: person, want: [...new Set(want)] };
    send(other(person), "swap", { want: chat.swap.want });
  },
  // Giving nothing is a no.
  swapback(person, { give }) {
    const { chat } = person;
    if (!chat) throw new Refusal("GONE");
    if (!chat.swap || chat.swap.by === person) throw new Refusal("CLOSED");
    const yours = usernames(give);
    const asker = chat.swap.by;
    chat.swap = null;
    if (!give.length) { send(asker, "noswap"); return; }
    const before = (one) => chat.given?.get(one) ?? {};
    chat.given = new Map([[person, { ...before(person), ...yours }], [asker, before(asker)]]);
    for (const one of chat.people) send(one, "swapped", { theirs: chat.given.get(other(one)), yours: chat.given.get(one) });
  },
  unswap(person) {
    const { chat } = person;
    if (chat?.swap?.by !== person) return;
    chat.swap = null;
    send(other(person), "unswap");
  },
  toss(person, { thing }) {
    if (!person.chat) throw new Refusal("GONE");
    if (tooMany(person, "toss", 6, 10_000)) throw new Refusal("SLOW");
    send(other(person), "tossed", { thing });
  },
  typing(person) { if (person.chat && !tooMany(person, "typing", 10, 10_000)) send(other(person), "typing"); },
  leave(person) { end(person); },
  play(person, { type }) {
    const { chat } = person;
    if (!chat) throw new Refusal("GONE");
    if (chat.game && !chat.game.done) throw new Refusal("PLAYING");
    if (tooMany(person, "play", 10, MINUTE)) throw new Refusal("SLOW");
    startGame(chat, type);
    tellGame(chat);
  },
  choose: move("choose", 20),
  dare: move("dare", 10),
  cheer: move("cheer", 10),
  stroke: move("stroke", 160),
  undraw: move("undraw", 30),
  finish: move("finish", 10),
  quit(person) {
    const { chat } = person;
    if (!chat?.game || chat.game.done) return;
    chat.game = null;
    send(other(person), "game", null);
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
    const sent = filed.get(person.mark) || 0;
    if (tooMany(person, "report", 5, 60 * MINUTE) || sent >= REPORTS_A_DAY) throw new Refusal("SLOW");
    filed.set(person.mark, sent + 1);
    const them = chat.people.find((one) => one !== person);
    const messages = chat.log.map(({ by, text, media }) => ({ by: by === person ? "reporter" : "reported", text: media ? NAMES[media.kind] : text }));
    const media = forReport(chat.log, them);
    // Both hands are on a drawing, so a reviewer sees who drew which line.
    const drawing = (chat.board ?? []).map(({ by, points }) => ({ by: by === person ? "reporter" : "reported", points }));
    if (person.chat) end(person);
    person.last = null;
    person.avoid.set(them, Infinity);
    if (chat.friend) leaveFriend(person, chat.friend);
    const now = Date.now();
    const saved = await PsstReport.create({ reason, messages, drawing, media, day: new Date(now).toISOString().slice(0, 10), expiresAt: new Date(now + 30 * DAY) });
    suspects.set(saved._id, them.mark);
    // Three different addresses reporting one person in a day is enough to stop them without waiting for a reviewer.
    const from = (reporters.get(them.mark) || new Set()).add(person.mark);
    reporters.set(them.mark, from);
    if (from.size >= REPORTS_TO_BLOCK) block(them.mark);
  },
};
const SHAPE = { toss: "toss", share: "share", fetch: "fetch", play: "play", choose: "choose", dare: "dare", cheer: "cheer", stroke: "stroke", find: "find", say: "say", react: "react", swap: "swap", swapback: "swapback", report: "report", friends: "friends", unfriend: "friend", knock: "friend", answer: "answer" };

export function openPsst(io) {
  const room = io.of("/psst");
  // Everyone sees how many people are here. With a crowd that's told less often, and a few hundred at a
  // time, so messages never have to wait for it.
  let announced = "";
  const count = async () => {
    const now = { here: here(), total };
    if (JSON.stringify(now) !== announced) {
      announced = JSON.stringify(now);
      let sent = 0;
      for (const person of [...people.values()]) {
        send(person, "online", now);
        if ((sent += 1) % 200 === 0) await new Promise((next) => { setTimeout(next, 25); });
      }
    }
    setTimeout(count, Math.max(3000, now.here * 4)).unref();
  };
  readTotal().then((saved) => { total = Math.max(total, saved); }).catch(() => console.error("BlindX total could not be read"));
  setTimeout(count, 3000).unref();
  setInterval(sweep, 2000).unref();

  room.use((socket, next) => {
    if (closed()) { next(new Error("CLOSED")); return; }
    const mark = markOf(socket); const back = people.has(socket.handshake.auth?.token);
    let same = 0; if (!back) for (const person of people.values()) if (person.mark === mark) same += 1;
    const full = same >= PEOPLE_PER_ADDRESS;
    next(full ? new Error("CROWDED") : undefined);
  });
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
      person = { token: token(), socket, chat: null, last: null, waiting: false, seek: null, since: 0, avoid: new WeakMap(), met: new WeakMap(), keys: new Set(), times: {} };
      people.set(person.token, person);
    }
    person.mark = markOf(socket);
    send(person, "hello", { token: person.token, here: here(), total, waiting: person.waiting, chat: person.chat ? view(person) : null });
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
          if (code === "FAILED") console.error("BlindX event failed:", name, error?.name || "Error");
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
