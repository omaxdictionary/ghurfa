import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 880, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
await p.setRequestInterception(true);
p.on('request', (req) => {
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors, body: '' });
  if (req.url().includes('supabase.co')) return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: '[]' });
  req.continue();
});
await p.evaluateOnNewDocument(() => {
  localStorage.setItem('ghurfa.watchMs', '6000');   // a minute in the room, six seconds here
  const orig = window.fetch.bind(window);
  const sse = (txt) => new Response(
    'data: ' + JSON.stringify({ choices: [{ delta: { content: txt } }] }) + '\n\ndata: [DONE]\n\n',
    { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
  );
  window.__stub = { delay: 9000, answer: true };
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url.includes('api.groq.com/openai/v1/models')) {
      return Promise.resolve(new Response(JSON.stringify({ data: [{ id: 'openai/gpt-oss-120b' }, { id: 'openai/gpt-oss-20b' }] }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    if (url.includes('chat/completions')) {
      const st = window.__stub;
      if (st.answer === 'never') return new Promise(() => {});   // a transport that never settles
      return new Promise((res) => setTimeout(() => res(sse('أهلاً يا عمر، أنا هنا.')), st.delay));
    }
    return orig(input, init);
  };
});
await p.goto(BASE, { waitUntil: 'networkidle2' });
await p.evaluate(() => localStorage.clear());
await p.reload({ waitUntil: 'networkidle2' });
await sleep(700);
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys = { groq: 'gsk_TEST' };
  s.members = [
    { id: '5', name: 'GPT OSS 120B', provider: 'groq', model: 'openai/gpt-oss-120b', family: 'gptoss', auto: true, perm: {} },
    { id: '7', name: 'GPT OSS 20B', provider: 'groq', model: 'openai/gpt-oss-20b', family: 'gptoss', auto: true, perm: {} }
  ];
  s.messages = [];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await sleep(1500);
const snap = () => p.evaluate(() => ({
  typing: !!document.querySelector('#typing.on'),
  rows: [...document.querySelectorAll('.msg')].map((n) => (n.className + ' | ' + (n.querySelector('.text') ? n.querySelector('.text').textContent.trim().slice(0, 60) : '')).slice(0, 110)),
  retry: [...document.querySelectorAll('.retryline, .fx.retry')].map((n) => n.textContent.trim())
}));
const send = async (t) => { await p.type('#input', t); await p.click('#btnSend'); };
// A: the answer is late. the room must say it did not answer, then take the answer when it comes
await send('هاي');
await sleep(3000);
console.log('members now:', await p.evaluate(() => JSON.parse(localStorage.getItem('ghurfa.state.v1')).members.map((m) => m.name + '/' + m.model + (m.muted ? '/muted' : '') + (m.gone ? '/gone' : ''))));
console.log('A at 3s:', JSON.stringify(await snap()));
console.log('A typing label:', await p.evaluate(() => { const t = document.querySelector('#typing'); return t ? t.textContent.trim() : ''; }));
await p.screenshot({ path: '/workspace/shots/out/S0-stuck-typing.png' });
await sleep(5000);
console.log('A at 8s (watch fired, answer not yet):', JSON.stringify(await snap()));
await sleep(6000);
console.log('A at 14s (answer arrived late):', JSON.stringify(await snap()));
await p.screenshot({ path: '/workspace/shots/out/S1-stuck-late-landed.png' });
// B: the transport never settles. the room must stop waiting, say «مردش», and offer a retry
await p.evaluate(() => { window.__stub = { delay: 800, answer: 'never' }; });
await send('تاني');
await sleep(9000);
console.log('B at 9s (never answered):', JSON.stringify(await snap()));
await p.screenshot({ path: '/workspace/shots/out/S2-stuck-no-answer.png' });
await p.evaluate(() => { window.__stub = { delay: 800, answer: true }; });
await p.evaluate(() => { const b2 = document.querySelector('.retryline, .fx.retry'); if (b2) b2.click(); });
await sleep(3500);
console.log('B after retry:', JSON.stringify(await snap()));
await p.screenshot({ path: '/workspace/shots/out/S3-stuck-retry-answered.png' });
await b.close();
