import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'https://ghurfa-50b35.web.app/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (k, v) => console.log(k, '=>', JSON.stringify(v));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const page = await browser.newPage();
await page.setViewport({ width: 400, height: 880, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });

await page.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await page.evaluate(() => localStorage.clear());
await page.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await sleep(2500);

// the keys card is open on a fresh room
const found = await page.evaluate(() => {
  const inp = [...document.querySelectorAll('input')].find((i) => (i.placeholder || '').includes('gsk'));
  if (!inp) return null;
  const row = inp.parentElement;
  const btns = [...row.querySelectorAll('button')].map((b) => b.textContent.trim());
  return { placeholder: inp.placeholder, buttons: btns };
});
log('groqField', found);

await page.evaluate(() => {
  const inp = [...document.querySelectorAll('input')].find((i) => (i.placeholder || '').includes('gsk'));
  inp.value = 'gsk_fake_live_test_key';
  inp.dispatchEvent(new Event('input', { bubbles: true }));
  const btn = [...inp.parentElement.querySelectorAll('button')].find((b) => b.textContent.trim() === 'حفظ');
  btn.click();
});
await sleep(3500);
log('keyRoom', await page.evaluate(() => JSON.parse(localStorage.getItem('ghurfa.state.v1')).keyRoom));
log('stateLine', await page.evaluate(() => {
  const inp = [...document.querySelectorAll('input')].find((i) => (i.placeholder || '').includes('gsk'));
  return inp.parentElement.nextElementSibling ? inp.parentElement.nextElementSibling.textContent.trim().slice(0, 160) : 'n/a';
}));
await page.evaluate(() => {
  const inp = [...document.querySelectorAll('input')].find((i) => (i.placeholder || '').includes('gsk'));
  const wrap = inp.closest('div');
  if (wrap) wrap.scrollIntoView({ block: 'center' });
});
await sleep(500);
await page.screenshot({ path: '/workspace/shots/out/K1-keys-dark.png' });

// light
await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'light'); });
await sleep(400);
await page.screenshot({ path: '/workspace/shots/out/K1-keys-light.png' });
await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'dark'); });

// close the panel, then write in the room
await page.evaluate(() => { const b = document.querySelector('.panelview.in .sv-head .icon-btn'); if (b) b.click(); });
await sleep(700);
log('panelOpen', await page.evaluate(() => !!document.querySelector('.panelview.in')));
await page.evaluate(() => {
  const inp = document.querySelector('#input');
  inp.value = 'انت مين؟';
  inp.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('#btnSend').click();
});
await sleep(1500);
await page.evaluate(() => { const b = document.querySelector('.panelview.in .sv-head .icon-btn'); if (b) b.click(); });
await sleep(9000);
log('panelAfter', await page.evaluate(() => !!document.querySelector('.panelview.in')));
log('leaderLine', await page.evaluate(() => { const l = document.querySelector('.leaderline'); return l ? l.textContent.trim().slice(0, 160) : null; }));
log('messages', await page.evaluate(() => JSON.parse(localStorage.getItem('ghurfa.state.v1')).messages.map((m) => m.name + ': ' + String(m.text).slice(0, 40))));
await page.screenshot({ path: '/workspace/shots/out/K2-room-dark.png' });
await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'light'); });
await sleep(400);
await page.screenshot({ path: '/workspace/shots/out/K2-room-light.png' });
log('errors', errs.slice(0, 6));
await browser.close();
