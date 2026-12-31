import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 600));
await p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  const t = Date.now();
  s.keys = { gemini: 'AIzaF', groq: '', openrouter: '', anthropic: '' };
  s.messages = [
    { id: 'a0', ts: t - 500000, role: 'user', text: 'مشروعنا اسمه الغرفة، ميزانيته 2000 جنيه، والإطلاق 15 يناير', status: 'done' },
    { id: 'a1', ts: t - 400000, role: 'member', memberId: s.members[0].id, name: 'جيميناي', status: 'done', model: 'gemini-2.5-flash', text: 'تمام، الميزانية والإطلاق متسجلين.' },
    { id: 'a2', ts: t - 300000, role: 'user', text: 'الميزانية محتاجة مراجعة قبل الإطلاق', status: 'done' },
    { id: 'a3', ts: t - 200000, role: 'user', text: 'الميزانية محتاجة مراجعة تانية مع المطبعة', status: 'done' },
    { id: 'a4', ts: t - 100000, role: 'user', text: 'كلمت المطبعة وقالوا الإطلاق ممكن يتأخر', status: 'done' }
  ];
  s.room = { anchors: [], topics: [], recent: '', at: 0, manual: { anchors: [], topics: [] }, hide: [] };
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 700));

await p.click('#btnSettings');
await new Promise(r => setTimeout(r, 500));
await p.evaluate(() => { const b = [...document.querySelectorAll('#sheetBody .btn')].find(x => x.textContent.includes('ذاكرة الغرفة')); if (b) b.click(); });
await new Promise(r => setTimeout(r, 800));
const first = await p.evaluate(() => ({ title: document.querySelector('#sheetTitle').textContent, rows: [...document.querySelectorAll('.memrow .memtxt')].map(x => x.textContent), preview: document.querySelector('.memprev')?.textContent.slice(0, 300), sections: [...document.querySelectorAll('.memsec')].map(x => x.textContent) }));
console.log('page:', JSON.stringify(first, null, 1));
await p.screenshot({ path: '/tmp/mem-page-dark.png' });
// add an item inline
await p.evaluate(() => { const b = [...document.querySelectorAll('.memadd')][0]; if (b) b.click(); });
await new Promise(r => setTimeout(r, 400));
await p.type('.memnew .meminput', 'قرار: الإطلاق 15 يناير مؤكد');
await p.evaluate(() => { const b = [...document.querySelectorAll('.memnew .btn')].find(x => x.textContent.trim() === 'ضيف'); if (b) b.click(); });
await new Promise(r => setTimeout(r, 600));
// delete the second anchor
await p.evaluate(() => { const rows = [...document.querySelectorAll('.memrow')]; const r = rows[1]; const btns = r ? r.querySelectorAll('.mbtn') : []; if (btns[1]) btns[1].click(); });
await new Promise(r => setTimeout(r, 500));
const after = await p.evaluate(() => ({ rows: [...document.querySelectorAll('.memrow .memtxt')].map(x => x.textContent), preview: document.querySelector('.memprev')?.textContent.slice(0, 200) }));
console.log('after add+delete:', JSON.stringify(after, null, 1));
await p.screenshot({ path: '/tmp/mem-page-2.png' });
await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
await new Promise(r => setTimeout(r, 300));
await p.screenshot({ path: '/tmp/mem-page-light.png' });
// switch off
await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
await p.evaluate(() => { const s = document.querySelector('.memsw .switch'); if (s) s.click(); });
await new Promise(r => setTimeout(r, 400));
console.log('off preview:', await p.evaluate(() => document.querySelector('.memprev')?.textContent));
console.log('memoryOn persisted:', await p.evaluate(() => JSON.parse(localStorage.getItem('ghurfa.state.v1')).memoryOn));
console.log('errors', JSON.stringify(errs));
await b.close();
