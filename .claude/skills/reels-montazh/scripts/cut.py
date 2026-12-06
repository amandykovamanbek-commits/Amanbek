"""Черновая нарезка (jump-cut): убирает паузы и выброшенные дубли, приводит к 9:16 1080x1920 30fps.
usage: python3 cut.py <src.mp4> <words.json> <workdir> [--gap 0.35] [--pad-in 0.07] [--pad-out 0.12]
                      [--remove "12.3-15.8,40-41.2"] [--keep-all] [--crop-x 0.5] [--fps 30]
                      [--W 1080 --H 1920] [--sharpen 0.5]
--remove  интервалы ИСХОДНИКА (сек), которые выкинуть целиком: неудачные дубли, оговорки, мусор
--keep-all не резать паузы (для музыкальных/атмосферных роликов без речи)
--crop-x  куда сдвигать кадр 9:16 при кадрировании горизонтали: 0=левый край, 0.5=центр, 1=правый
--sharpen лёгкая резкость после апскейла (исходник меньше кадра, например 1024x576 -> 1920x1080): 0.3–0.8
out: workdir/cut.mp4, workdir/words_cut.json (тайминги уже в новой шкале), workdir/edl.json (+ точки склеек)"""
import json, sys, subprocess, argparse, pathlib

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('words'); ap.add_argument('work')
ap.add_argument('--gap', type=float, default=0.35)
ap.add_argument('--pad-in', type=float, default=0.07)
ap.add_argument('--pad-out', type=float, default=0.12)
ap.add_argument('--remove', default='')
ap.add_argument('--keep-all', action='store_true')
ap.add_argument('--crop-x', type=float, default=0.5)
ap.add_argument('--fps', type=int, default=30)
ap.add_argument('--W', type=int, default=1080); ap.add_argument('--H', type=int, default=1920)  # горизонталь: --W 1920 --H 1080
ap.add_argument('--sharpen', type=float, default=0)
a = ap.parse_args()
work = pathlib.Path(a.work); work.mkdir(parents=True, exist_ok=True)

dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', a.src]))
has_audio = bool(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', a.src]).strip())
words = json.load(open(a.words)) if pathlib.Path(a.words).exists() else []
rm = [tuple(map(float, r.split('-'))) for r in a.remove.split(',') if r.strip()]
inside_rm = lambda t0, t1: any(t0 < r1 and t1 > r0 for r0, r1 in rm)

if a.keep_all or not words:
    segs, t = [], 0.0
    for r0, r1 in sorted(rm):
        if r0 > t: segs.append([t, r0])
        t = max(t, r1)
    if t < dur: segs.append([t, dur])
else:
    kept = [w for w in words if not inside_rm(w['s'], w['e'])]
    groups = []
    for w in kept:
        if groups and w['s'] - groups[-1][-1]['e'] < a.gap and not inside_rm(groups[-1][-1]['e'], w['s']):
            groups[-1].append(w)
        else:
            groups.append([w])
    segs = []
    for g in groups:
        s0, s1 = max(0, g[0]['s'] - a.pad_in), min(dur, g[-1]['e'] + a.pad_out)
        for r0, r1 in rm:  # паддинг не должен залезать в выброшенный кусок
            if r0 < s0 < r1: s0 = r1
            if r0 < s1 < r1: s1 = r0
        if segs and s0 <= segs[-1][1] + 0.02: segs[-1][1] = max(segs[-1][1], s1)
        else: segs.append([s0, s1])
segs = [s for s in segs if s[1] - s[0] > 0.12]

# новая шкала времени
edl, t = [], 0.0
for s0, s1 in segs:
    edl.append({'src_in': round(s0, 3), 'src_out': round(s1, 3), 'out_in': round(t, 3)}); t += s1 - s0
total = t
def remap(x):
    for e in edl:
        if e['src_in'] - 1e-6 <= x <= e['src_out'] + 1e-6: return round(e['out_in'] + x - e['src_in'], 3)
    return None
wc = []
for w in words:
    s, e = remap(w['s']), remap(w['e'])
    if s is not None and e is not None and e >= s: wc.append({**w, 's': s, 'e': e})
json.dump(wc, open(work / 'words_cut.json', 'w'), ensure_ascii=False, indent=0)
cuts = [e['out_in'] for e in edl[1:]]
json.dump({'src': str(pathlib.Path(a.src).resolve()), 'width': a.W, 'height': a.H, 'duration': round(total, 3), 'segments': edl, 'cuts': cuts},
          open(work / 'edl.json', 'w'), ensure_ascii=False, indent=1)

# рендер: trim+concat, кроп в 9:16 (cover), мягкие аудио-фейды 10 мс от щелчков
W, H = a.W, a.H
fc = []
for i, (s0, s1) in enumerate(segs):
    fc.append(f'[0:v]trim={s0:.3f}:{s1:.3f},setpts=PTS-STARTPTS[v{i}]')
    if has_audio:
        d = s1 - s0
        fc.append(f'[0:a]atrim={s0:.3f}:{s1:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st={max(0, d - 0.015):.3f}:d=0.015[a{i}]')
n = len(segs)
ins = ''.join(f'[v{i}]' + (f'[a{i}]' if has_audio else '') for i in range(n))
fc.append(f'{ins}concat=n={n}:v=1:a={1 if has_audio else 0}' + ('[vc][ac]' if has_audio else '[vc]'))
sh = f',unsharp=5:5:{a.sharpen}:5:5:0' if a.sharpen else ''
fc.append(f"[vc]scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,"
          f"crop={W}:{H}:(iw-{W})*{a.crop_x}:(ih-{H})/2{sh},fps={a.fps},setsar=1,format=yuv420p[vo]")
(work / 'cut_filter.txt').write_text(';\n'.join(fc))
cmd = ['ffmpeg', '-v', 'error', '-y', '-i', a.src, '-filter_complex_script', str(work / 'cut_filter.txt'), '-map', '[vo]']
if has_audio: cmd += ['-map', '[ac]', '-c:a', 'pcm_s16le', '-ar', '48000']
cmd += ['-c:v', 'libx264', '-preset', 'fast', '-crf', '14', str(work / 'cut.mov')]
subprocess.run(cmd, check=True)
print(f'source {dur:.2f}s -> cut {total:.2f}s, segments {n}, removed {dur - total:.2f}s')
print('cut points:', ' '.join(f'{c:.2f}' for c in cuts))
