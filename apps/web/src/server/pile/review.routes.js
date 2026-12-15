import express from "express";
import { z } from "zod";

import { authorize, authorizeAdminScope, protect } from "../middlewares/auth.middleware.js";
import { writeAuditEvent } from "../utils/audit.js";
import { clearGuesses, schedule, unschedule } from "./covers.js";
import { decide, PileError, reviewList } from "./service.js";

// The only part of the pile that uses Curevo accounts: administrators, never writers.
const router = express.Router();
router.use(protect, authorize("admin"), authorizeAdminScope("operations", "super-admin"));

const list = z.object({ view: z.enum(["reported", "covered", "all"]).default("reported"), page: z.coerce.number().int().min(1).max(10_000).default(1) });
const ACTIONS = { keep: (note) => decide(note, "keep"), remove: (note) => decide(note, "remove"), schedule, unschedule, clear: clearGuesses };
const choice = z.object({ action: z.enum(Object.keys(ACTIONS)) }).strict();
const id = z.string().uuid();

const handle = (work) => async (req, res) => {
  try {
    return res.json({ success: true, ...(await work(req)) });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ success: false, error: "Invalid review request", requestId: req.id });
    if (error instanceof PileError) return res.status(error.status).json({ success: false, error: error.message, requestId: req.id });
    console.error("Pile review failed:", error?.name || "Error");
    return res.status(500).json({ success: false, error: "The review could not be completed", requestId: req.id });
  }
};

router.get("/", handle((req) => {
  const { view, page } = list.parse(req.query);
  return reviewList(view, page);
}));
router.post("/:id", handle(async (req) => {
  const noteId = id.parse(req.params.id);
  const { action } = choice.parse(req.body);
  const day = await ACTIONS[action](noteId);
  // Records who decided what, never the note's words.
  await writeAuditEvent(req, `pile.note.${action}`, "success", { metadata: { noteId } });
  return { action, ...(action === "schedule" ? { day } : {}) };
}));

export default router;
