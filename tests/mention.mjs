import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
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
await p.goto(BASE, { waitUntil: 'networkidle2' });
await p.evaluate(() => localStorage.clear());
await p.reload({ waitUntil: 'networkidle2' });
await sleep(600);
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys = { groq: 'gsk_TEST' };
  s.members = [
    { id: '5', name: 'GPT OSS 120B', provider: 'groq', model: 'openai/gpt-oss-120b', family: 'gptoss', auto: true, perm: {} },
    { id: '6', name: 'Omar', provider: 'anthropic', model: 'claude-sonnet-5-6', family: 'claude', auto: true, perm: {}, acctId: 'acct-1', acct: { ok: false } }
  ];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await sleep(1200);
const open = () => p.evaluate(() => { document.querySelector('#input').focus(); });
const state = () => p.evaluate(() => ({ pop: !!document.querySelector('.mention-pop'), val: document.querySelector('#input').value, build: (document.querySelector('#roomSub') || {}).textContent || '' }));
await open();
await p.type('#input', '@');
await sleep(400);
console.log('after @:', await state());
await p.type('#input', 'G');
await sleep(300);
console.log('after @G:', await state());
await p.type('#input', ' ');
await sleep(300);
console.log('after a space (pop must be false):', await state());
await p.evaluate(() => { document.querySelector('#input').value = ''; });
await p.type('#input', '@');
await sleep(400);
console.log('after @ again:', await state());
await p.keyboard.press('Backspace');
await sleep(300);
console.log('after backspace on the @ (pop must be false):', await state());
console.log('build on screen:', await p.evaluate(() => { const el = document.querySelector('#roomSub'); return el ? el.textContent.trim() : 'not found'; }));
await b.close();
