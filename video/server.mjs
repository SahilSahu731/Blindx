// The site for filming: no database, and the names, pairs and drawing are picked in advance. Never use it for real visitors.
import { createServer } from "node:http"; import { pathToFileURL } from "node:url"; import { createRequire } from "node:module"; import crypto from "node:crypto";
const PORT = Number(process.env.PORT || 3107); const web = process.cwd(); const at = (p) => import(pathToFileURL(`${web}/${p}`)); const need = createRequire(`${web}/package.json`);
process.env.SESSION_SECRET = crypto.randomBytes(32).toString("hex"); process.env.CLIENT_URL = `http://localhost:${PORT}`; process.env.MONGO_URI = "";
const { default: PsstReport } = await at("src/server/psst/report.model.js"); const { store } = await at("src/server/psst/door.model.js"); const { setKey } = await at("src/server/psst/door.js");
await at("src/server/psst/total.model.js"); const { default: Audit } = await at("src/server/psst/audit.model.js"); const { default: mongoose } = await at("node_modules/mongoose/index.js").catch(() => import(pathToFileURL(need.resolve("mongoose"))));
const all = new Map(); Object.assign(store, { get: async (i) => all.get(i) ?? null, put: async (i, d) => { all.set(i, { ...d }); }, drop: async (i) => { all.delete(i); }, clear: async () => all.clear(), add: async (i, by, e) => { const o = all.get(i) ?? { count: 0, expiresAt: e }; o.count += by; all.set(i, o); return o.count; } });
await setKey(store, process.env.DEMO_KEY); Audit.create = async () => ({});
let total = Number(process.env.DEMO_TOTAL ?? 2000); const T = mongoose.models.PsstTotal; T.findById = () => ({ lean: async () => ({ count: total }) }); T.findByIdAndUpdate = () => ({ lean: async () => ({ count: total += 1 }) });
const rows = []; const fits = (r, w) => !w.reason || (w.reason.$in ? w.reason.$in.includes(r.reason) : !w.reason.$nin.includes(r.reason));
PsstReport.create = async (d) => { const doc = { _id: crypto.randomUUID(), ...d }; await new PsstReport(doc).validate(); rows.push(doc); return doc; };
PsstReport.find = (w) => ({ sort: () => ({ limit: () => ({ lean: async () => rows.filter((r) => fits(r, w)) }) }) }); PsstReport.countDocuments = async () => rows.length;
PsstReport.findById = (id) => ({ lean: async () => { const r = rows.find((x) => x._id === id); return r && { media: r.media.map((m) => ({ ...m, data: { toString: (e) => Buffer.from(m.data).toString(e) } })) }; } });
PsstReport.updateOne = async (w, d) => { const r = rows.find((x) => x._id === w._id && !x.held); if (r) Object.assign(r, d); return { matchedCount: r ? 1 : 0 }; };
PsstReport.deleteOne = async (w) => { const i = rows.findIndex((x) => x._id === w._id); if (i >= 0) rows.splice(i, 1); return { deletedCount: i >= 0 ? 1 : 0 }; };
const { default: Note } = await at("src/server/psst/note.model.js"); const written = [];
Note.create = async (d) => { const doc = { _id: crypto.randomUUID(), ...d }; await new Note(doc).validate(); written.unshift(doc); }; Note.countDocuments = async () => written.length;
Note.find = (w) => ({ sort: () => ({ limit: () => ({ lean: async () => written.filter((n) => (typeof w.topic === "string" ? w.topic === n.topic : w.topic.$in ? w.topic.$in.includes(n.topic) : !w.topic.$nin.includes(n.topic))) }) }) });
Note.deleteOne = async (w) => { const i = written.findIndex((x) => x._id === w._id); if (i >= 0) written.splice(i, 1); return { deletedCount: i >= 0 ? 1 : 0 }; };
{ const { PAIRS, DRAWINGS } = await at("public/psst/games.js"); const front = (l, w) => { const i = l.findIndex((x) => String(x).includes(w)); l.unshift(...l.splice(i, 1)); }; for (const w of ["Book", "Coffee", "Dogs", "Pineapple", "3am"]) front(PAIRS, w); front(DRAWINGS.date, "heart"); const names = JSON.parse(process.env.NAMES); const real = crypto.randomInt; crypto.randomInt = (n, ...r) => r.length ? real(n, ...r) : n === 20 ? (names.push(names[0]), names.shift()) : 0; }
const next = need("next"); const { initSocket } = await at("src/server/config/socket.js"); const { createApplication } = await at("src/server/index.js");
const app = (next.default ?? next)({ dev: process.env.DEMO_PROD !== "1", dir: web, hostname: "localhost", port: PORT }); await app.prepare(); process.env.NODE_ENV = "development";
const { prepareSmallFiles } = await at("src/server/utils/smallFiles.js");
const http = createServer(createApplication({ nextHandler: app.getRequestHandler(), smallFiles: process.env.DEMO_PROD === "1" ? await prepareSmallFiles(web) : null })); initSocket(http); http.listen(PORT, "127.0.0.1", () => console.log("demo ready"));
