import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const pre = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, http-referer, x-title, x-api-key, anthropic-version, anthropic-dangerous-direct-browser-access', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
await p.setRequestInterception(true);
p.on('request', (req) => {
  const u = req.url();
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: pre, body: '' });
  if (u.includes('generativelanguage')) {
    if (u.includes('/models?')) return req.respond({ status: 200, headers: { ...pre, 'Content-Type': 'application/json' }, body: JSON.stringify({ models: [{ name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }] }) });
    return; // never answers: the provider hangs
  }
  req.continue();
});
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 500));
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys = { gemini: 'AIzaFAKE', groq: '', openrouter: '', anthropic: '' };
  s.members = [{ id: 'mFail', name: 'جيميناي', provider: 'gemini', model: 'gemini-2.5-flash', color: '#5B8DEF', role: 'member', muted: false, perm: { autoReply: true } }];
  s.messages = [];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 500));
const t0 = Date.now();
await p.type('#input', 'في حد سامع؟');
await p.click('#btnSend');
let res = null;
for (let i = 0; i < 32; i += 1) {
  await new Promise(r => setTimeout(r, 1000));
  res = await p.evaluate(() => {
    const f = document.querySelector('.msg.failmsg .fail');
    if (f) return { head: f.querySelector('.fail-head')?.textContent, line: f.querySelector('.fail-line')?.textContent };
    return { spinning: !!document.querySelector('.msg .dots') };
  });
  if (res.head) break;
}
console.log('after', Math.round((Date.now() - t0) / 1000) + 's', JSON.stringify(res));
await p.screenshot({ path: '/tmp/fail-hang.png' });
console.log('errors', JSON.stringify(errs));
await b.close();
