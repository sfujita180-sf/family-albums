"""Draft a new album from date ranges.
mkalbum.py list <id>  -> work/all.tsv (index, file) from albums/<id>/trips.json
mkalbum.py make <id>  -> album.json + groups.json, leaving out albums/<id>/exclude.json"""
import csv, datetime as dt, json, os, re, subprocess, sys
home = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); lib = f'{home}/iphone-library'; cmd, aid = sys.argv[1:3]
base = f'{home}/albums/{aid}'; os.makedirs(f'{base}/work', exist_ok=True)
conf = json.load(open(f'{base}/trips.json'))
rows = list(csv.DictReader(open(f'{lib}/manifest.tsv'), delimiter='\t', quoting=csv.QUOTE_NONE))
dups = json.load(open(f'{lib}/dups.json'))
x = f'{base}/exclude.json'; excl = set(json.load(open(x))) if os.path.exists(x) else set()
names = {r['file'] for r in rows}
def edited(f): return re.sub(r'_IMG_(\d+)\.\w+$', r'_IMG_E\1.', f)
photos = []
for n, t in enumerate(conf['trips']):
    ps = sorted((r['taken'], r['file']) for r in rows if r['kind'] == 'photo' and t['from'] <= r['taken'][:10] <= t['to']
                and r['file'] not in dups and not r['file'].upper().endswith('.PNG'))
    have = {f for _, f in ps}
    for when, f in ps:  # an edited copy replaces its original
        if '_IMG_' in f and any(g.startswith(edited(f)) for g in have if g != f): continue
        photos.append((n, when, f))
if cmd == 'list':
    open(f'{base}/work/all.tsv', 'w').write(''.join(f'{lib}/originals/{f}\t{i}\t{i}\n' for i, (_, _, f) in enumerate(photos)))
    print(aid, len(photos), [sum(p[0] == n for p in photos) for n in range(len(conf['trips']))])
    sys.exit()
photos = [p for p in photos if p[2] not in excl]
res = subprocess.run([f'{lib}/tools/score'], input=''.join(f'{lib}/originals/{f}\n' for _, _, f in photos), capture_output=True, text=True, check=True).stdout.splitlines()
groups, last = [], None
for (n, when, f), line in zip(photos, res):
    _, score, dist = line.split('\t'); t = dt.datetime.fromisoformat(when)
    item = {'f': f, 'img': os.path.splitext(f)[0] + '.jpg', 'score': float(score), 'on': False, 'star': False}
    if last and last[0] == n and (t - last[1]).total_seconds() <= 60 and float(dist) < 0.75: groups[-1]['items'].append(item)
    else: groups.append({'time': when[5:16].replace('-', '/'), 'chapter': n, 'items': [item]})
    last = (n, t)
for g in groups:
    g['top'] = max(range(len(g['items'])), key=lambda i: g['items'][i]['score'])
    g['items'][g['top']]['on'] = True
chapters, best = [], []
for n, t in enumerate(conf['trips']):
    tops = [g['items'][g['top']] for g in groups if g['chapter'] == n]
    for i in sorted(tops, key=lambda i: -i['score'])[:max(3, len(tops) // 12)]:
        i['star'] = True; best.append(i['f'])
    chapters.append({'title': t['title'], 'photos': [i['f'] for i in tops], 'videos': t.get('videos', [])})
cover = conf.get('cover') or best[0]
json.dump({'title': conf['title'], 'subtitle': conf['subtitle'], 'order': conf['order'], 'cover': cover, 'best': best, 'chapters': chapters,
           **({'private': True} if conf.get('private') else {})}, open(f'{base}/album.json', 'w'), ensure_ascii=False, indent=1)
json.dump(groups, open(f'{base}/groups.json', 'w'), ensure_ascii=False)
print(aid, 'photos', len(photos), 'in album', sum(len(c['photos']) for c in chapters), 'best', len(best))
