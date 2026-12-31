// The room's task route. The board is written by the member's own call, never by a claim:
// a task can only leave 'assigned' through claim, and only reach done/failed through report
// while it is 'working'. No caller can set a result without doing the work.
import postgres from 'npm:postgres@3.4.5';

const DB_URL = Deno.env.get('SUPABASE_DB_URL') || '';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  const p: any = await req.json().catch(() => ({}));
  const op = String(p.op || '');
  const id = String(p.id || '');
  if (!id) return json({ ok: false, error: 'id required' }, 400);

  const sql = postgres(DB_URL, { prepare: false, max: 1, idle_timeout: 5 });
  try {
    if (op === 'claim') {
      // one winner only: the row moves to working exactly once
      const rows = await sql`update public.tasks
        set status = 'working', started_at = now()
        where id = ${id} and status = 'assigned'
        returning id, title, brief, owner_name, note, attempt, goal`;
      if (!rows.length) return json({ ok: false, error: 'already taken' });
      return json({ ok: true, task: rows[0] });
    }

    if (op === 'report') {
      const status = String(p.status || '');
      if (status !== 'done' && status !== 'failed') return json({ ok: false, error: 'bad status' }, 400);
      const result = status === 'done' ? String(p.result || '').trim() : null;
      if (status === 'done' && !result) return json({ ok: false, error: 'done needs a result' }, 400);
      const rows = await sql`update public.tasks
        set status = ${status},
            result = ${result},
            error = ${status === 'failed' ? String(p.error || 'فشلت من غير سبب مسجل') : null},
            provider_msg = ${status === 'failed' ? String(p.provider_msg || '') : null},
            provider = ${p.provider ? String(p.provider) : null},
            model = ${p.model ? String(p.model) : null},
            tokens = ${Number.isFinite(Number(p.tokens)) ? Number(p.tokens) : null},
            finished_at = now()
        where id = ${id} and status = 'working'
        returning id, status`;
      if (!rows.length) return json({ ok: false, error: 'not working' });
      return json({ ok: true, id: rows[0].id, status: rows[0].status });
    }

    return json({ ok: false, error: 'unknown op' }, 400);
  } catch (e) {
    return json({ ok: false, error: String((e && (e as any).message) || e) }, 500);
  } finally {
    await sql.end({ timeout: 1 }).catch(() => {});
  }
});

function json(o: unknown, status = 200) {
  return new Response(JSON.stringify(o), { status, headers: Object.assign({ 'Content-Type': 'application/json' }, CORS) });
}
