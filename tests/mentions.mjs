import puppeteer from 'puppeteer-core';
const BASE='http://127.0.0.1:8123/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.setViewport({width:420,height:900,deviceScaleFactor:2});
const pre={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const sse=(t)=>`data: ${JSON.stringify({choices:[{delta:{content:t}}]})}\n\ndata: [DONE]\n\n`;
await p.setRequestInterception(true);
p.on('request',(req)=>{
  const u=req.url();
  if(req.method()==='OPTIONS') return req.respond({status:204,headers:pre,body:''});
  if(u.includes('generativelanguage.googleapis.com')){
    if(u.includes('/models?')) return req.respond({status:200,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({models:[{name:'models/gemini-2.5-flash',displayName:'Gemini 2.5 Flash',supportedGenerationMethods:['generateContent']}]})});
    return req.respond({status:200,headers:{...pre,'Content-Type':'text/event-stream'},body:`data: ${JSON.stringify({candidates:[{content:{parts:[{text:'رد جيميناي'}]}}]})}\n\n`});
  }
  if(u.includes('api.groq.com')){
    if(u.includes('/models')) return req.respond({status:200,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({data:[{id:'llama-3.3-70b-versatile'}]})});
    return req.respond({status:200,headers:{...pre,'Content-Type':'text/event-stream'},body:sse('رد لاما')});
  }
  if(u.includes('openrouter.ai')){
    if(u.includes('/models')) return req.respond({status:200,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({data:[{id:'deepseek/deepseek-v4.1-flash:free',name:'DeepSeek V4.1 Flash'}]})});
    return req.respond({status:200,headers:{...pre,'Content-Type':'text/event-stream'},body:sse('رد ديب سيك')});
  }
  req.continue();
});
await p.goto(BASE,{waitUntil:'networkidle2'});
await p.evaluate(()=>localStorage.clear());
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys={gemini:'AIzaG',groq:'gsk_G',openrouter:'sk-or-G',anthropic:''};
  s.messages=[];
  localStorage.setItem('ghurfa.state.v1',JSON.stringify(s));
});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,900));
// type @ to open picker
await p.click('#input');
await p.type('#input','@');
await new Promise(r=>setTimeout(r,500));
const popOpen = await p.evaluate(()=>!!document.querySelector('.mention-pop'));
const rows = await p.$$('.mention-row');
console.log('picker open:', popOpen, 'rows:', rows.length);
// pick جيميناي and ديب سيك (جيما)
const names = await p.evaluate(()=>[...document.querySelectorAll('.mention-row .nm')].map(x=>x.textContent.trim()));
console.log('names:', JSON.stringify(names));
await p.screenshot({path:'/tmp/mt-picker.png'});
await p.evaluate(()=>document.querySelectorAll('.mention-pick')[0].click());
await new Promise(r=>setTimeout(r,400));
await p.evaluate(()=>document.querySelectorAll('.mention-pick')[2].click());
await new Promise(r=>setTimeout(r,400));
await p.screenshot({path:'/tmp/mt-picker2.png'});
const chips = await p.evaluate(()=>[...document.querySelectorAll('#targetRow .tchip')].map(x=>x.textContent.trim()));
console.log('chips:', JSON.stringify(chips));
await p.evaluate(()=>{const b=document.querySelector('.mention-pop .btn'); if(b) b.click();});
await new Promise(r=>setTimeout(r,300));
await p.type('#input','جاوبوا انتوا الاتنين بس');
await p.click('#btnSend');
await new Promise(r=>setTimeout(r,7000));
const out = await p.evaluate(()=>({
  msgs:[...document.querySelectorAll('.msg')].map(x=>({n:x.querySelector('.name')?.textContent, sub:x.querySelector('.modelsub')?.textContent, t:x.querySelector('.text')?.textContent.slice(0,40)}))
}));
console.log(JSON.stringify(out,null,1));
console.log('errors', JSON.stringify(errs));
await p.screenshot({path:'/tmp/mt-room.png'});
await b.close();
