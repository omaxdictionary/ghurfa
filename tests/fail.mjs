import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const pre = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, http-referer, x-title, x-api-key, anthropic-version, anthropic-dangerous-direct-browser-access', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const sse = (t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\ndata: [DONE]\n\n`;
let MODE = '';
await p.setRequestInterception(true);
p.on('request', (req) => {
  const u = req.url();
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: pre, body: '' });
  const json = (o, s = 200) => req.respond({ status: s, headers: { ...pre, 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
  if (u.includes('api.groq.com')) {
    if (u.includes('/models')) return json({ data: [{ id: 'llama-3.3-70b-versatile' }] });
    if (MODE === 'quota') return json({ error: { message: 'Rate limit reached for model llama-3.3-70b-versatile on requests per day (RPD): Limit 100' } }, 429);
    if (MODE === 'rate') return json({ error: { message: 'Rate limit reached for model llama-3.3-70b-versatile on tokens per minute (TPM)' } }, 429);
    if (MODE === 'model') return json({ error: { message: 'The model `llama-3.3-70b-versatile` does not exist' } }, 404);
    return req.respond({ status: 200, headers: { ...pre, 'Content-Type': 'text/event-stream' }, body: sse('تمام.') });
  }
  if (u.includes('generativelanguage')) {
    if (u.includes('/models?')) return json({ models: [{ name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }] });
    if (MODE === 'down') return json({ error: { message: 'The service is currently unavailable' } }, 503);
    return req.respond({ status: 200, headers: { ...pre, 'Content-Type': 'text/event-stream' }, body: sse('تمام.') });
  }
  if (u.includes('api.anthropic.com')) {
    if (u.includes('/models')) return json({ data: [{ id: 'claude-haiku-5-5', display_name: 'Claude Haiku 5.5' }] });
    return json({ error: { message: 'invalid x-api-key' } }, 401);
  }
  if (u.includes('openrouter.ai')) {
    if (u.includes('/models')) return json({ data: [{ id: 'google/gemma-4-31b-it:free', name: 'Gemma 4 31B (free)' }] });
    if (u.includes('/key')) return json({ data: { free_model_daily_requests: { used: 5, limit: 50 } } });
    return req.respond({ status: 200, headers: { ...pre, 'Content-Type': 'text/event-stream' }, body: sse('أنا أرد مكانه: خلاص، هنمشي على الخطة.') });
  }
  req.continue();
});

const scenarios = [
  { mode: 'quota', provider: 'groq', model: 'llama-3.3-70b-versatile', name: 'لاما', keys: true, shot: '/tmp/fail-quota.png', tap: true },
  { mode: 'rate', provider: 'groq', model: 'llama-3.3-70b-versatile', name: 'لاما', keys: true, shot: '/tmp/fail-rate.png' },
  { mode: 'down', provider: 'gemini', model: 'gemini-2.5-flash', name: 'جيميناي', keys: true, shot: '/tmp/fail-down.png' },
  { mode: 'model', provider: 'groq', model: 'llama-3.3-70b-versatile', name: 'لاما', keys: true, shot: '/tmp/fail-model.png' },
  { mode: 'key', provider: 'anthropic', model: 'claude-haiku-5-5', name: 'كلود', keys: true, shot: '/tmp/fail-key.png' },
  { mode: 'nokey', provider: 'anthropic', model: 'claude-haiku-5-5', name: 'كلود', keys: false, shot: '/tmp/fail-nokey.png' }
];

const out = [];
for (const sc of scenarios) {
  MODE = sc.mode;
  await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
  await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
  await p.reload({ waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 500));
  await p.evaluate((sc) => {
    const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
    s.keys = { gemini: sc.keys ? 'AIzaFAKE' : '', groq: sc.keys ? 'gsk_FAKE' : '', openrouter: 'sk-or-v1-FAKE', anthropic: sc.keys ? 'sk-ant-FAKE' : '' };
    if (!sc.keys) s.keys = { gemini: '', groq: '', openrouter: 'sk-or-v1-FAKE', anthropic: '' };
    s.members = [
      { id: 'mFail', name: sc.name, provider: sc.provider, model: sc.model, color: '#E2AB50', role: 'member', muted: false, persona: '', voice: '', quirk: '', perm: { autoReply: true, replyToMembers: true, moderatable: true, length: 'short', creativity: 'balanced' } },
      { id: 'mCover', name: 'جيما', provider: 'openrouter', model: 'google/gemma-4-31b-it:free', color: '#B98CF0', role: 'member', muted: false, persona: '', voice: '', quirk: '', perm: { autoReply: false, replyToMembers: true, moderatable: true, length: 'short', creativity: 'balanced' } }
    ];
    s.messages = [];
    localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
  }, sc);
  await p.reload({ waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 500));
  await p.type('#input', 'يا ' + sc.name + ' رأيك إيه؟');
  await p.click('#btnSend');
  await new Promise(r => setTimeout(r, 4500));
  const card = await p.evaluate(() => {
    const f = document.querySelector('.msg.failmsg .fail');
    if (!f) return null;
    return { head: f.querySelector('.fail-head')?.textContent, line: f.querySelector('.fail-line')?.textContent, tail: f.querySelector('.fail-tail')?.textContent, act: f.querySelector('.fail-act')?.innerText };
  });
  out.push({ mode: sc.mode, card });
  await p.screenshot({ path: sc.shot });
  if (sc.tap) {
    await p.evaluate(() => { const b = [...document.querySelectorAll('.fail-act .btn')][0]; if (b) b.click(); });
    await new Promise(r => setTimeout(r, 4000));
    out.push({ mode: 'cover-tap', after: await p.evaluate(() => ({
      act: document.querySelector('.msg.failmsg .fail-act')?.innerText,
      last: [...document.querySelectorAll('.msg')].slice(-1)[0]?.innerText.slice(0, 120)
    })) });
    await p.screenshot({ path: '/tmp/fail-cover.png' });
    await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
    await new Promise(r => setTimeout(r, 300));
    await p.screenshot({ path: '/tmp/fail-cover-light.png' });
  }
}
console.log(JSON.stringify(out, null, 1));
console.log('errors', JSON.stringify(errs));
await b.close();
