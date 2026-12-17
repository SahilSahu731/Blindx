import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";
import mongoose from "mongoose";
import next from "next";

const webRoot = path.dirname(fileURLToPath(import.meta.url));
const development = process.env.NODE_ENV !== "production";

// What is already set wins over these files.
dotenv.config({ path: path.join(webRoot, ".env.local"), quiet: true });
dotenv.config({ path: path.join(webRoot, ".env"), quiet: true });

const port = Number(process.env.PORT || 3000);
const hostname = process.env.BIND_HOST || "0.0.0.0";
const local = `http://localhost:${port}`;
if (!process.env.CLIENT_URL) process.env.CLIENT_URL = development ? local : "https://blindx.site";

const [{ default: connectDB }, { initSocket }, { createApplication }, { prepareSmallFiles }] = await Promise.all([
  import("./src/server/config/db.js"),
  import("./src/server/config/socket.js"),
  import("./src/server/index.js"),
  import("./src/server/utils/smallFiles.js"),
]);

const pages = next({ dev: development, dir: webRoot, hostname, port });
await pages.prepare();

const server = createServer(createApplication({ nextHandler: pages.getRequestHandler(), smallFiles: development ? null : await prepareSmallFiles(webRoot) }));
const sockets = initSocket(server);
try {
  await connectDB();
} catch {
  await pages.close().catch(() => undefined);
  process.exit(1);
}

server.listen(port, hostname, () => { console.log(`BlindX is ready at ${development ? local : process.env.CLIENT_URL}`); });

let closing = false;
const close = async (signal) => {
  if (closing) return;
  closing = true;
  console.log(`Received ${signal}, closing.`);
  const timeout = new Promise((resolve) => { setTimeout(resolve, 10_000); });
  sockets.disconnectSockets(true);
  await Promise.race([new Promise((resolve) => { sockets.close(resolve); }), timeout]);
  if (server.listening) await Promise.race([new Promise((resolve) => { server.close(resolve); }), timeout]);
  await Promise.race([pages.close(), timeout]);
  await Promise.race([mongoose.disconnect(), timeout]);
  process.exit(0);
};
process.on("SIGINT", () => void close("SIGINT"));
process.on("SIGTERM", () => void close("SIGTERM"));
