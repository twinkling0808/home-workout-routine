"""Render silent, locally bundled H.264 movement loops and illustrated preview assets."""
from concurrent.futures import ProcessPoolExecutor
from io import BytesIO
from pathlib import Path
from PIL import Image
from functools import lru_cache
import subprocess
import sys
import cairosvg
from trainer import DEFS
from poses import render
from room import room

OUT=Path(__file__).resolve().parents[2]/'public'/'media'/'movements'
KINDS=['stepjack','kickback','wyraise','crosscrunch','goodmorning','wallsit',
       'squat','kneeup','lunge','armcircle','sidestep']
WIDTH,HEIGHT=864,486
FPS=24

def image(body):
    xml=f'<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{HEIGHT}" viewBox="0 0 576 324">{body}</svg>'
    return Image.open(BytesIO(cairosvg.svg2png(bytestring=xml.encode()))).convert('RGBA')

@lru_cache(2)
def background(wall):
    return image(room(wall)+'<ellipse cx="291" cy="281" rx="52" ry="3.2" fill="#71866e" opacity=".26"/>')

def make(kind):
    OUT.mkdir(parents=True,exist_ok=True)
    bg=background(kind=='wallsit')
    phase=.25 if kind in ['stepjack','sidestep','crosscrunch','kneeup','armcircle'] else .49
    def subject(t):return image(DEFS+render(kind,t))
    def combine(fg):return Image.alpha_composite(bg,fg).convert('RGB')
    fg=subject(phase)
    thumb=fg.crop(fg.getbbox());thumb.thumbnail((220,240),Image.Resampling.LANCZOS)
    thumb.save(OUT/f'{kind}-thumb.png',optimize=True)
    combine(fg).save(OUT/f'{kind}.jpg',quality=90,optimize=True)
    # Four beats per movement cycle; holds use a very slight respiration sway.
    count=round((8 if kind in ['stepjack','crosscrunch','wallsit','kneeup','sidestep'] else 4)*60/116*FPS)
    ffmpeg=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24',
        '-s',f'{WIDTH}x{HEIGHT}','-framerate',str(FPS),'-i','-','-an','-c:v','libx264','-threads','2',
        '-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',str(OUT/f'{kind}.mp4')],stdin=subprocess.PIPE)
    try:
        for i in range(count):
            frame=combine(subject((i/count+phase)%1))
            ffmpeg.stdin.write(frame.tobytes())
    finally: ffmpeg.stdin.close()
    if ffmpeg.wait():raise RuntimeError(kind)
    print(f'{kind}: {count} frames, {WIDTH}×{HEIGHT}, {FPS} fps',flush=True)

if __name__=='__main__':
    with ProcessPoolExecutor(3) as pool:list(pool.map(make,sys.argv[1:] or KINDS))
