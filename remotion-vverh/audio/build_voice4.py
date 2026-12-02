"""Часть 4: раскладка реплик по таймлайну -> public/vverh/voice_ep4.wav, audio/ep4_cues.json, src/vverh/v5/env5.ts
Запуск: python3 -I audio/build_voice4.py <папка с mp3>"""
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
P1, P3 = "/home/user/Amanbek/озвучка/вверх-часть-1/", "/home/user/Amanbek/озвучка/вверх-часть-3/"
PLAN = [("L41", "L41", 2.0, None), ("L42", "L42", 10.5, None), ("G11m", P1 + "G11", 23.0, None), ("L43", "L43", 41.0, None), ("L44", "L44", 46.0, None),
        ("E41", "E41", 51.6, None), ("S41", "S41", 67.6, None), ("S42", "S42", 72.8, None), ("L45", "L45", 76.2, None), ("S43", "S43", 82.0, None),
        ("L46", "L46", 91.9, None), ("S44", "S44", 93.4, None), ("E02", P1 + "E02", 101.0, None), ("S45", "S45", 103.4, None),
        ("G34m", P3 + "G34", 109.5, (0, 2.6)), ("G35m", P3 + "G35", 113.3, (5.35, 6.95)), ("L47", "L47", 120.6, None), ("L48", "L48", 129.0, None),
        ("L49", "L49", 134.3, None), ("V41", "V41", 146.4, None)]
DUR = 154.0
out = np.zeros(int(DUR * SR)); cues = []
for cid, f, t, cut in PLAN:
    a = load(f, *(cut or (0.0, None)))
    i = int(t * SR); out[i:i + len(a)] += a * (0.85 if cid.endswith("m") else 1.0)
    cues.append([cid, round(t, 2), round(t + len(a) / SR, 2)])
peak = np.abs(out).max(); out = out / peak * 0.9
with wave.open("public/vverh/voice_ep4.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
json.dump({"total": DUR, "cues": cues}, open("audio/ep4_cues.json", "w"), ensure_ascii=False)
n = int(DUR * 60); hop = SR // 60
rms = np.array([np.sqrt(np.mean(out[k * hop:(k + 1) * hop] ** 2)) for k in range(n)])
ref = np.percentile(rms[rms > 0.01], 95); env = np.clip(rms / ref * 0.6, 0, 1)
os.makedirs("src/vverh/v5", exist_ok=True)
open("src/vverh/v5/env5.ts", "w").write("export const ENV5: number[] = [" + ", ".join(f"{v:.3f}".rstrip("0").rstrip(".") if v else "0" for v in env) + "];\n")
for c in cues: print(c)
