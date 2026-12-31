// his profile picture: pick from the gallery, it shows on his messages at once
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument(() => {
  const real = window.fetch;
  window.fetch = async (url, opts) => {
    const u = String(url);
    if (u.includes('generativelanguage.googleapis.com') && u.includes('/models?')) {
      return new Response(JSON.stringify({ models: [{ name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.includes('generativelanguage.googleapis.com')) {
      const enc = new TextEncoder();
      const stream = new ReadableStream({ async start(c) { c.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'تمام' }] } }] })}\n\n`)); c.close(); } });
      return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
    }
    return real(url, opts);
  };
});
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 500));
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys = { gemini: 'AIzaFAKE', groq: '', openrouter: '', anthropic: '' };
  s.members = [{ id: 'm1', name: 'Gemini 2.5 Flash', provider: 'gemini', model: 'gemini-2.5-flash', color: '#5B8DEF', family: 'gemini', role: 'member', muted: false, perm: { autoReply: true, replyToMembers: true, length: 'short', creativity: 'balanced' } }];
  s.messages = [{ id: 'u1', ts: Date.now() - 60000, role: 'user', text: 'أهلاً', status: 'done' }];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 900));

const before = await p.evaluate(() => !!document.querySelector('.msg.me .av img'));

// settings -> change picture -> gallery -> upload
await p.evaluate(() => document.querySelector('#btnSettings').click());
await new Promise((r) => setTimeout(r, 500));
await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('غيّر الصورة')); b.click(); });
await new Promise((r) => setTimeout(r, 500));
const [chooser2] = await Promise.all([
  p.waitForFileChooser({ timeout: 8000 }),
  p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('معرض الصور')); b.click(); })
]);
await chooser2.accept(['/workspace/ghurfa-deploy/tests/fixtures/refimg.png']);
await new Promise((r) => setTimeout(r, 2500));

const after = await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  return { avatarId: s.owner.avatarId, hasImg: !!document.querySelector('.msg.me .av img'), settingsImg: !!document.querySelector('.meavatar-img img') };
});
await p.screenshot({ path: '/workspace/shots/out/82-avatar-settings.png' });
await p.evaluate(() => document.querySelector('#sheetClose').click());
await new Promise((r) => setTimeout(r, 600));
await p.screenshot({ path: '/workspace/shots/out/83-avatar-room.png' });

console.log(JSON.stringify({ before, after, errs }, null, 1));
const fails = [];
if (before) fails.push('avatar image was there before picking one');
if (!after.avatarId) fails.push('owner avatar was not saved');
if (!after.hasImg) fails.push('his message still shows a letter');
if (!after.settingsImg) fails.push('settings preview did not update');
if (errs.length) fails.push('page errors: ' + errs.join(' | '));
await b.close();
if (fails.length) { console.error('FAIL:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('PASS: profile picture picked from the gallery shows on his messages and in settings');
