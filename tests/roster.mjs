import puppeteer from 'puppeteer-core';
const BASE=process.env.BASE||'http://127.0.0.1:8123/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.setViewport({width:400,height:900,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.goto(BASE+'?r='+Date.now(),{waitUntil:'networkidle2'});
await p.evaluate(async()=>{for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear();});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,800));
await p.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  const roster=[
    ['جيميناي','gemini','gemini-3-pro-preview','#5B8DEF'],
    ['GPT-OSS','groq','openai/gpt-oss-120b','#E2AB50'],
    ['لاما','groq','llama-3.3-70b-versatile','#F2765A'],
    ['كوين','groq','qwen/qwen3-32b','#B98CF0'],
    ['ديب سيك','openrouter','deepseek/deepseek-v4.1-flash:free','#3FBFD0'],
    ['GLM','openrouter','z-ai/glm-5.3:free','#D8739E'],
    ['نيمو','openrouter','nvidia/nemotron-3-ultra-550b-a55b:free','#8FA85B'],
    ['ميسترال','openrouter','mistralai/mistral-small-3.2-24b:free','#E2AB50'],
    ['جيما','openrouter','google/gemma-4-31b-it:free','#5B8DEF'],
    ['كلود','anthropic','claude-sonnet-5-6','#F2765A']
  ];
  const mod=s.members.find(m=>m.role==='moderator');
  s.members=roster.map(([name,provider,model,color],i)=>({
    id:'mem'+i,name,provider,model,color,persona:'',task:'',muted:false,role:'member',createdAt:Date.now(),
    perm:{autoReply:true,replyToMembers:true,moderatable:true,length:'short',creativity:'balanced'}
  }));
  s.members.push(mod);
  const t=Date.now();
  s.messages=[{id:'u',ts:t-900000,role:'user',text:'كل واحد يعرّف نفسه في سطر',status:'done'}];
  const lines=['أنا الأكبر دماغًا.','أنا الأسرع.','أنا اللطيف.','أنا بحب الأرقام.','أنا الأرخص.','أنا من الصين.','أنا من NVIDIA.','أنا خفيف.','أنا من جوجل.','أنا المشرف.'];
  s.members.forEach((m,i)=>{ if(m.role==='moderator') return; s.messages.push({id:'r'+i,ts:t-800000+i*40000,role:'member',memberId:m.id,name:m.name,status:'done',model:m.model,text:lines[i]||'تمام.'}); });
  localStorage.setItem('ghurfa.state.v1',JSON.stringify(s));
});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,1400));
await p.screenshot({path:'/tmp/ro-dark.png'});
const info=await p.evaluate(()=>[...document.querySelectorAll('.msg')].filter(x=>!x.classList.contains('me')).map(x=>({
  n:x.querySelector('.name')?.textContent, brand:x.className.replace('msg ',''), logo:x.querySelector('.av').className, colour:getComputedStyle(x.querySelector('.name')).color
})));
console.log(JSON.stringify(info,null,0).slice(0,1200));
await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ghurfa.state.v1')); s.theme='light'; localStorage.setItem('ghurfa.state.v1',JSON.stringify(s)); location.reload();});
await new Promise(r=>setTimeout(r,1600));
await p.screenshot({path:'/tmp/ro-light.png'});
console.log('errors',JSON.stringify(errs));
await b.close();
