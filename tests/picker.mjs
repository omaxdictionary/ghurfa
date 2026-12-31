import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const pre = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, http-referer, x-title', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
await p.setRequestInterception(true);
p.on('request', (req) => {
  const u = req.url();
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: pre, body: '' });
  const json = (o) => req.respond({ status: 200, headers: { ...pre, 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
  if (u.includes('generativelanguage')) {
    return json({ models: [
      { name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent', 'countTokens'] },
      { name: 'models/gemini-2.5-pro', displayName: 'Gemini 2.5 Pro', supportedGenerationMethods: ['generateContent', 'countTokens'] },
      { name: 'models/gemini-2.5-flash-preview-tts', displayName: 'Gemini 2.5 Flash TTS', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/imagen-4.0-generate', displayName: 'Imagen 4', supportedGenerationMethods: ['predict'] },
      { name: 'models/text-embedding-004', displayName: 'Text Embedding 004', supportedGenerationMethods: ['embedContent'] },
      { name: 'models/gemini-live-1', displayName: 'Gemini Live', supportedGenerationMethods: ['bidiGenerateContent'] }
    ] });
  }
  req.continue();
});
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 600));
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys = { gemini: 'AIzaFAKE', groq: '', openrouter: '', anthropic: '' };
  s.verified = { gemini: true };
  s.messages = [];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 700));
await p.click('#btnMembers');
await new Promise(r => setTimeout(r, 600));
console.log('members sheet buttons:', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('#sheetBody button')].map(b => b.textContent.trim().slice(0, 40)).slice(0, 12))));
await p.evaluate(() => { const b = [...document.querySelectorAll('#sheetBody button')].find(x => /إضافة عضو/.test(x.textContent)); if (b) b.click(); });
await new Promise(r => setTimeout(r, 700));
console.log('add sheet:', JSON.stringify(await p.evaluate(() => ({ title: document.querySelector('#sheetTitle').textContent, text: document.querySelector('#sheetBody').innerText.slice(0, 400), clicky: [...document.querySelectorAll('#sheetBody button, #sheetBody .member-row, #sheetBody .prov')].map(b => (b.className || '') + '|' + b.textContent.trim().slice(0, 24)).slice(0, 14) }))));
await p.evaluate(() => { const b = [...document.querySelectorAll('#sheetBody button')].find(x => /Google AI Studio/.test(x.textContent)); if (b) b.click(); });
await new Promise(r => setTimeout(r, 1500));
const rows = await p.evaluate(() => [...document.querySelectorAll('.model-item')].map(x => ({ t: x.innerText.replace(/\n/g, ' · '), off: x.disabled })));
console.log('picker rows:', JSON.stringify(rows, null, 1));
await p.screenshot({ path: '/tmp/picker-dark.png' });
await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
await new Promise(r => setTimeout(r, 300));
await p.screenshot({ path: '/tmp/picker-light.png' });
console.log('errors', JSON.stringify(errs));
await b.close();
