"""Звук части 3 «Вверх»: синтез музыки и эффектов по таймлайну + сведение с голосом.
Запуск: python3 -I make_audio4.py <voice_ep3.wav> <out.wav>
Времена событий совпадают с src/vverh/v3/v4/timeline4.ts (EV4)."""
import sys, wave
import numpy as np

SR = 48000
DUR = 98.0
N = int(SR * DUR)
rng = np.random.default_rng(13)
def convolve_fft(x, h):
    n = len(x) + len(h) - 1; m = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(h, m), m)[:len(x)]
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
    for _ in range(passes): y = convolve_fft(y, k)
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


NOTE = lambda m: 440 * 2 ** ((m - 69) / 12)
n_ = {k: NOTE(m) for k, m in dict(D2=38, F2=41, A2=45, C3=48, D3=50, E3=52, F3=53, Fs3=54, G3=55, A3=57, Bb3=58, C4=60, D4=62, E4=64, F4=65, Fs4=66, G4=67, A4=69, Bb4=70, C5=72, D5=74, E5=76, F5=77, Fs5=78, A5=81).items()}
globals().update(n_)
def noise(n): return rng.standard_normal(n)
def seg(t0, t1): return int(t0 * SR), int(t1 * SR)
def boom(f=48, dur=1.4, k=4.5):
    n = int(dur * SR); t = t_axis(n); return np.sin(2 * np.pi * f * t * (1 - t * 0.25)) * np.exp(-t * k) * 1.2 + lp_fast(noise(n), 700, 1) * np.exp(-t * 18) * 0.9
def dust(dur=1.6):
    n = int(dur * SR); t = t_axis(n); s = hp_fast(noise(n), 3000) * (rng.random(n) < 0.02) * 3
    return lp_fast(s, 6000, 1) * np.exp(-t * 2) * 0.4
def whoosh(dur, rise=True, fc=1800):
    n = int(dur * SR); t = t_axis(n); e = (t / dur) ** 2 if rise else np.exp(-t * 4)
    return lp_fast(hp_fast(noise(n), 300), fc, 1) * e * 0.8
def kick():
    n = int(0.5 * SR); t = t_axis(n); return np.sin(2 * np.pi * 55 * t * (1 + np.exp(-t * 30) * 1.5)) * np.exp(-t * 7) * 1.1
def snare():
    n = int(0.3 * SR); t = t_axis(n); return hp_fast(noise(n), 900) * np.exp(-t * 18) * 0.45 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 25) * 0.4
def chime(f, d=0.8):
    n = int(d * SR); t = t_axis(n); return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.76 * t)) * np.exp(-t * 6) * 0.14
def brass(freqs, dur, a=0.6, r=1.5, bright=700):
    n = int(dur * SR); t = t_axis(n); s = np.zeros(n)
    for f in freqs:
        ph = np.cumsum(f * (1 + 0.004 * np.sin(2 * np.pi * 5 * t))) / SR
        s += np.tanh(np.sin(2 * np.pi * ph) * 3) + 0.5 * np.tanh(np.sin(2 * np.pi * ph * 2.003) * 2)
    return lp_fast(s, bright, 2) / len(freqs) * env_adsr(n, a, 0.4, 0, r, 0.9) * 0.6

music = np.zeros((N, 2)); sfx = np.zeros((N, 2)); amb = np.zeros((N, 2))
def cut(buf, t0, t1, fade=0.25):
    a, b = seg(t0, t1); f = int(fade * SR)
    buf[a:a + f] *= np.linspace(1, 0, f)[:, None]; buf[a + f:b] = 0
    if b + f < len(buf): buf[b:b + f] *= np.linspace(0, 1, f)[:, None]


def whistle(dur, f0=2200, f1=500):
    n = int(dur * SR); t = t_axis(n); f = f0 * (f1 / f0) ** (t / dur)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.3 + lp_fast(hp_fast(noise(n), 1500), 5000, 1) * 0.4) * (t / dur) ** 1.5
def clang(f=300, d=1.4):
    n = int(d * SR); t = t_axis(n); return sum(np.sin(2 * np.pi * f * m * t) * np.exp(-t * (3 + m * 2)) for m in (1, 1.51, 2.73, 4.1)) * 0.35 + lp_fast(noise(n), 3000, 1) * np.exp(-t * 30) * 0.6
def hiss(dur):
    n = int(dur * SR); t = t_axis(n); return hp_fast(noise(n), 2500) * np.sin(np.pi * t / dur) * 0.4
def spinup(dur, f0=60, f1=900, amp=0.4):
    n = int(dur * SR); t = t_axis(n); f = f0 + (f1 - f0) * (t / dur) ** 1.5
    return (np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * 3) * 0.5 + np.sin(2 * np.pi * np.cumsum(f * 2.01) / SR) * 0.3) * np.minimum(1, t / 0.1) * amp
def powerdown(dur, f0=700, f1=40):
    n = int(dur * SR); t = t_axis(n); f = f0 * (f1 / f0) ** (t / dur); return np.sin(2 * np.pi * np.cumsum(f) / SR) * (1 - t / dur) * 0.4
def heart(): n = int(0.6 * SR); t = t_axis(n); return np.sin(2 * np.pi * 48 * t) * np.exp(-t * 14) * 1.0 + np.sin(2 * np.pi * 44 * np.maximum(0, t - 0.18)) * np.exp(-np.maximum(0, t - 0.18) * 14) * 0.7 * (t > 0.18)
def cricket():
    n = int(0.35 * SR); t = t_axis(n); return np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 30 * t) > 0) * np.sin(np.pi * t / 0.35) * 0.06
Ab2, Eb3, Bb2, G2 = NOTE(44), NOTE(51), NOTE(46), NOTE(43)

# ---------- ХУК 0–3: ветер, одна нота, обрыв ----------
place(music, pad([D3, A3], 2.9, a=0.6, r=0.3, bright=700), 0.0, 0.5)
place(music, piano(D4, 3.0, 0.45), 0.25, 0.7)
# ---------- ВРАН 3–9.1: зловещий дрон, медь, глаз Палача ----------
place(music, pad([D2, Ab2], 6.1, a=0.8, r=0.6, bright=260), 3.0, 1.3)
place(music, brass([D2, Ab2, D3], 4.0, a=1.2, r=1.2, bright=380), 5.0, 1.1)
place(sfx, whoosh(0.8, True, 3000), 7.1, 0.8); place(sfx, boom(40, 1.8, 2.6), 7.9, 1.0)
n = int(1.2 * SR); t = t_axis(n); place(sfx, np.sin(2 * np.pi * np.cumsum(80 + 400 * (t / 1.2)) / SR) * np.exp(-t * 1.5) * 0.4, 7.9, 0.8)
# ---------- НОЧЬ 9.1–20.4: сверчки, тёплое пианино ----------
for k in range(60): place(amb, cricket(), 9.2 + rng.uniform(0, 19.5), rng.uniform(0.4, 1.0), rng.uniform(-0.9, 0.9))
place(music, pad([F3, A3, C4], 11.3, a=1.5, r=1.5, bright=1100), 9.2, 0.5)
for k, (f, v) in enumerate([(C5, .5), (A4, .45), (F4, .45), (G4, .4), (A4, .5), (F4, .45), (E4, .4), (F4, .5), (A4, .45), (C5, .5), (D5, .55)]): place(music, piano(f, 2.8, v), 9.6 + k * 1.0, 0.6, 0.2)
# ---------- КЛЮЧ 20.4–29 ----------
place(music, pad([Bb3, D4, F4], 8.6, a=1.0, r=1.0, bright=1600), 20.4, 0.55)
for (tt, f, v) in [(21.7, F4, .5), (23.0, A4, .5), (24.4, C5, .5), (25.6, D5, .55), (26.7, F5, .6), (27.6, A4, .5)]: place(music, piano(f, 2.6, v), tt, 0.7, 0.2)
place(sfx, chime(2600, 1.2), 23.8, 0.9); place(sfx, chime(3900, 1.0), 23.9, 0.6)
place(music, pad([F3, C4, F4, A4], 2.6, a=2.2, r=0.3, bright=2600), 26.4, 0.6)
# ---------- УТРО 29–35.2: капсулы, Жнецы, Шило ----------
place(music, pad([D2, A2], 6.2, a=0.4, r=0.5, bright=300), 29.0, 1.1)
for i, tt in enumerate([29.2, 29.7, 30.3]):
    place(sfx, whistle(1.15), tt, 0.9, -0.5 + i * 0.5); place(sfx, boom(38, 2.0, 2.4), tt + 1.15, 1.2, -0.5 + i * 0.5); place(sfx, dust(1.6), tt + 1.17, 1.0)
    place(sfx, clang(180, 1.0), tt + 1.3, 0.4, -0.5 + i * 0.5); place(sfx, spinup(0.9, 40, 300, 0.25), tt + 1.6, 0.6, -0.5 + i * 0.5)
for k in range(6): place(music, kick(), 30.0 + k * 0.5, 0.45)
place(sfx, clang(900, 0.6), 32.5, 0.7); place(sfx, spinup(1.4, 50, 700, 0.45), 32.9, 1.0); place(sfx, chime(1800, 1.2), 33.0, 0.9); place(sfx, chime(2700, 1.0), 33.05, 0.7)
place(music, pad([D3, A3, D4], 2.2, a=0.2, r=0.8, bright=2200), 33.0, 0.6)
for k in range(5): place(sfx, boom(110, 0.25, 16), 33.7 + k * 0.29, 0.25, 0.3)
# ---------- КУВАЛДА 35.2–40.4 ----------
tt, per = 35.2, 0.42
while tt < 40.3: place(music, kick(), tt, 0.7); place(music, snare(), tt + per / 2, 0.4); tt += per
place(sfx, clang(240, 1.0), 35.35, 0.6); place(sfx, clang(160, 1.6), 35.9, 1.0); place(sfx, boom(55, 1.2, 4), 35.9, 1.0); place(sfx, dust(1.2), 36.3, 0.9)
place(sfx, whoosh(0.6, True, 2500), 36.5, 0.7); place(sfx, clang(420, 0.6), 37.25, 0.6)
place(sfx, hiss(0.7), 37.6, 0.9)
place(sfx, spinup(0.6, 80, 500, 0.4), 38.2, 0.9); place(music, brass([D3, A3, Fs4], 2.0, a=0.05, r=1.0, bright=1400), 38.3, 0.9)
# ---------- УДАР ПАЛАЧА 40.4–43 ----------
place(sfx, whistle(0.35, 900, 200), 40.4, 0.6); place(sfx, boom(30, 2.6, 2.0), 40.75, 1.4); place(sfx, dust(2.0), 40.78, 1.2)
place(sfx, whoosh(0.4, True, 4000), 40.95, 1.0); place(sfx, clang(520, 1.8), 41.35, 1.2); place(sfx, boom(45, 1.6, 3), 41.35, 1.2)
n = int(1.0 * SR); t = t_axis(n); place(sfx, np.sin(2 * np.pi * np.cumsum(2600 - 1800 * t) / SR) * np.exp(-t * 3) * 0.2, 41.37, 0.8)
place(music, brass([D2, Ab2], 1.6, a=0.02, r=1.2, bright=600), 41.35, 1.0)
cut(music, 41.5, 43.0, 0.3)
# ---------- «Я НЕ МОГУ» 43–48.5 ----------
place(music, pad([D3, F3], 5.5, a=0.8, r=0.6, bright=500), 43.0, 0.5)
for k in range(9): place(sfx, heart(), 43.2 + k * 0.62, 0.6)
place(sfx, powerdown(2.5), 44.0, 0.8)
for (tt, f) in [(43.6, A3), (45.1, F3), (46.6, D3)]: place(music, piano(f, 3.0, 0.4), tt, 0.6)
n = int(2.4 * SR); t = t_axis(n); place(sfx, lp_fast(noise(n), 400, 1) * np.sin(np.pi * t / 2.4) * 0.6 + np.sin(2 * np.pi * (90 + 20 * t) * t) * 0.1, 46.0, 0.7)
# ---------- РЕЧЬ ГРОМА 48.5–62.3 ----------
place(music, pad([D2, A2, D3], 6.4, a=0.3, r=0.6, bright=420), 48.5, 0.8)
for k in range(12): place(music, kick(), 48.6 + k * 0.52, 0.35 + k * 0.03)
place(sfx, clang(700, 0.4), 49.2, 0.3); place(sfx, clang(900, 0.3), 52.7, 0.3)
place(music, pad([F3, A3, C4, F4], 7.4, a=1.5, r=0.3, bright=1800), 55.0, 0.65)
for (tt, f, v) in [(55.4, C5, .5), (56.6, A4, .45), (57.6, F4, .45), (58.8, A4, .5), (59.8, C5, .55), (60.8, F5, .65)]: place(music, piano(f, 2.4, v), tt, 0.7, 0.2)
place(sfx, clang(1200, 0.5), EV_TURN := 61.9, 0.9)
place(sfx, whoosh(1.6, True, 6000), 60.7, 1.0)
# ---------- ТАРАН 62.3–68.5 ----------
place(sfx, boom(36, 2.0, 2.2), 62.3, 1.1)
place(sfx, whoosh(0.8, True, 3000), 62.5, 0.9); place(sfx, clang(200, 2.0), 63.35, 1.3); place(sfx, boom(50, 1.2, 4), 63.35, 1.1); place(sfx, hiss(1.2), 63.4, 1.2)
place(sfx, spinup(2.3, 60, 1400, 0.5), 63.7, 1.1)
place(music, brass([D3, A3, D4, Fs4], 4.2, a=0.1, r=1.4, bright=2400), 62.4, 1.0)
place(music, pad([D3, Fs3, A3, D4], 6.0, a=0.2, r=1.0, bright=3000), 62.4, 0.8)
tt, per = 62.4, 0.36
while tt < 65.9: place(music, kick(), tt, 0.9); place(music, snare(), tt + per / 2, 0.6); per = max(0.18, per * 0.96); tt += per
for k, f in enumerate([D5, Fs5, A5, Fs5, E5, D5, A4, D5]): place(music, piano(f, 1.4, 0.6), 62.5 + k * 0.42, 0.6, 0.25)
place(sfx, whoosh(1.6, True, 4500), 64.3, 1.0)
place(sfx, clang(380, 1.6), 65.95, 1.2); place(sfx, boom(40, 1.6, 3), 65.95, 1.1)
place(sfx, boom(26, 3.6, 1.3), 66.25, 1.5); place(sfx, dust(3.0), 66.3, 1.4)
for k in range(30): place(sfx, boom(rng.uniform(80, 160), 0.25, 18), 66.6 + rng.uniform(0, 2.0), rng.uniform(0.1, 0.3), rng.uniform(-0.8, 0.8))
place(music, brass([D3, A3, Fs4, A4], 3.0, a=0.05, r=1.6, bright=2000), 66.25, 0.9)
a, b = seg(66.8, 68.5); n = b - a; t = t_axis(n); rum = lp_fast(noise(n), 120, 2) * 5 * np.sin(np.pi * t / (n / SR)); sfx[a:b, 0] += rum; sfx[a:b, 1] += rum
# ---------- ПРОЩАНИЕ 68.5–83.4 ----------
place(music, pad([D3, F3, A3], 14.5, a=2.0, r=1.0, bright=900), 68.6, 0.55)
for (tt, f, v) in [(69.0, A4, .45), (70.6, F4, .4), (72.0, D4, .4), (73.6, E4, .4), (75.2, F4, .45), (76.8, A4, .45), (78.4, C5, .5), (80.0, A4, .45), (81.4, F4, .4)]: place(music, piano(f, 3.0, v), tt, 0.7, 0.15)
for k in range(12): place(sfx, chime(rng.uniform(2500, 4000), 0.2) * 0.5, 68.6 + rng.uniform(0, 4.2), 0.5, rng.uniform(-0.6, 0.6))
for k in range(5): n = int(0.18 * SR); t = t_axis(n); place(sfx, lp_fast(noise(n), 700, 1) * np.exp(-t * 30) * 0.6, 73.0 + k * 0.27, 0.6, 0.5 - k * 0.15)
cut(music, 82.95, 98.0, 0.6)
place(music, piano(D4, 4.0, 0.5), 83.0, 0.7)
n = int(0.3 * SR); t = t_axis(n); place(sfx, lp_fast(noise(n), 500, 1) * np.exp(-t * 20) * 0.5, 83.45, 0.8)
# ---------- ФИНАЛ 87.6–98 ----------
place(music, pad([D3, A3, D4], 4.4, a=1.8, r=0.6, bright=1200), 87.6, 0.6)
for (tt, f, v) in [(88.4, A4, .5), (89.6, D5, .55), (90.6, E5, .55), (91.3, F5, .6)]: place(music, piano(f, 2.6, v), tt, 0.7, 0.2)
place(music, brass([D2, Ab2, D3], 6.0, a=0.6, r=2.0, bright=420), 91.3, 1.3)
place(music, pad([D2, Ab2], 6.6, a=0.6, r=1.5, bright=260), 91.4, 1.0)
place(sfx, boom(44, 3.0, 1.8), EV4_TITLE := 94.6, 1.1); place(music, piano(D3, 3.0, 0.6), 94.6, 0.8); place(music, piano(A3, 3.0, 0.5), 94.6, 0.8)

# ---------- атмосфера: ветер на поверхности, ночью тише ----------
a, b = seg(0, 98.0); n = b - a; t = t_axis(n)
wnd = lp_fast(hp_fast(noise(n), 120), 900, 1) * (0.55 + 0.3 * np.sin(2 * np.pi * 0.09 * t)) * 0.7
wnd *= np.where((t > 9.1) & (t < 29.0), 0.5, 1.0) * np.where((t > 43.0) & (t < 48.5), 0.4, 1.0) * np.where((t > 48.5) & (t < 62.3), 0.3, 1.0)
wnd *= np.where((t > 83.4) & (t < 87.6), 1.6, 1.0)
amb[a:b, 0] += wnd; amb[a:b, 1] += np.roll(wnd, 4000)
cut(music, 2.75, 3.0, 0.1); cut(sfx, 2.75, 3.0, 0.1)
music = np.stack([convolve_fft(music[:, c], reverb_ir(3.0, 2.2, 3200)) * 0.55 + music[:, c] * 0.6 for c in range(2)], 1)
sfx = np.stack([convolve_fft(sfx[:, c], reverb_ir(2.0, 2.8, 4000)) * 0.3 + sfx[:, c] for c in range(2)], 1)

# ---------- голос + сведение ----------
w = wave.open(sys.argv[1]); sr0 = w.getframerate(); ch = w.getnchannels()
v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
if ch > 1: v = v.reshape(-1, ch).mean(1)
v = np.interp(np.arange(int(len(v) * SR / sr0)) / SR, np.arange(len(v)) / sr0, v)
voice = np.zeros(N); voice[:min(N, len(v))] = v[:N]
venv = lp_fast(np.abs(voice), 6, 2); venv = venv / (venv.max() + 1e-9)
duck = 1 - 0.55 * np.clip(venv * 4, 0, 1)
rms = lambda x: np.sqrt(np.mean(x ** 2) + 1e-12)
vr = rms(voice[np.abs(voice) > 1e-4])
music *= vr * 0.24 / rms(music); sfx *= vr * 0.42 / rms(sfx); amb *= vr * 0.10 / rms(amb)
mix = music * duck[:, None] + sfx * (0.6 + 0.4 * duck[:, None]) + amb + voice[:, None]
peak = np.max(np.abs(mix)); mix = np.tanh(mix / (peak * 0.9) * 1.2) * 0.89
fi = int(0.03 * SR); mix[:fi] *= np.linspace(0, 1, fi)[:, None]; fo = int(1.0 * SR); mix[-fo:] *= np.linspace(1, 0, fo)[:, None]
out = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
with wave.open(sys.argv[2], "wb") as o: o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes(out.tobytes())
print("ok", out.shape)
