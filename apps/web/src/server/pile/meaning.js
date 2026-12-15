import path from "node:path";
import { fileURLToPath } from "node:url";

import { CRISIS_EXAMPLES } from "./safety.js";

// Runs on this server. Notes are never sent to an outside service.
export const MODEL = "Xenova/paraphrase-multilingual-MiniLM-L12-v2";
export const MODEL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../.models");

// Measured on the pairs in tests/pileMeaning.test.js. Raise SAME for fewer, surer matches.
const SAME = 0.54;
const MOOD_GAP = 0.27;
const SWAP = 0.6;
const CRISIS = 0.75;

const MOOD = {
  up: ["I love it and I am happy", "everything is going well", "I feel great", "I am good at this", "it is better now"],
  down: ["I hate it and I am unhappy", "everything is going badly", "I feel terrible", "I am bad at this", "it is worse now"],
};

let ready = null;
const load = async () => {
  const { env, pipeline } = await import("@huggingface/transformers");
  env.allowRemoteModels = false;
  env.localModelPath = `${MODEL_ROOT}/`;
  const extract = await pipeline("feature-extraction", MODEL, { dtype: "q8" });
  const run = async (text) => Float32Array.from((await extract(text, { pooling: "mean", normalize: true })).data);
  const all = (list) => Promise.all(list.map(run));
  const [up, down, crisis] = await Promise.all([all(MOOD.up), all(MOOD.down), all(CRISIS_EXAMPLES)]);
  const axis = up[0].map((_, i) => up.reduce((sum, v) => sum + v[i], 0) - down.reduce((sum, v) => sum + v[i], 0));
  const size = Math.hypot(...axis);
  return { run, mood: axis.map((v) => v / size), crisis };
};
const model = () => {
  ready ??= load().catch((error) => { ready = null; throw error; });
  return ready;
};
export const warmUp = async () => { await model(); };

export const dot = (a, b) => {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) sum += a[i] * b[i];
  return sum;
};
export const embed = async (text) => (await model()).run(text);
export const isCrisis = async (vector) => (await model()).crisis.some((example) => dot(example, vector) >= CRISIS);

export const pack = (vector) => Buffer.from(Int8Array.from(vector, (v) => Math.max(-127, Math.min(127, Math.round(v * 127 * 2)))).buffer);
export const unpack = (buffer) => {
  const out = Float32Array.from(new Int8Array(buffer.buffer, buffer.byteOffset, buffer.length));
  const size = Math.hypot(...out) || 1;
  return out.map((v) => v / size);
};

// Looser than `agrees`, because being told "so close" is half the fun.
const GOT = 0.56;
const NEAR = 0.4;
export async function closeness(hidden, guess) {
  const [a, b] = await Promise.all([embed(hidden), embed(guess)]);
  const score = dot(a, b);
  const { mood } = await model();
  const turned = Math.abs(dot(a, mood) - dot(b, mood)) >= MOOD_GAP;
  if (score >= GOT && !turned) return "got";
  return score >= NEAR ? "near" : "no";
}

const NOT = /^(?:not?|never|nobody|none|without|\w+n't|cannot|cant|dont|isnt|wont|nahi|nahin|नहीं|मत|nie|nicht|kein\w*|pas|jamais|nunca|jamás|não|nem)$/iu;
const FILLER = new Set("a an the i i'm i've i'd im me my mine myself you your is am are was were be been being it it's its to of in on at for and or but so that this just really very too today now anymore again still always ever have has had do did does feel feels feeling like".split(" "));
const words = (text) => text.toLowerCase().match(/[\p{L}\p{M}\p{N}']+/gu) || [];
const small = new Map();
const wordVector = async (phrase) => {
  if (!small.has(phrase)) {
    if (small.size > 5000) small.clear();
    small.set(phrase, await embed(phrase));
  }
  return small.get(phrase);
};

/** 0 when two thoughts differ, otherwise how close they are. Prefers no match to a wrong one. */
export async function agrees(a, b) {
  const score = dot(a.vector, b.vector);
  if (score < SAME) return 0;
  const { mood } = await model();
  if (Math.abs(dot(a.vector, mood) - dot(b.vector, mood)) >= MOOD_GAP) return 0;

  // Same sentence shape: "I miss my mom" and "I miss my ex" score high, so compare
  // only what was swapped, and treat one extra "not" as the opposite.
  const A = new Set(words(a.text));
  const B = new Set(words(b.text));
  const shared = [...A].filter((word) => B.has(word));
  const content = (set) => [...set].filter((word) => !FILLER.has(word) && !NOT.test(word));
  const sharedContent = shared.filter((word) => !FILLER.has(word) && !NOT.test(word));
  const negated = (set) => [...set].filter((word) => NOT.test(word)).length % 2;
  if (negated(A) !== negated(B) && sharedContent.length / Math.max(1, Math.min(content(A).length, content(B).length)) >= 0.5) return 0;
  if (shared.length / Math.min(A.size, B.size) >= 0.5) {
    const onlyA = content(A).filter((word) => !B.has(word));
    const onlyB = content(B).filter((word) => !A.has(word));
    if (onlyA.length && onlyB.length && dot(await wordVector(onlyA.join(" ")), await wordVector(onlyB.join(" "))) < SWAP) return 0;
  }
  return score;
}
