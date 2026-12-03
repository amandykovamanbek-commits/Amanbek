"""Звук части 5 «Вверх»: синтез музыки и эффектов по таймлайну + сведение с голосом.
Запуск: python3 -I make_audio6.py <voice_ep5.wav> <out.wav>
Времена событий совпадают с src/vverh/v3/v6/timeline6.ts (EV6)."""
import sys, wave
import numpy as np

SR = 48000
DUR = 123.5
N = int(SR * DUR)
rng = np.random.default_rng(19)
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


def bells(t0, notes, step=0.35, v=0.5, pan=0.3):
    for k, f in enumerate(notes): place(music, chime(f, 1.6) * 3 * v, t0 + k * step, 0.8, pan)
def echo(sig, d=0.28, n=4, k=0.5):
    out = np.zeros(len(sig) + int(d * SR * n)); 
    for i in range(n + 1): j = int(d * SR * i); out[j:j + len(sig)] += sig * (k ** i)
    return out


THUNDER = [0.35, 2.2, 4.6, 66.9, 69.4, 71.8, 75.2, 82.5, 86.6, 91.0, 95.6, 98.2, 101.0, 105.6, 109.0]
def thunder(d=3.5, k=1.0):
    n = int(d * SR); t = t_axis(n); crack = hp_fast(noise(n), 1500) * np.exp(-t * 14) * 0.8
    roll = lp_fast(noise(n), 160, 2) * 9 * (np.exp(-t * 1.2) * (0.6 + 0.4 * np.sin(2 * np.pi * 1.7 * t) ** 2)) * np.minimum(1, t / 0.05)
    return (crack + roll) * k
def beep(f=1900, d=0.09):
    n = int(d * SR); t = t_axis(n); return np.sin(2 * np.pi * f * t) * np.sin(np.pi * t / d) * 0.35
def steps(t0, t1, per=0.42, k=0.5, f=650, pan=0.0):
    tt = t0
    while tt < t1: n = int(0.16 * SR); t = t_axis(n); place(sfx, lp_fast(noise(n), f, 1) * np.exp(-t * 32) * k, tt, 1.0, pan); tt += per * rng.uniform(0.9, 1.1)
def bird():
    n = int(0.22 * SR); t = t_axis(n); f = 3200 + 1500 * np.sin(2 * np.pi * 14 * t); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / 0.22) * 0.12
def rain_bed(t0, t1, k=1.0):
    a, b = seg(t0, t1); n = b - a; t = t_axis(n); r = hp_fast(noise(n), 1800) * 0.35 + lp_fast(noise(n), 700, 1) * 0.25
    r *= np.minimum(1, t / 0.4) * np.minimum(1, t[::-1] / 0.4) * k
    amb[a:b, 0] += r; amb[a:b, 1] += np.roll(r, 1700)
def hum(t0, t1, f=48, k=0.5):
    a, b = seg(t0, t1); n = b - a; t = t_axis(n); h = (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 1.5 * t) + 0.3 * np.sin(2 * np.pi * f * 2.02 * t)) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.6 * t)) * k
    h *= np.minimum(1, t / 1.0) * np.minimum(1, t[::-1] / 0.6); music[a:b, 0] += h; music[a:b, 1] += h

# ---------- ХУК 0–6.9: гроза, ковчег ----------
rain_bed(0, 6.9); place(music, pad([D2, Ab2], 6.8, a=1.5, r=0.3, bright=260), 0.0, 1.1); hum(1.0, 6.9, 41, 0.35)
place(music, brass([D2, Ab2, D3], 4.5, a=1.5, r=0.4, bright=360), 2.4, 1.2)
place(sfx, boom(30, 1.4, 3.0), 6.5, 1.1); cut(music, 6.85, 8.3, 0.1); cut(sfx, 6.85, 8.3, 0.1)
# ---------- ИСХОД 8.4–25: рассвет, птицы, шаги ----------
for k in range(24): place(amb, bird(), 8.6 + rng.uniform(0, 11.5), rng.uniform(0.4, 0.9), rng.uniform(-0.8, 0.8))
steps(8.5, 20.4, 0.38, 0.35, 700, 0.3)
place(music, pad([D3, A3, D4, Fs4], 12.0, a=2.5, r=1.5, bright=1600), 8.5, 0.55)
for (tt, f, v) in [(9.2, A4, .45), (10.6, Fs4, .4), (12.0, D4, .4), (13.4, E4, .4), (14.8, Fs4, .45)]: place(music, piano(f, 3.0, v), tt, 0.6, 0.15)
place(sfx, boom(70, 0.5, 10) * 0.7, 10.7, 0.6)
for (tt, f, v) in [(15.4, F4, .45), (16.6, A4, .45), (17.6, C5, .5), (18.8, A4, .45), (19.8, F4, .4)]: place(music, piano(f, 3.0, v), tt, 0.7, -0.1)
a, b = seg(20.5, 25.0); n = b - a; t = t_axis(n); drip = np.zeros(n)
steps(20.6, 25.0, 0.5, 0.35, 500, 0.0)
place(music, pad([D3, A3], 4.6, a=1.0, r=0.4, bright=700), 20.5, 0.45)
# ---------- ПЕЩЕРА 25–44.5 ----------
place(music, pad([D3, Fs3, A3, D4, Fs4], 9.0, a=1.2, r=1.5, bright=2600), 25.0, 0.7)
for k, f in enumerate([D5, A5, Fs5, D5 * 2, A5]): place(music, chime(f, 2.0) * 3, 25.3 + k * 0.45, 0.6, -0.6 + k * 0.3)
for i in range(22):
    tt = 25.2 + rng.uniform(0, 19); n = int(0.25 * SR); t = t_axis(n); f = rng.uniform(1000, 1900)
    place(amb, np.sin(2 * np.pi * f * t * (1 - t * 1.6)) * np.exp(-t * 28) * 0.3, tt, rng.uniform(0.3, 0.6), rng.uniform(-0.8, 0.8))
place(music, pad([A3, C4, E4], 10.5, a=1.5, r=1.5, bright=1500), 34.0, 0.45)
for k, (f, v) in enumerate([(E5, .4), (C5, .4), (A4, .4), (E5, .45), (D5, .4), (C5, .4), (A4, .45), (E5, .5)]): place(music, piano(f, 2.4, v), 30.4 + k * 1.6, 0.55, 0.25)
for k in range(14): place(music, chime(rng.uniform(2400, 5200), 0.9) * 2, 39.9 + k * 0.07, 0.6, rng.uniform(-0.8, 0.8))
place(sfx, whoosh(0.8, False, 5000) * 0.5, 39.9, 0.6)
# ---------- МАЯК 44.5–63 ----------
cut(music, 44.4, 57.8, 0.6)
d = 0.0
while d < 18.5:
    ph = 1.2 * d + 0.16 * d * d
    if True: place(sfx, beep(1900 + d * 25), 44.5 + d, 0.6, 0.15)
    d += 1.0 / (1.2 + 0.32 * d)
for k in range(14): place(sfx, heart(), 46.0 + k * 0.78, 0.7)
place(music, pad([D2, Ab2], 13.0, a=2.0, r=0.4, bright=300), 44.6, 0.7)
place(sfx, boom(60, 0.8, 7), 49.7, 0.8)
a, b = seg(51.3, 54.0); n = b - a; t = t_axis(n); mur = lp_fast(hp_fast(noise(n), 300), 1200, 1) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 1.1 * t))) * np.minimum(1, t / 0.4) * np.minimum(1, t[::-1] / 0.6)
sfx[a:b, 0] += mur * 0.35; sfx[a:b, 1] += np.roll(mur, 2000) * 0.35
place(music, brass([D3, A3, D4], 4.5, a=0.1, r=1.4, bright=1300), 57.9, 0.75)
place(music, pad([D3, Fs3, A3], 5.0, a=0.2, r=1.0, bright=1800), 57.9, 0.55)
# ---------- КОВЧЕГ 63–81 ----------
a, b = seg(63.0, 66.6); n = b - a; t = t_axis(n); rum = lp_fast(noise(n), 90, 2) * 7 * np.minimum(1, t / 0.4) * np.minimum(1, t[::-1] / 0.3)
sfx[a:b, 0] += rum; sfx[a:b, 1] += np.roll(rum, 900)
for k in range(4): place(sfx, dust(1.8), 63.3 + k * 0.7, 0.9, rng.uniform(-0.5, 0.5))
place(music, brass([D1 if False else D2 / 2 * 2, Ab2], 3.0, a=0.2, r=1.0, bright=300), 63.6, 1.3)
place(music, brass([D2, Ab2, D3], 6.0, a=0.3, r=1.5, bright=380), 66.6, 1.3)
rain_bed(66.5, 97.0); hum(66.5, 81.0, 41, 0.45)
a, b = seg(66.5, 72.5); n = b - a; t = t_axis(n); sw = np.sin(2 * np.pi * np.cumsum(1200 + 300 * np.sin(2 * np.pi * 0.4 * t)) / SR) * 0.03
sfx[a:b, 0] += sw; sfx[a:b, 1] += sw
place(music, pad([D2, Ab2], 8.6, a=0.5, r=1.0, bright=300), 72.4, 0.9)
# ---------- ВЫБОР 81–97 ----------
a, b = seg(81.0, 95.4); n = b - a; t = t_axis(n); bm = (np.sin(2 * np.pi * 220 * t) * 0.3 + np.sin(2 * np.pi * 330.5 * t) * 0.2 + np.sin(2 * np.pi * (880 + 40 * np.sin(2 * np.pi * 0.3 * t)) * t) * 0.08) * np.minimum(1, t / 1.5) * np.minimum(1, t[::-1] / 1.0) * 0.25
music[a:b, 0] += bm; music[a:b, 1] += np.roll(bm, 300)
steps(81.2, 84.0, 0.4, 0.45, 900, 0.2)
place(music, pad([D3, F3, A3, D4], 8.5, a=1.5, r=1.0, bright=1400), 81.5, 0.5)
for (tt, f, v) in [(84.4, A4, .45), (85.6, F4, .4), (86.8, D4, .4), (88.0, E4, .45), (89.4, D5, .5), (90.6, C5, .45), (91.8, A4, .45), (93.0, F4, .4)]: place(music, piano(f, 3.0, v), tt, 0.7, 0.1)
place(music, pad([A4, D5, F5], 5.0, a=1.5, r=1.0, bright=4000), 89.3, 0.35)
cut(music, 95.7, 97.2, 0.25)
# ---------- ВЗЛЁТ 97–112 ----------
rain_bed(97.0, 112.0, 0.9)
steps(97.1, 99.4, 0.24, 0.6, 1100, -0.2)
for k in range(8): place(sfx, heart() * 0.7, 99.5 + k * 0.62, 0.5)
for (tt, f, v) in [(100.0, F4, .45), (101.2, A4, .45), (102.2, C5, .5), (103.2, A4, .45), (104.0, D5, .55)]: place(music, piano(f, 2.6, v), tt, 0.7, 0.2)
place(music, pad([F3, A3, C4, F4], 5.0, a=1.5, r=0.3, bright=1600), 99.6, 0.5)
place(sfx, clang(1200, 0.5), 104.6, 0.9); place(sfx, spinup(1.8, 80, 900, 0.5), 104.7, 1.0)
place(music, brass([D3, A3, D4, Fs4], 3.0, a=0.1, r=1.0, bright=2200), 105.1, 1.0)
place(sfx, boom(28, 3.0, 1.6), 106.6, 1.4); place(sfx, spinup(2.6, 120, 2400, 0.55), 106.6, 1.1)
a, b = seg(107.2, 111.3); n = b - a; t = t_axis(n); nz = noise(n); u = t / (n / SR); roar = (lp_fast(nz, 600, 1) * (1 - u) + lp_fast(nz, 3000, 1) * u) * 1.2 * np.minimum(1, t / 0.2)
sfx[a:b, 0] += roar; sfx[a:b, 1] += np.roll(roar, 500)
tt, per = 105.1, 0.32
while tt < 111.2: place(music, kick(), tt, 0.9); place(music, snare(), tt + per / 2, 0.6); per = max(0.18, per * 0.97); tt += per
place(music, pad([D3, Fs3, A3, D4], 6.0, a=0.5, r=0.5, bright=3000), 105.4, 0.8)
for k in range(18): place(sfx, chime(rng.uniform(1600, 4800), 0.5), 106.7 + k * 0.17, 0.5, rng.uniform(-0.9, 0.9))
place(sfx, clang(380, 1.8), 111.3, 1.3); place(sfx, boom(32, 2.6, 1.8), 111.3, 1.4); place(sfx, dust(2.0), 111.35, 1.1)
cut(music, 111.4, 112.4, 0.2)
# ---------- НАД ОБЛАКАМИ 112–123.5 ----------
a, b = seg(112.0, 123.5); n = b - a; t = t_axis(n); hw = lp_fast(hp_fast(noise(n), 200), 1400, 1) * 0.5 * np.minimum(1, t / 1.0)
amb[a:b, 0] += hw; amb[a:b, 1] += np.roll(hw, 3000)
place(music, pad([D3, Fs3, A3, D4, Fs4], 5.6, a=0.6, r=1.0, bright=3600), 112.2, 0.9)
place(music, brass([D3, A3, Fs4, A4], 5.0, a=0.4, r=1.5, bright=2600), 112.4, 1.0)
for k, f in enumerate([A4, D5, Fs5, A5, Fs5, D5 * 2]): place(music, chime(f, 2.4) * 3, 112.6 + k * 0.5, 0.6, -0.5 + k * 0.2)
place(music, pad([D2, Ab2], 3.2, a=0.4, r=0.8, bright=300), 117.4, 1.0)
place(sfx, boom(44, 3.0, 1.8), 120.3, 1.1); place(music, piano(D3, 3.0, 0.6), 120.3, 0.8); place(music, piano(A3, 3.0, 0.5), 120.3, 0.8)

# ---------- атмосфера: ветер ----------
a, b = seg(0, 123.5); n = b - a; t = t_axis(n)
wnd = lp_fast(hp_fast(noise(n), 120), 900, 1) * (0.55 + 0.3 * np.sin(2 * np.pi * 0.09 * t)) * 0.6
wnd *= np.where((t > 6.85) & (t < 8.4), 0.0, 1.0) * np.where((t > 25) & (t < 63), 0.25, 1.0) * np.where((t > 99.5) & (t < 104.6), 0.3, 1.0)
amb[a:b, 0] += wnd; amb[a:b, 1] += np.roll(wnd, 4000)
for tt in THUNDER: place(sfx, thunder(3.5, 1.0 if tt < 7 or tt > 60 else 0.6), tt + 0.25, 1.0, rng.uniform(-0.5, 0.5))
music = np.stack([convolve_fft(music[:, c], reverb_ir(3.0, 2.2, 3200)) * 0.55 + music[:, c] * 0.6 for c in range(2)], 1)
sfx = np.stack([convolve_fft(sfx[:, c], reverb_ir(2.0, 2.8, 4000)) * 0.3 + sfx[:, c] for c in range(2)], 1)

# ---------- голос + сведение ----------
w = wave.open(sys.argv[1]); sr0 = w.getframerate(); ch = w.getnchannels()
v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
if ch > 1: v = v.reshape(-1, ch).mean(1)
v = np.interp(np.arange(int(len(v) * SR / sr0)) / SR, np.arange(len(v)) / sr0, v)
voice = np.zeros(N); voice[:min(N, len(v))] = v[:N]
for (e0, e1) in [(72.5, 79.6)]:
    a0, a1 = int(e0 * SR), int(e1 * SR); seg_ = np.concatenate([voice[a0:a1], np.zeros(int(2.5 * SR))]); wet = convolve_fft(seg_, reverb_ir(2.4, 1.8, 2600))
    wet = wet / (np.max(np.abs(wet)) + 1e-9) * np.max(np.abs(voice[a0:a1])); n_ = min(len(wet), len(voice) - a0)
    voice[a0:a0 + n_] = voice[a0:a0 + n_] * 0.75 + wet[:n_] * 0.55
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
