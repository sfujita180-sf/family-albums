const ALBUM = /^[a-z0-9]+$/, FILE = /^[\w .()-]{1,120}$/;
const str = (re, v) => typeof v === 'string' && re.test(v);
// A like saved without a name borrows the one its account last used on a comment.
const SELECT = `SELECT photo, by, by = ?1 AS mine, COALESCE(NULLIF(name, ''), (SELECT c.name FROM comments c WHERE c.by = likes.by ORDER BY c.id DESC LIMIT 1), '家族') AS name
  FROM likes WHERE album = ?2`;

function summary(rows, names) {
  const out = Object.create(null);
  for (const r of rows) {
    const h = out[r.photo] ||= { photo: r.photo, n: 0, mine: false, names: [] };
    h.n++; h.mine ||= !!r.mine; h.names.push(r.name === '家族' && Object.hasOwn(names, r.by) && names[r.by] || r.name);
  }
  return Object.values(out);
}

export async function onRequestGet({ request, env, data }) {
  const album = new URL(request.url).searchParams.get('album') ?? '';
  if (!ALBUM.test(album)) return new Response('Bad request', { status: 400 });
  const { results } = await env.DB.prepare(SELECT + ' ORDER BY at').bind(data.user, album).all();
  return Response.json({ likes: summary(results, data.names), me: data.name }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function onRequestPost({ request, env, data }) {
  const origin = request.headers.get('Origin');
  if (!request.headers.get('content-type')?.startsWith('application/json') || (origin && origin !== new URL(request.url).origin))
    return new Response('Forbidden', { status: 403 });
  const b = await request.json().catch(() => null);
  const name = (typeof b?.name === 'string' && b.name.trim()) || data.name;
  if (!b || !str(ALBUM, b.album) || !str(FILE, b.photo) || typeof b.on !== 'boolean' || name.length > 20) return new Response('Bad request', { status: 400 });
  if (b.on) {
    await env.DB.prepare('INSERT OR IGNORE INTO likes (album, photo, by) VALUES (?, ?, ?)').bind(b.album, b.photo, data.user).run();
    // the newest name applies to all of this account's likes
    if (name) await env.DB.prepare('UPDATE likes SET name = ? WHERE by = ?').bind(name, data.user).run();
  } else await env.DB.prepare('DELETE FROM likes WHERE album = ? AND photo = ? AND by = ?').bind(b.album, b.photo, data.user).run();
  const { results } = await env.DB.prepare(SELECT + ' AND photo = ?3 ORDER BY at').bind(data.user, b.album, b.photo).all();
  return Response.json(summary(results, data.names)[0] || { photo: b.photo, n: 0, mine: false, names: [] });
}
