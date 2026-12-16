import { ipKeyGenerator } from "express-rate-limit";
import { Server } from "socket.io";

import { openPsst } from "../psst/live.js";
import { clientAddress } from "../utils/clientAddress.js";
import { origins } from "../utils/origins.js";

const MAX_EVENT_BYTES = 90_000;
// Phone networks put hundreds of people behind one address, and each comes back a few times.
const MAX_CONNECTIONS_PER_IP = 400;
const connectionAttempts = new Map();

// A home has billions of IPv6 addresses to pick from, so those count as one.
const requestAddress = (request) => { const address = clientAddress(request.headers["x-forwarded-for"], request.socket?.remoteAddress); return address ? ipKeyGenerator(address) : "unknown"; };

// Addresses are only remembered for as long as they are counted.
const CONNECTION_WINDOW = 15 * 60 * 1000;
setInterval(() => {
  for (const [key, { startedAt }] of connectionAttempts) if (Date.now() - startedAt > CONNECTION_WINDOW) connectionAttempts.delete(key);
}, 60_000).unref();

const connectionAllowed = (request) => {
  const key = requestAddress(request);
  const now = Date.now();
  const current = connectionAttempts.get(key);
  if (!current || now - current.startedAt > CONNECTION_WINDOW) {
    connectionAttempts.set(key, { startedAt: now, count: 1 });
    return true;
  }
  current.count += 1;
  return current.count <= MAX_CONNECTIONS_PER_IP;
};

export const initSocket = (server) => {
  const allowed = origins();
  const io = new Server(server, {
    cors: { origin: [...allowed], methods: ["GET", "POST"] },
    maxHttpBufferSize: MAX_EVENT_BYTES,
    perMessageDeflate: false,
    allowRequest: (request, callback) => {
      const { origin } = request.headers;
      callback(null, connectionAllowed(request) && (!origin || allowed.has(origin.replace(/\/$/, ""))));
    },
  });
  // Everything happens in the chat's own namespace. Nothing is served on the main one.
  io.use((_, next) => next(new Error("Not found")));
  openPsst(io);
  return io;
};
