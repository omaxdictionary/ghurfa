import puppeteer from 'puppeteer-core';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
p.on('pageerror',e=>console.log('PAGEERROR',e.message));
p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,120))});
await p.goto('http://127.0.0.1:8123/',{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,800));
const r=await p.evaluate(async()=>{
  const js=await fetch('js/app.js').then(r=>r.text());
  const lg=await fetch('js/logos.js').then(r=>r.text()).catch(e=>'ERR '+e);
  const av=document.querySelector('.msg .av')||document.querySelector('.strip .av');
  const mod=await import('./js/logos.js').catch(e=>({err:String(e)}));
  return {appHasLogo:js.includes('logoKey'), logosLen:lg.length, logosHead:lg.slice(0,60),
    avHTML:(av?av.outerHTML:'').slice(0,160), modKeys: mod.err?mod.err:Object.keys(mod.LOGOS||{}).length};
});
console.log(JSON.stringify(r,null,1));
await b.close();
