"""Encode a VP9 fallback; check every clip decodes and has real motion, not just one still."""
import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / 'public' / 'media' / 'movements'
for clip in sorted(ROOT.glob('*.mp4')):
    webm = clip.with_suffix('.webm')
    if not webm.exists() or webm.stat().st_mtime < clip.stat().st_mtime:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(clip), '-an', '-c:v', 'libvpx-vp9',
                        '-row-mt', '1', '-cpu-used', '5', '-threads', '2', '-b:v', '0', '-crf', '32', str(webm)], check=True)
    for source in (clip, webm):
        streams = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_streams',
                                                    '-of', 'json', str(source)]))['streams']
        assert len(streams) == 1 and streams[0]['codec_type'] == 'video', source
        raw = subprocess.check_output(['ffmpeg','-v','error','-i',str(source),'-vf','fps=6,scale=288:162',
                                       '-pix_fmt','rgb24','-f','rawvideo','-'])
        size = 288 * 162 * 3
        frames = {hashlib.sha256(raw[i:i+size]).hexdigest() for i in range(0,len(raw),size)}
        assert len(frames) >= 4, (source,len(frames))
    print(f'{clip.stem}: MP4 and WebM decoded with distinct frames',flush=True)
