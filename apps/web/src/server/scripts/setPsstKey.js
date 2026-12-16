// Sets the six digit key of Psst's admin page: npm run psst:key
// It asks for the key here and saves only a hash of it, in the database MONGO_URI points to.
import readline from "node:readline";

import mongoose from "mongoose";

import connectDB from "../config/db.js";
import { setKey, weak } from "../psst/door.js";
import { store } from "../psst/door.model.js";

// Dots instead of digits, so the key doesn't stay on the screen.
const ask = (question, hidden = true) => new Promise((resolve) => {
  const line = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  line.question(question, (answer) => { line.close(); if (hidden) process.stdout.write("\n"); resolve(answer.trim()); });
  if (hidden) line._writeToOutput = (text) => { if (text.includes(question)) process.stdout.write(question + "•".repeat(line.line.length)); else if (text.trim()) process.stdout.write("•"); };
});

if (!process.stdin.isTTY) { console.error("Run this in a terminal, so you can type the key yourself."); process.exit(1); }
try {
  await connectDB();
  const { host, name } = mongoose.connection;
  if ((await ask(`The key will be saved in the database "${name}" on ${host}. Is that the right one? (yes/no) `, false)).toLowerCase() !== "yes") throw new Error("Nothing was changed.");
  const key = await ask("New key, 6 digits: ");
  const problem = weak(key);
  if (problem) throw new Error(problem);
  if (await ask("The same key again: ") !== key) throw new Error("Those two weren't the same. Nothing was changed.");
  await setKey(store, key);
  console.log("Done. Only a hash of the key was saved. Open /psst/admin and sign in with it.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
