// every chat model on a saved key becomes a member, named by the model itself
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
      return new Response(JSON.stringify({ models: [
        { name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/gemini-2.5-pro', displayName: 'Gemini 2.5 Pro', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/gemini-2.5-flash-image', displayName: 'Gemini 2.5 Flash Image', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/text-embedding-004', displayName: 'Embedding 004', supportedGenerationMethods: ['embedContent'] }
      ] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.includes('api.groq.com') && u.endsWith('/models')) {
      return new Response(JSON.stringify({ data: [
        { id: 'llama-3.3-70b-versatile' }, { id: 'openai/gpt-oss-120b' }, { id: 'whisper-large-v3' }
      ] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.includes('openrouter.ai/api/v1/models')) {
      return new Response(JSON.stringify({ data: [
        { id: 'deepseek/deepseek-chat-v3:free', name: 'DeepSeek V3 (free)' },
        { id: 'qwen/qwen3-32b:free', name: 'Qwen3 32B (free)' }
      ] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.includes('generativelanguage.googleapis.com')) {
      // a member that cannot answer: the provider says the model is gone
      return new Response(JSON.stringify({ error: { message: 'models/gemini-2.5-flash is not found for API version v1beta' } }), { status: 404, headers: { 'Content-Type': 'application/json' } });
    }
    return real(url, opts);
  };
});

await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 400));
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys = { gemini: 'AIzaFAKE', groq: 'gsk_FAKE', openrouter: 'sk-or-FAKE', anthropic: '' };
  s.members = [];
  s.messages = [];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 2500));

const afterSync = await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  return s.members.map((m) => ({ name: m.name, model: m.model, provider: m.provider, family: m.family }));
});

// the members screen
await p.evaluate(() => document.querySelector('#btnMembers').click());
await new Promise((r) => setTimeout(r, 700));
const screen = await p.evaluate(() => {
  const fams = [...document.querySelectorAll('.mfam b')].map((x) => x.textContent.trim());
  const rows = [...document.querySelectorAll('.mrow .nm')].map((x) => x.textContent.trim());
  return { open: !!document.querySelector('.panelview.in'), fams, rows, chips: [...document.querySelectorAll('.fchip')].map((c) => c.textContent.trim()) };
});
await p.screenshot({ path: '/workspace/shots/out/80-members-live.png' });

// a member that fails: one red line, and it deletes
await p.evaluate(() => document.querySelector('.panelview .sv-head .icon-btn').click());
await new Promise((r) => setTimeout(r, 400));
await p.evaluate(() => { const m = JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.find((x) => x.model === 'gemini-2.5-flash'); window.__mid = m && m.id; });
await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('ghurfa.state.v1')); s.members.forEach((m) => { m.muted = m.model !== 'gemini-2.5-flash'; }); localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); });
await p.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1200));
await p.type('#input', 'جرب ترد');
await p.click('#btnSend');
await new Promise((r) => setTimeout(r, 3000));
const failState = await p.evaluate(() => ({
  lines: [...document.querySelectorAll('.failline')].map((x) => x.textContent.trim()),
  notices: [...document.querySelectorAll('.notice')].map((x) => x.textContent.trim()),
  cards: document.querySelectorAll('.fail').length
}));
await p.screenshot({ path: '/workspace/shots/out/81-fail-line.png' });
await p.evaluate(() => { const x = document.querySelector('.failline .fx'); if (x) x.click(); });
await new Promise((r) => setTimeout(r, 500));
const afterDelete = await p.evaluate(() => document.querySelectorAll('.failline').length);

console.log(JSON.stringify({ afterSync, screen, failState, afterDelete, errs }, null, 1));

const names = afterSync.map((m) => m.name);
const fails = [];
if (afterSync.length !== 7) fails.push(`expected 7 chat models as members, got ${afterSync.length}: ${names.join(' | ')}`);
for (const bad of ['جيميناي', 'لاما', 'جيما', 'رسّام', 'نجار']) if (names.includes(bad)) fails.push('invented name still present: ' + bad);
if (!names.includes('Gemini 2.5 Flash') || !names.includes('DeepSeek V3')) fails.push('real model names missing');
if (names.some((n) => /embedding|whisper/i.test(n))) fails.push('non-chat model became a member');
if (!screen.open) fails.push('members screen did not open');
if (!screen.fams.includes('Gemini') || !screen.fams.includes('Claude') && false) fails.push('no family grouping');
if (screen.chips.filter((c) => ['العيلة', 'الأحدث', 'الأكثر استخدامًا', 'أبجدي'].includes(c)).length !== 4) fails.push('sort chips missing');
if (failState.cards) fails.push('old failure card still rendered');
if (!failState.lines.length) fails.push('no red failure line');
if (failState.notices.length) fails.push('a notice was written: ' + failState.notices.join(' | '));
if (afterDelete !== 0) fails.push('the red line could not be deleted');
if (errs.length) fails.push('page errors: ' + errs.join(' | '));

await b.close();
if (fails.length) { console.error('FAIL:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('PASS: members come from the keys with real names, grouped by family, and a failure is one deletable red line');
