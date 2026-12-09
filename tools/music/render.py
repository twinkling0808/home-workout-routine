#!/usr/bin/env python3
"""Render and verify an original gapless MP3 loop using only local synthesis."""
import argparse
from math import cos, pi, sin
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory

import numpy as np

from score import BEAT, BPM, FRAMES, SR, TITLE, events
from verify import OUTPUT, check
import voices

# The tonal instruments are voiced low and sit wide; keep headroom for speech.
GAINS = {
    'kick': .85, 'clap': .72, 'hat': .38, 'shaker': .30, 'splash': .33, 'bass': .61,
    'guitar': .40, 'lead': .45, 'ghost': .30, 'keys': .27, 'pad': .21,
}
# Short taps for the room/amp reflections; no large wash over the coach voice.
REFLECTIONS = {
    'clap': ((.017, -.43, .109), (.029, .46, .095), (.057, .30, .071)),
    'guitar': ((.021, .48, .21), (.034, -.24, .116)),
    'ghost': ((.019, .41, .15),),
    'keys': ((.018, -.51, .16), (.039, .22, .09)),
    'lead': ((.019, -.35, .219), (.031, .47, .17), (.50 * BEAT, -.32, .095)),
}


def render_voice(event, rng):
    voice = event.voice
    length = event.length * BEAT
    if voice == 'kick':
        return voices.kick()
    if voice == 'clap':
        return voices.clap(rng)
    if voice in ('hat', 'shaker', 'splash'):
        return voices.metal(voice, rng, event.length)
    if voice == 'ghost':
        return voices.ghost(rng)
    if voice in ('lead', 'guitar'):
        return voices.guitar(event.note, length, rng, lead=voice == 'lead')
    if voice == 'bass':
        return voices.bass(event.note, length)
    if voice == 'keys':
        return voices.keys(event.note, length)
    if voice == 'pad':
        return voices.pad(event.note, length)
    raise ValueError(f'Unknown instrument: {voice}')


def circular_slices(start, length, frames):
    if length > frames:
        raise ValueError('Voice is longer than its loop')
    start %= frames
    n = min(length, frames - start)
    yield slice(start, start + n), slice(0, n)
    if n < length:
        yield slice(0, length - n), slice(n, length)


def add(bus, start, signal, level, pan):
    angle = (pan + 1) * pi / 4
    channels = np.array([cos(angle), sin(angle)], dtype=np.float32) * level
    for dest, src in circular_slices(start, len(signal), len(bus)):
        bus[dest] += signal[src, None] * channels


def mix():
    out = np.zeros((FRAMES, 2), dtype=np.float32)
    bass = np.zeros_like(out)
    kicks = []
    rng = np.random.default_rng(124_040)
    for event in events():
        start = round(event.beat * BEAT * SR)
        y = render_voice(event, rng)
        gain = event.level * GAINS[event.voice]
        bus = bass if event.voice == 'bass' else out
        add(bus, start, y, gain, event.pan)
        for delay, pan, level in REFLECTIONS.get(event.voice, ()):
            add(bus, start + round(delay * SR), y, gain * level, pan)
        if event.voice == 'kick':
            kicks.append(start)

    # The kick briefly makes space in the bass track's low register. This is
    # unrelated to the app's separate automatic ducking for spoken cues.
    t = voices.time(.139)
    duck = 1 - .39 * voices.ramp(t, .009) * voices.ramp(.139 - t, .130)
    for kick in kicks:
        for dest, src in circular_slices(kick - round(.008 * SR), len(duck), FRAMES):
            bass[dest] *= duck[src, None]
    out += bass
    out -= out.mean(axis=0, dtype=np.float64)
    out *= .94
    np.tanh(out, out=out)
    out *= (10 ** (-2.0 / 20)) / float(np.max(np.abs(out)))
    return out


def render(output):
    ffmpeg = shutil.which('ffmpeg')
    if not ffmpeg or not shutil.which('ffprobe'):
        raise SystemExit('FFmpeg (with libmp3lame) and FFprobe are required.')
    output = output.resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    audio = mix()
    with TemporaryDirectory(prefix='pulse-drive-', dir=output.parent) as tmp:
        candidate = Path(tmp) / 'pulse-drive.mp3'
        subprocess.run([
            ffmpeg, '-nostdin', '-hide_banner', '-loglevel', 'error', '-y',
            '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', 'pipe:0',
            '-map_metadata', '-1', '-map', '0:a:0', '-c:a', 'libmp3lame', '-b:a', '128k',
            '-write_xing', '1', '-id3v2_version', '3', '-metadata', f'title={TITLE}',
            '-metadata', f'BPM={BPM}', '-metadata', 'genre=Disco House', str(candidate),
        ], input=audio.astype('<f4', copy=False).tobytes(), check=True)
        del audio
        check(candidate)
        candidate.replace(output)
    print(f'Wrote {output.name} ({output.stat().st_size:,} bytes).')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=OUTPUT)
    render(parser.parse_args().output)
