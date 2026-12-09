#!/usr/bin/env python3
"""Check that every distributed clip is decodable and contains an active signal."""
import json
import re
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'public' / 'media' / 'sound'


def verify():
    phrases = json.loads((HERE / 'phrases.json').read_text(encoding='utf-8'))
    for clip in ['workout-loop', *phrases]:
        path = OUT / f'{clip}.mp3'
        streams = json.loads(subprocess.check_output([
            'ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(path)]))
        duration = float(streams['format']['duration'])
        [stream] = streams['streams']
        music = clip == 'workout-loop'
        assert stream['codec_name'] == 'mp3', (clip, stream['codec_name'])
        assert int(stream['channels']) == (2 if music else 1), (clip, stream['channels'])
        assert (49 < duration < 51) if music else (1 < duration < 13), (clip, duration)
        log = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(path), '-af', 'volumedetect',
                              '-f', 'null', '-'], capture_output=True, text=True, check=True).stderr
        mean = re.search(r'mean_volume: ([-0-9.]+) dB', log)
        peak = re.search(r'max_volume: ([-0-9.]+) dB', log)
        assert mean and -38 < float(mean[1]) < -8, (clip, mean)
        assert peak and -18 < float(peak[1]) < -.25, (clip, peak)
        print(f'{clip}: {duration:.2f} s, {stream["channels"]} ch, mean {mean[1]} dB, peak {peak[1]} dB')


if __name__ == '__main__':
    verify()
