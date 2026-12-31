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
const panelBox = () => p.evaluate(()=>{ const s=document.querySelector('.screenview'); if(!s) return null; const b=s.getBoundingClientRect(); return {x:Math.round(b.x), w:Math.round(b.width)}; });
const appBox = () => p.evaluate(()=>{ const b=document.querySelector('.app').getBoundingClientRect(); return {x:Math.round(b.x), w:Math.round(b.width)}; });
await p.evaluate(()=>document.querySelector('#btnMembers').click());
await new Promise(r=>setTimeout(r,700));
let pb = await panelBox(); let ab = await appBox();
log('open default', pb, ab);
if (!(pb.x + pb.w > W - 4)) fails.push('panel did not open on the right by default');
if (!(Math.abs((ab.x + ab.w/2) - (W - pb.w)/2) < 30)) fails.push('room column not centered in the space left of a right panel: ' + JSON.stringify(ab));

// side toggle
await p.evaluate(()=>document.querySelector('.sv-head .panelctl').click());
await new Promise(r=>setTimeout(r,700));
pb = await panelBox(); ab = await appBox();
log('after side toggle', pb, ab, await p.evaluate(()=>JSON.parse(localStorage.getItem('ghurfa.state.v1')).panel));
if (!(pb.x === 0)) fails.push('panel did not move to the left edge');
if (!(Math.abs((ab.x + ab.w/2) - (pb.w + (W - pb.w)/2)) < 30)) fails.push('room column not centered right of a left panel: ' + JSON.stringify(ab));

// hide
await p.evaluate(()=>document.querySelectorAll('.sv-head .panelctl')[1].click());
await new Promise(r=>setTimeout(r,700));
const hidden = await p.evaluate(()=>({screen: !!document.querySelector('.screenview.in'), tab: !!document.querySelector('.panelTab'), side: document.querySelector('.panelTab')?.className}));
log('hidden', hidden);
if (hidden.screen) fails.push('panel still open after hide');
if (!hidden.tab) fails.push('no reopen tab after hiding the panel');
if (!String(hidden.side).includes('side-left')) fails.push('reopen tab did not stay on his chosen side');
const ab2 = await appBox();
if (Math.abs((ab2.x + ab2.w/2) - W/2) > 30) fails.push('room column did not go back to center when the panel is hidden: ' + JSON.stringify(ab2));

// bring it back
await p.evaluate(()=>document.querySelector('.panelTab').click());
await new Promise(r=>setTimeout(r,700));
pb = await panelBox();
log('reopened', pb, await p.evaluate(()=>JSON.parse(localStorage.getItem('ghurfa.state.v1')).panel));
if (!(pb && pb.x === 0)) fails.push('panel did not come back on the side he picked');

// persists across reload
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,900));
const cls = await p.evaluate(()=>document.body.className);
log('body after reload', cls);
if (!cls.includes('panel-side-left')) fails.push('side choice did not survive a reload');
await p.evaluate(()=>document.querySelector('#btnMembers').click());
await new Promise(r=>setTimeout(r,700));
pb = await panelBox();
if (!(pb && pb.x === 0)) fails.push('panel opened on the wrong side after reload');

// portrait: no panel controls, no tab
await p.setViewport({ width:820, height:1180, deviceScaleFactor:1 });
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>document.querySelector('#btnMembers').click());
await new Promise(r=>setTimeout(r,600));
const portrait = await p.evaluate(()=>({ctl: document.querySelectorAll('.panelctl').length, tab: !!document.querySelector('.panelTab'), screen: !!document.querySelector('.screenview.in')}));
log('portrait', portrait);
if (portrait.ctl !== 0) fails.push('panel controls showed in portrait');
if (!portrait.screen) fails.push('members screen did not open in portrait');

log('errors', errs);
console.log(fails.length ? 'FAIL: ' + fails.join(' | ') : 'PASS: panel hides, comes back, moves side and the room re-centers either way');
process.exit(fails.length ? 1 : 0);
