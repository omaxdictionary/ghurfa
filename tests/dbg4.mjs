import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2 });
await p.setContent(`<html dir="rtl"><head><style>
body{background:#0A0B0D;color:#fff;font-family:sans-serif;font-size:20px;padding:20px}
.a span{display:inline-block;unicode-bidi:isolate}
.b span{display:inline}
</style></head><body>
<div class="a">الميزانية <span>2000</span> جنيه</div>
<div class="a" style="margin-top:20px">الميزانية 2000 جنيه</div>
<div class="b">الميزانية <span>2000</span> جنيه</div>
</body></html>`);
await new Promise(r => setTimeout(r, 400));
await p.screenshot({ path: '/tmp/bidi.png' });
console.log(await p.evaluate(() => [...document.querySelectorAll('.a, .b')].map(d => d.textContent)));
await b.close();
