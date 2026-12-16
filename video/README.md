# The demo video

`psst-wide.mp4` (1920 x 1080) is for X, YouTube and the desktop. `psst-tall.mp4` (1080 x 1920) is for Reels, Shorts, TikTok and stories. Both are 62 seconds at 60 frames a second.

Everything on the phones is the real site, recorded while a script played both people. The music and sounds are made by `sound.py`, so there is nothing to license.

To make it again, with Chrome, ffmpeg and Python (numpy) installed, from the main folder:

1. `npm run build`
2. In `apps/web`: `NAMES='[5,12,18,3]' PORT=3108 DEMO_TOTAL=0 DEMO_PROD=1 DEMO_KEY=123456 node ../../video/server.mjs`
3. `K=4 node video/record.mjs` (about 5 minutes; the frames go to `~/.cache/psst-video`, about 3 GB)
4. `node video/render.mjs wide 1`, then `python3 video/sound.py`
5. `node video/render.mjs wide` and `node video/render.mjs tall`

Words, timing and camera moves are all in `story.js`. `node video/render.mjs wide 12 50.4` draws only those seconds, for a quick look.

The finished videos are not in git (about 50 MB each), so keep your own copy. `cover-wide.jpg` and `cover-tall.jpg` are the cover pictures.
