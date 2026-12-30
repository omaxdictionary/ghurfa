import puppeteer from 'puppeteer-core';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push('pageerror: '+e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,80))});
await p.setViewport({width:420,height:900,deviceScaleFactor:2});
await p.goto('https://ghurfa-50b35.web.app/',{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,2500));
const res=await p.evaluate(async()=>{
  const reg=await navigator.serviceWorker.getRegistration();
  return {title:document.title, theme:document.documentElement.dataset.theme, chips:document.querySelectorAll('.strip .chip').length,
    sw:reg?(reg.active?'active':reg.installing?'installing':'pending'):'none', hasTest:document.body.innerText.includes('اختبر')};
});
console.log(JSON.stringify({res,errs}));
await b.close();
