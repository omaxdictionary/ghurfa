// ===== الغرفة: state + storage (everything stays on this device) =====
const KEY = 'ghurfa.state.v1';
const ROOM = 'main';

export const COLORS = [
  '#5B8DEF', '#2FBF87', '#E2AB50', '#B98CF0',
  '#F2765A', '#3FBFD0', '#D8739E', '#8FA85B'
];

export const PROVIDER_ORDER = ['gemini', 'groq', 'openrouter', 'tokenharbor', 'anthropic'];

// a member is a model, so its identity comes from the model id itself
export const FAMILIES = {
  gemini:   { label: 'Gemini',    color: '#5B8DEF' },
  claude:   { label: 'Claude',    color: '#D97757' },
  llama:    { label: 'Llama',     color: '#F2765A' },
  deepseek: { label: 'DeepSeek',  color: '#7C8CF8' },
  qwen:     { label: 'Qwen',      color: '#B98CF0' },
  glm:      { label: 'GLM',       color: '#3FBFD0' },
  gptoss:   { label: 'GPT-OSS',   color: '#2FBF87' },
  mistral:  { label: 'Mistral',   color: '#E2AB50' },
  nemotron: { label: 'Nemotron',  color: '#8FA85B' },
  kimi:     { label: 'Kimi',      color: '#D8739E' },
  other:    { label: 'موديلات تانية', color: '#9AA2AD' }
};

export function familyOf(modelId) {
  const m = String(modelId || '').toLowerCase();
  if (/claude|anthropic/.test(m)) return 'claude';
  if (/gemini|imagen|nano-banana/.test(m)) return 'gemini';
  if (/llama|meta-llama/.test(m)) return 'llama';
  if (/deepseek/.test(m)) return 'deepseek';
  if (/qwen|qwq|alibaba/.test(m)) return 'qwen';
  if (/glm|z-ai|zhipu/.test(m)) return 'glm';
  if (/gpt-oss|openai\/gpt|^gpt/.test(m)) return 'gptoss';
  if (/mistral|mixtral|codestral/.test(m)) return 'mistral';
  if (/nemotron|nvidia/.test(m)) return 'nemotron';
  if (/kimi|moonshot/.test(m)) return 'kimi';
  return 'other';
}

export const DEFAULT_MODELS = {
  gemini: ['gemini-2.5-flash', 'gemini-3-flash-preview', 'gemini-3-pro-preview', 'gemini-2.5-pro', 'gemini-2.5-flash-lite'],
  groq: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'openai/gpt-oss-120b', 'qwen/qwen3-32b'],
  openrouter: [
    'google/gemma-4-31b-it:free',
    'z-ai/glm-5.3:free',
    'nvidia/nemotron-3-ultra-550b-a55b:free',
    'recursive/flint-v1.1:free'
  ],
  anthropic: ['claude-sonnet-5-6', 'claude-haiku-5-5']
};

let uid = 0;
export function id(prefix = 'm') {
  uid += 1;
  return prefix + '-' + Date.now().toString(36) + '-' + uid.toString(36) + Math.random().toString(36).slice(2, 6);
}

function seed() {
  const now = Date.now();
  return {
    version: 1,
    createdAt: now,
    owner: { name: 'عمر' },
    theme: 'dark',
    keys: { gemini: '', groq: '', openrouter: '', tokenharbor: '', anthropic: '' },
    spares: { gemini: [], groq: [], openrouter: [], tokenharbor: [], anthropic: [] },
    models: {},
    verified: {},
    memory: {},
    roomId: ROOM,
    room: { anchors: [], topics: [], recent: '', at: 0, manual: { anchors: [], topics: [] }, hide: [] },
    memoryOn: true,
    tone: 50,
    strict: false,
    selfLog: {},
    usage: { day: '', models: {} },
    limits: {},
    supervision: { on: false, memberId: null },
    panel: { side: 'left', hidden: false },
    members: [],
    messages: []
  };
}

function mk(o) {
  return {
    id: id('mem'),
    name: o.name,
    provider: o.provider,
    model: o.model,
    family: o.family || familyOf(o.model),
    auto: o.auto !== false,
    joinedAt: o.joinedAt || Date.now(),
    renamed: !!o.renamed,
    color: o.color || (FAMILIES[familyOf(o.model)] || FAMILIES.other).color,
    persona: o.persona || '',
    task: '',
    muted: !!o.muted,
    role: o.role || 'member',
    voice: o.voice || '',
    quirk: o.quirk || '',
    perm: Object.assign({
      autoReply: true,
      replyToMembers: true,
      moderatable: true,
      length: 'short',
      creativity: 'balanced'
    }, o.perm || {}),
    createdAt: Date.now()
  };
}

export function makeMember(o) { return mk(o); }

export let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) {
      const fresh = seed();
      try { localStorage.setItem(KEY, JSON.stringify(fresh)); } catch {}
      return fresh;
    }
    const s = JSON.parse(raw);
    if (!s || !Array.isArray(s.members)) return seed();
    s.keys = Object.assign({ gemini: '', groq: '', openrouter: '', tokenharbor: '', anthropic: '' }, s.keys || {});
    s.owner = s.owner || { name: 'عمر' };
    s.supervision = s.supervision || { on: false, memberId: null };
    s.panel = s.panel || { side: 'left', hidden: false };
    if (!s.roomId) s.roomId = ROOM;
    // older builds wrote notices into the transcript; they are not messages
    if (Array.isArray(s.messages)) {
      const kept = s.messages.filter((m) => m && m.role !== 'notice');
      if (kept.length !== s.messages.length) {
        s.messages = kept;
        try { localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); } catch (e) { /* private mode */ }
      }
    }
    if (s.panel.side !== 'left' && s.panel.side !== 'right') s.panel.side = 'left';
    s.models = s.models || {};
    s.memory = s.memory || {};
    s.room = Object.assign({ anchors: [], topics: [], recent: '', at: 0, manual: { anchors: [], topics: [] }, hide: [] }, s.room || {});
    s.room.manual = Object.assign({ anchors: [], topics: [] }, s.room.manual || {});
    s.room.hide = Array.isArray(s.room.hide) ? s.room.hide : [];
    s.memoryOn = s.memoryOn !== false;
    s.tone = Number.isFinite(Number(s.tone)) ? Math.max(0, Math.min(100, Number(s.tone))) : 50;
    s.strict = !!s.strict;
    s.selfLog = s.selfLog || {};
    s.usage = Object.assign({ day: '', models: {} }, s.usage || {});
    s.limits = s.limits || {};
    for (const m of s.members) {
      m.voice = m.voice || '';
      m.quirk = m.quirk || '';
      m.family = m.family || familyOf(m.model);
      m.joinedAt = m.joinedAt || m.createdAt || Date.now();
      if (m.color == null) m.color = (FAMILIES[m.family] || FAMILIES.other).color;
    }
    s.spares = Object.assign({ gemini: [], groq: [], openrouter: [], tokenharbor: [], anthropic: [] }, s.spares || {});
    s.verified = s.verified || {};
    for (const m of s.members) {
      m.perm = Object.assign({ autoReply: true, replyToMembers: true, moderatable: true, length: 'short', creativity: 'balanced' }, m.perm || {});
    }
    s.messages = Array.isArray(s.messages) ? s.messages : [];
    // any message left "streaming" from a previous session is dead
    for (const m of s.messages) {
      if (m.status === 'streaming' || m.status === 'pending') { m.status = 'error'; m.error = m.error || 'اتقطع قبل ما يخلص.'; }
    }
    return s;
  } catch {
    return seed();
  }
}

let t = null;
export function save(now = false) {
  if (state.messages.length > 300) state.messages = state.messages.slice(-300);
  const write = () => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { console.warn('save failed', e); }
  };
  if (now) { clearTimeout(t); write(); return; }
  clearTimeout(t);
  t = setTimeout(write, 120);
}

export function resetAll() {
  localStorage.removeItem(KEY);
  state = seed();
  save(true);
  return state;
}

export function memberById(mid) {
  return state.members.find((m) => m.id === mid) || null;
}

export function hasKey(provider) {
  return !!(state.keys && state.keys[provider] && state.keys[provider].trim());
}

export function keysFor(provider) {
  const primary = (state.keys && state.keys[provider] || '').trim();
  const spares = ((state.spares && state.spares[provider]) || []).map((k) => String(k).trim()).filter(Boolean);
  return [...new Set([primary, ...spares].filter(Boolean))];
}

export function addMessage(m) {
  const msg = Object.assign({
    id: id('msg'),
    ts: Date.now(),
    role: 'user',
    status: 'done'
  }, m);
  state.messages.push(msg);
  save();
  return msg;
}

export function findMessage(mid) {
  return state.messages.find((m) => m.id === mid) || null;
}

export function formatTime(ts) {
  return new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export function formatDay(ts) {
  const d = new Date(ts);
  const today = new Date();
  const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(today) - startOf(d)) / 86400000);
  if (diff === 0) return 'النهاردة';
  if (diff === 1) return 'إمبارح';
  const f = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' });
  return diff < 7 ? f.format(d) : new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
}

// ----- usage the app counted itself (never a provider figure) -----
export function dayKey(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export function usageToday() {
  if (!state.usage || state.usage.day !== dayKey()) state.usage = { day: dayKey(), models: {} };
  return state.usage;
}

export function usedToday(provider, model) {
  const row = usageToday().models[provider + ':' + model];
  return row ? row.n : 0;
}

export function recordUse(provider, model) {
  const u = usageToday();
  const k = provider + ':' + model;
  const row = u.models[k] || (u.models[k] = { n: 0, first: Date.now(), last: 0 });
  row.n += 1;
  row.last = Date.now();
  save();
  return row;
}

// ----- local request counters (the app's own tally, never a provider figure) -----
// Google resets its limits at midnight Pacific, so the local day follows that clock.
export function pacificDay(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

export function bumpLocal(provider, model, tokens = 0) {
  state.local = state.local || {};
  const k = provider + ':' + model;
  const day = pacificDay();
  const now = Date.now();
  let row = state.local[k];
  if (!row || row.day !== day) row = state.local[k] = { day, rpd: 0, reqs: [], toks: [] };
  row.rpd += 1;
  row.reqs = (row.reqs || []).filter((t) => now - t < 60000).concat(now);
  if (tokens) row.toks = (row.toks || []).filter(([t]) => now - t < 60000).concat([[now, tokens]]);
  else row.toks = (row.toks || []).filter(([t]) => now - t < 60000);
  save();
  return row;
}

export function localWindow(provider, model) {
  const row = (state.local || {})[provider + ':' + model];
  const day = pacificDay();
  if (!row || row.day !== day) return { day, rpd: 0, rpm: 0, tpm: 0, hasTokens: false };
  const now = Date.now();
  const reqs = (row.reqs || []).filter((t) => now - t < 60000);
  const toks = (row.toks || []).filter(([t]) => now - t < 60000);
  return {
    day,
    rpd: row.rpd || 0,
    rpm: reqs.length,
    tpm: toks.reduce((a, [, n]) => a + n, 0),
    hasTokens: toks.length > 0
  };
}

export function setLimit(key, data) {
  state.limits = state.limits || {};
  state.limits[key] = Object.assign({ at: Date.now() }, data);
  save();
}

export function getLimit(key) {
  return (state.limits || {})[key] || null;
}
