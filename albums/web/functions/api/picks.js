const ALBUM = /^[a-z0-9]+$/, FILE = /^[\w .()-]{1,120}$/;
const str = (re, v) => typeof v === 'string' && re.test(v);
const files = a => Array.isArray(a) && a.length <= 300 && a.every(f => str(FILE, f));

export async function onRequestGet({ request, env }) {
  const album = new URL(request.url).searchParams.get('album') ?? '';
  if (!ALBUM.test(album)) return new Response('Bad request', { status: 400 });
  const { results } = await env.DB.prepare(
    'SELECT scene, sel, star, by, at FROM picks WHERE id IN (SELECT MAX(id) FROM picks WHERE album = ? GROUP BY scene)').bind(album).all();
  return Response.json({ picks: results.map(r => ({ scene: r.scene, on: JSON.parse(r.sel), star: JSON.parse(r.star), by: r.by, at: r.at })) });
}

export async function onRequestPost({ request, env, data }) {
  const origin = request.headers.get('Origin');
  if (!request.headers.get('content-type')?.startsWith('application/json') || (origin && origin !== new URL(request.url).origin))
    return new Response('Forbidden', { status: 403 });
  const b = await request.json().catch(() => null);
  if (!b || !str(ALBUM, b.album) || !str(FILE, b.scene) || !files(b.on) || !files(b.star)) return new Response('Bad request', { status: 400 });
  await env.DB.prepare('INSERT INTO picks (album, scene, sel, star, by) VALUES (?, ?, ?, ?, ?)')
    .bind(b.album, b.scene, JSON.stringify(b.on), JSON.stringify(b.star), data.user).run();
  return Response.json({ by: data.user });
}
