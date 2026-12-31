import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'https://ghurfa-50b35.web.app/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (k, v) => console.log(k, '=>', JSON.stringify(v));
const gem = (t) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] })}\n\n`;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = browser.defaultBrowserContext();
await ctx.overridePermissions('https://ghurfa-50b35.web.app', ['clipboard-read', 'clipboard-write']);
const page = await browser.newPage();
await page.setViewport({ width: 400, height: 880, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
await page.setRequestInterception(true);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
let withSystem = 0, withoutSystem = 0;
page.on('request', (req) => {
  const u = req.url();
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors, body: '' });
  if (u.includes('generativelanguage.googleapis.com')) {
    if (u.includes('/models?')) return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ models: [{ name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }] }) });
    const post = JSON.parse(req.postData() || '{}');
    if (post.systemInstruction) {
      withSystem += 1;
      return req.respond({ status: 400, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ error: { code: 400, message: 'Developer instruction is not enabled for this model', status: 'INVALID_ARGUMENT' } }) });
    }
    withoutSystem += 1;
    return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'text/event-stream' }, body: gem('أنا هنا، من غير تعليمات مطوّر.') });
  }
  if (u.includes('supabase.co')) return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: '[]' });
  req.continue();
});
await page.goto(BASE, { waitUntil: 'networkidle2' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle2' });
await sleep(600);
await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys.gemini = 'AIzaTEST';
  s.members = [{ id: 'mem-g', name: 'Gemini Transcribe 1', provider: 'gemini', model: 'gemini-2.5-flash', family: 'gemini', auto: true, perm: {} }];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await page.reload({ waitUntil: 'networkidle2' });
await sleep(800);
await page.type('#input', 'قولي حاجة');
await page.click('#btnSend');
await sleep(6000);
log('attempts', { withSystem, withoutSystem });
log('messages', await page.evaluate(() => JSON.parse(localStorage.getItem('ghurfa.state.v1')).messages.map((m) => [m.role, m.status, String(m.text || '').slice(0, 40)])));
log('failLines', await page.evaluate(() => document.querySelectorAll('.failline').length));

// copy: a tap on the copy control puts the text on the clipboard
const copied = await page.evaluate(async () => {
  const btn = document.querySelector('.msgcopy');
  if (!btn) return 'no button';
  btn.click();
  await new Promise((r) => setTimeout(r, 400));
  try { return await navigator.clipboard.readText(); } catch (e) { return 'read failed: ' + e.message; }
});
log('clipboard', copied);
await page.screenshot({ path: '/workspace/shots/out/F-copy-dark.png' });
await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'light'); });
await page.evaluate(() => { const b = document.querySelector('.msgcopy'); if (b) b.click(); });
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: '/workspace/shots/out/F-copy-light.png' });
log('toast', await page.evaluate(() => [...document.querySelectorAll('#toasts *')].map((n) => n.textContent.trim()).filter(Boolean).slice(-2)));
log('errors', errs.slice(0, 4));
await browser.close();
