// an image member must ask the provider for a picture, and must never sit on the placeholder forever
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
  window.__reqs = [];
  window.__mode = 'image';
  window.fetch = async (url, opts) => {
    const u = String(url);
    if (!u.includes('generativelanguage.googleapis.com')) return realFetch(url, opts);
    if (u.includes('/models?')) return new Response(JSON.stringify({ models: [
      { name: 'models/gemini-2.5-flash-image', displayName: 'Gemini 2.5 Flash Image', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }
    ] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    let body = null;
    try { body = JSON.parse(String((opts && opts.body) || '{}')); } catch { body = null; }
    window.__reqs.push({ url: u, model: body && body.model, generationConfig: body && body.generationConfig, hasSystem: !!(body && body.systemInstruction) });
    const enc = new TextEncoder();
    const mode = window.__mode;
    const stream = new ReadableStream({ async start(ctrl) {
      await new Promise((r) => setTimeout(r, 250));
      if (mode === 'image') {
        ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: b64 } }] } }] })}\n\n`));
      } else if (mode === 'textonly') {
        ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'مش هعرف أرسم الصورة دي، بس أقدر أوصفلك الغروب بالكلام.' }] }, finishReason: 'STOP' }] })}\n\n`));
      } else if (mode === 'safety') {
        ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [{ finishReason: 'IMAGE_SAFETY' }] })}\n\n`));
      }
      ctrl.close();
    } });
    return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };
}, B64);

async function seed(member) {
  await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
  await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
  await p.reload({ waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 400));
  await p.evaluate((m) => {
    const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
    s.keys = { gemini: 'AIzaFAKE', groq: '', openrouter: '', anthropic: '' };
    s.members = [m];
    s.messages = [];
    localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
  }, member);
  await p.reload({ waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 500));
}

async function send(text) {
  await p.type('#input', text);
  await p.click('#btnSend');
  for (let i = 0; i < 60; i += 1) {
    await new Promise((r) => setTimeout(r, 250));
    const done = await p.evaluate(() => {
      const last = [...document.querySelectorAll('.msg:not(.me)')].pop();
      if (!last) return false;
      return last.classList.contains('error') || last.classList.contains('failmsg') || !!last.querySelector('.meta');
    });
    if (done) break;
  }
  return p.evaluate(() => {
    const last = [...document.querySelectorAll('.msg:not(.me)')].pop();
    if (!last) return { none: true };
    return {
      error: last.classList.contains('error'),
      text: (last.querySelector('.text')?.textContent || '').trim(),
      hasFrame: !!last.querySelector('.imgwrap'),
      hasImage: !!last.querySelector('.imgreal'),
      note: (last.querySelector('.imgcap')?.textContent || '').trim()
    };
  });
}

const imageMember = { id: 'mI', name: 'رسّام', provider: 'gemini', model: 'gemini-2.5-flash-image', color: '#E9724C', role: 'member', muted: false, perm: { autoReply: true, replyToMembers: true, length: 'short', creativity: 'balanced' } };
const textMember = { id: 'mT', name: 'جيميناي', provider: 'gemini', model: 'gemini-2.5-flash', color: '#5B8DEF', role: 'member', muted: false, perm: { autoReply: true, replyToMembers: true, length: 'short', creativity: 'balanced' } };

const out = {};

await seed(imageMember);
await p.evaluate(() => { window.__mode = 'image'; });
const okImage = await send('ارسملي صورة غروب');
out.imageRequest = await p.evaluate(() => window.__reqs[window.__reqs.length - 1]);
out.imageResult = okImage;

await seed(textMember);
const okText = await send('قولي حاجة قصيرة');
out.textRequest = await p.evaluate(() => window.__reqs[window.__reqs.length - 1]);
out.textResult = okText;

await seed(imageMember);
await p.evaluate(() => { window.__mode = 'textonly'; });
out.textOnlyResult = await send('ارسملي صورة غروب');

await seed(imageMember);
await p.evaluate(() => { window.__mode = 'safety'; });
out.safetyResult = await send('ارسملي صورة غروب');

console.log(JSON.stringify({ out, errors: errs }, null, 1));

const gc = out.imageRequest.generationConfig || {};
const tgc = out.textRequest.generationConfig || {};
const fails = [];
if (!(Array.isArray(gc.responseModalities) && gc.responseModalities.join(',') === 'TEXT,IMAGE')) fails.push('image request did not ask for IMAGE output');
if (gc.maxOutputTokens != null) fails.push('image request still caps output tokens');
if (Array.isArray(tgc.responseModalities)) fails.push('text member got responseModalities');
if (tgc.maxOutputTokens == null) fails.push('text member lost its token cap');
if (!out.imageResult.hasImage) fails.push('image reply did not render a picture');
if (out.textOnlyResult.hasFrame) fails.push('text-only image reply left the placeholder on screen');
if (!/مش هعرف أرسم/.test(out.textOnlyResult.text)) fails.push('text-only reply lost its words');
if (!out.textOnlyResult.note) fails.push('text-only reply did not say no picture came back');
if (!out.safetyResult.error) fails.push('safety stop did not show an error state');
if (!/فلتر المحتوى/.test(out.safetyResult.text)) fails.push('safety stop did not surface the reason');
if (errs.length) fails.push('page errors: ' + errs.join(' | '));

await b.close();
if (fails.length) { console.error('FAIL:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('PASS: image members ask for IMAGE output, text members unchanged, no stuck placeholder, provider reasons surfaced');
