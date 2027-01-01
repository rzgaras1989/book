// v57: the teacher's recorded explanations (MP3), one per question. Nothing here is public:
// every request is checked by the database with the caller's own token. Binding: MEDIA = Workers KV.
// The two values below are the same public address and public key the app itself carries.
const SB_URL = 'https://ciooldolbkqfluyeaegr.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNpb29sZG9sYmtxZmx1eWVhZWdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgxNzcwNTgsImV4cCI6MjA5Mzc1MzA1OH0.4-nEmotcB-PC0jn0zcZEP-Cuew6ZA-p1ByWvy1_LESA';
const ORIGINS = ['https://rzgaras1989.github.io', 'https://bankizerin.pages.dev'];
const MAX = 8 * 1024 * 1024;

function headers(request, extra) {
  const h = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin', ...extra };
  const o = request.headers.get('Origin') || '';
  if (ORIGINS.includes(o)) {
    h['Access-Control-Allow-Origin'] = o;
    h['Access-Control-Allow-Methods'] = 'GET, PUT, DELETE, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'x-qb-pass, x-qb-tok, x-qb-secs, content-type';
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
  const path = [].concat(params.path || []), id = path[0] || '';
  if (path.length !== 1 || !/^[A-Za-z0-9_-]{1,60}$/.test(id)) return json(request, { error: 'notfound' }, 404);
  const pass = request.headers.get('x-qb-pass'), tok = request.headers.get('x-qb-tok');
  try {
    if (request.method === 'GET') {
      const r = await rpc(env, 'qb_voice_open', { p_qid: id, p_pass: pass, p_tok: tok });
      if (!r || !r.ok) return json(request, { error: (r && r.error) || 'forbidden' }, r && r.error === 'notfound' ? 404 : 403);
      const body = env.MEDIA ? await env.MEDIA.get(r.file, 'arrayBuffer') : null;
      if (!body) return json(request, { error: 'missing' }, 404);
      return new Response(body, { headers: headers(request, { 'Content-Type': 'audio/mpeg', 'Content-Length': String(body.byteLength) }) });
    }
    if (request.method === 'PUT') {
      const c = await rpc(env, 'qb_media_can_upload', { p_pass: pass });
      if (!c || !c.ok) return json(request, { error: 'auth' }, 403);
      if (!env.MEDIA) return json(request, { error: 'nostore' }, 503);
      if (Number(request.headers.get('Content-Length') || 0) > MAX) return json(request, { error: 'big' }, 413);
      const buf = await request.arrayBuffer(), b = new Uint8Array(buf, 0, Math.min(3, buf.byteLength));
      if (!buf.byteLength || buf.byteLength > MAX) return json(request, { error: 'big' }, 413);
      if (!((b[0] === 0xff && (b[1] & 0xe0) === 0xe0) || (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33))) return json(request, { error: 'notmp3' }, 415);
      const key = 'a/' + [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
      await env.MEDIA.put(key, buf);
      const secs = Math.min(3600, Math.max(0, Number(request.headers.get('x-qb-secs')) | 0));
      const s = await rpc(env, 'qb_voice_save', { p_pass: pass, p_qid: id, p_file: key, p_size: buf.byteLength, p_secs: secs });
      if (!s || !s.ok) { await env.MEDIA.delete(key); return json(request, { error: (s && s.error) || 'auth' }, 403); }
      if (s.old) await env.MEDIA.delete(s.old);       // a new recording takes the place of the old one
      return json(request, { ok: true, t: s.t });
    }
    if (request.method === 'DELETE') {
      const s = await rpc(env, 'qb_voice_remove', { p_pass: pass, p_qid: id });
      return s && s.ok ? json(request, { ok: true }) : json(request, { error: 'auth' }, 403);
    }
    return json(request, { error: 'notfound' }, 404);
  } catch (e) {
    return json(request, { error: 'server' }, 502);
  }
}
