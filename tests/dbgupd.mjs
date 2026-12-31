import puppeteer from 'puppeteer-core';
import fs from 'fs';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
const reqs=[]; p.on('response', r=>{ const u=r.url(); if(/models|generativelanguage|openrouter|groq|anthropic/.test(u)) reqs.push(r.status()+' '+u.slice(0,90)); });
fs.writeFileSync('/tmp/update-root.txt','/tmp/oldbuild');
await p.goto('http://127.0.0.1:8231/',{waitUntil:'networkidle2'});
await p.evaluate(async()=>{ localStorage.clear(); });
await p.reload({waitUntil:'networkidle2'}); await new Promise(r=>setTimeout(r,500));
await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  s.keys={gemini:'AIzaSEEDED1',groq:'gsk_seeded2',openrouter:'sk-or-seeded3',anthropic:''};
  s.members=[]; for(let i=0;i<88;i++){s.members.push({id:'m'+i,name:'عضو '+(i+1),provider:['gemini','groq','openrouter','anthropic'][i%4],model:'x'+i,family:'other',color:'#5B8DEF'});}
  localStorage.setItem('ghurfa.state.v1', JSON.stringify(s)); });
await p.reload({waitUntil:'networkidle2'}); await new Promise(r=>setTimeout(r,2500));
const after = await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ghurfa.state.v1'));
  return {n:s.members.length, extra:s.members.filter(m=>!String(m.id).startsWith('m')).map(m=>m.provider+'/'+m.model)};});
console.log(JSON.stringify(after,null,1)); console.log(reqs.join('\n'));
await b.close();
