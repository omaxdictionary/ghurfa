import puppeteer from 'puppeteer-core';
const BASE='http://127.0.0.1:8123/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
await p.setViewport({width:400,height:900,deviceScaleFactor:2,isMobile:true,hasTouch:true});
p.on('console',m=>console.log('PAGE:',m.text()));
p.on('pageerror',e=>console.log('ERR:',e.message));
const pre={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const sse=(t)=>`data: ${JSON.stringify({choices:[{delta:{content:t}}]})}\n\ndata: [DONE]\n\n`;
await p.setRequestInterception(true);
p.on('request',(req)=>{
  const u=req.url();
  if(u.startsWith(BASE)) return req.continue();
  console.log('REQ', req.method(), u.slice(0,90));
  if(req.method()==='OPTIONS') return req.respond({status:204,headers:pre,body:''});
  const json=(o,s=200)=>req.respond({status:s,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify(o)});
  if(u.includes('openrouter.ai')){
    if(u.includes('/models')) return json({data:[{id:'google/gemma-4-31b-it:free',name:'Gemma 4 31B (free)'}]});
    if(u.includes('/key')) return json({data:{free_model_daily_requests:{used:5,limit:50}}});
    return req.respond({status:200,headers:{...pre,'Content-Type':'text/event-stream'},body:sse('أنا أرد مكانه: خلاص.')});
  }
  if(u.includes('api.groq.com')){
    if(u.includes('/models')) return json({data:[{id:'llama-3.3-70b-versatile'}]});
    return json({error:{message:'Rate limit reached on requests per day (RPD)'}},429);
  }
  req.continue();
});
await p.goto(BASE+'?z='+Date.now(),{waitUntil:'networkidle2'});
await p.evaluate(async()=>{for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear();});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,500));
await p.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys={gemini:'',groq:'gsk_FAKE',openrouter:'sk-or-v1-FAKE',anthropic:''};
  s.members=[
    {id:'mFail',name:'لاما',provider:'groq',model:'llama-3.3-70b-versatile',color:'#E2AB50',role:'member',muted:false,perm:{autoReply:true}},
    {id:'mCover',name:'جيما',provider:'openrouter',model:'google/gemma-4-31b-it:free',color:'#B98CF0',role:'member',muted:false,perm:{autoReply:false}}
  ];
  s.messages=[];
  localStorage.setItem('ghurfa.state.v1',JSON.stringify(s));
});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,500));
await p.type('#input','يا لاما رأيك؟');
await p.click('#btnSend');
await new Promise(r=>setTimeout(r,3000));
console.log('--- tapping cover ---');
await p.evaluate(()=>{const b=[...document.querySelectorAll('.fail-act .btn')][0]; if(b) b.click(); else console.log('no button');});
await new Promise(r=>setTimeout(r,4000));
console.log(await p.evaluate(()=>[...document.querySelectorAll('.msg')].map(x=>x.innerText.replace(/\n/g,' | ').slice(0,140)).join('\n')));
const probe = await p.evaluate(async () => {
  try {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer sk-or-v1-FAKE', 'HTTP-Referer': location.origin, 'X-Title': 'Ghurfa' }, body: JSON.stringify({ model: 'google/gemma-4-31b-it:free', messages: [], stream: true }) });
    const t = await r.text();
    return { status: r.status, ok: r.ok, text: t.slice(0, 200) };
  } catch (e) { return { err: String(e) }; }
});
console.log('PROBE', JSON.stringify(probe));
const direct = await p.evaluate(async () => {
  const mod = await import('/js/providers.js');
  const got = [];
  try {
    for await (const c of mod.streamReply({ provider: 'openrouter', key: 'sk-or-v1-FAKE', model: 'google/gemma-4-31b-it:free', system: 's', messages: [{ role: 'user', content: 'hi' }], temperature: 0.8, maxTokens: 100 })) got.push(c);
    return { ok: true, got };
  } catch (e) { return { ok: false, err: String(e && e.message), status: e && e.status, kind: e && e.kind }; }
});
console.log('DIRECT', JSON.stringify(direct));
await b.close();
