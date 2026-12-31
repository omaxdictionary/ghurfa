import puppeteer from 'puppeteer-core';
const BASE = 'https://ghurfa-50b35.web.app/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 880, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await sleep(2500);
// close any auto-opened panel
await p.evaluate(() => { const b = document.querySelector('.panelview.in .sv-head .icon-btn'); if (b) b.click(); });
await sleep(600);
const info = await p.evaluate(() => {
  const pts = [[14, 14], [30, 30], [60, 20], [14, 60]];
  return pts.map(([x, y]) => {
    const el = document.elementFromPoint(x, y);
    const chain = [];
    let n = el;
    while (n && chain.length < 4) { chain.push(n.tagName + '.' + (n.className || '') + '#' + (n.id || '')); n = n.parentElement; }
    return { at: [x, y], chain, text: el ? (el.textContent || '').trim().slice(0, 30) : null, rect: el ? el.getBoundingClientRect().toJSON() : null };
  });
});
console.log(JSON.stringify(info, null, 1));
await p.screenshot({ path: '/workspace/shots/out/P-topleft.png' });
await b.close();
