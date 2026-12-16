import crypto from "node:crypto";

import mongoose from "mongoose";

export const TOPICS = ["safety", "law", "privacy", "broken", "idea", "sponsor", "other"];

// What someone wrote on the contact or sponsors page. No address and no browser, only what they typed.
const PsstNoteSchema = new mongoose.Schema({
  _id: { type: String, default: () => crypto.randomUUID() },
  topic: { type: String, required: true, enum: TOPICS },
  text: { type: String, required: true, maxlength: 2000 },
  brand: { type: String, maxlength: 80 }, // these two only from sponsors
  link: { type: String, maxlength: 250 },
  email: { type: String, maxlength: 254 },
  at: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
}, { versionKey: false, timestamps: false, collection: "psst_notes" });

PsstNoteSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.PsstNote || mongoose.model("PsstNote", PsstNoteSchema);
