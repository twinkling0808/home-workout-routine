#!/usr/bin/env python3
"""Original instrumental arrangement; render drums, bass, electric keys and plucks."""
from array import array
from functools import lru_cache
from hashlib import blake2s
from math import exp, pi, sin, sqrt, tanh
from pathlib import Path
from random import Random
from tempfile import TemporaryDirectory
import shutil
import struct
import subprocess
import wave
SR = 44100
BPM = 116
BARS = 24
BEAT = 60 / BPM
FRAMES = round(BARS * 4 * BEAT * SR)
TAU = 2 * pi
OUT = Path(__file__).resolve().parents[2] / 'public' / 'media' / 'sound'
# Dmaj9, Bm7, Gmaj9, A6sus/A6 form the A section. B starts on G.
# Each tuple is bass root, upper voicing, and the next beat-four voicing.
D = (38, (62, 66, 69, 73, 76), (62, 66, 69, 73, 76))
BM = (35, (57, 62, 66, 69, 73), (57, 62, 66, 69, 73))
G = (31, (59, 62, 66, 69, 71), (59, 62, 66, 69, 71))
A = (33, (57, 62, 64, 69, 71), (57, 61, 64, 66, 71))
EM = (40, (55, 59, 62, 66, 71), (55, 59, 62, 66, 71))
CHORDS = [D, BM, G, A, D, BM, EM, A, G, A, D, BM, G, A, EM, A,
          D, BM, G, A, D, BM, EM, A]
HOOK = [
    [(0.5, 76), (1.5, 78), (2.25, 81), (3.5, 78)],
    [(0.5, 76), (1, 74), (2, 73), (3.25, 69)],
    [(0.5, 74), (1.5, 78), (2.5, 76), (3.5, 74)],
    [(0.5, 73), (1.5, 76), (2.5, 78), (3.5, 76)],
    [(0.5, 76), (1.5, 78), (2.25, 81), (3.5, 85)],
    [(0.5, 83), (1.5, 81), (2.25, 78), (3.5, 76)],
    [(0.5, 78), (1.5, 79), (2.5, 83), (3.5, 81)],
    [(0.5, 78), (1.5, 76), (2.25, 73)],
]
BRIDGE = [
    [(0.75, 71), (1.5, 74), (2.5, 78)],
    [(0.75, 73), (1.5, 76), (2.5, 81)],
    [(0.75, 73), (1.5, 78), (2.5, 81)],
    [(0.75, 78), (1.5, 74), (2.5, 69)],
    [(0.75, 71), (1.5, 74), (2.5, 78)],
    [(0.75, 73), (1.5, 76), (2.5, 81)],
    [(0.75, 79), (1.5, 78), (2.5, 76)],
    [(0.75, 78), (1.5, 76), (2.5, 73)],
]
def envelope(t, length, attack, release):
    return min(1.0, t / attack, (length - t) / release)
@lru_cache(maxsize=256)
def voice(instrument, midi, length_ms):
    """Offline instrument voices. Noise is generated deterministically, not sampled."""
    length = length_ms / 1000
    freq = 440 * 2 ** ((midi - 69) / 12)
    seed = blake2s(f'{instrument}:{midi}:{length_ms}'.encode()).digest()
    rng = Random(seed)
    low = mid = phase = 0.0
    sound = array('f')
    for i in range(round(length * SR)):
        t = i / SR
        x = TAU * freq * t
        if instrument == 'kick':
            phase += TAU / SR * (48 + 111 * exp(-t * 52))
            v = (sin(phase) + .17 * sin(2 * phase) * exp(-t * 14)) * exp(-t * 18)
            v += (rng.random() * 2 - 1) * .085 * exp(-t * 160)
            v *= envelope(t, length, .002, .035)
        elif instrument in ('snare', 'hat', 'openhat', 'shaker'):
            noise = rng.random() * 2 - 1
            low += .072 * (noise - low)
            mid += .38 * (noise - mid)
            if instrument == 'snare':
                layers = sum(exp(-max(0, t - a) * 90) for a in (0, .009, .017) if t >= a)
                v = .73 * (mid - low) * (layers + exp(-t * 22))
                v += .28 * sin(TAU * (170 * t + 2 * (1 - exp(-24 * t)))) * exp(-t * 35)
            else:
                decay = {'hat': 55, 'openhat': 14, 'shaker': 33}[instrument]
                v = ((noise - mid) + .24 * (mid - low)) * exp(-t * decay)
            v *= envelope(t, length, .012 if instrument == 'shaker' else .0015, .018)
        elif instrument == 'bass':
            bright = exp(-t * 7)
            v = (.84 * sin(x) + .28 * sin(2 * x + .2) + .17 * bright * sin(3 * x)
                 + .065 * bright * sin(5 * x)) * (.72 + .28 * exp(-t * 12))
            v = tanh(1.3 * v) * envelope(t, length, .008, .045)
        elif instrument == 'keys':
            # Tine-like FM: slower release, bell overtones soften after the attack.
            mod = .18 + .99 * exp(-t * 11)
            v = .67 * sin(x + mod * sin(2 * x)) + .19 * sin(2.003 * x) * exp(-t * 4)
            v += .10 * sin(1.004 * x + .3) + .09 * sin(6.015 * x) * exp(-t * 43)
            v *= exp(-t * 1.7) * envelope(t, length, .009, .095)
        elif instrument == 'pad':
            v = (.41 * sin(.998 * x) + .29 * sin(1.002 * x + .5) + .20 * sin(2.003 * x)
                 + .08 * sin(3 * x)) * envelope(t, length, .19, .24)
        else:  # nylon-like pluck, soft damped overtones and a short pick transient
            phase = x + .15 * sin(TAU * 4.5 * t) * min(t * 4, 1)
            v = .68 * sin(phase) * exp(-t * 3.6) + .23 * sin(2.001 * phase) * exp(-t * 8)
            v += .15 * sin(3.009 * phase) * exp(-t * 13) + .075 * sin(5.008 * phase) * exp(-t * 25)
            v += .08 * (rng.random() * 2 - 1) * exp(-t * 99)
            v *= envelope(t, length, .005, .072)
        sound.append(v)
    return sound
def arrange():
    left, right = array('f', [0]) * FRAMES, array('f', [0]) * FRAMES
    def add(instrument, beats, midi, secs, gain, pan=0):
        data = voice(instrument, midi, round(secs * 1000))
        offset = round(beats * BEAT * SR) % FRAMES
        a, b = gain * sqrt((1 - pan) / 2), gain * sqrt((1 + pan) / 2)
        for n, sample in enumerate(data):
            i = offset + n
            if i >= FRAMES:
                i -= FRAMES
            left[i] += a * sample
            right[i] += b * sample
    rng = Random(10521)
    for bar, (root, chord, turnaround) in enumerate(CHORDS):
        start = bar * 4
        bridge = 8 <= bar < 16
        lift = bar >= 16
        # Drums maintain a stable quarter-note pulse, with hand-played effects off that grid.
        for beat in range(4):
            add('kick', start + beat, 36, .23, .32 if beat in (0, 2) else .27)
            add('hat', start + beat + .02, 42, .058, .040 if beat % 2 else .052, -.33)
            add('openhat' if (beat == 2 or (lift and beat == 0)) else 'hat',
                start + beat + .52, 46, .17 if (beat == 2 or (lift and beat == 0)) else .068, .067, -.24)
            add('shaker', start + beat + (.74 if beat % 2 else .32), 70, .105,
                .082 + rng.random() * .055, .56)
        for beat in (1, 3):
            add('snare', start + beat + .013, 38, .185, .20, .05)
        if bar % 4 == 3:
            add('snare', start + 3.52, 39, .105, .085, -.21)
            add('snare', start + 3.79, 40, .10, .12, .27)
        if lift and bar % 2 == 0:
            add('kick', start + 2.75, 36, .20, .12)
        # Syncopated bass with chord-relative fifths, octaves and approach notes.
        next_root = CHORDS[(bar + 1) % BARS][0]
        bounce = [(0, root, .37), (.77, root, .23), (1.51, root + 12, .185),
                  (2.02, root, .39), (2.78, root + 7, .26), (3.55, next_root + 7, .155)]
        if bridge:
            bounce = [(0, root, .57), (1.51, root + 12, .22), (2.02, root, .39),
                      (3.17, root + 12, .23), (3.59, next_root + 7, .16)]
        for beat, pitch, length in bounce:
            add('bass', start + beat + .008, pitch, length, .19 if beat in (0, 2.02) else .145)
        # Offbeat electric-piano chords and gentle stereo voicing.
        for beat, length, notes in ((.27, .47, chord), (1.56, .28, chord),
                                     (2.23, .44, chord), (3.38, .305, turnaround)):
            for i, pitch in enumerate(notes):
                add('keys', start + beat + i * .014, pitch, length,
                    (.084 if i in (0, 4) else .069) * (.80 if bridge else 1), (i - 2) * .25)
        if bridge or lift:
            for i, pitch in enumerate(chord[1:]):
                add('pad', start + .075, pitch, 2.0, .032 if bridge else .026, (-1 if i % 2 else 1) * .6)
        phrase = (BRIDGE if bridge else HOOK)[bar % 8]
        for i, (beat, pitch) in enumerate(phrase):
            length = .45 if i == len(phrase) - 1 else .31
            add('pluck', start + beat + .016, pitch, length, .15 if lift else .134, -.09)
            add('pluck', start + beat + .016 + .76, pitch, length, .035, .52)
            add('pluck', start + beat + .016 + 1.51, pitch, length, .014, -.54)
            if lift and i in (0, 2):
                add('keys', start + beat + .043, pitch - 12, .34, .054, .38)
    return left, right
def render():
    if not shutil.which('ffmpeg'):
        raise SystemExit('ffmpeg with libmp3lame is needed; see tools/audio/README.md')
    left, right = arrange()
    OUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as temp:
        wav = Path(temp) / 'workout.wav'
        with wave.open(str(wav), 'wb') as writer:
            writer.setparams((2, 2, SR, FRAMES, 'NONE', 'not compressed'))
            for start in range(0, FRAMES, 4096):
                raw = bytearray()
                for i in range(start, min(start + 4096, FRAMES)):
                    raw += struct.pack('<hh', round(tanh(left[i] * 1.12) * 31000),
                                       round(tanh(right[i] * 1.12) * 31000))
                writer.writeframesraw(raw)
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(wav),
                        '-af', 'loudnorm=I=-21:TP=-1.5:LRA=9', '-ar', str(SR),
                        '-c:a', 'libmp3lame', '-b:a', '128k', str(OUT / 'workout-loop.mp3')], check=True)
if __name__ == '__main__':
    render()
