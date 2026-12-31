import puppeteer from 'puppeteer-core';
const BASE = 'https://ghurfa-50b35.web.app/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 880, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
await p.setRequestInterception(true);
p.on('request', (req) => {
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors, body: '' });
  if (req.url().includes('supabase.co')) return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: '[]' });
  req.continue();
});
const errs = [];
p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)));
await p.goto(BASE, { waitUntil: 'networkidle2' });
await p.evaluate(() => localStorage.clear());
await p.reload({ waitUntil: 'networkidle2' });
await sleep(800);
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys = { groq: 'gsk_TEST' };
  s.members = [
    { id: '5', name: 'GPT OSS 120B', provider: 'groq', model: 'openai/gpt-oss-120b', family: 'gptoss', auto: true, perm: {} },
    { id: '6', name: 'Omar', provider: 'anthropic', model: 'claude-sonnet-5-6', family: 'claude', auto: true, perm: {}, acctId: 'acct-1', acct: { ok: false, email: 'omar@example.com' } }
  ];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await sleep(2500);
console.log('served sw:', await p.evaluate(async () => (await (await fetch('/sw.js')).text()).split('\n')[0]));
console.log('caches:', await p.evaluate(() => caches.keys()));
console.log('controller:', await p.evaluate(() => !!navigator.serviceWorker.controller));
const openMembers = async () => {
  await p.evaluate(() => { document.querySelector('#btnMembers').click(); });
  await sleep(900);
};
await openMembers();
console.log('rows:', await p.evaluate(() => [...document.querySelectorAll('.mscreen .mrow .nm')].map((n) => n.textContent.trim().slice(0, 30))));
console.log('states:', await p.evaluate(() => [...document.querySelectorAll('.mscreen .mrow .st')].map((n) => n.textContent.trim().slice(0, 45))));
await p.screenshot({ path: '/workspace/shots/out/L5-live-acct-dark.png' });
await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('ghurfa.state.v1')); s.theme = 'light'; localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); });
await p.reload({ waitUntil: 'networkidle2' });
await sleep(2000);
await openMembers();
await p.screenshot({ path: '/workspace/shots/out/L5-live-acct-light.png' });
console.log('errors:', errs.slice(0, 3));
await b.close();
