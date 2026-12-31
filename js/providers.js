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

// why a generation stopped, in words the room can show
const FINISH = {
  SAFETY: 'الموديل رفض يرد على الطلب ده (فلتر المحتوى).',
  IMAGE_SAFETY: 'جوجل رفضت توليد الصورة دي (فلتر المحتوى).',
  PROHIBITED_CONTENT: 'الطلب فيه حاجة ممنوعة عند جوجل، فمردّش.',
  RECITATION: 'الرد اتوقف لأنه فيه نص منقول من مصدر محمي.',
  BLOCKLIST: 'الطلب فيه كلمة ممنوعة عند المزود.',
  SPII: 'الطلب فيه بيانات شخصية حساسة، فالمزود وقف الرد.',
  MAX_TOKENS: 'الرد اتقطع قبل ما يخلص.',
  OTHER: 'الموديل وقف من غير سبب واضح.'
};

function fail(msg, status) {
  const e = new Error(msg);
  e.status = status;
  return e;
}

// classify a failed response so the room can say exactly what is wrong
async function explain(res) {
  let body = '';
  try { body = await res.text(); } catch {}
  let detail = '';
  try {
    const j = JSON.parse(body);
    detail = j?.error?.message || j?.message || j?.error || '';
  } catch { detail = body.slice(0, 160); }
  const daily = /per day|per-day|RPD|daily|quota|exceeded your current quota/i.test(String(detail));
  let limitSource = null;
  try {
    const j2 = JSON.parse(body);
    limitSource = j2?.error?.metadata?.limit_source || j2?.metadata?.limit_source || null;
  } catch { /* not json */ }
  const noVision = res.status === 400 && /image|vision|multimodal|media type|content type|does not support/i.test(String(detail));
  const kind = noVision ? 'novision'
    : (res.status === 401 || res.status === 403) ? 'key'
    : res.status === 402 ? 'quota'
    : res.status === 404 ? 'model'
    : res.status === 429 ? (daily ? 'quota' : 'rate')
    : res.status >= 500 ? 'down'
    : 'other';
  let msg;
  if (kind === 'key') msg = ERR.auth + (detail ? ` (${detail})` : '');
  else if (/api key not valid|api_key_invalid|invalid api key|incorrect api key|unauthorized/i.test(detail)) { msg = ERR.auth + (detail ? ` (${detail})` : ''); }
  else if (res.status === 402) msg = ERR.quota;
  else if (res.status === 404) msg = ERR.notfound;
  else if (res.status === 429) msg = daily ? ERR.quota : ERR.rate;
  else if (res.status >= 500) msg = 'خدمة الموديل واقعة دلوقتي. جرّب تاني.';
  else msg = `حصل خطأ (${res.status})${detail ? ': ' + detail : ''}`;
  return { msg, kind: /api key not valid|api_key_invalid|invalid api key|incorrect api key|unauthorized/i.test(detail) ? 'key' : kind, detail, limitSource };
}

async function throwFor(res) {
  const { msg, kind, detail, limitSource } = await explain(res);
  const e = fail(msg, res.status);
  e.kind = kind;
  e.providerMsg = detail || '';
  e.limitSource = limitSource || null;
  throw e;
}

// what the provider's own response headers say, when the browser is allowed to read them
function readRate(h) {
  if (!h || !h.get) return null;
  const g = (n) => { const v = h.get(n); return v == null || v === '' ? null : v; };
  const out = {
    reqLimit: g('x-ratelimit-limit-requests') || g('anthropic-ratelimit-requests-limit'),
    reqLeft: g('x-ratelimit-remaining-requests') || g('anthropic-ratelimit-requests-remaining'),
    reqReset: g('x-ratelimit-reset-requests') || g('anthropic-ratelimit-requests-reset'),
    tokLimit: g('x-ratelimit-limit-tokens') || g('anthropic-ratelimit-tokens-limit'),
    tokLeft: g('x-ratelimit-remaining-tokens') || g('anthropic-ratelimit-tokens-remaining'),
    tokReset: g('x-ratelimit-reset-tokens') || g('anthropic-ratelimit-tokens-reset')
  };
  return Object.values(out).some((v) => v != null) ? out : null;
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

function oaiBody(model, system, messages, temperature = 0.85, maxTokens = 2048, image = null) {
  const msgs = system ? [{ role: 'system', content: system }] : [];
  for (const m of messages) msgs.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content });
  if (image) {
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      if (msgs[i].role !== 'user') continue;
      const text = typeof msgs[i].content === 'string' ? msgs[i].content : '';
      msgs[i] = {
        role: 'user',
        content: [
          { type: 'text', text },
          { type: 'image_url', image_url: { url: image.dataUrl } }
        ]
      };
      break;
    }
  }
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
      if (!res.ok) return { ok: false, why: (await explain(res)).msg };
      const j = await res.json();
      return { ok: true, detail: `${(j.models || []).length ? 'المفتاح شغال' : 'المفتاح شغال'}` };
    },
    async listModels(key) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${encodeURIComponent(key)}`);
      if (!res.ok) await throwFor(res);
      const j = await res.json();
      const out = (j.models || []).map((m) => {
        const id = String(m.name || '').replace(/^models\//, '');
        const label = String(m.displayName || id).replace(/^models\//, '');
        const canGenerate = (m.supportedGenerationMethods || []).includes('generateContent');
        // an image model answers through generateContent too — it is a member like any other,
        // it just draws instead of talking
        const image = /image|imagen|nano-banana/i.test(id);
        const notChat = /embedding|aqa|veo|tts|audio|live/i.test(id);
        return {
          id, label, image,
          chat: canGenerate && !notChat,
          why: !canGenerate ? 'مش شات — مش بيدعم generateContent'
            : notChat ? 'توليد صوت أو فيديو أو إمبيدنج'
            : image ? 'بيرسم صور' : ''
        };
      });
      return sortModels(out);
    },
    async *stream({ key, model, system, messages, signal, temperature = 0.9, maxTokens = 2048, meta, image, imageOut, effort }) {
      const contents = [];
      for (const m of messages) {
        const role = m.role === 'assistant' ? 'model' : 'user';
        const last = contents[contents.length - 1];
        if (last && last.role === role) last.parts[0].text += '\n\n' + m.content;
        else contents.push({ role, parts: [{ text: m.content }] });
      }
      if (contents[0] && contents[0].role === 'model') contents.unshift({ role: 'user', parts: [{ text: 'ابدأ.' }] });
      if (image && contents.length) {
        const last = contents[contents.length - 1];
        if (last.role === 'user') last.parts.push({ inline_data: { mime_type: 'image/jpeg', data: image.b64 } });
      }
      // an image model only draws when the request asks for a picture; TEXT stays on
      // so it can still answer in words when it declines to draw.
      // a high temperature with a high top-p is what makes a model circle the same sentence:
      // capped here, on top of the loop guard in the room, so a member answers instead of rambling
      const gen = { temperature: Math.min(Number(temperature) || 0.85, 0.8), topP: 0.9 };
      if (imageOut) gen.responseModalities = ['TEXT', 'IMAGE'];
      else gen.maxOutputTokens = maxTokens;
      // only when the member has a level the provider documents for this model
      if (effort) gen.thinkingConfig = { thinkingLevel: effort };
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          systemInstruction: system ? { parts: [{ text: system }] } : undefined,
          contents,
          generationConfig: gen
        })
      });
      if (!res.ok) await throwFor(res);
      if (meta) meta.rate = readRate(res.headers);
      let any = false;
      let finish = null;
      for await (const data of sse(res)) {
        let j;
        try { j = JSON.parse(data); } catch { continue; }
        const cand = j?.candidates?.[0];
        if (cand?.finishReason && cand.finishReason !== 'STOP') finish = cand.finishReason;
        const parts = cand?.content?.parts || [];
        for (const p of parts) {
          if (p.text) { any = true; yield p.text; }
          const inline = p.inlineData || p.inline_data;
          if (inline && inline.data) {
            any = true;
            yield { image: `data:${inline.mimeType || inline.mime_type || 'image/png'};base64,${inline.data}` };
          }
        }
        const u = j?.usageMetadata;
        if (u && meta) {
          const inTok = num(u.promptTokenCount) || 0;
          const outTok = num(u.candidatesTokenCount) || 0;
          meta.usage = { in: inTok, out: outTok, total: inTok + outTok };
        }
        const block = j?.promptFeedback?.blockReason;
        if (block && !any) throw new Error('الموديل رفض يرد على الرسالة دي (فلتر المحتوى).');
      }
      if (!any) throw new Error(finish ? (FINISH[finish] || `الموديل وقف قبل ما يرجّع حاجة (${finish}).`) : ERR.empty);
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
      if (!res.ok) return { ok: false, why: (await explain(res)).msg };
      const j = await res.json();
      const n = (j.data || []).filter((m) => !/whisper|tts|guard|distil/i.test(m.id)).length;
      return { ok: true, detail: `المفتاح شغال — ${n} موديل متاح` };
    },
    async listModels(key) {
      const res = await fetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: `Bearer ${key}` } });
      if (!res.ok) await throwFor(res);
      const j = await res.json();
      const out = (j.data || []).map((m) => {
        const media = /whisper|tts|guard|distil|moderation|embed/i.test(m.id);
        return { id: m.id, label: prettyModelName(m.id), chat: !media, why: media ? 'صوت أو حماية أو إمبيدنج — مش شات' : '' };
      });
      return sortModels(out);
    },
    async *stream({ key, model, system, messages, signal, temperature = 0.85, maxTokens = 2048, meta, image, effort }) {
      const body = oaiBody(model, system, messages, temperature, maxTokens, image);
      if (effort) body.reasoning_effort = effort;
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(body)
      });
      if (!res.ok) await throwFor(res);
      if (meta) meta.rate = readRate(res.headers);
      let any = false;
      for await (const data of sse(res)) {
        if (data === '[DONE]') break;
        let j; try { j = JSON.parse(data); } catch { continue; }
        const d = j?.choices?.[0]?.delta?.content;
        if (d) { any = true; yield d; }
        if (j?.usage && meta) {
          const inTok = num(j.usage.prompt_tokens) || 0;
          const outTok = num(j.usage.completion_tokens) || 0;
          meta.usage = { in: inTok, out: outTok, total: inTok + outTok };
        }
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
      if (!res.ok) return { ok: false, why: (await explain(res)).msg };
      const j = await res.json();
      const lim = j?.data?.limit;
      return { ok: true, detail: lim === 0 ? 'المفتاح شغال — الرصيد صفر، الموديلات المجانية بس هي اللي هترد' : 'المفتاح شغال' };
    },
    async listModels(key) {
      const res = await fetch('https://openrouter.ai/api/v1/models');
      if (!res.ok) await throwFor(res);
      const j = await res.json();
      const out = (j.data || []).map((m) => {
        const id = String(m.id);
        const free = id.endsWith(':free');
        const media = /image|embed|tts|whisper|audio|moderation/i.test(id);
        return {
          id,
          label: String(m.name || id).replace(/\s*\(free\)$/i, ''),
          free,
          chat: !media,
          paid: !free && !media,
          why: media ? 'موديل صور أو صوت أو إمبيدنج' : (free ? '' : 'مش مجاني — محتاج رصيد على OpenRouter')
        };
      });
      return out.sort((a, b) => Number(b.chat && !b.paid) - Number(a.chat && !a.paid) || a.label.localeCompare(b.label));
    },
    async *stream({ key, model, system, messages, signal, temperature = 0.85, maxTokens = 2048, meta, image, effort }) {
      const body = oaiBody(model, system, messages, temperature, maxTokens, image);
      if (effort) body.reasoning = { effort };
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
          'HTTP-Referer': location.origin,
          'X-Title': 'Ghurfa'
        },
        body: JSON.stringify(body)
      });
      if (!res.ok) await throwFor(res);
      if (meta) meta.rate = readRate(res.headers);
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

  tokenharbor: {
    id: 'tokenharbor',
    name: 'Token Harbor',
    short: 'Token Harbor',
    color: '#3FBFD0',
    keyHint: 'المفتاح بيبدأ بـ thk_live_',
    keyUrl: 'https://tokenharbor.ai/dashboard/api-keys',
    keyPlaceholder: 'thk_live_…',
    // one gateway in front of many providers: the same model can come from here and
    // from another provider, and it stays one member
    async testKey(key) {
      const res = await fetch('https://tokenharbor.ai/v1/models', { headers: { Authorization: `Bearer ${key}` } });
      if (!res.ok) return { ok: false, why: (await explain(res)).msg };
      const j = await res.json();
      return { ok: true, detail: `المفتاح شغال — ${(j.data || []).length} موديل متاح` };
    },
    async listModels(key) {
      const res = await fetch('https://tokenharbor.ai/v1/models', { headers: { Authorization: `Bearer ${key}` } });
      if (!res.ok) await throwFor(res);
      const j = await res.json();
      const out = (j.data || []).map((m) => {
        const id = String(m.id);
        const free = /:free$/.test(id);
        const media = /image|embed|tts|whisper|audio|moderation/i.test(id);
        return {
          id,
          label: String(m.name || m.display_name || id),
          free,
          chat: !media,
          paid: false,
          why: media ? 'موديل صور أو صوت أو إمبيدنج' : ''
        };
      });
      return sortModels(out);
    },
    async *stream({ key, model, system, messages, signal, temperature = 0.85, maxTokens = 2048, meta, image }) {
      const res = await fetch('https://tokenharbor.ai/v1/chat/completions', {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(oaiBody(model, system, messages, temperature, maxTokens, image))
      });
      if (!res.ok) await throwFor(res);
      if (meta) meta.rate = readRate(res.headers);
      let any = false;
      for await (const data of sse(res)) {
        if (data === '[DONE]') break;
        let j; try { j = JSON.parse(data); } catch { continue; }
        const d = j?.choices?.[0]?.delta?.content;
        if (d) { any = true; yield d; }
        if (j?.usage && meta) {
          const inTok = num(j.usage.prompt_tokens) || 0;
          const outTok = num(j.usage.completion_tokens) || 0;
          meta.usage = { in: inTok, out: outTok, total: inTok + outTok };
        }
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
      if (!res.ok) return { ok: false, why: (await explain(res)).msg };
      const j = await res.json();
      return { ok: true, detail: `المفتاح شغال — ${(j.data || []).length} موديل متاح` };
    },
    async listModels(key, account) {
      const res = await fetch('https://api.anthropic.com/v1/models?limit=100', { headers: apiHeaders(key, account) });
      if (!res.ok) await throwFor(res);
      const j = await res.json();
      return (j.data || []).map((m) => ({ id: m.id, label: m.display_name || m.id, chat: true, why: '' }));
    },
    async *stream({ key, model, system, messages, signal, maxTokens = 2048, meta, image, effort, account }) {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal,
        headers: { ...apiHeaders(key, account), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          system: system || undefined,
          stream: true,
          output_config: effort ? { effort } : undefined,
          messages: messages.map((m, i) => {
            const last = i === messages.length - 1 && image && m.role !== 'assistant';
            if (!last) return { role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content };
            return {
              role: 'user',
              content: [
                { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image.b64 } },
                { type: 'text', text: m.content }
              ]
            };
          })
        })
      });
      if (!res.ok) await throwFor(res);
      if (meta) meta.rate = readRate(res.headers);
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

function apiHeaders(key, account) {
  const h = {
    'x-api-key': key,
    'anthropic-version': '2023-06-01',
    'anthropic-dangerous-direct-browser-access': 'true'
  };
  // the extension reads this to know which claude.ai account the turn belongs to
  if (account) h['x-ghurfa-account'] = String(account);
  return h;
}

// what each provider will actually tell us about remaining quota, checked 2025-12-31
export const QUOTA = {
  gemini: {
    real: false,
    note: 'Google مش بيرجّع فاضل كام في الـ API، والحدود لكل موديل بتتشوف في حسابك على AI Studio.',
    limitsUrl: 'https://ai.google.dev/gemini-api/docs/rate-limits'
  },
  groq: {
    real: false,
    note: 'Groq بيحط العدادات في هيدر الرد، بس مش مسموح للمتصفح يقراها. أرقام حسابك في صفحة Limits.',
    limitsUrl: 'https://console.groq.com/docs/rate-limits'
  },
  openrouter: {
    real: true,
    note: 'OpenRouter بيرجّع عدّاد الموديلات المجانية الحقيقي لكل مفتاح.',
    limitsUrl: 'https://openrouter.ai/docs/api-reference/limits'
  },
  tokenharbor: {
    real: false,
    note: 'Token Harbor بيحسب على المحفظة، ومش بينشر عدّاد فاضل في الـ API. رصيدك ومصاريفك في الداشبورد.',
    limitsUrl: 'https://tokenharbor.ai/docs'
  },
  anthropic: {
    real: 'minute',
    note: 'مفيش حد مجاني — الحساب بالاستخدام. اللي بيتقرا هو فاضل الدقيقة من هيدر آخر رد.'
  }
};

// ----- effort: only the values each provider documents, and only where it exists -----
// anthropic: output_config.effort (docs.claude.com/en/docs/build-with-claude/effort)
// gemini: thinking_level, and the accepted values differ per model (ai.google.dev/gemini-api/docs/thinking)
// groq: reasoning_effort on the reasoning models, low / medium / high (console.groq.com/docs/reasoning)
// openrouter: reasoning.effort, OpenAI-style levels (openrouter.ai/docs/use-cases/reasoning-tokens)
const GEMINI_LEVELS = [
  [/gemini-4-neon/, ['low', 'medium', 'high', 'xhigh']],
  [/gemini-helium|gemini-4-hydrogen/, ['minimal', 'low', 'medium', 'high', 'xhigh']],
  [/gemini-4-carbon|gemini-3\.8-flash|gemini-3\.1-pro/, ['low', 'medium', 'high']],
  [/gemini-3\.6-flash|gemini-3\.5-flash-lite|gemini-3\.1-flash-lite/, ['minimal', 'low', 'medium', 'high']],
  [/nano-banana/, ['minimal', 'medium', 'high']]
];

export function effortOf(provider, model) {
  const id = String(model || '').toLowerCase();
  if (provider === 'anthropic') {
    return { param: 'output_config.effort', values: ['low', 'medium', 'high', 'xhigh', 'max'], note: 'max و xhigh على الموديلات اللي بتدعمهم بس — لو الموديل رفضهم هيقولك.' };
  }
  if (provider === 'gemini') {
    const hit = GEMINI_LEVELS.find(([re]) => re.test(id));
    if (!hit) return null;                       // a model whose levels Google does not list for us
    return { param: 'thinking_level', values: hit[1] };
  }
  if (provider === 'groq') {
    if (!/gpt-oss|qwen|deepseek|reason/i.test(id)) return null;
    return { param: 'reasoning_effort', values: ['low', 'medium', 'high'] };
  }
  if (provider === 'openrouter') {
    return { param: 'reasoning.effort', values: ['minimal', 'low', 'medium', 'high', 'xhigh', 'max'] };
  }
  return null;                                    // token harbor: not verified, so nothing is offered
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

// the provider's own counter, where the provider publishes one
export async function readKeyUsage(provider, key) {
  if (provider !== 'openrouter') return { supported: false, at: Date.now() };
  const res = await fetch('https://openrouter.ai/api/v1/key', { headers: { Authorization: `Bearer ${key}` } });
  if (!res.ok) await throwFor(res);
  const j = await res.json();
  const d = j?.data || {};
  const f = d.free_model_daily_requests || null;
  // the account balance lives on its own endpoint; the key endpoint only knows the key's own cap
  let credits = null;
  try {
    const cr = await fetch('https://openrouter.ai/api/v1/credits', { headers: { Authorization: `Bearer ${key}` } });
    if (cr.ok) {
      const cj = await cr.json();
      const cd = cj?.data || {};
      const total = num(cd.total_credits);
      const used = num(cd.total_usage);
      if (total != null && used != null) credits = { total, used, balance: Math.max(0, total - used) };
    }
  } catch { credits = null; }
  return {
    supported: true,
    at: Date.now(),
    free: f ? { used: num(f.used), limit: num(f.limit) } : null,
    usage: num(d.usage),
    limit: num(d.limit),
    remaining: num(d.limit_remaining),
    isFreeTier: !!d.is_free_tier,
    credits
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
  const rank = (m) => (m.chat === false ? 2 : 0) + (m.paid ? 1 : 0);
  const score = (m) => {
    const id = m.id.toLowerCase();
    if (/flash-lite|lite|mini|instant|8b|small/.test(id)) return 2;
    if (/flash/.test(id)) return 1;
    return 3;
  };
  return [...list].sort((a, b) => rank(a) - rank(b) || score(a) - score(b) || a.id.localeCompare(b.id));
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

export async function listModels(provider, key, account) {
  const p = PROVIDERS[provider];
  if (!p) throw new Error('مزوّد غير معروف');
  if (!key) throw new Error('محتاج المفتاح الأول');
  return p.listModels(key, account);
}

// Some models refuse a developer/system instruction outright and say so in their own words
// ("Developer instruction is not enabled for this model"). That is the model's rule, not a
// fault and not a key problem: send the same words as a normal first message and let it answer.
// Anything else still fails, with the provider's own error, exactly as before.
function refusesSystem(e) {
  if (!e) return false;
  const code = Number(e.status);
  if (code !== 400 && code !== 422) return false;
  const words = String(e.providerMsg || e.message || '');
  return /developer instruction|system instruction|system message|system role|does not support system/i.test(words);
}

export async function* streamReply({ provider, key, model, system, messages, signal, temperature, maxTokens, meta, image, imageOut, effort, account }) {
  const p = PROVIDERS[provider];
  if (!p) throw new Error('مزوّد غير معروف');
  const opts = { key, model, system, messages, signal, temperature, maxTokens, meta, image, imageOut, effort, account };
  let said = false;
  try {
    for await (const chunk of p.stream(opts)) { said = true; yield chunk; }
  } catch (e) {
    // nothing was said yet, so the persona can be re-sent as a message without repeating words
    if (said || !system || !refusesSystem(e)) throw e;
    yield* p.stream(Object.assign({}, opts, { system: null, messages: [{ role: 'user', content: system }, ...(messages || [])] }));
  }
}

export function friendlyError(e) {
  const msg = String(e && e.message ? e.message : e);
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return ERR.net;
  if (/aborted|AbortError/i.test(msg)) return 'اتوقف.';
  return msg;
}
