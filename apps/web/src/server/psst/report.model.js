import crypto from "node:crypto";

import mongoose from "mongoose";

export const REASONS = ["sexual", "minor", "threat", "hate", "scam", "other"];

// The only thing a chat can leave behind, and only when one of the two people reports it.
const PsstReportSchema = new mongoose.Schema({
  _id: { type: String, default: () => crypto.randomUUID() },
  reason: { type: String, required: true, enum: REASONS },
  messages: { type: [{ _id: false, by: { type: String, enum: ["reporter", "reported"] }, text: String }], default: [] },
  drawing: { type: [{ _id: false, by: { type: String, enum: ["reporter", "reported"] }, points: [Number] }], default: [] },
  media: { type: [{ _id: false, kind: { type: String, enum: ["photo", "voice"] }, type: { type: String }, data: Buffer }], default: [] },
  day: { type: String, required: true },
  held: { type: Boolean }, // kept longer, because the police or a child-safety body may need it
  expiresAt: { type: Date, required: true },
}, { versionKey: false, timestamps: false, collection: "psst_reports" });

PsstReportSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.PsstReport || mongoose.model("PsstReport", PsstReportSchema);
