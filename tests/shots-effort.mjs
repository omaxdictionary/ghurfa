import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
await p.evaluateOnNewDocument(()=>{ window.fetch = ()=>Promise.reject(new Error('offline in stills')); });
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out='/workspace/shots/out/';
const seed = (theme) => { const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.theme = theme;
  s.keys={gemini:'AIzaK',groq:'gsk_K',openrouter:'sk-or-K',tokenharbor:'thk_live_K',anthropic:'sk-ant-K'};
  s.members=[
    {id:'m1',name:'Claude Haiku 4.5',provider:'anthropic',model:'claude-haiku-4-5',family:'claude',color:'#D97757',effort:'high',perm:{autoReply:true,replyToMembers:true}},
    {id:'m2',name:'Gemini 3.5 Flash Lite',provider:'gemini',model:'gemini-3.5-flash-lite',family:'gemini',color:'#5B8DEF',perm:{autoReply:true,replyToMembers:true}},
    {id:'m3',name:'Llama 3.3 70B',provider:'groq',model:'llama-3.3-70b-versatile',family:'llama',color:'#F2765A',perm:{autoReply:true,replyToMembers:true}},
    {id:'m4',name:'DeepSeek V4.1 Flash',provider:'tokenharbor',model:'deepseek-v4.1-flash',family:'deepseek',color:'#7C8CF8',perm:{autoReply:true,replyToMembers:true}}
  ];
  s.messages=[]; s.keyState={}; s.limits={};
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); };

for (const theme of ['dark','light']) for (const [tag,w,h] of [['phone',400,880],['tabl',1180,820]]) {
  if (theme==='light' && tag==='tabl') continue;
  await p.setViewport({ width:w, height:h, deviceScaleFactor:2, isMobile:tag==='phone', hasTouch:tag==='phone' });
  await p.goto('http://127.0.0.1:8235/?z='+Date.now(), { waitUntil:'networkidle2' });
  await p.evaluate(async()=>{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
  await p.reload({waitUntil:'networkidle2'});
  await p.evaluate(seed, theme);
  await p.reload({waitUntil:'networkidle2'}); await sleep(900);
  await p.evaluate(()=>document.querySelector('#btnMembers').click()); await sleep(700);
  for (const [id, tagName] of [['m1','claude'],['m2','gemini'],['m3','llama'],['m4','tokenharbor']]) {
    if (tag==='tabl' && id!=='m1') continue;
    await p.evaluate((id)=>{ const m = window.__openMember; }, id);
    await p.evaluate((id)=>{ const rows=[...document.querySelectorAll('.mrow')]; const row=rows.find(r=>r.innerText.includes({m1:'Claude Haiku',m2:'Gemini 3.5',m3:'Llama 3.3',m4:'DeepSeek V4'}[id])); if(row) row.click(); }, id);
    await sleep(700);
    const found = await p.evaluate(()=>{ const e=document.querySelector('.effbox'); if(!e) return false; e.scrollIntoView({block:'center'}); return true; });
    await sleep(400);
    await p.screenshot({ path: out+`F1-effort-${tagName}-${tag}-${theme}.png` });
    console.log(tag, theme, tagName, 'effbox', found);
    await p.evaluate(()=>{ const back=document.querySelector('.sv-head .icon-btn'); if(back) back.click(); }); await sleep(500);
    await p.evaluate(()=>document.querySelector('#btnMembers').click()); await sleep(500);
  }
}
await b.close();
