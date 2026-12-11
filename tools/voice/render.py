"""Offline Korean coach renderer. Pass the local Supertone/supertonic-2 snapshot directory.
No service calls, runtime dependencies or model weights are included in the web app.
"""
import argparse
import hashlib
import json
import subprocess
import unicodedata
from pathlib import Path
import numpy as np
import onnxruntime as ort

ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT / 'public/media/coach'
# Voice id -> (style file, output folder). Clips are short pieces joined at playback: name + count/seconds.
VOICES = {'f': 'F1', 'm': 'M1'}
ONES = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔']

def read(path):
    return json.loads(path.read_text('utf-8'))

class KoreanStudio:
    def __init__(self, root, style_name='F1'):
        folder = root / 'onnx'
        self.config = read(folder / 'tts.json')
        self.sr = self.config['ae']['sample_rate']
        self.index = read(folder / 'unicode_indexer.json')
        style = read(root / f'voice_styles/{style_name}.json')
        self.style = {k: np.asarray(style[k]['data'], np.float32).reshape(style[k]['dims'])
                      for k in ('style_ttl', 'style_dp')}
        options = ort.SessionOptions()
        options.intra_op_num_threads = options.inter_op_num_threads = 1
        options.enable_cpu_mem_arena = False
        self.models = {n: ort.InferenceSession(str(folder / (n + '.onnx')),options,
                                               providers=['CPUExecutionProvider'])
                       for n in ('duration_predictor','text_encoder','vector_estimator','vocoder')}

    def voice(self, text, speed, seed):
        chars = '<ko>' + unicodedata.normalize('NFKD', text) + '</ko>'
        ids = np.array([[self.index[ord(char)] for char in chars]], dtype=np.int64)
        words = {'text_ids':ids, 'text_mask':np.ones((1, 1, len(chars)), np.float32)}
        duration = self.models['duration_predictor'].run(None, {**words, 'style_dp':self.style['style_dp']})[0]
        frames = int(self.sr * duration.ravel()[0] / speed)
        steps = 8
        config = self.config
        stride = config['ae']['base_chunk_size'] * config['ttl']['chunk_compress_factor']
        width = (frames + stride - 1) // stride
        latent_dim = config['ttl']['latent_dim'] * config['ttl']['chunk_compress_factor']
        latent = np.random.default_rng(seed).standard_normal((1, latent_dim, width)).astype('float32')
        features = self.models['text_encoder'].run(None, {**words, 'style_ttl':self.style['style_ttl']})[0]
        features_in = {'text_emb':features, 'style_ttl':self.style['style_ttl'], 'text_mask':words['text_mask'],
                       'latent_mask':np.ones((1, 1, width), np.float32), 'total_step':np.array([steps], np.float32)}
        for step in range(steps):
            latent = self.models['vector_estimator'].run(None, {**features_in,
                'current_step':np.array([step], np.float32), 'noisy_latent':latent})[0]
        return self.models['vocoder'].run(None, {'latent':latent})[0].ravel()[:frames]

def clean(y, sr):
    block = sr // 100
    length = len(y) // block * block
    levels = np.sqrt(np.mean(y[:length].reshape(-1,block)**2,axis=1))
    active = np.flatnonzero(levels > max(.002, levels.max() * .014))
    if not len(active): raise ValueError('Silent synthesis')
    y = y[max(0,(active[0]-2)*block):min(len(y),(active[-1]+5)*block)].copy()
    rms = np.sqrt(np.mean(y*y))
    y *= min(.84 / max(np.max(np.abs(y)), .01), .145 / max(rms, .01))
    fade = min(len(y)//2, sr//200)
    y[:fade] *= np.linspace(0,1,fade)
    y[-fade:] *= np.linspace(1,0,fade)
    return y

NAMES = {'stepjack': '스텝잭', 'squat': '스쿼트', 'kneeup': '니업', 'lunge': '런지', 'armcircle': '암 서클',
         'sidestep': '사이드 스텝', 'kickback': '트라이셉스 킥백', 'wyraise': '더블유 와이 암 레이즈',
         'crosscrunch': '스탠딩 크로스 크런치', 'goodmorning': '맨몸 굿모닝', 'wallsit': '월 싯'}
# Counts that take the short native forms before 회; larger round numbers use Sino-Korean.
NATIVE = {3: '세', 4: '네', 5: '다섯', 6: '여섯', 7: '일곱', 8: '여덟', 9: '아홉', 10: '열', 11: '열한', 12: '열두',
          13: '열세', 14: '열네', 15: '열다섯', 16: '열여섯', 17: '열일곱', 18: '열여덟', 19: '열아홉', 20: '스무',
          21: '스물한', 22: '스물두', 23: '스물세', 24: '스물네', 25: '스물다섯', 26: '스물여섯', 27: '스물일곱',
          28: '스물여덟', 29: '스물아홉', 30: '삼십', 40: '사십', 50: '오십'}
SINO = {10: '십', 15: '십오', 20: '이십', 25: '이십오', 30: '삼십', 40: '사십', 45: '사십오', 50: '오십', 60: '육십'}

def clip_set():
    clips = {f'count-{n}': TENS[n // 10] + ONES[n % 10] + '.' for n in range(1, 11)}
    for kind, name in NAMES.items():
        clips[f'name-{kind}'] = name + ','
        clips[f'rest-{kind}'] = f'잠시 휴식하세요. 다음 동작은 {name}입니다.'
    for n, word in NATIVE.items():
        clips[f'rep-{n}'] = f'{word} 회 시작합니다!'
    for n, word in SINO.items():
        clips[f'hold-{n}'] = f'{word} 초 동안 자세를 유지하세요.'
    for n in (10, 20, 30, 40, 50, 60):
        clips[f'mark-{n}'] = f'{SINO[n]} 초.'
    clips['finish'] = '오늘의 운동이 종료되었습니다. 수고하셨습니다!'
    clips['rest'] = '잠시 휴식하세요. 다음 동작은 화면을 확인하세요.'
    clips['start'] = '다음 동작을 시작하세요.'
    return clips

# Counts are the shortest and fastest; sentences stay a little slower so they remain clear.
def speed_for(key):
    return 1.22 if key.startswith('count-') else 1.15 if key.startswith('name-') else 1.12

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('snapshot', type=Path)
    parser.add_argument('--voice', choices=list(VOICES), nargs='*', default=list(VOICES))
    parser.add_argument('--only', nargs='*')
    args = parser.parse_args()
    for voice in args.voice:
        machine = KoreanStudio(args.snapshot, VOICES[voice])
        out = DEST / voice
        out.mkdir(parents=True, exist_ok=True)
        for key, text in clip_set().items():
            if args.only and key not in args.only: continue
            seed = int(hashlib.sha256((voice + key).encode()).hexdigest()[:8], 16)
            y = clean(machine.voice(text, speed_for(key), seed), machine.sr)
            tmp = out / ('.' + key + '.mp3')
            subprocess.run(['ffmpeg','-hide_banner','-v','error','-y','-f','f32le','-ar',str(machine.sr),
                            '-ac','1','-i','pipe:0','-ar','32000','-codec:a','libmp3lame','-b:a','80k',
                            '-metadata','artist=AI 합성 한국어 코치 (Supertonic 2)',str(tmp)],
                           input=y.astype('<f4').tobytes(),check=True)
            tmp.replace(out / (key + '.mp3'))
            print(f'{voice}/{key}: {len(y)/machine.sr:.2f}s', flush=True)

if __name__ == '__main__': main()
