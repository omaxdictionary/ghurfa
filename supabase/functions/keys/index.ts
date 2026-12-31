// The room's own key route. He types a key in the room's settings; the app posts it here;
// it lands in private.room_keys. This function never returns a key, and the browser has no
// grant to read the table, so a key can go in but never comes back out.
import postgres from 'npm:postgres@3.4.5';

const DB_URL = Deno.env.get('SUPABASE_DB_URL') || '';

// the room's page is a browser on another origin, so the route has to answer the
// preflight and carry its own CORS headers, or the save never leaves the tab
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const ALLOWED = new Set(['gemini', 'groq', 'openrouter', 'tokenharbor', 'anthropic']);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  const p: any = await req.json().catch(() => ({}));
  const room = String(p.room || 'main').slice(0, 64) || 'main';
  const provider = String(p.provider || '');
  if (!ALLOWED.has(provider)) return json({ ok: false, error: 'مزوّد غير معروف' }, 400);

  const raw = Array.isArray(p.keys) ? p.keys : [];
  const keys = raw.map((k: any) => String(k || '').trim()).filter(Boolean).slice(0, 8);
  if (keys.some((k: string) => k.length > 400)) return json({ ok: false, error: 'المفتاح أطول من اللازم' }, 400);

  const sql = postgres(DB_URL, { prepare: false, max: 1, idle_timeout: 5 });
  try {
    const roomRows = await sql`select id from public.rooms where id = ${room}`;
    if (!roomRows.length) return json({ ok: false, error: 'الغرفة مش موجودة' }, 404);
    await sql`delete from private.room_keys where room_id = ${room} and provider = ${provider}`;
    for (let i = 0; i < keys.length; i += 1) {
      const slot = i === 0 ? 'main' : 'spare-' + i;
      await sql`insert into private.room_keys (room_id, provider, slot, api_key)
        values (${room}, ${provider}, ${slot}, ${keys[i]})`;
    }
    return json({ ok: true, stored: keys.length });
  } catch (e) {
    return json({ ok: false, error: String((e && (e as any).message) || e) }, 500);
  } finally {
    await sql.end({ timeout: 1 }).catch(() => {});
  }
});

function json(o: unknown, status = 200) {
  return new Response(JSON.stringify(o), { status, headers: Object.assign({ 'Content-Type': 'application/json' }, CORS) });
}
