import mongoose from "mongoose";

// How many people have ever used BlindX. One number: nothing about who they were.
const PsstTotalSchema = new mongoose.Schema({ _id: { type: String, default: "people" }, count: { type: Number, default: 0 } }, { versionKey: false, collection: "psst_totals" });
const PsstTotal = mongoose.models.PsstTotal || mongoose.model("PsstTotal", PsstTotalSchema);

export const readTotal = async () => (await PsstTotal.findById("people").lean())?.count ?? 0;
export const addOne = async () => (await PsstTotal.findByIdAndUpdate("people", { $inc: { count: 1 } }, { upsert: true, returnDocument: "after" }).lean()).count;
