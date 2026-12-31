import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
await p.evaluateOnNewDocument(()=>{ window.fetch = ()=>Promise.reject(new Error('offline in stills')); });
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out='/workspace/shots/out/';
const seed = (theme) => { const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.theme=theme;
  s.keys={gemini:'AIzaKEY',groq:'gsk_KEY',openrouter:'sk-or-KEY',tokenharbor:'thk_live_KEY',anthropic:'sk-ant-KEY'};
  s.spares={gemini:[],groq:[],openrouter:[],tokenharbor:['thk_live_SPARE'],anthropic:[]};
  s.models={};
  s.members=[
    {id:'m1',key:'deepseek-chat',name:'DeepSeek V4.1 Flash',provider:'openrouter',model:'deepseek/deepseek-chat',
     backers:[{provider:'openrouter',model:'deepseek/deepseek-chat'},{provider:'tokenharbor',model:'deepseek-v4.1-flash'}],
     family:'deepseek',color:'#7C8CF8',perm:{autoReply:true,replyToMembers:true}},
    {id:'m2',key:'gemini-2.5-flash',name:'Gemini 2.5 Flash',provider:'gemini',model:'gemini-2.5-flash',backers:[{provider:'gemini',model:'gemini-2.5-flash'}],family:'gemini',color:'#5B8DEF',perm:{autoReply:true,replyToMembers:true}},
    {id:'m3',key:'claude-haiku-4-5',name:'Claude Haiku 4.5',provider:'anthropic',model:'claude-haiku-4-5',backers:[{provider:'anthropic',model:'claude-haiku-4-5'}],family:'claude',color:'#D97757',perm:{autoReply:true,replyToMembers:true}},
    {id:'m4',key:'llama-3.3-70b-versatile',name:'Llama 3.3 70B',provider:'groq',model:'llama-3.3-70b-versatile',backers:[{provider:'groq',model:'llama-3.3-70b-versatile'}],family:'llama',color:'#F2765A',perm:{autoReply:true,replyToMembers:true}},
    {id:'m5',key:'qwen3-32b',name:'Qwen 3 32B',provider:'groq',model:'qwen/qwen3-32b',backers:[{provider:'groq',model:'qwen/qwen3-32b'}],family:'qwen',color:'#B98CF0',perm:{autoReply:true,replyToMembers:true}},
    {id:'m6',key:'glm-4.6',name:'GLM 4.6',provider:'tokenharbor',model:'z-ai/glm-4.6',backers:[{provider:'tokenharbor',model:'z-ai/glm-4.6'}],family:'glm',color:'#3FBFD0',perm:{autoReply:true,replyToMembers:true}}
  ];
  s.messages=[{id:'u1',ts:Date.now()-300000,role:'user',text:'يا جماعة، هنعمل إيه في الشغل النهاردة؟',status:'done'},
    {id:'a1',ts:Date.now()-240000,role:'member',memberId:'m1',name:'DeepSeek V4.1 Flash',model:'deepseek/deepseek-chat',text:'أنا شايف نبدأ بالحاجات اللي ليها ديدلاين، وبعدها نفتح الباقي.',status:'done'}];
  const now=Date.now();
  s.keyState={
    openrouter:{state:'ok',msg:'',at:now-120000,model:'deepseek/deepseek-chat',models:41},
    tokenharbor:{state:'unchecked',msg:'',at:0},
    anthropic:{state:'no_credit',msg:'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.',at:now-300000,models:9},
    gemini:{state:'ok',msg:'',at:now-90000,model:'gemini-2.5-flash',models:38},
    groq:{state:'quota',msg:'Rate limit reached for model `llama-3.3-70b-versatile` on requests per day (RPD): Limit 1000, Used 1000.',at:now-600000,models:19}
  };
  s.verified={openrouter:true,gemini:true,anthropic:false,groq:false,tokenharbor:false};
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); };

for (const theme of ['dark','light']) for (const [tag,w,h] of [['phone',400,880],['tabl',1180,820]]) {
  if (theme==='light' && tag==='tabl') continue;
  await p.setViewport({ width:w, height:h, deviceScaleFactor:2, isMobile:tag==='phone', hasTouch:tag==='phone' });
  await p.goto('http://127.0.0.1:8233/?z='+Date.now(), { waitUntil:'networkidle2' });
  await p.evaluate(async()=>{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
  await p.reload({waitUntil:'networkidle2'});
  await p.evaluate(seed, theme);
  await p.reload({waitUntil:'networkidle2'}); await sleep(900);
  await p.evaluate(()=>document.querySelector('#btnMembers').click()); await sleep(900);
  const hasPanel = await p.evaluate(()=>!!document.querySelector('.panelview .mrow'));
  await p.screenshot({ path: out+`E1-members-${tag}-${theme}.png` });
  await p.evaluate(()=>{ const c=document.querySelector('.sv-head .icon-btn'); if(c) c.click(); }); await sleep(400);
  await p.evaluate(()=>document.querySelector('#btnSettings').click()); await sleep(700);
  const ok = await p.evaluate(()=>{ const h=[...document.querySelectorAll('h3')].find(x=>x.textContent.trim()==='المفاتيح'); if(!h) return false;
    h.closest('.card').scrollIntoView({block:'start'}); return true; });
  await sleep(500);
  await p.screenshot({ path: out+`E2-keys-${tag}-${theme}.png` });
  // the Anthropic key he is asking about, with the provider's own reason
  await p.evaluate(()=>{ const lab=[...document.querySelectorAll('label')].find(x=>x.textContent.includes('Anthropic'));
    if (lab) lab.closest('div').parentElement.scrollIntoView({block:'start'}); });
  await sleep(400);
  await p.screenshot({ path: out+`E3-keys-anthropic-${tag}-${theme}.png` });
  console.log(tag, theme, 'panel', hasPanel, 'keysCard', ok);
}
await b.close();
