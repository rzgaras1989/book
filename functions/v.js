// v54: turns a short Sorani text into speech (Cloudflare Pages Function at /v).
// The text is sent to KurdishTTS with the key kept here as a secret (KURDISHTTS_KEY), and the sound is kept in KV under a fingerprint
// of the text + voice, so each text is paid for once and an edited question is simply a new text.
// Trial: the owner only (the database checks the admin token). Bindings: MEDIA = Workers KV.
const SB_URL = 'https://ciooldolbkqfluyeaegr.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNpb29sZG9sYmtxZmx1eWVhZWdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgxNzcwNTgsImV4cCI6MjA5Mzc1MzA1OH0.4-nEmotcB-PC0jn0zcZEP-Cuew6ZA-p1ByWvy1_LESA';
const ORIGINS = ['https://rzgaras1989.github.io', 'https://bankizerin.pages.dev'];
const VOICES = { sorani_85: 'v3', sorani_214: 'v3', sorani_1: 'v4', sorani_986: 'v4' };   // the Sorani voices of the free plan
const MAX_TEXT = 450;                                                                      // the free plan takes 500 per request

function headers(request, extra) {
  const h = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin', ...extra };
  const o = request.headers.get('Origin') || '';
  if (ORIGINS.includes(o)) {
    h['Access-Control-Allow-Origin'] = o;
    h['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'x-qb-pass, content-type';
    h['Access-Control-Max-Age'] = '86400';
  }
  return h;
}
const json = (request, obj, status) => new Response(JSON.stringify(obj), { status, headers: headers(request, { 'Content-Type': 'application/json' }) });
const audio = (request, body) => new Response(body, { headers: headers(request, { 'Content-Type': 'audio/mpeg' }) });

async function isOwner(env, pass) {
  if (!pass) return false;
  const key = env.SB_KEY || SB_KEY;
  const r = await fetch((env.SB_URL || SB_URL) + '/rest/v1/rpc/qb_media_can_upload', { method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_pass: pass }) });
  if (!r.ok) throw new Error('db ' + r.status);
  const j = await r.json();
  return !!(j && j.ok);
}

export async function onRequest({ request, env }) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: headers(request) });
  if (request.method !== 'POST') return json(request, { error: 'notfound' }, 404);
  try {
    let body;
    try { body = await request.json(); } catch (e) { return json(request, { error: 'bad' }, 400); }
    const text = String((body && body.text) || '').trim(), voice = String((body && body.voice) || 'sorani_85');
    if (!text || text.length > MAX_TEXT || !Object.prototype.hasOwnProperty.call(VOICES, voice)) return json(request, { error: 'bad' }, 400);
    if (!(await isOwner(env, request.headers.get('x-qb-pass')))) return json(request, { error: 'auth' }, 403);
    if (!env.KURDISHTTS_KEY) return json(request, { error: 'nokey' }, 503);
    const dig = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(voice + '\n' + text));
    const id = 'tts/' + [...new Uint8Array(dig)].map(b => b.toString(16).padStart(2, '0')).join('');
    if (env.MEDIA) { const hit = await env.MEDIA.get(id, 'arrayBuffer'); if (hit) return audio(request, hit); }
    const r = await fetch('https://www.kurdishtts.com/api/tts-proxy', {
      method: 'POST', headers: { 'x-api-key': env.KURDISHTTS_KEY.trim(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, speaker_id: voice, model_version: VOICES[voice], dialect: 'sorani', format: 'mp3' }),
    });
    if (!r.ok) return json(request, { error: r.status === 401 ? 'badkey' : r.status === 402 || r.status === 403 ? 'quota' : r.status === 429 ? 'busy' : 'voice', status: r.status }, 502);
    const sound = await r.arrayBuffer();
    if (!sound.byteLength || /json|text/i.test(r.headers.get('Content-Type') || '')) return json(request, { error: 'voice', status: r.status }, 502);
    if (env.MEDIA) { try { await env.MEDIA.put(id, sound); } catch (e) { } }
    return audio(request, sound);
  } catch (e) {
    return json(request, { error: 'server' }, 502);
  }
}
