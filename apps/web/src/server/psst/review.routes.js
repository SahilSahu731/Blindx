import express from "express";
import { z } from "zod";

import { authorize, authorizeAdminScope, protect } from "../middlewares/auth.middleware.js";
import { writeAuditEvent } from "../utils/audit.js";
import { blockReported, isActive } from "./live.js";
import PsstReport from "./report.model.js";

// Administrators only. Reports hold the last messages of a chat and no identity.
const router = express.Router();
router.use(protect, authorize("admin"), authorizeAdminScope("operations", "super-admin"));

const id = z.string().uuid();
const choice = z.object({ action: z.enum(["block", "close"]) }).strict();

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
  const [rows, count] = await Promise.all([PsstReport.find(now, { "media.data": 0 }).sort({ day: -1, _id: 1 }).limit(50).lean(), PsstReport.countDocuments(now)]);
  return [200, { count, reports: rows.map(({ _id, reason, messages, drawing = [], media = [], day }) => ({ id: _id, reason, messages, drawing, media: media.map(({ kind }) => kind), day, canBlock: isActive(_id) })) }];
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
  if (action === "close" && !(await PsstReport.deleteOne({ _id: reportId })).deletedCount) return [404, { error: "This report is already gone." }];
  await writeAuditEvent(req, `psst.report.${action}`, "success", { metadata: { reportId } });
  return [200, { action }];
}));

export default router;
