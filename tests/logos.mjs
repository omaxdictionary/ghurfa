import puppeteer from 'puppeteer-core';
const BASE=process.env.BASE||'http://127.0.0.1:8123/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.setViewport({width:400,height:860,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.goto(BASE+'?n='+Date.now(),{waitUntil:'networkidle2'});
await p.evaluate(async()=>{const rs=await navigator.serviceWorker.getRegistrations(); for(const r of rs) await r.unregister(); const ks=await caches.keys(); for(const k of ks) await caches.delete(k);});
await p.evaluate(()=>localStorage.clear());
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  const [g,gr,or,mod]=s.members;
  g.model='gemini-3-pro-preview'; gr.model='openai/gpt-oss-120b'; or.model='deepseek/deepseek-v4.1-flash:free'; mod.model='claude-sonnet-5-6';
  s.keys={gemini:'x',groq:'x',openrouter:'x',anthropic:'x'};
  const t=Date.now();
  s.messages=[
    {id:'a',ts:t-300000,role:'user',text:'مين أحسن واحد فيكم؟',status:'done'},
    {id:'b',ts:t-240000,role:'member',memberId:g.id,name:g.name,status:'done',model:'gemini-3-pro-preview',text:'أنا بشوف الصورة الكبيرة.'},
    {id:'c',ts:t-180000,role:'member',memberId:gr.id,name:gr.name,status:'done',model:'openai/gpt-oss-120b',text:'وأنا أسرع واحد في الرد.'},
    {id:'d',ts:t-120000,role:'member',memberId:or.id,name:or.name,status:'done',model:'deepseek/deepseek-v4.1-flash:free',text:'أنا الأرخص، ومجاني كمان.'},
    {id:'e',ts:t-60000,role:'member',memberId:mod.id,name:mod.name,status:'done',model:'claude-sonnet-5-6',text:'وأنا المشرف، هخليكم منظمين.'}
  ];
  localStorage.setItem('ghurfa.state.v1',JSON.stringify(s));
});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,1200));
await p.screenshot({path:'/tmp/lg-dark.png'});
const marks = await p.evaluate(()=>[...document.querySelectorAll('.msg .av')].map(a=>({cls:a.className, svg:!!a.querySelector('svg'), w:a.querySelector('svg')?.getBoundingClientRect().width|0, box:a.getBoundingClientRect().width|0})));
console.log('marks', JSON.stringify(marks));
await p.click('#input'); await p.type('#input','@'); await new Promise(r=>setTimeout(r,600));
await p.screenshot({path:'/tmp/lg-picker-dark.png'});
await p.evaluate(()=>{document.querySelector('.mention-pop')?.remove(); const s=JSON.parse(localStorage.getItem('ghurfa.state.v1')); s.theme='light'; localStorage.setItem('ghurfa.state.v1',JSON.stringify(s)); location.reload();});
await new Promise(r=>setTimeout(r,1600));
await p.screenshot({path:'/tmp/lg-light.png'});
await p.click('#input'); await p.type('#input','@'); await new Promise(r=>setTimeout(r,600));
await p.screenshot({path:'/tmp/lg-picker-light.png'});
console.log('errors', JSON.stringify(errs));
await b.close();
