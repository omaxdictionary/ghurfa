import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const ctx = b.defaultBrowserContext();
await ctx.overridePermissions('http://127.0.0.1:8123', ['notifications']);
const p = await b.newPage();
const fails=[], errs=[]; p.on('pageerror',e=>errs.push(e.message));
const log=(...a)=>console.log(...a);
await p.setViewport({ width:400, height:880, deviceScaleFactor:1 });
await p.evaluateOnNewDocument(() => {
  window.__hidden = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__hidden });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (window.__hidden ? 'hidden' : 'visible') });
  const real = window.fetch;
  window.fetch = async (url, opts) => {
    const u = String(url);
    if (u.includes('generativelanguage.googleapis.com') && u.includes('/models?')) {
      return new Response(JSON.stringify({ models: [{ name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.includes('generativelanguage.googleapis.com')) {
      const chunk = 'data: ' + JSON.stringify({ candidates: [{ content: { parts: [{ text: 'أيوه يا عمر، أنا سامعك.' }] } }] }) + '\n\n'
        + 'data: ' + JSON.stringify({ candidates: [{ content: { parts: [{ text: '' }] }, finishReason: 'STOP' }] }) + '\n\n';
      return new Response(chunk, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
    }
    return real(url, opts);
  };
});
await p.goto('http://127.0.0.1:8123/?z='+Date.now(), { waitUntil:'networkidle2' });
await p.evaluate(async()=>{ for(const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for(const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,600));
// one member, fake provider answered by a stub fetch
await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys={gemini:'AIzaFAKE'};
  s.members=[{id:'m1',name:'Gemini 2.5 Flash',provider:'gemini',model:'gemini-2.5-flash',family:'gemini',muted:false,perm:{autoReply:true,replyToMembers:true}}];
  s.messages=[];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); });
// stub the provider so the reply completes fast
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>{ window.__hidden = true; });
await p.type('#input', 'مين سامعني؟');
await p.click('#btnSend');
await new Promise(r=>setTimeout(r,4000));
const notes = await p.evaluate(async()=>{ const reg=await navigator.serviceWorker.ready; const list=await reg.getNotifications(); return list.map(n=>({title:n.title, body:n.body})); });
log('notifications', notes);
const msgs = await p.evaluate(()=>JSON.parse(localStorage.getItem('ghurfa.state.v1')).messages.map(m=>({role:m.role,text:(m.text||'').slice(0,40)})));
log('messages', msgs);
if (!notes.length) fails.push('no notification when a member replied while the app was hidden');
else {
  if (notes[0].title !== 'Gemini 2.5 Flash') fails.push('notification title is not the member name: ' + notes[0].title);
  if (!notes[0].body || !notes[0].body.includes('سامعك')) fails.push('notification body is not the reply text: ' + notes[0].body);
}
const sw = await p.evaluate(async()=>{ const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active); });
if (!sw) fails.push('service worker not active');
log('errors', errs);
console.log(fails.length ? 'FAIL: ' + fails.join(' | ') : 'PASS: a member reply that lands while the app is hidden arrives as a real notification with the member name and text');
process.exit(fails.length ? 1 : 0);
