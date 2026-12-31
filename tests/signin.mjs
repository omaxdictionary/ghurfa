import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage();
await p.setViewport({ width: 400, height: 880, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = [];
p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(() => localStorage.clear());
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await sleep(900);
// open settings -> the accounts dialog is inside settings; call it directly the way the app does
await p.evaluate(() => { const s = document.querySelector('.panelview.in .sv-head .icon-btn'); if (s) s.click(); });
await sleep(400);
await p.evaluate(() => { document.querySelector('#btnSettings').click(); });
await sleep(700);
await p.evaluate(() => {
  const btn = [...document.querySelectorAll('.card button')].find((b) => (b.textContent || '').includes('Claude'));
  if (btn) btn.click();
});
await sleep(900);
const hasDlg = await p.evaluate(() => !!document.querySelector('.dlgwrap'));
console.log('dialog open:', hasDlg);
await p.evaluate(() => { document.querySelector('.dlgwrap .acctadd').click(); });
await sleep(500);
console.log('form shown:', await p.evaluate(() => { const f = document.querySelector('.acctform'); return f ? !f.hidden : null; }));
console.log('line:', await p.evaluate(() => (document.querySelector('.acctform .hintline') || {}).textContent));
console.log('email disabled:', await p.evaluate(() => (document.querySelector('.acctform input') || {}).disabled));
console.log('go disabled:', await p.evaluate(() => (document.querySelector('.acctform .frow .btn') || {}).disabled));
await p.screenshot({ path: '/workspace/shots/out/A1-acct-noext.png' });
// now with an extension present that can sign in
await p.evaluate(() => {
  window.__ghurfaClaude = {
    _accs: [],
    accounts() { return this._accs; },
    keyFor(id) { return 'sk-ant-acct-' + id; },
    async signIn(email) { this._accs.push({ id: 'a1', label: email.split('@')[0], email, ok: true, remaining: { used: 10, total: 100 } }); },
    remove(id) { this._accs = this._accs.filter((a) => a.id !== id); }
  };
});
await p.evaluate(() => { document.querySelector('.dlgwrap .acctadd').click(); });
await sleep(300);
await p.evaluate(() => { document.querySelector('.dlgwrap .acctadd').click(); });
await sleep(400);
console.log('line with ext:', await p.evaluate(() => (document.querySelector('.acctform .hintline') || {}).textContent));
await p.evaluate(() => {
  const inp = document.querySelector('.acctform input');
  inp.value = 'omar@example.com';
  inp.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('.acctform .frow .btn').click();
});
await sleep(2500);
console.log('accounts after sign-in:', await p.evaluate(() => document.querySelectorAll('.acctcard').length));
console.log('errors:', errs.slice(0, 4));
await p.screenshot({ path: '/workspace/shots/out/A2-acct-signedin.png' });
await b.close();
