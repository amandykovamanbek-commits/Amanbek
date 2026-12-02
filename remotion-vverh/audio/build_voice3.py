"""Часть 3: раскладка реплик по таймлайну -> public/vverh/voice_ep3.wav, audio/ep3_cues.json, src/vverh/v4/env4.ts
Запуск: python3 -I audio/build_voice3.py <папка с mp3>"""
import sys, os, json, subprocess, wave
import numpy as np
SR = 48000
D = sys.argv[1]
def load(name, t0=0.0, t1=None):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(D, name + ".mp3"), "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"], capture_output=True).stdout
    a = np.frombuffer(raw, np.int16).astype(np.float64) / 32768
    a = a[int(t0 * SR): int(t1 * SR) if t1 else None]
    # обрезка тишины по краям
    e = np.abs(a) > 0.01; idx = np.flatnonzero(e)
    if len(idx): a = a[max(0, idx[0] - int(0.03 * SR)): idx[-1] + int(0.08 * SR)]
    f = int(0.01 * SR); a[:f] *= np.linspace(0, 1, f); a[-f:] *= np.linspace(1, 0, f)
    return a
# (id, файл, старт в таймлайне, кусок файла)
PLAN = [("L37a", "L37", 0.25, (0, 1.05)), ("V01", "V01", 3.2, None), ("L31", "L31", 9.3, None), ("G31", "G31", 12.2, None),
        ("G32", "G32", 20.7, None), ("L32", "L32", 29.3, None), ("G33", "G33", 35.4, None), ("L33", "L33", 41.6, None),
        ("L34", "L34", 43.2, None), ("G34", "G34", 48.7, None), ("G35", "G35", 55.3, None), ("G36", "G36", 64.3, None),
        ("L35", "L35", 64.32, None), ("G37", "G37", 68.7, None), ("L36", "L36", 73.6, None), ("G38", "G38", 76.8, None),
        ("L37", "L37", 83.6, None), ("L38", "L38", 88.4, None), ("V02", "V02", 92.3, None)]
DUR = 98.0
out = np.zeros(int(DUR * SR)); cues = []
for cid, f, t, cut in PLAN:
    a = load(f, *(cut or (0.0, None)))
    i = int(t * SR); out[i:i + len(a)] += a * (0.8 if cid in ("G36", "L35") else 1.0)
    cues.append([cid, round(t, 2), round(t + len(a) / SR, 2)])
peak = np.abs(out).max(); out = out / peak * 0.9
with wave.open("public/vverh/voice_ep3.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
json.dump({"total": DUR, "cues": cues}, open("audio/ep3_cues.json", "w"), ensure_ascii=False)
n = int(DUR * 60); hop = SR // 60
rms = np.array([np.sqrt(np.mean(out[k * hop:(k + 1) * hop] ** 2)) for k in range(n)])
ref = np.percentile(rms[rms > 0.01], 95); env = np.clip(rms / ref * 0.6, 0, 1)
os.makedirs("src/vverh/v4", exist_ok=True)
open("src/vverh/v4/env4.ts", "w").write("export const ENV4: number[] = [" + ", ".join(f"{v:.3f}".rstrip("0").rstrip(".") if v else "0" for v in env) + "];\n")
for c in cues: print(c)
