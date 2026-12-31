import puppeteer from 'puppeteer-core';
import fs from 'fs';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const B64 = fs.readFileSync(new URL('./fixtures/refimg.png', import.meta.url)).toString('base64');
const MODE = process.env.MODE || 'dark';
const DIR = process.env.DIR || `/tmp/iframes-${MODE}`;
fs.rmSync(DIR, { recursive: true, force: true });
fs.mkdirSync(DIR, { recursive: true });
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument((b64) => {
  const realFetch = window.fetch;
  window.fetch = async (url, opts) => {
    const u = String(url);
    if (!u.includes('generativelanguage.googleapis.com')) return realFetch(url, opts);
    if (u.includes('/models?')) return new Response(JSON.stringify({ models: [{ name: 'models/gemini-2.5-flash-image', displayName: 'Gemini 2.5 Flash Image', supportedGenerationMethods: ['generateContent'] }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    const enc = new TextEncoder();
    const stream = new ReadableStream({
      async start(ctrl) {
        await new Promise((r) => setTimeout(r, 6500)); // generation takes a while
        ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: b64 } }] } }] })}\n\n`));
        ctrl.close();
      }
    });
    return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };
}, B64);
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 500));
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys = { gemini: 'AIzaFAKE', groq: '', openrouter: '', anthropic: '' };
  s.members = [{ id: 'mI', name: 'رسّام', provider: 'gemini', model: 'gemini-2.5-flash-image', color: '#E9724C', role: 'member', muted: false, perm: { autoReply: true, replyToMembers: true, length: 'short', creativity: 'balanced' } }];
  s.messages = [];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 600));
await p.evaluate((m) => document.documentElement.setAttribute('data-theme', m), MODE);
const t0 = Date.now();
await p.type('#input', 'ارسملي صورة غروب في الجبال');
await p.click('#btnSend');
const marks = [];
let k = 0;
for (; k < 120; k += 1) {
  const st = await p.evaluate(() => {
    const wrap = document.querySelector('.msg:not(.me) .imgwrap');
    const frame = document.querySelector('.msg:not(.me) .imgframe');
    const tint = document.querySelector('.msg:not(.me) .imgtint');
    const real = document.querySelector('.msg:not(.me) .imgreal');
    const state = document.querySelector('.msg:not(.me) .imgstate');
    const cs = (n) => n ? getComputedStyle(n) : null;
    return {
      hasWrap: !!wrap,
      step: frame ? frame.dataset.step : null,
      hasReal: frame ? frame.classList.contains('has-real') : null,
      settled: frame ? frame.classList.contains('settled') : null,
      tintBlur: tint ? cs(tint).filter : null,
      tintOpacity: tint ? cs(tint).opacity : null,
      realOpacity: real ? cs(real).opacity : null,
      realBlur: real ? cs(real).filter : null,
      status: state && !state.classList.contains('out') ? state.textContent.trim() : null,
      frameH: frame ? Math.round(frame.getBoundingClientRect().height) : null,
      live: !!document.querySelector('.msg:not(.me) .live'),
      done: !(document.querySelector('#typing') || {}).classList?.contains?.('on')
    };
  });
  st.t = Date.now() - t0;
  marks.push(st);
  await p.screenshot({ path: `${DIR}/${String(k).padStart(3, '0')}.png` });
  if (st.done && st.settled && st.t > 9000) break;
}
const last = marks[marks.length - 1];
const first = marks[0];
const blurSeen = [...new Set(marks.map(m => m.tintBlur))];
console.log(JSON.stringify({
  mode: MODE, frames: marks.length,
  firstSeen: { hasWrap: first.hasWrap, status: first.status, step: first.step },
  tintBlurs: blurSeen,
  realTransition: marks.filter(m => m.hasReal).map(m => ({ t: m.t, op: m.realOpacity, blur: m.realBlur, settled: m.settled, status: m.status, h: m.frameH })).slice(0, 14),
  final: { settled: last.settled, status: last.status, h: last.frameH, live: last.live },
  errors: errs
}, null, 1));
await b.close();
