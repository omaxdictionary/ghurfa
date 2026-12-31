import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 880, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = [];
p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 140)));
await p.setRequestInterception(true);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
p.on('request', (req) => {
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors, body: '' });
  if (req.url().includes('supabase.co')) return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: '[]' });
  req.continue();
});
await p.goto(BASE, { waitUntil: 'networkidle2' });
await p.evaluate(() => localStorage.clear());
await p.reload({ waitUntil: 'networkidle2' });
await sleep(700);
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys.groq = 'gsk_TEST';
  s.members = [
    { id: '5', name: 'GPT OSS 120B', provider: 'groq', model: 'openai/gpt-oss-120b', family: 'gptoss', auto: true, perm: {} },
    { id: '6', name: 'Omar', provider: 'anthropic', model: 'claude-sonnet-5-6', family: 'claude', auto: true, perm: {}, acctId: 'acct-1', acct: { ok: false, email: 'omar@example.com' } },
    { id: '7', name: 'Second', provider: 'anthropic', model: 'claude-haiku-5-5', family: 'claude', auto: true, perm: {}, acctId: 'acct-2', acct: { ok: true, email: 'two@example.com' } }
  ];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await sleep(1400);
console.log('members kept:', await p.evaluate(() => JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.map((m) => m.name)));
await p.evaluate(() => { const c = document.querySelector('.panelview.in .sv-head .icon-btn'); if (c) c.click(); });
await sleep(300);
await p.evaluate(() => { document.querySelector('#btnMembers').click(); });
await sleep(800);
console.log('list rows:', await p.evaluate(() => [...document.querySelectorAll('.mscreen .mrow .nm')].map((n) => n.textContent.trim().slice(0, 40))));
console.log('states:', await p.evaluate(() => [...document.querySelectorAll('.mscreen .mrow .st')].map((n) => n.textContent.trim().slice(0, 40))));
await p.screenshot({ path: '/workspace/shots/out/A3-acct-visible.png' });
await p.evaluate(() => { document.documentElement.classList.remove('light'); document.documentElement.setAttribute('data-theme','light'); document.body.classList.add('light'); });
await sleep(500);
await p.screenshot({ path: '/workspace/shots/out/A3-acct-visible-light.png' });
await p.evaluate(() => { document.documentElement.classList.add('light'); document.documentElement.setAttribute('data-theme','dark'); document.body.classList.remove('light'); });
await sleep(400);
await p.evaluate(() => { const c = document.querySelector('.panelview.in .sv-head .icon-btn'); if (c) c.click(); });
await sleep(400);
await p.type('#input', '@');
await sleep(600);
console.log('mention list:', await p.evaluate(() => [...document.querySelectorAll('.mention-pop button, .mention-pop .mitem')].map((n) => n.textContent.trim().slice(0, 24)).slice(0, 6)));
await p.screenshot({ path: '/workspace/shots/out/A4-mention.png' });
console.log('errors:', errs.slice(0, 3));
await b.close();
