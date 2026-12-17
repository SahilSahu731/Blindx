# The demo video

`blindx-wide.mp4` (1920 x 1080) is for X, YouTube and the desktop. `blindx-tall.mp4` (1080 x 1920) is for Reels, Shorts, TikTok and stories. Both are 62 seconds at 60 frames a second.

Everything on the phones is the real site, recorded while a script played both people. The music and sounds are made by `sound.py`, so there is nothing to license. The voice is Kokoro's "af_heart", a made-up voice that is free to use (Apache 2.0); what she says is in `story.js`.

To make it again, with Chrome, ffmpeg and Python (numpy) installed, from the main folder:

1. `npm run build`
2. In `apps/web`: `NAMES='[5,12,18,3]' PORT=3108 DEMO_TOTAL=0 DEMO_PROD=1 DEMO_KEY=123456 node ../../video/server.mjs`
3. `K=4 node video/record.mjs` (about 5 minutes; the frames go to `~/.cache/psst-video`, about 3 GB)
4. `node video/render.mjs wide 1`, then her voice, then `python3 video/sound.py`. For the voice, put `kokoro-v1.0.onnx` and `voices-v1.0.bin`
   (from the kokoro-onnx releases on GitHub) in a folder, install `kokoro-onnx` and `soundfile` in a Python virtual environment, and run
   `KOKORO=that/folder python video/voice.py` with that environment's Python. Without `voice.wav` the video has music only.
5. `node video/render.mjs wide` and `node video/render.mjs tall`

Words, timing and camera moves are all in `story.js`. `node video/render.mjs wide 12 50.4` draws only those seconds, for a quick look.

The finished videos are not in git (about 50 MB each), so keep your own copy. `cover-wide.jpg` and `cover-tall.jpg` are the cover pictures.
