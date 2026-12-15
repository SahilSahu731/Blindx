import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";

import mongoose from "mongoose";

import PileNote from "../pile/note.model.js";
import { QUESTIONS, questionFor, today } from "../pile/questions.js";
import { check, normalize } from "../pile/safety.js";

test("word rules sort notes correctly", () => {
  assert.equal(check("I miss my dog"), null);
  assert.equal(check("मुझे घर की याद आती है"), null);
  assert.equal(check("  "), "LENGTH");
  assert.equal(check("!!!"), "LENGTH");
  assert.equal(check("a".repeat(141)), "LENGTH");
  assert.equal(check("I want to kill myself"), "CRISIS");
  assert.equal(check(`${"so tired ".repeat(30)} I want to die`), "CRISIS");
  assert.equal(check("i want to k\u200bill my\u200dself"), "CRISIS", "hidden characters");
  for (const text of ["text me @sahil", "a@b.com", "call 98765 43210", "see example.com", "my name is Priya"]) assert.equal(check(text), "PRIVATE", text);
  assert.equal(check("go kys"), "ABUSE");
  assert.equal(normalize("ｈｉ\n‮there"), "hi there");
});

test("the note record has no field that could identify a writer", () => {
  assert.deepEqual(Object.keys(PileNote.schema.paths).sort(), ["_id", "asked", "expiresAt", "hidden", "kept", "keyHash", "meToo", "reports", "text", "vector"]);
  const id = new PileNote({ text: "x" })._id;
  assert.match(id, /^[0-9a-f-]{36}$/, "random id, not a timestamped ObjectId");
});

test("everyone gets one question a day, and a new one tomorrow", () => {
  const noon = Date.parse("2026-12-15T12:00:00Z");
  assert.deepEqual(today(noon), today(noon + 11 * 3_600_000));
  assert.notEqual(today(noon).question, today(noon + 86_400_000).question);
  assert.equal(new Set(QUESTIONS).size, QUESTIONS.length);
  for (let i = 0; i < 400; i += 1) assert.ok(questionFor(today(noon + i * 86_400_000).id));
});

// Needs a throwaway database and the matching model:
//   PILE_TEST_DB=mongodb://127.0.0.1:27117/pile_test npm test
const uri = process.env.PILE_TEST_DB;
const api = (name, work) => test(name, { skip: uri ? false : "set PILE_TEST_DB to run" }, work);
let server;
let base;
let resetIndex;
let csrf;

const call = async (path, body, { token = csrf.token } = {}) => {
  const response = await fetch(`${base}${path}`, body === undefined ? {} : {
    method: "POST", body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", "X-CSRF-Token": token, Cookie: csrf.cookie, Origin: "http://localhost:3000" },
  });
  return { status: response.status, ...(await response.json()) };
};
const write = (text, keys = []) => call("/api/pile/notes", { text, keys });

before(async () => {
  if (!uri) return;
  assert.match(uri, /pile_test/, "refusing to run against a database not named pile_test");
  process.env.CLIENT_URL = "http://localhost:3000";
  process.env.SESSION_SECRET ||= "pile-test-only-".repeat(3);
  process.env.RATE_LIMIT_MAX = "5000";
  process.env.PILE_NOTES_PER_HOUR = "60";
  await mongoose.connect(uri);
  const { createApplication } = await import("../index.js");
  ({ resetIndex } = await import("../pile/service.js"));
  server = createApplication().listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  const response = await fetch(`${base}/api/auth/csrf`);
  csrf = { cookie: response.headers.get("set-cookie").split(";")[0], token: (await response.json()).csrfToken };
});
beforeEach(async () => { if (uri) { await PileNote.deleteMany({}); resetIndex(); } });
after(async () => {
  if (!uri) return;
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  server.closeAllConnections();
  server.close();
});

api("strangers with the same thought find each other, in any language", async () => {
  const first = await write("Odio mi trabajo");
  assert.equal(first.status, 201);
  assert.equal(first.total, 0);
  const second = await write("I hate my job");
  assert.equal(second.total, 1);
  assert.equal(second.matches[0].text, "Odio mi trabajo");
  assert.equal((await write("I love my job")).total, 0);
  const { notes } = await call("/api/pile/mine", { keys: [first.key] });
  assert.equal(notes[0].total, 1, "the first writer learns about the second later");
});

api("your own notes are never counted as someone else", async () => {
  const mine = await write("I hate my job");
  assert.equal((await write("I can't stand going to work anymore", [mine.key])).total, 0);
});

api("what is stored and returned never exposes the writer or their key", async () => {
  const { key, id } = await write("I miss the old me");
  const stored = JSON.stringify(await PileNote.collection.findOne({ _id: id }));
  assert.ok(!stored.includes(key));
  assert.ok(!stored.includes("127.0.0.1"));
  const { expiresAt } = await PileNote.findById(id);
  assert.equal(expiresAt.getTime() % 86_400_000, 0, "day only, no exact time");
  const listed = await call("/api/pile");
  assert.deepEqual(Object.keys(listed.notes[0]).sort(), ["id", "meToo", "text"]);
});

api("crisis, private and abusive notes are refused and not saved", async () => {
  for (const [text, code] of [["I want to die", "CRISIS"], ["je ne veux plus vivre", "CRISIS"], ["add me @someone", "PRIVATE"], ["go kys", "ABUSE"], ["", "LENGTH"]]) {
    const result = await write(text);
    assert.deepEqual([result.status, result.code], [422, code], text);
  }
  assert.equal(await PileNote.countDocuments(), 0);
});

api("me too counts once per visitor, and two reports hide a note", async () => {
  const { id, key } = await write("I rehearse phone calls before making them");
  assert.equal((await call(`/api/pile/notes/${id}/me-too`, {})).meToo, 1);
  assert.equal((await call(`/api/pile/notes/${id}/me-too`, {})).status, 409);
  await call(`/api/pile/notes/${id}/report`, {});
  await call(`/api/pile/notes/${id}/report`, {});
  assert.equal((await call("/api/pile")).total, 1, "one visitor cannot hide a note alone");
  const { report } = await import("../pile/service.js");
  await report(id);
  assert.equal((await call("/api/pile")).total, 0);
  assert.equal((await call("/api/pile/mine", { keys: [key] })).notes[0].hidden, true);
});

api("only the key holder can tear a note up, and it is really deleted", async () => {
  const { key } = await write("I keep every birthday card");
  assert.equal((await call("/api/pile/remove", { keys: ["x".repeat(32)] })).removed, 0);
  assert.equal((await call("/api/pile/remove", { keys: [key] })).removed, 1);
  assert.equal(await PileNote.countDocuments(), 0);
  assert.equal((await call("/api/pile")).total, 0);
});

api("today's answers are hidden until you answer, and match only each other", async () => {
  const day = today().id;
  const answer = (text, keys = []) => call("/api/pile/notes", { text, keys, asked: day });
  const free = await write("my knee hurts");
  const first = await answer("my knee hurts");
  assert.equal(first.total, 0, "an answer does not match a free thought");
  const pile = await call("/api/pile");
  assert.deepEqual([pile.total, pile.today.answers, pile.today.id], [1, 1, day]);
  assert.ok(!JSON.stringify(pile).includes(first.id), "the answer is not leaked");
  const denied = await call("/api/pile/today", { keys: [free.key] });
  assert.deepEqual([denied.status, denied.code, denied.notes], [403, "ANSWER_FIRST", undefined]);
  const second = await answer("me duele la rodilla");
  assert.equal(second.total, 1);
  assert.deepEqual((await call("/api/pile/today", { keys: [second.key] })).notes.map((note) => note.text), ["my knee hurts"]);
  assert.equal((await call("/api/pile/notes", { text: "late answer", asked: "2020-01-01" })).code, "NEW_DAY");

  await PileNote.updateOne({ _id: first.id }, { $set: { asked: "2026-01-05" } });
  resetIndex();
  const later = (await call("/api/pile")).notes.find((note) => note.id === first.id);
  assert.equal(later.question, questionFor("2026-01-05"), "old answers join the pile with their question");
});

api("only an administrator can review notes, and decisions stick", async () => {
  const { default: User } = await import("../models/user.model.js");
  const { default: Session } = await import("../models/session.model.js");
  const { default: AuditEvent } = await import("../models/auditEvent.model.js");
  const { hashToken } = await import("../utils/security.js");
  const { report } = await import("../pile/service.js");
  const signIn = async (role, adminScope) => {
    const user = await User.create({ name: "Test", email: `${role}.${adminScope || "none"}@example.com`, provider: "google", role, adminScope });
    const raw = `${role}-${adminScope}-session`;
    await Session.create({ userId: user._id, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + 60_000) });
    return raw;
  };
  const review = async (session, id = "", body) => {
    const response = await fetch(`${base}/api/pile/review${id && `/${id}`}`, {
      method: body ? "POST" : "GET", body: body && JSON.stringify(body),
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf.token, Cookie: `${csrf.cookie}; curevo_session=${session || ""}`, Origin: "http://localhost:3000" },
    });
    return { status: response.status, ...(await response.json()) };
  };
  const bad = await write("something a reviewer should look at");
  const fine = await write("I talk to my plants every morning");
  for (const { id } of [bad, fine]) { await report(id); await report(id); }

  assert.equal((await review()).status, 401);
  assert.equal((await review(await signIn("patient"))).status, 403);
  assert.equal((await review(await signIn("admin", "compliance"))).status, 403);
  const admin = await signIn("admin", "operations");
  const queue = await review(admin);
  assert.deepEqual([queue.status, queue.count], [200, 2]);
  assert.ok(!JSON.stringify(queue).includes("keyHash"));

  assert.equal((await review(admin, bad.id, { action: "remove" })).status, 200);
  assert.equal(await PileNote.exists({ _id: bad.id }), null);
  assert.equal((await review(admin, bad.id, { action: "remove" })).status, 404);
  assert.equal((await review(admin, fine.id, { action: "keep" })).status, 200);
  await report(fine.id); await report(fine.id); await report(fine.id);
  assert.deepEqual((await call("/api/pile")).notes.map((note) => note.id), [fine.id], "a kept note cannot be hidden again by reports");
  assert.equal((await review(admin)).count, 1, "but it returns to the queue");

  const audit = await AuditEvent.find({ type: /^pile/ }).lean();
  assert.equal(audit.length, 2);
  assert.ok(!JSON.stringify(audit).includes("plants"), "the audit log never holds note text");
});

api("expired notes disappear, and bad requests are refused", async () => {
  const { id } = await write("I still sleep with a nightlight");
  await PileNote.updateOne({ _id: id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
  resetIndex();
  assert.equal((await call("/api/pile")).total, 0);
  assert.equal((await call("/api/pile/notes", { text: { $gt: "" } })).status, 400);
  assert.equal((await call("/api/pile/notes", { text: "hi there", extra: 1 })).status, 400);
  assert.equal((await call("/api/pile/notes/not-an-id/me-too", {})).status, 400);
  assert.equal((await call("/api/pile/notes", { text: "hello there" }, { token: "wrong" })).status, 403);
});
