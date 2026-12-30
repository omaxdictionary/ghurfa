import puppeteer from 'puppeteer-core';
const BASE='http://127.0.0.1:8123/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();
await p.setViewport({width:420,height:900,deviceScaleFactor:2});
const pre={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
await p.setRequestInterception(true);
p.on('request',(req)=>{
  const u=req.url();
  if(req.method()==='OPTIONS') return req.respond({status:204,headers:pre,body:''});
  if(u.includes('api.groq.com/openai/v1/models')) return req.respond({status:200,headers:{...pre,'Content-Type':'application/json'},body:JSON.stringify({data:[{id:'openai/gpt-oss-120b'},{id:'llama-3.3-70b-versatile'},{id:'deepseek-r1-distill-llama-70b'}]})});
  req.continue();
});
await p.goto(BASE,{waitUntil:'networkidle2'});
await p.evaluate(()=>localStorage.clear());
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,1000));
await p.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys.groq='gsk_GOOD'; s.verified.groq=true;
  s.models.groq=[{id:'openai/gpt-oss-120b',label:'GPT-OSS 120B'},{id:'llama-3.3-70b-versatile',label:'Llama 3.3 70B Versatile'},{id:'deepseek-r1-distill-llama-70b',label:'DeepSeek R1 Distill Llama 70B'}];
  const g=s.members.find(m=>m.provider==='groq'); g.model='openai/gpt-oss-120b';
  const gm=s.members.find(m=>m.provider==='gemini'); gm.model='gemini-2.5-flash';
  s.models.gemini=[{id:'gemini-2.5-flash',label:'Gemini 2.5 Flash'},{id:'gemini-3-pro-preview',label:'Gemini 3 Pro Preview'}];
  s.messages.push({id:'x1',ts:Date.now()-40000,role:'user',text:'قولي حاجة سريعة',status:'done'});
  s.messages.push({id:'x2',ts:Date.now()-30000,role:'member',memberId:g.id,name:g.name,status:'done',model:'openai/gpt-oss-120b',text:'أهلاً، أنا GPT-OSS 120B.'});
  s.messages.push({id:'x3',ts:Date.now()-20000,role:'member',memberId:gm.id,name:gm.name,status:'done',model:'gemini-2.5-flash',text:'وأنا جيميناي 2.5 فلاش.'});
  localStorage.setItem('ghurfa.state.v1',JSON.stringify(s));
});
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,900));
await p.screenshot({path:'/tmp/m-room.png'});
await p.click('#btnMembers'); await new Promise(r=>setTimeout(r,500));
const edits=await p.$$('.member-row .icon-btn');
await edits[1].click(); await new Promise(r=>setTimeout(r,600));
await p.screenshot({path:'/tmp/m-edit.png'});
// open the model picker
const btns=await p.$$('.sheet-body button');
for (const btn of btns){ const t=await btn.evaluate(x=>x.textContent.trim()); if(t.includes('GPT-OSS')||t.includes('Llama')){ await btn.click(); break; } }
await new Promise(r=>setTimeout(r,3000));
await p.screenshot({path:'/tmp/m-picker.png'});
const items=await p.evaluate(()=>[...document.querySelectorAll('.model-item')].map(x=>x.textContent.trim()));
console.log('picker items:', JSON.stringify(items));
await b.close();
