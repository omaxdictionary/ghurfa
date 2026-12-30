import puppeteer from 'puppeteer-core';
const BASE='http://127.0.0.1:8123/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push('pageerror: '+e.message));
await p.setViewport({width:420,height:900,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.goto(BASE,{waitUntil:'networkidle2'});
await p.evaluate(()=>localStorage.clear());
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,1200));
// settings auto-opens on first run with no keys
const inputs = await p.$$('.card:first-child input');
const tests = await p.$$('.card:first-child button');
console.log('inputs', inputs.length, 'buttons', tests.length);
async function runTest(idx, key, label) {
  await p.evaluate(()=>{ const s=document.querySelector('#sheetBody'); s.scrollTop=0; });
  const ins = await p.$$('.card:first-child input');
  const bs = await p.$$('.card:first-child button');
  await ins[idx].click({clickCount:3});
  await ins[idx].type(key);
  // find the test button that follows this input
  const allBtns = await p.$$('.card:first-child button');
  const btn = allBtns[idx*2+1] || allBtns[allBtns.length-1];
  await btn.click();
  await new Promise(r=>setTimeout(r,6000));
  const res = await p.evaluate(()=>[...document.querySelectorAll('.card:first-child .hintline')].map(x=>x.textContent.trim()).filter(t=>t.startsWith('✓')||t.startsWith('✕')));
  console.log(label, JSON.stringify(res));
}
await runTest(0, 'AIzaFAKEKEY123', 'gemini-fake');
await runTest(1, 'gsk_FAKEKEY123', 'groq-fake');
await runTest(2, 'sk-or-v1-fake', 'openrouter-fake');
await runTest(3, 'sk-ant-fake', 'anthropic-fake');
await p.screenshot({path:'/tmp/k-settings.png'});
console.log('errors', JSON.stringify(errs));
await b.close();
