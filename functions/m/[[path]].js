// v47: serves and receives the animation / video files (Cloudflare Pages Function). Nothing here is public:
// every request is checked by the database (qb_media_open / qb_media_can_upload) with the caller's own token.
// Bindings: MEDIA = Workers KV (animations) · VIDEOS = R2 bucket (short videos, optional until it is switched on).
// The two values below are the same public address and public key the app itself carries.
const SB_URL = 'https://ciooldolbkqfluyeaegr.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNpb29sZG9sYmtxZmx1eWVhZWdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgxNzcwNTgsImV4cCI6MjA5Mzc1MzA1OH0.4-nEmotcB-PC0jn0zcZEP-Cuew6ZA-p1ByWvy1_LESA';
const ORIGINS = ['https://rzgaras1989.github.io', 'https://bankizerin.pages.dev'];
const MAX_ANIM = 25 * 1024 * 1024;   // the largest value Workers KV keeps
const MAX_VIDEO = 95 * 1024 * 1024;  // under the 100 MB request limit

function headers(request, extra) {
  const h = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin', ...extra };
  const o = request.headers.get('Origin') || '';
  if (ORIGINS.includes(o)) {
    h['Access-Control-Allow-Origin'] = o;
    h['Access-Control-Allow-Methods'] = 'GET, PUT, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'x-qb-pass, x-qb-tok, content-type';
    h['Access-Control-Expose-Headers'] = 'content-length';
    h['Access-Control-Max-Age'] = '86400';
  }
  return h;
}
const json = (request, obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: headers(request, { 'Content-Type': 'application/json' }) });

async function rpc(env, fn, args) {
  const key = env.SB_KEY || SB_KEY;
  const r = await fetch((env.SB_URL || SB_URL) + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error('db ' + r.status);
  return r.json();
}

export async function onRequest({ request, env, params }) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: headers(request) });
  const path = [].concat(params.path || []);
  const pass = request.headers.get('x-qb-pass'), tok = request.headers.get('x-qb-tok');
  try {
    if (request.method === 'GET' && path.length >= 1 && path.length <= 2 && /^m[0-9a-f]{16}$/.test(path[0]) && (path.length === 1 || /^\d{1,2}$/.test(path[1]))) {
      const r = await rpc(env, 'qb_media_open', { p_id: path[0], p_pass: pass, p_tok: tok, p_lib: path.length === 2 ? Number(path[1]) : null });
      if (!r || !r.ok) return json(request, { error: (r && r.error) || 'forbidden' }, r && r.error === 'notfound' ? 404 : 403);
      let body = null, size = null;
      if (r.file.startsWith('v/')) { const o = env.VIDEOS && await env.VIDEOS.get(r.file); if (o) { body = o.body; size = o.size; } }
      else if (env.MEDIA) { const b = await env.MEDIA.get(r.file, 'arrayBuffer'); if (b) { body = b; size = b.byteLength; } }
      if (!body) return json(request, { error: 'missing' }, 404);
      // never served as a page: opening the address by hand gives nothing, and the app reads the bytes itself
      return new Response(body, { headers: headers(request, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment', 'Content-Length': String(size) }) });
    }
    if (request.method === 'PUT' && path.length === 1 && (path[0] === 'anim' || path[0] === 'video')) {
      const video = path[0] === 'video';
      const c = await rpc(env, 'qb_media_can_upload', { p_pass: pass });
      if (!c || !c.ok) return json(request, { error: 'auth' }, 403);
      if (video && !env.VIDEOS) return json(request, { error: 'novideo' }, 503);
      if (!video && !env.MEDIA) return json(request, { error: 'nostore' }, 503);
      if (Number(request.headers.get('Content-Length') || 0) > (video ? MAX_VIDEO : MAX_ANIM)) return json(request, { error: 'big' }, 413);
      const key = (video ? 'v/' : 'f/') + [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
      if (video) { const o = await env.VIDEOS.put(key, request.body); return json(request, { ok: true, file: key, size: o.size }); }
      const buf = await request.arrayBuffer();
      if (!buf.byteLength || buf.byteLength > MAX_ANIM) return json(request, { error: 'big' }, 413);
      await env.MEDIA.put(key, buf);
      return json(request, { ok: true, file: key, size: buf.byteLength });
    }
    return json(request, { error: 'notfound' }, 404);
  } catch (e) {
    return json(request, { error: 'server' }, 502);
  }
}
