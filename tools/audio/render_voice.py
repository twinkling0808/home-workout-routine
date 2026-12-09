#!/usr/bin/env python3
"""Render bundled Korean cues with a local voice engine."""
import argparse
import json
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'public' / 'media' / 'sound'
def espeak_voice():
    if not shutil.which('espeak-ng'):
        raise SystemExit('eSpeak NG is required for --engine espeak; see tools/audio/README.md')
    voices = subprocess.check_output(['espeak-ng', '--voices=ko'], text=True)
    if not any(row.split()[1:2] == ['ko'] for row in voices.splitlines()[1:]):
        raise SystemExit('eSpeak NG must include its Korean language voice; use --engine melo otherwise.')

    def speak(text, wav):
        subprocess.run(['espeak-ng', '-v', 'ko', '-s', '145', '-p', '51', '-g', '2', '-b', '1',
                        '-w', str(wav), text], check=True)

    return speak


def melo_voice():
    try:
        from melo.api import TTS
    except ImportError as error:
        raise SystemExit('Install the official MeloTTS package to use --engine melo.') from error
    model = TTS(language='KR', device='cpu')
    speaker = model.hps.data.spk2id['KR']

    def speak(text, wav):
        model.tts_to_file(text, speaker, str(wav), speed=1.04, quiet=True)

    return speak


def render(engine):
    if not shutil.which('ffmpeg'):
        raise SystemExit('ffmpeg with libmp3lame is needed; see tools/audio/README.md')
    speak = melo_voice() if engine == 'melo' else espeak_voice()
    OUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as work:
        wav = Path(work) / 'speech.wav'
        for name, text in json.loads((HERE / 'phrases.json').read_text(encoding='utf-8')).items():
            speak(text, wav)
            subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(wav),
                            '-af', 'highpass=f=90,lowpass=f=7700,loudnorm=I=-17:TP=-1.5:LRA=7',
                            '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k',
                            str(OUT / f'{name}.mp3')], check=True)
if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', choices=('espeak', 'melo'), default='espeak')
    render(parser.parse_args().engine)
