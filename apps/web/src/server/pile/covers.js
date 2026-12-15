import { closeness } from "./meaning.js";
import PileCover from "./cover.model.js";
import PileNote from "./note.model.js";
import { check, normalize } from "./safety.js";
import { dayId, hashKey, PileError, resetIndex } from "./service.js";

const DAY = 24 * 60 * 60 * 1000;
const MAX_HIDDEN = 8;
const MIN_SHOWN = 2;
const KEEP_CLOSE = 20;
const gone = () => new PileError(404, "GONE", "This note isn't in the pile any more.");
const visible = () => ({ hidden: false, expiresAt: { $gt: new Date() } });

const split = (text, { from, to }) => {
  const words = text.split(" ");
  return { before: words.slice(0, from).join(" "), hidden: words.slice(from, to + 1).join(" "), after: words.slice(to + 1).join(" ") };
};

/** The writer chooses which words to hide, or takes the note out of the game at any time. */
export async function chooseCover(key, cover) {
  const note = await PileNote.findOne({ keyHash: hashKey(key), ...visible() }).lean();
  if (!note) throw gone();
  if (cover) {
    const total = note.text.split(" ").length;
    const hidden = cover.to - cover.from + 1;
    if (cover.to >= total || hidden < 1 || hidden > MAX_HIDDEN || total - hidden < MIN_SHOWN) {
      throw new PileError(422, "COVER", `Hide up to ${MAX_HIDDEN} words, and leave at least ${MIN_SHOWN} showing.`);
    }
    if (await PileCover.exists({ note: note._id })) throw new PileError(409, "ALREADY", "Strangers are already guessing this one.");
  } else {
    await PileCover.deleteOne({ note: note._id });
  }
  await PileNote.updateOne({ _id: note._id }, { $set: { cover } });
  resetIndex();
}

/** Never includes the hidden words: those are only sent with the result of a guess. */
export async function todaysCover() {
  const cover = await PileCover.findById(dayId()).lean();
  if (!cover || !await PileNote.exists({ _id: cover.note, ...visible() })) return null;
  const { _id: id, before, after, feeling, guessed, got } = cover;
  return { id, before, after, guessed, got, ...(feeling ? { feeling } : {}) };
}

/** `guess` is null when someone gives up. `firstTime` says if this visitor is new today, and is only
 *  asked once the guess is known to be good, so a blank one does not use up their turn. */
export async function guessCover(id, guess, firstTime) {
  if (id !== dayId()) throw new PileError(409, "NEW_DAY", "A new covered note just arrived. Have a look at that one.");
  const cover = await PileCover.findById(id).lean();
  const note = cover && await PileNote.findOne({ _id: cover.note, ...visible() }).lean();
  if (!note) throw gone();

  const text = guess === null ? null : normalize(guess);
  if (text !== null && !/[\p{L}\p{N}]/u.test(text)) throw new PileError(422, "LENGTH", "Write a guess first. One word is enough.");
  const result = text === null ? "gaveup" : await closeness(cover.hidden, text);
  let { guessed, got } = cover;
  if (text !== null && firstTime()) {
    guessed += 1;
    if (result === "got") got += 1;
    // Only guesses that mean the same as this approved note are ever shown to others.
    const room = text.split(" ").length <= cover.hidden.split(" ").length + 4;
    const fresh = result === "got" && room && !check(text) && text.toLowerCase() !== cover.hidden.toLowerCase();
    await PileCover.updateOne({ _id: id }, {
      $inc: { guessed: 1, got: result === "got" ? 1 : 0 },
      ...(fresh ? { $push: { close: { $each: [text], $slice: -KEEP_CLOSE } } } : {}),
    });
  }
  const others = [...new Set(cover.close)].filter((other) => other.toLowerCase() !== text?.toLowerCase()).slice(-4);
  return {
    result, guessed, got, others, hidden: cover.hidden,
    note: { id: note._id, text: note.text, meToo: note.meToo, ...(note.feeling ? { feeling: note.feeling } : {}) },
  };
}

/** Gives a covered note the next empty day. Returns that day. */
export async function schedule(noteId) {
  const note = await PileNote.findOne({ _id: noteId, cover: { $ne: null }, ...visible() }).lean();
  if (!note) throw gone();
  if (await PileCover.exists({ note: noteId })) throw new PileError(409, "ALREADY", "This note already has a day.");
  const start = Date.parse(`${dayId()}T00:00:00Z`);
  for (let day = start; day + DAY <= note.expiresAt.getTime(); day += DAY) {
    try {
      const cover = await PileCover.create({ _id: dayId(day), note: noteId, ...split(note.text, note.cover), feeling: note.feeling ?? null, expiresAt: note.expiresAt });
      resetIndex();
      return cover._id;
    } catch (error) {
      if (error?.code !== 11000) throw error;
      if (await PileCover.exists({ note: noteId })) throw new PileError(409, "ALREADY", "This note already has a day.");
    }
  }
  throw new PileError(409, "FULL", "Every day until this note expires is already taken.");
}
export async function unschedule(noteId) {
  if (!(await PileCover.deleteOne({ note: noteId })).deletedCount) throw gone();
  resetIndex();
}
export async function clearGuesses(noteId) {
  if (!(await PileCover.updateOne({ note: noteId }, { $set: { close: [] } })).matchedCount) throw gone();
}
