// Fails closed: without a valid Cloudflare Access token nothing is served, except on localhost.
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const json = s => JSON.parse(new TextDecoder().decode(b64(s)));

async function verify(token, env) {
  const [h, p, sig] = token.split('.');
  const { kid } = json(h), claims = json(p);
  const issuer = `https://${env.ACCESS_TEAM}.cloudflareaccess.com`;
  if (claims.iss !== issuer || ![].concat(claims.aud).includes(env.ACCESS_AUD) || claims.exp * 1000 < Date.now()) return null;
  const { keys } = await (await fetch(`${issuer}/cdn-cgi/access/certs`)).json();
  const jwk = keys.find(k => k.kid === kid);
  if (!jwk) return null;
  const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const key = await crypto.subtle.importKey('jwk', jwk, alg, false, ['verify']);
  return (await crypto.subtle.verify(alg, key, b64(sig), new TextEncoder().encode(`${h}.${p}`))) ? claims.email : null;
}

// Albums only env.OWNER may open. Fails closed when OWNER is unset.
const PRIVATE = ['dad'];

async function wanted(request) {
  if (request.method === 'GET' || request.method === 'HEAD') return new URL(request.url).searchParams.get('album');
  const album = (await request.clone().json().catch(() => null))?.album;
  return typeof album === 'string' ? album : null;
}

function secure(res) {
  const out = new Response(res.body, res);
  out.headers.set('X-Content-Type-Options', 'nosniff');
  out.headers.set('X-Frame-Options', 'DENY');
  out.headers.set('Content-Security-Policy', "frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
  out.headers.set('Referrer-Policy', 'same-origin');
  return out;
}

export async function onRequest({ request, env, next, data }) {
  const host = new URL(request.url).hostname;
  let email;
  // DEV_EMAIL lets a local run pretend to be another family member.
  if (!env.ACCESS_AUD && (host === 'localhost' || host === '127.0.0.1')) { data.user = env.DEV_EMAIL ? env.DEV_EMAIL.split('@')[0] : 'local'; email = env.DEV_EMAIL || env.OWNER; }
  else {
    const token = request.headers.get('Cf-Access-Jwt-Assertion');
    email = token && env.ACCESS_TEAM && env.ACCESS_AUD ? await verify(token, env).catch(() => null) : null;
    if (!email) return new Response('Forbidden', { status: 403 });
    data.user = email.split('@')[0];
  }
  const owner = !!env.OWNER && email?.toLowerCase() === env.OWNER.toLowerCase();
  data.owner = owner;
  try { data.names = JSON.parse(env.NAMES || '{}'); } catch { data.names = {}; }
  data.name = Object.hasOwn(data.names, data.user) ? data.names[data.user] : '';
  // The asset server decodes %2F and resolves "..", so refuse those spellings, then look at every segment.
  const raw = new URL(request.url).pathname;
  let path;
  try { path = decodeURIComponent(raw).toLowerCase(); }
  catch { return new Response('Bad request', { status: 400 }); }
  if (/%(2f|5c|25)/i.test(raw) || /\\|(^|\/)\.\.?(\/|$)/.test(path)) return new Response('Bad request', { status: 400 });
  path = path.replace(/\/+/g, '/');
  if (!owner && (path.split('/').some(s => PRIVATE.includes(s.split('.')[0])) || (path.startsWith('/api/') && PRIVATE.includes(await wanted(request, path)))))
    return new Response('Not found', { status: 404 });
  const media = /\/(img|mid|thumb|video)\//.test(path);
  if (!media) request.headers.has('range') && (request = new Request(request, { headers: [...request.headers].filter(([k]) => !/^(range|if-range)$/i.test(k)) }));
  const res = secure(await next(request));
  // Any HTML may be the top page (unknown paths fall back to it), so strip private cards from all of it.
  if (res.headers.get('content-type')?.startsWith('text/html')) {
    const page = owner ? new Response(res.body, res) : new HTMLRewriter().on('a[data-private]', { element: e => e.remove() }).transform(res);
    const out = new Response(page.body, page);
    out.headers.set('Cache-Control', 'private, no-store');
    out.headers.delete('ETag');
    return out;
  }
  if (![200, 206, 304].includes(res.status) || !media) return res;
  const cached = new Response(res.body, res);
  cached.headers.set('Cache-Control', 'private, max-age=604800');
  return cached;
}
