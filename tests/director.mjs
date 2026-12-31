import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const pre = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, http-referer, x-title', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const sse = (t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\ndata: [DONE]\n\n`;
const sys = [];
let turn = 0;
await p.setRequestInterception(true);
p.on('request', (req) => {
  const u = req.url();
  if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: pre, body: '' });
  const json = (o) => req.respond({ status: 200, headers: { ...pre, 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
  if (u.includes('api.groq.com')) {
    if (u.includes('/models')) return json({ data: [{ id: 'llama-3.3-70b-versatile' }, { id: 'openai/gpt-oss-120b' }] });
    let body = {};
    try { body = JSON.parse(req.postData() || '{}'); } catch {}
    const system = body.messages?.[0]?.content || '';
    const name = (system.match(/اسمك ([^.]+)\./) || [])[1] || 'عضو';
    const other = (system.match(/الأعضاء التانيين: ([^，(]+)/) || [])[1] || '';
    sys.push({ name, system, hint: /رد قبلك في نفس الدور/.test((body.messages || []).map((m) => m.content).join(' ')) });
    turn += 1;
    const lastUser = [...(body.messages || [])].reverse().find((m) => m.role === 'user' && !String(m.content).startsWith('('));
    const userLine = String(lastUser && lastUser.content || '');
    const reply = /😂|🤡|هزار/.test(userLine)
      ? (turn % 2 ? `يا ${other.split('،')[0] || 'شباب'} انت كده بتخوّف الناس 😂 خلينا نهزر شوية، الدنيا مش ناقصة.` : `@${other.split('،')[0] || 'عضو'} ما تهدى بس، انا معاه في الهزار 😅 بس برضو خد بالك من الفلوس.`)
      : `الخطأ 500 من السيرفر، فالمشكلة مش في الـfetch نفسه. ابدأ من الـnetwork tab: شوف الرد كامل، وبص على الـstatus والـbody قبل ما تلمس الكود.`;
    return req.respond({ status: 200, headers: { ...pre, 'Content-Type': 'text/event-stream' }, body: sse(reply) });
  }
  req.continue();
});
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 600));
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys = { gemini: '', groq: 'gsk_FAKE', openrouter: '', anthropic: '' };
  s.models = { groq: [{ id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B', chat: true }, { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B', chat: true }] };
  const mk = (id, name, model, voice) => ({ id, name, provider: 'groq', model, color: '#E2AB50', role: 'member', muted: false, persona: '', voice, quirk: '', perm: { autoReply: true, replyToMembers: true, length: 'short', creativity: 'balanced' } });
  s.members = [
    mk('mA', 'لاما', 'llama-3.3-70b-versatile', 'عملي ومباشر، بيكره اللف والدوران وبيحب الحلول السريعة.'),
    mk('mB', 'GPT-OSS', 'openai/gpt-oss-120b', 'متشكك بلطف، بيسأل قبل ما يوافق، وبيهتم بالتفاصيل العملية.')
  ];
  s.messages = [];
  s.tone = 50;
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 700));

// playful
await p.type('#input', 'ايه حوار الـAPI اللي عمال يغلى ده ياشباب 😂 حاسس ان 2027 المجاني هيبقى موديلات مجهولة 🤡');
await p.click('#btnSend');
await new Promise(r => setTimeout(r, 9000));
const playful = await p.evaluate(() => [...document.querySelectorAll('.msg')].filter(x => !x.classList.contains('me')).map(x => x.innerText.replace(/\n/g, ' | ').slice(0, 140)));
console.log('playful replies:', JSON.stringify(playful, null, 1));
console.log('playful system bits:', JSON.stringify(sys.map(s => ({ name: s.name, tone: /هزار/.test(s.system), others: (s.system.match(/الأعضاء التانيين: [^\n]+/) || [''])[0].slice(0, 70), roundHint: s.hint }))));
await p.screenshot({ path: '/tmp/director-playful.png' });

// serious, in a clean room so the screenshot shows one focused answer
sys.length = 0;
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.messages = [];
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 700));
await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
await p.type('#input', 'عندي باگ في الكود: fetch بيرجع 500 من السيرفر وبعدها الدالة بتكسر. ايه أسرع طريقة أتتبع بيها الخطأ في الـnetwork layer؟');
await p.click('#btnSend');
await new Promise(r => setTimeout(r, 9000));
const serious = await p.evaluate(() => [...document.querySelectorAll('.msg')].filter(x => !x.classList.contains('me')).map(x => x.innerText.replace(/\n/g, ' | ').slice(0, 120)));
console.log('serious replies:', JSON.stringify(serious));
console.log('serious system bits:', JSON.stringify(sys.map(s => ({ name: s.name, hint: s.hint, seriousLine: /جدي|من غير هزار/.test(s.system) }))));
await p.screenshot({ path: '/tmp/director-serious.png' });

// the dial
await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
await p.click('#btnSettings');
await new Promise(r => setTimeout(r, 600));
await p.evaluate(() => { const s = document.querySelector('#sheetBody'); s.scrollTop = 0; });
await p.screenshot({ path: '/tmp/director-dial.png' });
console.log('dial:', JSON.stringify(await p.evaluate(() => ({ tone: document.querySelector('.toneval')?.textContent, range: document.querySelector('.range')?.value, strict: !!document.querySelector('.strictrow .switch') }))));
console.log('errors', JSON.stringify(errs));
await b.close();
