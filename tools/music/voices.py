"""Locally synthesized drum kit, picked strings, tines, and warm backing."""
from functools import lru_cache
from math import pi, sin

import numpy as np

from score import SR

TAU = 2 * pi


@lru_cache(maxsize=100)
def time(seconds):
    return np.arange(max(2, round(seconds * SR)), dtype=np.float32) / np.float32(SR)


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def ramp(t, seconds):
    # Raised cosine prevents sudden edges without blunting the drum transients.
    return .5 - .5 * np.cos(pi * np.clip(t / seconds, 0, 1))


def env(t, attack, end, release):
    return ramp(t, attack) * ramp(end - t, release)


def soft_cut(f, corner, order=4):
    return 1 / np.sqrt(1 + (f / corner) ** (2 * order))


def noise(rng, t, low, high):
    spectrum = np.fft.rfft(rng.standard_normal(t.size, dtype=np.float32))
    freqs = np.fft.rfftfreq(t.size, 1 / SR)
    band = (1 - np.exp(-(freqs / low) ** 4)) * np.exp(-(freqs / high) ** 4)
    signal = np.fft.irfft(spectrum * band, n=t.size).astype(np.float32)
    return signal / max(.01, float(np.sqrt(np.mean(signal * signal))))


@lru_cache(maxsize=1)
def kick():
    t = time(.305)
    # Pitch falls from a punchy attack into a 50 Hz body. A little harmonic grit
    # lets the kick read on phone speakers that cannot reproduce the fundamental.
    phase = TAU * (49 * t + 92 * .022 * -np.expm1(-t / .022))
    shell = .92 * np.sin(phase) + .22 * np.sin(2 * phase) * np.exp(-t / .058)
    knock = .12 * np.sin(TAU * 696 * t) * np.exp(-t / .007)
    return np.tanh(1.4 * (shell * np.exp(-t / .074) + knock)) * env(t, .0025, .305, .052)


def clap(rng):
    t = time(.244)
    wash = noise(rng, t, 545, 4650)
    grain = noise(rng, t, 1230, 7800)
    out = np.zeros_like(t)
    for delay, level in ((0, .48), (.010, .48), (.020, .56), (.031, .75)):
        d = np.maximum(t - delay, 0)
        out += level * grain * ramp(d, .0035) * np.exp(-d / .009)
    d = np.maximum(t - .026, 0)
    out += (.58 * wash + .12 * np.sin(TAU * 173 * d)) * ramp(d, .006) * np.exp(-d / .047)
    return np.tanh(out) * ramp(.244 - t, .048)


def metal(voice, rng, length):
    if voice == 'splash':
        t = time(.62)
        air = noise(rng, t, 3750, 10400)
        return np.tanh(.83 * air) * np.exp(-t / .155) * env(t, .007, .62, .14)
    t = time(length)
    if voice == 'shaker':
        air = noise(rng, t, 4800, 10000)
        texture = .63 + .37 * np.sin(TAU * 66 * t + rng.random() * TAU)
        return np.tanh(.86 * air) * texture * np.exp(-t / .039) * env(t, .010, length, .032)
    airy = length > .15
    air = noise(rng, t, 5550, 13200)
    modes = sum(np.sin(TAU * f * t + rng.random() * TAU) for f in (5241, 6429, 7203, 8331))
    return np.tanh(.65 * air + .15 * modes) * np.exp(-t / (.052 if airy else .016)) * env(t, .002, length, .020)


def ghost(rng):
    t = time(.070)
    scratch = noise(rng, t, 485, 2800)
    body = np.sin(TAU * 175 * t) * np.exp(-t / .009)
    return np.tanh(.7 * scratch + .19 * body) * np.exp(-t / .019) * env(t, .003, .070, .013)


@lru_cache(maxsize=100)
def bass(note, hold):
    end = hold + .047
    t = time(end)
    f = hz(note)
    # Short pitch scoop and quickly damping overtones of a fingered bass.
    phase = TAU * f * (t - .024 * .017 * -np.expm1(-t / .017))
    y = np.zeros_like(t)
    for k, level in enumerate((.94, .44, .25, .16, .105, .07), 1):
        y += level * np.sin(k * phase + .16 * k) * np.exp(-t * (.92 + .56 * (k - 1) ** 1.5))
    return np.tanh(.92 * y) * env(t, .0065, end, .050)


def guitar(note, hold, rng, lead=False):
    end = hold + (.19 if lead else .066)
    t = time(end)
    f = hz(note) * 2 ** (rng.uniform(-2.8, 2.8) / 1200)
    pick_position = rng.uniform(.17, .23)
    pickup_position = .143 if lead else .093
    phase = TAU * f * t
    y = np.zeros_like(t)
    for k in range(1, 14):
        # Triangular displacement, pickup aperture and string stiffness. High
        # modes ring briefly (and are kept below the speech-presence band).
        level = 3.1 * sin(pi * k * pick_position) * sin(pi * k * pickup_position) / k ** 1.26
        level *= soft_cut(k * f, 1800 if lead else 2200)
        stiffness = (1 + .000075 * k * k) ** .5
        relaxation = .17 if lead else .080
        if k * f < SR * .46:
            y += level * np.sin(k * phase * stiffness + .15 * k) * np.exp(-t * (1 + .32 * k ** 1.32) / relaxation)
    if lead:
        y *= 1.36
        y += .22 * np.sin(phase * 1.0021) * np.exp(-t / .34)
        y += .11 * np.sin(2 * phase * .9975) * np.exp(-t / .23)
    pick = rng.standard_normal(t.size, dtype=np.float32)
    pick[1:] = .54 * pick[1:] + .46 * pick[:-1]
    y += .042 * pick * np.exp(-t / .009)
    return np.tanh(1.26 * y) * env(t, .004, end, .16 if lead else .057)


@lru_cache(maxsize=100)
def keys(note, hold):
    end = hold + .155
    t = time(end)
    f = hz(note)
    phase = TAU * f * t
    fundamental = np.sin(phase + .24 * np.sin(phase * 2.001) * np.exp(-t / .115))
    y = .80 * fundamental * np.exp(-t / .43)
    y += .23 * np.sin(phase * 2.001) * np.exp(-t / .27)
    y += .10 * np.sin(phase * 3.005) * np.exp(-t / .135)
    y += .082 * soft_cut(f * 6.024, 1900) * np.sin(phase * 6.024) * np.exp(-t / .044)
    return np.tanh(y) * (1 + .090 * np.sin(TAU * 4.4 * t)) * env(t, .009, end, .16)


@lru_cache(maxsize=24)
def pad(note, hold):
    end = hold + .45
    t = time(end)
    phase = TAU * hz(note) * t
    # Two softly detuned string-like upper voices; dark attenuation above 1 kHz.
    y = .42 * np.sin(phase * .9981) + .42 * np.sin(phase * 1.0018 + .16)
    y += .19 * np.sin(phase * 1.9977 + .2) + .10 * np.sin(phase * 3.006 + .3)
    return np.tanh(y) * env(t, .34, end, .68)
