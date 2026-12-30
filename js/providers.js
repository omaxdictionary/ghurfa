// ===== provider adapters: the only network calls this app makes =====
// Every request goes straight from the browser to the provider's own API.
// The key is read from local storage on this device and never sent anywhere else.

const ERR = {
  auth: 'المفتاح مرفوض. راجع المفتاح في الإعدادات.',
  quota: 'الحد المسموح خلص أو الحساب مش فيه رصيد. استنى شوية أو غيّر الموديل.',
  notfound: 'الموديل ده مش متاح على حسابك.',
  rate: 'الخدمة مزنوقة دلوقتي (طلبات كتير). جرّب تاني بعد لحظة.',
  net: 'مش قادر أوصل للخدمة. اتأكد من النت.',
  empty: 'الموديل مردّش بأي كلام. جرّب تاني أو غيّر الموديل.'
};

function fail(msg, status) {
  const e = new Error(msg);
  e.status = status;
  return e;
}

async function explain(res) {
  let body = '';
  try { body = await res.text(); } catch {}
  let detail = '';
  try {
    const j = JSON.parse(body);
    detail = j?.error?.message || j?.message || j?.error || '';
  } catch { detail = body.slice(0, 160); }
  if (res.status === 401 || res.status === 403) return ERR.auth + (detail ? ` (${detail})` : '');
  if (/api key not valid|api_key_invalid|invalid api key|incorrect api key|unauthorized/i.test(detail)) return ERR.auth + (detail ? ` (${detail})` : '');
  if (res.status === 402) return ERR.quota;
  if (res.status === 404) return ERR.notfound;
  if (res.status === 429) return ERR.rate;
  if (res.status >= 500) return 'خدمة الموديل واقعة دلوقتي. جرّب تاني.';
  return `حصل خطأ (${res.status})${detail ? ': ' + detail : ''}`;
}

async function* sse(res) {
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line.startsWith('data:')) {
        const data = line.slice(5).trim();
        if (data) yield data;
      }
    }
  }
  const tail = buf.trim();
  if (tail.startsWith('data:')) {
    const data = tail.slice(5).trim();
    if (data) yield data;
  }
}

function oaiBody(model, system, messages, temperature = 0.85, maxTokens = 2048) {
  const msgs = system ? [{ role: 'system', content: system }] : [];
  for (const m of messages) msgs.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content });
  return { model, messages: msgs, stream: true, temperature, max_tokens: maxTokens };
}

export const PROVIDERS = {
  gemini: {
    id: 'gemini',
    name: 'Google AI Studio',
    short: 'Gemini',
    color: '#5B8DEF',
    keyHint: 'المفتاح بيبدأ بـ AIza',
    keyUrl: 'https://aistudio.google.com/apikey',
    keyPlaceholder: 'AIza…',
    async testKey(key) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=1&key=${encodeURIComponent(key)}`);
      if (!res.ok) return { ok: false, why: await explain(res) };
      const j = await res.json();
      return { ok: true, detail: `${(j.models || []).length ? 'المفتاح شغال' : 'المفتاح شغال'}` };
    },
    async listModels(key) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${encodeURIComponent(key)}`);
      if (!res.ok) throw fail(await explain(res), res.status);
      const j = await res.json();
      const out = (j.models || [])
        .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
        .filter((m) => !/embedding|aqa|imagen|veo|tts/i.test(m.name))
        .map((m) => ({ id: m.name.replace(/^models\//, ''), label: (m.displayName || m.name).replace(/^models\//, '') }));
      return sortModels(out);
    },
    async *stream({ key, model, system, messages, signal, temperature = 0.9, maxTokens = 2048 }) {
      const contents = [];
      for (const m of messages) {
        const role = m.role === 'assistant' ? 'model' : 'user';
        const last = contents[contents.length - 1];
        if (last && last.role === role) last.parts[0].text += '\n\n' + m.content;
        else contents.push({ role, parts: [{ text: m.content }] });
      }
      if (contents[0] && contents[0].role === 'model') contents.unshift({ role: 'user', parts: [{ text: 'ابدأ.' }] });
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          systemInstruction: system ? { parts: [{ text: system }] } : undefined,
          contents,
          generationConfig: { temperature, topP: 0.95, maxOutputTokens: maxTokens }
        })
      });
      if (!res.ok) throw fail(await explain(res), res.status);
      let any = false;
      for await (const data of sse(res)) {
        let j;
        try { j = JSON.parse(data); } catch { continue; }
        const parts = j?.candidates?.[0]?.content?.parts || [];
        for (const p of parts) {
          if (p.text) { any = true; yield p.text; }
        }
        const block = j?.promptFeedback?.blockReason;
        if (block && !any) throw new Error('الموديل رفض يرد على الرسالة دي (فلتر المحتوى).');
      }
      if (!any) throw new Error(ERR.empty);
    }
  },

  groq: {
    id: 'groq',
    name: 'Groq',
    short: 'Groq',
    color: '#F2765A',
    keyHint: 'المفتاح بيبدأ بـ gsk_',
    keyUrl: 'https://console.groq.com/keys',
    keyPlaceholder: 'gsk_…',
    async testKey(key) {
      const res = await fetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: `Bearer ${key}` } });
      if (!res.ok) return { ok: false, why: await explain(res) };
      const j = await res.json();
      const n = (j.data || []).filter((m) => !/whisper|tts|guard|distil/i.test(m.id)).length;
      return { ok: true, detail: `المفتاح شغال — ${n} موديل متاح` };
    },
    async listModels(key) {
      const res = await fetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: `Bearer ${key}` } });
      if (!res.ok) throw fail(await explain(res), res.status);
      const j = await res.json();
      const out = (j.data || [])
        .map((m) => m.id)
        .filter((m) => !/whisper|tts|guard|distil|moderation|embed/i.test(m))
        .map((m) => ({ id: m, label: prettyModelName(m) }));
      return sortModels(out);
    },
    async *stream({ key, model, system, messages, signal, temperature = 0.85, maxTokens = 2048 }) {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(oaiBody(model, system, messages, temperature, maxTokens))
      });
      if (!res.ok) throw fail(await explain(res), res.status);
      let any = false;
      for await (const data of sse(res)) {
        if (data === '[DONE]') break;
        let j; try { j = JSON.parse(data); } catch { continue; }
        const d = j?.choices?.[0]?.delta?.content;
        if (d) { any = true; yield d; }
      }
      if (!any) throw new Error(ERR.empty);
    }
  },

  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    short: 'OpenRouter',
    color: '#B98CF0',
    keyHint: 'المفتاح بيبدأ بـ sk-or-v1',
    keyUrl: 'https://openrouter.ai/keys',
    keyPlaceholder: 'sk-or-v1-…',
    freeOnly: true,
    async testKey(key) {
      const res = await fetch('https://openrouter.ai/api/v1/auth/key', { headers: { Authorization: `Bearer ${key}` } });
      if (!res.ok) return { ok: false, why: await explain(res) };
      const j = await res.json();
      const lim = j?.data?.limit;
      return { ok: true, detail: lim === 0 ? 'المفتاح شغال — الرصيد صفر، الموديلات المجانية بس هي اللي هترد' : 'المفتاح شغال' };
    },
    async listModels(key) {
      const res = await fetch('https://openrouter.ai/api/v1/models');
      if (!res.ok) throw fail(await explain(res), res.status);
      const j = await res.json();
      const out = (j.data || [])
        .filter((m) => String(m.id).endsWith(':free'))
        .map((m) => ({ id: m.id, label: (m.name || m.id).replace(/\s*\(free\)$/i, ''), free: true }));
      return out.sort((a, b) => a.label.localeCompare(b.label));
    },
    async *stream({ key, model, system, messages, signal, temperature = 0.85, maxTokens = 2048 }) {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
          'HTTP-Referer': location.origin,
          'X-Title': 'Ghurfa'
        },
        body: JSON.stringify(oaiBody(model, system, messages, temperature, maxTokens))
      });
      if (!res.ok) throw fail(await explain(res), res.status);
      let any = false;
      for await (const data of sse(res)) {
        if (data === '[DONE]') break;
        let j; try { j = JSON.parse(data); } catch { continue; }
        const d = j?.choices?.[0]?.delta?.content;
        if (d) { any = true; yield d; }
      }
      if (!any) throw new Error(ERR.empty);
    }
  },

  anthropic: {
    id: 'anthropic',
    name: 'Anthropic (Claude)',
    short: 'Claude',
    color: '#E2AB50',
    keyHint: 'محتاج مفتاح من console.anthropic.com — حساب claude.ai لوحده مش بيدّي مفتاح',
    keyUrl: 'https://console.anthropic.com/settings/keys',
    keyPlaceholder: 'sk-ant-…',
    needsKey: true,
    async testKey(key) {
      const res = await fetch('https://api.anthropic.com/v1/models?limit=1', { headers: apiHeaders(key) });
      if (!res.ok) return { ok: false, why: await explain(res) };
      const j = await res.json();
      return { ok: true, detail: `المفتاح شغال — ${(j.data || []).length} موديل متاح` };
    },
    async listModels(key) {
      const res = await fetch('https://api.anthropic.com/v1/models?limit=100', { headers: apiHeaders(key) });
      if (!res.ok) throw fail(await explain(res), res.status);
      const j = await res.json();
      return (j.data || []).map((m) => ({ id: m.id, label: m.display_name || m.id }));
    },
    async *stream({ key, model, system, messages, signal, maxTokens = 2048 }) {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal,
        headers: { ...apiHeaders(key), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          system: system || undefined,
          stream: true,
          messages: messages.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }))
        })
      });
      if (!res.ok) throw fail(await explain(res), res.status);
      let any = false;
      for await (const data of sse(res)) {
        let j; try { j = JSON.parse(data); } catch { continue; }
        if (j.type === 'content_block_delta' && j.delta?.type === 'text_delta' && j.delta.text) {
          any = true;
          yield j.delta.text;
        }
        if (j.type === 'error') throw new Error(j.error?.message || ERR.empty);
      }
      if (!any) throw new Error(ERR.empty);
    }
  }
};

function apiHeaders(key) {
  return {
    'x-api-key': key,
    'anthropic-version': '2023-06-01',
    'anthropic-dangerous-direct-browser-access': 'true'
  };
}

export function prettyModelName(id) {
  const raw = String(id).replace(/:free$/, '');
  const tail = raw.includes('/') ? raw.split('/').pop() : raw;
  return tail
    .replace(/[-_]/g, ' ')
    .replace(/\bgpt\b/gi, 'GPT')
    .replace(/\boss\b/gi, 'OSS')
    .replace(/\bvl\b/gi, 'VL')
    .replace(/\b[a-z]/g, (c) => c.toUpperCase())
    .replace(/\b(\d+)b\b/gi, '$1B')
    .replace(/\s+/g, ' ')
    .trim();
}

function sortModels(list) {
  const score = (m) => {
    const id = m.id.toLowerCase();
    if (/flash-lite|lite|mini|instant|8b|small/.test(id)) return 2;
    if (/flash/.test(id)) return 1;
    return 3;
  };
  return [...list].sort((a, b) => score(a) - score(b) || a.id.localeCompare(b.id));
}

export async function testKey(provider, key) {
  const p = PROVIDERS[provider];
  if (!p) return { ok: false, why: 'مزوّد غير معروف' };
  if (!key) return { ok: false, why: 'مفيش مفتاح' };
  try {
    return await p.testKey(key);
  } catch (e) {
    return { ok: false, why: friendlyError(e) };
  }
}

export async function listModels(provider, key) {
  const p = PROVIDERS[provider];
  if (!p) throw new Error('مزوّد غير معروف');
  if (!key) throw new Error('محتاج المفتاح الأول');
  return p.listModels(key);
}

export async function* streamReply({ provider, key, model, system, messages, signal, temperature, maxTokens }) {
  const p = PROVIDERS[provider];
  if (!p) throw new Error('مزوّد غير معروف');
  yield* p.stream({ key, model, system, messages, signal, temperature, maxTokens });
}

export function friendlyError(e) {
  const msg = String(e && e.message ? e.message : e);
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return ERR.net;
  if (/aborted|AbortError/i.test(msg)) return 'اتوقف.';
  return msg;
}
