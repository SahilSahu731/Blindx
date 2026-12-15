import crypto from "node:crypto";

import express from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { z } from "zod";

import { FEELINGS, REPLIES } from "../../../public/you-too/feelings.js";
import { warmUp } from "./meaning.js";
import { chooseCover, guessCover, todaysCover } from "./covers.js";
import { addNote, answerOutcome, meToo, myNotes, PileError, removeNotes, reply, report, sample } from "./service.js";

const router = express.Router();

// IP addresses are used for limits only, held in this process's memory, and never
// written to the database or the logs.
const limit = (windowMs, max) => rateLimit({
  windowMs, limit: max, standardHeaders: "draft-8", legacyHeaders: false,
  message: { success: false, code: "SLOW_DOWN", error: "That's a lot at once. Take a breath and try again in a while." },
});
const HOUR = 60 * 60 * 1000;
const writeLimit = limit(HOUR, Number(process.env.PILE_NOTES_PER_HOUR || 20));
const tapLimit = limit(HOUR, 120);
const mineLimit = limit(15 * 60 * 1000, 60);

// One tap per note per visitor per day. The salt is random, rotates daily and is never
// saved, so these marks cannot be turned back into addresses afterwards.
let salt = crypto.randomBytes(32);
let marks = new Set();
setInterval(() => { salt = crypto.randomBytes(32); marks = new Set(); }, 24 * HOUR).unref();
const firstTime = (req, action) => {
  const mark = crypto.createHmac("sha256", salt).update(`${ipKeyGenerator(req.ip || "")}|${action}|${req.params.id}`).digest("base64");
  if (marks.has(mark)) return false;
  if (marks.size > 200_000) marks = new Set();
  marks.add(mark);
  return true;
};

const key = z.string().regex(/^[\w-]{32}$/);
const feeling = z.enum(Object.keys(FEELINGS));
const word = z.number().int().min(0).max(140);
const bodies = {
  note: z.object({ text: z.string().max(2000), keys: z.array(key).max(100).default([]), feeling: feeling.nullish() }).strict(),
  reply: z.object({ reply: z.enum(Object.keys(REPLIES)) }).strict(),
  outcome: z.object({ key, outcome: z.enum(["still", "passed"]) }).strict(),
  cover: z.object({ key, cover: z.object({ from: word, to: word }).strict().nullable() }).strict(),
  guess: z.object({ id: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), guess: z.string().max(120).nullable() }).strict(),
  keys: z.object({ keys: z.array(key).min(1).max(100) }).strict(),
};
const id = z.string().uuid();

const handle = (work) => async (req, res) => {
  try {
    res.json({ success: true, ...(await work(req, res)) });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ success: false, code: "INVALID", error: "That request didn't look right." });
    if (error instanceof PileError) return res.status(error.status).json({ success: false, code: error.code, error: error.message });
    // Never log the error's payload: a database error can contain the note itself.
    console.error("Pile request failed:", error?.name || "Error");
    return res.status(500).json({ success: false, code: "FAILED", error: "Something broke on our side. Your note may not be saved." });
  }
  return undefined;
};

router.get("/", handle(async (req) => {
  // Load the model while the visitor is still writing.
  warmUp().catch((error) => console.error("Matching model unavailable. Run: npm run pile:model.", error?.name));
  const wanted = feeling.optional().parse(req.query.feeling);
  return wanted ? sample(wanted) : { ...(await sample()), cover: await todaysCover() };
}));
router.post("/notes", writeLimit, handle(async (req, res) => {
  const { text, keys, feeling: felt } = bodies.note.parse(req.body);
  const note = await addNote(text, keys, felt ?? null);
  res.status(201);
  return note;
}));
router.post("/cover", mineLimit, handle(async (req) => {
  const { key: own, cover } = bodies.cover.parse(req.body);
  await chooseCover(own, cover);
  return {};
}));
router.post("/guess", tapLimit, handle(async (req) => {
  const { id: day, guess } = bodies.guess.parse(req.body);
  // Everyone can see the answer; only a visitor's first guess of the day is counted.
  return guessCover(day, guess, () => firstTime(req, `guess-${day}`));
}));
router.post("/mine", mineLimit, handle(async (req) => ({ notes: await myNotes(bodies.keys.parse(req.body).keys) })));
router.post("/outcome", mineLimit, handle(async (req) => {
  const { key: own, outcome } = bodies.outcome.parse(req.body);
  await answerOutcome(own, outcome);
  return {};
}));
router.post("/remove", mineLimit, handle(async (req) => ({ removed: await removeNotes(bodies.keys.parse(req.body).keys) })));
router.post("/notes/:id/me-too", tapLimit, handle(async (req) => {
  id.parse(req.params.id);
  if (!firstTime(req, "me-too")) throw new PileError(409, "ALREADY", "You've already said you too on this one today.");
  return { meToo: await meToo(req.params.id) };
}));
router.post("/notes/:id/reply", tapLimit, handle(async (req) => {
  id.parse(req.params.id);
  const { reply: choice } = bodies.reply.parse(req.body);
  if (!firstTime(req, "reply")) throw new PileError(409, "ALREADY", "You've already left a note here today.");
  await reply(req.params.id, choice);
  return {};
}));
router.post("/notes/:id/report", tapLimit, handle(async (req) => {
  id.parse(req.params.id);
  if (firstTime(req, "report")) await report(req.params.id);
  return {};
}));

export default router;
