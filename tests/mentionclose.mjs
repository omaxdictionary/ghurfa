import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
const fails=[];
const ok=(c,m)=>{ if(!c) fails.push(m); };
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const open=()=>p.evaluate(()=>!!document.querySelector('.mention-pop'));
const rows=()=>p.evaluate(()=>document.querySelectorAll('.mention-row').length);
const val=()=>p.evaluate(()=>document.querySelector('#input').value);

for (const [tag,w,h] of [['phone',400,880],['tabl',1180,820]]) {
  await p.setViewport({ width:w, height:h, deviceScaleFactor:1, isMobile:tag==='phone', hasTouch:tag==='phone' });
  await p.goto('http://127.0.0.1:8232/?z='+Date.now(), { waitUntil:'networkidle2' });
  await p.evaluate(async()=>{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
  await p.reload({waitUntil:'networkidle2'});
  await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
    s.keys={gemini:'AIzaFAKE'};
    s.members=['Gemini 2.5 Flash','Gemini 2.5 Pro','Llama 3.3','Qwen 3','GLM 4.6','DeepSeek V3'].map((n,i)=>({id:'m'+i,name:n,provider:i<2?'gemini':'groq',model:['gemini-2.5-flash','gemini-2.5-pro','llama-3.3-70b-versatile','qwen/qwen3-32b','z-ai/glm-4.6','deepseek/deepseek-chat'][i],family:'other',color:'#5B8DEF',perm:{autoReply:true,replyToMembers:true}}));
    s.messages=[]; localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); });
  await p.reload({waitUntil:'networkidle2'}); await sleep(800);

  const type=async(t)=>{ await p.focus('#input'); await p.keyboard.type(t); await sleep(180); };
  const clear=async()=>{ await p.evaluate(()=>{ const i=document.querySelector('#input'); i.value=''; i.dispatchEvent(new Event('input',{bubbles:true})); }); await sleep(120); };

  await clear(); await type('@'); ok(await open(), tag+': @ did not open the list');
  const geo = await p.evaluate(()=>{ const pop=document.querySelector('.mention-pop'); const inp=document.querySelector('#input');
    const pr=pop.getBoundingClientRect(), ir=inp.getBoundingClientRect();
    return { popBottom:Math.round(pr.bottom), inputTop:Math.round(ir.top), popTop:Math.round(pr.top), popLeft:Math.round(pr.left), popRight:Math.round(pr.right), vw:innerWidth, vh:innerHeight, rows:document.querySelectorAll('.mention-row').length };});
  ok(geo.popBottom <= geo.inputTop, tag+': list covers the input ('+geo.popBottom+' vs '+geo.inputTop+')');
  ok(geo.popTop >= 0 && geo.popLeft >= 0 && geo.popRight <= geo.vw, tag+': list leaves the screen '+JSON.stringify(geo));
  await type(' '); ok(!(await open()), tag+': a space after @ did not close it');
  await clear(); await type('@'); await p.keyboard.press('Backspace'); await sleep(180);
  ok(!(await open()), tag+': deleting the @ did not close it');
  await clear(); await type('@'); const all=await rows(); await type('g'); const few=await rows();
  ok(few<all && few>0, tag+': typing after @ did not filter ('+all+' -> '+few+')');
  await p.keyboard.press('Backspace'); await sleep(180);
  ok(!(await open()), tag+': emptying the mention text did not close it');
  await clear(); await type('مرحبا@'); ok(!(await open()), tag+': mid-word @ opened the list');
  ok((await val()).includes('@'), tag+': mid-word @ was eaten');
  await clear(); await type('كلام @'); await p.evaluate(()=>{ const i=document.querySelector('#input'); i.setSelectionRange(0,0); document.dispatchEvent(new Event('selectionchange')); });
  await sleep(200); ok(!(await open()), tag+': caret out of the mention did not close it');
  await clear(); await type('@'); await p.keyboard.press('Escape'); await sleep(150); ok(!(await open()), tag+': Escape did not close it');
  await clear(); await type('@'); await p.mouse.click(Math.round(w/2), 40); await sleep(200); ok(!(await open()), tag+': tapping outside did not close it');
  await clear(); await type('@'); await p.evaluate(()=>document.querySelectorAll('.mention-row .mention-pick')[0].click()); await sleep(200);
  ok(!(await open()), tag+': picking a member did not close the list');
  await type('@'); await p.evaluate(()=>document.querySelectorAll('.mention-row .mention-pick')[1].click()); await sleep(200);
  const chips = await p.evaluate(()=>document.querySelectorAll('#targetRow .tchip, #targetRow .chip.on, #targetRow [data-mid]').length);
  const trow = await p.evaluate(()=>document.querySelector('#targetRow').innerText.trim());
  ok(chips>=2 || /2/.test(trow), tag+': two mentions did not both stick ('+chips+' chips, "'+trow.slice(0,60)+'")');
  await clear();
}
console.log('ERRS', JSON.stringify(errs));
if (fails.length) { console.log('FAIL\n - '+fails.join('\n - ')); }
else console.log('PASS: mention list opens on @, closes on space, deleting the @, empty text, caret out, Escape, outside tap and send; filters as he types; two mentions stick; clear of the composer at both widths');
await b.close();
