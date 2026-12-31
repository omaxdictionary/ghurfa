import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 880, deviceScaleFactor: 2, isMobile: true });
for (const theme of ['dark', 'light']) {
  await p.goto('file:///workspace/ghurfa-deploy/_mock/board.html', { waitUntil: 'load' });
  await p.evaluate((t) => { document.documentElement.setAttribute('data-theme', t); }, theme);
  await new Promise((r) => setTimeout(r, 400));
  await p.screenshot({ path: `/workspace/shots/out/B1-board-${theme}.png`, fullPage: false });
}
// tablet width too
await p.setViewport({ width: 820, height: 1000, deviceScaleFactor: 2 });
await p.goto('file:///workspace/ghurfa-deploy/_mock/board.html', { waitUntil: 'load' });
await p.evaluate(() => { document.documentElement.setAttribute('data-theme', 'dark'); });
await new Promise((r) => setTimeout(r, 400));
await p.screenshot({ path: '/workspace/shots/out/B1-board-tablet.png' });
await b.close();
console.log('shots done');
