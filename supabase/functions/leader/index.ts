// The same brain as the Firebase function, hosted where it costs nothing and needs no card.
// Deno entry point: read the row, answer as Instinct, write the reply and the member state.
import { leaderReply } from './leader.js';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const LEADER_KEY = Deno.env.get('LEADER_KEY') || '';
const LEADER_MODEL = Deno.env.get('LEADER_MODEL') || '';
const LEADER_PROVIDER = Deno.env.get('LEADER_PROVIDER') || 'gemini';
const SHARED = Deno.env.get('LEADER_SECRET') || '';

const rest = (path: string) => `${SUPABASE_URL}/rest/v1/${path}`;
const headers = () => ({
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  'Content-Type': 'application/json'
});

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('no', { status: 405 });
  if (SHARED && req.headers.get('x-leader-secret') !== SHARED) return new Response('no', { status: 401 });
  const { room, message_id } = await req.json().catch(() => ({}));
  if (!room || !message_id) return new Response('bad', { status: 400 });

  const got = await fetch(rest(`messages?id=eq.${encodeURIComponent(message_id)}&select=*`), { headers: headers() });
  const rows = await got.json();
  const msg = Array.isArray(rows) ? rows[0] : null;
  if (!msg || msg.author_role === 'leader') return new Response('skip');

  const hist = await fetch(rest(`messages?room_id=eq.${encodeURIComponent(room)}&order=created_at.desc&limit=14`), { headers: headers() });
  const recent = ((await hist.json()) || []).reverse();

  const reply = await leaderReply({
    provider: LEADER_PROVIDER, key: LEADER_KEY, model: LEADER_MODEL,
    text: msg.body || '', recent: recent.map((r) => ({ role: r.author_role === 'user' ? 'user' : 'member', name: r.author_name, text: r.body })), room: 'الغرفة'
  });

  if (reply.ok) {
    await fetch(rest('messages'), {
      method: 'POST', headers: headers(),
      body: JSON.stringify([{ room_id: room, member_id: 'leader', author_name: 'Instinct', author_role: 'leader', body: reply.text, created_at: new Date().toISOString() }])
    });
    await fetch(rest(`members?id=eq.leader`), {
      method: 'PATCH', headers: headers(),
      body: JSON.stringify({ state: 'ok', model: reply.model, error: null, last_at: new Date().toISOString() })
    });
  } else {
    // one honest state on the member, with the provider's own words
    await fetch(rest(`members?id=eq.leader`), {
      method: 'PATCH', headers: headers(),
      body: JSON.stringify({ state: 'error', model: reply.model, error: reply.error, last_at: new Date().toISOString() })
    });
  }
  return new Response(JSON.stringify({ ok: reply.ok }), { headers: { 'Content-Type': 'application/json' } });
});
