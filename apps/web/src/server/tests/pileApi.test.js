import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";

import mongoose from "mongoose";

import { FEELINGS, REPLIES, repliesFor } from "../../../public/you-too/feelings.js";
import PileNote from "../pile/note.model.js";
import PileCover from "../pile/cover.model.js";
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
  assert.deepEqual(Object.keys(PileNote.schema.paths).sort(), ["_id", "cover", "expiresAt", "feeling", "hidden", "kept", "keyHash", "meToo", "outcome", "replies", "replies.$*", "reports", "text", "vector"]);
  const id = new PileNote({ text: "x" })._id;
  assert.match(id, /^[0-9a-f-]{36}$/, "random id, not a timestamped ObjectId");
});

test("every feeling offers real replies, and cheerful ones stay off heavy notes", () => {
  for (const feeling of [...Object.keys(FEELINGS), undefined, null]) {
    const offers = repliesFor(feeling);
    assert.ok(offers.length >= 4 && offers.every((id) => REPLIES[id]), String(feeling));
    if (!["happy", "grateful", "proud", "hopeful"].includes(feeling)) assert.ok(!offers.includes("smile") && !offers.includes("yay"), String(feeling));
  }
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
beforeEach(async () => { if (uri) { await PileNote.deleteMany({}); await PileCover.deleteMany({}); resetIndex(); } });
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

api("feelings are optional, counted across matches, and can be browsed", async () => {
  const felt = (text, feeling) => call("/api/pile/notes", { text, keys: [], feeling });
  await felt("Odio mi trabajo", "angry");
  await write("I hate my job so much");
  const mine = await felt("I hate my job", "tired");
  assert.equal(mine.total, 2, "people match whatever they felt");
  assert.deepEqual(mine.feelings, { angry: 1 });
  const angry = await call("/api/pile?feeling=angry");
  assert.deepEqual([angry.total, angry.notes[0].text, angry.notes[0].feeling], [1, "Odio mi trabajo", "angry"]);
  assert.deepEqual(angry.feelings, { angry: 1, tired: 1 });
  assert.equal((await call("/api/pile?feeling=constructor")).status, 400);
  assert.equal((await felt("hello there", "murderous")).status, 400);
});

api("replies are fixed, fit the feeling, and only the writer sees them", async () => {
  const { id, key } = await call("/api/pile/notes", { text: "I miss my grandmother", keys: [], feeling: "missing" });
  const leave = (reply) => call(`/api/pile/notes/${id}/reply`, { reply });
  assert.equal((await leave("you deserve it")).status, 400, "no free text");
  const { reply } = await import("../pile/service.js");
  await assert.rejects(reply(id, "yay"), { code: "INVALID" });
  await assert.rejects(reply(id, "constructor"), { code: "INVALID" });
  assert.equal((await leave("miss")).status, 200);
  assert.equal((await leave("here")).status, 409, "one per visitor per day");
  await reply(id, "miss");
  assert.deepEqual((await call("/api/pile/mine", { keys: [key] })).notes[0].replies, { miss: 2 });
  assert.ok(!JSON.stringify(await call("/api/pile")).includes("replies"));
  await PileNote.updateOne({ _id: id }, { $set: { hidden: true } });
  await assert.rejects(reply(id, "miss"), { code: "GONE" });
});

api("after a week only the writer can say if it is still true, and others learn from it", async () => {
  const first = await write("I hate my job");
  const second = await write("I can't stand my job");
  const answer = (key, outcome) => call("/api/pile/outcome", { key, outcome });
  const ask = async (key) => (await call("/api/pile/mine", { keys: [key] })).notes[0].ask;
  const age = (id, days) => PileNote.updateOne({ _id: id }, { $set: { expiresAt: new Date((Math.floor(Date.now() / 86_400_000) + 31 - days) * 86_400_000) } });
  assert.equal(await ask(first.key), false);
  assert.equal((await answer(first.key, "passed")).code, "TOO_SOON");
  await age(first.id, 6);
  assert.equal(await ask(first.key), false);
  await age(first.id, 7); await age(second.id, 9);
  assert.equal(await ask(first.key), true);
  assert.equal((await answer("x".repeat(32), "passed")).code, "GONE");
  assert.equal((await answer(first.key, "whatever")).status, 400);
  assert.equal((await answer(first.key, "passed")).status, 200);
  assert.equal((await answer(second.key, "still")).status, 200);
  assert.equal(await ask(first.key), false, "asked once");
  const third = await write("Odio mi trabajo");
  assert.deepEqual([third.total, third.outcomes], [2, { passed: 1, still: 1 }]);
  assert.ok(!JSON.stringify(third.matches).includes("passed"), "sent as a count, not on the note itself");
});

api("a covered note hides its words until someone guesses", async () => {
  const { guessCover, schedule } = await import("../pile/covers.js");
  const { id, key } = await call("/api/pile/notes", { text: "Every night before bed I still text my mum's old number", keys: [], feeling: "missing" });
  const hide = (cover) => call("/api/pile/cover", { key, cover });
  assert.equal((await call("/api/pile")).cover, null);
  await assert.rejects(schedule(id), { code: "GONE" }, "never without the writer's say");
  assert.equal((await hide({ from: 0, to: 10 })).code, "COVER");
  assert.equal((await hide({ from: 8, to: 6 })).code, "COVER");
  assert.equal((await hide({ from: 6, to: 99 })).code, "COVER");
  assert.equal((await hide({ from: 6, to: 10 })).status, 200);
  assert.equal((await call("/api/pile")).cover, null, "a reviewer has to schedule it first");

  const day = await schedule(id);
  const front = await call("/api/pile");
  assert.deepEqual(front.cover, { id: day, before: "Every night before bed I still", after: "", guessed: 0, got: 0, feeling: "missing" });
  assert.ok(!JSON.stringify(front).includes("mum"), "nothing on the first page gives it away");
  assert.equal((await call("/api/pile?feeling=missing")).total, 0);

  const guess = (text) => call("/api/pile/guess", { id: day, guess: text });
  assert.equal((await guess("   ")).code, "LENGTH");
  assert.equal((await call("/api/pile/guess", { id: "2020-01-01", guess: "x" })).code, "NEW_DAY");
  const gaveUp = await guess(null);
  assert.deepEqual([gaveUp.result, gaveUp.hidden, gaveUp.guessed], ["gaveup", "text my mum's old number", 0]);
  assert.equal((await guess("pray")).guessed, 1, "blank tries and looking do not use up the counted guess");
  assert.equal((await guess("pray")).guessed, 1, "one counted guess per visitor");
  await PileCover.updateOne({ _id: day }, { $set: { guessed: 0 } });

  const first = await guessCover(day, "message my dead mother", () => true);
  assert.deepEqual([first.result, first.guessed, first.got, first.others], ["got", 1, 1, []]);
  const wrong = await guessCover(day, "brush my teeth, you idiot", () => true);
  assert.deepEqual([wrong.result, wrong.guessed, wrong.got, wrong.others], ["no", 2, 1, ["message my dead mother"]]);
  assert.ok(!JSON.stringify(await PileCover.findById(day).lean()).includes("idiot"), "wrong guesses are never stored");
  assert.equal((await guessCover(day, "text my ex", () => true)).result, "near");
  assert.equal((await guessCover(day, "call my mum", () => false)).guessed, 3, "a second guess is not counted");

  const mine = await call("/api/pile/mine", { keys: [key] });
  assert.deepEqual(mine.notes[0].cover, { day, guessed: 3, got: 1 });
  assert.equal((await hide({ from: 1, to: 2 })).status, 409, "cannot change under the guessers");
  assert.equal((await hide(null)).status, 200, "but the writer can always withdraw");
  assert.equal((await call("/api/pile")).cover, null);
  assert.equal(await PileCover.countDocuments(), 0);
});

api("covered notes get one day each, and disappear with their note", async () => {
  const { schedule, todaysCover } = await import("../pile/covers.js");
  const days = [];
  const written = [];
  for (const text of ["I practise smiling before every video call", "I keep a spare key for a house we sold"]) {
    const note = await write(text);
    await call("/api/pile/cover", { key: note.key, cover: { from: 1, to: 2 } });
    written.push(note);
    days.push(await schedule(note.id));
  }
  assert.equal(Date.parse(days[1]) - Date.parse(days[0]), 86_400_000);
  await assert.rejects(schedule(written[0].id), { code: "ALREADY" });
  assert.equal((await call("/api/pile/mine", { keys: [written[1].key] })).notes[0].cover.day, null, "writers are not told a future day");
  await PileNote.updateOne({ _id: written[0].id }, { $set: { hidden: true } });
  assert.equal(await todaysCover(), null, "a reported note leaves the front page");
  await call("/api/pile/remove", { keys: written.map((note) => note.key) });
  assert.equal(await PileCover.countDocuments(), 0);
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

  await call("/api/pile/cover", { key: fine.key, cover: { from: 5, to: 6 } });
  const covered = await (await fetch(`${base}/api/pile/review?view=covered`, { headers: { Cookie: `curevo_session=${admin}` } })).json();
  assert.deepEqual([covered.count, covered.notes[0].cover.hides, covered.notes[0].cover.day], [1, "every morning", null]);
  const planned = await review(admin, fine.id, { action: "schedule" });
  assert.equal(planned.day, covered.emptyDay);
  assert.equal((await review(admin, fine.id, { action: "unschedule" })).status, 200);

  const audit = await AuditEvent.find({ type: /^pile/ }).lean();
  assert.equal(audit.length, 4);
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
