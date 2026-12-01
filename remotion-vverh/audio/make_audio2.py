"""Звук серии 1 «Вверх»: синтез музыки и эффектов по таймлайну + сведение с голосом.
Запуск: python3 -I make_audio.py <voice.wav> <out.wav>
Все времена событий совпадают с src/vverh/timeline.ts (EV)."""
import sys, wave
import numpy as np

SR = 48000
DUR = 89.32
N = int(SR * DUR)
rng = np.random.default_rng(7)

EV = dict(knocks=[6.0, 6.28, 7.75, 8.3], pedal=(18.35, 19.42), wave=(19.44, 20.4), bucket=(20.5, 22.9), drop=21.9,
          thump=22.98, card=26.45, dive=(28.15, 28.9), hits=[29.6, 30.5, 31.3, 35.8, 36.55], passer=(31.5, 33.6),
          rope=38.9, boots=(39.0, 39.75), title=86.55, card212=59.55, land=39.75, pit=65.85, clang=75.1, hookhit=0.2, sting=5.85, reveal=(76.1, 78.6))

def t_axis(n): return np.arange(n) / SR
def env_adsr(n, a, d, s, r, sl=0.7):
    e = np.zeros(n); ia, idd, ir = int(a * SR), int(d * SR), int(r * SR)
    ia = max(ia, 1); e[:ia] = np.linspace(0, 1, ia); e[ia:ia + idd] = np.linspace(1, sl, len(e[ia:ia + idd]))
    e[ia + idd:n - ir] = sl
    if ir > 0: e[n - ir:] = np.linspace(e[n - ir - 1] if n - ir - 1 >= 0 else sl, 0, ir)
    return e
def lp(x, fc):  # однополюсный ФНЧ
    a = np.exp(-2 * np.pi * fc / SR); y = np.empty_like(x); acc = 0.0
    for i in range(len(x)): acc = (1 - a) * x[i] + a * acc; y[i] = acc
    return y
def lp_fast(x, fc, passes=2):
    # быстрый ФНЧ через свёртку с экспонентой (FFT)
    a = np.exp(-2 * np.pi * fc / SR); L = int(min(len(x), 8 * SR / fc + 16)); k = (1 - a) * a ** np.arange(L)
    y = x
    for _ in range(passes): y = np.convolve(y, k, mode="full")[:len(x)]
    return y
def hp_fast(x, fc): return x - lp_fast(x, fc, 1)
def place(buf, sig, t0, gain=1.0, pan=0.0):
    i = int(t0 * SR)
    if i >= len(buf): return
    j = min(len(buf), i + len(sig)); s = sig[: j - i] * gain
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[i:j, 0] += s * l * 1.414; buf[i:j, 1] += s * r * 1.414

def reverb_ir(sec=2.6, damp=3.0, bright=3500):
    n = int(sec * SR); t = t_axis(n); ir = rng.standard_normal(n) * np.exp(-t * damp)
    ir = lp_fast(ir, bright, 1); ir[0] = 0; return ir / np.sqrt((ir ** 2).sum())
def convolve_fft(x, h):
    n = len(x) + len(h) - 1; m = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(h, m), m)[:len(x)]

# ---------------- музыка ----------------
def piano(freq, dur=3.0, vel=1.0):
    n = int(dur * SR); t = t_axis(n)
    s = sum(np.sin(2 * np.pi * freq * k * t) * a * np.exp(-t * (1.2 + k * 0.9)) for k, a in [(1, 1), (2, 0.45), (3, 0.2), (4, 0.1)])
    att = np.minimum(1, t / 0.004)
    return s * att * vel * 0.35
def pad(freqs, dur, a=1.5, r=1.8, bright=900):
    n = int(dur * SR); t = t_axis(n); s = np.zeros(n)
    for f in freqs:
        for det in (-0.12, 0.0, 0.13):
            ph = rng.uniform(0, 6.28); s += np.sin(2 * np.pi * f * (1 + det / 100) * t + ph) + 0.35 * np.sin(2 * np.pi * 2 * f * (1 + det / 100) * t + ph)
    s = lp_fast(s, bright, 1) / (len(freqs) * 3)
    return s * env_adsr(n, a, 0.5, 0, r, 0.9) * (1 + 0.15 * np.sin(2 * np.pi * 0.2 * t))
NOTE = lambda m: 440 * 2 ** ((m - 69) / 12)
D2, A2, D3, F3, A3, C4, D4, E4, F4, G4, A4, C5, D5 = [NOTE(m) for m in (38, 45, 50, 53, 57, 60, 62, 64, 65, 67, 69, 72, 74)]

music = np.zeros((N, 2))
dr = pad([D2, A2], DUR, a=2.5, r=2.0, bright=380); place(music, dr, 0, 0.9)
# хук: низкий тревожный гул + удар-стинг
place(music, pad([D2, F3], 5.6, a=0.5, r=0.6, bright=300), 0.2, 1.0)
for (tt, f, v) in [(10.7, D5, 0.9), (11.4, A4, 0.7), (12.1, F4, 0.7), (13.0, E4, 0.6), (14.3, D4, 0.6)]: place(music, piano(f, 3.5, v), tt, 0.8, 0.2)
place(music, pad([D3, F3, A3, C4], 7.6, a=1.0, r=1.5, bright=1400), 15.4, 0.55)
for k in range(7): place(music, piano([D4, A3, F4, A3][k % 4], 1.6, 0.35), 15.6 + k * 0.95, 0.6, -0.3)
for (tt, f) in [(19.44, A4), (19.84, C5), (20.24, D5)]: place(music, piano(f, 2.2, 0.55), tt, 0.7, 0.3)
place(music, pad([D2], 5.5, a=0.4, r=1.0, bright=200), 22.95, 1.2)
for (tt, f, v) in [(29.6, D4, 0.7), (30.5, C4, 0.6), (31.4, A3, 0.6), (33.0, F3, 0.55), (35.8, D4, 0.55), (37.0, A3, 0.5), (38.6, D3, 0.6)]: place(music, piano(f, 3.2, v), tt, 0.75, -0.15)
place(music, pad([D3, A3], 10.0, a=2.0, r=2.0, bright=600), 29.0, 0.45)
# братья: тёплая тема
place(music, pad([F3, A3, C4], 15.5, a=1.5, r=2.0, bright=1600), 39.8, 0.55)
for k, (f, v) in enumerate([(F4, .6), (A4, .6), (C5, .7), (A4, .5), (G4, .5), (F4, .6), (A4, .6), (D5, .8)]): place(music, piano(f, 2.4, v), 41.0 + k * 1.6, 0.7, 0.2)
# цель 212: шаги-пульсация
place(music, pad([D3, G4], 10.0, a=1.0, r=1.5, bright=1100), 55.4, 0.5)
for k in range(10): place(music, piano([D4, D4, G4, A4][k % 4], 1.2, 0.4), 55.6 + k * 0.95, 0.6, -0.2)
# яма: игривые ноты
for k in range(8): place(music, piano([A4, C5, A4, F4][k % 4], 1.0, 0.45), 66.0 + k * 0.9, 0.6, 0.3)
# находка: напряжение и раскрытие
place(music, pad([D2, A2], 13.0, a=2.0, r=1.0, bright=300), 73.6, 1.0)
place(music, pad([D3, F3, A3, D4], 6.0, a=1.2, r=2.0, bright=1800), 77.5, 0.7)
for (tt, f) in [(86.55, D4), (86.55, A4), (86.55, D5)]: place(music, piano(f, 3.0, 0.6), tt, 0.8)
music = np.stack([convolve_fft(music[:, c], reverb_ir(3.2, 2.0, 3000)) * 0.6 + music[:, c] * 0.55 for c in range(2)], 1)

# ---------------- эффекты ----------------
sfx = np.zeros((N, 2))
def noise(n): return rng.standard_normal(n)
def knock():
    n = int(0.35 * SR); t = t_axis(n)
    s = np.sin(2 * np.pi * 110 * t * (1 - t * 0.6)) * np.exp(-t * 30) + lp_fast(noise(n), 1800, 1) * np.exp(-t * 45) * 0.8
    return s
def dust(dur=1.6):
    n = int(dur * SR); t = t_axis(n); s = hp_fast(noise(n), 3000) * (rng.random(n) < 0.02) * 3
    return lp_fast(s, 6000, 1) * np.exp(-t * 2) * 0.4
for k in EV["knocks"]: place(sfx, knock(), k, 0.9, 0.15); place(sfx, dust(), k + 0.05, 0.6, 0.15)

# капли в пещере
def drip(f=1400):
    n = int(0.25 * SR); t = t_axis(n); return np.sin(2 * np.pi * f * t * (1 - t * 1.6)) * np.exp(-t * 28) * 0.4
for i in range(28):
    tt = rng.uniform(0.5, 88); place(sfx, drip(rng.uniform(1000, 1900)), tt, rng.uniform(0.2, 0.45), rng.uniform(-0.8, 0.8))
# ветер-гул
wind = lp_fast(noise(N), 250, 2); wind *= 0.25 + 0.15 * np.sin(2 * np.pi * 0.07 * t_axis(N))
sfx[:, 0] += wind * 0.6; sfx[:, 1] += np.roll(wind, 3000) * 0.6
# посёлок: гул голосов (без слов — фильтрованный шум), скрип педалей
a, b = int(15.5 * SR), int(20.5 * SR); crowd = lp_fast(hp_fast(noise(b - a), 300), 1200, 1) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 0.8 * t_axis(b - a) + 3 * lp_fast(noise(b - a), 2, 1))))
crowd *= np.minimum(1, t_axis(b - a) / 1.0) * np.minimum(1, (t_axis(b - a)[::-1]) / 0.5)
sfx[a:b, 0] += crowd * 0.35; sfx[a:b, 1] += np.roll(crowd, 2400) * 0.35
def squeak(f=900):
    n = int(0.18 * SR); t = t_axis(n); return np.sin(2 * np.pi * (f + 300 * np.sin(2 * np.pi * 9 * t)) * t) * np.sin(np.pi * t / 0.18) * 0.25
p0, p1 = EV["pedal"]; tt = p0; per = 0.42
while tt < p1: place(sfx, squeak(rng.uniform(800, 1100)), tt, 0.55, -0.2); per = max(0.17, per * 0.86); tt += per
n = int((p1 - p0) * SR); t = t_axis(n); fr = 80 + 380 * (t / (p1 - p0)) ** 1.4
whir = np.sin(2 * np.pi * np.cumsum(fr) / SR) * 0.5 + 0.3 * np.sin(2 * np.pi * np.cumsum(fr * 2) / SR)
place(sfx, whir * np.minimum(1, t / 0.2) * 0.35, p0, 1.0, 0.25)
buzz = np.sign(np.sin(2 * np.pi * 120 * t)) * 0.05 * np.minimum(1, t / (p1 - p0)) ** 2; place(sfx, lp_fast(buzz, 2500, 1), p0, 1.0, 0.35)
# волна света: звон лампочек
for i in range(10):
    f = 1800 + i * 140; n = int(0.6 * SR); tt2 = t_axis(n); s = np.sin(2 * np.pi * f * tt2) * np.exp(-tt2 * 8) * 0.12
    place(sfx, s, EV["wave"][0] + i * 0.13, 1.0, -0.6 + i * 0.12)
# капля в ведро
n = int(1.6 * SR); t = t_axis(n)
plink = np.sin(2 * np.pi * 1250 * t * (1 - t * 0.35)) * np.exp(-t * 9) * 0.7 + np.sin(2 * np.pi * 2480 * t) * np.exp(-t * 14) * 0.25
place(sfx, plink, EV["drop"], 0.9)
# удар посоха и карточка правила
def boom(f=48, dur=1.4, k=4.5):
    n = int(dur * SR); t = t_axis(n); return np.sin(2 * np.pi * f * t * (1 - t * 0.25)) * np.exp(-t * k) * 1.2 + lp_fast(noise(n), 700, 1) * np.exp(-t * 18) * 0.9
place(sfx, boom(), EV["thump"], 1.0); place(sfx, dust(1.2), EV["thump"] + 0.03, 0.8)
place(sfx, boom(42, 2.0, 3.0), EV["card"], 1.1); place(sfx, dust(1.5), EV["card"] + 0.05, 1.0)
n = int(0.32 * SR); t = t_axis(n); place(sfx, hp_fast(noise(n), 2000) * (t / 0.32) ** 2 * 0.25, EV["card"] - 0.32, 1.0)  # свист падения
# нырок вниз
d0, d1 = EV["dive"]; n = int((d1 - d0 + 0.4) * SR); t = t_axis(n)
wh = lp_fast(noise(n), 1500, 1) * np.sin(np.pi * np.minimum(1, t / (d1 - d0 + 0.4))) * 0.9; place(sfx, wh, d0, 1.0)
n = int(1.2 * SR); t = t_axis(n)
clangS = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, d in [(410, 3), (630, 4), (1180, 6), (1870, 8)]) * 0.35
place(sfx, clangS, EV["hookhit"], 0.8); place(sfx, clangS, EV["clang"], 1.0)
n = int(0.9 * SR); t = t_axis(n); place(sfx, np.sin(2 * np.pi * 55 * t) * np.exp(-t * 3) * 1.2 + lp_fast(noise(n), 500, 1) * np.exp(-t * 10) * 0.6, EV["sting"], 1.0)
place(sfx, boom(45, 1.6, 3.5), EV["card212"], 0.9); place(sfx, dust(1.2), EV["card212"] + 0.05, 0.8)
place(sfx, boom(60, 0.8, 7), EV["land"], 0.8); place(sfx, dust(1.0), EV["land"], 0.8)
place(sfx, boom(60, 0.8, 7), EV["pit"], 0.7); place(sfx, dust(1.0), EV["pit"], 0.8)
r0, r1 = EV["reveal"]; n = int((r1 - r0) * SR); t = t_axis(n); place(sfx, lp_fast(noise(n), 900, 2) * np.sin(np.pi * t / (r1 - r0)) * 1.2, r0, 1.0)
for k in range(6): place(sfx, lp_fast(noise(int(0.15 * SR)), 1400, 1) * 0.5, r0 + 0.3 + k * 0.35, 0.8, -0.2)
# удары кирки: металл + порода
def pick():
    n = int(0.7 * SR); t = t_axis(n)
    metal = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, d in [(2300, 18), (3410, 24), (5180, 30)]) * 0.18
    rock = lp_fast(noise(n), 2200, 1) * np.exp(-t * 35) * 1.0 + np.sin(2 * np.pi * 90 * t) * np.exp(-t * 40) * 0.8
    return metal + rock
for h in EV["hits"]: place(sfx, pick(), h, 0.95, 0.25); place(sfx, dust(0.9), h + 0.04, 0.7, 0.3)
# шаги прохожего сверху
tt = EV["passer"][0]; i = 0
while tt < EV["passer"][1]:
    n = int(0.2 * SR); t = t_axis(n); st = lp_fast(noise(n), 600, 1) * np.exp(-t * 40) * 0.8
    place(sfx, st, tt, 0.45, -0.7 + 1.4 * (tt - EV["passer"][0]) / (EV["passer"][1] - EV["passer"][0])); tt += 0.46; i += 1
# верёвка: свист падения + шлепок, трение при спуске
n = int(0.5 * SR); t = t_axis(n); place(sfx, hp_fast(noise(n), 800) * np.sin(np.pi * t / 0.5) * 0.45, EV["rope"], 1.0, -0.3)
n = int(0.3 * SR); t = t_axis(n); place(sfx, lp_fast(noise(n), 900, 1) * np.exp(-t * 25) * 1.1, EV["rope"] + 0.45, 1.0, -0.3)
b0, b1 = EV["boots"]; n = int((b1 - b0) * SR); t = t_axis(n)
place(sfx, lp_fast(hp_fast(noise(n), 400), 2500, 1) * 0.25 * np.sin(np.pi * t / (b1 - b0)), b0, 1.0, -0.3)
# финальный удар титра
place(sfx, boom(55, 2.4, 2.2), EV["title"], 0.9)
sfx = np.stack([convolve_fft(sfx[:, c], reverb_ir(2.2, 2.6, 4000)) * 0.35 + sfx[:, c] for c in range(2)], 1)

# ---------------- голос + сведение ----------------
w = wave.open(sys.argv[1]); sr0 = w.getframerate(); ch = w.getnchannels()
v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
if ch > 1: v = v.reshape(-1, ch).mean(1)
v = np.interp(np.arange(int(len(v) * SR / sr0)) / SR, np.arange(len(v)) / sr0, v)
voice = np.zeros(N); voice[:min(N, len(v))] = v[:N]
# дакинг музыки под голос
venv = lp_fast(np.abs(voice), 6, 2); venv = venv / (venv.max() + 1e-9)
duck = 1 - 0.55 * np.clip(venv * 4, 0, 1)
rms = lambda x: np.sqrt(np.mean(x ** 2) + 1e-12)
music *= (rms(voice[voice != 0]) * 0.22 / rms(music)); sfx *= (rms(voice[voice != 0]) * 0.45 / rms(sfx))
mix = music * duck[:, None] + sfx + voice[:, None] * 1.0
# мягкий лимитер
peak = np.max(np.abs(mix)); mix = np.tanh(mix / (peak * 0.9) * 1.2) * 0.89
# фейды
fi = int(0.05 * SR); mix[:fi] *= np.linspace(0, 1, fi)[:, None]; fo = int(1.2 * SR); mix[-fo:] *= np.linspace(1, 0, fo)[:, None]
out = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
with wave.open(sys.argv[2], "wb") as o: o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes(out.tobytes())
for name, x in [("music", music), ("sfx", sfx)]:
    with wave.open(sys.argv[2].replace(".wav", f"_{name}.wav"), "wb") as o:
        o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((np.clip(x / (np.max(np.abs(x)) + 1e-9) * 0.8, -1, 1) * 32767).astype(np.int16).tobytes())
print("ok", out.shape)
