"""Звук части 4 «Вверх»: синтез музыки и эффектов по таймлайну + сведение с голосом.
Запуск: python3 -I make_audio5.py <voice_ep4.wav> <out.wav>
Времена событий совпадают с src/vverh/v3/v5/timeline5.ts (EV5)."""
import sys, wave
import numpy as np

SR = 48000
DUR = 154.0
N = int(SR * DUR)
rng = np.random.default_rng(17)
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

# ---------- ХУК 0–7.5: торнадо будущего ----------
place(music, pad([D3, Fs3, A3, D4], 5.8, a=0.2, r=0.4, bright=3000), 0.0, 0.8)
place(music, brass([D3, A3, Fs4], 3.6, a=0.1, r=0.8, bright=1800), 0.1, 0.8)
place(sfx, spinup(3.4, 100, 1600, 0.5), 0.1, 1.0)
for k in range(14): place(sfx, chime(rng.uniform(1800, 4200), 0.5), 0.3 + k * 0.22, 0.5, rng.uniform(-0.8, 0.8))
tt, per = 0.1, 0.3
while tt < 3.6: place(music, kick(), tt, 0.9); place(music, snare(), tt + per / 2, 0.6); tt += per
place(sfx, boom(30, 3.0, 1.6), 3.6, 1.5); place(sfx, clang(420, 1.6), 3.6, 1.1); place(sfx, dust(2.4), 3.65, 1.2)
cut(music, 5.9, 7.5, 0.15); cut(sfx, 5.9, 7.5, 0.15)
place(sfx, boom(44, 1.6, 3.0), 6.0, 0.9)
# ---------- ДЕПРЕССИЯ 7.5–21.5: пустота, тихое пианино ----------
place(music, pad([D3, F3, A3], 14.0, a=3.0, r=2.0, bright=600), 7.6, 0.5)
for (tt, f, v) in [(8.2, A4, .35), (10.4, F4, .3), (12.6, D4, .3), (14.8, E4, .3), (17.0, C4, .3), (19.2, D4, .35)]: place(music, piano(f, 3.6, v), tt, 0.6, 0.1)
for k in range(5): n = int(0.2 * SR); t = t_axis(n); place(sfx, lp_fast(noise(n), 600, 1) * np.exp(-t * 30) * 0.4, 16.7 + k * 0.32, 0.5, 0.5 - k * 0.1)
place(sfx, clang(900, 0.4) * 0.4, 18.4, 0.5)
# ---------- ВОСПОМИНАНИЕ 21.5–31.5: тёплая тема Грома из части 2, обрыв ----------
place(sfx, whoosh(0.5, False, 4000), 21.5, 0.6)
place(music, pad([F3, A3, C4, F4], 8.5, a=0.4, r=0.3, bright=1800), 21.5, 0.7)
for k, (f, v) in enumerate([(C5, .6), (A4, .5), (F4, .5), (G4, .5), (A4, .55), (C5, .55), (D5, .6), (C5, .5)]): place(music, piano(f, 2.4, v), 21.8 + k * 1.0, 0.7, 0.2)
cut(music, 30.0, 31.5, 0.06); place(sfx, boom(60, 0.6, 7), 30.0, 0.6)
# ---------- ПОПЫТКА 31.5–51 ----------
place(music, pad([D3, A3], 19.0, a=2.0, r=2.0, bright=450), 31.6, 0.45)
for k in range(8): n = int(0.18 * SR); t = t_axis(n); place(sfx, lp_fast(noise(n), 600, 1) * np.exp(-t * 30) * 0.35, 32.3 + k * 0.29, 0.5, 0.3)
place(sfx, clang(300, 0.8), 34.6, 0.6); place(sfx, hiss(0.6), 34.7, 0.5)
for tt in (35.2, 35.7, 36.2): place(sfx, clang(220, 0.4) * 0.5, tt, 0.5)
place(sfx, clang(1400, 0.3) * 0.6, 40.0, 0.7); place(sfx, clang(1100, 0.3) * 0.6, 40.35, 0.7); place(sfx, clang(700, 0.5), 41.4, 0.8)
for tt in (44.4, 44.9, 45.4): place(sfx, clang(500, 0.25) * 0.6, tt, 0.6)
for k in range(10): place(sfx, heart() * 0.6, 41.0 + k * 0.85, 0.5)
place(sfx, powerdown(1.2, 300, 40), 50.2, 0.5)
# ---------- СТАРЕЙШИНА 51–59: костёр ----------
a, b = seg(51, 59); n = b - a; t = t_axis(n); crack = hp_fast(noise(n), 2000) * (rng.random(n) < 0.004) * 4 + lp_fast(noise(n), 400, 1) * 0.3
amb[a:b, 0] += crack * 0.6; amb[a:b, 1] += np.roll(crack, 900) * 0.6
place(music, pad([D2, A2, D3], 8.0, a=1.0, r=1.0, bright=380), 51.0, 0.6)
place(sfx, boom(70, 0.5, 9), 54.7, 0.6)
# ---------- КАПСУЛА 59–72 ----------
place(sfx, whistle(2.6, 2600, 600), 59.2, 0.8); place(sfx, boom(34, 2.4, 2.0), 61.8, 1.3); place(sfx, dust(2.0), 61.85, 1.0)
place(music, pad([E3, B3 if False else A3, E4], 10.0, a=2.0, r=1.0, bright=2400), 62.0, 0.5)
place(sfx, hiss(1.4), 66.4, 0.6); bells(66.5, [E5, A5, E5 * 1.5, A5], 0.3, 0.6)
# ---------- РАЗГОВОР 72–98.5: тема Сойки ----------
for k in range(80): place(amb, cricket(), 72 + rng.uniform(0, 26), rng.uniform(0.4, 1.0), rng.uniform(-0.9, 0.9))
place(music, pad([A3, C4, E4], 13.0, a=2.0, r=1.5, bright=1400), 72.0, 0.45)
place(music, pad([F3, A3, C4, E4], 13.5, a=2.0, r=2.0, bright=1600), 85.0, 0.45)
for k, (f, v) in enumerate([(E5, .45), (C5, .4), (A4, .4), (E5, .45), (D5, .4), (C5, .4), (A4, .45), (G4, .4), (A4, .45), (C5, .45), (E5, .5), (A5, .5), (G4, .4), (A4, .45), (C5, .5), (E5, .55)]):
    place(music, piano(f, 2.6, v), 72.6 + k * 1.6, 0.6, 0.25)
bells(97.0, [A5, E5 * 1.5, A5 * 1.5], 0.25, 0.5)
# ---------- ВОРОНЫ 98.5–108.5 ----------
cut(music, 98.4, 99.0, 0.3)
a, b = seg(98.5, 108.5); n = b - a; t = t_axis(n); siren = np.sin(2 * np.pi * np.cumsum(500 + 250 * np.sin(2 * np.pi * 0.7 * t)) / SR) * 0.12 * np.minimum(1, t / 0.5)
sfx[a:b, 0] += siren; sfx[a:b, 1] += np.roll(siren, 2000)
for i in range(3): place(sfx, whoosh(1.6, True, 3000), 99.2 + i * 0.35, 0.8, -0.5 + i * 0.5)
place(music, pad([D2, Ab2], 10.0, a=0.3, r=0.5, bright=320), 98.6, 1.1)
for k in range(16): place(music, kick(), 99.0 + k * 0.45, 0.6)
place(sfx, boom(50, 1.2, 4), 100.6, 0.8); place(sfx, boom(55, 1.0, 5), 101.6, 0.7)
place(sfx, whoosh(1.0, True, 3500), 102.3, 1.0); place(sfx, clang(600, 0.6), 103.0, 0.8)
cut(music, 106.0, 108.6, 0.4)
# ---------- РЕШЕНИЕ 108.5–123.5 ----------
for k in range(9): place(sfx, heart(), 106.2 + k * 0.75, 0.8)
place(music, pad([D3, A3, D4], 6.0, a=3.0, r=0.5, bright=900), 109.0, 0.55)
place(sfx, whoosh(1.5, True, 5000), 113.6, 0.8)
place(music, pad([D3, Fs3, A3, D4], 8.5, a=0.3, r=0.6, bright=2400), 115.0, 0.7)
for k, f in enumerate([D4, Fs4, A4, D5, A4, D5, Fs5, A5]): place(music, piano(f, 1.6, 0.55), 115.0 + k * 0.6, 0.6, 0.2)
for k in range(8): n = int(0.16 * SR); t = t_axis(n); place(sfx, lp_fast(noise(n), 700, 1) * np.exp(-t * 30) * 0.5, 116.5 + k * 0.25, 0.6, 0.3)
place(sfx, clang(900, 0.8), 120.0, 1.0); place(sfx, spinup(2.0, 80, 900, 0.5), 120.1, 1.0); bells(120.1, [D5, A5, D5 * 2], 0.15, 0.6)
tt, per = 120.4, 0.36
while tt < 123.4: place(music, kick(), tt, 0.8); place(music, snare(), tt + per / 2, 0.5); tt += per
# ---------- БИТВА 123.5–142 ----------
place(music, brass([D3, A3, D4, Fs4], 5.0, a=0.1, r=1.5, bright=2400), 123.6, 1.0)
place(music, pad([D3, Fs3, A3, D4], 18.0, a=0.3, r=1.5, bright=3000), 123.6, 0.75)
place(sfx, whoosh(0.8, True, 3000), 123.8, 0.9); place(sfx, clang(200, 2.0), EV_DOCK := 124.8, 1.3); place(sfx, boom(50, 1.2, 4), 124.8, 1.1); place(sfx, hiss(1.2), 124.85, 1.1)
tt, per = 125.0, 0.34
while tt < 135.6: place(music, kick(), tt, 0.85); place(music, snare(), tt + per / 2, 0.55); tt += per
for k, f in enumerate([D5, Fs5, A5, Fs5, E5, D5, A4, D5, Fs5, A5, D5 * 2, A5]): place(music, piano(f, 1.3, 0.55), 125.2 + k * 0.68, 0.6, 0.25)
for s0 in (128.2, 130.0, 131.5): place(sfx, clang(480, 1.0), s0, 1.0); place(sfx, whoosh(0.5, False, 3000), s0 - 0.2, 0.7)
for i in range(3): place(sfx, whoosh(1.2, True, 2500), 127.2 + i * 1.6, 0.5, -0.6 + i * 0.6)
place(sfx, spinup(2.8, 120, 2200, 0.55), 133.0, 1.1); place(sfx, whoosh(2.6, True, 6000), 133.1, 0.9)
place(music, brass([D3, A3, Fs4, A4], 4.0, a=0.05, r=1.8, bright=2600), 135.7, 1.1)
for k in range(20): place(sfx, chime(rng.uniform(1600, 4800), 0.5), 135.8 + k * 0.17, 0.5, rng.uniform(-0.9, 0.9))
place(sfx, boom(28, 3.2, 1.5), 137.1, 1.5); place(sfx, clang(380, 1.8), 137.1, 1.1); place(sfx, dust(2.4), 137.15, 1.2)
place(sfx, whistle(1.8, 1500, 400), 137.7, 0.5); place(sfx, clang(800, 0.6), 139.6, 0.8)
bells(139.7, [D5, Fs5, A5, D5 * 2], 0.22, 0.6)
# ---------- КРЮЧОК 142–154 ----------
place(music, pad([D3, A3, D4, Fs4], 4.2, a=0.5, r=1.0, bright=2200), 142.0, 0.6)
for k in range(9): place(sfx, chime(3200, 0.25) * 0.6, 143.5 + k * 0.52, 0.6, 0.1)
cut(music, 146.0, 154.0, 0.3)
place(music, pad([D2, Ab2], 8.0, a=0.6, r=1.5, bright=260), 146.1, 1.2)
place(music, brass([D2, Ab2, D3], 5.0, a=0.6, r=2.0, bright=400), 148.0, 1.1)
place(sfx, boom(44, 3.0, 1.8), 150.8, 1.1); place(music, piano(D3, 3.0, 0.6), 150.8, 0.8); place(music, piano(Ab2 * 2, 3.0, 0.5), 150.8, 0.8)

# ---------- атмосфера ----------
a, b = seg(0, 154.0); n = b - a; t = t_axis(n)
wnd = lp_fast(hp_fast(noise(n), 120), 900, 1) * (0.55 + 0.3 * np.sin(2 * np.pi * 0.09 * t)) * 0.7
wnd *= np.where((t > 37.5) & (t < 51.0), 0.25, 1.0) * np.where((t > 108.5) & (t < 123.5), 0.3, 1.0) * np.where((t > 5.9) & (t < 7.5), 0.0, 1.0)
amb[a:b, 0] += wnd; amb[a:b, 1] += np.roll(wnd, 4000)
music = np.stack([convolve_fft(music[:, c], reverb_ir(3.0, 2.2, 3200)) * 0.55 + music[:, c] * 0.6 for c in range(2)], 1)
sfx = np.stack([convolve_fft(sfx[:, c], reverb_ir(2.0, 2.8, 4000)) * 0.3 + sfx[:, c] for c in range(2)], 1)

# ---------- голос + сведение ----------
w = wave.open(sys.argv[1]); sr0 = w.getframerate(); ch = w.getnchannels()
v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
if ch > 1: v = v.reshape(-1, ch).mean(1)
v = np.interp(np.arange(int(len(v) * SR / sr0)) / SR, np.arange(len(v)) / sr0, v)
voice = np.zeros(N); voice[:min(N, len(v))] = v[:N]
for (e0, e1) in [(109.4, 112.2), (113.2, 114.6)]:
    a0, a1 = int(e0 * SR), int(e1 * SR); seg_ = voice[a0:a1].copy(); ech = echo(seg_, 0.22, 4, 0.45); voice[a0:a0 + len(ech)] = voice[a0:a0 + len(ech)] * 0 + ech[:len(voice[a0:a0 + len(ech)])] * 0.8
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
