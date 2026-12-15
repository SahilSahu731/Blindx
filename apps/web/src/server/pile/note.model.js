import crypto from "node:crypto";
import mongoose from "mongoose";

import { FEELINGS } from "../../../public/you-too/feelings.js";

// Deliberately absent: user, session, IP, user agent, location and any exact time.
// `_id` is random because a default ObjectId contains the second it was created.
const PileNoteSchema = new mongoose.Schema({
  _id: { type: String, default: () => crypto.randomUUID() },
  text: { type: String, required: true, maxlength: 140 },
  feeling: { type: String, default: null, enum: [...Object.keys(FEELINGS), null] },
  vector: { type: Buffer, required: true },
  keyHash: { type: String, required: true, unique: true, immutable: true },
  meToo: { type: Number, default: 0, min: 0 },
  // How often each fixed reply was left, and nothing about who left it.
  replies: { type: Map, of: Number, default: () => ({}) },
  // The writer's own answer, a week later, to "Is it still true?".
  outcome: { type: String, default: null, enum: ["still", "passed", null] },
  // Words the writer agreed to hide so strangers can guess them, as word positions.
  cover: { type: { _id: false, from: Number, to: Number }, default: null },
  reports: { type: Number, default: 0, min: 0 },
  hidden: { type: Boolean, default: false },
  // A reviewer allowed it, so reports alone no longer hide it.
  kept: { type: Boolean, default: false },
  // Midnight UTC, so it reveals the day at most.
  expiresAt: { type: Date, required: true },
}, { versionKey: false, timestamps: false, collection: "pile_notes" });

PileNoteSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.PileNote || mongoose.model("PileNote", PileNoteSchema);
