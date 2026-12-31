import puppeteer from 'puppeteer-core';
const url = process.argv[2];
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error') errs.push('c:'+m.text()); });
await p.setViewport({ width:390, height:900, deviceScaleFactor:2 });
await p.goto(url, { waitUntil:'networkidle2' });
await new Promise(r=>setTimeout(r,2500));
const info = await p.evaluate(()=>{
  const f = document.querySelector('iframe');
  const d = f && f.contentDocument;
  return {
    frames: document.querySelectorAll('iframe').length,
    text: d ? d.body.innerText.length : null,
    hasSql: d ? !!d.querySelector('.sql-code') : null,
    sqlLen: d && d.querySelector('.sql-code') ? d.querySelector('.sql-code').textContent.length : 0,
    tail: d ? d.body.innerText.slice(-200).replace(/\s+/g,' ') : null,
    frameH: f ? f.getBoundingClientRect().height : null
  };
});
console.log(JSON.stringify(info));
console.log('ERRS', JSON.stringify(errs.slice(0,3)));
await b.close();
