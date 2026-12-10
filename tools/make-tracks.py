#!/usr/bin/env python3
"""Synthesizes the three bundled workout loops (original compositions, no samples).

Usage: python3 tools/make-tracks.py [outdir]   (needs numpy, scipy, ffmpeg)
Each loop is 48 bars, folds its reverb tail onto the start so it repeats seamlessly,
and is normalized to the loudness of the previous tracks.
"""
import re
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np
import scipy.signal as sg

SR = 44100
TARGET_LUFS = -15.5
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else 'public/media/sound')

# ---------------------------------------------------------------- oscillators
TS = 4096
KS = [2, 4, 8, 16, 32, 64, 128, 256]


def _table(kind, k_max):
    x = np.arange(TS) / TS
    w = np.zeros(TS)
    for k in range(1, k_max + 1):
        if kind == 'square' and k % 2 == 0:
            continue
        w += np.sin(2 * np.pi * k * x) / k
    return w / np.max(np.abs(w))


TABLES = {(kind, k): _table(kind, k) for kind in ('saw', 'square') for k in KS}


def osc(rng, f, n, kind='saw', det=(0,), vib=None):
    out = np.zeros(n)
    for cents in det:
        inc = np.full(n, f * 2 ** (cents / 1200) / SR)
        if vib is not None:
            inc = inc * (1 + vib[:n])
        ph = (np.cumsum(inc) + rng.random()) % 1.0
        if kind == 'sine':
            out += np.sin(2 * np.pi * ph)
            continue
        k = max([v for v in KS if v <= SR / 2 / f] or [KS[0]])
        tab = TABLES[(kind, k)]
        idx = ph * TS
        i0 = np.floor(idx).astype(int) % TS
        fr = idx - np.floor(idx)
        out += tab[i0] * (1 - fr) + tab[(i0 + 1) % TS] * fr
    return out / len(det)


def lp(x, fc):
    fc = min(fc, SR * 0.45)
    b, a = sg.butter(4, fc / (SR / 2))
    return sg.lfilter(b, a, x)


def hp(x, fc):
    b, a = sg.butter(2, fc / (SR / 2), 'high')
    return sg.lfilter(b, a, x)


def env(dur, a=0.004, d=0.12, s=0.7, r=0.06):
    n = int((dur + r) * SR)
    t = np.arange(n) / SR
    e = np.where(t < a, t / a, s + (1 - s) * np.exp(-(t - a) / d))
    rel = np.clip(1 - (t - dur) / r, 0, 1) ** 2
    return e * np.where(t > dur, rel, 1)


def pluck(rng, f, dur, kind='saw', det=(-8, 8), fc0=5000, fc1=1000, decay=0.14, a=0.003, r=0.05, s=0.0):
    n = int((dur + r) * SR)
    x = osc(rng, f, n, kind, det)
    m = np.exp(-np.arange(n) / SR / decay)
    y = lp(x, fc1) * (1 - m) + lp(x, fc0) * m
    return y * env(dur, a, max(dur * 0.6, 0.05), s, r)[:n]


# ---------------------------------------------------------------- drums
def kick(rng):
    n = int(0.36 * SR)
    t = np.arange(n) / SR
    ph = 2 * np.pi * np.cumsum(52 + 120 * np.exp(-t * 30)) / SR
    y = np.sin(ph) * np.exp(-t * 8.5)
    click = hp(rng.standard_normal(n), 2500) * np.exp(-t * 400) * 0.25
    return np.tanh(1.6 * y) * 0.9 + click


def snare(rng):
    n = int(0.28 * SR)
    t = np.arange(n) / SR
    noise = hp(rng.standard_normal(n), 1400) * np.exp(-t * 17)
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 28)
    return 0.7 * noise + 0.5 * tone


def clap(rng):
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    noise = lp(hp(rng.standard_normal(n), 900), 6500)
    bursts = sum(np.exp(-np.clip(t - o, 0, None) * 90) * (t >= o) for o in (0, 0.011, 0.022))
    return noise * (bursts * 0.35 + np.exp(-t * 14) * 0.5)


def hat(rng, open_=False):
    n = int((0.25 if open_ else 0.07) * SR)
    t = np.arange(n) / SR
    return hp(rng.standard_normal(n), 7500) * np.exp(-t * (14 if open_ else 55))


def crash(rng):
    n = int(1.8 * SR)
    t = np.arange(n) / SR
    return hp(rng.standard_normal(n), 5000) * np.exp(-t * 2.6)


# ---------------------------------------------------------------- mixing
def pan_gains(p):
    ang = (p + 1) * np.pi / 4
    return np.cos(ang), np.sin(ang)


def place(stem, sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= stem.shape[1]:
        return
    seg = sig[: stem.shape[1] - i] * gain
    gl, gr = pan_gains(pan)
    stem[0, i:i + len(seg)] += seg * gl
    stem[1, i:i + len(seg)] += seg * gr


def reverb(stem, rng, amount, rt=0.5, length=1.3):
    n = int(length * SR)
    t = np.arange(n) / SR
    ir = np.stack([lp(rng.standard_normal(n), 6000) * np.exp(-t / rt) for _ in range(2)])
    wet = np.stack([sg.fftconvolve(stem[c], ir[c])[: stem.shape[1]] for c in range(2)])
    return stem + wet * amount * 0.02


def pingpong(stem, delay, fb=0.38, taps=5):
    out = stem.copy()
    d = int(delay * SR)
    for k in range(1, taps + 1):
        src = stem[k % 2][: stem.shape[1] - d * k]  # alternate channel each tap
        out[(k + 1) % 2][d * k:] += src * fb ** k
        out[k % 2][d * k:] += stem[k % 2][: stem.shape[1] - d * k] * (fb ** k) * 0.35
    return out


def sidechain(kick_times, total, depth, release=0.16):
    g = np.ones(total)
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    shape = 1 - depth * (1 - np.exp(-t / 0.004)) * np.exp(-t / release)
    for t in kick_times:
        i = int(t * SR)
        if i >= total:
            continue
        seg = g[i:i + n]
        g[i:i + len(seg)] = np.minimum(seg, shape[: len(seg)])
    return g


# ---------------------------------------------------------------- arrangement
SECTION_FEATURES = {
    'A': {'kick', 'hat', 'pad'},
    'B': {'kick', 'snare', 'hat', 'bass', 'stabs', 'pad', 'lead', 'crash'},
    'C': {'kick', 'snare', 'hat', 'bass', 'stabs', 'pad', 'lead', 'lead2', 'arp', 'crash'},
}


def render(cfg):
    rng = np.random.default_rng(cfg['seed'])
    step = 60 / cfg['bpm'] / 4
    bar = 16 * step
    sections = cfg['sections']
    nbars = 8 * len(sections)
    loop_n = int(round(nbars * bar * SR))
    total = loop_n + int(3.0 * SR)
    names = ['kick', 'snare', 'clap', 'hats', 'bass', 'pad', 'stabs', 'lead', 'arp', 'fx']
    st = {k: np.zeros((2, total)) for k in names}
    kick_times = []
    drum = {'kick': kick(rng), 'snare': snare(rng), 'clap': clap(rng),
            'hat': hat(rng), 'ohat': hat(rng, True), 'crash': crash(rng)}

    for b in range(nbars):
        sec = sections[b // 8]
        i = b % 8
        feat = SECTION_FEATURES[sec[0]]
        high = sec.endswith('+')
        t0 = b * bar
        root, voicing = cfg['chords'][b % 4]
        late = i >= 4  # first half of an A section is lighter

        if 'kick' in feat:
            for s in cfg['kick']:
                if i == 7 and s >= 8 and 'snare' in feat:
                    continue
                kick_times.append(t0 + s * step)
                place(st['kick'], drum['kick'], t0 + s * step, 1.0)
        if ('snare' in feat) or (sec[0] == 'A' and late):
            fill = i == 7
            for s in cfg['snare']:
                if fill and s >= 8:
                    continue
                place(st['snare'], drum['snare'], t0 + s * step, 0.8)
            for s in cfg.get('clap', []):
                place(st['clap'], drum['clap'], t0 + s * step, 0.7)
            if fill:  # snare roll into the next section
                for k, s in enumerate(range(8, 16)):
                    place(st['snare'], drum['snare'], t0 + s * step, 0.35 + 0.08 * k)
        if 'hat' in feat:
            for s in range(16):
                v = cfg['hat'].get(s)
                if v:
                    place(st['hats'], drum['hat'], t0 + s * step, v, 0.25 if s % 4 else -0.15)
            for s in cfg.get('ohat', []):
                if 'snare' in feat or (sec[0] == 'A' and late):
                    place(st['hats'], drum['ohat'], t0 + s * step, 0.55, 0.2)
        if 'crash' in feat and i == 0:
            place(st['fx'], drum['crash'], t0, 0.5)

        if 'bass' in feat or (sec[0] == 'A' and late):
            for s, kind, ln in cfg['bass']:
                note = root + {'r': 0, 'o': 12, 'f': 7}[kind]
                f = 440 * 2 ** ((note - 69) / 12)
                dur = ln * step * 0.86
                body = pluck(rng, f, dur, 'saw', (0,), fc0=1800, fc1=520, decay=0.09, s=0.55)
                sub = osc(rng, f, len(body), 'sine') * env(dur, 0.004, 0.2, 0.8)[: len(body)]
                place(st['bass'], body * 0.7 + sub * 0.95, t0 + s * step, 0.8)

        if 'pad' in feat and cfg.get('pad', True):
            for k, note in enumerate(voicing):
                f = 440 * 2 ** ((note - 12 - 69) / 12)
                n = int((bar + 0.3) * SR)
                x = lp(osc(rng, f, n, 'saw', (-14, -4, 6, 15)), 1800) * env(bar, 0.12, 0.3, 0.85, 0.3)[:n]
                place(st['pad'], x, t0, 0.32, (k - 1) * 0.45)

        if 'stabs' in feat:
            for s in cfg['stab']:
                for k, note in enumerate(voicing):
                    f = 440 * 2 ** ((note - 69) / 12)
                    place(st['stabs'], pluck(rng, f, step * 1.4, cfg.get('stab_kind', 'saw'), (-9, 9),
                                             fc0=3800, fc1=1200, decay=0.1), t0 + s * step, 0.2, (k - 1.5) * 0.3)

        if 'lead' in feat:
            hook = cfg['lead'][b % 4]
            for s, note, ln in hook:
                shift = 12 if high else 0
                f = 440 * 2 ** ((note + shift - 69) / 12)
                dur = ln * step * 0.95
                n = int((dur + 0.08) * SR)
                vib = 0.0035 * np.sin(2 * np.pi * 5.5 * np.arange(n) / SR) * np.clip(np.arange(n) / SR / 0.18 - 0.4, 0, 1)
                x = osc(rng, f, n, cfg['lead_kind'], (-6, 6), vib)
                x = lp(x, cfg.get('lead_fc', 5200)) * env(dur, 0.006, 0.25, 0.75, 0.08)[:n]
                place(st['lead'], x, t0 + s * step, 0.36, 0.05)
                if 'lead2' in feat:
                    f2 = f / 2
                    x2 = lp(osc(rng, f2, n, 'saw', (-5, 5), vib), 3200) * env(dur, 0.006, 0.25, 0.7, 0.08)[:n]
                    place(st['lead'], x2, t0 + s * step, 0.2, -0.3)

        if 'arp' in feat and cfg.get('arp'):
            pat, octave = cfg['arp']
            for s in range(16):
                idx = pat[s % len(pat)]
                note = voicing[idx % len(voicing)] + 12 * (idx // len(voicing)) + octave
                f = 440 * 2 ** ((note - 69) / 12)
                place(st['arp'], pluck(rng, f, step * 0.9, 'saw', (-6, 6), fc0=4200, fc1=1500, decay=0.07),
                      t0 + s * step, 0.16 + (0.05 if s % 4 == 0 else 0), 0.35 if s % 2 else -0.35)

    # sidechain, effects, mix
    sc = {k: sidechain(kick_times, total, d) for k, d in cfg['duck'].items()}
    for k, g in sc.items():
        st[k] *= g
    st['lead'] = pingpong(st['lead'], step * 3, 0.36)
    for k, amt in (('pad', 7), ('lead', 4), ('stabs', 3), ('snare', 3), ('clap', 4)):
        st[k] = reverb(st[k], rng, amt)
    lv = cfg['levels']
    mix = sum(st[k] * lv[k] for k in names)

    # fold the tail onto the start so the loop is seamless
    out = mix[:, :loop_n].copy()
    tail = mix[:, loop_n:]
    out[:, : tail.shape[1]] += tail
    out = np.stack([lp(hp(out[0], 38), 13000), lp(hp(out[1], 38), 13000)])
    return out


def to_wav(path, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').T
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def loudness(path):
    r = subprocess.run(['ffmpeg', '-nostats', '-i', str(path), '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1])


def softclip(y, knee=0.8):
    """Leaves everything below the knee untouched and rounds off only the rare peaks above it."""
    a = np.abs(y)
    return np.where(a < knee, y, np.sign(y) * (knee + (1 - knee) * np.tanh((a - knee) / (1 - knee))))


def master(x, tmp):
    x = x / np.max(np.abs(x))
    gain = 1.0
    for _ in range(3):  # the soft limiter trims a little loudness, so correct the gain a few times
        y = softclip(x * gain)
        to_wav(tmp, y)
        gain *= 10 ** ((TARGET_LUFS - loudness(tmp)) / 20)
    return softclip(x * gain)


# ---------------------------------------------------------------- the three tracks
def M(root, *notes):
    return (root, list(notes))


TRACKS = {
    # 140 BPM bright pop-punk bounce, G major (I-V-vi-IV)
    'first-bounce': dict(
        seed=11, bpm=140, sections=['A', 'B', 'C', 'B', 'C', 'C+'],
        chords=[M(43, 55, 59, 62), M(50, 57, 62, 66), M(52, 55, 59, 64), M(48, 55, 60, 64)],
        kick=[0, 6, 8, 10], snare=[4, 12], clap=[],
        hat={s: (0.34 if s % 4 == 0 else 0.22) for s in range(0, 16, 2)}, ohat=[14],
        bass=[(0, 'r', 2), (2, 'r', 2), (4, 'r', 2), (6, 'r', 2), (8, 'r', 2), (10, 'r', 2), (12, 'r', 2), (14, 'o', 2)],
        stab=[2, 6, 10, 14], stab_kind='saw',
        lead_kind='square', lead_fc=3600,
        lead=[[(0, 79, 2), (2, 76, 2), (4, 74, 2), (6, 76, 2), (8, 79, 3), (11, 76, 1), (12, 74, 4)],
              [(0, 78, 2), (2, 74, 2), (4, 69, 2), (6, 74, 2), (8, 78, 3), (11, 74, 1), (12, 69, 4)],
              [(0, 76, 2), (2, 71, 2), (4, 76, 2), (6, 79, 2), (8, 76, 3), (11, 71, 1), (12, 71, 4)],
              [(0, 72, 2), (2, 76, 2), (4, 79, 2), (6, 76, 2), (8, 74, 4), (12, 72, 2), (14, 74, 2)]],
        arp=([0, 1, 2, 1], 12),
        duck=dict(bass=0.45, pad=0.6, stabs=0.3, arp=0.25),
        levels=dict(kick=1.25, snare=0.6, clap=0.0, hats=0.12, bass=1.1, pad=0.3, stabs=0.28, lead=0.44, arp=0.3, fx=0.2)),

    # 128 BPM disco house, C major (Cmaj7-Am7-Fmaj7-G7), octave bass and offbeat stabs
    'core-flow': dict(
        seed=22, bpm=128, sections=['A', 'B', 'C', 'B', 'C', 'C+'],
        chords=[M(48, 60, 64, 67, 71), M(45, 60, 64, 67, 69), M(53, 60, 65, 69, 72), M(43, 59, 62, 65, 67)],
        kick=[0, 4, 8, 12], snare=[], clap=[4, 12],
        hat={s: (0.26 if s % 2 else 0.18) for s in range(16)}, ohat=[2, 6, 10, 14],
        bass=[(0, 'r', 2), (2, 'o', 2), (4, 'r', 2), (6, 'o', 2), (8, 'r', 2), (10, 'o', 2), (12, 'r', 2), (14, 'o', 1), (15, 'f', 1)],
        stab=[3, 6, 10, 14], stab_kind='square',
        lead_kind='saw', lead_fc=3400,
        lead=[[(0, 79, 2), (2, 79, 1), (3, 76, 1), (4, 79, 2), (8, 81, 2), (10, 79, 2), (12, 76, 4)],
              [(0, 76, 2), (2, 76, 1), (3, 72, 1), (4, 76, 2), (8, 79, 2), (10, 76, 2), (12, 72, 4)],
              [(0, 77, 2), (2, 77, 1), (3, 72, 1), (4, 77, 2), (8, 81, 2), (10, 77, 2), (12, 72, 4)],
              [(0, 74, 2), (2, 79, 1), (3, 74, 1), (4, 79, 2), (8, 83, 2), (10, 79, 2), (12, 74, 2), (14, 71, 2)]],
        arp=([0, 2, 1, 3, 2, 4, 3, 2], 12),
        duck=dict(bass=0.35, pad=0.55, stabs=0.3, arp=0.25),
        levels=dict(kick=1.2, snare=0.0, clap=0.65, hats=0.12, bass=1.1, pad=0.3, stabs=0.32, lead=0.44, arp=0.3, fx=0.2)),

    # 138 BPM electro dance-pop, D major (I-V-vi-IV), pumping offbeat bass and rolling arp
    'final-lift': dict(
        seed=33, bpm=138, sections=['A', 'B', 'C', 'B', 'C', 'C+'],
        chords=[M(50, 57, 62, 66), M(45, 57, 61, 64), M(47, 59, 62, 66), M(43, 59, 62, 67)],
        kick=[0, 4, 8, 12], snare=[4, 12], clap=[4, 12],
        hat={s: (0.28 if s % 4 == 2 else 0.14) for s in range(16)}, ohat=[2, 6, 10, 14],
        bass=[(2, 'r', 2), (6, 'r', 2), (10, 'r', 2), (14, 'r', 2)],
        stab=[0, 3, 8, 11], stab_kind='saw',
        lead_kind='saw', lead_fc=4200,
        lead=[[(0, 78, 3), (3, 81, 1), (4, 78, 2), (6, 76, 2), (8, 74, 4), (12, 76, 2), (14, 78, 2)],
              [(0, 81, 3), (3, 81, 1), (4, 78, 2), (6, 76, 2), (8, 73, 4), (12, 76, 2), (14, 73, 2)],
              [(0, 78, 3), (3, 74, 1), (4, 78, 2), (6, 81, 2), (8, 79, 4), (12, 78, 2), (14, 74, 2)],
              [(0, 79, 3), (3, 78, 1), (4, 76, 2), (6, 74, 2), (8, 71, 4), (12, 74, 2), (14, 76, 2)]],
        arp=([0, 1, 2, 1, 2, 3, 2, 1], 12),
        duck=dict(bass=0.5, pad=0.75, stabs=0.45, arp=0.4),
        levels=dict(kick=1.25, snare=0.55, clap=0.5, hats=0.12, bass=1.1, pad=0.34, stabs=0.28, lead=0.44, arp=0.3, fx=0.2)),
}

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for name, cfg in TRACKS.items():
            wav = Path(tmp) / f'{name}.wav'
            x = master(render(cfg), wav)
            to_wav(wav, x)
            mp3 = OUT / f'{name}.mp3'
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-codec:a', 'libmp3lame',
                            '-b:a', '160k', '-metadata', f'title={name}', str(mp3)], check=True)
            print(f'{name}: {x.shape[1] / SR:.1f}s  {loudness(wav):.1f} LUFS  -> {mp3}')
