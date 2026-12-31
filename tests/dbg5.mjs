import puppeteer from 'puppeteer-core';
const BASE='http://127.0.0.1:8123/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
await p.setViewport({width:400,height:900,deviceScaleFactor:2});
const LONG='الميزانية 2000 جنيه ومنها 700 للطباعة';
await p.evaluateOnNewDocument((LONG)=>{
  const rf=window.fetch;
  window.fetch=async(url,opts)=>{
    const u=String(url);
    if(!u.includes('generativelanguage')) return rf(url,opts);
    if(u.includes('/models?')) return new Response(JSON.stringify({models:[{name:'models/gemini-2.5-flash',displayName:'G',supportedGenerationMethods:['generateContent']}]}),{status:200,headers:{'Content-Type':'application/json'}});
    const enc=new TextEncoder();
    const stream=new ReadableStream({async start(c){await new Promise(r=>setTimeout(r,300));c.enqueue(enc.encode(`data: ${JSON.stringify({candidates:[{content:{parts:[{text:LONG}]}}]})}\n\n`));c.close();}});
    return new Response(stream,{status:200,headers:{'Content-Type':'text/event-stream'}});
  };
},LONG);
await p.goto(BASE+'?z='+Date.now(),{waitUntil:'networkidle2'});
await p.evaluate(async()=>{for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister();for(const k of await caches.keys())await caches.delete(k);localStorage.clear();});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,500));
await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));s.keys={gemini:'AIzaF',groq:'',openrouter:'',anthropic:''};s.members=[{id:'mT',name:'جيميناي',provider:'gemini',model:'gemini-2.5-flash',color:'#5B8DEF',role:'member',muted:false,perm:{autoReply:true}}];s.messages=[];localStorage.setItem('ghurfa.state.v1',JSON.stringify(s));});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,600));
await p.type('#input','جرب');
await p.click('#btnSend');
await new Promise(r=>setTimeout(r,4000));
const out=await p.evaluate(()=>({
  stored: JSON.parse(localStorage.getItem('ghurfa.state.v1')).messages.map(m=>m.text),
  dom: document.querySelector('.msg:not(.me) .text')?.textContent,
  words: [...document.querySelectorAll('.msg:not(.me) .wd')].map(w=>w.textContent)
}));
console.log(JSON.stringify(out,null,1));
await p.screenshot({path:'/tmp/dbg5.png'});
await b.close();
