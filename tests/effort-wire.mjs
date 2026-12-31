// the chosen effort actually goes on the request, in each provider's own field
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fails=[]; const ok=(c,m)=>{ if(!c) fails.push(m); };
const stub = () => { window.__bodies = [];
  window.fetch = (u, o) => {
    const url = String(u && u.url ? u.url : u);
    if (/models\?|v1\/models/.test(url)) return Promise.resolve(new Response(JSON.stringify({ data: [], models: [] }), { status: 200, headers: { 'Content-Type':'application/json' } }));
    if (o && o.method === 'POST') {
      try { window.__bodies.push({ url, body: JSON.parse(o.body || '{}') }); } catch { window.__bodies.push({ url, body: null }); }
      const sse = url.includes('generativelanguage')
        ? 'data: {"candidates":[{"content":{"parts":[{"text":"تمام"}]}}]}\n\n'
        : url.includes('api.anthropic')
          ? 'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"تمام"}}\n\n'
          : 'data: {"choices":[{"delta":{"content":"تمام"}}]}\n\ndata: [DONE]\n\n';
      return Promise.resolve(new Response(sse, { status: 200, headers: { 'Content-Type':'text/event-stream' } }));
    }
    return Promise.reject(new Error('offline: ' + url));
  }; };

const cases = [
  ['anthropic', 'claude-haiku-4-5', 'xhigh', (x) => x.output_config && x.output_config.effort === 'xhigh', 'output_config.effort'],
  ['groq', 'openai/gpt-oss-120b', 'low', (x) => x.reasoning_effort === 'low', 'reasoning_effort'],
  ['openrouter', 'deepseek/deepseek-chat', 'medium', (x) => x.reasoning && x.reasoning.effort === 'medium', 'reasoning.effort']
];

const run = async (pg, provider, model, level) => {
  await pg.setViewport({width:400,height:880,deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await pg.evaluateOnNewDocument(stub);
  await pg.goto('http://127.0.0.1:8238/?z='+Date.now(), { waitUntil:'networkidle2' });
  await pg.evaluate(async()=>{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
  await pg.reload({waitUntil:'networkidle2'});
  await pg.evaluate((c)=>{ const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
    const k = { gemini:'AIzaK', groq:'gsk_K', openrouter:'sk-or-K', anthropic:'sk-ant-K' };
    s.keys={gemini:'',groq:'',openrouter:'',tokenharbor:'',anthropic:''}; s.keys[c.provider]=k[c.provider];
    s.members=[{id:'m1',name:'x',provider:c.provider,model:c.model,family:'other',color:'#5B8DEF',effort:c.level,perm:{autoReply:true,replyToMembers:true}}];
    s.messages=[{id:'u0',ts:Date.now()-60000,role:'user',text:'تمام؟',status:'done'}]; s.limits={};
    localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); }, {provider, model, level});
  await pg.reload({waitUntil:'networkidle2'}); await sleep(900);
  await pg.evaluate(()=>{ const i=document.querySelector('#input'); i.value='رد'; i.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('#btnSend').click(); });
  await sleep(3000);
  return pg.evaluate(()=>window.__bodies.filter((x)=>/messages|completions|generateContent/.test(x.url)));
};

for (const [provider, model, level, check, field] of cases) {
  const pg = await b.newPage();
  const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
  const bodies = await run(pg, provider, model, level);
  const hit = bodies.find((x)=>x.body && check(x.body));
  ok(!!hit, provider+': the effort did not reach the request as '+field+' — got '+JSON.stringify(bodies.map(x=>x.body && Object.keys(x.body)).slice(0,3))+' errors '+JSON.stringify(errs.slice(0,2)));
  const plain = bodies.filter((x)=>x.body && (x.body.output_config || x.body.reasoning || x.body.reasoning_effort || (x.body.generationConfig && x.body.generationConfig.thinkingConfig)));
  ok(plain.length === bodies.filter(x=>x.body).length, provider+': a request went out without the chosen effort');
  await pg.close();
  console.log(provider, 'checked');
}
console.log(fails.length ? ('FAIL\n - '+fails.join('\n - ')) : 'PASS: the member\'s effort rides on the request in anthropic, groq and openrouter (gemini is checked in effort-gemini.mjs)');
await b.close();
