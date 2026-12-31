import puppeteer from 'puppeteer-core';
const BASE = 'https://ghurfa-50b35.web.app/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 880, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = [];
p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 140)));
await p.setRequestInterception(true);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
p.on('request', (req) => {
  const u = req.url();
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors, body: '' });
  if (u.includes('supabase.co')) return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: '[]' });
  if (u.includes('api.anthropic.com')) return req.respond({ status: 401, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }) });
  req.continue();
});
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(() => localStorage.clear());
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await sleep(800);
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.members = [
    { id: 'k1', name: 'Sonnet 5.6', provider: 'anthropic', model: 'claude-sonnet-5-6', family: 'claude', auto: true, perm: {} },
    { id: 'a1', name: 'Omar', provider: 'anthropic', model: 'claude-sonnet-5-6', family: 'claude', auto: true, perm: {}, acctId: 'acct-1', acct: { ok: true, email: 'omar@example.com' } }
  ];
  s.models = { 'anthropic:acct-1': [{ id: 'claude-sonnet-5-6', label: 'Claude Sonnet 5.6', chat: true }, { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', chat: true }] };
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await sleep(1000);
// 1) the failure line for each kind of member
await p.evaluate(() => { const c = document.querySelector('.panelview.in .sv-head .icon-btn'); if (c) c.click(); });
await sleep(300);
await p.evaluate(() => {
  const inp = document.querySelector('#input');
  inp.value = 'قولي حاجة';
  inp.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('#btnSend').click();
});
await sleep(4000);
console.log('fail lines:', await p.evaluate(() => [...document.querySelectorAll('.failline')].map((n) => n.textContent.replace(/\s+/g, ' ').replace('×', '').trim().slice(0, 90))));
// 2) the account member's model picker
await p.evaluate(() => { document.querySelector('#btnMembers').click(); });
await sleep(800);
await p.evaluate(() => { const r = [...document.querySelectorAll('.mscreen .mrow')].find((x) => (x.textContent || '').includes('Omar')); if (r) r.click(); });
await sleep(900);
console.log('account chips:', await p.evaluate(() => [...document.querySelectorAll('.effbox .effchip')].map((c) => c.textContent.trim()).slice(0, 6)));
console.log('label:', await p.evaluate(() => { const l = [...document.querySelectorAll('.efflabel')].map((x) => x.textContent.trim()); return l; }));
await p.screenshot({ path: '/workspace/shots/out/N3-live-acctmodels.png' });
console.log('errors:', errs.slice(0, 4));
await b.close();
