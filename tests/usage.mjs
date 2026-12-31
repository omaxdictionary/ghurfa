import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const pre = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const sse = (t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\ndata: [DONE]\n\n`;
let orHits = 0;
await p.setRequestInterception(true);
p.on('request', (req) => {
  const u = req.url();
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: pre, body: '' });
  if (u.includes('openrouter.ai/api/v1/key')) {
    orHits += 1;
    return req.respond({ status: 200, headers: { ...pre, 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { label: 'ghurfa', usage: 12.4, usage_daily: 1.2, limit: null, limit_remaining: null, is_free_tier: true, free_model_daily_requests: { used: 37, limit: 50 } } }) });
  }
  if (u.includes('api.groq.com')) {
    if (u.includes('/models')) return req.respond({ status: 200, headers: { ...pre, 'Content-Type': 'application/json' }, body: JSON.stringify({ data: [{ id: 'llama-3.3-70b-versatile' }] }) });
    return req.respond({ status: 200, headers: { ...pre, 'Content-Type': 'text/event-stream' }, body: sse('تمام، شغال.') });
  }
  req.continue();
});
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 700));
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  const d = new Date();
  const day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  s.keys = { gemini: 'AIzaFAKE123', groq: 'gsk_FAKE', openrouter: 'sk-or-v1-aaaabbbbcccc1234', anthropic: 'sk-ant-FAKE' };
  s.spares = { gemini: [], groq: ['gsk_FAKE2'], openrouter: ['sk-or-v1-ddddeeeeffff9876'], anthropic: [] };
  s.usage = { day, models: {
    'gemini:gemini-2.5-flash': { n: 3, first: Date.now() - 3e6, last: Date.now() - 1e5 },
    'groq:llama-3.3-70b-versatile': { n: 9, first: Date.now() - 5e6, last: Date.now() - 2e5 },
    'openrouter:google/gemma-4-31b-it:free': { n: 4, first: Date.now() - 4e6, last: Date.now() - 3e5 }
  } };
  s.limits = { 'anthropic:claude-haiku-5-5': { rate: { reqLimit: '50', reqLeft: '47' }, at: Date.now() - 90000 } };
  const seedA = s.members[0];
  s.members = s.members.concat([{ ...seedA, id: 'mC', name: 'كلود', provider: 'anthropic', model: 'claude-haiku-5-5', color: '#E2AB50', role: 'member' }]);
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 800));
await p.click('#btnUsage');
await new Promise(r => setTimeout(r, 1400));
const txt = await p.evaluate(() => document.querySelector('#sheetBody').innerText);
console.log('--- usage sheet text ---\n' + txt);
console.log('orHits', orHits);
await p.screenshot({ path: '/tmp/use-dark.png' });
await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
await new Promise(r => setTimeout(r, 400));
await p.screenshot({ path: '/tmp/use-light.png' });
await p.evaluate(() => { const b = document.querySelector('#sheetBody'); b.scrollTop = b.scrollHeight; });
await new Promise(r => setTimeout(r, 400));
await p.screenshot({ path: '/tmp/use-light2.png' });
await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
await new Promise(r => setTimeout(r, 300));
await p.screenshot({ path: '/tmp/use-dark2.png' });
await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
// counter check: send one message, groq member replies -> groq count goes 9 -> 10
await p.evaluate(() => document.querySelector('#sheetClose').click());
await new Promise(r => setTimeout(r, 400));
const before = await p.evaluate(() => JSON.parse(localStorage.getItem('ghurfa.state.v1')).usage.models['groq:llama-3.3-70b-versatile'].n);
await p.type('#input', 'اختبار العداد');
await p.click('#btnSend');
await new Promise(r => setTimeout(r, 7000));
const after = await p.evaluate(() => JSON.parse(localStorage.getItem('ghurfa.state.v1')).usage.models['groq:llama-3.3-70b-versatile'].n);
console.log('groq counter', before, '->', after);
console.log('errors', JSON.stringify(errs));
await b.close();
