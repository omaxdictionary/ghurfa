// several claude.ai accounts, each its own member: own key, own limit, own errors,
// and never another account's turn. With no extension the room is untouched.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fails=[]; const ok=(c,m)=>{ if(!c) fails.push(m); };
const errs=[]; p.on('pageerror',e=>errs.push(e.message));

const ext = () => {
  window.__accts = [
    { id:'a1', label:'Claude — عمر', email:'one@example.com', ok:true, remaining:{ used:120, limit:600 }, blockedUntil:0, when:Date.now() },
    { id:'a2', label:'Claude — شغل', email:'two@example.com', ok:true, remaining:250, blockedUntil:0, when:Date.now() },
    { id:'a3', label:'Claude — محظور', email:'three@example.com', ok:false, remaining:{ used:600, limit:600 }, blockedUntil:Date.now()+3600000, when:Date.now() }
  ];
  window.__seen = [];
  window.__ghurfaClaude = {
    accounts: () => window.__accts,
    keyFor: (id) => 'sk-ant-acct-' + id,
    addCurrent: async () => { window.__accts.push({ id:'a4', label:'Claude — جديد', email:'four@example.com', ok:true, remaining:100, blockedUntil:0, when:Date.now() }); },
    remove: async (id) => { window.__accts = window.__accts.filter((a) => a.id !== id); }
  };
  const real = window.fetch;
  window.fetch = (u, o) => {
    const url = String(u && u.url ? u.url : u);
    const hdr = (o && o.headers) || {};
    if (/api\.anthropic\.com\/v1\/messages/.test(url)) {
      window.__seen.push({ acct: hdr['x-ghurfa-account'] || null, key: hdr['x-api-key'] || null, body: JSON.parse((o && o.body) || '{}') });
      if (hdr['x-ghurfa-account'] === 'a3') {
        const body = 'event: error\ndata: {"type":"error","error":{"type":"rate_limit_error","message":"This account has reached its limit until 18:40"}}\n\n';
        return Promise.resolve(new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
      }
      const body = 'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"تمام يا عمر."}}\n\n';
      return Promise.resolve(new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
    }
    if (/api\.anthropic\.com\/v1\/models/.test(url)) {
      return Promise.resolve(new Response(JSON.stringify({ data: [{ id:'claude-haiku-4-5', display_name:'Claude Haiku 4.5' }] }), { status: 200, headers: { 'Content-Type':'application/json' } }));
    }
    if (/generativelanguage|api\.groq|openrouter|tokenharbor/.test(url)) {
      return Promise.resolve(new Response('{"error":{"message":"no key"}}', { status: 401, headers: { 'Content-Type':'application/json' } }));
    }
    void real;
    return Promise.reject(new Error('offline: ' + url));
  };
};

// --- with the extension absent, the room is exactly as before ---
await p.setViewport({width:400,height:880,deviceScaleFactor:1,isMobile:true,hasTouch:true});
await p.goto('http://127.0.0.1:8237/?z='+Date.now(), { waitUntil:'networkidle2' });
await p.evaluate(async()=>{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({waitUntil:'networkidle2'});
const plain = await p.evaluate(()=>({ members: JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.length, acct: JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.filter(m=>m.acctId).length }));
ok(plain.acct === 0, 'accounts appeared with no extension present');

// --- with the extension: three accounts, three members ---
await p.evaluateOnNewDocument(ext);
await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('ghurfa.state.v1')); s.keys={gemini:'',groq:'',openrouter:'',tokenharbor:'',anthropic:''}; s.members=[]; s.messages=[{id:'u0',ts:Date.now()-60000,role:'user',text:'السلام عليكم',status:'done'}]; s.limits={}; localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); });
await p.reload({waitUntil:'networkidle2'}); await sleep(1500);
const seeded = await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('ghurfa.state.v1')); return s.members.map(m=>({ id:m.id, acctId:m.acctId, name:m.name, model:m.model })); });
ok(seeded.length === 3 && seeded.every(m=>m.acctId), 'three accounts did not become three members: '+JSON.stringify(seeded));
ok(seeded.every(m=>m.model), 'an account member has no model read from its own account: '+JSON.stringify(seeded));

await p.evaluate(()=>document.querySelector('#btnMembers').click()); await sleep(700);
const rows = await p.evaluate(()=>[...document.querySelectorAll('.mrow')].map(r=>r.innerText.replace(/\s+/g,' ')));
ok(rows.length === 3, 'the members list does not show one row per account: '+rows.length);
ok(rows.some(t=>/فاضل 480 \/ 600/.test(t)), 'the first account has no limit of its own: '+rows.join(' | ').slice(0,200));
ok(rows.some(t=>/فاضل 250/.test(t)), 'the second account has no limit of its own');
ok(rows.some(t=>/واقف لحد|الحساب مش شغال/.test(t)), 'the blocked account does not say it is blocked');
await p.evaluate(()=>{ const c=document.querySelector('.sv-head .icon-btn'); if(c) c.click(); }); await sleep(300);

// --- a message: only the accounts that can answer, each with its own key and header ---
await p.evaluate(()=>{ const i=document.querySelector('#input'); i.value='يا جماعة'; i.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('#btnSend').click(); });
await sleep(4000);
const dbg = await p.evaluate(()=>({msgs:JSON.parse(localStorage.getItem('ghurfa.state.v1')).messages.map(m=>m.role+':'+(m.status||'')+':'+(m.fail&&m.fail.head||'')), toast:[...document.querySelectorAll('.toast,.tbar')].map(t=>t.innerText).slice(0,3), seen:window.__seen}));
console.log('DBG', JSON.stringify(dbg).slice(0,500));
const seen = await p.evaluate(()=>window.__seen);
const byAcct = {};
for (const x of seen) byAcct[x.acct] = (byAcct[x.acct] || 0) + 1;
ok(Object.keys(byAcct).length >= 1, 'no account was asked at all: '+JSON.stringify(byAcct));
ok(Object.values(byAcct).every(n=>n===1), 'an account answered more than its own turn: '+JSON.stringify(byAcct));
ok(seen.every(x=>x.key === 'sk-ant-acct-' + x.acct), 'a request went out without that account\'s own key: '+JSON.stringify(seen.map(x=>x.key)));
ok(!byAcct.a3, 'the blocked account was still asked');

// --- add and remove update the room without a reload ---
await p.evaluate(()=>window.__ghurfaClaude.addCurrent());
await sleep(6500);
const afterAdd = await p.evaluate(()=>JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.filter(m=>m.acctId).length);
ok(afterAdd === 4, 'a new account did not join the room without a reload: '+afterAdd);
await p.evaluate(()=>window.__ghurfaClaude.remove('a2'));
await sleep(6500);
const afterRemove = await p.evaluate(()=>JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.filter(m=>m.acctId).map(m=>m.acctId));
ok(afterRemove.length === 3 && !afterRemove.includes('a2'), 'a removed account stayed in the room: '+JSON.stringify(afterRemove));
console.log('ERRS', JSON.stringify(errs.slice(0,3)));
console.log('STATE', JSON.stringify(await p.evaluate(()=>({panel:!!document.querySelector('.panelview'), rows:document.querySelectorAll('.mrow').length, members:JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.length, sendDisabled:document.querySelector('#btnSend')?.disabled, panelText:(document.querySelector('.panelview')||{}).innerText?.slice(0,200)}))));
console.log(fails.length ? ('FAIL\n - '+fails.join('\n - ')) : 'PASS: each claude.ai account is its own member with its own key, limit and turn; add and remove follow without a reload; no extension, no change');
await b.close();
