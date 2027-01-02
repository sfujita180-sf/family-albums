"""List duplicate pictures among everything the albums use. Writes dups.json {dropped: kept}."""
import csv, glob, hashlib, json, os, subprocess, itertools
home = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); lib = f'{home}/iphone-library'
meta = {r['file']: r for r in csv.DictReader(open(f'{lib}/manifest.tsv'), delimiter='\t', quoting=csv.QUOTE_NONE)}
files = set()
for conf in glob.glob(f'{home}/albums/*/album.json'):
    files |= {f for c in json.load(open(conf))['chapters'] for f in c['photos']}
    g = os.path.join(os.path.dirname(conf), 'groups.json')
    if os.path.exists(g): files |= {i['f'] for x in json.load(open(g)) for i in x['items']}
res = subprocess.run([f'{lib}/tools/tiny'], input=''.join(f'{lib}/originals/{f}\n' for f in sorted(files)), capture_output=True, text=True, check=True).stdout
info = {}
for line in res.splitlines():
    p, size, hx = line.split('\t'); f = os.path.basename(p)
    w, h = map(int, size.split('x'))
    info[f] = (w / h, bytes.fromhex(hx), hashlib.sha256(open(p, 'rb').read()).hexdigest())
rank = lambda f: ('_IMG_E' in f, meta[f]['date_source'] == 'exif', int(meta[f]['bytes']))
drop = {}
for a, b in itertools.combinations(sorted(info, key=rank, reverse=True), 2):
    if a in drop or b in drop: continue
    (ra, pa, ha), (rb, pb, hb) = info[a], info[b]
    same_file = ha == hb
    if not same_file:
        if abs(ra - rb) > 0.02: continue
        diff = sum(abs(x - y) for x, y in zip(pa, pb)) / 1024
        resaved = meta[b]['date_source'] == 'file' or meta[a]['taken'] == meta[b]['taken']
        if not (resaved and diff < 3): continue
    drop[b] = a
json.dump(drop, open(f'{lib}/dups.json', 'w'), indent=1)
print(len(info), 'pictures checked,', len(drop), 'duplicates')
for b, a in drop.items(): print(' drop', b, ' keep', a)
