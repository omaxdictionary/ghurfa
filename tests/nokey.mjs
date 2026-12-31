import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 880, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setRequestInterception(true);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
p.on('request', (req) => {
  const u = req.url();
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors, body: '' });
  if (u.includes('supabase.co')) return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: '[]' });
  req.continue();
});
await p.goto(BASE, { waitUntil: 'networkidle2' });
await p.evaluate(() => localStorage.clear());
await p.reload({ waitUntil: 'networkidle2' });
await sleep(700);
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys.gemini = 'AIzaTEST';           // a working key for one provider, none for anthropic
  s.members = [
    { id: 'k1', name: 'Sonnet 5.6', provider: 'anthropic', model: 'claude-sonnet-5-6', family: 'claude', auto: true, perm: {} },
    { id: 'a1', name: 'Omar', provider: 'anthropic', model: 'claude-sonnet-5-6', family: 'claude', auto: true, perm: {}, acctId: 'acct-1', acct: { ok: true, email: 'omar@example.com' } }
  ];
  s.models = { 'anthropic:acct-1': [{ id: 'claude-sonnet-5-6', label: 'Claude Sonnet 5.6', chat: true }, { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', chat: true }] };
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await sleep(900);
// the failure line for a key-model with no key
await p.evaluate(() => { document.querySelector('#btnSettings').click(); });
await sleep(400);
await p.evaluate(() => { const c = document.querySelector('.panelview.in .sv-head .icon-btn'); if (c) c.click(); });
await sleep(300);
await p.type('#input', 'قولي حاجة');
await p.click('#btnSend');
await sleep(2500);
const lines = await p.evaluate(() => [...document.querySelectorAll('.failline')].map((n) => n.textContent.replace(/\s+/g, ' ').trim().slice(0, 120)));
console.log('fail lines:', JSON.stringify(lines, null, 1));
// the add-member screen must not offer paid-API models with no key
await p.evaluate(() => { document.querySelector('#btnMembers').click(); });
await sleep(600);
await p.evaluate(() => { const b = [...document.querySelectorAll('.mscreen button')].find((x) => (x.textContent || '').trim().endsWith('عضو')); if (b) b.click(); });
await sleep(700);
const opened = await p.evaluate(() => !!document.querySelector('.provider-grid'));
console.log('add member open:', opened);
if (opened) {
  await p.evaluate(() => { const b = [...document.querySelectorAll('.provider')].find((x) => (x.textContent || '').includes('Anthropic')); if (b) b.click(); });
  await sleep(800);
  console.log('anthropic block:', await p.evaluate(() => { const n = document.querySelector('.nokeyblock'); return n ? n.textContent.replace(/\s+/g, ' ').slice(0, 140) : null; }));
  console.log('model items offered:', await p.evaluate(() => document.querySelectorAll('.model-item').length));
}
await p.screenshot({ path: '/workspace/shots/out/N1-nokey.png' });
await b.close();
