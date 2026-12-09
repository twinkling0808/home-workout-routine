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
ONES = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔']

def read(path):
    return json.loads(path.read_text('utf-8'))

class KoreanStudio:
    def __init__(self, root):
        folder = root / 'onnx'
        self.config = read(folder / 'tts.json')
        self.sr = self.config['ae']['sample_rate']
        self.index = read(folder / 'unicode_indexer.json')
        style = read(root / 'voice_styles/F1.json')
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

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('snapshot', type=Path)
    parser.add_argument('--only', nargs='*')
    args = parser.parse_args()
    machine = KoreanStudio(args.snapshot)
    phrases = read(ROOT / 'tools/audio/phrases.json')
    phrases.update({f'count-{n}': TENS[n // 10] + ONES[n % 10] + '.' for n in range(1,100)})
    DEST.mkdir(parents=True, exist_ok=True)
    for key, text in phrases.items():
        if args.only and key not in args.only: continue
        seed = int(hashlib.sha256(key.encode()).hexdigest()[:8], 16)
        y = clean(machine.voice(text, 1.09 if key.startswith('count-') else 1.05, seed), machine.sr)
        tmp = DEST / ('.' + key + '.mp3')
        subprocess.run(['ffmpeg','-hide_banner','-v','error','-y','-f','f32le','-ar',str(machine.sr),
                        '-ac','1','-i','pipe:0','-ar','32000','-codec:a','libmp3lame','-b:a','80k',
                        '-metadata','artist=AI 합성 한국어 코치 (Supertonic 2)',str(tmp)],
                       input=y.astype('<f4').tobytes(),check=True)
        tmp.replace(DEST / (key + '.mp3'))
        print(f'{key}: {len(y)/machine.sr:.2f}s', flush=True)

if __name__ == '__main__': main()
