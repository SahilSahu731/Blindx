import express from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";

import { writeAuditEvent } from "../utils/audit.js";
import PsstNote, { TOPICS } from "./note.model.js";

const DAYS = 90; // the privacy page says this too
const FULL = 2000; // so nobody can fill the database
const URGENT = ["safety", "law"];
const SAVED = "Your message could not be sent. Please try again.";

const note = z.object({
  topic: z.enum(TOPICS),
  text: z.string().trim().min(10, "Please write a little more, so we can help.").max(2000, "That's too long. Please keep it under 2,000 characters."),
  email: z.union([z.literal(""), z.string().trim().max(254).email("That email address doesn't look right.")]).default(""),
}).strict();

const handle = (work) => async (req, res) => {
  try {
    const [status, body] = await work(req);
    return res.status(status).json({ success: status < 400, ...body });
  } catch (error) {
    console.error("Psst contact failed:", error?.name || "Error");
    return res.status(500).json({ success: false, error: SAVED, requestId: req.id });
  }
};

/** Anyone can write, without an account. `limit` is how many an address may send in an hour. */
export const makeContact = ({ limit = 5 } = {}) => {
  const routes = express.Router();
  const slow = rateLimit({
    windowMs: 60 * 60 * 1000, limit, standardHeaders: "draft-8", legacyHeaders: false, skipFailedRequests: true,
    message: { success: false, error: "You've sent a few messages already. Please wait an hour." },
  });
  routes.post("/", slow, handle(async (req) => {
    const asked = note.safeParse(req.body);
    if (!asked.success) return [400, { error: asked.error.issues[0].code === "invalid_value" ? "Pick what it's about first." : asked.error.issues[0].message }];
    const { topic, text, email } = asked.data;
    // Safety and the law still get through when the rest is full.
    if (await PsstNote.countDocuments() >= FULL * (URGENT.includes(topic) ? 2 : 1)) return [503, { error: "Our inbox is full right now. Please try again in a few days." }];
    const now = Date.now();
    await PsstNote.create({ topic, text, ...(email && { email }), at: new Date(now), expiresAt: new Date(now + DAYS * 24 * 60 * 60 * 1000) });
    return [201, {}];
  }));
  return routes;
};

// Behind the key, see door.js.
export const notes = express.Router();
notes.get("/", handle(async () => {
  const now = { expiresAt: { $gt: new Date() } };
  const some = (where) => PsstNote.find({ ...now, ...where }).sort({ at: -1 }).limit(50).lean();
  const [urgent, others, count] = await Promise.all([some({ topic: { $in: URGENT } }), some({ topic: { $nin: URGENT } }), PsstNote.countDocuments(now)]);
  return [200, { count, notes: [...urgent, ...others].map(({ _id, topic, text, email = "", at }) => ({ id: _id, topic, text, email, at })) }];
}));
notes.post("/:id/delete", handle(async (req) => {
  const id = z.string().uuid().safeParse(req.params.id);
  if (!id.success || !(await PsstNote.deleteOne({ _id: id.data })).deletedCount) return [404, { error: "This message is already gone." }];
  await writeAuditEvent(req, "psst.note.delete", "success", { metadata: { noteId: id.data } });
  return [200, {}];
}));
