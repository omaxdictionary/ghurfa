import puppeteer from 'puppeteer-core';
import fs from 'fs';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
fs.rmSync('/tmp/frames', { recursive: true, force: true });
fs.mkdirSync('/tmp/frames', { recursive: true });
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setViewport({ width: 400, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.goto(BASE + '?z=' + Date.now(), { waitUntil: 'networkidle2' });
await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); });
await p.reload({ waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 700));
await p.evaluate(() => { const sh = document.querySelector('#sheet'); if (sh.hidden) document.querySelector('#btnSettings').click(); });
await new Promise(r => setTimeout(r, 800));
await p.evaluate(() => { const s = document.querySelector('#sheetBody'); const card = [...document.querySelectorAll('.card')].find(c => c.textContent.includes('رتم الغرفة')); if (card) s.scrollTop = card.offsetTop - 20; });
await new Promise(r => setTimeout(r, 600));
const box = await p.evaluate(() => { const card = [...document.querySelectorAll('.card')].find(c => c.textContent.includes('رتم الغرفة')); const r = card.getBoundingClientRect(); return { x: Math.max(0, r.x - 4), y: Math.max(0, r.y - 4), width: Math.min(400, r.width + 8), height: Math.min(400, r.height + 8) }; });
await p.screenshot({ path: '/tmp/motion-dark.png', clip: box });
const vals = [];
for (let v = 50; v <= 100; v += 5) vals.push(v);
for (let v = 95; v >= 0; v -= 5) vals.push(v);
for (let v = 5; v <= 50; v += 5) vals.push(v);
let i = 0;
const styles = [];
for (const v of vals) {
  const st = await p.evaluate((v) => {
    const r = document.querySelector('.range');
    r.value = String(v);
    r.dispatchEvent(new Event('input', { bubbles: true }));
    const cs = getComputedStyle(r);
    return { fill: cs.getPropertyValue('--fill').trim(), thumb: cs.getPropertyValue('--thumb').trim(), label: document.querySelector('.toneval').textContent };
  }, v);
  styles.push(st);
  await new Promise(r => setTimeout(r, 110));
  i += 1;
  await p.screenshot({ path: `/tmp/frames/f${String(i).padStart(2, '0')}.png`, clip: box });
}
console.log('frames', i);
console.log('sample styles', JSON.stringify(styles.filter((_, k) => k % 8 === 0)));
console.log('final tone in state:', await p.evaluate(() => JSON.parse(localStorage.getItem('ghurfa.state.v1')).tone));
await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
await new Promise(r => setTimeout(r, 400));
await p.screenshot({ path: '/tmp/motion-light.png', clip: box });
await p.screenshot({ path: '/tmp/motion-settings-light.png' });
await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
await new Promise(r => setTimeout(r, 300));
await p.screenshot({ path: '/tmp/motion-settings-dark.png' });
// reduced motion honoured?
const rm = await p.evaluate(() => {
  const m = matchMedia('(prefers-reduced-motion: reduce)');
  return { matches: m.matches };
});
console.log('reduced-motion in this env:', JSON.stringify(rm));
console.log('errors', JSON.stringify(errs));
await b.close();
