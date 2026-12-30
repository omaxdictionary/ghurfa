import puppeteer from 'puppeteer-core';
const URL='https://raw.githack.com/omaxdictionary/ghurfa/main/index.html';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push('pageerror: '+e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,120))});
await p.setViewport({width:400,height:860,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.goto(URL,{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,2500));
const res = await p.evaluate(async()=>{
  const mf = await fetch('manifest.json').then(r=>({s:r.status,t:r.headers.get('content-type')}));
  const reg = await navigator.serviceWorker.getRegistration();
  return {title:document.title, theme:document.documentElement.dataset.theme, chips:document.querySelectorAll('.strip .chip').length, mf, sw: reg? (reg.active?'active':reg.installing?'installing':'pending'):'none', fontLoaded: document.fonts.check('16px PlexAr')};
});
await p.screenshot({path:'/tmp/g-live.png'});
console.log(JSON.stringify({res,errs:errs.slice(0,6)}));
await b.close();
