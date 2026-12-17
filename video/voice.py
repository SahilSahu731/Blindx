# Her voice: reads the lines and times in sounds.json (from story.js) and writes voice.wav, with Kokoro's "af_heart" voice.
# Needs kokoro-onnx and its two model files (kokoro-v1.0.onnx, voices-v1.0.bin) in the folder KOKORO points to. See README.md.
import json
import os

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

SR = 48000
BOX = os.environ.get("SHOTS", os.path.expanduser("~/.cache/psst-video"))
HOME = os.environ.get("KOKORO", ".")
plan = json.load(open(f"{BOX}/sounds.json"))
kokoro = Kokoro(f"{HOME}/kokoro-v1.0.onnx", f"{HOME}/voices-v1.0.bin")
track = np.zeros(int((plan["length"] + 1) * SR))
ends = 0.0
for at, text in plan["voice"]:
    sound, rate = kokoro.create(text, voice="af_heart", speed=1.0, lang="en-us")
    sound = np.interp(np.arange(0, len(sound), rate / SR), np.arange(len(sound)), sound)  # to 48 kHz
    loud = np.flatnonzero(np.abs(sound) > 0.01)
    sound = sound[max(0, loud[0] - int(0.02 * SR)) : loud[-1] + int(0.08 * SR)]  # no silence at either end, so `at` is when she starts
    if at < ends:
        print(f"warning: '{text}' starts at {at} but the line before ends at {ends:.2f}")
    i = int(at * SR)
    track[i : i + len(sound)] += sound[: len(track) - i]
    ends = at + len(sound) / SR
    print(f"{at:5.2f}-{ends:5.2f}  {text}")
sf.write(f"{BOX}/voice.wav", track / max(1e-9, np.abs(track).max()) * 0.9, SR)
