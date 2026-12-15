import crypto from "node:crypto";

import { agrees, embed, isCrisis, pack, unpack } from "./meaning.js";
import PileNote from "./note.model.js";
import { questionFor, today } from "./questions.js";
import { check, normalize } from "./safety.js";

export const KEEP_DAYS = 30;
export const REPORTS_TO_HIDE = 2;
const DAY = 24 * 60 * 60 * 1000;
const REFRESH_MS = 60 * 1000;

export class PileError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const hashKey = (key) => crypto.createHash("sha256").update(`pile:${key}`).digest("hex");
const expiry = (now = Date.now()) => new Date((Math.floor(now / DAY) + KEEP_DAYS + 1) * DAY);

// Every visible note is compared in memory. That is fast for tens of thousands of
// notes in one process; beyond that this needs a vector index.
let index = new Map();
let refreshedAt = 0;
let refreshing = null;
const live = (note) => note.expiresAt.getTime() > Date.now();
const remember = (note) => index.set(note._id, {
  id: note._id, text: note.text, asked: note.asked ?? null, vector: unpack(note.vector), expiresAt: note.expiresAt, meToo: note.meToo, keyHash: note.keyHash,
});

async function refresh() {
  const notes = await PileNote.find({ hidden: false, expiresAt: { $gt: new Date() } }).lean();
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

const shown = ({ id, text, meToo, asked }) => ({ id, text, meToo, ...(asked ? { question: questionFor(asked) } : {}) });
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
    // An answer only makes sense beside other answers to the same question.
    if (note.asked === target.asked && !ownHashes.has(note.keyHash)) scored.push({ note, score: await agrees(target, note) });
  }
  return scored
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ note }) => note);
}
const summary = (matches) => ({ total: matches.length, matches: matches.slice(0, 12).map(shown) });

export async function addNote(value, keys = [], asked = null) {
  if (asked && asked !== today().id) throw new PileError(409, "NEW_DAY", "A new question just arrived. Have a look at that one.");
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
  const found = await matching({ text, vector, asked }, own);
  const note = await PileNote.create({ text, asked, vector: pack(vector), keyHash: hashKey(key), expiresAt: expiry() });
  remember(note);
  return { id: note._id, key, text, ...summary(found) };
}

export async function myNotes(keys) {
  const hashes = keys.map(hashKey);
  const own = new Set(hashes);
  const saved = new Map((await PileNote.find({ keyHash: { $in: hashes }, expiresAt: { $gt: new Date() } }).lean()).map((note) => [note.keyHash, note]));
  return Promise.all(hashes.map(async (hash) => {
    const note = saved.get(hash);
    if (!note) return { alive: false, total: 0, meToo: 0, matches: [] };
    const vector = unpack(note.vector.buffer ?? note.vector);
    return { alive: true, hidden: note.hidden, meToo: note.meToo, ...summary(await matching({ text: note.text, vector, asked: note.asked ?? null }, own)) };
  }));
}

export async function removeNotes(keys) {
  const hashes = keys.map(hashKey);
  const { deletedCount } = await PileNote.deleteMany({ keyHash: { $in: hashes } });
  for (const [id, note] of index) if (hashes.includes(note.keyHash)) index.delete(id);
  return deletedCount;
}

export async function sample(size = 60) {
  const now = today();
  const all = await notes();
  // Today's answers stay hidden here: you see them by answering.
  const open = all.filter((note) => note.asked !== now.id);
  return { total: open.length, notes: shuffle(open).slice(0, size).map(shown), today: { ...now, answers: all.length - open.length } };
}

export async function todaysAnswers(keys, size = 12) {
  const now = today();
  const own = new Set(keys.map(hashKey));
  if (!await PileNote.exists({ asked: now.id, keyHash: { $in: [...own] } })) {
    throw new PileError(403, "ANSWER_FIRST", "Answer today's question to see what others said.");
  }
  const others = (await notes()).filter((note) => note.asked === now.id && !own.has(note.keyHash));
  return { ...now, total: others.length, notes: shuffle(others).slice(0, size).map(shown) };
}

export async function meToo(id) {
  const note = await PileNote.findOneAndUpdate({ _id: id, hidden: false, expiresAt: { $gt: new Date() } }, { $inc: { meToo: 1 } }, { returnDocument: "after" }).lean();
  if (!note) throw new PileError(404, "GONE", "This note isn't in the pile any more.");
  if (index.has(id)) index.get(id).meToo = note.meToo;
  return note.meToo;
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
  const filter = view === "all" ? now : reported;
  const [rows, count, waiting] = await Promise.all([
    PileNote.find(filter).select("text asked meToo reports hidden kept expiresAt").sort({ hidden: -1, reports: -1, expiresAt: -1, _id: 1 }).skip((page - 1) * PAGE).limit(PAGE).lean(),
    PileNote.countDocuments(filter),
    PileNote.countDocuments(reported),
  ]);
  return {
    count, waiting, page, totalPages: Math.max(1, Math.ceil(count / PAGE)),
    notes: rows.map(({ _id, asked, text, meToo: too, reports, hidden, kept, expiresAt }) => ({
      id: _id, text, meToo: too, reports, hidden, kept, deletesOn: expiresAt.toISOString().slice(0, 10), question: asked ? questionFor(asked) : null,
    })),
  };
}

export async function decide(id, action) {
  const done = action === "remove"
    ? await PileNote.findOneAndDelete({ _id: id })
    : await PileNote.findOneAndUpdate({ _id: id }, { $set: { hidden: false, reports: 0, kept: true } });
  if (!done) throw new PileError(404, "GONE", "This note is already gone.");
  if (action === "remove") index.delete(id);
  else resetIndex();
}
