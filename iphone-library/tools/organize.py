"""Move inbox/ files to originals/YYYY-MM-DD_HHMMSS_name and keep manifest.tsv. Never overwrites."""
import csv, os, collections, re, time
lib = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
man = f'{lib}/manifest.tsv'
read = lambda f: list(csv.DictReader(open(f), delimiter='\t', quoting=csv.QUOTE_NONE)) if os.path.exists(f) else []
old_rows = read(man)
rows = read(f'{lib}/incoming.tsv')
os.makedirs(f'{lib}/originals', exist_ok=True)
# Live Photo movies and AAE sidecars share the photo's stem, so they take the photo's time.
photo = {os.path.splitext(r['file'])[0]: r for r in rows if r['kind'] == 'photo' and r['date_source'] == 'exif'}
dogs = {}
if os.path.exists(f'{lib}/dogs.tsv'):
    dogs = dict(l.rstrip('\n').split('\t') for l in open(f'{lib}/dogs.tsv') if l.strip())
moved = 0
for r in rows:
    # the date becomes part of a file name: anything but the exact shape falls back to the file's own time
    if not re.fullmatch(r'\d{4}-\d\d-\d\d \d\d:\d\d:\d\d', r['taken']):
        r['taken'] = time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(os.path.getmtime(f"{lib}/inbox/{r['file']}")))
        r['date_source'] = 'file'
    old = r['file']
    stem, ext = os.path.splitext(old)
    p = photo.get(stem.replace('IMG_O', 'IMG_') if ext.lower() == '.aae' else stem)
    if p and (ext.lower() == '.aae' or (r['kind'] == 'video' and r['taken'][:10] == p['taken'][:10])):
        r['taken'] = p['taken']
    new = r['taken'].replace(' ', '_').replace(':', '') + '_' + old
    src, dst = f'{lib}/inbox/{old}', f'{lib}/originals/{new}'
    if os.path.exists(src) and not os.path.exists(dst):
        os.rename(src, dst)
        r['original'], r['file'], r['status'] = old, new, 'new'
        if old in dogs: dogs[new] = dogs.pop(old)
        moved += 1
cols = ['file', 'original', 'kind', 'taken', 'lat', 'lon', 'bytes', 'date_source', 'status']
with open(man, 'w', newline='') as f:
    w = csv.DictWriter(f, cols, delimiter='\t', quoting=csv.QUOTE_NONE, lineterminator='\n', extrasaction='ignore')
    w.writeheader(); w.writerows(old_rows + [r for r in rows if r.get('original')])
with open(f'{lib}/dogs.tsv', 'w') as f:
    f.writelines(f'{k}\t{v}\n' for k, v in dogs.items())
print('moved', moved, 'left in inbox', len(os.listdir(f'{lib}/inbox')))
print('by year', sorted(collections.Counter(r['taken'][:4] for r in rows).items()))
print('date from file time only', sum(r['date_source'] == 'file' and r['kind'] != 'other' for r in rows))
