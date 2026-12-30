import puppeteer from 'puppeteer-core';
const BASE='http://127.0.0.1:8123/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push('pageerror: '+e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,100))});
await p.setViewport({width:420,height:900,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.goto(BASE,{waitUntil:'networkidle2'});
await p.evaluate(()=>localStorage.clear());
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,1200));
const badges = () => p.evaluate(()=>[...document.querySelectorAll('.card:first-child .badge')].map(x=>x.textContent.trim()));
console.log('badges fresh:', JSON.stringify(await badges()));
console.log('state keys:', JSON.stringify(await p.evaluate(()=>JSON.parse(localStorage.getItem('ghurfa.state.v1')).keys)));
// type a key in Gemini and save
const ins = await p.$$('.card:first-child input');
await ins[0].type('AIzaFAKE');
const btns = await p.$$('.card:first-child button');
await btns[0].click(); // حفظ for gemini
await new Promise(r=>setTimeout(r,800));
console.log('badges after saving gemini:', JSON.stringify(await badges()));
console.log('state keys after:', JSON.stringify(await p.evaluate(()=>JSON.parse(localStorage.getItem('ghurfa.state.v1')).keys)));
// close and send
await p.click('#sheetClose'); await new Promise(r=>setTimeout(r,500));
await p.type('#input','تست');
await p.click('#btnSend');
await new Promise(r=>setTimeout(r,5000));
const room = await p.evaluate(()=>({
  msgs:[...document.querySelectorAll('.msg')].map(x=>({n:x.querySelector('.name')?.textContent, t:x.querySelector('.text')?.textContent.slice(0,90)})),
  toasts:[...document.querySelectorAll('.toast')].map(t=>t.textContent)
}));
console.log('room:', JSON.stringify(room));
await p.screenshot({path:'/tmp/r-room.png'});
console.log('errors', JSON.stringify(errs));
await b.close();
