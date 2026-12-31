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

export function buildRequest({ text, recent, room }) {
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
export async function leaderReply({ provider, key, model, text, recent, room, fetchImpl = fetch }) {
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
