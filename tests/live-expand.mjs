import puppeteer from 'puppeteer-core';
const BASE = 'https://ghurfa-50b35.web.app/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 880, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const long = 'الغرفة مش شات عادي، الغرفة جروب فيه موديلات كل واحد ليه رأي وشغل. '.repeat(14) + 'ودي آخر جملة.';
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(() => localStorage.clear());
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await sleep(700);
await p.evaluate((long) => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys.gemini = 'AIzaTEST';
  s.members = [{ id: 'm1', name: 'Gemini 2.5 Flash', provider: 'gemini', model: 'gemini-2.5-flash', family: 'gemini', auto: true, perm: {} }];
  s.messages = [
    { id: 'a1', role: 'user', text: 'اشرحلي الغرفة', ts: Date.now() - 6000, status: 'done' },
    { id: 'a2', role: 'member', memberId: 'm1', name: 'Gemini 2.5 Flash', text: long, ts: Date.now(), status: 'done' }
  ];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
}, long);
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await sleep(1200);
const info = await p.evaluate(() => {
  const nodes = [...document.querySelectorAll('.msg .text')];
  const t = nodes[nodes.length - 1];
  return { clamped: t.classList.contains('clamped'), h: Math.round(t.getBoundingClientRect().height), btn: (document.querySelector('.morebtn') || {}).textContent };
});
console.log('closed:', JSON.stringify(info));
await p.screenshot({ path: '/workspace/shots/out/X1-live-collapsed-dark.png' });
await p.evaluate(() => { document.querySelector('.morebtn').click(); });
await sleep(500);
const info2 = await p.evaluate(() => {
  const nodes = [...document.querySelectorAll('.msg .text')];
  const t = nodes[nodes.length - 1];
  return { clamped: t.classList.contains('clamped'), h: Math.round(t.getBoundingClientRect().height), btn: (document.querySelector('.morebtn') || {}).textContent };
});
console.log('opened:', JSON.stringify(info2));
await p.screenshot({ path: '/workspace/shots/out/X2-live-opened-dark.png' });
await b.close();
