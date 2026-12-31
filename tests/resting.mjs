// a model the provider said is out is never asked again: no request, no red line, one line outside the transcript
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fails=[]; const ok=(c,m)=>{ if(!c) fails.push(m); };
await p.setViewport({ width:400, height:880, deviceScaleFactor:1, isMobile:true, hasTouch:true });
await p.evaluateOnNewDocument(()=>{
  window.__calls=[];
  const real = window.fetch;
  window.fetch = (u,o)=>{ window.__calls.push(String(u&&u.url?u.url:u)); return Promise.reject(new Error('network blocked in test')); };
  void real;
});
await p.goto('http://127.0.0.1:8232/?z='+Date.now(), { waitUntil:'networkidle2' });
await p.evaluate(async()=>{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({waitUntil:'networkidle2'});
await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys={gemini:'AIzaFAKE',groq:'gsk_fake'}; s.models={gemini:[{id:'gemini-2.5-flash',label:'Gemini 2.5 Flash',chat:true}],groq:[{id:'llama-3.3-70b-versatile',label:'Llama 3.3',chat:true}]};
  s.members=[
    {id:'m1',name:'Gemini 2.5 Flash',provider:'gemini',model:'gemini-2.5-flash',family:'gemini',color:'#5B8DEF',perm:{autoReply:true,replyToMembers:true}},
    {id:'m2',name:'Llama 3.3',provider:'groq',model:'llama-3.3-70b-versatile',family:'llama',color:'#F2765A',perm:{autoReply:true,replyToMembers:true}}
  ];
  s.messages=[];
  const now=Date.now();
  // the provider already said: the gemini model's daily limit is out, the groq key has no credit
  s.limits={'gemini:gemini-2.5-flash':{blocked:{at:now,status:429,kind:'quota',until:now+6*3600000,msg:'quota exceeded'}},
            'groq:llama-3.3-70b-versatile':{blocked:{at:now,status:402,kind:'quota',until:0,msg:'no credit'}}};
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); });
await p.reload({waitUntil:'networkidle2'}); await sleep(900);
const before = await p.evaluate(()=>window.__calls.length);
await p.evaluate(()=>{ const i=document.querySelector('#input'); i.value='ازيكم'; i.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('#btnSend').click(); });
await sleep(2500);
const after = await p.evaluate(()=>({calls:window.__calls, notice:[...document.querySelectorAll('.nbar')].map(n=>n.innerText.replace(/\s+/g,' ').trim()),
  failLines:document.querySelectorAll('.failline').length, msgs:JSON.parse(localStorage.getItem('ghurfa.state.v1')).messages.length,
  memberBadges:[...document.querySelectorAll('.mrow,.mcard')].length}));
ok(after.calls.length===before, 'a resting model was still called: '+JSON.stringify(after.calls));
ok(after.notice.some(t=>/واقف/.test(t)), 'no line outside the transcript said they are resting: '+JSON.stringify(after.notice));
ok(after.failLines===0, 'a red failure line was written for a resting member');
ok(!after.notice.some(t=>/viewBox|svg/.test(t)), 'the notice line is showing raw markup instead of an icon');
ok(after.msgs===1, 'a resting member wrote something into the transcript ('+after.msgs+' messages)');
// the hand retry clears the verdict
await p.evaluate(()=>{ document.querySelector('#btnUsage')?.click(); }); await sleep(900);
const retry = await p.evaluate(()=>{ const btn=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='جرّب تاني'); if(!btn) return {found:false}; btn.click(); return {found:true}; });
await sleep(400);
const cleared = await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('ghurfa.state.v1')); return !s.limits['gemini:gemini-2.5-flash'] || !s.limits['gemini:gemini-2.5-flash'].blocked; });
ok(retry.found, 'no «جرّب تاني» button on the usage page');
ok(cleared, '«جرّب تاني» did not clear the block');
console.log('ERRS', JSON.stringify(errs));
console.log('NOTICE', JSON.stringify(after.notice));
console.log(fails.length?('FAIL\n - '+fails.join('\n - ')):'PASS: a resting model is never asked — zero requests, no red line, one dismissible line outside the transcript, and a hand retry clears it');
await b.close();
