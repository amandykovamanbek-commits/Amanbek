"""Расшифровка речи с таймингами слов (faster-whisper, офлайн после первой загрузки модели).
usage: python3 transcribe.py <video_or_audio> <out_words.json> [--model small] [--lang ru]
out: [{"w": "слово", "s": 1.23, "e": 1.51}, ...] и печать текста по фразам с таймкодами."""
import os, sys, json, subprocess, argparse
os.environ.setdefault('HF_HUB_DISABLE_XET', '1')  # xet-CDN часто закрыт прокси
try:
    from faster_whisper import WhisperModel
except ImportError:
    subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', 'faster-whisper'], check=True)
    from faster_whisper import WhisperModel
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--model', default='small'); ap.add_argument('--lang', default='ru')
a = ap.parse_args()

# декодируем сами через ffmpeg: встроенный av в faster-whisper бывает несовместим
pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', a.src, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'],
                     capture_output=True, check=True).stdout
audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768
m = WhisperModel(a.model, device='cpu', compute_type='int8')
segs, _ = m.transcribe(audio, language=a.lang, word_timestamps=True, vad_filter=True)
words = []
for s in segs:
    print(f'[{s.start:6.2f}-{s.end:6.2f}] {s.text.strip()}')
    words += [{'w': x.word.strip(), 's': round(x.start, 3), 'e': round(x.end, 3)} for x in s.words if x.word.strip()]
json.dump(words, open(a.out, 'w'), ensure_ascii=False, indent=0)
print(f'words: {len(words)}  -> {a.out}')
