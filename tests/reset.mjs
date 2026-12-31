import puppeteer from 'puppeteer-core';
import fs from 'fs';
const SRC = '/tmp/serve';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const safe = async (fn, tries = 6) => {
  for (let i = 0; i < tries; i++) {
    try { return await fn(); } catch (e) { await sleep(800); }
  }
  return 'unreadable';
};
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
// 1. he is on v58 with its worker installed
await p.goto('http://127.0.0.1:8124/', { waitUntil: 'load' });
await p.evaluate(() => localStorage.setItem('ghurfa.state.v1', JSON.stringify({ keys: { groq: 'gsk_TEST' }, members: [], messages: [], room: 'r1' })));
await sleep(2500);
console.log('stuck phone caches:', await safe(() => p.evaluate(() => caches.keys())));
console.log('stuck phone build:', await safe(() => p.evaluate(() => (document.querySelector('#roomSub') || {}).textContent || '(no build shown, old build)')));
// 2. the new files are on the server now
fs.rmSync(SRC, { recursive: true, force: true });
fs.cpSync('/tmp/newbuild', SRC, { recursive: true });
// 3. the one step: he opens /reset.html
await p.goto('http://127.0.0.1:8124/reset.html', { waitUntil: 'load' });
await sleep(700);
await p.screenshot({ path: '/workspace/shots/out/R1-reset-page.png' });
console.log('on the kill page:', await safe(() => p.evaluate(() => document.querySelector('#build').textContent)));
await sleep(7000);
console.log('after the kill page: url =', p.url().replace(/\?.*/, '?…'));
console.log('after the kill page: caches =', await safe(() => p.evaluate(() => caches.keys())));
console.log('after the kill page: build on screen =', await safe(() => p.evaluate(() => (document.querySelector('#roomSub') || {}).textContent || 'none')));
console.log('after the kill page: controlled by a worker =', await safe(() => p.evaluate(() => !!navigator.serviceWorker.controller)));
await p.screenshot({ path: '/workspace/shots/out/R2-after-reset.png' });
await b.close();
