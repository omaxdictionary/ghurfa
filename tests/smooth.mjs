import puppeteer from 'puppeteer-core';
import fs from 'fs';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
fs.rmSync('/tmp/wframes', { recursive: true, force: true });
fs.mkdirSync('/tmp/wframes', { recursive: true });
fs.rmSync('/tmp/wframesL', { recursive: true, force: true });
fs.mkdirSync('/tmp/wframesL', { recursive: true });
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument(() => {
  const realFetch = window.fetch;
  window.__frames = [];
  window.__measuring = false;
  const loop = (t) => {
    if (window.__measuring) window.__frames.push(t);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  window.fetch = async (url, opts) => {
    const u = String(url);
    if (!u.includes('generativelanguage.googleapis.com')) return realFetch(url, opts);
    if (u.includes('/models?')) {
      return new Response(JSON.stringify({ models: [{ name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    const words = 'خلاص الميزانية كفاية لو قفلنا المصاريف الزيادة ونمشي على 15 يناير زي ما اتفقنا من الأول ومحتاجين نراجع المطبعة قبلها بأسبوع عشان ميحصلش تأخير تاني وكمان نظبط الإعلان قبل الإطلاق بأسبوعين'.split(' ');
    const enc = new TextEncoder();
    const stream = new ReadableStream({
      async start(ctrl) {
        for (let i = 0; i < words.length; i += 2) {
          await new Promise((r) => setTimeout(r, 200));
          const chunk = words.slice(i, i + 2).join(' ') + ' ';
          ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: chunk }] } }] })}\n\n`));
        }
        ctrl.close();
      }
    });
    return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };
});
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 600));
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys = { gemini: 'AIzaFAKE', groq: '', openrouter: '', anthropic: '' };
  s.members = [{ id: 'mT', name: 'جيميناي', provider: 'gemini', model: 'gemini-2.5-flash', color: '#5B8DEF', role: 'member', muted: false, perm: { autoReply: true, replyToMembers: true, length: 'short', creativity: 'balanced' } }];
  s.messages = [];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 700));

async function run(mode, dir) {
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('ghurfa.state.v1')); s.messages = []; localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 600));
  await p.evaluate((m) => { document.documentElement.setAttribute('data-theme', m); window.__frames = []; window.__measuring = true; }, mode);
  await p.type('#input', mode === 'dark' ? 'طيب الميزانية والإطلاق؟' : 'والمطبعة هتخلص امتى؟');
  await p.click('#btnSend');
  let i = 0;
  let mid = null;
  for (let k = 0; k < 20; k += 1) {
    await new Promise(r => setTimeout(r, 95));
    i += 1;
    await p.screenshot({ path: `${dir}/f${String(i).padStart(2, '0')}.png` });
    if (k === 3) {
      mid = await p.evaluate(() => {
        const ws = [...document.querySelectorAll('.wd')];
        return { spans: ws.length, fading: ws.filter((w) => Number(getComputedStyle(w).opacity) < 0.95).length, streaming: !!document.querySelector('.live') };
      });
    }
    if (k > 3 && !(await p.evaluate(() => !!document.querySelector('.live')))) break;
  }
  const stats = await p.evaluate(() => {
    window.__measuring = false;
    const f = window.__frames.slice(1);
    const d = f.map((t, i) => t - f[i - 1]).filter((x) => x > 0);
    const avg = d.reduce((a, x) => a + x, 0) / Math.max(1, d.length);
    const sorted = [...d].sort((a, b) => a - b);
    return { frames: d.length, avgMs: +avg.toFixed(1), fps: +(1000 / avg).toFixed(1), p95Ms: +(sorted[Math.floor(sorted.length * 0.95)] || 0).toFixed(1), maxMs: +(sorted[sorted.length - 1] || 0).toFixed(1) };
  });
  const words = await p.evaluate(() => document.querySelectorAll('.wd').length);
  const wordsShown = await p.evaluate(() => {
    const ws = [...document.querySelectorAll('.wd')];
    const hidden = ws.filter((w) => Number(getComputedStyle(w).opacity) < 0.9).length;
    return { total: ws.length, stillFading: hidden };
  });
  return { mode, stats, mid, wordsShown };
}
const dark = await run('dark', '/tmp/wframes');
const light = await run('light', '/tmp/wframesL');
await p.screenshot({ path: '/tmp/smooth-still.png' });
console.log('dark', JSON.stringify(dark));
console.log('light', JSON.stringify(light));
console.log('errors', JSON.stringify(errs));
await b.close();
