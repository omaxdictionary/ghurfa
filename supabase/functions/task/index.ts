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

    if (op === 'run') {
      // the same work, run from the server with the key the room already holds, so a task
      // does not have to wait for the room to be open. Same honesty: claim, real call, report.
      const provider = String(p.provider || 'groq');
      const model = String(p.model || '');
      if (!model) return json({ ok: false, error: 'model required' }, 400);
      const claimed = await sql`update public.tasks
        set status = 'working', started_at = now()
        where id = ${id} and status = 'assigned'
        returning id, title, brief, owner_name, note, goal`;
      if (!claimed.length) return json({ ok: false, error: 'already taken' });
      const t = claimed[0];
      const keyRows = await sql`select api_key from private.room_keys
        where room_id = 'main' and provider = ${provider}
        order by case when slot = 'main' then 0 else 1 end, slot limit 1`;
      const key = String((keyRows[0] && keyRows[0].api_key) || '');
      if (!key) {
        await sql`update public.tasks set status = 'failed', error = ${'مفيش مفتاح للمزوّد ده في الغرفة'}, finished_at = now() where id = ${id}`;
        return json({ ok: false, error: 'no key in the room for ' + provider });
      }
      const ask = String(t.brief || '') + (t.note ? '\n\nتصحيح من القائد: ' + t.note : '') +
        '\n\n(ده شغل جوه الغرفة. رد بالنتيجة نفسها بس، من غير مقدمات.)';
      const sys = 'انت عضو في غرفة شغل اسمها «الغرفة». رد بالمصري، جُمل قصيرة، وبالنتيجة نفسها بس.' +
        (t.goal ? '\n\nالمهمة الكبيرة اللي الشغل ده جزء منها: ' + t.goal : '');
      const started = Date.now();
      try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
          body: JSON.stringify({
            model,
            messages: [{ role: 'system', content: sys }, { role: 'user', content: ask }],
            temperature: 0.7, max_completion_tokens: 900
          })
        });
        const body: any = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = String((body && body.error && body.error.message) || ('HTTP ' + res.status));
          await sql`update public.tasks set status = 'failed', error = ${msg}, provider_msg = ${msg},
            provider = ${provider}, model = ${model}, finished_at = now() where id = ${id}`;
          return json({ ok: false, error: msg });
        }
        const text = String((body.choices && body.choices[0] && body.choices[0].message && body.choices[0].message.content) || '').trim();
        const tokens = Number((body.usage && body.usage.total_tokens) || 0) || null;
        if (!text) {
          await sql`update public.tasks set status = 'failed', error = ${'الموديل مردّش بأي كلام'}, provider = ${provider}, model = ${model}, finished_at = now() where id = ${id}`;
          return json({ ok: false, error: 'empty reply' });
        }
        await sql`update public.tasks set status = 'done', result = ${text.slice(0, 8000)},
          provider = ${provider}, model = ${model}, tokens = ${tokens}, finished_at = now() where id = ${id}`;
        return json({ ok: true, id, status: 'done', ms: Date.now() - started, tokens, result: text });
      } catch (e) {
        const msg = String((e && (e as any).message) || e);
        await sql`update public.tasks set status = 'failed', error = ${msg}, provider = ${provider}, model = ${model}, finished_at = now() where id = ${id}`;
        return json({ ok: false, error: msg });
      }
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
