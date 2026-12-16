import express from "express";
import { z } from "zod";

import { writeAuditEvent } from "../utils/audit.js";
import { blockReported, isActive, numbers } from "./live.js";
import PsstReport from "./report.model.js";

// Behind the key, see door.js. Reports hold the last messages of a chat and no identity.
const router = express.Router();

const id = z.string().uuid();
const choice = z.object({ action: z.enum(["block", "hold", "close"]) }).strict();

const URGENT = ["minor", "threat"];
const YEAR = 365 * 24 * 60 * 60 * 1000;

const handle = (work) => async (req, res) => {
  try {
    const [status, body] = await work(req);
    return res.status(status).json({ success: status < 400, ...body });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ success: false, error: "Invalid review request", requestId: req.id });
    console.error("Chat review failed:", error?.name || "Error");
    return res.status(500).json({ success: false, error: "The review could not be completed", requestId: req.id });
  }
};

router.get("/", handle(async () => {
  const now = { expiresAt: { $gt: new Date() } };
const some = (where, limit) => PsstReport.find({ ...now, ...where }, { "media.data": 0 }).sort({ day: -1, _id: 1 }).limit(limit).lean();
  // The ones that can't wait come first, however many others there are.
  const [urgent, others, count] = await Promise.all([some({ reason: { $in: URGENT } }, 50), some({ reason: { $nin: URGENT } }, 50), PsstReport.countDocuments(now)]);
  const rows = [...urgent, ...others].slice(0, 50);
  return [200, { ...numbers(), count, reports: rows.map(({ _id, reason, messages, drawing = [], media = [], day, held = false, expiresAt }) => ({ id: _id, reason, messages, drawing, media: media.map(({ kind }) => kind), day, held, until: expiresAt, canBlock: isActive(_id) })) }];
}));
// One photo or voice message, only when a reviewer asks to see it.
router.get("/:id/media/:at", handle(async (req) => {
  const report = await PsstReport.findById(id.parse(req.params.id), { media: 1 }).lean();
  const media = report?.media?.[z.coerce.number().int().min(0).max(9).parse(req.params.at)];
  return media ? [200, { type: media.type, data: media.data.toString("base64") }] : [404, { error: "This report is already gone." }];
}));
router.post("/:id", handle(async (req) => {
  const reportId = id.parse(req.params.id);
  const { action } = choice.parse(req.body);
  if (action === "block" && !blockReported(reportId)) return [409, { error: "It's too late to block this person. Blocks only work for a day after the report." }];
  // Kept for a year from today, then deleted like the rest.
  if (action === "hold" && !(await PsstReport.updateOne({ _id: reportId, held: { $ne: true } }, { held: true, expiresAt: new Date(Date.now() + YEAR) })).matchedCount) return [409, { error: "This report is already kept, or already gone." }];
  if (action === "close" && !(await PsstReport.deleteOne({ _id: reportId })).deletedCount) return [404, { error: "This report is already gone." }];
  await writeAuditEvent(req, `psst.report.${action}`, "success", { metadata: { reportId } });
  return [200, { action }];
}));

export default router;
