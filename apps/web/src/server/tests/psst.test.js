import { access, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, beforeEach, test } from "node:test";

import mongoose from "mongoose";
import { Server } from "socket.io";
import { io as connect } from "socket.io-client";

import { trim } from "../psst/media.js";
import { DARES, DRAWINGS, FAVS, PAIRS, ROUNDS } from "../../../public/psst/games.js";
import { QUESTIONS, TAPS } from "../../../public/psst/questions.js";
import { APPS, username } from "../../../public/psst/socials.js";
import { saysMinor, scan } from "../psst/safety.js";

process.env.PSST_GRACE_MS = "400";

test("the live site sends its scripts minified and compressed, with the same safety headers as the pages", async () => {
  const { default: express } = await import("express"); const { prepareSmallFiles } = await import("../utils/smallFiles.js");
  const app = express(); app.use(await prepareSmallFiles(new URL("../../..", import.meta.url).pathname)); app.use((req, res) => res.status(404).end());
  const server = app.listen(0); const url = `http://127.0.0.1:${server.address().port}`;
  try {
    const plain = await readFile(new URL("../../../public/psst/app.js", import.meta.url), "utf8");
    const res = await fetch(`${url}/psst/app.js`, { headers: { "accept-encoding": "br" } }); const body = await res.text();
    assert.equal(res.status, 200); assert.match(res.headers.get("content-type"), /javascript/); assert.match(res.headers.get("content-security-policy"), /default-src 'none'/);
    assert.ok(body.length < plain.length * 0.8, "minified"); assert.match(body, /import/);
    assert.equal((await fetch(`${url}/psst/app.js`, { headers: { "if-none-match": res.headers.get("etag") } })).status, 304);
    assert.equal((await fetch(`${url}/psst/style.css`)).status, 200); assert.equal((await fetch(`${url}/psst/nothing.js`)).status, 404);
  } finally { server.close(); }
});

test("people who say they are under 18 are noticed, and ordinary numbers are not", () => {
  for (const text of ["I'm 15", "im 14 btw", "16 f india", "m17", "i am 13 years old", "I'm a minor", "im in 9th grade"]) assert.ok(saysMinor(text), text);
  for (const text of ["I'm 25", "I'm 10 minutes late", "i'm 9 months pregnant", "I am 12 years sober", "im 15k in debt", "I'm 6.5 feet tall", "I have 16 cats", "room 15 floor 3", "my son is 15", "I'm 100 percent sure"]) assert.ok(!saysMinor(text), text);
});

test("short replies are fine in a chat, contact details and abuse are not", () => {
  for (const text of ["k", "?", "😂", "haha same"]) assert.equal(scan(text), null, text);
  assert.equal(scan("find me on insta: someone"), "PRIVATE");
  assert.equal(scan("kys"), "ABUSE");
});

test("every conversation starter can really be sent", () => {
  for (const text of Object.values(TAPS).flat()) { assert.equal(scan(text), null, text); assert.ok(!saysMinor(text), text); }
});

test("usernames are tidied, and other sites and phone numbers are refused", () => {
  assert.equal(username(" @some.one_1 "), "some.one_1");
  for (const bad of ["", "a", "https://x.com/me", "x.com/me/you", "+91 98765 43210", "9876543210", "two words", "<b>hi</b>"]) assert.equal(username(bad), null, bad);
  assert.equal(username("+91 98765-43210", "whatsapp"), "+919876543210");
  for (const bad of ["someone", "12345", "0987654321"]) assert.equal(username(bad, "whatsapp"), null, bad);
  for (const { url } of Object.values(APPS)) if (url) assert.match(url, /^https:/);
});

// A throwaway database, which is emptied.
const uri = process.env.PSST_TEST_DB;
const live = (name, work) => test(name, { skip: uri ? false : "set PSST_TEST_DB to run" }, work);
let http;
let io;
let url;
let open = [];
let PsstReport;

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
/** A visitor: `on(event)` resolves with the next one, even if it already came. `from` is a pretend address. */
const visitor = async (from, auth) => {
  const socket = connect(`${url}/psst`, { transports: ["websocket"], forceNew: true, reconnection: false, auth, extraHeaders: { "x-forwarded-for": from } });
  open.push(socket);
  const inbox = {};
  const waiters = {};
  socket.onAny((event, data) => { const next = waiters[event]?.shift(); if (next) next(data); else (inbox[event] ??= []).push(data); });
  const on = (event) => inbox[event]?.length ? Promise.resolve(inbox[event].shift()) : Promise.race([
    new Promise((resolve) => { (waiters[event] ??= []).push(resolve); }),
    wait(8000).then(() => { throw new Error(`no ${event}`); }),
  ]);
  const ask = (event, data = {}) => socket.timeout(8000).emitWithAck(event, data);
  const hello = await on("hello");
  return { socket, on, ask, hello, inbox, find: (seek) => ask("find", { ...EASY, ...seek }) };
};
const EASY = { mode: "friend", me: "woman", want: "any", from: "IN", to: "any", adult: true };
let last = 0;
const address = () => `10.0.${Math.floor((last += 1) / 250)}.${last % 250}`;
const pair = async () => {
  const [a, b] = [await visitor(address()), await visitor(address())];
  await a.find(); await b.find({ me: "man", from: "BR" });
  return [a, b, await a.on("met"), await b.on("met")];
};

live("reactions reach the other person, can change, and go away", async () => {
  const [a, b] = await pair();
  const { n } = await a.ask("say", { text: "hello there" });
  assert.ok((await b.ask("react", { n, emoji: "😂" })).ok);
  assert.deepEqual(await a.on("reacted"), { n, emoji: "😂" });
  assert.ok((await a.ask("react", { n, emoji: "🔥" })).ok);
  assert.deepEqual(await b.on("reacted"), { n, emoji: "🔥" });
  // Someone who reloads still sees both, the right way round.
  a.socket.disconnect();
  const again = await visitor("10.9.9.9", { token: a.hello.token });
  assert.deepEqual(again.hello.chat.said[0].marks, { mine: "🔥", theirs: "😂" });
  assert.ok((await b.ask("react", { n, emoji: null })).ok);
  assert.deepEqual(await again.on("reacted"), { n, emoji: null });
  assert.equal((await b.ask("react", { n, emoji: "any text" })).code, "INVALID");
  assert.equal((await b.ask("react", { n: 999, emoji: "👍" })).code, "OLD");
  await b.ask("leave");
  assert.equal((await b.ask("react", { n, emoji: "👍" })).code, "GONE");
});

test("a pasted profile link gives its username, and other links give nothing", () => {
  const good = [
    ["instagram", "https://www.instagram.com/some.one_1?igsh=abc123==&utm_source=qr", "some.one_1"], ["instagram", "instagram.com/some.one/", "some.one"],
    ["snapchat", "https://www.snapchat.com/add/me-99?share_id=x", "me-99"], ["snapchat", "https://snapchat.com/@me99", "me99"],
    ["facebook", "https://m.facebook.com/some.one", "some.one"], ["facebook", "https://www.facebook.com/profile.php?id=100012345678901", "100012345678901"],
    ["telegram", "t.me/someone", "someone"], ["x", "https://twitter.com/someone?s=21", "someone"], ["tiktok", "https://www.tiktok.com/@some.one?_t=1", "some.one"],
    ["spotify", "https://open.spotify.com/user/31abcdefg?si=1", "31abcdefg"], ["reddit", "https://www.reddit.com/u/some_one/", "some_one"],
    ["whatsapp", "https://wa.me/919876543210", "+919876543210"], ["whatsapp", "https://api.whatsapp.com/send?phone=919876543210", "+919876543210"],
  ];
  for (const [app, link, name] of good) assert.equal(username(link, app), name, link);
  const bad = [
    ["instagram", "https://evil.example/someone"], ["instagram", "https://instagram.com.evil.example/someone"], ["instagram", "https://notinstagram.com/someone"],
    ["instagram", "https://www.instagram.com/reel/abc"], ["instagram", "https://www.instagram.com/"], ["instagram", "https://x.com/someone"],
    ["x", "javascript://x.com/%0aalert(1)"], ["tiktok", "https://vm.tiktok.com/ZM123"], ["discord", "https://discord.gg/abc"], ["instagram", "https://instagram.com/%E0%A4%A"],
  ];
  for (const [app, link] of bad) assert.equal(username(link, app), null, link);
});

live("someone asked for their social chooses what to give, and only that is shown", async () => {
  const [a, b] = await pair();
  assert.equal((await a.ask("swap", { want: ["myspace"] })).code, "INVALID");
  assert.ok((await a.ask("swap", { want: ["instagram"] })).ok);
  assert.deepEqual(await b.on("swap"), { want: ["instagram"] });
  assert.equal((await a.ask("swapback", { give: [{ app: "x", name: "me_myself" }] })).code, "CLOSED");
  assert.equal((await b.ask("swap", { want: [] })).code, "OPEN");
  // Still there after a reload.
  b.socket.disconnect();
  const again = await visitor("10.9.9.8", { token: b.hello.token });
  assert.deepEqual(again.hello.chat.swap, { mine: false, want: ["instagram"] });
  assert.equal((await again.ask("swapback", { give: [{ app: "spotify", name: "https://evil.example" }] })).code, "USERNAME");
  // They give something else than what was asked: their choice.
  assert.ok((await again.ask("swapback", { give: [{ app: "spotify", name: "@secret.koala" }] })).ok);
  assert.deepEqual(await a.on("swapped"), { theirs: { spotify: "secret.koala" }, yours: {} });
  assert.deepEqual(await again.on("swapped"), { theirs: {}, yours: { spotify: "secret.koala" } });
  // Asking back, for anything.
  assert.ok((await again.ask("swap", { want: [] })).ok);
  assert.deepEqual(await a.on("swap"), { want: [] });
  assert.ok((await a.ask("swapback", { give: [{ app: "whatsapp", name: "+91 98765 43210" }] })).ok);
  assert.deepEqual(await again.on("swapped"), { theirs: { whatsapp: "+919876543210" }, yours: { spotify: "secret.koala" } });
  // A report keeps the messages, never the usernames.
  await a.ask("say", { text: "hello there" });
  assert.ok((await again.ask("report", { reason: "other" })).ok);
  const saved = JSON.stringify(await PsstReport.find().lean());
  assert.ok(!saved.includes("secret.koala") && !saved.includes("9876543210"));
  assert.equal((await a.ask("swap", { want: ["x"] })).code, "GONE");
});

live("a question for socials can be rejected or taken back, and nobody can keep asking", async () => {
  const [a, b] = await pair();
  const want = { want: ["x"] };
  await a.ask("swap", want); await b.on("swap");
  assert.ok((await b.ask("swapback", { give: [] })).ok);
  await a.on("noswap");
  await a.ask("swap", want); await b.on("swap");
  await a.ask("unswap"); await b.on("unswap");
  assert.equal((await b.ask("swapback", { give: [{ app: "x", name: "other_one" }] })).code, "CLOSED");
  for (let i = 0; i < 2; i += 1) { await a.ask("swap", want); await a.ask("unswap"); }
  assert.equal((await a.ask("swap", want)).code, "ASKED");
});

test("everything the games say would be allowed in the chat", () => {
  for (const text of [...PAIRS.flat(), ...FAVS.map(([, name]) => `What's your fav ${name}?`), ...[DARES, DRAWINGS, QUESTIONS].flatMap((each) => Object.values(each).flat())]) { assert.equal(scan(text), null, text); assert.ok(!saysMinor(text), text); }
  assert.ok(PAIRS.every((pair) => pair.length === 2 && pair.every((side) => side.includes(" "))), "an emoji, a space, then words");
});

live("same or not: picks stay secret until both are in", async () => {
  const [a, b] = await pair();
  assert.ok((await a.ask("play", { type: "same" })).ok);
  let mine = await a.on("game"); let theirs = await b.on("game");
  assert.deepEqual(mine.pair, theirs.pair);
  assert.equal((await b.ask("play", { type: "draw" })).code, "PLAYING");
  for (let round = 0; round < ROUNDS; round += 1) {
    assert.ok((await a.ask("choose", { round, side: 1 })).ok);
    assert.equal((await a.ask("choose", { round, side: 0 })).code, "ENDED", "no changing your mind");
    await a.on("game"); theirs = await b.on("game");
    assert.equal(theirs.waiting, true);
    assert.equal(theirs.picked, null);
    assert.equal(theirs.last?.theirs, round ? 1 : undefined, "nothing about this round's pick");
    await b.ask("choose", { round, side: round === 0 ? 0 : 1 });
    mine = await a.on("game"); theirs = await b.on("game");
    assert.deepEqual([mine.last.mine, mine.last.theirs], [1, round === 0 ? 0 : 1]);
    assert.deepEqual([theirs.last.mine, theirs.last.theirs], [round === 0 ? 0 : 1, 1]);
  }
  assert.deepEqual([mine.done, mine.score], [true, ROUNDS - 1]);
  assert.ok((await b.ask("play", { type: "same" })).ok, "again, straight away");
  assert.ok((await b.ask("quit")).ok);
  await a.on("game");
  assert.equal(await a.on("game"), null);
});

live("truth or dare: the bottle picks one, the other one judges, and turns alternate", async () => {
  const [a, b] = await pair();
  await a.ask("play", { type: "truth" });
  const first = await a.on("game"); await b.on("game");
  const [who, judge] = first.mine ? [a, b] : [b, a];
  assert.equal((await judge.ask("dare", { kind: "dare" })).code, "ENDED");
  assert.equal((await judge.ask("cheer", { emoji: "🔥" })).code, "ENDED", "not before there is something to judge");
  assert.ok((await who.ask("dare", { kind: "dare" })).ok);
  const dared = await judge.on("game"); await who.on("game");
  assert.ok(DARES.friend.includes(dared.text) && !dared.mine);
  assert.equal((await who.ask("cheer", { emoji: "🔥" })).code, "ENDED");
  assert.ok((await judge.ask("cheer", { emoji: "🔥" })).ok);
  assert.equal((await who.on("game")).cheer, "🔥");
  await judge.on("game");
  await a.ask("play", { type: "truth" });
  assert.equal((await who.on("game")).mine, false);
});

live("a drawing is shared, survives a reload, and goes with a report", async () => {
  const [a, b] = await pair();
  await a.ask("play", { type: "draw" });
  const { id, colour } = await b.on("game");
  assert.ok((await a.ask("stroke", { line: 0, points: [10, 20, 30, 40] })).ok);
  assert.equal((await b.on("stroke")).id, id);
  await b.ask("stroke", { line: 0, points: [1, 2, 3, 4] });
  await b.ask("stroke", { line: 1, points: [5, 6, 7, 8] });
  for (const points of [[1], [1, 2, 3], [1, 2000], ["a", "b"], []]) assert.equal((await a.ask("stroke", { line: 1, points })).code, "INVALID");
  await b.ask("undraw");
  assert.deepEqual(await a.on("undraw"), { id, colour, line: 1 }, "only their own last line goes");
  b.socket.disconnect();
  const again = await visitor("10.9.9.7", { token: b.hello.token });
  assert.deepEqual(again.hello.chat.game.strokes.map((one) => one.points), [[10, 20, 30, 40], [1, 2, 3, 4]]);
  await a.ask("finish");
  assert.equal((await again.ask("stroke", { line: 2, points: [1, 2] })).code, "ENDED");
  await PsstReport.deleteMany({});
  assert.ok((await again.ask("report", { reason: "sexual" })).ok);
  const [{ drawing }] = await PsstReport.find().lean();
  assert.deepEqual(drawing, [{ by: "reported", points: [10, 20, 30, 40] }, { by: "reporter", points: [1, 2, 3, 4] }]);
});

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(150_000, 7)]);
const VOICE = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(5000, 9)]);
let uploads = 0;
const share = async (one, data, about) => {
  const id = (uploads += 1);
  for (let at = 0; ; at += 60_000) {
    const last = at + 60_000 >= data.length;
    const answer = await one.ask("share", { id, kind: about.kind, part: data.subarray(at, at + 60_000), last, ...(last ? about : {}) });
    if (!answer.ok || last) return answer;
  }
};
const PHOTO = { kind: "photo", size: [640, 480] };

const keepBoth = async (a, b) => { await a.ask("keep"); await b.ask("keep"); await a.on("friends"); await b.on("friends"); };

live("things can be thrown, but only known ones and not too many", async () => {
  const [a, b] = await pair();
  assert.ok((await a.ask("toss", { thing: "rose" })).ok);
  assert.deepEqual(await b.on("tossed"), { thing: "rose" });
  assert.equal((await a.ask("toss", { thing: "<img>" })).code, "INVALID");
  let last; for (let i = 0; i < 7; i += 1) last = await a.ask("toss", { thing: "tomato" });
  assert.equal(last.code, "SLOW");
});

live("strangers can't send photos until they both keep in touch", async () => {
  const [a, b] = await pair();
  assert.equal((await share(a, JPEG, PHOTO)).code, "LOCKED");
  await a.ask("keep");
  assert.equal((await share(a, JPEG, PHOTO)).code, "LOCKED", "one side is not enough, and it doesn't tell on the other");
  assert.ok((await share(a, VOICE, { kind: "voice", seconds: 2 })).ok);
  await b.ask("keep"); await b.on("friends");
  assert.ok((await share(a, JPEG, PHOTO)).ok);
});

live("photos and voice arrive whole, only for the two of them, and go with a report", async () => {
  const [a, b] = await pair();
  await keepBoth(a, b);
  const sent = await share(a, JPEG, PHOTO);
  assert.ok(sent.ok);
  const said = await b.on("said");
  assert.deepEqual(said, { n: sent.n, text: "", media: PHOTO }, "the file itself is not pushed to them");
  const got = await b.ask("fetch", { n: sent.n });
  assert.equal(got.type, "image/jpeg");
  assert.ok(JPEG.equals(got.data));
  const voice = { kind: "voice", seconds: 4, shape: [10, 100] };
  const spoken = await share(b, VOICE, voice);
  assert.deepEqual((await a.on("said")).media, voice);
  assert.equal((await a.ask("fetch", { n: spoken.n })).type, "audio/webm");
  const [c] = await pair();
  assert.equal((await c.ask("fetch", { n: sent.n })).code, "EXPIRED", "someone in another chat gets nothing");
  a.socket.disconnect();
  const again = await visitor("10.9.9.5", { token: a.hello.token });
  assert.deepEqual(again.hello.chat.said.map(({ media, mine }) => [media.kind, mine]), [["photo", true], ["voice", false]]);
  await PsstReport.deleteMany({});
  assert.ok((await b.ask("report", { reason: "sexual" })).ok);
  const [saved] = await PsstReport.find().lean();
  assert.deepEqual(saved.messages, [{ by: "reported", text: "[photo]" }, { by: "reporter", text: "[voice message]" }]);
  assert.deepEqual(saved.media.map(({ kind, type }) => [kind, type]), [["photo", "image/jpeg"]], "only what the reported person sent");
  assert.ok(JPEG.equals(saved.media[0].data.buffer));
  assert.equal((await b.ask("fetch", { n: sent.n })).code, "EXPIRED", "gone with the chat");
});

live("files that are not what they say, or too big, or too many, are refused", async () => {
  const [a, b] = await pair();
  await keepBoth(a, b);
  assert.equal((await share(a, Buffer.from("<svg onload=alert(1)>"), PHOTO)).code, "FILE");
  assert.equal((await share(a, JPEG, { kind: "voice", seconds: 3 })).code, "FILE");
  assert.equal((await share(a, VOICE, { kind: "voice" })).code, "FILE", "no length");
  assert.equal((await share(a, VOICE, { kind: "voice", seconds: 900 })).code, "INVALID");
  assert.equal((await share(a, Buffer.concat([JPEG, Buffer.alloc(700_000)]), PHOTO)).code, "FILE");
  for (const part of ["text", Buffer.alloc(0)]) assert.equal((await b.ask("share", { id: 1, kind: "photo", part, last: true, size: [1, 1] })).code, "INVALID");
  let code;
  for (let i = 0; i < 7; i += 1) ({ code } = await share(b, VOICE, { kind: "voice", seconds: 1 }));
  assert.equal(code, "SLOW");
});

test("every file the page and its app info point to exists", async () => {
  const read = (path) => readFile(new URL(`../../../${path}`, import.meta.url), "utf8");
  const page = await read("src/app/page.html");
  const paths = new Set([...`${page}${await read("public/psst/manifest.webmanifest")}`.matchAll(/"(?:\{\{site\}\})?(\/psst\/[\w./-]+)"/g)].map(([, path]) => path));
  assert.ok(paths.size > 8);
  for (const path of paths) await access(new URL(/\.\w+$/.test(path) ? `../../../public${path}` : `../../app/legal/${path.split("/").at(-1)}.html`, import.meta.url));
  // Every link between the small print pages leads somewhere too.
  for (const name of ["rules", "privacy", "terms", "contact", "sponsors"]) for (const [, to] of (await read(`src/app/legal/${name}.html`)).matchAll(/href="\/(\w+)"/g)) await access(new URL(`../../app/legal/${to}.html`, import.meta.url));
});

live("the total counts each new person once, and is only a number", async () => {
  const { readTotal } = await import("../psst/total.model.js");
  const before = await readTotal();
  const [a, b] = [await visitor("10.77.0.1"), await visitor("10.77.0.2")];
  await a.find({ first: true }); await a.find({ first: true }); await b.find();
  await wait(150);
  assert.equal(await readTotal(), before + 1);
  for (let i = 0; i < 8; i += 1) await (await visitor("10.77.0.3")).find({ first: true });
  await wait(150);
  assert.equal(await readTotal(), before + 6, "one address can't push it up");
  assert.equal((await visitor("10.77.0.4")).hello.total, before + 6);
  const saved = await mongoose.connection.collection("psst_totals").find().toArray();
  assert.deepEqual(saved, [{ _id: "people", count: before + 6 }]);
});

live("one address can't fill the place, and someone who was here can always come back", async () => {
  const from = "10.88.0.1"; const all = [];
  for (let i = 0; i < 40; i += 1) all.push(await visitor(from));
  const refused = connect(`${url}/psst`, { transports: ["websocket"], forceNew: true, reconnection: false, extraHeaders: { "x-forwarded-for": from } }); open.push(refused);
  assert.equal((await new Promise((resolve) => { refused.once("connect_error", resolve); })).message, "CROWDED");
  assert.ok((await visitor(from, { token: all[0].hello.token })).hello);
  assert.ok((await visitor("10.88.0.2")).hello);
});

test("only the part of the address a proxy wrote is believed", async () => {
  const { clientAddress } = await import("../utils/clientAddress.js");
  assert.equal(clientAddress("6.6.6.6, 1.2.3.4", "10.0.0.1"), "1.2.3.4");
  assert.equal(clientAddress("", "10.0.0.1"), "10.0.0.1");
  process.env.TRUST_PROXY_HOPS = "2"; assert.equal(clientAddress("6.6.6.6, 1.2.3.4, 5.5.5.5", "10.0.0.1"), "1.2.3.4");
  process.env.TRUST_PROXY_HOPS = "0"; assert.equal(clientAddress("6.6.6.6", "10.0.0.1"), "10.0.0.1");
  delete process.env.TRUST_PROXY_HOPS;
});

// The lock on the admin page, with its things kept in memory.
const pocket = () => {
  const all = new Map();
  return { all, get: async (id) => all.get(id) ?? null, put: async (id, data) => { all.set(id, { _id: id, ...data }); }, drop: async (id) => { all.delete(id); }, clear: async () => { all.clear(); },
    add: async (id, by, expiresAt) => { const one = all.get(id) ?? { _id: id, count: 0, expiresAt }; one.count += by; all.set(id, one); return one.count; } };
};
const KEY = "483920";

test("the admin key is kept only as a hash, and easy ones are refused", async () => {
  const { setKey, weak } = await import("../psst/door.js");
  for (const bad of ["12345", "1234567", "abcdef", "123456", "654321", "000000", "111222", "121212", "123123"]) assert.ok(weak(bad), bad);
  assert.equal(weak(KEY), null);
  const store = pocket(); await setKey(store, KEY);
  assert.ok(!JSON.stringify([...store.all.values()]).includes(KEY));
  assert.equal(Buffer.from(store.all.get("key").hash, "base64").length, 32);
});

test("the admin door opens for the key, gives few tries, and never locks out the owner's own browser", async () => {
  const { isOpen, setKey, tryKey } = await import("../psst/door.js");
  const store = pocket(); const from = (address, key, device) => tryKey(store, { key, address, device });
  assert.equal((await from("1.1.1.1", KEY)).state, "unset");
  await setKey(store, KEY);
  const mine = await from("9.9.9.9", KEY);
  assert.equal(mine.state, "open"); assert.ok(await isOpen(store, mine.session));
  assert.ok(!(await isOpen(store, "made-up"))); assert.ok(!(await isOpen(store, undefined))); assert.ok(!(await isOpen(store, mine.device)), "a remembered browser still needs the key");
  // All at once, so counting afterwards would not be enough.
  const states = await Promise.all(Array.from({ length: 9 }, () => from("1.1.1.1", "111111"))).then((all) => all.map(({ state }) => state));
  assert.equal(states.filter((state) => state === "wrong").length, 5);
  assert.equal((await from("1.1.1.1", KEY)).state, "wait", "even the right key has to wait");
  // Many addresses together run out too.
  let wrong = 5;
  for (let i = 0; i < 40; i += 1) if ((await from(`2.2.${i}.1`, "111111")).state === "wrong") wrong += 1;
  assert.equal(wrong, 30);
  assert.equal((await from("3.3.3.3", KEY)).state, "wait");
  assert.equal((await from("3.3.3.3", KEY, mine.device)).state, "open", "the owner's browser still gets in");
  await setKey(store, "719305");
  assert.ok(!(await isOpen(store, mine.session)), "a new key signs everyone out");
});

test("nothing behind the admin door answers without signing in", async () => {
  const { default: express } = await import("express");
  const { setKey } = await import("../psst/door.js"); const { makeDoor } = await import("../psst/door.routes.js");
  const store = pocket(); await setKey(store, KEY); const door = makeDoor(store);
  const app = express(); app.use(express.json()); app.use("/api/psst/door", door.routes); app.get("/api/psst/review", door.guard, (_, res) => { res.json({ secret: true }); });
  const server = createServer(app); await new Promise((resolve) => { server.listen(0, "127.0.0.1", resolve); });
  const base = `http://127.0.0.1:${server.address().port}/api/psst`;
  const post = (path, body, cookie = "") => fetch(`${base}/${path}`, { method: "POST", headers: { "Content-Type": "application/json", cookie }, body: JSON.stringify(body) });
  try {
    assert.equal((await fetch(`${base}/review`)).status, 401);
    assert.equal((await post("door", { key: "111111" })).status, 401);
    assert.equal((await post("door", { key: { $ne: 1 } })).status, 400);
    const opened = await post("door", { key: KEY }); assert.equal(opened.status, 200);
    const cookies = opened.headers.getSetCookie();
    for (const each of cookies) { assert.match(each, /HttpOnly/); assert.match(each, /SameSite=Strict/); assert.match(each, /Path=\/api\/psst/); }
    const cookie = cookies.map((each) => each.split(";")[0]).join("; ");
    assert.deepEqual(await (await fetch(`${base}/review`, { headers: { cookie } })).json(), { secret: true });
    await post("door/close", {}, cookie);
    assert.equal((await fetch(`${base}/review`, { headers: { cookie } })).status, 401);
  } finally { server.close(); }
});

const seeker = (seek, more = {}) => ({ seek: { mode: "date", me: "woman", want: "any", from: "IN", to: "any", ...seek }, waiting: true, socket: {}, since: 0, mark: Math.random(), avoid: new Map(), met: new Map(), ...more });
test("people only meet when both fit, and the fairest match comes first", async () => {
  const { choose, ideas } = await import("../psst/matching.js"); const now = 10 * 60_000;
  const me = seeker({ me: "man", want: "woman", from: "US" }, { since: now });
  const early = seeker({}, { since: now - 60_000 }); const late = seeker({}, { since: now - 5000 }); const picky = seeker({ want: "man", to: "US" }, { since: now - 30_000 });
  assert.equal(choose(me, [me, late, early], now), early, "longest wait first");
  assert.equal(choose(me, [late, early, picky], now), picky, "then whoever has fewer chances");
  for (const wrong of [{ me: "man" }, { want: "woman" }, { to: "BR" }, { mode: "friend" }]) assert.equal(choose(me, [seeker(wrong)], now), undefined, JSON.stringify(wrong));
  for (const gone of [{ waiting: false }, { socket: null }]) assert.equal(choose(me, [seeker({}, gone)], now), undefined);
  me.met.set(early, now - 60_000); assert.equal(choose(me, [early, late], now), late, "a new face first"); assert.equal(choose(me, [early], now), early, "but a familiar one is better than nobody");
  early.avoid.set(me, now + 1000); assert.equal(choose(me, [early], now), undefined, "either side can be avoiding the other"); assert.equal(choose(me, [early], now + 2000), early);
  const twin = seeker({}, { mark: me.mark, since: 0 }); assert.equal(choose(me, [twin, late], now), late, "not yourself in another tab, if there's anyone else");
  assert.deepEqual(ideas(me, [seeker({ me: "nonbinary" })], now), { want: true, to: false, mode: false });
  assert.deepEqual(ideas(me, [seeker({ mode: "friend" })], now), { want: false, to: false, mode: true });
  const local = seeker({ to: "BR" }); assert.deepEqual(ideas(local, [seeker({ me: "man" })], now), { want: false, to: true, mode: false });
  assert.deepEqual(ideas(me, [seeker({ me: "nonbinary", to: "BR" })], now), { want: false, to: false, mode: false }, "they have to want you too");
});

test("a crowd that can't match is searched in a moment", async () => {
  const { choose } = await import("../psst/matching.js");
  const make = (me, want, i) => ({ seek: { mode: "date", me, want, from: "IN", to: "any" }, waiting: true, socket: {}, since: i, mark: i, avoid: new WeakMap(), met: new WeakMap() });
  const queue = new Set(Array.from({ length: 10_000 }, (_, i) => make("man", "woman", i))); const [first] = queue;
  const began = performance.now();
  for (let i = 0; i < 20; i += 1) assert.equal(choose(make("man", "woman", -1), queue, 20_000), undefined);
  assert.equal(choose(make("woman", "man", -1), queue, 20_000), first, "whoever waited longest");
  assert.ok(performance.now() - began < 1000);
});

test("the real server has every address the pages call, and only takes forms from its own pages", async (t) => {
  const { store: saved } = await import("../psst/door.model.js"); t.mock.method(saved, "get", async () => null);
  process.env.SESSION_SECRET ??= "x".repeat(40); const { createApplication } = await import("../index.js");
  const server = createServer(createApplication()); await new Promise((resolve) => { server.listen(0, "127.0.0.1", resolve); }); const base = `http://127.0.0.1:${server.address().port}/api`;
  try {
    const given = await fetch(`${base}/csrf`); const { csrfToken } = await given.json(); const [cookie] = given.headers.getSetCookie()[0].split(";");
    const post = (headers) => fetch(`${base}/psst/contact`, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify({ topic: "idea", text: "short" }) });
    assert.equal((await post({ cookie, "X-CSRF-Token": csrfToken })).status, 400, "it got as far as reading the form");
    assert.equal((await post({ cookie })).status, 403); assert.equal((await post({ cookie, "X-CSRF-Token": csrfToken, origin: "https://evil.example" })).status, 403);
    for (const path of ["psst/door", "psst/review", "psst/notes"]) { const answer = await fetch(`${base}/${path}`); assert.notEqual(answer.status, 404, path); if (path !== "psst/door") assert.equal(answer.status, 401, path); }
    assert.equal((await fetch(`${base}/auth/login`)).status, 404);
  } finally { server.close(); }
});

test("the contact page saves only what was typed, and says what is wrong", async (t) => {
  const { default: express } = await import("express"); const { makeContact } = await import("../psst/contact.routes.js"); const { default: PsstNote } = await import("../psst/note.model.js");
  const saved = []; let count = 0; t.mock.method(PsstNote, "countDocuments", async () => count);
  t.mock.method(PsstNote, "create", async (data) => { await new PsstNote(data).validate(); saved.push(data); });
  const app = express(); app.use(express.json()); app.use("/contact", makeContact({ limit: 5 }));
  const server = createServer(app); await new Promise((resolve) => { server.listen(0, "127.0.0.1", resolve); });
  const post = (body) => fetch(`http://127.0.0.1:${server.address().port}/contact`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const sponsor = { topic: "sponsor", text: "We would love the first spot.", email: "tea@example.com", brand: "Tea", link: "tea.example.com" };
  const good = { topic: "idea", text: "  Please add more games.  " };
  try {
    for (const bad of [{}, { ...good, topic: "nope" }, { ...good, text: "short" }, { ...good, text: "a".repeat(2001) }, { ...good, email: "nope" }, { ...good, email: { $ne: 1 } }, { ...good, extra: 1 }, { ...good, topic: "sponsor" }, { ...sponsor, email: "" }, { ...sponsor, brand: " " }, { ...sponsor, link: "javascript:alert(1)" }, { ...sponsor, link: "not a site" }, { ...good, brand: "Tea" }]) {
      const answer = await post(bad); assert.equal(answer.status, 400, JSON.stringify(bad).slice(0, 60)); assert.ok((await answer.json()).error);
    }
    assert.equal((await post(good)).status, 201); assert.equal((await post({ ...good, email: "a@example.com" })).status, 201);
    assert.deepEqual(Object.keys(saved[0]).sort(), ["at", "expiresAt", "text", "topic"]); assert.equal(saved[0].text, "Please add more games."); assert.equal(saved[1].email, "a@example.com");
    assert.equal(saved[0].expiresAt - saved[0].at, 90 * 24 * 60 * 60 * 1000);
    assert.equal((await post(sponsor)).status, 201); assert.equal(saved[2].link, "https://tea.example.com/"); assert.equal(saved[2].brand, "Tea");
    count = 2000; assert.equal((await post(good)).status, 503); assert.equal((await post({ ...good, topic: "safety" })).status, 201);
    count = 0; assert.equal((await post(good)).status, 201); assert.equal((await post(good)).status, 429);
  } finally { server.close(); }
});

test("a chat only holds on to the newest files", () => {
  const log = Array.from({ length: 12 }, (_, n) => ({ n, media: { kind: "voice", data: VOICE } }));
  trim(log);
  assert.deepEqual(log.filter(({ media }) => media.data).map(({ n }) => n), [4, 5, 6, 7, 8, 9, 10, 11]);
});

before(async () => {
  if (!uri) return;
  assert.match(uri, /psst_test/);
  await mongoose.connect(uri);
  ({ default: PsstReport } = await import("../psst/report.model.js"));
  const { openPsst } = await import("../psst/live.js");
  http = createServer();
  io = new Server(http);
  openPsst(io);
  await new Promise((resolve) => { http.listen(0, "127.0.0.1", resolve); });
  url = `http://127.0.0.1:${http.address().port}`;
});
beforeEach(async () => {
  if (!uri) return;
  open.forEach((socket) => socket.disconnect());
  open = [];
  await wait(500);
  await PsstReport.deleteMany({});
});
after(async () => {
  if (!uri) return;
  open.forEach((socket) => socket.disconnect());
  await io.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

live("two strangers meet, then talk", async () => {
  const [a, b, forA, forB] = await pair();
  assert.deepEqual([forA.country, forB.country, forA.mode], ["BR", "IN", "friend"]);
  assert.ok(!JSON.stringify(forB).includes("woman"), "nobody is told the other person's answers, except their country");
  assert.equal(forA.them, forB.you);
  assert.notEqual(forA.them, forA.you);
  assert.ok(!JSON.stringify([forA, forB]).includes(b.hello.token), "never sent the other person's token");
  assert.equal((await a.ask("say", { text: "hey" })).n, 1);
  assert.deepEqual(await b.on("said"), { n: 1, text: "hey" });
  await b.ask("leave");
  assert.deepEqual(await a.on("over"), { why: "left" });
  assert.equal((await a.ask("say", { text: "hello?" })).code, "GONE");
  await a.find(); await b.find();
  await wait(300);
  assert.equal(a.inbox.met, undefined, "not the same person twice in a row");
});

live("both people have to fit what the other asked for", async () => {
  const tries = [
    [{ mode: "date" }, { mode: "friend" }, false],
    [{ me: "woman", want: "man" }, { me: "woman", want: "any" }, false],
    [{ me: "woman", want: "any" }, { me: "man", want: "man" }, false],
    [{ from: "IN", to: "JP" }, { from: "BR", to: "any" }, false],
    [{ from: "IN", to: "any" }, { from: "JP", to: "BR" }, false],
    [{ mode: "date", me: "woman", want: "man", from: "IN", to: "JP" }, { mode: "date", me: "man", want: "woman", from: "JP", to: "any" }, true],
    [{ me: "nonbinary", want: "nonbinary" }, { me: "nonbinary", want: "any" }, true],
  ];
  for (const [one, two, fits] of tries) {
    const [a, b] = [await visitor(address()), await visitor(address())];
    await a.find(one); await b.find(two);
    await wait(80);
    assert.equal(Boolean(a.inbox.met && b.inbox.met), fits, JSON.stringify([one, two]));
    a.socket.disconnect(); b.socket.disconnect();
  }
});

live("widening a search finds someone who was already waiting", async () => {
  const [a, b] = [await visitor(address()), await visitor(address())];
  await b.find({ from: "BR" });
  await a.find({ to: "JP" });
  await a.find({ to: "any" });
  assert.equal((await a.on("met")).country, "BR");
});

live("nobody is matched without agreeing they are an adult, or with made-up answers", async () => {
  const a = await visitor(address());
  for (const seek of [{ adult: false }, { me: "x" }, { from: "ZZ" }, { from: "toString" }, { to: "" }, { extra: 1 }]) assert.equal((await a.find(seek)).code, "INVALID", JSON.stringify(seek));
  assert.equal((await a.ask("find", "x")).code, "INVALID");
});

live("someone who says they are a child is removed and cannot rejoin", async () => {
  const [a, b] = await pair();
  assert.equal((await a.ask("say", { text: "im 15 btw" })).code, "ADULTS");
  await b.on("over");
  assert.equal(b.inbox.said, undefined, "the message was not passed on");
  assert.equal((await a.find()).code, "BLOCKED");
});

live("keeping is secret until it is mutual, then friends can find each other again", async () => {
  const [a, b, forA] = await pair();
  assert.equal((await a.ask("say", { text: "insta: me" })).code, "PRIVATE");
  assert.equal((await a.ask("say", { text: "I want to die" })).code, "CRISIS");
  await a.ask("keep");
  await wait(200);
  assert.equal(b.inbox.friends, undefined, "the other person is not told");
  await b.ask("keep");
  const [mine, theirs] = [await a.on("friends"), await b.on("friends")];
  assert.equal(mine.key, theirs.key);
  assert.deepEqual([mine.name, mine.you], [forA.them, forA.you]);
  assert.equal((await a.ask("say", { text: "insta: me" })).ok, true, "friends may swap details");

  a.socket.disconnect(); b.socket.disconnect();
  await wait(900);
  const [c, d] = [await visitor(address()), await visitor(address())];
  const stranger = await visitor(address());
  assert.equal((await stranger.ask("knock", { key: mine.key })).code, "GONE", "the key is needed first");
  await c.ask("friends", { keys: [mine.key] });
  assert.equal((await c.on("friend")).here, false);
  await d.ask("friends", { keys: [mine.key] });
  assert.equal((await c.on("friend")).here, true);
  assert.equal((await d.ask("answer", { key: mine.key, yes: true })).code, "GONE", "nobody knocked");
  await c.ask("knock", { key: mine.key });
  assert.deepEqual(await d.on("knocked"), { key: mine.key });
  await d.ask("answer", { key: mine.key, yes: true });
  assert.equal((await c.on("met")).friend, mine.key);
});

live("a dropped connection can pick the chat up again, but not for long", async () => {
  const [a, b] = await pair();
  const { token } = a.hello;
  a.socket.disconnect();
  await b.on("away");
  await b.ask("say", { text: "you there?" });
  const again = await visitor(address(), { token });
  const { ago, ...line } = again.hello.chat.said.at(-1);
  assert.ok(ago >= 0 && ago < 5000);
  assert.deepEqual(line, { n: 1, text: "you there?", mine: false, marks: { mine: null, theirs: null } });
  await b.on("back");
  again.socket.disconnect();
  await b.on("over");
});

live("a report keeps the messages for a reviewer, and three people's reports stop someone", async () => {
  const { blockReported } = await import("../psst/live.js");
  const bad = await visitor(address());
  for (let i = 0; i < 3; i += 1) {
    const other = await visitor(address());
    await bad.find(); await other.find();
    await bad.on("met"); await other.on("met");
    await bad.ask("say", { text: "something unkind" });
    if (i === 1) await bad.ask("leave");
    assert.equal((await other.ask("report", { reason: "hate" })).ok, true, "also after they left");
    assert.equal((await other.ask("report", { reason: "hate" })).code, "GONE", "once per chat");
  }
  assert.equal((await bad.on("stopped")).code, "BLOCKED");
  assert.equal((await bad.find()).code, "BLOCKED");
  const saved = await PsstReport.find().lean();
  assert.equal(saved.length, 3);
  assert.deepEqual(Object.keys(saved[0]).sort(), ["_id", "day", "drawing", "expiresAt", "media", "messages", "reason"], "no identity is stored");
  assert.deepEqual(saved[0].messages.at(-1), { by: "reported", text: "something unkind" });
  assert.equal(blockReported(saved[0]._id), true);
  assert.equal(blockReported("nope"), false);
});
