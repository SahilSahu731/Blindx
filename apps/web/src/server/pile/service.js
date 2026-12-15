import crypto from "node:crypto";

import { repliesFor, REPLIES } from "../../../public/you-too/feelings.js";
import { agrees, embed, isCrisis, pack, unpack } from "./meaning.js";
import PileCover from "./cover.model.js";
import PileNote from "./note.model.js";
import { check, normalize } from "./safety.js";

export const KEEP_DAYS = 30;
export const REPORTS_TO_HIDE = 2;
export const ASK_AFTER_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;
const REFRESH_MS = 60 * 1000;

export class PileError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const hashKey = (key) => crypto.createHash("sha256").update(`pile:${key}`).digest("hex");
export const dayId = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
const expiry = (now = Date.now()) => new Date((Math.floor(now / DAY) + KEEP_DAYS + 1) * DAY);

// No writing time is stored; the expiry day is enough to tell that a week has gone by.
const canAsk = (note) => !note.hidden && Math.floor(Date.now() / DAY) - (note.expiresAt.getTime() / DAY - KEEP_DAYS - 1) >= ASK_AFTER_DAYS;

// Every visible note is compared in memory. That is fast for tens of thousands of
// notes in one process; beyond that this needs a vector index.
let index = new Map();
// Notes waiting to be, or being, today's covered note: seeing them in the pile would spoil it.
let veiled = new Set();
let refreshedAt = 0;
let refreshing = null;
const live = (note) => note.expiresAt.getTime() > Date.now();
const remember = (note) => index.set(note._id, {
  id: note._id, text: note.text, feeling: note.feeling ?? null, outcome: note.outcome ?? null, vector: unpack(note.vector), expiresAt: note.expiresAt, meToo: note.meToo, keyHash: note.keyHash,
});

async function refresh() {
  const notes = await PileNote.find({ hidden: false, expiresAt: { $gt: new Date() } }).lean();
  veiled = new Set((await PileCover.find({ _id: { $gte: dayId() } }).select("note").lean()).map((cover) => cover.note));
  index = new Map();
  for (const note of notes) remember({ ...note, vector: note.vector.buffer ?? note.vector });
  refreshedAt = Date.now();
}
async function notes() {
  if (Date.now() - refreshedAt > REFRESH_MS) {
    refreshing ??= refresh().finally(() => { refreshing = null; });
    await refreshing;
  }
  return [...index.values()].filter(live);
}
export const resetIndex = () => { index = new Map(); refreshedAt = 0; };

const shown = ({ id, text, meToo, feeling }) => ({ id, text, meToo, ...(feeling ? { feeling } : {}) });
const shuffle = (list) => {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

async function matching(target, ownHashes) {
  const scored = [];
  for (const note of await notes()) {
    if (!ownHashes.has(note.keyHash)) scored.push({ note, score: await agrees(target, note) });
  }
  return scored
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ note }) => note);
}
const feelingsOf = (list) => {
  const counts = {};
  for (const { feeling } of list) if (feeling) counts[feeling] = (counts[feeling] ?? 0) + 1;
  return counts;
};
const outcomesOf = (list) => ({
  passed: list.filter((note) => note.outcome === "passed").length,
  still: list.filter((note) => note.outcome === "still").length,
});
const summary = (matches) => ({ total: matches.length, outcomes: outcomesOf(matches), feelings: feelingsOf(matches), matches: matches.slice(0, 12).map(shown) });

export async function addNote(value, keys = [], feeling = null) {
  const text = normalize(value);
  const problem = check(text);
  const vector = problem ? null : await embed(text);
  if (problem === "CRISIS" || (vector && await isCrisis(vector))) {
    throw new PileError(422, "CRISIS", "This note was not saved. Please talk to a person now.");
  }
  if (problem === "PRIVATE") throw new PileError(422, "PRIVATE", "Take out the name, link, number or username, so nobody can be identified.");
  if (problem === "ABUSE") throw new PileError(422, "ABUSE", "This one could hurt somebody, so it can't go in the pile.");
  if (problem) throw new PileError(422, "LENGTH", "Write something between 2 and 140 characters.");

  const key = crypto.randomBytes(24).toString("base64url");
  const own = new Set(keys.map(hashKey));
  const found = await matching({ text, vector }, own);
  const note = await PileNote.create({ text, feeling, vector: pack(vector), keyHash: hashKey(key), expiresAt: expiry() });
  remember(note);
  return { id: note._id, key, text, ...summary(found) };
}

export async function myNotes(keys) {
  const hashes = keys.map(hashKey);
  const own = new Set(hashes);
  const saved = new Map((await PileNote.find({ keyHash: { $in: hashes }, expiresAt: { $gt: new Date() } }).lean()).map((note) => [note.keyHash, note]));
  const covers = new Map((await PileCover.find({ note: { $in: [...saved.values()].map((note) => note._id) } }).lean()).map((cover) => [cover.note, cover]));
  return Promise.all(hashes.map(async (hash) => {
    const note = saved.get(hash);
    if (!note) return { alive: false, total: 0, meToo: 0, replies: {}, feelings: {}, outcomes: { passed: 0, still: 0 }, ask: false, cover: null, matches: [] };
    const vector = unpack(note.vector.buffer ?? note.vector);
    const game = covers.get(note._id);
    const day = game && game._id <= dayId() ? game._id : null;
    const cover = note.cover ? { day, guessed: game?.guessed ?? 0, got: game?.got ?? 0 } : null;
    return { alive: true, hidden: note.hidden, meToo: note.meToo, replies: note.replies ?? {}, ask: !note.outcome && canAsk(note), cover, ...summary(await matching({ text: note.text, vector }, own)) };
  }));
}

export async function answerOutcome(key, outcome) {
  const note = await PileNote.findOne({ keyHash: hashKey(key), expiresAt: { $gt: new Date() } }).lean();
  if (!note) throw new PileError(404, "GONE", "This note isn't in the pile any more.");
  if (!canAsk(note)) throw new PileError(409, "TOO_SOON", "Give this one a little longer.");
  await PileNote.updateOne({ _id: note._id }, { $set: { outcome } });
  if (index.has(note._id)) index.get(note._id).outcome = outcome;
}

export async function removeNotes(keys) {
  const hashes = keys.map(hashKey);
  const ids = (await PileNote.find({ keyHash: { $in: hashes } }).select("_id").lean()).map((note) => note._id);
  await PileCover.deleteMany({ note: { $in: ids } });
  const { deletedCount } = await PileNote.deleteMany({ keyHash: { $in: hashes } });
  for (const [id, note] of index) if (hashes.includes(note.keyHash)) index.delete(id);
  return deletedCount;
}

export async function sample(feeling = null, size = feeling ? 12 : 60) {
  const open = (await notes()).filter((note) => !veiled.has(note.id));
  const wanted = feeling ? open.filter((note) => note.feeling === feeling) : open;
  return { total: wanted.length, feelings: feelingsOf(open), notes: shuffle(wanted).slice(0, size).map(shown) };
}

export async function meToo(id) {
  const note = await PileNote.findOneAndUpdate({ _id: id, hidden: false, expiresAt: { $gt: new Date() } }, { $inc: { meToo: 1 } }, { returnDocument: "after" }).lean();
  if (!note) throw new PileError(404, "GONE", "This note isn't in the pile any more.");
  if (index.has(id)) index.get(id).meToo = note.meToo;
  return note.meToo;
}

// Only the writer ever sees these, through their own key.
export async function reply(id, choice) {
  const visible = { _id: id, hidden: false, expiresAt: { $gt: new Date() } };
  const note = await PileNote.findOne(visible).select("feeling").lean();
  if (!note) throw new PileError(404, "GONE", "This note isn't in the pile any more.");
  if (!Object.hasOwn(REPLIES, choice) || !repliesFor(note.feeling).includes(choice)) throw new PileError(400, "INVALID", "That reply doesn't fit this note.");
  await PileNote.updateOne(visible, { $inc: { [`replies.${choice}`]: 1 } });
}

export async function report(id) {
  const note = await PileNote.findOneAndUpdate({ _id: id, expiresAt: { $gt: new Date() } }, { $inc: { reports: 1 } }, { returnDocument: "after" }).lean();
  if (!note) throw new PileError(404, "GONE", "This note isn't in the pile any more.");
  if (note.reports >= REPORTS_TO_HIDE && !note.hidden && !note.kept) {
    await PileNote.updateOne({ _id: id }, { $set: { hidden: true } });
    index.delete(id);
  }
}

const PAGE = 24;
export async function reviewList(view, page) {
  const now = { expiresAt: { $gt: new Date() } };
  const reported = { ...now, $or: [{ reports: { $gt: 0 } }, { hidden: true }] };
  const filter = view === "all" ? now : view === "covered" ? { ...now, cover: { $ne: null } } : reported;
  const [rows, count, waiting] = await Promise.all([
    PileNote.find(filter).select("text feeling meToo reports hidden kept cover expiresAt").sort({ hidden: -1, reports: -1, expiresAt: -1, _id: 1 }).skip((page - 1) * PAGE).limit(PAGE).lean(),
    PileNote.countDocuments(filter),
    PileNote.countDocuments(reported),
  ]);
  const covers = new Map((await PileCover.find({ note: { $in: rows.map((row) => row._id) } }).lean()).map((cover) => [cover.note, cover]));
  const planned = new Set((await PileCover.find({ _id: { $gte: dayId() } }).select("_id").lean()).map((cover) => cover._id));
  let emptyDay = Date.now();
  while (planned.has(dayId(emptyDay))) emptyDay += DAY;
  const game = ({ _id, text, cover }) => {
    if (!cover) return null;
    const { _id: day = null, guessed = 0, got = 0, close = [] } = covers.get(_id) ?? {};
    return { hides: text.split(" ").slice(cover.from, cover.to + 1).join(" "), day, guessed, got, close };
  };
  return {
    emptyDay: dayId(emptyDay), count, waiting, page, totalPages: Math.max(1, Math.ceil(count / PAGE)),
    notes: rows.map(({ _id, feeling, text, cover, meToo: too, reports, hidden, kept, expiresAt }) => ({
      id: _id, cover: game({ _id, text, cover }), text, feeling: feeling ?? null, meToo: too, reports, hidden, kept, deletesOn: expiresAt.toISOString().slice(0, 10),
    })),
  };
}

export async function decide(id, action) {
  const done = action === "remove"
    ? await PileNote.findOneAndDelete({ _id: id })
    : await PileNote.findOneAndUpdate({ _id: id }, { $set: { hidden: false, reports: 0, kept: true } });
  if (!done) throw new PileError(404, "GONE", "This note is already gone.");
  if (action === "remove") {
    await PileCover.deleteOne({ note: id });
    index.delete(id);
  }
  else resetIndex();
}
