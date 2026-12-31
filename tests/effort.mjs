// the effort control offers only what the provider documents, remembers the choice per
// member, and says plainly when a model has no effort control at all
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
await p.evaluateOnNewDocument(()=>{ window.fetch = ()=>Promise.reject(new Error('offline')); });
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
const fails=[]; const ok=(c,m)=>{ if(!c) fails.push(m); };
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await p.setViewport({width:400,height:880,deviceScaleFactor:1,isMobile:true,hasTouch:true});
await p.goto('http://127.0.0.1:8236/?z='+Date.now(), { waitUntil:'networkidle2' });
await p.evaluate(async()=>{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({waitUntil:'networkidle2'});
await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys={gemini:'a',groq:'b',openrouter:'c',tokenharbor:'d',anthropic:'e'};
  s.members=[
    {id:'m1',name:'Claude Haiku 4.5',provider:'anthropic',model:'claude-haiku-4-5',family:'claude',color:'#D97757',perm:{autoReply:true,replyToMembers:true}},
    {id:'m2',name:'Llama 3.3 70B',provider:'groq',model:'llama-3.3-70b-versatile',family:'llama',color:'#F2765A',perm:{autoReply:true,replyToMembers:true}},
    {id:'m3',name:'DeepSeek V4.1 Flash',provider:'tokenharbor',model:'deepseek-v4.1-flash',family:'deepseek',color:'#7C8CF8',perm:{autoReply:true,replyToMembers:true}}
  ];
  s.messages=[]; s.keyState={}; s.limits={}; localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); });
await p.reload({waitUntil:'networkidle2'}); await sleep(800);
await p.evaluate(()=>document.querySelector('#btnMembers').click()); await sleep(700);

const open = async (name) => { await p.evaluate((n)=>{ const r=[...document.querySelectorAll('.mrow')].find(x=>x.innerText.includes(n)); if(r) r.click(); }, name); await sleep(600); };
const back = async () => { await p.evaluate(()=>{ const b=document.querySelector('.sv-head .icon-btn'); if(b) b.click(); }); await sleep(400); await p.evaluate(()=>document.querySelector('#btnMembers').click()); await sleep(500); };

// Claude: the five documented levels, and a choice that sticks
await open('Claude Haiku');
const claude = await p.evaluate(()=>{ const e=document.querySelector('.effbox'); return { off:e.classList.contains('off'), chips:[...e.querySelectorAll('.effchip')].map(c=>c.textContent.trim()), param:(e.querySelector('.effparam')||{}).textContent }; });
ok(!claude.off, 'Claude shows the effort control as unavailable');
ok(claude.chips.includes('xhigh') && claude.chips.includes('max') && claude.chips.includes('low'), 'Claude is missing documented levels: '+claude.chips.join(','));
ok(claude.param === 'output_config.effort', 'wrong request field shown for Claude: '+claude.param);
await p.evaluate(()=>{ const c=[...document.querySelectorAll('.effchip')].find(x=>x.textContent.trim()==='xhigh'); c.click(); }); await sleep(400);
const saved = await p.evaluate(()=>JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.find(m=>m.id==='m1').effort);
ok(saved === 'xhigh', 'the choice was not remembered per member ('+saved+')');
await back();
const chip = await p.evaluate(()=>{ const r=[...document.querySelectorAll('.mrow')].find(x=>x.innerText.includes('Claude Haiku')); return r ? r.innerText.replace(/\s+/g,' ') : ''; });
ok(/جهد\s*xhigh/.test(chip), 'the member row does not show the chosen effort: '+chip.slice(0,80));

// Llama on Groq: no control, and the reason is stated
await open('Llama 3.3');
const llama = await p.evaluate(()=>{ const e=document.querySelector('.effbox'); return { off:e.classList.contains('off'), chips:e.querySelectorAll('.effchip').length, why:e.innerText.replace(/\s+/g,' ') }; });
ok(llama.off && llama.chips === 0, 'an unsupported model still shows effort chips');
ok(/مش/.test(llama.why), 'no plain reason shown for the unsupported model');
await back();

// Token Harbor: unverified, so nothing is offered
await open('DeepSeek V4');
const th = await p.evaluate(()=>{ const e=document.querySelector('.effbox'); return { off:e.classList.contains('off'), why:e.innerText.replace(/\s+/g,' ') }; });
ok(th.off, 'Token Harbor shows an effort control although its parameter is unverified');
ok(/Token Harbor/.test(th.why), 'the Token Harbor reason does not name the provider: '+th.why.slice(0,80));
console.log('ERRS', JSON.stringify(errs));
console.log(fails.length ? ('FAIL\n - '+fails.join('\n - ')) : 'PASS: effort shows only documented provider levels, remembers the member choice, shows it on the member, and says plainly where there is none');
await b.close();
