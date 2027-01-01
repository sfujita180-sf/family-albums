const ALBUM = /^[a-z0-9]+$/, FILE = /^[\w .()-]{1,120}$/;
const str = (re, v) => typeof v === 'string' && re.test(v);

export async function onRequestGet({ request, env }) {
  const album = new URL(request.url).searchParams.get('album') ?? '';
  if (!ALBUM.test(album)) return new Response('Bad request', { status: 400 });
  const { results } = await env.DB.prepare(
    'SELECT photo, best, by, at FROM stars WHERE id IN (SELECT MAX(id) FROM stars WHERE album = ? GROUP BY photo)').bind(album).all();
  return Response.json({ stars: results.map(r => ({ ...r, best: !!r.best })) });
}

export async function onRequestPost({ request, env, data }) {
  const origin = request.headers.get('Origin');
  if (!request.headers.get('content-type')?.startsWith('application/json') || (origin && origin !== new URL(request.url).origin))
    return new Response('Forbidden', { status: 403 });
  const b = await request.json().catch(() => null);
  if (!b || !str(ALBUM, b.album) || !str(FILE, b.photo) || typeof b.best !== 'boolean') return new Response('Bad request', { status: 400 });
  await env.DB.prepare('INSERT INTO stars (album, photo, best, by) VALUES (?, ?, ?, ?)').bind(b.album, b.photo, b.best ? 1 : 0, data.user).run();
  return Response.json({ by: data.user });
}
