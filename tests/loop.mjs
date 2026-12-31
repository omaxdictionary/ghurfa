import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const gem = (t) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] })}\n\n`;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 880, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setRequestInterception(true);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const loopLine = 'الغرفة مش شات عادي، الغرفة جروب فيه موديلات كل واحد ليه رأي وشغل.';
p.on('request', (req) => {
  const u = req.url();
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors, body: '' });
  if (u.includes('generativelanguage.googleapis.com')) {
    if (u.includes('/models?')) return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ models: [{ name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }] }) });
    // exactly what he saw: the same sentence, over and over
    const body = gem('الغرفة مكان للشغل. ') + gem(loopLine + ' ') + gem(loopLine + ' ') + gem(loopLine + ' ') + gem(loopLine + ' ') + gem(loopLine);
    return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'text/event-stream' }, body });
  }
  if (u.includes('supabase.co')) return req.respond({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: '[]' });
  req.continue();
});
await p.goto(BASE, { waitUntil: 'networkidle2' });
await p.evaluate(() => localStorage.clear());
await p.reload({ waitUntil: 'networkidle2' });
await sleep(600);
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys.gemini = 'AIzaTEST';
  s.members = [{ id: 'm1', name: 'Gemini 2.5 Flash', provider: 'gemini', model: 'gemini-2.5-flash', family: 'gemini', auto: true, perm: {} }];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await sleep(800);
await p.type('#input', 'قولي حاجة عن الغرفة');
await p.click('#btnSend');
await sleep(6000);
const out = await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  const m = s.messages.filter((x) => x.role === 'member').pop();
  return {
    text: m.text,
    chars: m.text.length,
    loopFlag: !!m.loop,
    note: (document.querySelector('.loopnote') || {}).textContent || null,
    occurrences: (m.text.match(/الغرفة مش شات عادي/g) || []).length
  };
});
console.log(JSON.stringify(out, null, 1));
await p.screenshot({ path: '/workspace/shots/out/L1-loop.png' });
await b.close();
