import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
const fails=[], errs=[]; p.on('pageerror',e=>errs.push(e.message));
const log=(...a)=>console.log(...a);
await p.setViewport({ width:400, height:880, deviceScaleFactor:1 });
await p.goto('http://127.0.0.1:8123/?z='+Date.now(), { waitUntil:'networkidle2' });
await p.evaluate(async()=>{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,500));
// an old build had written a notice into the transcript
await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys={gemini:'AIzaFAKE'};
  s.members=[{id:'m1',name:'Gemini 2.5 Flash',provider:'gemini',model:'gemini-2.5-flash',family:'gemini',muted:false,perm:{autoReply:true,replyToMembers:true}}];
  s.messages=[{id:'u1',ts:Date.now()-60000,role:'user',text:'أهلاً',status:'done'},
              {id:'n1',ts:Date.now()-30000,role:'notice',title:'غيرت موديل جيميني',text:'gemini-2.5-flash مش نافع',status:'done'}];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); });
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,900));
const after = await p.evaluate(()=>({
  stored: JSON.parse(localStorage.getItem('ghurfa.state.v1')).messages.map(m=>m.role),
  dom: [...document.querySelectorAll('.msg')].map(m=>m.textContent.slice(0,20)),
  noticesInTranscript: document.querySelectorAll('.messages .notice').length
}));
log('after load', after);
if (after.stored.includes('notice')) fails.push('a notice is still stored as a message after load');
if (after.noticesInTranscript !== 0) fails.push('a notice is still rendered inside the transcript');
if (after.dom.some(t=>t.includes('غيرت موديل'))) fails.push('the old notice text is still visible in the transcript');

// the operator-reply path must not write into the transcript either
await p.evaluate(()=>{ const m=document.querySelector('.msg'); m.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); });
await new Promise(r=>setTimeout(r,400));
await p.evaluate(()=>{ const m=document.querySelector('.msg'); m.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); m.dispatchEvent(new PointerEvent('pointerup',{bubbles:true})); });
await new Promise(r=>setTimeout(r,700));
const menu = await p.evaluate(()=>[...document.querySelectorAll('.sheet-body button')].map(b=>b.textContent.trim()));
log('menu', menu.slice(0,6));
const idx = menu.findIndex(t=>t.includes('رد على الرسالة') || t.includes('خلّي حد يرد'));
if (idx >= 0) {
  await p.evaluate((i)=>{ document.querySelectorAll('.sheet-body button')[i].click(); }, idx);
  await new Promise(r=>setTimeout(r,600));
  const opts = await p.evaluate(()=>[...document.querySelectorAll('.sheet-body button, .sheet-body .btn')].map(b=>b.textContent.trim()));
  log('reply options', opts.slice(0,6));
}
log('errors', errs);
console.log(fails.length ? 'FAIL: ' + fails.join(' | ') : 'PASS: no notice is stored or rendered as a message; old ones are stripped on load');
process.exit(fails.length ? 1 : 0);
