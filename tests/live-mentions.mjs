import puppeteer from 'puppeteer-core';
const LIVE='https://ghurfa-50b35.web.app/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.setViewport({width:400,height:860,deviceScaleFactor:2,isMobile:true,hasTouch:true});
const pre={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const sse=(t)=>`data: ${JSON.stringify({choices:[{delta:{content:t}}]})}\n\ndata: [DONE]\n\n`;
await p.setRequestInterception(true);
p.on('request',(req)=>{
  const u=req.url();
  if(req.method()==='OPTIONS') return req.respond({status:204,headers:pre,body:''});
  if(u.includes('generativelanguage.googleapis.com')){
    if(u.includes('/models?')) return req.respond({status:200,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({models:[{name:'models/gemini-3-pro-preview',displayName:'Gemini 3 Pro Preview',supportedGenerationMethods:['generateContent']}]})});
    return req.respond({status:200,headers:{...pre,'Content-Type':'text/event-stream'},body:`data: ${JSON.stringify({candidates:[{content:{parts:[{text:'خلاص، الفكرة واضحة عندي.'}]}}]})}\n\n`});
  }
  if(u.includes('api.groq.com')){
    if(u.includes('/models')) return req.respond({status:200,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({data:[{id:'openai/gpt-oss-120b'}]})});
    return req.respond({status:200,headers:{...pre,'Content-Type':'text/event-stream'},body:sse('أنا مع الفكرة.')});
  }
  if(u.includes('openrouter.ai')){
    if(u.includes('/models')) return req.respond({status:200,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({data:[{id:'deepseek/deepseek-v4.1-flash:free',name:'DeepSeek V4.1 Flash'}]})});
    return req.respond({status:200,headers:{...pre,'Content-Type':'text/event-stream'},body:sse('أنا كمان.')});
  }
  req.continue();
});
await p.goto(LIVE,{waitUntil:'networkidle2'});
await p.evaluate(()=>localStorage.clear());
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,1200));
await p.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys={gemini:'AIzaG',groq:'gsk_G',openrouter:'sk-or-G',anthropic:''};
  s.messages.push({id:'u1',ts:Date.now()-60000,role:'user',text:'يلا نبدأ الشغل',status:'done'});
  s.messages.push({id:'u2',ts:Date.now()-30000,role:'member',memberId:s.members[0].id,name:s.members[0].name,status:'done',model:'gemini-3-pro-preview',text:'تمام، أنا جاهز.'});
  localStorage.setItem('ghurfa.state.v1',JSON.stringify(s));
});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,1000));
await p.click('#input');
await p.type('#input','@');
await new Promise(r=>setTimeout(r,700));
await p.screenshot({path:'/tmp/live-picker.png'});
// pick لاما only (index 1)
await p.evaluate(()=>document.querySelectorAll('.mention-pick')[1].click());
await new Promise(r=>setTimeout(r,400));
await p.evaluate(()=>{const b=document.querySelector('.mention-pop .btn'); if(b) b.click();});
await new Promise(r=>setTimeout(r,300));
await p.type('#input','انت بس اللي ترد');
await p.click('#btnSend');
await new Promise(r=>setTimeout(r,6000));
const out=await p.evaluate(()=>({msgs:[...document.querySelectorAll('.msg')].map(x=>({n:x.querySelector('.name')?.textContent,sub:x.querySelector('.modelsub')?.textContent,t:x.querySelector('.text')?.textContent.slice(0,50)}))}));
console.log(JSON.stringify(out,null,1));
await p.screenshot({path:'/tmp/live-onereply.png'});
console.log('errors',JSON.stringify(errs));
await b.close();
