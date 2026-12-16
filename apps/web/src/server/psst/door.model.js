import mongoose from "mongoose";

// Everything about the lock on the admin page: the hash of the key, who is signed in, and
// how many wrong tries there were. Never the key itself, and never an address in the clear.
const PsstDoorSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  salt: String,
  hash: String,
  version: String, // of the key: a new key signs everyone out
  count: Number,
  expiresAt: Date,
}, { versionKey: false, timestamps: false, collection: "psst_door" });

PsstDoorSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const PsstDoor = mongoose.models.PsstDoor || mongoose.model("PsstDoor", PsstDoorSchema);

/** Where the lock keeps its things. Tests use one in memory instead. */
export const store = {
  get: (id) => PsstDoor.findById(id).lean(),
  put: (id, data) => PsstDoor.replaceOne({ _id: id }, data, { upsert: true }),
  add: async (id, by, expiresAt) => {
    const count = () => PsstDoor.findOneAndUpdate({ _id: id }, { $inc: { count: by }, $setOnInsert: { expiresAt } }, { upsert: true, returnDocument: "after" }).lean();
    // Two first tries at the same moment both want to make it: the second one then finds it there.
    return (await count().catch((error) => { if (error?.code !== 11000) throw error; return count(); })).count;
  },
  drop: (id) => PsstDoor.deleteOne({ _id: id }),
  clear: () => PsstDoor.deleteMany({}),
};
