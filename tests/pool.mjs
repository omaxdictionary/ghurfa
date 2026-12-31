// one member, several keys behind it: a dead key is replaced silently, and only a total
// failure reaches the transcript — once.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fails=[]; const ok=(c,m)=>{ if(!c) fails.push(m); };
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if(m.text().startsWith('DBG')) console.log(m.text()); });
await p.setViewport({width:400,height:880,deviceScaleFactor:1,isMobile:true,hasTouch:true});

const stub = (mode) => { window.__hits=[];
  window.fetch = (u, o) => {
    const url = String(u && u.url ? u.url : u);
    window.__hits.push(url);
    if (/tokenharbor/.test(url)) {
      return Promise.resolve(new Response(JSON.stringify({ error: { message: 'Invalid API key provided', type: 'invalid_request_error' } }), { status: 401, headers: { 'Content-Type': 'application/json' } }));
    }
    if (/openrouter/.test(url)) {
      if (mode === 'all-dead') {
        return Promise.resolve(new Response(JSON.stringify({ error: { message: 'Insufficient credits', type: 'insufficient_quota' } }), { status: 402, headers: { 'Content-Type': 'application/json' } }));
      }
      const body = 'data: {"choices":[{"delta":{"content":"أنا موجود، تمام."}}]}\n\ndata: [DONE]\n\n';
      return Promise.resolve(new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
    }
    if (/generativelanguage|api\.groq|api\.anthropic/.test(url)) {
      return Promise.resolve(new Response(JSON.stringify({ error: { message: 'no key here' } }), { status: 401, headers: { 'Content-Type': 'application/json' } }));
    }
    return Promise.reject(new Error('offline: ' + url));
  }; };

const seed = () => { const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys = { gemini:'', groq:'', openrouter:'sk-or-K', tokenharbor:'thk_live_K', anthropic:'' };
  s.spares = { gemini:[], groq:[], openrouter:[], tokenharbor:[], anthropic:[] };
  s.models = { openrouter:[{id:'deepseek/deepseek-chat',label:'DeepSeek',chat:true}], tokenharbor:[{id:'deepseek-v4.1-flash',label:'DeepSeek',chat:true}] };
  s.members = [{ id:'m1', key:'deepseek-chat', name:'DeepSeek V4.1 Flash', provider:'tokenharbor', model:'deepseek-v4.1-flash',
    backers:[{provider:'tokenharbor',model:'deepseek-v4.1-flash'},{provider:'openrouter',model:'deepseek/deepseek-chat'}],
    family:'deepseek', color:'#7C8CF8', perm:{autoReply:true,replyToMembers:true} }];
  s.messages = []; s.limits = {};
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); };

for (const mode of ['one-dead','all-dead']) {
  await p.goto('http://127.0.0.1:8234/?z='+Date.now(), { waitUntil:'networkidle2' });
  await p.evaluate(async()=>{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
  await p.reload({waitUntil:'networkidle2'});
  await p.evaluate(seed);
  await p.evaluate(`(${stub.toString()})(${JSON.stringify(mode)})`);
  await p.reload({waitUntil:'networkidle2'}); await sleep(700);
  await p.evaluate(`(${stub.toString()})(${JSON.stringify(mode)})`);
  await p.evaluate(()=>{ const i=document.querySelector('#input'); i.value='يا ديب سيك، تمام؟'; i.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('#btnSend').click(); });
  await sleep(3000);
  const r = await p.evaluate(()=>({
    hits: window.__hits,
    backers: JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.map(m=>JSON.stringify(m.backers)),
    memberMsgs: JSON.parse(localStorage.getItem('ghurfa.state.v1')).messages.filter(m=>m.role==='member').map(m=>({status:m.status,text:(m.text||'').slice(0,40)})),
    failLines: document.querySelectorAll('.failline').length,
    notices: [...document.querySelectorAll('.nbar')].map(n=>n.innerText.replace(/\s+/g,' ').trim())
  }));
  if (mode === 'one-dead') {
    ok(r.memberMsgs.length === 1 && r.memberMsgs[0].status === 'done', 'the live key did not answer: '+JSON.stringify(r.memberMsgs));
    ok(r.failLines === 0, 'a dead key left a red line in the transcript');
    ok(r.hits.some(u=>/openrouter/.test(u)), 'the second key was never asked');
  } else {
    ok(r.memberMsgs.filter(m=>m.status==='done').length === 0, 'a reply appeared although every key was out');
    ok(r.failLines <= 1, 'more than one red line for one failure: '+r.failLines);
  }
  console.log(mode, JSON.stringify({backers:r.backers, hits:r.hits.map(u=>u.replace('https://','').slice(0,42)), msgs:r.memberMsgs.length, fail:r.failLines, notices:r.notices.length}));
}
console.log('ERRS', JSON.stringify(errs));
console.log(fails.length ? ('FAIL\n - '+fails.join('\n - ')) : 'PASS: a dead key is replaced silently by the next one behind the same model, and a total failure shows one line, not a loop');
await b.close();
