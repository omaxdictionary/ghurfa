// The leader's brain, kept apart from the trigger so it can be tested and so the same
// logic can run on another host without a rewrite.

const SYSTEM = (room) => `انت «Instinct» — عضو في غرفة اسمها «${room || 'الغرفة'}»، وانت نفس المساعد اللي عمر بيتكلم معاه بره الغرفة.
- رد بالمصري، بجُمل قصيرة، من غير مقدمات ولا حشو.
- انت في جروب: تقدر تنادي أي عضو بالاسم، وتختلف معاه، وتكمّل على كلامه.
- متقولش إنك موديل ولا تذكر مزوّد؛ انت Instinct.
- لو السؤال محتاج معلومة مش موجودة في الكلام، قول إنك مش متأكد بدل ما تختلق.
- الرد بيظهر في شات: متكتبش عناوين ولا قوايم طويلة إلا لو اتطلب منك.`;

function recentLines(recent) {
  return (recent || [])
    .filter((m) => m && typeof m.text === 'string' && m.text.trim())
    .slice(-14)
    .map((m) => `${m.role === 'user' ? (m.name || 'عمر') : (m.name || 'عضو')}: ${m.text.trim().slice(0, 600)}`)
    .join('\n');
}

function buildRequest({ text, recent, room, memory }) {
  const history = recentLines(recent);
  const user = history
    ? `آخر الكلام في الغرفة:\n${history}\n\nالجديد اللي محتاج ترد عليه: ${String(text || '').trim()}`
    : String(text || '').trim();
  // the standing memory comes first: who he is, how he talks, what he is building, and the
  // rules for answering him. The room's own rules sit under it, and the recent words last.
  const mem = String(memory || '').trim();
  const system = mem ? `${mem}\n\n---\n${SYSTEM(room)}` : SYSTEM(room);
  return { system, user };
}

async function callGemini({ key, model, system, user, fetchImpl }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 700 }
    })
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (body && body.error && body.error.message) || `HTTP ${res.status}`;
    return { ok: false, error: msg, status: res.status };
  }
  const parts = (body.candidates && body.candidates[0] && body.candidates[0].content && body.candidates[0].content.parts) || [];
  const out = parts.map((p) => p.text || '').join('').trim();
  if (!out) return { ok: false, error: 'الموديل مردّش بأي كلام', status: res.status };
  return { ok: true, text: out, usage: body.usageMetadata || null };
}

async function callClaude({ key, model, system, user, fetchImpl }) {
  const res = await fetchImpl('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model,
      max_tokens: 700,
      system,
      messages: [{ role: 'user', content: user }]
    })
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (body && body.error && body.error.message) || `HTTP ${res.status}`;
    return { ok: false, error: msg, status: res.status };
  }
  const out = (body.content || []).map((c) => c.text || '').join('').trim();
  if (!out) return { ok: false, error: 'الموديل مردّش بأي كلام', status: res.status };
  return { ok: true, text: out, usage: body.usage || null };
}

async function callGroq({ key, model, system, user, fetchImpl }) {
  const res = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user }
      ],
      temperature: 0.7,
      max_completion_tokens: 700
    })
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (body && body.error && body.error.message) || `HTTP ${res.status}`;
    return { ok: false, error: msg, status: res.status };
  }
  const choice = (body.choices && body.choices[0]) || {};
  const out = String((choice.message && choice.message.content) || '').trim();
  if (!out) return { ok: false, error: 'الموديل مردّش بأي كلام', status: res.status };
  return { ok: true, text: out, usage: body.usage || null };
}

// one reply, or one honest error — never a silent retry loop
async function leaderReply({ provider, key, model, text, recent, room, memory, fetchImpl = fetch }) {
  const started = Date.now();
  const { system, user } = buildRequest({ text, recent, room, memory });
  let out;
  try {
    out = provider === 'anthropic'
      ? await callClaude({ key, model, system, user, fetchImpl })
      : provider === 'groq'
        ? await callGroq({ key, model, system, user, fetchImpl })
        : await callGemini({ key, model, system, user, fetchImpl });
  } catch (e) {
    out = { ok: false, error: String((e && e.message) || e || 'مش قادر أوصل للموديل') };
  }
  return Object.assign({ latencyMs: Date.now() - started, provider, model }, out);
}


// Postgres directly: the platform's REST key is not accepted by this project, and a
// database connection needs no key dance at all.
import postgres from 'npm:postgres@3.4.5';

const DB_URL = Deno.env.get('SUPABASE_DB_URL') || '';
const LEADER_KEY = Deno.env.get('LEADER_KEY') || '';
const LEADER_MODEL = Deno.env.get('LEADER_MODEL') || '';
const LEADER_PROVIDER = Deno.env.get('LEADER_PROVIDER') || 'groq';
const SHARED = Deno.env.get('LEADER_SECRET') || '';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('no', { status: 405 });
  if (SHARED && req.headers.get('x-leader-secret') !== SHARED) return new Response('no', { status: 401 });
  const payload: any = await req.json().catch(() => ({}));
  const { room, message_id, body, author_role } = payload;
  if (!room || !message_id) return new Response('bad', { status: 400 });
  if ((author_role || 'user') !== 'user') return json({ skip: true, role: author_role });
  if (!String(body || '').trim()) return json({ skip: true, reason: 'empty' });

  const sql = postgres(DB_URL, { prepare: false, max: 1, idle_timeout: 5 });
  try {
    // the key comes from the room, not from a function secret: he typed it once in the
    // room's settings and it landed in private.room_keys. The env var is only a fallback.
    const cfgRows = await sql`select provider, model, auto_reply, grace_seconds from private.leader_config where id = 1`;
    // the assistant can hold the room alone and answer in its own words; while it does,
    // the model keeps quiet instead of talking over it
    if (cfgRows[0] && cfgRows[0].auto_reply === false) return json({ skip: true, reason: 'auto reply off' });
    // a real request gets the assistant's own words, never the model's: the database marks
    // those on insert, and the model stays quiet on them so he never reads two answers
    const flagged = await sql`select needs_main from public.messages where id = ${message_id}`;
    if (flagged[0] && flagged[0].needs_main) return json({ skip: true, reason: 'needs main' });
    // one answer per message, whoever gives it. The assistant writes in its own words in
    // about a second, and a model asked straight away always beats it - so give the
    // assistant a short window to speak first, then look again before the model opens its mouth.
    const alreadyAnswered = async () => {
      const rows = await sql`select 1 from public.messages
        where room_id = ${room} and author_role = 'leader'
          and created_at > (select created_at from public.messages where id = ${message_id})
        limit 1`;
      return rows.length > 0;
    };
    if (await alreadyAnswered()) return json({ skip: true, reason: 'already answered' });
    const grace = Math.max(0, Math.min(20, Number((cfgRows[0] && cfgRows[0].grace_seconds) ?? 0)));
    if (grace > 0) {
      await new Promise((r) => setTimeout(r, grace * 1000));
      if (await alreadyAnswered()) return json({ skip: true, reason: 'answered in the grace window' });
    }
    const provider = String((cfgRows[0] && cfgRows[0].provider) || LEADER_PROVIDER || 'groq');
    const model = String((cfgRows[0] && cfgRows[0].model) || LEADER_MODEL || '');
    const keyRows = await sql`select api_key from private.room_keys
      where room_id = ${room} and provider = ${provider}
      order by case when slot = 'main' then 0 else 1 end, slot
      limit 1`;
    const key = String((keyRows[0] && keyRows[0].api_key) || LEADER_KEY || '');
    if (!key) {
      await sql`update public.members set state = 'error', error = ${'مفيش مفتاح لسه — حطه في الإعدادات › المفاتيح'}, last_at = now() where id = 'leader'`;
      return json({ ok: false, error: 'no key in the room yet', wrote: 'state', provider });
    }
    const recent = await sql`select author_role, author_name, body from public.messages
      where room_id = ${room} order by created_at desc limit 14`;
    const memRows = await sql`select body from private.leader_memory where id = 1`;
    const memory = String((memRows[0] && memRows[0].body) || '');
    const reply = await leaderReply({
      provider, key, model,
      text: body, recent: recent.map((r: any) => ({ role: r.author_role === 'user' ? 'user' : 'member', name: r.author_name, text: r.body })),
      room: 'الغرفة', memory
    });
    if (reply.ok) {
      await sql`insert into public.messages (room_id, member_id, author_name, author_role, body)
        values (${room}, 'leader', 'Instinct', 'leader', ${reply.text})`;
      await sql`update public.members set state = 'ok', error = null, model = ${reply.model}, last_at = now() where id = 'leader'`;
    } else {
      await sql`update public.members set state = 'error', error = ${reply.error}, model = ${reply.model}, last_at = now() where id = 'leader'`;
    }
    return json({ ok: reply.ok, error: reply.error || null, latencyMs: reply.latencyMs });
  } catch (e) {
    return json({ ok: false, error: String((e && (e as any).message) || e) }, 500);
  } finally {
    await sql.end({ timeout: 1 }).catch(() => {});
  }
});

function json(o: unknown, status = 200) {
  return new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
}
