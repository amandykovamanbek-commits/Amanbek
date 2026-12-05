"""Черновик субтитров из words_cut.json: режет речь на короткие «вспышки» по 1–3 слова.
usage: python3 captions.py <project> [--style neon|bold|clean] [--max-words 3] [--max-chars 16]
out: <project>/work/captions_draft.json  и, если plan.json ещё нет, скелет plan.json с этими субтитрами.
Дальше Claude ПРАВИТ черновик руками: ставит accent на смысловые слова, big/small, script-слова, правит опечатки ASR."""
import argparse, json, pathlib, re

ap = argparse.ArgumentParser()
ap.add_argument('project'); ap.add_argument('--style', default='neon')
ap.add_argument('--max-words', type=int, default=3); ap.add_argument('--max-chars', type=int, default=16)
a = ap.parse_args()
P = pathlib.Path(a.project); W = P / 'work'
words = json.load(open(W / 'words_cut.json'))
edl = json.load(open(W / 'edl.json'))

clean = lambda s: re.sub(r'[.,!?…:;«»"]', '', s).strip()
groups, cur = [], []
for i, w in enumerate(words):
    cur.append(w)
    txt = ' '.join(x['w'] for x in cur)
    nxt = words[i + 1] if i + 1 < len(words) else None
    gap = (nxt['s'] - w['e']) if nxt else 9
    punct = re.search(r'[.!?…,:;—]$', w['w'])
    nxt_len = len(txt) + 1 + len(nxt['w']) if nxt else 99
    weak = len(clean(w['w'])) <= 2 and not punct and nxt is not None  # не заканчиваем вспышку на «и/в/за/на»
    if not weak and (punct or gap > .28 or len(cur) >= a.max_words or nxt_len > a.max_chars):
        groups.append(cur); cur = []
if cur: groups.append(cur)

caps = []
for k, g in enumerate(groups):
    t0 = g[0]['s'] - .04
    nxt = groups[k + 1][0]['s'] - .04 if k + 1 < len(groups) else None
    t1 = nxt if nxt is not None and nxt - g[-1]['e'] < .6 else g[-1]['e'] + .2
    ws = [clean(x['w']) for x in g if clean(x['w'])]
    if not ws: continue
    if a.style == 'neon' and len(ws) >= 2:   # мелкая подводка + крупное ключевое слово (ref3)
        lines = [{'text': ' '.join(ws[:-1]).lower(), 'big': False}, {'text': ws[-1].lower(), 'big': True}]
    elif a.style == 'bold' and len(ws) >= 3:
        k = 1 if len(ws[1]) <= 2 else 2   # предлог уходит на строку со своим словом
        lines = [{'text': ' '.join(ws[:k])}, {'text': ' '.join(ws[k:])}]
    else:
        lines = [{'text': ' '.join(ws) if a.style != 'neon' else ' '.join(ws).lower()}]
    for l in lines:
        if re.search(r'\d', l['text']): l['accent'] = True   # цифры почти всегда акцент
    caps.append({'t0': round(max(0, t0), 2), 't1': round(t1, 2), 'lines': lines})

json.dump(caps, open(W / 'captions_draft.json', 'w'), ensure_ascii=False, indent=1)
print(f'captions: {len(caps)} -> work/captions_draft.json')
if not (P / 'plan.json').exists():
    plan = {'style': {'caption': a.style}, 'camera': {'cutZoom': [1.0, 1.09], 'punches': [], 'keys': []},
            'captions': caps, 'elements': [], 'sfx': []}
    json.dump(plan, open(P / 'plan.json', 'w'), ensure_ascii=False, indent=1)
    print('skeleton -> plan.json')
