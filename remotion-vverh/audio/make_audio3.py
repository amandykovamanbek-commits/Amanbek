"""Звук части 2 «Вверх»: синтез музыки и эффектов по таймлайну + сведение с голосом.
Запуск: python3 -I make_audio3.py <voice_ep2.wav> <out.wav>
Времена событий совпадают с src/vverh/v3/timeline3.ts (EV3)."""
import sys, wave
import numpy as np

SR = 48000
DUR = 89.87
N = int(SR * DUR)
rng = np.random.default_rng(11)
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

# ---------- ХУК 0–6.9: тёмный гул, свет растёт, вспышка ----------
place(music, pad([D2, A2, F3], 6.4, a=0.4, r=0.4, bright=320), 0.0, 1.1)
place(music, pad([A4, D5, E5], 5.6, a=4.0, r=0.4, bright=4000), 0.8, 0.45, 0.2)
place(sfx, whoosh(1.4, True, 4000), 4.85, 0.9); place(sfx, boom(40, 1.6, 3.0), 6.2, 1.0)
n = int(1.2 * SR); t = t_axis(n); place(sfx, hp_fast(noise(n), 2500) * np.exp(-t * 3) * 0.5, 6.2, 1.0)
for tt in (0.3, 1.7, 3.1, 4.4): place(sfx, dust(1.6), tt, 0.7, rng.uniform(-0.4, 0.4))
# ---------- НАШЁЛ 6.9–13.9: тёплая тема ----------
place(music, pad([F3, A3, C4], 7.3, a=0.8, r=1.6, bright=1500), 6.95, 0.7)
for k, (f, v) in enumerate([(C5, .7), (A4, .6), (F4, .6), (G4, .5), (A4, .6), (C5, .6), (D5, .7), (C5, .5)]): place(music, piano(f, 2.6, v), 7.1 + k * 0.85, 0.7, 0.2)
# ---------- ТОЛЧОК 13.9–21.9 ----------
a, b = seg(14.2, 21.6); n = b - a; t = t_axis(n)
rum = lp_fast(noise(n), 90, 2) * 6; env = np.clip((t - 0.6) / 0.3, 0, 1) * (0.25 + 0.75 * np.exp(-np.maximum(0, t - 0.8) * 0.15)) + np.clip(t / 0.6, 0, 1) * 0.12
rum *= env * (1 + 0.4 * np.sin(2 * np.pi * 3.1 * t)) * np.minimum(1, (t[::-1]) / 0.6)
sfx[a:b, 0] += rum; sfx[a:b, 1] += np.roll(rum, 900)
place(sfx, boom(36, 2.4, 2.2), 15.0, 1.2); place(sfx, dust(2.0), 15.05, 1.0)
for i, tt in enumerate([15.3, 16.1, 17.0, 18.6, 19.9]):
    place(sfx, whoosh(0.9, True, 2500), tt + 0.5, 0.5, -0.5 + i * 0.25); place(sfx, boom(70, 0.7, 8), tt + 1.45, 0.8, -0.5 + i * 0.25); place(sfx, dust(1.0), tt + 1.47, 0.7)
for k in range(14): place(sfx, chime(rng.uniform(2200, 3400), 0.4), 15.1 + k * 0.42 + rng.uniform(0, 0.15), 0.6, rng.uniform(-0.8, 0.8))
a, b = seg(15.3, 20.4); n = b - a; t = t_axis(n)
crowd = lp_fast(hp_fast(noise(n), 350), 1400, 1) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 1.3 * t))) * np.minimum(1, t / 0.4) * np.minimum(1, t[::-1] / 0.8)
sfx[a:b, 0] += crowd * 0.4; sfx[a:b, 1] += np.roll(crowd, 2400) * 0.4
for k in range(13): place(music, kick(), 15.0 + k * 0.5, 0.55)
place(music, pad([D2, F2], 5.0, a=0.3, r=0.6, bright=260), 15.0, 1.0)
place(sfx, boom(55, 1.0, 5), 18.05, 0.8)
place(music, pad([D3, A3, D4, F4], 2.4, a=0.08, r=1.2, bright=2200), 20.0, 0.8); place(sfx, boom(50, 1.4, 4), 20.0, 0.7)
# ---------- КАБИНА: мотор кашляет 21.9–27.65 ----------
place(music, pad([D3, F3], 5.6, a=1.0, r=1.0, bright=500), 22.0, 0.45)
def cough():
    n = int(0.9 * SR); t = t_axis(n); ch = (np.sin(2 * np.pi * 14 * t) > 0.2) * np.exp(-t * 3)
    return lp_fast(noise(n), 400, 2) * ch * 4 + np.sin(2 * np.pi * 42 * t) * ch * 0.6
for tt in (23.0, 24.4, 25.9): place(sfx, cough(), tt - 0.15, 1.0); place(sfx, chime(1500, 0.3), tt + 0.1, 0.6)
n = int(1.4 * SR); t = t_axis(n); place(sfx, np.sin(2 * np.pi * np.cumsum(160 * np.exp(-t * 1.5) + 30) / SR) * np.exp(-t * 1.6) * 0.5, 26.4, 0.9)
# ---------- ГРОМ ПРОСИТ 27.65–33.4 ----------
place(music, pad([D3, A3, C4], 4.2, a=1.2, r=1.0, bright=900), 27.7, 0.5)
for k, f in enumerate([A3, C4, D4, C4]): place(music, piano(f, 2.4, 0.45), 28.1 + k * 0.95, 0.6, -0.2)
# ---------- ЛЁВА ГОВОРИТ 33.4–39.25, тишина 39.25–40.15 ----------
for (tt, f, v) in [(33.7, D4, .4), (35.4, F4, .4), (37.0, A4, .5), (37.9, C5, .55)]: place(music, piano(f, 3.0, v), tt, 0.7, 0.15)
place(music, pad([F3, A3, D4], 5.6, a=3.0, r=0.3, bright=1200), 33.6, 0.4)
# ---------- ЗИНА и ВСЕ КРУТЯТ 40.15–46.6 ----------
def squeak(f=900):
    n = int(0.18 * SR); t = t_axis(n); return np.sin(2 * np.pi * (f + 300 * np.sin(2 * np.pi * 9 * t)) * t) * np.sin(np.pi * t / 0.18) * 0.25
tt, per = 40.6, 0.45
while tt < 46.3: place(sfx, squeak(rng.uniform(800, 1100)), tt, 0.4 if tt < 42.3 else 0.3, rng.uniform(-0.6, 0.6)); per = max(0.12, per * 0.93); tt += per
a, b = seg(40.6, 46.5); n = b - a; t = t_axis(n); fr = 70 + 330 * np.clip(t / 3.0, 0, 1) ** 1.3
whir = (np.sin(2 * np.pi * np.cumsum(fr) / SR) * 0.5 + 0.3 * np.sin(2 * np.pi * np.cumsum(fr * 2) / SR)) * np.minimum(1, t / 0.3) * np.minimum(1, t[::-1] / 0.4) * 0.35
sfx[a:b, 0] += whir; sfx[a:b, 1] += np.roll(whir, 600)
for i in range(12): place(sfx, chime(1700 + i * 130, 0.7), 42.4 + i * 0.11, 0.9, -0.7 + i * 0.12)
place(music, pad([F3, A3, C4, F4], 4.6, a=0.6, r=1.4, bright=2400), 42.3, 0.8)
for k, f in enumerate([F4, A4, C5, A4, C5, F5, E5, C5]): place(music, piano(f, 1.6, 0.55), 42.35 + k * 0.42, 0.65, 0.25)
for k in range(8): place(music, kick(), 42.35 + k * 0.42, 0.35)
# ---------- КАБИНА: «Я не смогу» → «Бойся. Но копай» 46.6–58.4 ----------
place(music, pad([D3, F3, A3], 7.4, a=1.0, r=1.2, bright=800), 46.7, 0.55)
for (tt, f, v) in [(46.9, A3, .4), (48.5, F4, .45), (50.0, A4, .5), (51.1, C5, .5), (52.6, A4, .45)]: place(music, piano(f, 3.0, v), tt, 0.7, -0.1)
place(music, pad([Bb3, D4, F4], 3.8, a=2.5, r=0.2, bright=1600), 54.1, 0.6)
for k in range(8): place(music, kick(), 54.2 + k * 0.45 + (0.15 if k > 5 else 0), 0.25 + k * 0.05)
place(sfx, boom(90, 0.4, 14), 57.75, 0.9)
n = int(0.25 * SR); t = t_axis(n); place(sfx, np.sin(2 * np.pi * 300 * t) * np.exp(-t * 25) * 0.5, 57.75, 0.8)
# ---------- ПОДЪЁМ 57.9–64.4: рёв мотора, бур, ритм ----------
a, b = seg(57.9, 64.2); n = b - a; t = t_axis(n); fr = 38 + 22 * np.clip(t / 0.8, 0, 1) + 10 * t / 6.3
eng = np.tanh(np.sin(2 * np.pi * np.cumsum(fr) / SR) * 4) * 0.5 + lp_fast(noise(n), 300, 1) * 0.8
grind = lp_fast(hp_fast(noise(n), 700), 3500, 1) * (0.6 + 0.4 * np.abs(np.sin(2 * np.pi * 9 * t))) * np.clip((t - 0.5) / 0.6, 0, 1) * 0.7
eng = (eng + grind) * np.minimum(1, t / 0.15) * (0.8 + 0.4 * t / 6.3)
sfx[a:b, 0] += eng; sfx[a:b, 1] += np.roll(eng, 700)
for k in range(10): place(sfx, boom(70 + rng.uniform(-10, 10), 0.6, 9), 58.5 + k * 0.55 + rng.uniform(0, 0.2), 0.5, rng.uniform(-0.6, 0.6))
place(music, brass([D3, A3], 6.3, a=0.3, r=0.5, bright=900), 58.0, 0.7)
tt, per = 58.4, 0.5
while tt < 64.1:
    place(music, kick(), tt, 0.8); place(music, snare(), tt + per / 2, 0.5); per = max(0.2, per * 0.97); tt += per
place(music, pad([D3, A3, D4, Fs4], 3.0, a=2.6, r=0.1, bright=3500), 61.3, 0.7)
place(sfx, whoosh(2.0, True, 5000), 62.2, 1.0)
# ---------- ПРОРЫВ 64.4–75.5 ----------
place(sfx, boom(34, 3.0, 1.8), 64.6, 1.4); place(sfx, dust(2.5), 64.62, 1.3)
for k in range(30): place(sfx, boom(rng.uniform(90, 160), 0.25, 18), 65.0 + rng.uniform(0, 2.0), rng.uniform(0.15, 0.35), rng.uniform(-0.8, 0.8))
place(music, pad([D3, Fs3, A3, D4], 11.0, a=0.4, r=1.0, bright=2600), 64.6, 0.9)
place(music, brass([D3, A3, Fs4], 3.0, a=0.15, r=1.5, bright=1600), 64.6, 0.8)
for k, f in enumerate([A4, D5, Fs5, E5, D5, A4, Fs4, A4, D5, E5, Fs5, A5, Fs5, E5, D5, D5]): place(music, piano(f, 2.0, 0.6), 65.3 + k * 0.62, 0.7, 0.2)
def bird():
    n = int(0.22 * SR); t = t_axis(n); f = 3200 + 1500 * np.sin(2 * np.pi * 14 * t); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / 0.22) * 0.12
for k in range(26): place(amb, bird(), 65.5 + rng.uniform(0, 10), rng.uniform(0.5, 1.0), rng.uniform(-0.8, 0.8))
# ---------- ТЕНЬ 75.5–89.87 ----------
cut(music, 75.55, 76.4, 0.25)
a, b = seg(75.5, 89.87); n = b - a; t = t_axis(n)
sub = (np.sin(2 * np.pi * 36 * t) + 0.5 * np.sin(2 * np.pi * 54.3 * t)) * np.clip(t / 3, 0, 1) * 0.55
music[a:b, 0] += sub; music[a:b, 1] += sub
for k in range(10): place(sfx, whoosh(0.4, False, 2500), 75.8 + k * 0.08, 0.3, rng.uniform(-0.9, 0.9))  # стая взлетает
for (tt, f, v) in [(76.7, D4, .5), (78.0, A3, .45), (79.4, F3, .45), (80.6, E3, .45)]: place(music, piano(f, 3.2, v), tt, 0.8, -0.1)
place(music, brass([D2, A2, D3], 5.0, a=1.2, r=2.0, bright=420), 81.6, 1.4)
place(music, brass([C3, G3], 3.6, a=0.8, r=1.5, bright=380), 84.2, 1.0)
a, b = seg(84.4, 89.0); n = b - a; t = t_axis(n)
beam = (np.sin(2 * np.pi * 2350 * t) * 0.5 + np.sin(2 * np.pi * 2380 * t) * 0.5) * np.clip(t / 0.8, 0, 1) * np.minimum(1, t[::-1] / 1.0) * 0.08
sfx[a:b, 0] += beam; sfx[a:b, 1] += beam
place(sfx, boom(44, 3.0, 1.8), 86.6, 1.1); place(music, piano(D3, 3.0, 0.6), 86.6, 0.8); place(music, piano(A3, 3.0, 0.5), 86.6, 0.8)

# ---------- атмосфера: подземный гул до прорыва, ветер наверху ----------
a, b = seg(0, 64.5); n = b - a; t = t_axis(n)
cave = lp_fast(noise(n), 220, 2) * (0.6 + 0.2 * np.sin(2 * np.pi * 0.07 * t)) * 0.7
amb[a:b, 0] += cave; amb[a:b, 1] += np.roll(cave, 3000)
for i in range(16):
    tt = rng.uniform(0.5, 57); n2 = int(0.25 * SR); t2 = t_axis(n2); f = rng.uniform(1000, 1900)
    place(amb, np.sin(2 * np.pi * f * t2 * (1 - t2 * 1.6)) * np.exp(-t2 * 28) * 0.3, tt, rng.uniform(0.3, 0.6), rng.uniform(-0.8, 0.8))
a, b = seg(64.5, 89.87); n = b - a; t = t_axis(n)
wnd = lp_fast(hp_fast(noise(n), 120), 900, 1) * (0.55 + 0.35 * np.sin(2 * np.pi * 0.11 * t) + 0.3 * np.clip((t - 11) / 3, 0, 1)) * np.minimum(1, t / 0.5) * 0.8
amb[a:b, 0] += wnd; amb[a:b, 1] += np.roll(wnd, 4000)
cut(music, 39.25, 40.15, 0.2); cut(music, 32.1, 33.45, 0.4)

music = np.stack([convolve_fft(music[:, c], reverb_ir(3.0, 2.2, 3200)) * 0.55 + music[:, c] * 0.6 for c in range(2)], 1)
sfx = np.stack([convolve_fft(sfx[:, c], reverb_ir(2.0, 2.8, 4000)) * 0.3 + sfx[:, c] for c in range(2)], 1)
cut(music, 39.3, 40.15, 0.12)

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
