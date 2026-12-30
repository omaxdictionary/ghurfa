import puppeteer from 'puppeteer-core';
const BASE=process.env.BASE||'http://127.0.0.1:8123/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.setViewport({width:400,height:900,deviceScaleFactor:2,isMobile:true,hasTouch:true});
const pre={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const sse=(t)=>`data: ${JSON.stringify({choices:[{delta:{content:t}}]})}\n\ndata: [DONE]\n\n`;
const sysSeen=[];
await p.setRequestInterception(true);
p.on('request',(req)=>{
  const u=req.url();
  if(req.method()==='OPTIONS') return req.respond({status:204,headers:pre,body:''});
  if(u.includes('api.groq.com')){
    if(u.includes('/models')) return req.respond({status:200,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({data:[{id:'llama-3.3-70b-versatile'},{id:'openai/gpt-oss-120b'}]})});
    let sys='';
    try { sys=JSON.parse(req.postData()).messages[0].content; } catch {}
    sysSeen.push(sys);
    const name=(sys.match(/اسمك ([^.]+)\./)||[])[1]||'عضو';
    const anchor=(sys.match(/- ([^\n]+)\n/)||[])[1]||'';
    const voice=(sys.match(/رأيك وطريقتك: ([^\n]+)/)||[])[1]||'';
    const quirk=(sys.match(/حاجة بتعملها: ([^\n]+)/)||[])[1]||'';
    const facts=anchor.replace(/^[^:]+:\s*/,'').replace(/[.،]$/,'');
    const reply = voice.includes('متشكك')
      ? `استنى… ${facts} — بس الحسبة دي مش هتظبط لو دخلنا فيها المصاريف اللي احنا فيها. أنا شايف نأجّل الإطلاق شوية.`
      : `فاكر طبعًا: ${facts}. الميزانية كفاية لو قفلنا المصاريف الزيادة، ونمشي على 15 يناير زي ما اتفقنا.`;
    return req.respond({status:200,headers:{...pre,'Content-Type':'text/event-stream'},body:sse(reply)});
  }
  req.continue();
});
await p.goto(BASE+'?z='+Date.now(),{waitUntil:'networkidle2'});
await p.evaluate(async()=>{for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear();});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,800));
await p.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys={gemini:'',groq:'gsk_G',openrouter:'',anthropic:''};
  s.models={groq:[{id:'llama-3.3-70b-versatile',label:'Llama 3.3 70B'},{id:'openai/gpt-oss-120b',label:'GPT-OSS 120B'}]};
  const base=s.members.filter(m=>m.provider==='groq');
  const a={...base[0],id:'mA',name:'لاما',model:'llama-3.3-70b-versatile',voice:'عملي ومباشر، بيكره اللف والدوران وبيحب الحلول السريعة.',quirk:'بيقول رأيه في سطر الأول.'};
  const c={...base[0],id:'mB',name:'GPT-OSS',model:'openai/gpt-oss-120b',voice:'متشكك بلطف، بيسأل قبل ما يوافق، ويهتم بالتفاصيل العملية.',quirk:'بيبدأ بـ«استنى…» لما مش مقتنع.'};
  s.members=[a,c];
  const t=Date.now();
  s.messages=[{id:'a0',ts:t-3600000,role:'user',text:'مشروعنا اسمه الغرفة، ميزانيته 2000 جنيه، والإطلاق 15 يناير',status:'done'}];
  s.messages.push({id:'a1',ts:t-3500000,role:'member',memberId:'mA',name:'لاما',status:'done',model:'llama-3.3-70b-versatile',text:'تمام، سجلت الميزانية والإطلاق.'});
  for(let i=0;i<32;i++) s.messages.push({id:'f'+i,ts:t-3000000+i*60000,role: i%3? 'user':'member',memberId: i%3?undefined:'mB',name: i%3? undefined:'GPT-OSS',status:'done',model: i%3? undefined:'openai/gpt-oss-120b', text: i%3? ('كلام جانبي رقم '+i) : ('ملاحظة على التفاصيل رقم '+i)});
  localStorage.setItem('ghurfa.state.v1',JSON.stringify(s));
});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,1000));
await p.type('#input','نرجع للموضوع الأصلي: فاضل كام من الميزانية وإمتى الإطلاق؟');
await p.click('#btnSend');
await new Promise(r=>setTimeout(r,9000));
const room=await p.evaluate(()=>JSON.parse(localStorage.getItem('ghurfa.state.v1')).room);
console.log('room memory:', JSON.stringify({topics:room.topics, anchors:room.anchors, turns:room.turns}));
console.log('sys[0] has anchor:', sysSeen[0]?.includes('ميزانيته 2000'), '| has voice:', sysSeen[0]?.includes('رأيك وطريقتك'), '| has selfLog:', sysSeen[0]?.includes('آخر اللي قلته'));
console.log('sys[1] has anchor:', sysSeen[1]?.includes('ميزانيته 2000'), '| different voice:', sysSeen[1]?.includes('متشكك بلطف'));
const msgs=await p.evaluate(()=>[...document.querySelectorAll('.msg')].slice(-3).map(x=>({n:x.querySelector('.name')?.textContent,t:x.querySelector('.text')?.textContent.slice(0,150)})));
console.log('replies:', JSON.stringify(msgs));
await p.screenshot({path:'/tmp/mem-dark.png'});
console.log('errors',JSON.stringify(errs));
await b.close();
