import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const pre = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, http-referer, x-title', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const sse = (t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\ndata: [DONE]\n\n`;
const gsse = (t) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] })}\n\n`;
await p.setRequestInterception(true);
p.on('request', (req) => {
  const u = req.url();
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: pre, body: '' });
  const json = (o) => req.respond({ status: 200, headers: { ...pre, 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
  if (u.includes('api.groq.com')) {
    if (u.includes('/models')) return json({ data: [{ id: 'llama-3.3-70b-versatile' }] });
    return setTimeout(() => req.respond({ status: 200, headers: { ...pre, 'Content-Type': 'text/event-stream' }, body: sse('أنا شايف نمشي على الخطة، والميزانية كفاية.') }), 4000);
  }
  if (u.includes('generativelanguage')) {
    if (u.includes('/models?')) return json({ models: [{ name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }] });
    return setTimeout(() => req.respond({ status: 200, headers: { ...pre, 'Content-Type': 'text/event-stream' }, body: gsse('استنى، أنا مش متأكد من الرقم ده. نجيب التفاصيل الأول.') }), 4000);
  }
  req.continue();
});
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 600));
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys = { gemini: 'AIzaFAKE', groq: 'gsk_FAKE', openrouter: '', anthropic: '' };
  s.members = [
    { id: 'mA', name: 'لاما', provider: 'groq', model: 'llama-3.3-70b-versatile', color: '#E2AB50', role: 'member', muted: false, perm: { autoReply: true, replyToMembers: true, length: 'short', creativity: 'balanced' } },
    { id: 'mB', name: 'جيميناي', provider: 'gemini', model: 'gemini-2.5-flash', color: '#5B8DEF', role: 'member', muted: false, perm: { autoReply: true, replyToMembers: true, length: 'short', creativity: 'balanced' } }
  ];
  const t = Date.now();
  s.messages = [
    { id: 'u0', ts: t - 300000, role: 'user', text: 'الميزانية 2000 جنيه والإطلاق 15 يناير', status: 'done' },
    { id: 'm0', ts: t - 240000, role: 'member', memberId: 'mA', name: 'لاما', status: 'done', model: 'llama-3.3-70b-versatile', text: 'تمام، الميزانية كفاية لو قفلنا المصاريف الزيادة.' }
  ];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 800));

// long-press the member message
const box = await p.evaluate(() => { const n = document.querySelector('.msg[data-id="m0"]'); const r = n.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
const client = await p.createCDPSession();
await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x, y: box.y }] });
await new Promise(r => setTimeout(r, 700));
await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await new Promise(r => setTimeout(r, 500));
const sheet = await p.evaluate(() => ({ open: !document.querySelector('#sheet').hidden, title: document.querySelector('#sheetTitle').textContent, rows: [...document.querySelectorAll('#sheetBody .btn')].map(b => b.textContent.trim()) }));
console.log('long-press sheet:', JSON.stringify(sheet));

// tap the reply row
await p.evaluate(() => { const b = [...document.querySelectorAll('#sheetBody .btn')].find(x => x.textContent.trim() === 'رد'); if (b) b.click(); });
await new Promise(r => setTimeout(r, 600));
const bar = await p.evaluate(() => { const r = document.querySelector('#replyBar'); return { hidden: r.hidden, text: r.innerText.replace(/\n/g, ' | ') }; });
console.log('reply bar:', JSON.stringify(bar));
await p.screenshot({ path: '/tmp/type-replybar.png' });

await p.type('#input', 'طيب نجيب التفاصيل إزاي؟');
await p.click('#btnSend');
await new Promise(r => setTimeout(r, 1500));
const typing = await p.evaluate(() => { const t = document.querySelector('#typing'); return { cls: t.className, text: t.innerText.replace(/\n/g, ' '), avatars: t.querySelectorAll('.tav').length }; });
console.log('typing (2 at once):', JSON.stringify(typing));
await p.screenshot({ path: '/tmp/type-two.png' });
// expand names by tapping the line
await p.evaluate(() => document.querySelector('#typing').click());
await new Promise(r => setTimeout(r, 300));
console.log('typing expanded:', JSON.stringify(await p.evaluate(() => document.querySelector('#typing').innerText.replace(/\n/g, ' '))));
await p.screenshot({ path: '/tmp/type-expanded.png' });
await new Promise(r => setTimeout(r, 11000));
const after = await p.evaluate(() => ({ typing: document.querySelector('#typing').className, msgs: [...document.querySelectorAll('.msg')].map(x => x.innerText.replace(/\n/g, ' | ').slice(0, 110)) }));
console.log('after replies:', JSON.stringify(after));
await p.screenshot({ path: '/tmp/type-quote.png' });
// tap the quote to jump + highlight
await p.evaluate(() => { const q = [...document.querySelectorAll('.msg .quote')].pop(); if (q) q.click(); });
await new Promise(r => setTimeout(r, 500));
console.log('highlight:', await p.evaluate(() => !!document.querySelector('.msg.hl')));
await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
await new Promise(r => setTimeout(r, 300));
await p.screenshot({ path: '/tmp/type-quote-light.png' });
console.log('errors', JSON.stringify(errs));
await b.close();
