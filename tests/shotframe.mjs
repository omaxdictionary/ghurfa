import puppeteer from 'puppeteer-core';
const url = process.argv[2];
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
for (const [tag,w] of [['phone',390],['small',320],['desk',1280]]) {
  const p = await b.newPage();
  await p.setViewport({ width:w, height:900, deviceScaleFactor:1 });
  await p.goto(url, { waitUntil:'networkidle2' });
  await new Promise(r=>setTimeout(r,2500));
  const f = await p.$('iframe');
  const box = await f.boundingBox();
  await f.screenshot({ path:`/workspace/shots/out/H2-sql-${tag}.png` });
  console.log(tag, JSON.stringify({ w: Math.round(box.width), h: Math.round(box.height) }));
  await p.close();
}
await b.close();
