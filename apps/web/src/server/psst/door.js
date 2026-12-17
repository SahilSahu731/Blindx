import crypto from "node:crypto";
import { promisify } from "node:util";

// The lock on BlindX's admin page: one key of six digits. That is only a million keys, so what
// keeps people out is how few of them anybody gets to try. Tries are counted in the database,
// before the key is looked at, so neither a restart nor many at once gives extra ones.
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
export const SESSION = 12 * HOUR;
export const DEVICE = 180 * DAY;
export const LIMITS = {
  soon: [5, 15 * MINUTE], // from one address
  day: [15, DAY], // from one address
  all: [30, DAY], // from everyone together, so that many addresses don't help
  device: [10, HOUR], // a browser that opened the door before, so strangers can't lock the owner out
};

const scrypt = promisify(crypto.scrypt);
const stretch = (key, salt) => scrypt(key, Buffer.from(salt, "base64"), 32, { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 2 ** 20 });
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b);
const digest = (value) => crypto.createHash("sha256").update(String(value)).digest("base64url");
const secret = () => crypto.randomBytes(32).toString("base64url");

/** Why a key can't be used, or null. The first guesses anyone makes are refused. */
export const weak = (key) => {
  if (!/^\d{6}$/.test(key)) return "The key has to be exactly 6 digits.";
  const steps = [...key].slice(1).map((digit, i) => Number(digit) - Number(key[i]));
  if (new Set(key).size < 3 || steps.every((step) => step === steps[0]) || key.slice(0, 3) === key.slice(3) || key.slice(0, 2).repeat(3) === key) return "That one is too easy to guess. Pick six digits without a pattern.";
  return null;
};

/** Saves a new key, as a hash, and signs everyone out. */
export const setKey = async (store, key) => {
  const problem = weak(key);
  if (problem) throw new Error(problem);
  const salt = crypto.randomBytes(16).toString("base64");
  const hash = (await stretch(key, salt)).toString("base64");
  await store.clear();
  await store.put("key", { salt, hash, version: secret() });
};

const alive = async (store, kind, token, version) => {
  if (!token || !version) return false;
  const found = await store.get(`${kind}:${digest(token)}`);
  return Boolean(found && found.version === version && found.expiresAt > new Date());
};

export const isOpen = async (store, token) => alive(store, "session", token, (await store.get("key"))?.version);

/** Tries a key. @returns {{ state: "unset" | "wait" | "wrong" } | { state: "open", session: string, device: string }} */
export const tryKey = async (store, { key, address, device }) => {
  const lock = await store.get("key");
  if (!lock) return { state: "unset" };
  const now = Date.now();
  const known = await alive(store, "device", device, lock.version);
  const counters = known ? [["device", digest(device)]] : [["soon", digest(address)], ["day", digest(address)], ["all", ""]];
  const ids = [];
  for (const [kind, who] of counters) {
    const [max, length] = LIMITS[kind];
    const window = Math.floor(now / length); const id = `try:${kind}:${who}:${window}`;
    // Someone who already used theirs up doesn't take from everyone else's.
    if (await store.add(id, 1, new Date((window + 2) * length)) > max) return { state: "wait" };
    ids.push(id);
  }
  if (!same(await stretch(String(key), lock.salt), Buffer.from(lock.hash, "base64"))) return { state: "wrong" };
  for (const id of ids) await store.add(id, -1);
  const session = secret(); const remembered = known ? device : secret();
  await store.put(`session:${digest(session)}`, { version: lock.version, expiresAt: new Date(now + SESSION) });
  await store.put(`device:${digest(remembered)}`, { version: lock.version, expiresAt: new Date(now + DEVICE) });
  return { state: "open", session, device: remembered };
};

export const close = (store, token) => (token ? store.drop(`session:${digest(token)}`) : undefined);
