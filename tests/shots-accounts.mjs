import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
p.on('pageerror', e=>{ console.log('PAGEERR', e.message, (e.stack||'').split('\n').slice(0,3).join(' | ')); });
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out='/workspace/shots/out/';
const ext = () => { window.__ghurfaClaude = {
  accounts: () => ([
    { id:'a1', label:'Claude — عمر', email:'omar@example.com', ok:true, remaining:{ used:120, limit:600 }, blockedUntil:0, when:Date.now() },
    { id:'a2', label:'Claude — شغل', email:'work@example.com', ok:true, remaining:250, blockedUntil:Date.now()+5400000, when:Date.now() }
  ]),
  keyFor: (id) => 'sk-ant-acct-' + id,
  addCurrent: async () => {},
  remove: async () => {}
}; };
const seed = (theme) => { const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.theme = theme;
  s.keys={gemini:'',groq:'',openrouter:'',tokenharbor:'',anthropic:''};
  s.members=[
    {id:'m1',acctId:'a1',name:'Claude — عمر',provider:'anthropic',model:'claude-sonnet-4-5',family:'claude',color:'#D97757',
     acct:{ok:true,remaining:{used:120,limit:600},blockedUntil:0,when:Date.now(),email:'omar@example.com'},perm:{autoReply:true,replyToMembers:true}},
    {id:'m2',acctId:'a2',name:'Claude — شغل',provider:'anthropic',model:'claude-haiku-4-5',family:'claude',color:'#D97757',
     acct:{ok:true,remaining:250,blockedUntil:Date.now()+5400000,when:Date.now(),email:'work@example.com'},perm:{autoReply:true,replyToMembers:true}}
  ];
  s.models={ 'anthropic:a1':[{id:'claude-sonnet-4-5',label:'Claude Sonnet 4.5',chat:true},{id:'claude-haiku-4-5',label:'Claude Haiku 4.5',chat:true},{id:'claude-opus-4-5',label:'Claude Opus 4.5',chat:true}],
             'anthropic:a2':[{id:'claude-haiku-4-5',label:'Claude Haiku 4.5',chat:true},{id:'claude-sonnet-4-5',label:'Claude Sonnet 4.5',chat:true}] };
  s.messages=[
    {id:'u1',ts:Date.now()-300000,role:'user',text:'يا جماعة، نشوف خطة الشغل النهاردة؟',status:'done'},
    {id:'a1m',ts:Date.now()-240000,role:'member',memberId:'m1',name:'Claude — عمر',model:'claude-sonnet-4-5',text:'أنا معايا السياق كامل: نبدأ بالمراجعة، وبعدها نثبت الاختبارات.',status:'done'},
    {id:'a2m',ts:Date.now()-180000,role:'member',memberId:'m2',name:'Claude — شغل',model:'claude-haiku-4-5',text:'تمام، وأنا هجهز قايمة المهام وأرجعلكم بيها.',status:'done'}
  ];
  s.keyState={}; s.limits={};
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); };

for (const theme of ['dark','light']) for (const [tag,w,h] of [['phone',400,880],['tabl',1180,820]]) {
  if (theme==='light' && tag==='tabl') continue;
  await p.setViewport({ width:w, height:h, deviceScaleFactor:2, isMobile:tag==='phone', hasTouch:tag==='phone' });
  await p.evaluateOnNewDocument(ext);
  await p.goto('http://127.0.0.1:8239/?z='+Date.now(), { waitUntil:'networkidle2' });
  await p.evaluate(async()=>{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
  await p.reload({waitUntil:'networkidle2'});
  await p.evaluate(seed, theme);
  await p.reload({waitUntil:'networkidle2'}); await sleep(1200);
  // the transcript, so the account name on a reply is visible
  await p.screenshot({ path: out+`G1-transcript-${tag}-${theme}.png` });
  await p.evaluate(()=>document.querySelector('#btnSettings').click()); await sleep(700);
  await p.evaluate(()=>{ const b=document.querySelector('.acctadd'); if(b) b.click(); }); await sleep(700);
  const ok = await p.evaluate(()=>({dlg:!!document.querySelector('.dlg'), cards:document.querySelectorAll('.acctcard').length, add:document.querySelectorAll('.acctadd').length, sheet:!!document.querySelector('.sheet:not([hidden])'), errs:window.__e||null}));
  await p.screenshot({ path: out+`G2-accounts-${tag}-${theme}.png` });
  console.log(tag, theme, 'cards', ok);
}
await b.close();
