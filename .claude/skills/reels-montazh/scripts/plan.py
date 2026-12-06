"""plan.json -> plan.js (добавляет длительность и точки склеек из work/edl.json) + быстрая проверка плана.
usage: python3 plan.py <project> [--duration 12.5]   (--duration нужен только для роликов без исходника)"""
import argparse, json, pathlib, sys

ap = argparse.ArgumentParser(); ap.add_argument('project'); ap.add_argument('--duration', type=float)
a = ap.parse_args()
P = pathlib.Path(a.project)
plan = json.load(open(P / 'plan.json'))
edl_p = P / 'work' / 'edl.json'
if edl_p.exists():
    edl = json.load(open(edl_p)); plan['duration'] = edl['duration']; plan['cuts'] = edl['cuts']
    plan.setdefault('width', edl.get('width', 1080)); plan.setdefault('height', edl.get('height', 1920))
if a.duration: plan['duration'] = a.duration
if 'duration' not in plan: sys.exit('нет duration: нет work/edl.json и не задан --duration')
plan.setdefault('fps', 30)

D, warn = plan['duration'], []
caps = sorted(plan.get('captions', []), key=lambda c: c['t0'])
for a_, b_ in zip(caps, caps[1:]):
    if a_['t1'] > b_['t0'] + .01: warn.append(f"субтитры перекрываются: {a_['t0']} и {b_['t0']}")
for c in caps:
    if c['t1'] - c['t0'] < .18: warn.append(f"слишком короткий субтитр {c['t0']}: {c['t1'] - c['t0']:.2f}s")
    for l in c.get('lines', []):
        if len(l['text']) > 18: warn.append(f"длинная строка {c['t0']}: «{l['text']}»")
known = {'cards', 'card', 'counter', 'cutaway', 'phone', 'band', 'notif', 'title', 'image', 'endcard', 'flash', 'whip', 'chip',
         'widget', 'imessage', 'statement', 'fragments', 'styles', 'focus', 'fade'}
for e in plan.get('elements', []):
    if e.get('type') not in known: warn.append(f"неизвестный элемент {e.get('type')}")
    t0 = e.get('t0', e.get('t', 0))
    if t0 > D: warn.append(f"элемент {e.get('type')} начинается после конца ролика ({t0} > {D})")
    for k in ('image', 'src', 'avatar', 'icon'):
        if e.get(k) and not (P / e[k]).exists(): warn.append(f"нет файла {e[k]}")
    for im in e.get('images', []):
        if not (P / im).exists(): warn.append(f"нет файла {im}")
full = sorted([(e['t0'], e['t1']) for e in plan.get('elements', []) if e.get('type') in ('cutaway', 'phone', 'endcard')])
cov = sum(b - a for a, b in full)
if D and cov / D > .45: warn.append(f'вставки закрывают {cov / D:.0%} ролика — лицо почти не видно, проверь')

(P / 'plan.js').write_text('window.PLAN = ' + json.dumps(plan, ensure_ascii=False) + ';\n')
print(f'plan.js ok: {D:.2f}s, captions {len(caps)}, elements {len(plan.get("elements", []))}')
for w in warn: print('  ! ' + w)
