import crypto from "node:crypto";
import mongoose from "mongoose";

// Deliberately absent: user, session, IP, user agent, location and any exact time.
// `_id` is random because a default ObjectId contains the second it was created.
const PileNoteSchema = new mongoose.Schema({
  _id: { type: String, default: () => crypto.randomUUID() },
  text: { type: String, required: true, maxlength: 140 },
  // Day of the daily question this answers, or null for a free thought.
  asked: { type: String, default: null, match: /^\d{4}-\d{2}-\d{2}$/ },
  vector: { type: Buffer, required: true },
  keyHash: { type: String, required: true, unique: true, immutable: true },
  meToo: { type: Number, default: 0, min: 0 },
  reports: { type: Number, default: 0, min: 0 },
  hidden: { type: Boolean, default: false },
  // A reviewer allowed it, so reports alone no longer hide it.
  kept: { type: Boolean, default: false },
  // Midnight UTC, so it reveals the day at most.
  expiresAt: { type: Date, required: true },
}, { versionKey: false, timestamps: false, collection: "pile_notes" });

PileNoteSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.PileNote || mongoose.model("PileNote", PileNoteSchema);
