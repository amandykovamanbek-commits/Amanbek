"""Часть 5: раскладка реплик по таймлайну -> public/vverh/voice_ep5.wav, audio/ep5_cues.json, src/vverh/v6/env6.ts
Запуск: python3 -I audio/build_voice5.py <папка с mp3>"""
import sys, os, json, subprocess, wave
import numpy as np
SR = 48000
D = sys.argv[1]
def load(name, t0=0.0, t1=None):
    path = name + ".mp3" if "/" in name else os.path.join(D, name + ".mp3")
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"], capture_output=True).stdout
    a = np.frombuffer(raw, np.int16).astype(np.float64) / 32768
    a = a[int(t0 * SR): int(t1 * SR) if t1 else None]
    # обрезка тишины по краям
    e = np.abs(a) > 0.01; idx = np.flatnonzero(e)
    if len(idx): a = a[max(0, idx[0] - int(0.03 * SR)): idx[-1] + int(0.08 * SR)]
    f = int(0.01 * SR); a[:f] *= np.linspace(0, 1, f); a[-f:] *= np.linspace(1, 0, f)
    return a
# (id, файл, старт в таймлайне, кусок файла)
PLAN = [("L51", "L51", 1.3, None), ("E51", "E51", 10.6, None), ("L52", "L52", 20.6, None), ("S51", "S51", 30.2, None), ("L53", "L53", 34.8, None),
        ("S52", "S52", 40.6, None), ("E52", "E52", 47.8, None), ("S53", "S53", 53.1, None), ("L54", "L54", 58.0, None), ("V51", "V51", 72.6, None),
        ("S54", "S54", 84.3, None), ("L55", "L55", 94.2, None), ("L56", "L56", 99.8, None), ("L57", "L57", 107.0, None), ("V52", "V52", 117.6, None)]
DUR = 123.5
out = np.zeros(int(DUR * SR)); cues = []
for cid, f, t, cut in PLAN:
    a = load(f, *(cut or (0.0, None)))
    i = int(t * SR); out[i:i + len(a)] += a * 1.0
    cues.append([cid, round(t, 2), round(t + len(a) / SR, 2)])
peak = np.abs(out).max(); out = out / peak * 0.9
with wave.open("public/vverh/voice_ep5.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
json.dump({"total": DUR, "cues": cues}, open("audio/ep5_cues.json", "w"), ensure_ascii=False)
n = int(DUR * 60); hop = SR // 60
rms = np.array([np.sqrt(np.mean(out[k * hop:(k + 1) * hop] ** 2)) for k in range(n)])
ref = np.percentile(rms[rms > 0.01], 95); env = np.clip(rms / ref * 0.6, 0, 1)
os.makedirs("src/vverh/v6", exist_ok=True)
open("src/vverh/v6/env6.ts", "w").write("export const ENV6: number[] = [" + ", ".join(f"{v:.3f}".rstrip("0").rstrip(".") if v else "0" for v in env) + "];\n")
for c in cues: print(c)
