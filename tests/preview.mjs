import puppeteer from 'puppeteer-core';
const BASE='http://127.0.0.1:8123/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push('pageerror: '+e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
await p.setViewport({width:400,height:860,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.goto(BASE,{waitUntil:'networkidle2'});
await p.evaluate(()=>localStorage.clear());
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,500));
await p.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys.gemini='AIzaX';
  const g=s.members[0];
  s.messages.push({id:'m1',ts:Date.now()-60000,role:'user',text:'اعمل لي كارت بسيط بالكود',status:'done'});
  s.messages.push({id:'m2',ts:Date.now()-30000,role:'member',memberId:g.id,name:g.name,status:'done',
    text:'تمام، ده كارت بسيط:\n```html\n<div class="card"><h2>أهلاً</h2><p>كارت تجريبي</p></div>\n```\n```css\nbody{font-family:system-ui;background:#0b0c0e;color:#eee;display:grid;place-items:center;height:100vh;margin:0}\n.card{padding:24px 32px;border:1px solid #2a2f37;border-radius:16px;background:#14171c;text-align:center}\n```'});
  localStorage.setItem('ghurfa.state.v1',JSON.stringify(s));
});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,600));
await p.screenshot({path:'/tmp/p-chat.png'});
// preview
await p.click('#btnPreview');
await new Promise(r=>setTimeout(r,800));
await p.screenshot({path:'/tmp/p-preview.png'});
const frameText = await p.evaluate(()=>{const f=document.querySelector('.preview-frame');return f? f.getAttribute('srcdoc')?.slice(0,80):null;});
await p.click('#sheetClose'); await new Promise(r=>setTimeout(r,400));
// members -> edit -> permissions
await p.click('#btnMembers'); await new Promise(r=>setTimeout(r,500));
await p.screenshot({path:'/tmp/p-members.png'});
const edits=await p.$$('.member-row .icon-btn'); if(edits[0]) await edits[0].click();
await new Promise(r=>setTimeout(r,600));
await p.screenshot({path:'/tmp/p-perms.png'});
const hasPerms = await p.evaluate(()=>document.body.innerText.includes('الصلاحيات'));
const hasOperator = await p.evaluate(()=>document.body.innerText.includes('اكتب رد باسمه'));
console.log(JSON.stringify({errs,frameText,hasPerms,hasOperator}));
await b.close();
