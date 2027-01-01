const ALBUM = /^[a-z0-9]+$/, FILE = /^[\w .()-]{1,120}$/;
const str = (re, v) => typeof v === 'string' && re.test(v);

export async function onRequestGet({ request, env }) {
  const album = new URL(request.url).searchParams.get('album') ?? '';
  if (!ALBUM.test(album)) return new Response('Bad request', { status: 400 });
  const { results } = await env.DB.prepare(
    'SELECT photo, gone FROM trash WHERE id IN (SELECT MAX(id) FROM trash WHERE album = ? GROUP BY photo)').bind(album).all();
  return Response.json({ trash: results.filter(r => r.gone).map(r => r.photo) });
}

export async function onRequestPost({ request, env, data }) {
  const origin = request.headers.get('Origin');
  if (!request.headers.get('content-type')?.startsWith('application/json') || (origin && origin !== new URL(request.url).origin))
    return new Response('Forbidden', { status: 403 });
  const b = await request.json().catch(() => null);
  if (!b || !str(ALBUM, b.album) || typeof b.gone !== 'boolean' || !Array.isArray(b.photos) || !b.photos.length || b.photos.length > 100
    || !b.photos.every(f => str(FILE, f))) return new Response('Bad request', { status: 400 });
  const insert = env.DB.prepare('INSERT INTO trash (album, photo, gone, by) VALUES (?, ?, ?, ?)');
  await env.DB.batch(b.photos.map(f => insert.bind(b.album, f, b.gone ? 1 : 0, data.user)));
  return Response.json({ by: data.user });
}
