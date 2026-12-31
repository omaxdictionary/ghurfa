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

function buildRequest({ text, recent, room }) {
  const history = recentLines(recent);
  const user = history
    ? `آخر الكلام في الغرفة:\n${history}\n\nالجديد اللي محتاج ترد عليه: ${String(text || '').trim()}`
    : String(text || '').trim();
  return { system: SYSTEM(room), user };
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

// one reply, or one honest error — never a silent retry loop
async function leaderReply({ provider, key, model, text, recent, room, fetchImpl = fetch }) {
  const started = Date.now();
  const { system, user } = buildRequest({ text, recent, room });
  let out;
  try {
    out = provider === 'anthropic'
      ? await callClaude({ key, model, system, user, fetchImpl })
      : await callGemini({ key, model, system, user, fetchImpl });
  } catch (e) {
    out = { ok: false, error: String((e && e.message) || e || 'مش قادر أوصل للموديل') };
  }
  return Object.assign({ latencyMs: Date.now() - started, provider, model }, out);
}


// The same brain as the Firebase function, hosted where it costs nothing and needs no card.
// Deno entry point: read the row, answer as Instinct, write the reply and the member state.

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
// the new secret keys are the ones this project accepts; the legacy service role is the fallback
function secretKey(): string {
  const raw = Deno.env.get('SUPABASE_SECRET_KEYS') || '';
  try {
    const parsed = JSON.parse(raw);
    const first = parsed && (parsed.default || Object.values(parsed)[0]);
    if (typeof first === 'string' && first) return first;
  } catch { /* not json: fall through */ }
  if (raw && !raw.startsWith('{')) return raw;
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
}
const SERVICE_KEY = secretKey();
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
  // the body is read once and used for everything
  const payload: any = await req.json().catch(() => ({}));
  const { room, message_id } = payload;
  if (!room || !message_id) return new Response('bad', { status: 400 });
  const msg = { body: payload.body || '', author_role: payload.author_role || 'user' };
  if (msg.author_role === 'leader' || !String(msg.body).trim()) {
    return new Response(JSON.stringify({ skip: true, role: msg.author_role }), { headers: { 'Content-Type': 'application/json' } });
  }

  const hist = await fetch(rest(`messages?room_id=eq.${encodeURIComponent(room)}&order=created_at.desc&limit=14`), { headers: headers() });
  const histBody = await hist.json().catch(() => null);
  const recent = Array.isArray(histBody) ? histBody.reverse() : [];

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
  return new Response(JSON.stringify({ ok: reply.ok, error: reply.error || null, wrote: reply.ok, hist: Array.isArray(histBody) ? histBody.length : 'not-array' }), { headers: { 'Content-Type': 'application/json' } });
});
