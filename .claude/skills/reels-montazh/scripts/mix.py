"""Сведение звука: голос (чистка + компрессия) + звуки (sfx.wav) + музыка с дакингом под голос, громкость -14 LUFS.
usage: python3 mix.py <project> [--music track.mp3] [--music-db -16] [--sfx-db -10] [--no-voice-fx] [--music-start 0]
Голос берётся из work/cut.mov. Результат: work/mix.wav (его подхватывает render.cjs video)."""
import argparse, json, pathlib, re, subprocess

ap = argparse.ArgumentParser()
ap.add_argument('project'); ap.add_argument('--music'); ap.add_argument('--music-db', type=float, default=-16)
ap.add_argument('--music-start', type=float, default=0); ap.add_argument('--sfx-db', type=float, default=-10)
ap.add_argument('--no-voice-fx', action='store_true')
a = ap.parse_args()
P = pathlib.Path(a.project); W = P / 'work'
src, sfx = W / 'cut.mov', W / 'sfx.wav'
dur = json.load(open(W / 'sfx.json'))['duration'] if (W / 'sfx.json').exists() else float(subprocess.check_output(
    ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(src)]))
has_voice = src.exists() and bool(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', str(src)]).strip())

ins, ch, mixin = [], [], []
if has_voice:
    ins += ['-i', str(src)]; i = len(ins) // 2 - 1
    fx = '' if a.no_voice_fx else ',highpass=f=80,afftdn=nf=-28,equalizer=f=3500:t=q:w=1.2:g=2,acompressor=threshold=-21dB:ratio=3:attack=5:release=90:makeup=2'
    ch.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=mono{fx},asplit=2[voice][key]'); mixin.append('[voice]')
if sfx.exists():
    ins += ['-i', str(sfx)]; i = len(ins) // 2 - 1
    ch.append(f'[{i}:a]aresample=48000,volume={a.sfx_db}dB[sfx]'); mixin.append('[sfx]')
if a.music:
    ins += ['-ss', str(a.music_start), '-stream_loop', '-1', '-i', a.music]; i = sum(1 for x in ins if x == '-i') - 1
    ch.append(f'[{i}:a]aresample=48000,volume={a.music_db}dB,afade=t=in:d=0.3,afade=t=out:st={max(0, dur - 1.2):.2f}:d=1.2[m0]')
    if has_voice: ch.append('[m0][key]sidechaincompress=threshold=0.02:ratio=6:attack=20:release=350:makeup=1[music]')
    else: ch.append('[m0]anull[music]')
    mixin.append('[music]')
elif has_voice: ch.append('[key]anullsink')
if not mixin: raise SystemExit('нет ни голоса, ни звуков, ни музыки')
pre = ';'.join(ch) + f";{''.join(mixin)}amix=inputs={len(mixin)}:duration=longest:normalize=0,apad,atrim=0:{dur:.3f}"
log = subprocess.run(['ffmpeg', '-hide_banner', *ins, '-filter_complex', pre + ',loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'],
                     capture_output=True, text=True).stderr
j = json.loads(re.search(r'\{[^{}]*"input_i"[^{}]*\}', log, re.S).group(0))
ln = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}"
      f":measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true,aresample=48000")
subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', f'{pre},{ln}[a]', '-map', '[a]', '-ac', '2', '-c:a', 'pcm_s16le', str(W / 'mix.wav')], check=True)
print(f"mix.wav  {dur:.2f}s  (вход {j['input_i']} LUFS -> -14)")
