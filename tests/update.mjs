// an update must keep everything the device already has: members, keys, messages, memory
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.setViewport({ width:400, height:880, deviceScaleFactor:1, isMobile:true, hasTouch:true });
const url='http://127.0.0.1:8231/';
fs.writeFileSync('/tmp/update-root.txt','/tmp/oldbuild');
await p.goto(url,{waitUntil:'networkidle2'});
await p.evaluate(async()=>{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,600));
// seed a full room on the OLD build, the way his device is now
const seeded = await p.evaluate(()=>{
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  const provs=['gemini','groq','openrouter','anthropic'];
  const models={gemini:'gemini-2.5-flash',groq:'llama-3.3-70b-versatile',openrouter:'google/gemma-4-31b-it:free',anthropic:'claude-sonnet-5-6'};
  s.keys={gemini:'AIzaSEEDED1',groq:'gsk_seeded2',openrouter:'sk-or-seeded3',anthropic:''};
  s.verified={gemini:true,groq:true,openrouter:true,anthropic:false};
  s.members=[]; for(let i=0;i<88;i++){const pr=provs[i%4]; s.members.push({id:'m'+i,name:'عضو '+(i+1),provider:pr,model:models[pr],family:pr==='anthropic'?'claude':pr,color:'#5B8DEF',muted:false,perm:{autoReply:true,replyToMembers:true}});}
  s.messages=[]; for(let i=0;i<40;i++) s.messages.push({id:'u'+i,ts:Date.now()-((40-i)*60000),role:i%5===0?'member':'user',memberId:i%5===0?'m'+i:null,name:i%5===0?'عضو '+(i+1):null,text:'رسالة رقم '+(i+1),status:'done'});
  s.memory={m1:['بيحب القهوة']}; s.owner={name:'عمر'};
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
  return {members:s.members.length,messages:s.messages.length,keys:Object.keys(s.keys).filter(k=>s.keys[k]).length};
});
await p.reload({waitUntil:'networkidle2'}); await new Promise(r=>setTimeout(r,900));
const before = await p.evaluate(()=>({head:document.querySelector('#membersCount')?.textContent||document.body.innerText.match(/\d+/)?.[0],raw:JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.length}));
// now the update: same origin, same port, new build
fs.writeFileSync('/tmp/update-root.txt','/workspace/ghurfa-deploy');
await p.reload({waitUntil:'networkidle2'}); await new Promise(r=>setTimeout(r,1200));
const after = await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  return {members:s.members.length,messages:s.messages.length,keys:Object.keys(s.keys||{}).filter(k=>s.keys[k]).length,verified:s.verified,memory:s.memory,owner:s.owner,
    sw:!!navigator.serviceWorker.controller, head:document.body.innerText.slice(0,120)};});
const ui = await p.evaluate(()=>({memberNodes:document.querySelectorAll('.mcard,.member,.mrow').length}));
console.log('SEEDED', JSON.stringify(seeded));
console.log('BEFORE', JSON.stringify(before));
console.log('AFTER ', JSON.stringify(after));
console.log('UI    ', JSON.stringify(ui));
console.log('ERRS  ', JSON.stringify(errs));
const kept = await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  const ids=new Set(s.members.map(m=>m.id)); let missing=0;
  for(let i=0;i<88;i++) if(!ids.has('m'+i)) missing++;
  return {missing, total:s.members.length};});
console.log('KEPT  ', JSON.stringify(kept));
const ok = kept.missing===0 && after.messages===40 && after.keys===3 && JSON.stringify(after.memory)===JSON.stringify({m1:['بيحب القهوة']}) && after.owner.name==='عمر';
console.log(ok?'PASS: the update keeps members, keys, messages and memory':'FAIL: something was lost');
await b.close();
