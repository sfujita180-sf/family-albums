const ALBUM = /^[a-z0-9]+$/, FILE = /^[\w .()-]{1,120}$/;
const str = (re, v) => typeof v === 'string' && re.test(v);
const text = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

export async function onRequestGet({ request, env, data }) {
  const album = new URL(request.url).searchParams.get('album') ?? '';
  if (!ALBUM.test(album)) return new Response('Bad request', { status: 400 });
  const { results } = await env.DB.prepare('SELECT id, photo, name, body, by, at FROM comments WHERE album = ? AND deleted = 0 ORDER BY id').bind(album).all();
  // "mine" decides who sees the delete button; the account behind a comment is not sent out
  return Response.json({ comments: results.map(({ by, ...c }) => ({ ...c, mine: data.owner || by === data.user })) }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function onRequestPost({ request, env, data }) {
  const origin = request.headers.get('Origin');
  if (!request.headers.get('content-type')?.startsWith('application/json') || (origin && origin !== new URL(request.url).origin))
    return new Response('Forbidden', { status: 403 });
  const b = await request.json().catch(() => null);
  if (!b || !str(ALBUM, b.album)) return new Response('Bad request', { status: 400 });
  if (Number.isInteger(b.remove)) {
    await env.DB.prepare('UPDATE comments SET deleted = 1 WHERE id = ? AND album = ? AND (by = ? OR ?)').bind(b.remove, b.album, data.user, data.owner ? 1 : 0).run();
    return Response.json({ ok: true });
  }
  if (!str(FILE, b.photo) || !text(b.name, 20) || !text(b.body, 500)) return new Response('Bad request', { status: 400 });
  const r = await env.DB.prepare('INSERT INTO comments (album, photo, name, body, by) VALUES (?, ?, ?, ?, ?) RETURNING id, photo, name, body, at')
    .bind(b.album, b.photo, b.name.trim(), b.body.trim(), data.user).first();
  return Response.json({ ...r, mine: true });
}
