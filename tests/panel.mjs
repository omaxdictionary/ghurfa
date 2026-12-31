import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
const fails=[], errs=[]; p.on('pageerror',e=>errs.push(e.message));
const log=(...a)=>console.log(...a);
await p.setViewport({ width:1180, height:820, deviceScaleFactor:1 });
await p.goto('http://127.0.0.1:8123/?z='+Date.now(), { waitUntil:'networkidle2' });
await p.evaluate(async()=>{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,400));
await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys={gemini:'AIzaFAKE',openrouter:'sk-or-FAKE'};
  s.members=[{id:'m1',name:'Gemini 2.5 Flash',provider:'gemini',model:'gemini-2.5-flash',family:'gemini',muted:false,perm:{autoReply:true,replyToMembers:true}},
             {id:'m2',name:'Llama 3.3 70B',provider:'groq',model:'llama-3.3-70b-versatile',family:'llama',muted:false,perm:{autoReply:true,replyToMembers:true}}];
  s.messages=[{id:'u1',ts:Date.now()-60000,role:'user',text:'أهلاً',status:'done'}];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); });
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,900));
const W = 1180;
const panelBox = () => p.evaluate(()=>{ const s=document.querySelector('.panelview'); if(!s) return null; const b=s.getBoundingClientRect(); return {x:Math.round(b.x), w:Math.round(b.width)}; });
const appBox = () => p.evaluate(()=>{ const b=document.querySelector('.app').getBoundingClientRect(); return {x:Math.round(b.x), w:Math.round(b.width)}; });
await p.evaluate(()=>document.querySelector('#btnMembers').click());
await new Promise(r=>setTimeout(r,700));
let pb = await panelBox(); let ab = await appBox();
log('open default', pb, ab);
if (pb.x !== 0) fails.push('panel did not open on the left by default');
if (!(Math.abs((ab.x + ab.w/2) - (pb.w + (W - pb.w)/2)) < 30)) fails.push('room column not centered beside a left panel: ' + JSON.stringify(ab));

// side toggle
await p.evaluate(()=>document.querySelector('.sv-head .panelctl').click());
await new Promise(r=>setTimeout(r,700));
pb = await panelBox(); ab = await appBox();
log('after side toggle', pb, ab, await p.evaluate(()=>JSON.parse(localStorage.getItem('ghurfa.state.v1')).panel));
if (!(pb.x + pb.w > W - 4)) fails.push('panel did not move to the right edge');
if (!(Math.abs((ab.x + ab.w/2) - (W - pb.w)/2) < 30)) fails.push('room column not centered beside a right panel: ' + JSON.stringify(ab));

// hide
await p.evaluate(()=>document.querySelectorAll('.sv-head .panelctl')[1].click());
await new Promise(r=>setTimeout(r,700));
const hidden = await p.evaluate(()=>({screen: !!document.querySelector('.panelview.in'), tab: !!document.querySelector('.panelTab'), side: document.querySelector('.panelTab')?.className}));
log('hidden', hidden);
if (hidden.screen) fails.push('panel still open after hide');
if (!hidden.tab) fails.push('no reopen tab after hiding the panel');
if (!String(hidden.side).includes('side-right')) fails.push('reopen tab did not stay on his chosen side');
const ab2 = await appBox();
if (Math.abs((ab2.x + ab2.w/2) - W/2) > 30) fails.push('room column did not go back to center when the panel is hidden: ' + JSON.stringify(ab2));

// bring it back
await p.evaluate(()=>document.querySelector('.panelTab').click());
await new Promise(r=>setTimeout(r,700));
pb = await panelBox();
log('reopened', pb, await p.evaluate(()=>JSON.parse(localStorage.getItem('ghurfa.state.v1')).panel));
if (!(pb && pb.x + pb.w > W - 4)) fails.push('panel did not come back on the side he picked');

// persists across reload
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,900));
const cls = await p.evaluate(()=>document.body.className);
log('body after reload', cls);
if (!cls.includes('panel-side-right')) fails.push('side choice did not survive a reload');
await p.evaluate(()=>document.querySelector('#btnMembers').click());
await new Promise(r=>setTimeout(r,700));
pb = await panelBox();
if (!(pb && pb.x + pb.w > W - 4)) fails.push('panel opened on the wrong side after reload');

// phone: the panel flies out over the chat, chat still visible beside it, drag resizes and is remembered
await p.setViewport({ width:400, height:880, deviceScaleFactor:1 });
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>document.querySelector('#btnMembers').click());
await new Promise(r=>setTimeout(r,700));
const ph = await p.evaluate(()=>{ const pv=document.querySelector('.panelview'); const b=pv.getBoundingClientRect();
  return {x:Math.round(b.x), w:Math.round(b.width), vw:window.innerWidth, grip:!!document.querySelector('.pgrip'), chat:!!document.querySelector('.messages')}; });
log('phone', ph);
if (!ph.chat) fails.push('chat disappeared when the panel opened on phone');
if (ph.x < 8) fails.push('phone panel is flush to the edge, chat not visible beside it: ' + JSON.stringify(ph));
if (ph.w >= ph.vw) fails.push('phone panel covers the whole screen');
if (!ph.grip) fails.push('no grab handle on phone');
const wBefore = ph.w;
await p.evaluate(()=>{ const g=document.querySelector('.pgrip'); const r=g.getBoundingClientRect();
  const cx=r.x+r.width/2, cy=r.y+200;
  g.dispatchEvent(new PointerEvent('pointerdown',{clientX:cx,clientY:cy,bubbles:true}));
  window.dispatchEvent(new PointerEvent('pointermove',{clientX:cx+60,clientY:cy,bubbles:true}));
  window.dispatchEvent(new PointerEvent('pointerup',{clientX:cx+60,clientY:cy,bubbles:true}));
});
await new Promise(r=>setTimeout(r,400));
const wAfter = await p.evaluate(()=>Math.round(document.querySelector('.panelview').getBoundingClientRect().width));
log('drag', {wBefore, wAfter, saved: await p.evaluate(()=>JSON.parse(localStorage.getItem('ghurfa.state.v1')).panel.w)});
if (wAfter === wBefore) fails.push('dragging the grab handle did not change the width');
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>document.querySelector('#btnMembers').click());
await new Promise(r=>setTimeout(r,700));
const wReload = await p.evaluate(()=>Math.round(document.querySelector('.panelview').getBoundingClientRect().width));
log('after reload', wReload);
if (Math.abs(wReload - wAfter) > 2) fails.push('dragged width was not remembered: ' + wReload + ' vs ' + wAfter);

// portrait tablet: same flyout panel, still not a full screen
await p.setViewport({ width:820, height:1180, deviceScaleFactor:1 });
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>document.querySelector('#btnMembers').click());
await new Promise(r=>setTimeout(r,600));
const portrait = await p.evaluate(()=>{ const pv=document.querySelector('.panelview'); const b=pv?pv.getBoundingClientRect():null;
  return {ctl: document.querySelectorAll('.panelctl').length, tab: !!document.querySelector('.panelTab'), screen: !!document.querySelector('.panelview.in'),
          x: b?Math.round(b.x):null, w: b?Math.round(b.width):null, vw: window.innerWidth}; });
log('portrait', portrait);
if (portrait.ctl === 0) fails.push('panel controls missing in portrait');
if (!portrait.screen) fails.push('panel did not open in portrait');
if (portrait.w >= portrait.vw) fails.push('panel covers the whole screen in portrait tablet');

log('errors', errs);
console.log(fails.length ? 'FAIL: ' + fails.join(' | ') : 'PASS: panel hides, comes back, moves side and the room re-centers either way');
process.exit(fails.length ? 1 : 0);
