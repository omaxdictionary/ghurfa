import puppeteer from 'puppeteer-core';
import fs from 'fs';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const WHAT = process.env.WHAT || 'img';
const MODE = process.env.MODE || 'dark';
const TAG = `${WHAT}-${MODE}`;
const DIR = `/tmp/sc-${TAG}`;
fs.rmSync(DIR, { recursive: true, force: true });
fs.mkdirSync(DIR, { recursive: true });
const B64 = fs.readFileSync(new URL('./fixtures/refimg.png', import.meta.url)).toString('base64');
const LONG = 'بص يا عمر، الحسبة كده: الميزانية 2000 جنيه، منها 700 للطباعة و500 للإعلان على السوشيال و300 للتصوير و500 احتياطي لأي مفاجأة. الإطلاق يوم 15 يناير زي ما اتفقنا، بس لازم المطبعة تخلص قبلها بأسبوع عشان لو حصل تأخير نلحق نغيّر. الإعلان يبدأ يوم 5 يناير ويشتغل أسبوعين، والتصوير نعمله الأسبوع الجاي قبل الزحمة. لو الميزانية زادت شوية مش مشكلة، بس متعديش 2400.';

const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setViewport({ width: 400, height: 860, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument((b64, LONG) => {
  const realFetch = window.fetch;
  window.fetch = async (url, opts) => {
    const u = String(url);
    if (!u.includes('generativelanguage.googleapis.com')) return realFetch(url, opts);
    if (u.includes('/models?')) return new Response(JSON.stringify({ models: [
      { name: 'models/gemini-2.5-flash-image', displayName: 'Gemini 2.5 Flash Image', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }
    ] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    const enc = new TextEncoder();
    const wantImage = !String(opts && opts.body || '').includes('الميزانية');
    const stream = new ReadableStream({
      async start(ctrl) {
        if (wantImage) {
          await new Promise((r) => setTimeout(r, 7000));
          ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: b64 } }] } }] })}\n\n`));
        } else {
          await new Promise((r) => setTimeout(r, 450));
          ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: LONG }] } }] })}\n\n`));
        }
        ctrl.close();
      }
    });
    return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };
}, B64, LONG);
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 500));
await p.evaluate((img, WHAT) => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys = { gemini: 'AIzaFAKE', groq: '', openrouter: '', anthropic: '' };
  const imgM = { id: 'mI', name: 'رسّام', provider: 'gemini', model: 'gemini-2.5-flash-image', color: '#E9724C', role: 'member', muted: false, perm: { autoReply: true, replyToMembers: true, length: 'short', creativity: 'balanced' } };
  const txtM = { id: 'mT', name: 'جيميناي', provider: 'gemini', model: 'gemini-2.5-flash', color: '#5B8DEF', role: 'member', muted: false, perm: { autoReply: true, replyToMembers: true, length: 'short', creativity: 'balanced' } };
  s.members = WHAT === 'img' ? [imgM] : [txtM];
  s.messages = [];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
}, B64, WHAT);
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 600));
await p.evaluate((m) => document.documentElement.setAttribute('data-theme', m), MODE);

// frame rate probe, sampled on the phone viewport while the tile animates
await p.evaluate(() => {
  window.__fps = { frames: [], t0: performance.now() };
  const loop = (t) => { window.__fps.frames.push(t); if (t - window.__fps.t0 < 90000) requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
});

const client = await p.createCDPSession();
const frames = [];
let idx = 0;
client.on('Page.screencastFrame', async (f) => {
  const name = `${DIR}/f${String(idx).padStart(5, '0')}.jpg`;
  idx += 1;
  fs.writeFileSync(name, Buffer.from(f.data, 'base64'));
  frames.push({ name, ts: f.metadata.timestamp });
  try { await client.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch {}
});
await client.send('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: 400, maxHeight: 860, everyNthFrame: 1 });

const t0 = Date.now();
const prompt = WHAT === 'img' ? 'ارسملي صورة غروب في الجبال' : 'قوللي خطة الميزانية والإطلاق بالتفصيل';
await p.type('#input', prompt);
await p.click('#btnSend');
const stills = [];
const stillAt = WHAT === 'img' ? [1400, 3400, 5400] : [1200, 3200, 6000];
for (const at of stillAt) {
  const wait = at - (Date.now() - t0);
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  const path = `/tmp/still-${TAG}-${stills.length + 1}.png`;
  await p.screenshot({ path });
  stills.push(path);
}
// let it finish
const deadline = Date.now() + (WHAT === 'img' ? 10000 : 15000);
let done = false;
while (Date.now() < deadline) {
  await new Promise(r => setTimeout(r, 200));
  done = await p.evaluate(() => !(document.querySelector('#typing') || {}).classList?.contains?.('on'));
  if (done && Date.now() - t0 > (WHAT === 'img' ? 8800 : 11800)) break;
}
await new Promise(r => setTimeout(r, 500));
await client.send('Page.stopScreencast');
const fps = await p.evaluate(() => {
  const f = window.__fps.frames; const d = [];
  for (let i = 1; i < f.length; i += 1) d.push(f[i] - f[i - 1]);
  d.sort((a, b) => a - b);
  const avg = d.reduce((a, b) => a + b, 0) / (d.length || 1);
  return { n: d.length, avg: +avg.toFixed(2), p95: +(d[Math.floor(d.length * 0.95)] || 0).toFixed(2), max: +(d[d.length - 1] || 0).toFixed(2), fps: +(1000 / avg).toFixed(1) };
});
// concat list with real frame timing
let list = 'ffconcat version 1.0\n';
for (let i = 0; i < frames.length; i += 1) {
  const next = frames[i + 1];
  const dur = next ? Math.min(0.2, Math.max(0.008, next.ts - frames[i].ts)) : 0.1;
  list += `file '${frames[i].name}'\nduration ${dur.toFixed(3)}\n`;
}
list += `file '${frames[frames.length - 1].name}'\nduration 1.400\n`;
fs.writeFileSync(`${DIR}/list.txt`, list);
console.log(JSON.stringify({ tag: TAG, frames: frames.length, stills, fps, done, errs, dur: +((frames[frames.length - 1].ts - frames[0].ts)).toFixed(2) }));
await b.close();
