"""Build albums/site from every albums/<id>/album.json."""
import csv, glob, html, json, os, re, subprocess
home = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
lib, albums, site = f'{home}/iphone-library', f'{home}/albums', os.environ.get('SITE') or f'{home}/albums/site'
rows = list(csv.DictReader(open(f'{lib}/manifest.tsv'), delimiter='\t', quoting=csv.QUOTE_NONE))
by = {r['file']: r for r in rows}

CSS = open(f'{lib}/tools/album.css').read()

def js(value):  # JSON that cannot close the surrounding <script>
    return json.dumps(value, ensure_ascii=False).replace('<', '\\u003c')

def page(title, body, root):
    return f"""<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="家族アルバム">
<meta name="theme-color" content="#fbf6ee" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#1d1916" media="(prefers-color-scheme: dark)">
<link rel="apple-touch-icon" href="{root}icon.jpg?v=2"><link rel="manifest" href="{root}app.webmanifest" crossorigin="use-credentials">
<title>{html.escape(title)}</title><style>{CSS}</style><body>{body}</body></html>"""

BOX = """<button id="up" aria-label="上へ戻る" data-en-label="Back to top">↑</button><div id="box" role="dialog" aria-label="写真" data-en-label="Photo"><div class="track"><div class="slide"></div><div class="slide"></div><div class="slide"></div></div><span id="when"></span><span id="place" hidden></span><span id="fans" hidden></span><div id="talk" role="dialog" aria-label="コメント" data-en-label="Comments"><div class="head"><b data-en="Comments">コメント</b><button type="button" id="talkx" aria-label="コメントを閉じる" data-en-label="Close comments">×</button></div><ul></ul><form><input name="who" maxlength="20" placeholder="お名前" data-en-ph="Your name" autocomplete="nickname" required><div><input name="body" maxlength="500" placeholder="ひとこと書く" data-en-ph="Write a comment" autocomplete="off" required><button data-en="Send">送る</button></div></form></div><button class="nav prev" aria-label="前へ" data-en-label="Previous">‹</button><button class="nav next" aria-label="次へ" data-en-label="Next">›</button><button class="x" aria-label="閉じる" data-en-label="Close">×</button><button id="pause" aria-label="スライドショー" data-en-label="Slideshow">▶</button><button id="save" aria-label="保存" data-en-label="Save">⤓</button><div class="strip"></div><div class="tools"><button id="like"></button><button id="say"></button><button id="add"></button><button id="swap"></button><button id="star"></button><button id="trash"></button></div></div><div id="toast" role="status"><span></span><button data-en="Undo">元に戻す</button></div><div id="pickbar"><button id="pickgo"></button><button id="pickno" data-en="Cancel">やめる</button></div>"""
I18N = '<script>' + open(f'{lib}/tools/i18n.js').read() + '</script>'
JS = BOX + I18N + '<script>' + open(f'{lib}/tools/album.js').read() + '</script>'
# English for titles, chapters and place names (family data, so it lives with the albums, not with the code)
EN = json.load(open(f'{albums}/i18n_en.json')) if os.path.exists(f'{albums}/i18n_en.json') else {}
untranslated = set()
def en(ja):
    if ja not in EN: untranslated.add(ja)
    return EN.get(ja, ja)
def tr(ja, english=None):  # attribute that i18n.js swaps in
    return f'data-en="{html.escape(english if english is not None else en(ja))}"'

def ratio(path):  # width / height, read from the JPEG header
    d = open(path, 'rb').read(); i = 2
    while d[i + 1] not in (0xC0, 0xC1, 0xC2): i += 2 + int.from_bytes(d[i + 2:i + 4], 'big')
    return round(int.from_bytes(d[i + 7:i + 9], 'big') / int.from_bytes(d[i + 5:i + 7], 'big'), 3)

def video_info(src):  # (is HDR/HLG, recorded rotation)
    j = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=color_transfer:stream_side_data=rotation', '-of', 'json', src], capture_output=True, text=True, check=True).stdout)['streams'][0]
    return j.get('color_transfer') == 'arib-std-b67', next((int(x['rotation']) for x in j.get('side_data_list', []) if 'rotation' in x), 0)

def convert_hdr(src, out, rot):  # HDR to SDR with VideoToolbox; the rotation is baked into the pixels
    turn = {-90: ',transpose=1', 90: ',transpose=2', 180: ',hflip,vflip', -180: ',hflip,vflip'}.get(rot, '')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-hwaccel', 'videotoolbox', '-hwaccel_output_format', 'videotoolbox_vld', '-noautorotate', '-display_rotation', '0', '-i', src, '-map', '0:v:0', '-map', '0:a:0?',
                    '-vf', 'scale_vt=w=1280:h=720:color_matrix=bt709:color_primaries=bt709:color_transfer=bt709,hwdownload,format=p010le,format=yuv420p' + turn,
                    '-c:v', 'libx264', '-crf', '23', '-c:a', 'aac', '-b:a', '96k', out], check=True)

def count_en(data):
    p, v = sum(len(c['photos']) for c in data), sum(len(c['videos']) for c in data)
    return f"{p} photo{'s' * (p != 1)}" + (f" · {v} video{'s' * (v != 1)}" if v else '')

cards = []
middleware = os.path.join(os.path.dirname(os.path.realpath(__file__)), '../../albums/web/functions/_middleware.js')
PRIVATE = re.findall(r"'([a-z0-9]+)'", re.search(r'const PRIVATE = \[(.*?)\];', open(middleware).read())[1])
for conf in sorted(glob.glob(f"{albums}/{os.environ.get('ONLY') or '*'}/album.json")):
    a = json.load(open(conf)); aid = os.path.basename(os.path.dirname(conf)); out = f'{site}/{aid}'
    for d in ('img', 'mid', 'thumb', 'video'): os.makedirs(f'{out}/{d}', exist_ok=True)
    jobs, data = [], []
    for c in a['chapters']:
        ps, vs = [], []
        for f in c['photos']:
            name = os.path.splitext(f)[0] + '.jpg'
            for d, px in (('img', 1800), ('thumb', 400)):
                if not os.path.exists(f'{out}/{d}/{name}'): jobs.append(f"{lib}/originals/{f}\t{out}/{d}/{name}\t{px}")
            ps.append({'f': name, 'best': f in a['best']})
        for f in c.get('videos', []):
            v = os.path.splitext(f)[0]; mp4 = f'{out}/video/{v}.mp4'
            if not os.path.exists(mp4):
                tmp = f'{out}/video/{v}.tmp.mov'
                hdr, rot = video_info(f'{lib}/originals/{f}')
                if hdr: convert_hdr(f'{lib}/originals/{f}', tmp, rot)
                else: subprocess.run(['avconvert', '-s', f'{lib}/originals/{f}', '-o', tmp, '-p', 'Preset1280x720', '--replace'], check=True, capture_output=True)
                subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', tmp, '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-c', 'copy', '-movflags', '+faststart', mp4], check=True)
                os.remove(tmp)
                turn = a.get('rotate', {}).get(f)
                if turn is not None:
                    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', mp4, '-vf', f'transpose={turn}', '-c:v', 'libx264', '-crf', '21', '-c:a', 'copy', '-movflags', '+faststart', tmp.replace('.mov', '.mp4')], check=True)
                    os.replace(tmp.replace('.mov', '.mp4'), mp4)
                if os.path.getsize(mp4) > 24 * 2**20:  # Cloudflare Pages caps a file at 25 MiB
                    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4], capture_output=True, text=True).stdout)
                    rate = str(int(21 * 8 * 2**20 / dur) - 130000)
                    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', mp4, *(['-vf', "scale='if(gt(iw,ih),-2,480)':'if(gt(iw,ih),480,-2)'"] if int(rate) < 1200000 else []), '-c:v', 'libx264', '-b:v', rate, '-maxrate', rate, '-bufsize', rate, '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', tmp.replace('.mov', '.mp4')], check=True)
                    os.replace(tmp.replace('.mov', '.mp4'), mp4)
                subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', str(a.get('poster', {}).get(f, 0)), '-i', mp4, '-frames:v', '1', f'{out}/video/{v}.jpg'], check=True)
            vs.append(v)
        data.append({'title': c['title'], 'en': en(c['title']), 'photos': ps, 'videos': vs})
    gfile = os.path.join(os.path.dirname(conf), 'groups.json'); scenes = []
    if os.path.exists(gfile):
        groups = json.load(open(gfile))
        for g in groups:
            for i in g['items']:
                for d, px in (('img', 1600), ('thumb', 400)):
                    if not os.path.exists(f"{out}/{d}/{i['img']}"): jobs.append(f"{lib}/originals/{i['f']}\t{out}/{d}/{i['img']}\t{px}")
            scenes.append({'id': g['items'][0]['f'], 'chapter': g['chapter'], 'files': {i['f']: i['img'] for i in g['items']}})
        tpl = open(f'{lib}/tools/shared-picker.html').read()
        open(f'{out}/pick.html', 'w').write(tpl.replace('__I18N__', I18N).replace('__TITLE_EN__', html.escape(en(a['title']))).replace('__TITLE__', html.escape(a['title'])).replace('__ID__', aid).replace('__DATA__', js(groups)))
    jobs = list(dict.fromkeys(jobs))
    used = {p['f'] for c in data for p in c['photos']} | {n for s in scenes for n in s['files'].values()}
    for d in ('img', 'thumb'):
        for n in os.listdir(f'{out}/{d}'):
            if n not in used: os.remove(f'{out}/{d}/{n}')
    keep = {f'{v}.{e}' for c in data for v in c['videos'] for e in ('mp4', 'jpg')}
    for n in os.listdir(f'{out}/video'):
        if n not in keep: os.remove(f'{out}/video/{n}')
    r = subprocess.run([f'{lib}/tools/resize'], input=''.join(j + '\n' for j in jobs), text=True, capture_output=True, check=True)
    if r.stdout: print(r.stdout)
    # mid-size copies for large tiles and the picker, made from img/ (much faster than from the originals)
    for n in os.listdir(f'{out}/mid'):
        if n not in used: os.remove(f'{out}/mid/{n}')
    mids = ''.join(f"{out}/img/{n}\t{out}/mid/{n}\t800\n" for n in sorted(used) if not os.path.exists(f'{out}/mid/{n}'))
    if mids: subprocess.run([f'{lib}/tools/resize'], input=mids, text=True, capture_output=True, check=True)
    cover = os.path.splitext(a['cover'])[0] + '.jpg'
    pfile = os.path.join(os.path.dirname(conf), 'places.json')
    places = {k: v for k, v in (json.load(open(pfile)) if os.path.exists(pfile) else {}).items() if k in used}
    body = (f"<div class='hero'><img src='img/{html.escape(cover)}' alt=''><a class='back' href='../index.html' data-en='‹ All albums'>‹ アルバム一覧</a><button class='lang'></button>"
            f"<div class='cap'><h1 {tr(a['title'])}>{html.escape(a['title'])}</h1><p {tr(a['subtitle'])}>{html.escape(a['subtitle'])}</p></div></div>"
            "<div class='bar'><div class='row'><div class='tabs'><button data-tab='all'><span data-en='Album'>ぜんぶ</span><small></small></button><button data-tab='full'><span data-en='All'>全写真</span><small></small></button><button data-tab='best'><span data-en='Best'>ベスト</span><small></small></button><button data-tab='video'><span data-en='Videos'>動画</span><small></small></button><button data-tab='rest'><span data-en='Others'>未収録</span><small></small></button></div>"
            "<button class='pill' id='play' aria-label='スライドショー' data-en-label='Slideshow'>▶</button></div><nav class='chips'></nav></div><div class='wrap'><div id='main'></div>"
            + (f"<div class='foot'><a class='pill' href='pick.html' data-en='📷 Pick photos together'>📷 みんなで写真を選ぶ</a></div>" if scenes else '') + "</div>"
            f"<script>const RATIO={js({n: ratio(f'{out}/thumb/{n}') for n in sorted(used)})};</script>"
            f"<script>const DATA={js(data)};const AID={js(aid)},SCENES={js(scenes)},PLACES={js(places)},PLACES_EN={js({v: en(v) for v in places.values()})}</script>" + JS)
    open(f'{out}/index.html', 'w').write(page(a['title'], body, '../'))
    assert bool(a.get('private')) == (aid in PRIVATE), f'{aid}: "private" in album.json and PRIVATE in _middleware.js disagree'
    cards.append((a['order'], f"<a {'data-private ' if a.get('private') else ''}href='{aid}/index.html'><img src='{aid}/img/{html.escape(cover)}' alt=''><div class='t'><h2 {tr(a['title'])}>{html.escape(a['title'])}</h2><p {tr(a['subtitle'])}>{html.escape(a['subtitle'])}</p><p class='n' {tr(None, count_en(data))}>写真 {sum(len(c['photos']) for c in data)}枚" + (f"・動画 {sum(len(c['videos']) for c in data)}本" if any(c['videos'] for c in data) else '') + f"</p></div></a>", f'{out}/img/{cover}', bool(a.get('private'))))
cards.sort()
open(f'{site}/index.html', 'w').write(page('家族アルバム', "<div class='wrap'><button class='lang'></button><header class='top'><h1 data-en='Family Album'>家族アルバム</h1><p data-en='Our memories'>わが家の思い出</p></header><div class='cards'>" + ''.join(c[1] for c in cards) + "</div><div class='foot'><a class='out-link' href='/cdn-cgi/access/logout' onclick=\"if(!confirm(T('ログアウトしますか？','Sign out?')))return false;try{localStorage.removeItem('who')}catch(e){}\" data-en='Sign out'>ログアウト</a></div></div>" + I18N, ''))
if os.path.exists(f'{albums}/icon-source.jpg'):  # the home-screen icon
    subprocess.run(['cp', f'{albums}/icon-source.jpg', f'{site}/icon.jpg'], check=True)
else:
    subprocess.run(['sips', '-Z', '700', next(c[2] for c in cards if not c[3]), '--out', f'{site}/icon.jpg'], check=True, capture_output=True)
    subprocess.run(['sips', '-c', '512', '512', f'{site}/icon.jpg'], check=True, capture_output=True)
json.dump({'name': '家族アルバム', 'short_name': 'アルバム', 'start_url': './index.html', 'display': 'standalone', 'background_color': '#fbf6ee',
           'icons': [{'src': 'icon.jpg?v=2', 'sizes': '512x512', 'type': 'image/jpeg'}]}, open(f'{site}/app.webmanifest', 'w'), ensure_ascii=False)
if untranslated: print('no English for:', ', '.join(sorted(untranslated)))
print('built', len(cards), 'album(s)')
