import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import mongoose from "mongoose";

import AuditEvent from "../models/auditEvent.model.js";
import User from "../models/user.model.js";

// Runs against a throwaway database only: the name must contain "pile_test".
const url = process.env.PILE_TEST_DB;
if (url && !/pile_test/.test(url)) throw new Error("PILE_TEST_DB must name a throwaway database");
const db = (name, run) => test(name, { skip: url ? false : "set PILE_TEST_DB to run" }, run);
const connection = url?.replace("pile_test", "pile_test_hooks");

before(async () => {
  if (!connection) return;
  await mongoose.connect(connection);
  await mongoose.connection.dropDatabase();
});
after(async () => {
  if (!connection) return;
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

db("passwords are hashed once and never stored as typed", async () => {
  const typed = "a-long-test-passphrase";
  const { _id } = await User.create({ name: "Hook Test", email: "hooks@example.com", password: typed });
  const stored = await User.findById(_id).select("+password");
  assert.match(stored.password, /^\$2[aby]\$/);
  assert.equal(await stored.comparePassword(typed), true);

  const before = stored.password;
  stored.name = "Renamed";
  await stored.save();
  assert.equal((await User.findById(_id).select("+password")).password, before, "saving other fields must not hash again");
});

db("audit events cannot be changed or deleted", async () => {
  const event = await AuditEvent.create({ type: "hook.test", outcome: "success", expiresAt: new Date(Date.now() + 60_000) });
  const filter = { _id: event._id };
  const change = { $set: { outcome: "failure" } };
  for (const attempt of [
    () => AuditEvent.updateOne(filter, change),
    () => AuditEvent.updateMany(filter, change),
    () => AuditEvent.findOneAndUpdate(filter, change),
    () => AuditEvent.deleteOne(filter),
    () => AuditEvent.deleteMany(filter),
    () => AuditEvent.findOneAndDelete(filter),
  ]) await assert.rejects(attempt, { name: "ImmutableAuditEvent" });
  assert.equal((await AuditEvent.findById(event._id)).outcome, "success");
});
