import puppeteer from 'puppeteer-core';
const BASE = 'https://ghurfa-50b35.web.app/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const gem = (t) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] })}\n\n`;
const oai = (t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\ndata: [DONE]\n\n`;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 880, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = [];
p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
await p.setRequestInterception(true);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
p.on('request', (req) => {
  const u = req.url();
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors, body: '' });
  if (u.includes('generativelanguage.googleapis.com')) {
    if (u.includes('/models?')) return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ models: [{ name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }] }) });
    return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'text/event-stream' }, body: gem('«نزّل الغرفة وخلي الموديلات تشتغل معاك.»') });
  }
  if (u.includes('api.groq.com')) {
    if (u.includes('/models')) return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ data: [{ id: 'openai/gpt-oss-120b' }, { id: 'llama-3.3-70b-versatile' }] }) });
    return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'text/event-stream' }, body: oai('«غرفتك… وفيها مين يفكر معاك.» — الغرفة جروب فيه موديلات.') });
  }
  req.continue();
});
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(() => localStorage.clear());
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await sleep(800);
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys.gemini = 'AIzaTEST'; s.keys.groq = 'gsk_TEST';
  s.members = [
    { id: 'm1', name: 'GPT OSS 120B', provider: 'groq', model: 'openai/gpt-oss-120b', family: 'gptoss', auto: true, perm: {} },
    { id: 'm2', name: 'Llama 3.3 70B Versatile', provider: 'groq', model: 'llama-3.3-70b-versatile', family: 'llama', auto: true, perm: {} },
    { id: 'm3', name: 'Gemini 2.5 Flash', provider: 'gemini', model: 'gemini-2.5-flash', family: 'gemini', auto: true, perm: {} }
  ];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await sleep(1200);
console.log('worker: waiting for tasks to run');
for (let i = 0; i < 12; i += 1) {
  await sleep(2500);
  const rows = await p.evaluate(async () => {
    const r = await fetch('https://zfhghvxoaixsgkrkiucw.supabase.co/rest/v1/tasks?select=title,status,owner_name,result,tokens', { headers: { apikey: 'sb_publishable_wfuOPObaf2__kFAQIku1nw_RVBQ2pY2', Authorization: 'Bearer sb_publishable_wfuOPObaf2__kFAQIku1nw_RVBQ2pY2' } });
    return r.json();
  });
  const done = rows.filter((r) => r.status === 'done').length;
  console.log('  t+' + (i * 2.5).toFixed(0) + 's', rows.map((r) => r.owner_name + ':' + r.status).join(' | '));
  if (done === rows.length) break;
}
await p.evaluate(() => { document.querySelector('#btnBoard').click(); });
await sleep(2500);
await p.screenshot({ path: '/workspace/shots/out/B3-worker-dark.png' });
await p.evaluate(() => { document.documentElement.setAttribute('data-theme', 'light'); });
await sleep(500);
await p.screenshot({ path: '/workspace/shots/out/B3-worker-light.png' });
console.log('errors:', errs.slice(0, 4));
await b.close();
