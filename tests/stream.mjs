import puppeteer from 'puppeteer-core';
import fs from 'fs';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const B64 = fs.readFileSync(new URL('./fixtures/refimg.png', import.meta.url)).toString('base64');
fs.rmSync('/tmp/sframes', { recursive: true, force: true });
fs.mkdirSync('/tmp/sframes', { recursive: true });
fs.rmSync('/tmp/iframes', { recursive: true, force: true });
fs.mkdirSync('/tmp/iframes', { recursive: true });
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument((b64) => {
  const realFetch = window.fetch;
  window.fetch = async (url, opts) => {
    const u = String(url);
    if (!u.includes('generativelanguage.googleapis.com')) return realFetch(url, opts);
    if (u.includes('/models?')) {
      return new Response(JSON.stringify({ models: [
        { name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/gemini-2.5-flash-image', displayName: 'Gemini 2.5 Flash Image', supportedGenerationMethods: ['generateContent'] }
      ] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    const words = 'خلاص، الميزانية كفاية لو قفلنا المصاريف الزيادة، ونمشي على 15 يناير زي ما اتفقنا من الأول، ومحتاجين نراجع المطبعة قبلها بأسبوع.'.split(' ');
    const image = /image/.test(String(opts && opts.body)) || /image/.test(u);
    const enc = new TextEncoder();
    const stream = new ReadableStream({
      async start(ctrl) {
        for (let i = 0; i < words.length; i += 1) {
          await new Promise((r) => setTimeout(r, 230));
          const payload = { candidates: [{ content: { parts: [{ text: words[i] + ' ' }] } }] };
          ctrl.enqueue(enc.encode(`data: ${JSON.stringify(payload)}\n\n`));
        }
        if (image) {
          await new Promise((r) => setTimeout(r, 400));
          ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: b64 } }] } }] })}\n\n`));
        }
        ctrl.close();
      }
    });
    return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };
}, B64);
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 600));
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys = { gemini: 'AIzaFAKE', groq: '', openrouter: '', anthropic: '' };
  s.members = [
    { id: 'mT', name: 'جيميناي', provider: 'gemini', model: 'gemini-2.5-flash', color: '#5B8DEF', role: 'member', muted: false, perm: { autoReply: true, replyToMembers: true, length: 'short', creativity: 'balanced' } },
    { id: 'mI', name: 'رسّام', provider: 'gemini', model: 'gemini-2.5-flash-image', color: '#B98CF0', role: 'member', muted: false, perm: { autoReply: false, replyToMembers: true, length: 'short', creativity: 'balanced' } }
  ];
  s.messages = [];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 700));

// A: text streaming, frames for the clip
await p.type('#input', 'طيب الميزانية والإطلاق؟');
await p.click('#btnSend');
let i = 0;
const snaps = [];
for (let k = 0; k < 11; k += 1) {
  await new Promise(r => setTimeout(r, 210));
  i += 1;
  await p.screenshot({ path: `/tmp/sframes/f${String(i).padStart(2, '0')}.png` });
  if (k === 4) {
    const mid = await p.evaluate(() => {
      const w = document.querySelector('.msg .live');
      return w ? { label: w.querySelector('.livelabel').textContent, meta: w.querySelector('.livemeta').textContent, text: document.querySelector('.msg .text')?.textContent.slice(0, 40) } : null;
    });
    snaps.push(mid);
    await p.evaluate(() => { const l = document.querySelector('.msg .live'); if (l) l.click(); });
    await new Promise(r => setTimeout(r, 250));
    await p.screenshot({ path: '/tmp/stream-steps.png' });
    await p.evaluate(() => { const l = document.querySelector('.msg .live'); if (l) l.click(); });
  }
}
console.log('mid-stream:', JSON.stringify(snaps));
await new Promise(r => setTimeout(r, 3500));
console.log('final text len:', await p.evaluate(() => (document.querySelector('.msg .text')?.textContent || '').length));
await p.screenshot({ path: '/tmp/stream-done.png' });

// B: image placeholder
await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('ghurfa.state.v1')); s.messages = []; s.members = s.members.map(m => ({ ...m, perm: { ...m.perm, autoReply: m.id === 'mI' } })); localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); });
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 700));
await p.type('#input', 'ارسملي صورة للمنظر');
await p.click('#btnSend');
await new Promise(r => setTimeout(r, 900));
console.log('placeholder visible:', await p.evaluate(() => !!document.querySelector('.imgph')));
await p.screenshot({ path: '/tmp/imgph.png' });
for (let k = 1; k <= 9; k += 1) {
  await new Promise(r => setTimeout(r, 230));
  await p.screenshot({ path: `/tmp/iframes/g${String(k).padStart(2, '0')}.png` });
}
await new Promise(r => setTimeout(r, 4200));
console.log('image landed:', await p.evaluate(() => !!document.querySelector('.msgimg img')));
console.log('state:', JSON.stringify(await p.evaluate(() => JSON.parse(localStorage.getItem('ghurfa.state.v1')).messages.map(m => ({ role: m.role, name: m.name, status: m.status, len: (m.text||'').length, img: m.image ? m.image.slice(0, 30) : null, steps: (m.steps||[]).map(s => s.label) })))));
console.log('ph still there:', await p.evaluate(() => !!document.querySelector('.imgph')));
await p.screenshot({ path: '/tmp/imgdone.png' });
console.log('errors', JSON.stringify(errs));
await b.close();
