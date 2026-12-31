import puppeteer from 'puppeteer-core';
import fs from 'fs';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const MODE = process.env.MODE || 'dark';
const OUT = `/tmp/usage2-${MODE}.png`;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument(() => {
  const real = window.fetch;
  window.fetch = async (url, opts) => {
    const u = String(url);
    if (u.includes('generativelanguage.googleapis.com')) {
      if (u.includes('/models?')) return new Response(JSON.stringify({ models: [{ name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      return new Response(JSON.stringify({ error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 10, model: gemini-2.5-flash' } }), { status: 429, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.includes('openrouter.ai/api/v1/key')) return new Response(JSON.stringify({ data: { limit: 20, limit_remaining: 12.5, usage: 7.5, is_free_tier: false, free_model_daily_requests: { used: 31, limit: 50 } } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (u.includes('openrouter.ai/api/v1/credits')) return new Response(JSON.stringify({ data: { total_credits: 25, total_usage: 12.5 } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (u.includes('openrouter.ai/api/v1/models')) return new Response(JSON.stringify({ data: [{ id: 'meta-llama/llama-3.1-8b-instruct:free', name: 'Llama 3.1 8B', pricing: { prompt: '0', completion: '0' } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (u.includes('openrouter.ai/api/v1/chat/completions')) return new Response(JSON.stringify({ error: { code: 402, message: 'Insufficient credits: this request requires more credits than your remaining balance.', metadata: { limit_source: 'credits' } } }), { status: 402, headers: { 'Content-Type': 'application/json' } });
    return real(url, opts);
  };
});
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 500));
await p.evaluate((MODE) => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.theme = MODE;
  s.keys = { gemini: 'AIzaFAKE', groq: '', openrouter: 'sk-or-v1-FAKEKEY1234', anthropic: '' };
  s.members = [
    { id: 'mG', name: 'جيميناي', provider: 'gemini', model: 'gemini-2.5-flash', color: '#5B8DEF', role: 'member', muted: false, perm: { autoReply: true, replyToMembers: true, length: 'short', creativity: 'balanced' } },
    { id: 'mO', name: 'لاما', provider: 'openrouter', model: 'meta-llama/llama-3.1-8b-instruct:free', color: '#B98CF0', role: 'member', muted: false, perm: { autoReply: true, replyToMembers: true, length: 'short', creativity: 'balanced' } }
  ];
  s.messages = [];
  s.limits = { 'gemini:gemini-2.5-flash': { at: Date.now(), rate: { reqLeft: 8, reqLimit: 10 } } };
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
}, MODE);
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 600));
await p.evaluate((m) => { const s = JSON.parse(localStorage.getItem('ghurfa.state.v1')); s.theme = m; localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); document.documentElement.dataset.theme = m; }, MODE);
await p.type('#input', 'قوللي حاجة سريعة');
await p.click('#btnSend');
await new Promise(r => setTimeout(r, 3000));
await p.type('#input', 'لاما قوللي حاجة سريعة');
await p.click('#btnSend');
await new Promise(r => setTimeout(r, 3000));
const st2 = await p.evaluate(() => JSON.parse(localStorage.getItem('ghurfa.state.v1')));
const limits = st2.limits;
const msgs = st2.messages.map(m => ({ role: m.role, member: m.memberId, status: m.status, err: (m.error || '').slice(0, 40) }));
await p.evaluate(() => { document.querySelector('#btnUsage').click(); });
await new Promise(r => setTimeout(r, 1400));
await p.screenshot({ path: OUT });
await p.evaluate(() => { const b = document.querySelector('#sheetBody'); if (b) b.scrollTop = b.scrollHeight; });
await new Promise(r => setTimeout(r, 700));
await p.screenshot({ path: OUT.replace('.png', '-bottom.png') });
const text = await p.evaluate(() => document.querySelector('#sheetBody')?.innerText || '');
console.log(JSON.stringify({
  mode: MODE,
  blockedGemini: !!(limits['gemini:gemini-2.5-flash'] && limits['gemini:gemini-2.5-flash'].blocked),
  blockedOpenRouter: !!(limits['openrouter:meta-llama/llama-3.1-8b-instruct:free'] && limits['openrouter:meta-llama/llama-3.1-8b-instruct:free'].blocked),
  openRouterSource: (limits['openrouter:meta-llama/llama-3.1-8b-instruct:free'] || {}).blocked?.source || null,
  hasStopBlock: text.includes('واقفين دلوقتي'),
  hasLimitSource: text.includes('limit_source: credits'),
  hasCredits: text.includes('فاضل $12.50'),
  hasLocalCount: text.includes('عداد التطبيق — آخر دقيقة'),
  hasGoogleMsg: text.includes('Quota exceeded'),
  msgs, errs
}, null, 1));
await b.close();
