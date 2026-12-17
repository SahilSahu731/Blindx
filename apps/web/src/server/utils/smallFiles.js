// On the live site, the scripts and styles in public/psst are minified and compressed once, when the server starts,
// instead of being sent as written. That makes the first visit about a third lighter. While developing, Next sends them as they are.
import { createHash } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import zlib from "node:zlib";

import { PAGE_HEADERS } from "./pageHeaders.js";

const TYPES = { ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };

export async function prepareSmallFiles(webRoot) {
  const dir = path.join(webRoot, "public", "psst");
  let minify = null;
  try { ({ minify } = createRequire(path.join(webRoot, "package.json"))("next/dist/compiled/terser")); } catch { /* sent unminified */ }
  const files = new Map();
  for (const name of fs.readdirSync(dir)) {
    const type = TYPES[path.extname(name)];
    if (!type) continue;
    let body = fs.readFileSync(path.join(dir, name), "utf8");
    if (minify && name.endsWith(".js")) {
      try { body = (await minify(body, { module: true, compress: true, mangle: true })).code; } catch { console.error("Could not minify", name); }
    }
    const raw = Buffer.from(body);
    files.set(`/psst/${name}`, {
      type, raw, etag: `"${createHash("sha1").update(raw).digest("base64url").slice(0, 16)}"`,
      br: zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }),
      gz: zlib.gzipSync(raw, { level: 9 }),
    });
  }
  return (req, res, next) => {
    const file = (req.method === "GET" || req.method === "HEAD") && files.get(req.path);
    if (!file) return next();
    for (const { key, value } of PAGE_HEADERS) res.setHeader(key, value);
    res.setHeader("Content-Type", file.type);
    res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    res.setHeader("ETag", file.etag);
    res.setHeader("Vary", "Accept-Encoding");
    if (req.headers["if-none-match"] === file.etag) return res.status(304).end();
    const accept = String(req.headers["accept-encoding"] || "");
    const [body, encoding] = /\bbr\b/.test(accept) ? [file.br, "br"] : /\bgzip\b/.test(accept) ? [file.gz, "gzip"] : [file.raw, null];
    if (encoding) res.setHeader("Content-Encoding", encoding);
    res.setHeader("Content-Length", body.length);
    return req.method === "HEAD" ? res.end() : res.end(body);
  };
}
