// Photos and voice messages, made on this device before anything is sent.
export const SECONDS = 60;
const BARS = 32;
const PIECE = 60_000; // one event may hold 90 KB at most

const jpeg = (canvas, quality) => new Promise((resolve) => { canvas.toBlob(resolve, "image/jpeg", quality); });
/** Draws the photo again, smaller. The copy doesn't hold where or when it was taken, or on what phone. */
export const shrink = async (file) => {
  const picture = await createImageBitmap(file);
  for (const [most, quality] of [[1280, 0.82], [1280, 0.6], [800, 0.6]]) {
    const scale = Math.min(1, most / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * scale)); canvas.height = Math.max(1, Math.round(picture.height * scale));
    const pen = canvas.getContext("2d"); pen.fillStyle = "#fff"; pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const blob = await jpeg(canvas, quality);
    if (blob && blob.size < 650_000) return { blob, size: [canvas.width, canvas.height] };
  }
  throw new Error("too big");
};

const even = (levels) => {
  const top = Math.max(0.02, ...levels);
  return Array.from({ length: BARS }, (_, i) => {
    const some = levels.slice(Math.floor((i * levels.length) / BARS), Math.max(Math.floor((i * levels.length) / BARS) + 1, Math.floor(((i + 1) * levels.length) / BARS)));
    return Math.round((Math.max(0, ...some) / top) * 100);
  });
};
/** Starts recording. `tick` hears the time and how loud it is. Throws when there is no microphone to use. */
export const record = async (tick) => {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const off = () => { for (const track of stream.getTracks()) track.stop(); };
  try {
    // Every browser plays mp4. The others are for browsers that can't make it.
    const type = ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((one) => MediaRecorder.isTypeSupported(one));
    const recorder = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 32_000 });
    const pieces = []; recorder.ondataavailable = ({ data }) => { if (data.size) pieces.push(data); };
    const audio = new AudioContext(); const meter = audio.createAnalyser(); meter.fftSize = 1024; audio.createMediaStreamSource(stream).connect(meter);
    const wave = new Float32Array(meter.fftSize); const levels = []; const began = performance.now(); let length = 0;
    const ended = new Promise((resolve) => { recorder.onstop = resolve; });
    const halt = () => {
      if (recorder.state === "inactive") return;
      clearInterval(timer); length = (performance.now() - began) / 1000; recorder.stop(); off(); void audio.close();
    };
    const timer = setInterval(() => {
      meter.getFloatTimeDomainData(wave);
      const loud = Math.sqrt(wave.reduce((sum, value) => sum + value * value, 0) / wave.length); levels.push(loud);
      const seconds = (performance.now() - began) / 1000;
      tick(Math.min(SECONDS, seconds), Math.min(1, loud * 6));
      if (seconds >= SECONDS) halt();
    }, 80);
    recorder.start();
    return {
      cancel: halt,
      async finish() { halt(); await ended; return { blob: new Blob(pieces, { type: type.split(";")[0] }), length, seconds: Math.max(1, Math.min(SECONDS, Math.round(length))), shape: even(levels) }; },
    };
  } catch (error) { off(); throw error; }
};

/** Sends a file in pieces. `ask` sends one event and waits for the answer. */
export const upload = async (ask, blob, about) => {
  const id = Date.now();
  for (let at = 0; ; at += PIECE) {
    const last = at + PIECE >= blob.size;
    const answer = await ask("share", { id, kind: about.kind, part: await blob.slice(at, at + PIECE).arrayBuffer(), last, ...(last ? about : {}) });
    if (!answer.ok || last) return answer;
  }
};
