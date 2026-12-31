import puppeteer from 'puppeteer-core';
import fs from 'fs';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
fs.rmSync('/tmp/pframes', { recursive: true, force: true });
fs.mkdirSync('/tmp/pframes', { recursive: true });
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const LONG = 'بص يا عمر، الحسبة كده: الميزانية 2000 جنيه، منها 700 للطباعة و500 للإعلان على السوشيال و300 للتصوير و500 احتياطي لأي مفاجأة. الإطلاق يوم 15 يناير زي ما اتفقنا، بس لازم المطبعة تخلص قبلها بأسبوع عشان لو حصل تأخير نلحق نغيّر. الإعلان يبدأ يوم 5 يناير ويشتغل أسبوعين، والتصوير نعمله الأسبوع الجاي قبل الزحمة. لو الميزانية زادت شوية مش مشكلة، بس متعديش 2400.';
const SHORT = 'تمام، 15 يناير ثابت.';
await p.evaluateOnNewDocument((LONG, SHORT) => {
  const realFetch = window.fetch;
  window.__log = [];
  window.fetch = async (url, opts) => {
    const u = String(url);
    if (!u.includes('generativelanguage.googleapis.com')) return realFetch(url, opts);
    if (u.includes('/models?')) return new Response(JSON.stringify({ models: [{ name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    const body = String(opts && opts.body || '');
    const text = body.includes('قصير') ? SHORT : LONG;
    const enc = new TextEncoder();
    const stream = new ReadableStream({
      async start(ctrl) {
        // one single chunk, exactly the case he called out
        await new Promise((r) => setTimeout(r, 500));
        ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}\n\n`));
        ctrl.close();
      }
    });
    return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };
}, LONG, SHORT);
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

async function run(mode, prompt, dir, tag) {
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('ghurfa.state.v1')); s.messages = []; localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 600));
  await p.evaluate((m) => document.documentElement.setAttribute('data-theme', m), mode);
  const t0 = Date.now();
  await p.type('#input', prompt);
  await p.click('#btnSend');
  const marks = [];
  let firstWordAt = null;
  let lastLen = 0;
  const stills = {};
  for (let k = 0; k < 80; k += 1) {
    await new Promise(r => setTimeout(r, 250));
    const st = await p.evaluate(() => {
      const w = document.querySelectorAll('.msg:not(.me) .wd').length;
      const live = !!document.querySelector('.msg:not(.me) .live:not(.gone)');
      const model = !!document.querySelector('.msg:not(.me) .modelsub');
      const chars = document.querySelector('.msg:not(.me) .text')?.textContent.length || 0;
      const done = !(document.querySelector('#typing') || {}).classList?.contains?.('on');
      const text = document.querySelector('.msg:not(.me) .text')?.textContent || '';
      return { w, live, model, chars, done, text };
    });
    if (st.chars > 0 && firstWordAt === null) firstWordAt = Date.now() - t0;
    // integrity: what is on screen must be a word-aligned prefix of the real reply
    if (st.text && st.text !== prompt) {
      const src = prompt.includes('قصير') ? SHORT : LONG;
      const t = st.text;
      const aligned = t.length === src.length || /\s$/.test(t) || /\s/.test(src[t.length] || '');
      if (!src.startsWith(t)) marks.push({ at: k, bad: 'not-a-prefix', tail: t.slice(-14) });
      else if (!aligned) marks.push({ at: k, bad: 'mid-word', tail: t.slice(-14) });
    }
    if (dir) await p.screenshot({ path: `${dir}/${tag}-${String(k).padStart(2, '0')}.png` });
    if (!stills.one && st.chars > 40) { stills.one = st; await p.screenshot({ path: `/tmp/pace-${tag}-1.png` }); }
    if (!stills.two && st.chars > 200) { stills.two = st; await p.screenshot({ path: `/tmp/pace-${tag}-2.png` }); }
    if (st.done) { stills.three = st; await p.screenshot({ path: `/tmp/pace-${tag}-3.png` }); break; }
    lastLen = st.chars;
  }
  const total = Date.now() - t0;
  const finalLen = await p.evaluate(() => document.querySelector('.msg:not(.me) .text')?.textContent.length || 0);
  return { mode, tag, firstWordMs: firstWordAt, totalMs: total, finalChars: finalLen, cps: +(finalLen / ((total - (firstWordAt || 0)) / 1000)).toFixed(1), stills, integrity: marks.slice(0, 6), integrityCount: marks.length };
}

const longDark = await run('dark', 'قوللي خطة الميزانية والإطلاق بالتفصيل', '/tmp/pframes', 'long');
const longLight = await run('light', 'قوللي خطة الميزانية والإطلاق بالتفصيل', null, 'longL');
const shortDark = await run('dark', 'قوللي باختصار: الإطلاق امتى؟ قصير', null, 'short');
console.log('long dark:', JSON.stringify(longDark));
console.log('long light:', JSON.stringify(longLight));
console.log('short dark:', JSON.stringify(shortDark));
console.log('errors', JSON.stringify(errs));
await b.close();
