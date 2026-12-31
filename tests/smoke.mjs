import puppeteer from 'puppeteer-core';
import fs from 'fs';

const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const out = { errors: [], steps: [] };
const log = (k, v) => { out.steps.push([k, v]); console.log(k, '=>', JSON.stringify(v)); };

const gem = (t) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] })}\n\n`;
const oai = (t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\ndata: [DONE]\n\n`;

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none']
});
const page = await browser.newPage();
await page.setViewport({ width: 400, height: 860, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
page.on('pageerror', (e) => out.errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push('console: ' + m.text()); });

let moderatorLine = '';
await page.setRequestInterception(true);
const pre = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
page.on('request', (req) => {
  const u = req.url();
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: pre, body: '' });
  const cors = { ...pre, 'Content-Type': 'text/event-stream' };
  if (u.includes('generativelanguage.googleapis.com')) {
    const body = u.includes('/models?') ? null : true;
    if (!body) return req.respond({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json', ...pre }, body: JSON.stringify({ models: [{ name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }] }) });
    const post = JSON.parse(req.postData() || '{}');
    const isMod = JSON.stringify(post.systemInstruction || {}).includes('مشرف');
    const text = isMod ? 'تمام، لاما خرج عن الموضوع. هديته.' : 'أهلاً يا عمر، أنا جيميناي. ';
    const tail = isMod ? '\n#actions [{"type":"mute","target":"لاما"}]' : '';
    return req.respond({ status: 200, headers: cors, body: gem(text) + gem('رد حقيقي من الموديل.') + (tail ? gem(tail) : '') });
  }
  if (u.includes('api.groq.com')) {
    if (u.includes('/models')) return req.respond({ status: 200, headers: { ...pre, 'Content-Type': 'application/json' }, body: JSON.stringify({ data: [{ id: 'llama-3.3-70b-versatile' }] }) });
    return req.respond({ status: 200, headers: cors, body: oai('أنا لاما، ' ) + oai('سريع ومختصر.') });
  }
  if (u.includes('openrouter.ai')) {
    return req.respond({ status: 200, headers: cors, body: oai('ديب سيك هنا.') });
  }
  req.continue();
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await page.goto(BASE, { waitUntil: 'networkidle2' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle2' });
await sleep(600);

// seed two members with keys
await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1') || 'null');
  s.keys.gemini = 'AIzaTEST'; s.keys.groq = 'gsk_TEST'; s.keys.openrouter = 'sk-or-v1-TEST';
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await page.reload({ waitUntil: 'networkidle2' });
await sleep(700);
log('title', await page.title());
log('members', await page.$$eval('.strip .chip', (n) => n.map((x) => x.textContent.trim())));
await page.screenshot({ path: '/tmp/shot-dark-empty.png' });

// send a message
await page.type('#input', 'يا جماعة، إيه أحسن طريقة أذاكر بيها؟');
await page.click('#btnSend');
await sleep(1600);
const replies = await page.$$eval('.msg', (n) => n.map((x) => ({ name: x.querySelector('.name')?.textContent, text: x.querySelector('.text')?.textContent.slice(0, 60) })));
log('after-send', replies);
log('msgCount', replies.length);
await page.screenshot({ path: '/tmp/shot-dark-chat.png' });

// open the members screen and mute the second member
await page.click('#btnMembers');
await sleep(600);
await page.screenshot({ path: '/tmp/shot-members.png' });
const rows = await page.$$('.mrow');
log('memberRows', rows.length);
const switches = await page.$$('.mrow .switch');
if (switches[1]) { await switches[1].click(); await sleep(300); }
log('mutedAfterToggle', await page.evaluate(() => JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.map((m) => [m.name, m.muted])));
await page.click('.panelview .sv-head .icon-btn');
await sleep(400);

// send again: only unmuted should reply
const before = await page.$$eval('.msg', (n) => n.length);
await page.type('#input', 'تاني: مين سامعني؟');
await page.click('#btnSend');
await sleep(1500);
const after = await page.$$eval('.msg', (n) => n.length);
log('replyDeltaWhenMuted', after - before);
const names2 = await page.$$eval('.msg .name', (n) => n.map((x) => x.textContent));
log('lastNames', names2.slice(-4));

// moderator review: supervision card in the members screen (moderator is picked by hand for now)
await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.supervision.on = true;
  if (!s.members.some((m) => m.role === 'moderator')) s.members[0].role = 'moderator';
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await page.reload({ waitUntil: 'networkidle2' });
await sleep(600);
await page.click('#btnMembers');
await sleep(400);
const hasCard = await page.$('.msup');
log('supervisionCard', !!hasCard);
let reviewClicked = false;
const btns = await page.$$('.msup button');
for (const b of btns) { const t = await b.evaluate((x) => x.textContent); if (t.includes('راجع الغرفة')) { await b.click(); reviewClicked = true; break; } }
await sleep(1500);
log('reviewClicked', reviewClicked);
log('moderation', await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  return { messages: s.messages.length, notices: s.messages.filter((m) => m.role === 'notice').length,
           faillines: document.querySelectorAll('.failline').length };
}));
await page.screenshot({ path: '/tmp/shot-moderation.png' });

// light theme
await page.click('#btnSettings');
await sleep(500);
const themeBtns = await page.$$('.card .btn');
for (const b of themeBtns) { const t = await b.evaluate((x) => x.textContent.trim()); if (t === 'فاتح') { await b.click(); break; } }
await sleep(500);
await page.screenshot({ path: '/tmp/shot-settings-light.png' });
await page.click('.panelview .sv-head .icon-btn');
await sleep(500);
await page.screenshot({ path: '/tmp/shot-light-chat.png' });

// layout + pwa checks
log('layout', await page.evaluate(() => ({
  overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  theme: document.documentElement.dataset.theme,
  sw: !!(navigator.serviceWorker && navigator.serviceWorker.controller !== null),
  manifest: !!document.querySelector('link[rel=manifest]')
})));
const swReg = await page.evaluate(async () => {
  const r = await navigator.serviceWorker.getRegistration();
  return r ? r.active?.state || r.installing?.state : 'none';
});
log('sw', swReg);
const checks = await page.evaluate(async () => {
  const urls = ['manifest.json', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/fonts/plex-ar-400-arabic.woff2', 'js/app.js'];
  const res = {};
  for (const u of urls) res[u] = (await fetch(u)).status;
  return res;
});
log('assets', checks);

fs.writeFileSync('/tmp/smoke.json', JSON.stringify(out, null, 2));
console.log('ERRORS', JSON.stringify(out.errors));
await browser.close();
