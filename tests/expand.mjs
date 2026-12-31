import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 880, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const long = 'الغرفة مش شات عادي. '.repeat(30) + 'ودي آخر جملة.';
await p.goto(BASE, { waitUntil: 'networkidle2' });
await p.evaluate(() => localStorage.clear());
await p.reload({ waitUntil: 'networkidle2' });
await sleep(500);
await p.evaluate((long) => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys.gemini = 'AIzaTEST';
  s.members = [{ id: 'm1', name: 'Gemini 2.5 Flash', provider: 'gemini', model: 'gemini-2.5-flash', family: 'gemini', auto: true, perm: {} }];
  s.messages = [
    { id: 'a1', role: 'user', text: 'قولي حاجة طويلة', ts: Date.now() - 5000, status: 'done' },
    { id: 'a2', role: 'member', memberId: 'm1', name: 'Gemini 2.5 Flash', text: long, ts: Date.now(), status: 'done' }
  ];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
}, long);
await p.reload({ waitUntil: 'networkidle2' });
await sleep(900);
console.log('clamped:', await p.evaluate(() => !!document.querySelector('.msg .text.clamped')));
console.log('button:', await p.evaluate(() => { const b = document.querySelector('.morebtn'); return b ? b.textContent : null; }));
console.log('height closed:', await p.evaluate(() => Math.round(document.querySelector('.msg .text').getBoundingClientRect().height)));
await p.screenshot({ path: '/workspace/shots/out/X1-collapsed.png' });
await p.evaluate(() => { document.querySelector('.morebtn').click(); });
await sleep(400);
console.log('after tap:', await p.evaluate(() => { const t = document.querySelector('.msg .text'); return { clamped: t.classList.contains('clamped'), btn: document.querySelector('.morebtn').textContent, h: Math.round(t.getBoundingClientRect().height) }; }));
await p.screenshot({ path: '/workspace/shots/out/X2-expanded.png' });
await b.close();
