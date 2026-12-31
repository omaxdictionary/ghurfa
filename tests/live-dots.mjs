import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'https://ghurfa-50b35.web.app/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (k, v) => console.log(k, '=>', JSON.stringify(v));
const gem = (t) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] })}\n\n`;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 400, height: 880, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
await page.setRequestInterception(true);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
page.on('request', (req) => {
  const u = req.url();
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors, body: '' });
  if (u.includes('generativelanguage.googleapis.com')) {
    if (u.includes('/models?')) return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ models: [{ name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }] }) });
    return req.respond({ status: 429, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ error: { message: 'You exceeded your current quota, please check your plan and billing details.' } }) });
  }
  if (u.includes('api.groq.com')) {
    if (u.includes('/models')) return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ data: [{ id: 'llama-3.3-70b-versatile' }] }) });
    return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'text/event-stream' }, body: 'data: ' + JSON.stringify({ choices: [{ delta: { content: 'أنا لاما، شغال.' } }] }) + '\n\ndata: [DONE]\n\n' });
  }
  if (u.includes('openrouter.ai')) {
    if (u.includes('/models')) return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ data: [{ id: 'deepseek/deepseek-chat' }] }) });
    return req.respond({ status: 401, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ error: { message: 'User not found.', code: 401 } }) });
  }

  req.continue();
});

await page.goto(BASE, { waitUntil: 'networkidle2' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle2' });
await sleep(600);
await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys.gemini = 'AIzaTEST'; s.keys.groq = 'gsk_TEST'; s.keys.openrouter = 'sk-or-v1-TEST';
  s.members = [
    { id: 'mem-g', name: 'Gemini 2.5 Flash', provider: 'gemini', model: 'gemini-2.5-flash', family: 'gemini', auto: true, perm: {} },
    { id: 'mem-l', name: 'Llama 3.3 70B Versatile', provider: 'groq', model: 'llama-3.3-70b-versatile', family: 'llama', auto: true, perm: {} },
    { id: 'mem-d', name: 'DeepSeek Chat', provider: 'openrouter', model: 'deepseek/deepseek-chat', family: 'deepseek', auto: true, perm: {} }
  ];
  s.messages = [{ id: 'lm1', role: 'member', name: 'Instinct', text: 'أنا هنا.', ts: Date.now(), status: 'done' }];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await page.reload({ waitUntil: 'networkidle2' });
await sleep(900);
log('dotsBefore', await page.evaluate(() => [...document.querySelectorAll('.chip')].map((c) => [c.textContent.trim(), (c.querySelector('.mdot') || {}).className])));

await page.type('#input', 'قولوا لي حاجة');
await page.click('#btnSend');
await sleep(7000);
await page.type('#input', 'وكمان حاجة تانية');
await page.click('#btnSend');
await sleep(7000);

log('stripDots', await page.evaluate(() => [...document.querySelectorAll('.chip')].map((c) => {
  const d = c.querySelector('.mdot');
  return [c.textContent.trim().replace(/\s+/g, ' ').slice(0, 22), d ? d.className.replace('mdot ', '') : null, d ? d.title : null];
})));
log('msgDots', await page.evaluate(() => [...document.querySelectorAll('.msg .head')].map((h) => {
  const d = h.querySelector('.mdot');
  return [h.querySelector('.name').textContent.trim().slice(0, 20), d ? d.className.replace('mdot ', '') : null, d ? d.title : null];
})));
log('leaderDotAfterError', await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  return null;
}));
await page.evaluate(() => {
  window.__setLeader = null;
});
// the leader's dot reads the live server state: put an error in it the way the room does
await page.evaluate(() => {
  const app = document.querySelector('#messages');
  return true;
});
await page.screenshot({ path: '/workspace/shots/out/D2-live-dark.png' });
await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'light'); });
await sleep(300);
await page.screenshot({ path: '/workspace/shots/out/D2-live-light.png' });
log('errors', errs.slice(0, 5));
await browser.close();
