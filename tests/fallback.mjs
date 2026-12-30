import puppeteer from 'puppeteer-core';
const BASE='http://127.0.0.1:8123/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push('pageerror: '+e.message));
await p.setViewport({width:420,height:900,deviceScaleFactor:2});
const pre={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const sse=(t)=>`data: ${JSON.stringify({choices:[{delta:{content:t}}]})}\n\ndata: [DONE]\n\n`;
const gem=(t)=>`data: ${JSON.stringify({candidates:[{content:{parts:[{text:t}]}}]})}\n\n`;
let or429 = 0;
await p.setRequestInterception(true);
p.on('request', async (req)=>{
  const u=req.url();
  if(req.method()==='OPTIONS') return req.respond({status:204,headers:pre,body:''});
  if(u.includes('generativelanguage.googleapis.com')){
    if(u.includes('/models?')) return req.respond({status:200,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({models:[{name:'models/gemini-9-flash',displayName:'Gemini 9 Flash',supportedGenerationMethods:['generateContent']}]})});
    if(u.includes('gemini-9-flash')) return req.respond({status:200,headers:{...pre,'Content-Type':'text/event-stream'},body:gem('أنا جيميناي على الموديل الجديد.')});
    return req.respond({status:404,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({error:{message:'models/x is not found for API version v1beta'}})});
  }
  if(u.includes('api.groq.com')){
    if(u.includes('/models')) return req.respond({status:200,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({data:[{id:'llama-9-versatile'},{id:'whisper-large-v3'}]})});
    if(req.postData()?.includes('llama-9-versatile')) return req.respond({status:200,headers:{...pre,'Content-Type':'text/event-stream'},body:sse('أنا لاما على موديل جديد.')});
    return req.respond({status:404,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({error:{message:'The model does not exist'}})});
  }
  if(u.includes('openrouter.ai')){
    if(u.includes('/models')) return req.respond({status:200,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({data:[{id:'test/free-a:free',name:'Free A'},{id:'test/free-b:free',name:'Free B'}]})});
    or429 += 1;
    if(or429 === 1) return req.respond({status:429,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({error:{message:'rate limited'}})});
    return req.respond({status:200,headers:{...pre,'Content-Type':'text/event-stream'},body:sse('أنا الموديل المجاني التاني.')});
  }
  req.continue();
});
await p.goto(BASE,{waitUntil:'networkidle2'});
await p.evaluate(()=>localStorage.clear());
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,900));
// save keys for three providers via state, then reload (simulates his pasting them)
await p.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys={gemini:'AIzaGOOD',groq:'gsk_GOOD',openrouter:'sk-or-GOOD',anthropic:''};
  s.messages=[];
  localStorage.setItem('ghurfa.state.v1',JSON.stringify(s));
});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,800));
await p.type('#input','يلا نبدأ');
await p.click('#btnSend');
await new Promise(r=>setTimeout(r,9000));
const out = await p.evaluate(()=>({
  subs:[...document.querySelectorAll('.modelsub')].map(x=>x.textContent.trim()),
  msgs:[...document.querySelectorAll('.msg')].map(x=>({n:x.querySelector('.name')?.textContent,t:x.querySelector('.text')?.textContent.slice(0,80)})),
  notices:[...document.querySelectorAll('.notice')].map(x=>x.textContent.replace(/\s+/g,' ').slice(0,90)),
  models: JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.map(m=>[m.name,m.model])
}));
console.log(JSON.stringify(out,null,1));
console.log('errors',JSON.stringify(errs));
await p.screenshot({path:'/tmp/f-room.png'});
await b.close();
