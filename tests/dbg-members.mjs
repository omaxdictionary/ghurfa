import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error') errs.push('console:'+m.text()); });
await p.evaluateOnNewDocument(()=>{ window.fetch = ()=>Promise.reject(new Error('offline')); });
await p.setViewport({width:400,height:880,deviceScaleFactor:1,isMobile:true,hasTouch:true});
await p.goto('http://127.0.0.1:8233/',{waitUntil:'networkidle2'});
await p.evaluate(async()=>{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({waitUntil:'networkidle2'});
await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys={openrouter:'sk-or-K',tokenharbor:'thk_live_K',anthropic:'sk-ant-K',gemini:'AIzaK',groq:'gsk_K'};
  s.members=[{id:'m1',key:'deepseek-chat',name:'DeepSeek V4.1 Flash',provider:'openrouter',model:'deepseek/deepseek-chat',
    backers:[{provider:'openrouter',model:'deepseek/deepseek-chat'},{provider:'tokenharbor',model:'deepseek-v4.1-flash'}],
    family:'deepseek',color:'#7C8CF8',perm:{autoReply:true,replyToMembers:true}}];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); });
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,700));
const r = await p.evaluate(()=>{ try { document.querySelector('#btnMembers').click(); } catch(e) { return 'click:'+e.message; }
  return {panel: !!document.querySelector('.panelview'), rows: document.querySelectorAll('.mrow').length, html: document.querySelector('.panelview') ? document.querySelector('.panelview').innerText.slice(0,120) : null }; });
console.log(JSON.stringify(r)); console.log('ERRS', JSON.stringify(errs.slice(0,4)));
await b.close();
