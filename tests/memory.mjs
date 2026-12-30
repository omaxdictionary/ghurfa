import puppeteer from 'puppeteer-core';
const BASE='http://127.0.0.1:8123/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.setViewport({width:400,height:900,deviceScaleFactor:2});
const pre={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const sse=(t)=>`data: ${JSON.stringify({choices:[{delta:{content:t}}]})}\n\ndata: [DONE]\n\n`;
let sys='';
await p.setRequestInterception(true);
p.on('request',(req)=>{
  const u=req.url();
  if(req.method()==='OPTIONS') return req.respond({status:204,headers:pre,body:''});
  if(u.includes('api.groq.com')){
    if(u.includes('/models')) return req.respond({status:200,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({data:[{id:'llama-3.3-70b-versatile'}]})});
    try { const body=JSON.parse(req.postData()); sys=body.messages?.[0]?.content||''; } catch {}
    return req.respond({status:200,headers:{...pre,'Content-Type':'text/event-stream'},body:sse('تمام، فاكر.')});
  }
  req.continue();
});
await p.goto(BASE+'?m='+Date.now(),{waitUntil:'networkidle2'});
await p.evaluate(async()=>{for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear();});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,800));
await p.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys={gemini:'',groq:'gsk_G',openrouter:'',anthropic:''};
  s.models={groq:[{id:'llama-3.3-70b-versatile',label:'Llama 3.3 70B'}]};
  s.members=s.members.filter(m=>m.provider==='groq');
  s.members[0].model='llama-3.3-70b-versatile';
  const t=Date.now();
  s.messages=[{id:'a',ts:t-500000,role:'user',text:'اسم المشروع «الغرفة» وميزانيته 2000 جنيه',status:'done'}];
  s.messages.push({id:'b',ts:t-400000,role:'member',memberId:s.members[0].id,name:s.members[0].name,status:'done',model:'llama-3.3-70b-versatile',text:'تمام، سجلت الاسم والميزانية.'});
  for(let i=0;i<14;i++) s.messages.push({id:'x'+i,ts:t-300000+i*1000,role:'user',text:'رسالة رقم '+i,status:'done'});
  localStorage.setItem('ghurfa.state.v1',JSON.stringify(s));
});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,900));
await p.type('#input','فاكر اسم المشروع؟');
await p.click('#btnSend');
await new Promise(r=>setTimeout(r,6000));
await p.type('#input','طيب قولي الميزانية كام');
await p.click('#btnSend');
await new Promise(r=>setTimeout(r,5000));
const mem=await p.evaluate(()=>JSON.parse(localStorage.getItem('ghurfa.state.v1')).memory);
console.log('hasDigest:', !!Object.values(mem)[0]?.digest, '| chars:', Object.values(mem)[0]?.digest?.length);
console.log('systemHasDigest:', sys.includes('حاجات فاتت في الغرفة'), '| digestInSys:', sys.includes('2000'), '| mentions project:', sys.includes('الغرفة'));
console.log('systemLength:', sys.length);
console.log('errors', JSON.stringify(errs));
await b.close();
