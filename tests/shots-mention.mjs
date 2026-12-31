import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out='/workspace/shots/out/';
for (const theme of ['dark','light']) for (const [tag,w,h] of [['phone',400,880],['tabl',1180,820]]) {
  await p.setViewport({ width:w, height:h, deviceScaleFactor:2, isMobile:tag==='phone', hasTouch:tag==='phone' });
  await p.goto('http://127.0.0.1:8232/?z='+Date.now(), { waitUntil:'networkidle2' });
  await p.evaluate(async()=>{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
  await p.reload({waitUntil:'networkidle2'});
  await p.evaluate((theme)=>{ const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
    s.theme=theme; s.keys={gemini:'AIzaFAKE'};
    s.members=['Gemini 2.5 Flash','Gemini 2.5 Pro','Claude Haiku 4.5','Llama 3.3 70B','Qwen 3 32B','GLM 4.6','DeepSeek V3','GPT-OSS 120B'].map((n,i)=>({id:'m'+i,name:n,provider:['gemini','gemini','anthropic','groq','groq','openrouter','openrouter','groq'][i],model:['gemini-2.5-flash','gemini-2.5-pro','claude-haiku-4-5','llama-3.3-70b-versatile','qwen/qwen3-32b','z-ai/glm-4.6','deepseek/deepseek-chat','openai/gpt-oss-120b'][i],family:'other',color:'#5B8DEF',perm:{autoReply:true,replyToMembers:true}}));
    s.messages=[{id:'u1',ts:Date.now()-120000,role:'user',text:'يا جماعة، نشوف هنعمل إيه في الشغل النهاردة؟',status:'done'},
      {id:'a1',ts:Date.now()-90000,role:'member',memberId:'m0',name:'Gemini 2.5 Flash',model:'gemini-2.5-flash',text:'أنا شايف نبدأ بالحاجات اللي ليها ديدلاين، وبعدها نفتح الباقي.',status:'done'},
      {id:'a2',ts:Date.now()-60000,role:'member',memberId:'m3',name:'Llama 3.3 70B',model:'llama-3.3-70b-versatile',text:'معاك. أنا هبدأ بالمراجعة وأرجعلكم بالملاحظات.',status:'done'}];
    localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); }, theme);
  await p.reload({waitUntil:'networkidle2'}); await sleep(900);
  await p.focus('#input'); await p.keyboard.type('@'); await sleep(450);
  await p.screenshot({ path: out+`D1-mention-${tag}-${theme}.png` });
  // the resting line, outside the transcript
  if (theme==='dark') {
    await p.evaluate(()=>{ const i=document.querySelector('#input'); i.value=''; i.dispatchEvent(new Event('input',{bubbles:true})); });
    await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('ghurfa.state.v1')); const now=Date.now();
      s.limits={'gemini:gemini-2.5-flash':{blocked:{at:now,status:429,kind:'quota',until:now+6*3600000,msg:'quota exceeded'}},
                'gemini:gemini-2.5-pro':{blocked:{at:now,status:404,kind:'model',until:0,msg:'not found'}}};
      localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); });
    await p.reload({waitUntil:'networkidle2'}); await sleep(800);
    await p.evaluate(()=>{ const i=document.querySelector('#input'); i.value='كملوا'; i.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('#btnSend').click(); });
    await sleep(1600);
    await p.screenshot({ path: out+`D2-resting-${tag}-dark.png` });
  }
}
console.log('shots done');
await b.close();
