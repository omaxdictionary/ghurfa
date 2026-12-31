// the picture must end up clean: the halftone dots are a wait effect, not part of the photo
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const B64 = fs.readFileSync(new URL('./fixtures/refimg.png', import.meta.url)).toString('base64');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument((b64) => {
  const realFetch = window.fetch;
  window.fetch = async (url, opts) => {
    const u = String(url);
    if (!u.includes('generativelanguage.googleapis.com')) return realFetch(url, opts);
    if (u.includes('/models?')) return new Response(JSON.stringify({ models: [{ name: 'models/gemini-2.5-flash-image', displayName: 'Gemini 2.5 Flash Image', supportedGenerationMethods: ['generateContent'] }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    const enc = new TextEncoder();
    const stream = new ReadableStream({ async start(ctrl) {
      await new Promise((r) => setTimeout(r, 4000));
      ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: b64 } }] } }] })}\n\n`));
      ctrl.close();
    } });
    return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };
}, B64);
const out = {};
for (const mode of ['dark', 'light']) {
  await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
  await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
  await p.reload({ waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 500));
  await p.evaluate((mode) => {
    const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
    s.theme = mode;
    s.keys = { gemini: 'AIzaFAKE', groq: '', openrouter: '', anthropic: '' };
    s.members = [{ id: 'mI', name: 'رسّام', provider: 'gemini', model: 'gemini-2.5-flash-image', color: '#E9724C', role: 'member', muted: false, perm: { autoReply: true, replyToMembers: true, length: 'short', creativity: 'balanced' } }];
    s.messages = [];
    localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
  }, mode);
  await p.reload({ waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 600));
  await p.type('#input', 'ارسملي صورة غروب في الجبال');
  await p.click('#btnSend');
  await new Promise((r) => setTimeout(r, 1800));
  const waiting = await p.evaluate(() => Number(getComputedStyle(document.querySelector('.imghalftone')).opacity));
  await new Promise((r) => setTimeout(r, 9000));
  const done = await p.evaluate(() => {
    const dot = document.querySelector('.imghalftone');
    const frame = document.querySelector('.imgframe');
    return { dot: dot ? Number(getComputedStyle(dot).opacity) : null, settled: frame ? frame.classList.contains('settled') : null, real: document.querySelector('.imgreal') ? Number(getComputedStyle(document.querySelector('.imgreal')).opacity) : null };
  });
  out[mode] = { waiting, done };
}
console.log(JSON.stringify({ out, errors: errs }, null, 1));
const bad = Object.entries(out).filter(([, v]) => !(v.waiting > 0.15) || !(v.done.dot < 0.05) || v.done.real < 0.95);
await b.close();
if (bad.length) { console.error('FAIL: dots must show while waiting and be gone once the picture lands', JSON.stringify(bad)); process.exit(1); }
console.log('PASS: halftone shows during the wait and is gone on the finished picture, dark and light');
