"""Write albums/<id>/groups.json (scenes for the shared picker) from albums/<id>/work/<list>."""
import csv, datetime as dt, json, os, subprocess, sys
THRESHOLD = 0.75
home = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); lib = f'{home}/iphone-library'; aid, listing = sys.argv[1], sys.argv[2]
skip = set(sys.argv[3:])  # line numbers to leave out
base = f'{home}/albums/{aid}'
taken = {r['file']: r['taken'] for r in csv.DictReader(open(f'{lib}/manifest.tsv'), delimiter='\t', quoting=csv.QUOTE_NONE)}
paths = [p for i, p in enumerate(open(f'{base}/work/{listing}').read().splitlines(), 1) if str(i) not in skip]
album = json.load(open(f'{base}/album.json'))
used = {f for c in album['chapters'] for f in c['photos']}
res = subprocess.run([f'{lib}/tools/score'], input=''.join(p + '\n' for p in paths), capture_output=True, text=True, check=True).stdout
groups, last = [], None
for line in res.splitlines():
    path, score, dist = line.split('\t'); f = os.path.basename(path); t = dt.datetime.fromisoformat(taken[f])
    name = os.path.splitext(f)[0] + '.jpg'
    item = {'f': f, 'img': name, 'score': float(score), 'used': f in used, 'star': f in album['best']}
    # same scene = shot within 60 s and visually close to the previous shot
    if last and (t - last).total_seconds() <= 60 and float(dist) < THRESHOLD: groups[-1]['items'].append(item)
    else: groups.append({'time': taken[f][5:16].replace('-', '/'), 'items': [item]})
    last = t
for g in groups:
    top = max(range(len(g['items'])), key=lambda i: g['items'][i]['score'])
    g['top'] = top
    for i in g['items']:  # start from what the album shows now
        i['on'], i['star'] = i.pop('used'), i['star']
    first = g['items'][0]['f']
    when = dt.datetime.fromisoformat(taken[first])
    near = min(((abs((dt.datetime.fromisoformat(taken[f]) - when).total_seconds()), n) for n, c in enumerate(album['chapters']) for f in c['photos']))
    g['chapter'] = near[1]
json.dump(groups, open(f'{base}/groups.json', 'w'), ensure_ascii=False)
print(len(paths), 'photos,', len(groups), 'scenes,', sum(len(g['items']) > 1 for g in groups), 'with several shots')
