// Photos and voice messages. They come in pieces, because one event may hold 90 KB at most.
export const LIMITS = { photo: 700_000, voice: 600_000 };
export const SECONDS = 60;
const KEPT = 8; // how many a chat holds on to

const starts = (data, at, bytes) => bytes.every((byte, i) => data[at + i] === byte);
/** What the file really is, or null. Never trusts what the sender calls it. */
export const typeOf = (kind, data) => {
  if (kind === "photo") return starts(data, 0, [0xff, 0xd8, 0xff]) ? "image/jpeg" : null;
  if (starts(data, 0, [0x1a, 0x45, 0xdf, 0xa3])) return "audio/webm";
  return starts(data, 4, [0x66, 0x74, 0x79, 0x70]) ? "audio/mp4" : null;
};

/** Adds one piece. Gives back the whole file after the last one, or null while it waits for more. */
export const collect = (person, { id, kind, part, last }) => {
  if (person.upload?.id !== id) person.upload = { id, kind, parts: [], size: 0 };
  const { upload } = person;
  upload.parts.push(part);
  upload.size += part.length;
  if (upload.kind !== kind || upload.size > LIMITS[kind]) { person.upload = null; return false; }
  if (!last) return null;
  person.upload = null;
  return Buffer.concat(upload.parts);
};

/** Older ones are let go, so a long chat doesn't fill the memory. */
export const trim = (log) => {
  for (const line of log.filter(({ media }) => media?.data).slice(0, -KEPT)) line.media = { ...line.media, data: null };
};

/** Everything being held right now, in bytes, counting each chat once. */
export const weigh = (people) => {
  const chats = new Set(people.flatMap(({ chat, last }) => [chat, last]).filter(Boolean));
  let bytes = people.reduce((sum, { upload }) => sum + (upload?.size ?? 0), 0);
  for (const { log } of chats) for (const { media } of log) bytes += media?.data?.length ?? 0;
  return bytes;
};

export const NAMES = { photo: "[photo]", voice: "[voice message]" };
const REPORTED = 3;
/** The last few the reported person sent, for a reviewer. */
export const forReport = (log, them) => log.filter(({ by, media }) => by === them && media?.data).slice(-REPORTED).map(({ media }) => ({ kind: media.kind, type: media.type, data: media.data }));
