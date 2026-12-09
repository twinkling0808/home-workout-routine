#!/usr/bin/env python3
"""Verify the encoded waveform and metadata of the shipped workout loop."""
import argparse
import json
from pathlib import Path
import subprocess

import numpy as np

from score import BARS, BEAT, BEATS_PER_BAR, BPM, FRAMES, SR, TITLE, events
from voices import kick

OUTPUT = Path(__file__).resolve().parents[2] / 'public' / 'media' / 'sound' / 'pulse-drive.mp3'


def require(condition, message):
    if not condition:
        raise ValueError(message)


def downsample(sound, stride):
    n = len(sound) // stride
    return sound[:n * stride].reshape(n, stride).mean(axis=1)


def measure_tempo(audio):
    # Locate kick transients in the actual decoded audio, not just ID3 metadata.
    # The first 16 bars have one kick on every beat. Bass and chord notes vary.
    stride = 24
    sr = SR / stride
    waveform = downsample(audio[:round(16 * BEATS_PER_BAR * BEAT * SR)].mean(axis=1), stride)
    ref_offset = round(.004 * sr)
    ref_end = round(.064 * sr)
    template = downsample(kick(), stride)[ref_offset:ref_end]
    template -= template.mean()
    template /= np.linalg.norm(template)
    width = round(.018 * sr)
    positions = []
    beats = range(1, 16 * BEATS_PER_BAR)
    for beat in beats:
        center = round(beat * BEAT * sr) + ref_offset
        sample = waveform[center - width:center + width + len(template)]
        match = np.correlate(sample, template, mode='valid')
        best = int(np.argmax(match))
        peak = float(match[best])
        positions.append(((center - width + best - ref_offset) / sr, peak))
    # Reject off-grid matches instead of interpreting a coincidental bass transient as a kick.
    onsets, strengths = np.asarray(positions).T
    require(np.count_nonzero(strengths > .06) >= 58,
            f'Too few clear quarter-note kick transients; median template match {np.median(strengths):.3f}')
    consistent = np.abs(onsets - np.asarray(beats) * BEAT) < .009
    require(np.count_nonzero(consistent) >= 58, 'Decoded kick timing does not match the expected beat grid')
    period, _ = np.polyfit(np.asarray(beats)[consistent], onsets[consistent], 1)
    return 60 / period


def check(path):
    require(BARS >= 32 and BEATS_PER_BAR == 4, 'Expected at least 32 bars of 4/4')
    rendered_beats = [e.beat for e in events() if e.voice == 'kick']
    require(0 in rendered_beats and BARS * 4 - 1 in rendered_beats and
            all(beat in rendered_beats for beat in range(16 * 4)), 'Score is missing intended kick beats')
    if not path.is_file():
        raise FileNotFoundError(f'{path} is missing. Run tools/music/render.py first.')
    require(1_150_000 < path.stat().st_size < 1_350_000, 'Unexpected file size for the 128 kbps loop')
    probe = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(path),
    ]))
    streams = probe['streams']
    require(len(streams) == 1 and streams[0]['codec_type'] == 'audio' and streams[0]['codec_name'] == 'mp3',
            'Expected a single MP3 audio stream')
    require(streams[0]['channels'] == 2 and int(streams[0]['sample_rate']) == SR, 'Expected stereo at 44.1 kHz')
    tags = {k.lower(): v for k, v in probe['format'].get('tags', {}).items()}
    require(tags.get('title') == TITLE and tags.get('bpm', tags.get('tbpm')) == str(BPM), 'Title or BPM tag is missing')
    raw = subprocess.check_output([
        'ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-i', str(path), '-map', '0:a:0',
        '-f', 'f32le', '-acodec', 'pcm_f32le', 'pipe:1',
    ])
    audio = np.frombuffer(raw, '<f4').reshape(-1, 2)
    require(len(audio) == FRAMES, f'Gapless decoded length: {len(audio)} samples; expected {FRAMES}')
    require(np.isfinite(audio).all(), 'Nonfinite PCM values')
    peak = float(np.max(np.abs(audio)))
    rms = float(np.sqrt(np.mean(audio * audio)))
    require(.40 < peak < .98 and .025 < rms < .30, f'Unexpected decoded levels: peak={peak:.3f}, RMS={rms:.3f}')

    # Detect a discontinuity and silent padding at the decoded loop seam.
    seam = float(np.max(np.abs(audio[0] - audio[-1])))
    require(seam < .045, f'Excessive sample jump at the loop seam: {seam:.4f}')
    n = round(.019 * SR)
    tail = float(np.sqrt(np.mean(audio[-n:] ** 2)))
    head = float(np.sqrt(np.mean(audio[:n] ** 2)))
    require(min(tail, head) > .003, f'Unexpected silence at loop boundary: {tail:.4f}, {head:.4f}')
    bpm = measure_tempo(audio)
    require(abs(bpm - BPM) < .12, f'Decoded tempo {bpm:.2f} BPM, expected {BPM}')
    db = lambda v: 20 * np.log10(v)
    print(f'{TITLE}: {bpm:.2f} BPM / 4/4 × {BARS} bars / {len(audio)/SR:.3f} s / '
          f'decoded peak {db(peak):.1f} dBFS, RMS {db(rms):.1f} dBFS / seam Δ {seam:.4f}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('path', type=Path, nargs='?', default=OUTPUT)
    check(parser.parse_args().path)
