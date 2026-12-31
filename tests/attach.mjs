import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', e => { errs.push(e.message); console.log('PAGEERROR:', e.message); });
p.on('console', m => { const t = m.text(); if (/error|Error|failed/.test(t) && !/Password field|Failed to load resource/.test(t)) console.log('PAGELOG:', t); });
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const pre = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, http-referer, x-title', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const bodies = [];
let NOVISION = false;
await p.setRequestInterception(true);
p.on('request', (req) => {
  const u = req.url();
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: pre, body: '' });
  const json = (o, s = 200) => req.respond({ status: s, headers: { ...pre, 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
  if (u.includes('api.groq.com')) {
    if (u.includes('/models')) return json({ data: [{ id: 'llama-3.3-70b-versatile' }] });
    if (req.postData()) bodies.push({ who: 'groq', body: req.postData().slice(0, 4000) });
    if (NOVISION) return json({ error: { message: 'This model does not support image input' } }, 400);
    return req.respond({ status: 200, headers: { ...pre, 'Content-Type': 'text/event-stream' }, body: `data: ${JSON.stringify({ choices: [{ delta: { content: 'شفت الصورة: مربع أزرق كبير. مفيش تفاصيل تانية.' } }] })}\n\ndata: [DONE]\n\n` });
  }
  if (u.includes('generativelanguage')) {
    if (u.includes('/models?')) return json({ models: [{ name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }] });
    if (req.postData()) bodies.push({ who: 'gemini', body: req.postData().slice(0, 4000) });
    return req.respond({ status: 200, headers: { ...pre, 'Content-Type': 'text/event-stream' }, body: `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'الصورة فيها مستطيل أزرق سادة.' }] } }] })}\n\n` });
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
    { id: 'mB', name: 'جيميناي', provider: 'gemini', model: 'gemini-2.5-flash', color: '#5B8DEF', role: 'member', muted: false, perm: { autoReply: false, replyToMembers: true, length: 'short', creativity: 'balanced' } }
  ];
  s.messages = [];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 700));

// the + sheet
await p.click('#btnPlus');
await new Promise(r => setTimeout(r, 500));
console.log('sheet:', JSON.stringify(await p.evaluate(() => ({ title: document.querySelector('#sheetTitle').textContent, rows: [...document.querySelectorAll('.attrow')].map(x => x.innerText.replace(/\n/g, ' · ')), note: document.querySelector('#sheetBody .uqnote')?.textContent.slice(0, 120) }))));
await p.screenshot({ path: '/tmp/attach-sheet.png' });

// pick the photo
const [chooser] = await Promise.all([p.waitForFileChooser(), p.evaluate(() => { const b = [...document.querySelectorAll('.attrow')][1]; b.click(); })]);
await chooser.accept(['/tmp/test-photo.png']);
await new Promise(r => setTimeout(r, 1500));
console.log('attach bar:', JSON.stringify(await p.evaluate(() => ({ hidden: document.querySelector('#attachBar').hidden, text: document.querySelector('#attachBar').innerText.replace(/\n/g, ' · ') }))));
await p.screenshot({ path: '/tmp/attach-bar.png' });

// send it
await p.type('#input', 'شوف الصورة دي وقولّي فيها ايه');
await p.click('#btnSend');
await new Promise(r => setTimeout(r, 6000));
console.log('room:', JSON.stringify(await p.evaluate(() => ({ img: !!document.querySelector('.msgimg img'), src: (document.querySelector('.msgimg img')?.src || '').slice(0, 12), msgs: [...document.querySelectorAll('.msg')].map(x => x.innerText.replace(/\n/g, ' | ').slice(0, 90)) }))));
console.log('errors so far', JSON.stringify(errs));
console.log('image reached providers:', JSON.stringify(bodies.map(x => ({ who: x.who, hasImage: /image_url|inline_data/.test(x.body), b64: /base64,|"data"/.test(x.body) }))));
await p.screenshot({ path: '/tmp/attach-room.png' });

// a text file
const [ch2] = await Promise.all([p.waitForFileChooser(), (async () => { await p.click('#btnPlus'); await new Promise(r => setTimeout(r, 400)); await p.evaluate(() => { const b = [...document.querySelectorAll('.attrow')][2]; b.click(); }); })()]);
await ch2.accept(['/tmp/notes.txt']);
await new Promise(r => setTimeout(r, 1200));
console.log('text bar:', JSON.stringify(await p.evaluate(() => document.querySelector('#attachBar').innerText.replace(/\n/g, ' · '))));
bodies.length = 0;
await p.click('#btnSend');
await new Promise(r => setTimeout(r, 6000));
console.log('text reached provider:', JSON.stringify(bodies.map(x => ({ who: x.who, hasText: x.body.includes('2400 جنيه') }))));
await p.screenshot({ path: '/tmp/attach-text.png' });

// a model that cannot see images
NOVISION = true;
await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
const [ch3] = await Promise.all([p.waitForFileChooser(), (async () => { await p.click('#btnPlus'); await new Promise(r => setTimeout(r, 400)); await p.evaluate(() => { const b = [...document.querySelectorAll('.attrow')][1]; b.click(); }); })()]);
await ch3.accept(['/tmp/test-photo.png']);
await new Promise(r => setTimeout(r, 1400));
await p.click('#btnSend');
await new Promise(r => setTimeout(r, 5000));
console.log('novision card:', JSON.stringify(await p.evaluate(() => { const f = document.querySelector('.msg.failmsg .fail'); return f ? { head: f.querySelector('.fail-head')?.textContent, line: f.querySelector('.fail-line')?.textContent } : null; })));
await p.screenshot({ path: '/tmp/attach-novision.png' });
console.log('errors', JSON.stringify(errs));
await b.close();
