import puppeteer from 'puppeteer-core';
const BASE='http://127.0.0.1:8123/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.setViewport({width:400,height:900,deviceScaleFactor:2,isMobile:true,hasTouch:true});
const pre={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const sse=(t)=>`data: ${JSON.stringify({choices:[{delta:{content:t}}]})}\n\ndata: [DONE]\n\n`;
const used=[];
await p.setRequestInterception(true);
p.on('request',(req)=>{
  const u=req.url();
  if(req.method()==='OPTIONS') return req.respond({status:204,headers:pre,body:''});
  if(u.includes('openrouter.ai')){
    if(u.includes('/models')) return req.respond({status:200,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({data:[{id:'deepseek/deepseek-v4.1-flash:free',name:'DeepSeek V4.1 Flash'}]})});
    const auth=req.headers()['authorization']||'';
    used.push(auth);
    if(auth.includes('keyA')) return req.respond({status:429,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({error:{message:'rate limited'}})});
    return req.respond({status:200,headers:{...pre,'Content-Type':'text/event-stream'},body:sse('رديت بالمفتاح الاحتياطي.')});
  }
  req.continue();
});
await p.goto(BASE+'?t='+Date.now(),{waitUntil:'networkidle2'});
await p.evaluate(async()=>{for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear();});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,800));
await p.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys={gemini:'',groq:'',openrouter:'keyA',anthropic:''};
  s.spares={gemini:[],groq:[],openrouter:['keyB'],anthropic:[]};
  s.models={openrouter:[{id:'deepseek/deepseek-v4.1-flash:free',label:'DeepSeek V4.1 Flash'}]};
  s.members=s.members.filter(m=>m.provider==='openrouter');
  s.members[0].model='deepseek/deepseek-v4.1-flash:free';
  s.messages=[];
  localStorage.setItem('ghurfa.state.v1',JSON.stringify(s));
});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,900));
await p.type('#input','جرّب');
await p.click('#btnSend');
await new Promise(r=>setTimeout(r,6000));
const out=await p.evaluate(()=>({msgs:[...document.querySelectorAll('.msg')].map(x=>({n:x.querySelector('.name')?.textContent,t:x.querySelector('.text')?.textContent.slice(0,50)})),members:JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.length}));
console.log('rotation:',JSON.stringify(out),'auths:',JSON.stringify(used));
// duplicate guard
await p.click('#btnMembers'); await new Promise(r=>setTimeout(r,500));
await p.evaluate(()=>{const b=[...document.querySelectorAll('.btn')].find(x=>x.textContent.includes('إضافة عضو')); if(b) b.click();});
await new Promise(r=>setTimeout(r,700));
await p.evaluate(()=>{const b=[...document.querySelectorAll('.provider')].find(x=>x.textContent.includes('OpenRouter')); if(b) b.click();});
await new Promise(r=>setTimeout(r,2500));
await p.evaluate(()=>{const it=document.querySelector('.model-item'); if(it) it.click();});
await new Promise(r=>setTimeout(r,600));
const before=await p.evaluate(()=>JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.length);
await p.evaluate(()=>{const b=[...document.querySelectorAll('.btn')].find(x=>x.textContent.includes('ضيفه للغرفة')); if(b) b.click();});
await new Promise(r=>setTimeout(r,900));
const after=await p.evaluate(()=>({members:JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.length, toast:[...document.querySelectorAll('.toast')].map(t=>t.textContent)}));
console.log('duplicate guard:', JSON.stringify({before, after}));
console.log('errors',JSON.stringify(errs));
await b.close();
