import mongoose from "mongoose";

import { FEELINGS } from "../../../public/you-too/feelings.js";

// One covered note a day, the same for everyone. Holds no guesser's identity: wrong guesses
// are only counted, and a few close ones are kept to show beside the answer.
const PileCoverSchema = new mongoose.Schema({
  _id: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
  note: { type: String, required: true, unique: true },
  before: { type: String, default: "" },
  hidden: { type: String, required: true },
  after: { type: String, default: "" },
  feeling: { type: String, default: null, enum: [...Object.keys(FEELINGS), null] },
  guessed: { type: Number, default: 0 },
  got: { type: Number, default: 0 },
  close: { type: [String], default: [] },
  expiresAt: { type: Date, required: true },
}, { versionKey: false, timestamps: false, collection: "pile_covers" });

PileCoverSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.PileCover || mongoose.model("PileCover", PileCoverSchema);
