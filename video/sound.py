# Makes the music and the sound effects from nothing, so there is no licence to worry about.
# 120 beats a minute: a beat is half a second, a bar is two. Reads sounds.json, writes sound.wav.
import json
import os
import sys
import wave

import numpy as np

SR = 48000
BOX = os.environ.get("SHOTS", os.path.expanduser("~/.cache/psst-video"))
plan = json.load(open(f"{BOX}/sounds.json"))
LENGTH = plan["length"]
N = int((LENGTH + 1) * SR)
rng = np.random.default_rng(7)


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def span(seconds):
    return np.arange(int(seconds * SR)) / SR


def low(x, cut):
    """Keeps what is below `cut` hertz, softly."""
    f = np.fft.rfft(x)
    f /= 1 + (np.fft.rfftfreq(len(x), 1 / SR) / cut) ** 4
    return np.fft.irfft(f, len(x))


def high(x, cut):
    return x - low(x, cut)


def put(track, at, sound, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i < 0 or i >= N:
        return
    sound = sound[: N - i]
    track[0, i : i + len(sound)] += sound * gain * np.cos((pan + 1) * np.pi / 4) * 1.414
    track[1, i : i + len(sound)] += sound * gain * np.sin((pan + 1) * np.pi / 4) * 1.414


# ---------- instruments ----------
def keys(note, long=1.6):
    """A warm electric piano."""
    t = span(long)
    f = hz(note)
    body = np.sin(2 * np.pi * f * t + 1.1 * np.exp(-5 * t) * np.sin(2 * np.pi * f * t)) + 0.16 * np.exp(-9 * t) * np.sin(2 * np.pi * f * 7 * t)
    return body * np.exp(-2.6 * t) * np.minimum(1, t / 0.004) * np.minimum(1, (long - t) / 0.05)


def pluck(note, long=0.5):
    t = span(long)
    f = hz(note)
    return (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(4 * np.pi * f * t) * np.exp(-14 * t) + 0.12 * np.sin(8 * np.pi * f * t) * np.exp(-30 * t)) * np.exp(-8 * t) * np.minimum(1, t / 0.002)


def pad(notes, long):
    t = span(long)
    sound = np.zeros_like(t)
    for note in notes:
        for d in (-0.07, 0, 0.08):
            sound += 2 * ((hz(note + d) * t + rng.random()) % 1) - 1
    return low(sound, 1100) * np.minimum(1, t / 0.25) * np.minimum(1, (long - t) / 0.35) / len(notes)


def bass(note, long):
    t = span(long)
    f = hz(note)
    return np.tanh(1.5 * (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) * np.exp(-6 * t))) * np.minimum(1, t / 0.006) * np.minimum(1, (long - t) / 0.03) * np.exp(-1.1 * t)


t = span(0.4)
KICK = np.sin(2 * np.pi * (46 * t + 5.2 * (1 - np.exp(-32 * t)))) * np.exp(-8.5 * t)
t = span(0.35)
HEART = np.sin(2 * np.pi * (44 * t + 1.6 * (1 - np.exp(-28 * t)))) * np.exp(-11 * t)
t = span(0.28)
noise = rng.standard_normal(len(t))
CLAP = low(high(noise, 900), 6500) * (np.exp(-22 * t) + sum(0.6 * np.exp(-130 * np.abs(t - d)) for d in (0.0, 0.011, 0.022)))
t = span(0.06)
HAT = high(rng.standard_normal(len(t)), 7500) * np.exp(-75 * t)
t = span(0.12)
SHAKE = high(rng.standard_normal(len(t)), 5200) * np.sin(np.pi * t / 0.12) ** 2

# ---------- the song ----------
music, drums, wet = np.zeros((2, N)), np.zeros((2, N)), np.zeros((2, N))
CHORDS = [[53, 57, 60, 64], [55, 59, 62, 64], [52, 55, 59, 62], [57, 60, 64, 67]]  # F, G, Em, Am: hopeful, a little shy
ROOTS = [41, 43, 40, 45]
TUNE = [[76, 0], [79, 1], [81, 1.5], [79, 2.5], [74, 4], [76, 5], [79, 5.5], [71, 6.5], [72, 8], [74, 9], [76, 9.5], [79, 10.5], [76, 12], [72, 13], [74, 13.5], [76, 14.5]]  # note, beat
DROP, QUIET, BACK, END = 4, 44.9, 50, 57
BARS = int(LENGTH // 2)
kicks = []
for bar in range(BARS):
    at = bar * 2.0
    i = bar % 4
    chord = CHORDS[i]
    full = DROP <= at < 44 or BACK <= at < 56
    big = 16 <= at < 44 or BACK <= at < 56
    if at >= 58:  # the last chord rings out
        break
    if at == 56:
        chord = CHORDS[1]
    gain = 0.1 if full else 0.085
    for n, note in enumerate(chord):
        for when in ((0, 0.75, 1.5) if full else (0,)):
            put(music, at + when + n * 0.012, keys(note, 1.5 if not full else 0.9), gain, (n - 1.5) * 0.25)
    if not full:  # a soft music box while it's quiet
        for n, note in enumerate([chord[0], chord[2], chord[3], chord[2] + 12, chord[3], chord[2], chord[1], chord[2]]):
            put(wet, at + n * 0.25, pluck(note + 12), 0.075, 0.4 if n % 2 else -0.4)
    put(music, at, pad([x + 12 for x in chord], 2.2), 0.04 if big else 0.024)
    if full:
        for when, long in ((0, 0.6), (0.75, 0.22), (1.0, 0.4), (1.5, 0.22), (1.75, 0.22)):
            put(music, at + when, bass(ROOTS[i] + (12 if when in (0.75, 1.75) else 0), long), 0.105)
        for when in (0, 0.5, 1, 1.5):
            put(drums, at + when, KICK, 0.25)
            kicks.append(at + when)
        for when in (0.5, 1.5):
            put(drums, at + when, CLAP, 0.24)
        for n in range(8):
            put(drums, at + n * 0.25, HAT, 0.3 if n % 2 else 0.15, 0.25)
        if big:
            for n in range(16):
                put(drums, at + n * 0.125, SHAKE, 0.1 if n % 4 else 0.16, -0.35)
    elif at < DROP or QUIET - 1 <= at < BACK:  # only a heartbeat
        for when in (0, 0.22, 1, 1.22):
            put(drums, at + when, HEART, 0.3 if when in (0, 1) else 0.2)
for start in (4, 12, 20, 28, 36, 50):
    for note, beat in TUNE:
        at = start + beat / 2
        if QUIET - 0.9 <= at < BACK or at >= 56:
            continue
        loud = 0.075 if start in (4, 20) else 0.095
        put(wet, at, pluck(note, 0.7), loud, 0.15)
        if start in (12, 28, 36, 50):
            put(wet, at, pluck(note + 12, 0.5), loud * 0.35, -0.3)
for n, note in enumerate([41, 53, 60, 64, 67, 72, 76, 79]):  # the end card, and the last one
    put(wet, 57.0 + n * 0.02, keys(note, 2.4), 0.1, (n - 3.5) * 0.15)
    put(wet, 59.0 + n * 0.05, keys(note, 3.4), 0.11, (n - 3.5) * 0.15)
for at in (57, 59):
    put(drums, at, KICK, 0.28)
# It climbs before each big moment.
for start, long in ((2.4, 1.6), (48, 2)):
    t = span(long)
    rise = high(rng.standard_normal(len(t)), 2500) * (t / long) ** 3
    put(wet, start, rise, 0.1)
for at in (4, 16, 50):
    t = span(1.8)
    put(wet, at, high(rng.standard_normal(len(t)), 4500) * np.exp(-3.2 * t), 0.1)

duck = np.ones(N)  # everything bows a little to the kick
shape = 1 - 0.42 * np.exp(-span(0.4) * 11)
for at in kicks:
    i = int(at * SR)
    duck[i : i + len(shape)] = np.minimum(duck[i : i + len(shape)], shape[: N - i])


# ---------- effects ----------
def sweep(a, b, long, power=1.0):
    t = span(long)
    return np.sin(2 * np.pi * (a * t + (b - a) * t ** (power + 1) / ((power + 1) * long**power)))


def air(long, cut, peak=0.5):
    t = span(long) / long
    return low(high(rng.standard_normal(len(t)), 350), cut) * np.where(t < peak, t / peak, (1 - t) / (1 - peak)) ** 2


def chime(notes, step=0.07, long=0.9):
    sound = np.zeros(int((step * len(notes) + long) * SR))
    for n, note in enumerate(notes):
        one = pluck(note, long)
        i = int(n * step * SR)
        sound[i : i + len(one)] += one
    return sound


def effect(kind):
    t = span(0.14)
    if kind == "key":
        one = high(rng.standard_normal(int(0.018 * SR)), 2200)
        return one * np.exp(-span(0.018) * 260) * (0.7 + 0.5 * rng.random()), 0.05
    if kind == "tap":
        return np.sin(2 * np.pi * 950 * t) * np.exp(-60 * t) + 0.5 * np.sin(2 * np.pi * 320 * t) * np.exp(-45 * t), 0.13
    if kind in ("pop1", "pop2"):
        a = 420 if kind == "pop1" else 560
        return sweep(a, a * 2, 0.12) * np.exp(-26 * span(0.12)), 0.2
    if kind == "yes":
        return chime([84, 88]), 0.11
    if kind == "win":
        return chime([77, 81, 84, 88, 93], 0.06), 0.1
    if kind == "whoosh":
        return air(0.55, 3200), 0.3
    if kind == "cloth":
        return air(1.1, 2000, 0.45), 0.6
    if kind == "land":
        return sweep(220, 70, 0.22, 0.5) * np.exp(-14 * span(0.22)), 0.4
    if kind == "kiss":
        a = sweep(700, 2300, 0.09) * np.sin(np.pi * span(0.09) / 0.09) ** 2
        return np.concatenate([a, np.zeros(int(0.12 * SR)), a * 0.5]), 0.25
    if kind == "fly":
        return air(2.0, 2600, 0.8), 0.22
    if kind == "off":
        return np.concatenate([air(0.3, 5200, 0.7) * 1.6, chime([72, 76, 79, 84, 88, 91, 96], 0.045, 1.2)]), 0.14
    sys.exit(f"No sound called {kind}")


fx = np.zeros((2, N))
for at, kind in plan["sounds"]:
    sound, gain = effect(kind)
    put(fx, at - (0.27 if kind == "whoosh" else 0.28 if kind == "off" else 0), sound, gain, {"pop1": 0.3, "pop2": -0.3}.get(kind, 0))

# ---------- the room, and the mix ----------
t = span(1.7)
mix = music * duck + 1.5 * wet * (0.6 + 0.4 * duck) + drums
send = wet + 0.35 * music + 0.4 * fx
size = 2 ** int(np.ceil(np.log2(N + len(t))))
for side in (0, 1):
    room = high(rng.standard_normal(len(t)), 250) * np.exp(-3.6 * t)
    room /= np.sqrt((room**2).sum())
    mix[side] += 0.34 * np.fft.irfft(np.fft.rfft(send[side], size) * np.fft.rfft(room, size), size)[:N]
mix += fx
mix = np.tanh(mix / np.percentile(np.abs(mix), 99.95) * 0.9)  # rounds off the few loudest peaks
mix *= 0.68 / np.abs(mix).max()

# ---------- her voice, from voice.py: the music steps back while she talks ----------
if os.path.exists(f"{BOX}/voice.wav"):
    with wave.open(f"{BOX}/voice.wav") as one:
        raw = np.frombuffer(one.readframes(one.getnframes()), "<i2" if one.getsampwidth() == 2 else "<f4")
    if raw.dtype == np.int16:
        voice = raw.astype(float) / 32768
    else:
        voice = raw.astype(float)
    voice = np.pad(voice, (0, max(0, N - len(voice))))[:N]
    voice = high(voice, 90)
    # How much she is talking, smoothed so the music glides down before her first word and back up after her last.
    talk = np.convolve(np.abs(voice) > 0.02, np.ones(int(0.35 * SR)) / int(0.35 * SR), "same")
    talk = np.clip(np.convolve(talk, np.ones(int(0.25 * SR)) / int(0.25 * SR), "same") * 3, 0, 1)
    mix *= 1 - 0.55 * talk
    mix += 0.95 * voice  # in the middle, a touch of the room so she sits in the same space
    mix[0] += 0.05 * np.roll(voice, int(0.021 * SR)); mix[1] += 0.05 * np.roll(voice, int(0.027 * SR))
    mix *= 0.9 / np.abs(mix).max()
n = int(LENGTH * SR)
mix = mix[:, :n]
mix[:, -int(0.9 * SR) :] *= np.linspace(1, 0, int(0.9 * SR)) ** 1.5
with wave.open(f"{BOX}/sound.wav", "wb") as out:
    out.setnchannels(2)
    out.setsampwidth(2)
    out.setframerate(SR)
    out.writeframes((mix.T * 32767).astype("<i2").tobytes())
print("sound", round(n / SR, 1), "seconds,", len(plan["sounds"]), "effects")
