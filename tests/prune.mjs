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
  s.keys.groq = 'gsk_TEST';           // only groq has a key
  s.members = [
    { id: '1', name: 'Claude Sonnet 5.5', provider: 'anthropic', model: 'claude-haiku-5-5', family: 'claude', auto: true, perm: {} },
    { id: '2', name: 'Sonnet 5.6', provider: 'anthropic', model: 'claude-sonnet-5-6', family: 'claude', auto: true, perm: {} },
    { id: '3', name: 'Sonnet 5', provider: 'anthropic', model: 'claude-sonnet-5', family: 'claude', auto: true, perm: {} },
    { id: '4', name: 'Sonnet 4.6', provider: 'anthropic', model: 'claude-sonnet-4-6', family: 'claude', auto: true, perm: {} },
    { id: '5', name: 'GPT OSS 120B', provider: 'groq', model: 'openai/gpt-oss-120b', family: 'gptoss', auto: true, perm: {} },
    { id: '6', name: 'Omar', provider: 'anthropic', model: 'claude-sonnet-5-6', family: 'claude', auto: true, perm: {}, acctId: 'acct-1', acct: { ok: true, email: 'omar@example.com' } }
  ];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await sleep(1200);
const left = await p.evaluate(() => JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.map((m) => m.name + (m.acctId ? ' (حساب)' : '')));
console.log('left:', JSON.stringify(left));
console.log('strip:', await p.evaluate(() => [...document.querySelectorAll('.chip')].map((c) => c.textContent.trim())));
console.log('errors:', errs.slice(0, 3));
await b.close();
