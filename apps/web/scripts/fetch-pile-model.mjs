// Downloads the pinned matching model (about 135 MB) and checks every file.
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const NAME = "Xenova/paraphrase-multilingual-MiniLM-L12-v2";
const REVISION = "2c4055b12046f11709e9df2c122e59ffbdc2f900";
const FILES = {
  "config.json": "05b570bff786faa5c4604152aa16f19f77ed6dfc31e47dd0f3dd987078693ac7",
  "tokenizer_config.json": "3f5961b9ac86288cccdb97f32fb848d6187c78e1603958c53f3ea1f296b7d8a2",
  "tokenizer.json": "b60b6b43406a48bf3638526314f3d232d97058bc93472ff2de930d43686fa441",
  "onnx/model_quantized.onnx": "66fc00f5f29afcaff34092e1bdd20008ca3918265a82fb9695a551e510cc4ebc",
};
const root = path.resolve(import.meta.dirname, "../.models", NAME);
const digest = (data) => crypto.createHash("sha256").update(data).digest("hex");

for (const [file, expected] of Object.entries(FILES)) {
  const target = path.join(root, file);
  const current = await fs.readFile(target).catch(() => null);
  if (current && digest(current) === expected) { console.log(`ok   ${file}`); continue; }
  const response = await fetch(`https://huggingface.co/${NAME}/resolve/${REVISION}/${file}`);
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
  const data = Buffer.from(await response.arrayBuffer());
  if (digest(data) !== expected) throw new Error(`${file}: checksum does not match, not saved`);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, data);
  console.log(`got  ${file}`);
}
