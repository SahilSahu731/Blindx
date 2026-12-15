import crypto from "node:crypto";

import { DARES, DRAWINGS, PAIRS, ROUNDS } from "../../../public/psst/games.js";
import { QUESTIONS } from "../../../public/psst/questions.js";

const MAX_INK = 20_000; // numbers on one board
const pick = (list) => list[crypto.randomInt(list.length)];
/** One nobody in this chat has seen yet, until they run out. */
const deal = (chat, name, pool) => {
  const used = (chat.used[name] ??= new Set());
  if (used.size >= pool.length) used.clear();
  const one = pick(pool.filter((each) => !used.has(each)));
  used.add(one);
  return one;
};

const STARTS = {
  same: (chat) => ({ pairs: Array.from({ length: ROUNDS }, () => deal(chat, "pairs", PAIRS)), round: 0, score: 0, picks: new Map(), last: null }),
  // Chance decides, but never the same person twice in a row.
  truth: (chat) => {
    const who = chat.spun ? chat.people.find((one) => one !== chat.spun) : pick(chat.people);
    chat.spun = who;
    return { who, kind: null, text: "", cheer: null };
  },
  draw: (chat) => ({ prompt: deal(chat, "drawings", DRAWINGS[chat.mode]), strokes: [], ink: 0 }),
};
export const TYPES = Object.keys(STARTS);
export const startGame = (chat, type) => {
  chat.game = { type, id: (chat.played += 1), done: false, ...STARTS[type](chat) };
  // Kept after the game, in case the drawing is why someone reports the chat.
  if (type === "draw") chat.board = chat.game.strokes;
};

/** What one of them sees. Their pick stays secret until both have chosen. */
export const viewGame = (chat, person) => {
  const { game } = chat;
  if (!game) return null;
  const them = chat.people.find((one) => one !== person);
  const shared = { type: game.type, id: game.id, done: game.done };
  if (game.type === "same") {
    const { last } = game;
    return {
      ...shared, round: game.round, pair: game.pairs[game.round] ?? null, score: game.score, picked: game.picks.get(person) ?? null, waiting: game.picks.has(them),
      last: last && { pair: last.pair, mine: last.picks.get(person), theirs: last.picks.get(them) },
    };
  }
  if (game.type === "truth") return { ...shared, mine: game.who === person, kind: game.kind, text: game.text, cheer: game.cheer };
  return { ...shared, prompt: game.prompt, colour: chat.people.indexOf(person), strokes: game.strokes.map(({ by, line, points }) => ({ colour: chat.people.indexOf(by), line, points })) };
};

// Each move answers false when it doesn't fit the game right now, or how far the blindfolds slip.
export const MOVES = {
  choose({ game }, person, { round, side }) {
    if (game?.type !== "same" || game.done || round !== game.round || game.picks.has(person)) return false;
    game.picks.set(person, side);
    if (game.picks.size < 2) return 0;
    const [one, two] = game.picks.values();
    if (one === two) game.score += 1;
    game.last = { pair: game.pairs[game.round], picks: game.picks };
    game.picks = new Map();
    game.round += 1;
    game.done = game.round === ROUNDS;
    return 1;
  },
  dare(chat, person, { kind }) {
    const { game } = chat;
    if (game?.type !== "truth" || game.done || game.who !== person) return false;
    Object.assign(game, { kind, text: deal(chat, kind, (kind === "truth" ? QUESTIONS : DARES)[chat.mode]) });
    return 0;
  },
  cheer({ game }, person, { emoji }) {
    if (game?.type !== "truth" || game.done || game.who === person || !game.kind) return false;
    Object.assign(game, { cheer: emoji, done: true });
    return 2;
  },
  stroke({ game }, person, { line, points }) {
    if (game?.type !== "draw" || game.done || game.ink + points.length > MAX_INK) return false;
    game.ink += points.length;
    game.strokes.push({ by: person, line, points });
    return 0;
  },
  undraw({ game }, person) {
    if (game?.type !== "draw" || game.done) return false;
    const line = Math.max(-1, ...game.strokes.filter(({ by }) => by === person).map((one) => one.line));
    if (line < 0) return false;
    const kept = game.strokes.filter((one) => one.by !== person || one.line !== line);
    game.strokes.splice(0, game.strokes.length, ...kept);
    game.ink = kept.reduce((sum, { points }) => sum + points.length, 0);
    game.undone = line;
    return 0;
  },
  finish({ game }) {
    if (game?.type !== "draw" || game.done) return false;
    game.done = true;
    // Only a drawing they both touched brings them closer.
    return new Set(game.strokes.map(({ by }) => by)).size === 2 ? 3 : 0;
  },
};
