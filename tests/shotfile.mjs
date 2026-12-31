import puppeteer from 'puppeteer-core';
const url = process.argv[2];
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
for (const [tag,w,h] of [['phone',390,900],['small',320,760],['desk',1280,900]]) {
  await p.setViewport({ width:w, height:h, deviceScaleFactor:2 });
  await p.goto(url, { waitUntil:'networkidle2' });
  await new Promise(r=>setTimeout(r,1500));
  await p.screenshot({ path:`/workspace/shots/out/H1-sql-${tag}.png`, fullPage: tag!=='desk' });
  console.log(tag, await p.evaluate(()=>({ title: document.title, h: document.body.innerText.slice(0,80).replace(/\s+/g,' ') })));
}
console.log('ERRS', JSON.stringify(errs.slice(0,2)));
await b.close();
