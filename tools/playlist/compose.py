"""Render three original arrangements without external sounds. Run python3 -B tools/playlist/compose.py."""
from pathlib import Path
import math
import sys
import subprocess
from tempfile import TemporaryDirectory
from functools import lru_cache
import numpy as np
from arrangements import TRACKS, arrange
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools/music'))
import voices as v
from score import SR
TAU = 2 * math.pi

@lru_cache(maxsize=384)
def synth(name, note, hold):
    tail = {'bell': .15, 'pluck': .10, 'lead': .09, 'synthbass': .045, 'stab': .09}[name]
    t = v.time(hold + tail)
    phase = TAU * v.hz(note) * t
    if name == 'bell':
        # A soft vibraphone-like transient, with a slower fundamental decay.
        y = np.sin(phase + .48 * np.exp(-t/.095) * np.sin(phase * 3.002)) * np.exp(-t/.52)
        y += .22 * np.sin(phase * 2.002) * np.exp(-t/.21)
    elif name == 'pluck':
        y = np.sin(phase + 1.38 * np.sin(phase) * np.exp(-t/.075)) * np.exp(-t/.42)
        y += .22 * np.sin(phase * 2.001) * np.exp(-t/.29)
    elif name == 'synthbass':
        y = np.tanh(1.15 * np.sin(phase) + .40 * np.sin(2*phase) + .20 * np.sin(3*phase))
    else:
        # Band-limited double oscillator; the short bright attack rounds off during the note.
        y = np.zeros_like(t)
        for k in range(1, 12):
            weight = (1/k) * v.soft_cut(k * v.hz(note), 3200 if name == 'lead' else 1800)
            y += weight * (.5 * np.sin(k * phase * 1.002) + .5 * np.sin(k * phase * .998 + .14)) * np.exp(-t * k * 1.6)
        y = np.tanh(1.3 * y)
    return (y * v.env(t, .006, hold + tail, tail)).astype(np.float32)

def render(id):
    title, bpm, genre = TRACKS[id]
    beat = 60 / bpm
    frames = round(32 * 4 * beat * SR)
    audio = np.zeros((frames, 2), dtype=np.float32)
    rng = np.random.default_rng(bpm * 239)
    snare_t = v.time(.23)
    snare = (.64 * v.noise(rng, snare_t, 1000, 7500) * np.exp(-snare_t/.045) +
             .56 * np.sin(TAU * (181*snare_t - .6*np.exp(-snare_t/.022))) * np.exp(-snare_t/.047))
    drums = {'kick': [v.kick()], 'snare':[np.tanh(snare)*v.env(snare_t,.0019,.23,.032)],
             'clap':[v.clap(rng) for _ in range(4)]}
    for instrument, seconds in [('hat', .12), ('shaker', .14), ('splash', .55)]:
        drums[instrument] = [v.metal(instrument, rng, seconds) for _ in range(4)]
    # Mix tails/delays across the loop boundary so the first bar inherits the previous groove.
    def add(start, y, level, pan):
        start %= frames
        count = min(len(y), frames-start)
        theta = (pan + 1) * math.pi / 4
        lr = level * np.array([math.cos(theta), math.sin(theta)], dtype=np.float32)
        audio[start:start+count] += y[:count, None] * lr
        if count < len(y):
            audio[:len(y)-count] += y[count:,None] * lr
    def put(name, at, level, note, length, pan):
        seconds = length * beat
        start = round(at * beat * SR)
        if name in drums:
            y = drums[name][rng.integers(len(drums[name]))]
        elif name == 'guitar':
            y = v.guitar(note, seconds, rng)
        elif name in ('keys','pad','bass'):
            y = getattr(v, name)(note, seconds)
        else:
            y = synth(name, note, seconds)
        vel = level * (1 if name=='kick' else rng.uniform(.948, 1.052))
        add(start, y, vel, pan)
        if name in ('bell','pluck','lead'):
            add(start+round(.75*beat*SR), y, vel * .16, -.52)
            add(start+round(1.5*beat*SR), y, vel * .064, .48)
        elif name in ('snare','clap','stab','guitar','keys'):
            add(start+round(.028*SR), y, vel * .108, -.54 if pan>=0 else .6)
    arrange(id, put)
    audio -= audio.mean(axis=0, dtype=np.float64)
    np.tanh(audio, out=audio)
    rms = float(np.sqrt(np.mean(audio**2)))
    audio *= min(.15/rms, .83/np.abs(audio).max())
    dest = ROOT / 'public/media/sound' / (id+'.mp3')
    with TemporaryDirectory() as tmp:
        output = Path(tmp) / dest.name
        subprocess.run(['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y','-f','f32le','-ar',str(SR),
                        '-ac','2','-i','pipe:0','-c:a','libmp3lame','-b:a','128k','-write_xing','1',
                        '-id3v2_version','3','-metadata','title='+title,'-metadata','genre='+genre,
                        '-metadata','TBPM='+str(bpm),str(output)],input=audio.astype('<f4').tobytes(),check=True)
        raw = subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-i',str(output),'-f','f32le','pipe:1'])
        decoded = np.frombuffer(raw, dtype='<f4').reshape(-1,2)
        assert len(decoded) == frames and np.isfinite(decoded).all()
        peak = float(np.max(np.abs(decoded)))
        rms = float(np.sqrt(np.mean(decoded**2)))
        assert .05 < rms < .25 and peak < .985
        assert all(np.max(np.abs(bar))>.10 for bar in np.array_split(decoded,32))
        dest.write_bytes(output.read_bytes())
    print(f'{title}: {bpm} BPM, {frames/SR:.3f}s, stereo, peak {peak:.3f}, RMS {rms:.3f}, {dest.stat().st_size} bytes')

if __name__ == '__main__':
    for track in TRACKS:
        render(track)
