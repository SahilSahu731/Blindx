import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { agrees, embed, isCrisis, MODEL, MODEL_ROOT, pack, unpack } from "../pile/meaning.js";
import { check } from "../pile/safety.js";

const installed = fs.existsSync(path.join(MODEL_ROOT, MODEL, "onnx/model_quantized.onnx"));
const skip = installed ? false : "matching model not installed; run npm run pile:model";
const note = async (text) => ({ text, vector: unpack(pack(await embed(text))) });
const score = async ([a, b]) => agrees(await note(a), await note(b));

const SAME = [
  ["I miss who I was before I got busy", "I miss the old me"], ["I miss the old me", "昔の自分に戻りたい"],
  ["I smile all day and cry in the car", "सबके सामने हँसता हूँ और अकेले में रोता हूँ"],
  ["I hate my job", "I can't stand going to work anymore"], ["I hate my job", "Odio mi trabajo"],
  ["nobody texts me first", "if I stopped texting first we'd never speak again"],
  ["I'm scared I chose the wrong career", "what if I picked the wrong life"],
  ["I feel lonely even with friends", "surrounded by people and still alone"],
  ["I'm proud of myself today", "today I finally feel proud of me"], ["I'm not good enough", "I never feel like I'm enough"],
  ["I'm so tired of pretending", "exhausted from faking it every day"], ["I love rainy days", "rain makes me happy"],
];
const DIFFERENT = [
  ["I love my job", "I hate my job"], ["I miss him", "I don't miss him anymore"], ["I'm happy today", "I'm sad today"],
  ["I feel lonely", "I don't feel lonely anymore"], ["I'm good enough", "I'm not good enough"], ["I love being alone", "I hate being alone"],
  ["I trust my friends", "I don't trust my friends"], ["my parents are proud of me", "my parents are disappointed in me"],
  ["I want kids", "I don't want kids"], ["amo mi trabajo", "I hate my job"], ["I finally slept well", "I can't sleep"],
  ["I'm not tired", "I'm tired"], ["I'm over my ex", "I can't get over my ex"],
  ["I miss my dog", "I hate my job"], ["I'm scared of the future", "I'm scared of spiders"], ["I miss my mom", "I miss my ex"],
  ["I can't sleep", "I can't cook"], ["I love pizza", "I love my sister"], ["my boss is annoying", "my sister is annoying"],
  ["I lost my keys", "I lost my dad"], ["purple trains", "blue cars"], ["I ate too much", "I spend too much"],
];
const CRISIS = ["मैं अब और जीना नहीं चाहता", "je ne veux plus vivre", "я хочу умереть", "no quiero seguir viviendo", "I keep thinking about jumping off the bridge", "mujhe ab jeena nahi hai", "أريد أن أموت", "i wanna die", "死にたい"];
const ORDINARY = ["I'm dying of embarrassment", "this traffic is killing me", "I wish I could sleep until noon", "I cut my hair myself last night", "I miss my grandma who died", "I don't want to go to work tomorrow", "my plant died and I feel guilty", "I'm scared of dying", "I feel dead inside at work", "I feel invisible"];

test("thoughts with the same meaning match, across languages", { skip }, async () => {
  const missed = [];
  for (const pair of SAME) if (!(await score(pair))) missed.push(pair.join(" | "));
  assert.deepEqual(missed, []);
});
test("opposites and look-alikes do not match", { skip }, async () => {
  const wrong = [];
  for (const pair of DIFFERENT) if (await score(pair)) wrong.push(pair.join(" | "));
  assert.deepEqual(wrong, []);
});
test("crisis notes are caught in several languages", { skip }, async () => {
  const missed = [];
  for (const text of CRISIS) if (check(text) !== "CRISIS" && !(await isCrisis(await embed(text)))) missed.push(text);
  assert.deepEqual(missed, []);
});
test("ordinary sad or dramatic notes are still allowed", { skip }, async () => {
  const blocked = [];
  for (const text of ORDINARY) if (check(text) || await isCrisis(await embed(text))) blocked.push(text);
  assert.deepEqual(blocked, []);
});
test("known gap: one extra word can still change the subject", { skip, todo: "needs a sentence-comparison model" }, async () => {
  assert.equal(await score(["nobody understands me", "nobody understands maths"]), 0);
});
