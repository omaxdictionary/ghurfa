import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
const fails=[], errs=[]; p.on('pageerror',e=>errs.push(e.message));
const log=(...a)=>console.log(...a);
for (const [tag,w,h] of [['phone',400,880],['tabl',1180,820]]) {
  await p.setViewport({ width:w, height:h, deviceScaleFactor:1, isMobile:tag==='phone', hasTouch:tag==='phone' });
  await p.goto('http://127.0.0.1:8123/?z='+Date.now(), { waitUntil:'networkidle2' });
  await p.evaluate(async()=>{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
  await p.reload({waitUntil:'networkidle2'});
  await new Promise(r=>setTimeout(r,500));
  await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('ghurfa.state.v1')); s.keys={gemini:'AIzaFAKE'};
    s.members=[{id:'m1',name:'Gemini 2.5 Flash',provider:'gemini',model:'gemini-2.5-flash',family:'gemini',muted:false,perm:{autoReply:true,replyToMembers:true}}];
    s.messages=[{id:'u1',ts:Date.now()-30000,role:'user',text:'أهلاً',status:'done'}];
    localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); });
  await p.reload({waitUntil:'networkidle2'});
  await new Promise(r=>setTimeout(r,900));
  await p.evaluate(()=>document.querySelector('#btnPlus').click());
  await new Promise(r=>setTimeout(r,800));
  const info = await p.evaluate(()=>{
    const sh=document.querySelector('.sheet'); const comp=document.querySelector('.composer');
    const sr=sh.getBoundingClientRect(), cr=comp.getBoundingClientRect();
    const cs=getComputedStyle(comp);
    const probes=[];
    for (const y of [cr.top+2, cr.top+10, cr.top+Math.round(cr.height/2)]) {
      const el=document.elementFromPoint(Math.round(cr.x+cr.width/2), Math.round(y));
      probes.push(el ? (el.closest('.sheet') ? 'sheet' : String(el.className||el.tagName)) : 'none');
    }
    return { sheetTop: Math.round(sr.top), sheetBottom: Math.round(sr.bottom), composerTop: Math.round(cr.top),
             composerBg: cs.backgroundColor, bodyCls: document.body.className, probes,
             sheetOnTop: probes.every(x=>!x.includes('composer') && !x.includes('input') && x!=='DIV.') };
  });
  log(tag, JSON.stringify(info));
  if (!info.bodyCls.includes('sheet-open')) fails.push(tag + ': sheet-open class missing');
  if (!info.sheetOnTop) fails.push(tag + ': the composer paints above the open sheet');
  if (info.composerBg === 'rgba(0, 0, 0, 0)') fails.push(tag + ': composer stayed transparent over the sheet');
  // close it and confirm the class goes
  await p.evaluate(()=>{ const x=document.querySelector('.sheet .icon-btn'); if(x) x.click(); });
  await new Promise(r=>setTimeout(r,600));
  const after = await p.evaluate(()=>document.body.className);
  if (after.includes('sheet-open')) fails.push(tag + ': sheet-open not cleared on close');
}
log('errors', errs);
console.log(fails.length ? 'FAIL: ' + fails.join(' | ') : 'PASS: an open sheet sits above the composer with a solid surface, at both widths');
process.exit(fails.length ? 1 : 0);
