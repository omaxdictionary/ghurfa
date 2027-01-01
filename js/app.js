// ===== الغرفة: UI + chat engine =====
import {
  state, save, COLORS, PROVIDER_ORDER, DEFAULT_MODELS, makeMember, memberById,
  hasKey, keysFor, addMessage, findMessage, formatTime, formatDay, resetAll,
  usedToday, recordUse, setLimit, getLimit, bumpLocal, localWindow, pacificDay,
  FAMILIES, familyOf
} from './store.js';
import { PROVIDERS, QUOTA, listModels, streamReply, friendlyError, testKey, prettyModelName, readKeyUsage, effortOf } from './providers.js';
import { LOGOS, logoKey, KNOWN_BRANDS } from './logos.js';
import { putBlob, getBlob, prepareImage, blobToDataUrl, readText, isTextFile, MAX_IMAGE_BYTES, MAX_TEXT_BYTES } from './files.js';
import { saveKeysToRoom, postUserMessage, readTasks, claimTask, reportTask } from './supabase-room.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICON = {
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M16 19v-1.5a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V19"/><circle cx="9" cy="7" r="3.2"/><path d="M17.5 14.2a4 4 0 0 1 4.5 4V19"/><path d="M15.6 4.2a3.2 3.2 0 0 1 0 6"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.1"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.56V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.56-1.1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.56V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V10a1.7 1.7 0 0 0 1.56 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13"/><path d="M12 5l7 7-7 7"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="7" width="10" height="10" rx="2.5"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5.5c0 4.3-2.9 7.9-7 9.5-4.1-1.6-7-5.2-7-9.5V6z"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/></svg>',
  mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M17 9l4 6M21 9l-4 6"/></svg>',
  sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
  reply: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h9a7 7 0 0 1 7 7v3"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg>',
  key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="4"/><path d="M11 11l8 8M16 16l2-2M19 19l2-2"/></svg>',
  file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.7l1.2-2h7.2l1.2 2h1.7A2.5 2.5 0 0 1 21 8.5v9A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.4"/></svg>',
  image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M21 16l-5-5-6 6"/></svg>',
  install: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v11"/><path d="M8 11l4 4 4-4"/><path d="M4 19h16"/></svg>',
  board: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3.5" width="16" height="17" rx="2.6"/><path d="M8.5 9h7"/><path d="M8.5 13h7"/><path d="M8.5 17h4"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>',
  panelSide: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.6"/><path d="M14.5 4v16"/><path d="M8.5 9.5L11 12l-2.5 2.5"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
  gauge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.2 17.5a9 9 0 1 1 15.6 0"/><path d="M12 13.5l4.2-4.6"/><circle cx="12" cy="14" r="1.4" fill="currentColor" stroke="none"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/></svg>'
};

const dom = {
  messages: $('#messages'),
  strip: $('#memberStrip'),
  input: $('#input'),
  send: $('#btnSend'),
  targetRow: $('#targetRow'),
  roomName: $('#roomName'),
  roomSub: $('#roomSub'),
  sheet: $('#sheet'),
  sheetBody: $('#sheetBody'),
  sheetTitle: $('#sheetTitle'),
  scrim: $('#scrim'),
  toasts: $('#toasts'),
  jump: $('#jumpBtn')
};

let activeTarget = 'all';
let mentions = [];
let streaming = null; // {controller, messageId}
let installPrompt = null;
let typingSet = new Set();
let roundPos = 0;      // which member of the round is answering now
let roundLen = 0;      // how many are in this round at all
let roundResting = new Set();   // members left alone this round: model gone or resting
let typingOpen = false;
let pendingReply = null;
let pendingFile = null;
let openSheetClose = null;




function isImageModel(member) {
  return !!member && /image|imagen|nano-banana|dall-?e|flux|stable-diffusion|sdxl/i.test(String(member.model || ''));
}

const imgSteps = new Map();

function imageFrame(member) {
  const wrap = el('div', 'imgwrap');
  const colour = member ? member.color : 'var(--accent)';
  const state = el('div', 'imgstate');
  const dot = el('span', 'imgstatedot');
  dot.style.setProperty('--c', colour);
  const label = el('span', 'imgstatetext', 'جار إنشاء الصورة…');
  state.append(dot, label);
  const frame = el('div', 'imgframe');
  frame.dataset.step = '0';
  const tint = el('div', 'imgtint');
  tint.style.setProperty('--c', colour);
  const img = el('img', 'imgreal');
  img.alt = 'صورة';
  const dots = el('div', 'imghalftone');
  const sheen = el('div', 'imgsheen');
  const wave = el('div', 'imgwave');
  frame.append(tint, img, dots, wave, sheen);
  wrap.append(state, frame);
  return wrap;
}

function stopImgSteps(id) {
  const t = imgSteps.get(id);
  if (t) clearTimeout(t);
  imgSteps.delete(id);
}

// the tint sharpens in steps so the wait is never a frozen box
function startImgSteps(id, frame, label) {
  stopImgSteps(id);
  if (!frame) return;
  const gaps = [2600, 3000, 3600];
  let step = 0;
  const advance = () => {
    step += 1;
    frame.dataset.step = String(Math.min(3, step));
    if (label) {
      if (step === 2) label.textContent = 'لسه بيشتغل على التفاصيل…';
      if (step === 3) label.textContent = 'الصورة بتاخد وقت…';
    }
    if (step < 3) imgSteps.set(id, setTimeout(advance, gaps[step] || 3600));
    else imgSteps.delete(id);
  };
  imgSteps.set(id, setTimeout(advance, gaps[0]));
}

function fitFrame(frame, img) {
  const w = frame.clientWidth || 240;
  const ar = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1;
  const h = Math.round(w / ar);
  const from = frame.clientHeight || h;
  frame.style.height = `${from}px`;
  requestAnimationFrame(() => { frame.style.height = `${h}px`; });
  setTimeout(() => { frame.style.height = ''; frame.style.aspectRatio = String(ar); }, 480);
}

// the picture arrives inside the same frame, blurred, then resolves
function revealImage(msg) {
  return new Promise((res) => {
    const wrap = dom.messages.querySelector(`.msg[data-id="${msg.id}"] .imgwrap`);
    const frame = wrap && wrap.querySelector('.imgframe');
    if (!frame) { res(); return; }
    const img = wrap.querySelector('.imgreal');
    const state = wrap.querySelector('.imgstate');
    const label = wrap.querySelector('.imgstatetext');
    stopImgSteps(msg.id);
    frame.dataset.step = '3';
    let settled = false;
    const finish = () => { if (settled) return; settled = true; res(); };
    img.onload = () => {
      if (img.naturalWidth) { msg.imageW = img.naturalWidth; msg.imageH = img.naturalHeight; }
      frame.classList.add('has-real');
      if (label) label.textContent = 'بتوضح دلوقتي…';
      requestAnimationFrame(() => requestAnimationFrame(() => {
        frame.classList.add('settled');
        fitFrame(frame, img);
        setTimeout(() => {
          if (state) { state.classList.add('out'); setTimeout(() => state.remove(), 380); }
        }, 880);
        setTimeout(finish, 1300);
      }));
    };
    img.onerror = finish;
    img.src = msg.image;
    setTimeout(finish, 4500);
  });
}

function imageFrameDone(m, member) {
  const wrap = imageFrame(member);
  const frame = wrap.querySelector('.imgframe');
  const img = wrap.querySelector('.imgreal');
  const state = wrap.querySelector('.imgstate');
  if (state) state.remove();
  frame.dataset.step = '3';
  if (m.imageW && m.imageH) frame.style.aspectRatio = String(m.imageW / m.imageH);
  frame.classList.add('has-real', 'settled');
  img.src = m.image;
  if (!(m.imageW && m.imageH)) {
    img.onload = () => {
      if (img.naturalWidth) { frame.style.aspectRatio = String(img.naturalWidth / img.naturalHeight); m.imageW = img.naturalWidth; m.imageH = img.naturalHeight; }
    };
  }
  return wrap;
}

/* ---------- room director: who answers, and in what register ---------- */
const BUILD = 'ghurfa-v63';
const BUILD_SHORT = BUILD.replace('ghurfa-', '');

const RX_TECH = /كود|برمج|api|خطأ|ايرور|error|داتا|قاعدة بيانات|سيرفر|أداء|اداء|سبيد|تست|ديبلوي|باگ|bug|موديل|توكن|مفتاح|منطق|رياض|معادل|تحليل|أرشكتشر|دالة|function/i;
const RX_BREADTH = /قارن|مقارنة|أفضل|افضل|ولا |فرق|ليه|إزاي|ازاي|كيف|خطة|خطط|تنظيم|استراتيج|رأيك|رايك|اقترح|شامل|مميزات|عيوب|كل حاجة|أكتر من|اكتر من/i;
const RX_PLAY = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]|هزار|نكتة|بهزر|بضحك|يا شباب|ياشباب|ههه+|جامد|فشيخ|عبيط|ياض|يابا/iu;
const RX_EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;

function emojiCount(t) {
  return (String(t || '').match(RX_EMOJI) || []).length;
}

function roomRegister() {
  const recent = state.messages.filter((m) => m.role === 'user' && m.text).slice(-3);
  const txt = recent.map((m) => m.text).join(' ');
  const emo = emojiCount(txt);
  const laugh = /ههه|😂|🤣|😅/.test(txt);
  return { emo, playful: emo >= 2 || laugh };
}

function memberStrength(m) {
  return `${m.persona || ''} ${m.voice || ''} ${m.quirk || ''} ${m.task || ''}`;
}

function scoreMember(m, text, words) {
  const own = memberStrength(m).toLowerCase();
  let score = 0;
  for (const w of words) if (w.length > 3 && own.includes(w)) score += 2;
  if (RX_TECH.test(text) && /كود|برمج|تقني|دقيق|تفاصيل|تحليل|منطق/.test(own)) score += 3;
  if (RX_BREADTH.test(text) && /خطة|تنظيم|ترتيب|عملية|عملي|أفكار|افكار/.test(own)) score += 2;
  if (roomRegister().playful && /هزار|خفيف|دم|ضحك|مرح/.test(own)) score += 2;
  // who spoke least recently gets a nudge, so the same one does not carry the room
  const idx = state.messages.map((x) => x.memberId).lastIndexOf(m.id);
  const turns = state.messages.filter((x) => x.role === 'member').length;
  if (idx < 0) score += 1.5;
  else {
    const since = state.messages.length - idx;
    if (since > 4) score += 1;
  }
  return score + ((m.id.length + turns) % 3) * 0.01;
}

// one, two or three members at most, chosen by what the message actually is
// ready = a saved key, or a claude.ai account behind it
function memberReady(m) {
  return !!(m && (m.acctId || hasKey(m.provider)));
}

function directRoom(text) {
  const pool = state.members.filter((m) => !m.muted && m.role !== 'moderator' && m.perm?.autoReply !== false && memberReady(m));
  if (!pool.length) return [];
  const t = String(text || '');
  const len = t.trim().length;
  const emo = emojiCount(t);
  const play = RX_PLAY.test(t);
  const tech = RX_TECH.test(t);
  const broad = RX_BREADTH.test(t);
  const questions = (t.match(/\?|؟/g) || []).length;

  const hits = (re) => (t.match(new RegExp(re.source, 'giu')) || []).length;
  const techN = hits(RX_TECH);
  const broadN = hits(RX_BREADTH);
  const playN = hits(RX_PLAY);
  let want = 1;
  if (state.strict) want = 1;
  else if (playN) want = (len > 70 || emo >= 3) ? 2 : 1;
  else if (techN && techN >= broadN) want = 1;
  else if (broadN) want = 2;
  else if (questions >= 2) want = 2;
  else if (len > 160) want = 2;
  want = Math.max(1, Math.min(want, pool.length, 3));

  const words = t.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 3);
  const ranked = pool
    .map((m) => ({ m, score: scoreMember(m, t, words) }))
    .sort((a, b) => b.score - a.score);
  return ranked.slice(0, want).map((x) => x.m);
}

/* ---------- attachments ---------- */
function renderAttachBar() {
  const bar = $('#attachBar');
  bar.innerHTML = '';
  if (!pendingFile) { bar.hidden = true; return; }
  bar.hidden = false;
  const f = pendingFile;
  if (f.kind === 'image') {
    const img = el('img', 'abthumb');
    img.src = URL.createObjectURL(f.blob);
    bar.appendChild(img);
  } else {
    const ic = el('span', 'abico');
    ic.innerHTML = ICON.file;
    bar.appendChild(ic);
  }
  const txt = el('div', 'abtxt');
  const kb = Math.max(1, Math.round((f.kind === 'image' ? f.blob.size : f.size) / 1024));
  txt.innerHTML = `<b>${esc(f.name)}</b><span>${f.kind === 'image' ? `${f.w}×${f.h} · ${kb} كيلو` : `ملف نصي · ${kb} كيلو`}</span>`;
  const x = el('button', 'icon-btn ghost rbclose');
  x.innerHTML = ICON.close;
  x.setAttribute('aria-label', 'شيل المرفق');
  x.onclick = () => { pendingFile = null; renderAttachBar(); setSendState(); };
  bar.append(txt, x);
}

function pickFile(kind) {
  const inp = document.createElement('input');
  inp.type = 'file';
  if (kind === 'camera') { inp.accept = 'image/*'; inp.setAttribute('capture', 'environment'); }
  else if (kind === 'gallery') { inp.accept = 'image/*'; }
  else { inp.accept = 'image/*,text/*,.txt,.md,.csv,.json,.js,.html,.css,.py,.yml,.yaml,.xml,.sql,.log'; }
  inp.style.display = 'none';
  document.body.appendChild(inp);
  inp.onchange = async () => {
    const f = inp.files && inp.files[0];
    inp.remove();
    if (f) await takeFile(f);
  };
  inp.click();
}

async function takeFile(file) {
  try {
    if (String(file.type).startsWith('image/')) {
      const prep = await prepareImage(file);
      pendingFile = { kind: 'image', blob: prep.blob, w: prep.w, h: prep.h, name: file.name || 'صورة', size: prep.blob.size };
    } else if (isTextFile(file)) {
      const text = await readText(file);
      pendingFile = { kind: 'text', text, name: file.name, size: file.size };
    } else {
      toast('مش قادر أقرا النوع ده. صور أو ملفات نصية بس.', 'err');
      return;
    }
    renderAttachBar();
    setSendState();
  } catch (e) {
    toast((e && e.message) || 'مش قادر أجهز الملف', 'err');
  }
}

function openAvatarPicker() {
  const box = el('div');
  for (const [ic, title, sub, kind] of [
    [ICON.camera, 'الكاميرا', 'صوّر دلوقتي', 'camera'],
    [ICON.image, 'معرض الصور', 'اختار صورة من جهازك', 'gallery']
  ]) {
    const b = el('button', 'btn block attrow');
    b.innerHTML = `<span class="attrow-ic">${ic}</span><span class="attrow-t"><b>${esc(title)}</b><em>${esc(sub)}</em></span>`;
    b.onclick = () => { closeSheet(); setTimeout(() => pickAvatarFile(kind), 180); };
    box.appendChild(b);
  }
  if (state.owner.avatarId) {
    const rm = el('button', 'btn sm block', 'شيل الصورة');
    rm.style.marginTop = '10px';
    rm.onclick = () => {
      state.owner.avatarId = null;
      save(true);
      closeSheet();
      renderAll();
      openSettings();
      toast('الصورة اتشالت');
    };
    box.appendChild(rm);
  }
  box.appendChild(el('div', 'uqnote', 'الصورة بتتصغّر على جهازك قبل ما تتحفظ، ومش بتترفع على أي سيرفر.'));
  openSheet('صورتك', box);
}

function pickAvatarFile(kind) {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'image/*';
  if (kind === 'camera') inp.setAttribute('capture', 'user');
  inp.style.display = 'none';
  document.body.appendChild(inp);
  inp.onchange = async () => {
    const f = inp.files && inp.files[0];
    inp.remove();
    if (f) await setOwnerAvatar(f);
  };
  inp.click();
}

function openAttach() {
  const box = el('div');
  const rows = [
    [ICON.camera, 'الكاميرا', 'صوّر دلوقتي', () => pickFile('camera')],
    [ICON.image, 'معرض الصور', 'اختار صورة من جهازك', () => pickFile('gallery')],
    [ICON.file, 'ملفات', 'ملف نصي أو مستند مقروء', () => pickFile('files')]
  ];
  for (const [ic, title, sub, fn] of rows) {
    const b = el('button', 'btn block attrow');
    b.innerHTML = `<span class="attrow-ic">${ic}</span><span class="attrow-t"><b>${esc(title)}</b><em>${esc(sub)}</em></span>`;
    b.onclick = () => { closeSheet(); setTimeout(fn, 180); };
    box.appendChild(b);
  }
  box.appendChild(el('div', 'uqnote', `الصورة بتتصغّر على جهازك (أطول ضلع 1400 بكسل) قبل ما تتبعت، وأقصى حجم 12 ميجا. الملفات النصية لحد 200 كيلو. مفيش حاجة بتترفع على سيرفر.`));
  openSheet('إرفاق', box);
}

/* ---------- typing + reply bar ---------- */
function renderTyping() {
  const box = $('#typing');
  const ids = [...typingSet].filter((id) => memberById(id));
  box.innerHTML = '';
  if (!ids.length) { box.classList.remove('on', 'multi'); typingOpen = false; return; }
  const many = ids.length > 1;
  const first = memberById(ids[0]);
  const stack = el('span', 'tstack');
  ids.slice(0, 4).forEach((id) => {
    const a = avatar(memberById(id), 18);
    a.classList.add('tav');
    stack.appendChild(a);
  });
  box.appendChild(stack);
  if (many) box.appendChild(el('span', 'tcount', String(ids.length)));
  const dots = el('span', 'tdots' + (many ? ' neutral' : ''));
  dots.style.setProperty('--dc', first.color || 'var(--text-3)');
  dots.innerHTML = '<i></i><i></i><i></i>';
  box.appendChild(dots);
  if (many && typingOpen) box.appendChild(el('span', 'tlabel', esc(ids.map((id) => memberById(id).name).join('، '))));
  // a queue of members is not a hang: say where the round has got to
  if (roundLen > 1) box.appendChild(el('span', 'tpos', `${Math.min(roundPos + 1, roundLen)} من ${roundLen}`));
  box.classList.add('on');
  box.classList.toggle('multi', many);
  box.onclick = () => { if (!many) return; typingOpen = !typingOpen; renderTyping(); };
}

function renderReplyBar() {
  const bar = $('#replyBar');
  const q = pendingReply ? findMessage(pendingReply) : null;
  bar.innerHTML = '';
  if (!q) { bar.hidden = true; return; }
  const qm = q.memberId ? memberById(q.memberId) : null;
  const who = q.role === 'user' ? (state.owner.name || 'أنت') : (qm ? qm.name : 'عضو');
  bar.hidden = false;
  const txt = el('div', 'rbtxt');
  txt.innerHTML = `<b>رد على ${esc(who)}</b><span>${esc(String(q.text || '').slice(0, 110))}</span>`;
  const x = el('button', 'icon-btn ghost rbclose');
  x.innerHTML = ICON.close;
  x.setAttribute('aria-label', 'إلغاء الرد');
  x.onclick = () => { pendingReply = null; renderReplyBar(); };
  bar.append(txt, x);
}

function jumpToMessage(id) {
  const node = dom.messages.querySelector(`.msg[data-id="${id}"]`);
  if (!node) return;
  node.scrollIntoView({ block: 'center', behavior: 'smooth' });
  node.classList.add('hl');
  setTimeout(() => node.classList.remove('hl'), 1500);
}

/* ---------- small ui helpers ---------- */
const ID_COLOURS = ['#7C8CF8', '#6FB3A8', '#C98BD9', '#E0A458', '#7FB069', '#D97B8A', '#9B8BF4', '#5FA8D3'];
function idColour(member) {
  const src = String(member.model || member.name || '');
  let h = 0;
  for (let i = 0; i < src.length; i += 1) h = (h * 31 + src.charCodeAt(i)) % 997;
  return ID_COLOURS[h % ID_COLOURS.length];
}

function modelLabel(provider, id) {
  if (!id) return '';
  const cached = (state.models[provider] || []).find((x) => x.id === id);
  return cached ? (cached.label || prettyModelName(id)) : prettyModelName(id);
}

function initial(name) {
  const n = String(name || '?').trim();
  return n ? n[0] : '?';
}
function avatar(m, size) {
  const key = logoKey(m);
  const mark = LOGOS[key];
  const s = el('span', 'av' + (mark ? ` logo logo-${key}` : ''));
  s.style.setProperty('--c', m.color);
  if (mark) s.innerHTML = mark;
  else s.textContent = initial(m.name);
  if (size) { s.style.width = size + 'px'; s.style.height = size + 'px'; }
  return s;
}
// the owner's own picture, when he sets one
function ownerAvatar(size) {
  const s = el('span', 'av owner');
  s.style.setProperty('--c', 'var(--accent)');
  if (size) { s.style.width = size + 'px'; s.style.height = size + 'px'; }
  if (state.owner.avatarId) {
    const img = el('img');
    img.alt = state.owner.name || 'أنا';
    s.appendChild(img);
    getBlob(state.owner.avatarId).then((b) => { if (b) img.src = URL.createObjectURL(b); }).catch(() => {});
  } else {
    s.textContent = initial(state.owner.name || 'أنا');
  }
  return s;
}

async function setOwnerAvatar(file) {
  try {
    const prep = await prepareImage(file);
    const fid = 'owner-avatar';
    await putBlob(fid, prep.blob);
    state.owner.avatarId = fid;
    save(true);
    renderAll();
    openSettings();
    toast('صورتك اتغيرت');
  } catch (e) {
    toast((e && e.message) || 'مش قادر أجهز الصورة', 'err');
  }
}

function toast(text, kind) {
  const t = el('div', 'toast' + (kind === 'err' ? ' err' : ''), esc(text));
  dom.toasts.appendChild(t);
  setTimeout(() => {
    t.style.transition = 'opacity .25s, transform .25s';
    t.style.opacity = '0';
    t.style.transform = 'translateY(8px)';
    setTimeout(() => t.remove(), 260);
  }, kind === 'err' ? 4200 : 2400);
}

/* ---------- header + strip ---------- */
function renderHeader() {
  dom.roomName.textContent = 'الغرفة';
  const live = state.members.filter((m) => !m.muted);
  const muted = state.members.length - live.length;
  const nAll = state.members.length;
  const parts = [nAll === 1 ? 'عضو واحد' : `${nAll} أعضاء`];
  parts.push(BUILD_SHORT);
  if (muted) parts.push(`${muted} مكتوم`);
  if (!state.members.some((m) => memberReady(m))) parts.push('محتاج مفتاح');
  dom.roomSub.textContent = parts.join(' · ');
  document.documentElement.dataset.theme = state.theme === 'system'
    ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
    : state.theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', document.documentElement.dataset.theme === 'light' ? '#F4F3F0' : '#0A0B0D');
}

function renderStrip() {
  dom.strip.innerHTML = '';
  // who spoke last comes first; the rest live behind the count
  const recent = [];
  for (const m of [...state.messages].reverse()) {
    if (m.memberId && !recent.includes(m.memberId)) recent.push(m.memberId);
  }
  const ordered = [...state.members].sort((a, b) => {
    const ia = recent.indexOf(a.id);
    const ib = recent.indexOf(b.id);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
  });
  const shown = ordered.slice(0, 4);
  for (const m of shown) {
    const chip = el('button', 'chip' + (m.muted ? ' muted' : ' on'));
    chip.style.setProperty('--c', m.color);
    chip.append(avatar(m), dotFor(m), el('span', null, esc(m.name)));
    if (m.role === 'moderator') chip.append(el('span', 'tag', 'مشرف'));
    chip.onclick = () => openEditMember(m.id);
    dom.strip.appendChild(chip);
  }
  if (state.members.length > shown.length) {
    const more = el('button', 'chip add', `+${state.members.length - shown.length}`);
    more.onclick = openMembers;
    dom.strip.appendChild(more);
  }
}

/* ---------- messages ---------- */
function markdownish(text) {
  let s = esc(text);
  s = s.replace(/```([a-z0-9+#-]*)\n?([\s\S]*?)```/gi, (_, lang, code) => `<pre><code>${code.replace(/\n$/, '')}</code></pre>`);
  s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (_, pre, url) => `${pre}<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`);
  return s;
}

// A long answer is not a wall: it shows its beginning, fades at the cut, and one tap opens it.
// Same rule in the chat and on the work board, so nothing long is either hidden or dumped.
// A reply that starts repeating itself is cut at the first repeat. A member that rambles the
// same sentence over and over makes the whole room look fake, so this runs on the text as it
// arrives, not after the fact, and it is honest about it: the cut is marked under the message.
function loopCut(text) {
  const t = String(text || '');
  if (t.length < 100) return -1;
  const parts = [];
  const re = /[^.!?؟\n]+[.!?؟\n]*/g;
  let m;
  while ((m = re.exec(t))) {
    const s = m[0].replace(/\s+/g, ' ').trim();
    if (s) parts.push({ s, i: m.index });
  }
  for (let i = 2; i < parts.length; i += 1) {
    const a = parts[i - 2].s;
    if (a.length >= 12 && a === parts[i - 1].s && a === parts[i].s) return parts[i - 1].i;   // keep one copy, cut the repeat
  }
  // a long stretch pasted twice in a row counts too, which is what a model does when it loses the thread
  const half = Math.floor(t.length / 2);
  if (half > 90) {
    const tail = t.slice(-half).replace(/\s+/g, ' ').trim();
    const before = t.slice(-half * 2, -half).replace(/\s+/g, ' ').trim();
    if (tail && before && tail.slice(0, 90) === before.slice(0, 90)) return t.length - half;
  }
  return -1;
}

function maybeExpand(node, host, raw, max) {
  const limit = max || 320;
  if (String(raw || '').trim().length <= limit) return;
  node.classList.add('clamped');
  const btn = el('button', 'morebtn', 'عرض المزيد');
  btn.onclick = (ev) => {
    ev.stopPropagation();
    const stillClamped = node.classList.toggle('clamped');
    btn.textContent = stillClamped ? 'عرض المزيد' : 'عرض أقل';
  };
  host.appendChild(btn);
}

function msgNode(m) {
  const member = m.memberId ? memberById(m.memberId) : null;
  const mine = m.role === 'user';
  const wrap = el('div', 'msg' + (mine ? ' me' : '') + (m.status === 'error' ? ' error' : '') + (m.status === 'fail' ? ' failmsg' : ''));
  wrap.dataset.id = m.id;
  if (member) {
    wrap.style.setProperty('--c', member.color);
    const key = logoKey(member);
    if (KNOWN_BRANDS.has(key)) wrap.classList.add('brand-' + key);
    else wrap.style.setProperty('--brand', idColour(member));
  }

  let av;
  if (mine) {
    av = ownerAvatar();
  } else if (member) {
    av = avatar(member);
  } else {
    av = el('span', 'av', '?');
    av.style.setProperty('--c', 'var(--text-3)');
  }
  wrap.appendChild(av);

  const body = el('div', 'body');
  const head = el('div', 'head');
  const name = el('span', 'name', esc(mine ? (state.owner.name || 'أنت') : (member ? member.name : m.name || 'عضو')));
  if (!mine) head.appendChild(dotFor(member));
  head.appendChild(name);
  if (member && member.acctId && m.model) head.appendChild(el('span', 'tag accttag', prettyModelName(m.model)));
  if (member && member.role === 'moderator') head.appendChild(el('span', 'tag', 'مشرف'));
  if (member && member.muted) head.appendChild(el('span', 'tag', 'مكتوم'));
  if (m.byOperator) head.appendChild(el('span', 'tag', 'بصلاحية المشرف'));

  head.appendChild(el('span', 'time', formatTime(m.ts)));
  if (String(m.text || '').trim()) {
    const cp = el('button', 'msgcopy');
    cp.innerHTML = ICON.copy;
    cp.setAttribute('aria-label', 'انسخ الرسالة');
    cp.title = 'انسخ';
    cp.onclick = async (ev) => {
      ev.stopPropagation();
      const text = String(m.text || '').trim();
      if (await copyText(text)) {
        cp.classList.add('done');
        cp.innerHTML = ICON.check;
        toast('اتنسخ');
        setTimeout(() => { cp.classList.remove('done'); cp.innerHTML = ICON.copy; }, 1400);
      } else {
        copySheet(text);
      }
    };
    head.appendChild(cp);
  }
  body.appendChild(head);

  if (member && m.model) {
    const sub = el('div', 'modelsub', esc(`${m.model} · ${PROVIDERS[member.provider]?.short || member.provider}`));
    sub.setAttribute('dir', 'ltr');
    body.appendChild(sub);
  }

  if (m.replyTo) {
    const q = findMessage(m.replyTo);
    if (q) {
      const qm = q.memberId ? memberById(q.memberId) : null;
      const who = q.role === 'user' ? (state.owner.name || 'أنت') : (qm ? qm.name : 'عضو');
      const quote = el('div', 'quote');
      quote.innerHTML = `<b>${esc(who)}</b> · ${esc(String(q.text || '').slice(0, 120))}`;
      quote.onclick = () => jumpToMessage(q.id);
      body.appendChild(quote);
    }
  }

  if (m.file && m.file.kind === 'image' && m.file.id) {
    const box = el('div', 'msgimg');
    const img = el('img');
    img.alt = m.file.name || 'صورة';
    box.appendChild(img);
    body.appendChild(box);
    getBlob(m.file.id).then((b) => { if (b) img.src = URL.createObjectURL(b); }).catch(() => {});
  } else if (m.file && m.file.kind === 'text') {
    const chip = el('div', 'filechip');
    chip.innerHTML = ICON.file + `<span>${esc(m.file.name)}</span><em>${Math.max(1, Math.round(m.file.size / 1024))} كيلو</em>`;
    body.appendChild(chip);
  }

  if (m.status === 'streaming' && !isImageModel(member)) {
    const live = el('div', 'live');
    const dot = el('span', 'livedot');
    const label = el('span', 'livelabel', esc(m.text ? 'بيكتب…' : 'بيفكر…'));
    const meta = el('span', 'livemeta', m.text ? `${m.text.length} حرف` : '');
    const chev = el('span', 'livechev', '⌄');
    live.append(dot, label, meta, chev);
    const steps = el('div', 'livesteps');
    steps.hidden = true;
    const paintSteps = () => {
      steps.innerHTML = '';
      for (const st of (m.steps || [])) {
        const row = el('div', 'livestep');
        row.innerHTML = `<span class="lst">${formatTime(st.t)}</span><span>${esc(st.label)}</span>`;
        steps.appendChild(row);
      }
    };
    live.onclick = () => {
      steps.hidden = !steps.hidden;
      if (!steps.hidden) paintSteps();
      live.classList.toggle('open', !steps.hidden);
    };
    body.append(live, steps);
  }

  if (m.status === 'streaming' && !m.image && isImageModel(member)) {
    const iw = imageFrame(member);
    body.appendChild(iw);
    startImgSteps(m.id, iw.querySelector('.imgframe'), iw.querySelector('.imgstatetext'));
  }

  const text = el('div', 'text');
  if (m.status === 'fail') {
    text.appendChild(failNode(m));
  } else if (m.status === 'streaming' && !m.text && !isImageModel(member)) {
    const dots = el('span', 'dots');
    dots.style.setProperty('--c', member ? member.color : 'var(--text-3)');
    dots.innerHTML = '<i></i><i></i><i></i>';
    text.appendChild(dots);
  } else if (m.status === 'error') {
    text.textContent = m.error || 'حصل خطأ.';
  } else if (m.file && m.file.kind === 'text') {
    const cut = String(m.text || '').slice(0, 500);
    text.innerHTML = markdownish(cut) + (String(m.text || '').length > 500 ? '<div class="uqnote">… باقي الملف واصل للعضو كامل.</div>' : '');
  } else if (m.image) {
    text.appendChild(imageFrameDone(m, member));
    if (m.text) text.appendChild(el('div', 'imgcap', esc(m.text)));
  } else {
    text.innerHTML = markdownish(m.text || '');
  }
  body.appendChild(text);
  if (m.status === 'error' && member) {
    const again = el('button', 'btn sm retryline', 'جرّب تاني');
    again.onclick = () => retryMember(m);
    body.appendChild(again);
  }
  if (m.status === 'done') maybeExpand(text, body, m.text, 320);
  if (m.noImage && m.status === 'done') {
    body.appendChild(el('div', 'imgcap', 'الموديل مردّش بصورة — ده رده بالكلام.'));
  }
  if (m.loop) body.appendChild(el('div', 'loopnote', 'الرد كان بيكرر نفسه، فاتقص عند أول تكرار.'));

  if (m.status === 'done') {
    const meta = el('div', 'meta');
    const more = el('button', 'more', '···');
    more.setAttribute('aria-label', 'خيارات');
    more.onclick = () => openMessageActions(m.id);
    meta.appendChild(more);
    body.appendChild(meta);
  }

  wrap.appendChild(body);

  let press = null;
  const startPress = (e) => {
    if (e.target.closest('button, a, .quote')) return;
    clearTimeout(press);
    press = setTimeout(() => { press = null; openMessageActions(m.id); }, 450);
  };
  const cancelPress = () => { clearTimeout(press); press = null; };
  wrap.addEventListener('touchstart', startPress, { passive: true });
  wrap.addEventListener('touchend', cancelPress);
  wrap.addEventListener('touchmove', cancelPress, { passive: true });
  wrap.addEventListener('mousedown', startPress);
  wrap.addEventListener('mouseup', cancelPress);
  wrap.addEventListener('mouseleave', cancelPress);
  wrap.addEventListener('contextmenu', (e) => { e.preventDefault(); openMessageActions(m.id); });
  // a long press is the phone's own way to a message menu; a short tap must stay a tap
  let holdTimer = null;
  let holdFrom = null;
  const cancelHold = () => { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } holdFrom = null; };
  wrap.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    if (e.target.closest('a, button')) return;
    holdFrom = { x: e.clientX, y: e.clientY };
    holdTimer = setTimeout(() => { holdTimer = null; openMessageActions(m.id); }, 550);
  });
  wrap.addEventListener('pointermove', (e) => {
    if (!holdFrom) return;
    if (Math.abs(e.clientX - holdFrom.x) > 10 || Math.abs(e.clientY - holdFrom.y) > 10) cancelHold();
  });
  wrap.addEventListener('pointerup', cancelHold);
  wrap.addEventListener('pointercancel', cancelHold);
  return wrap;
}

function noticeNode(n) {
  const node = el('div', 'notice');
  node.innerHTML = ICON.shield + `<div><b>${esc(n.title || 'إجراء')}</b> — ${esc(n.text || '')}</div>`;
  const fn = n.undo ? noticeUndo.get(n.undo) : null;
  if (fn) {
    const u = el('button', 'undo', 'تراجع');
    u.onclick = () => {
      fn();
      const i = state.messages.findIndex((x) => x.id === n.id);
      if (i >= 0) state.messages.splice(i, 1);
      noticeUndo.delete(n.undo);
      save();
      renderAll();
    };
    node.appendChild(u);
  }
  return node;
}

let lastDayKey = '';
function renderMessages() {
  for (const st of pacers.values()) if (st.resolve) st.resolve();
  pacers.clear();
  for (const t of imgSteps.values()) if (t) clearTimeout(t);
  imgSteps.clear();
  const atBottom = isAtBottom();
  dom.messages.innerHTML = '';
  lastDayKey = '';
  const msgs = state.messages;
  if (!msgs.length) {
    dom.messages.appendChild(emptyState());
    return;
  }
  for (const m of msgs) {
    const dk = new Date(m.ts).toDateString();
    if (dk !== lastDayKey) {
      lastDayKey = dk;
      dom.messages.appendChild(el('div', 'day', esc(formatDay(m.ts))));
    }
    if (m.role === 'notice') continue;
      dom.messages.appendChild(msgNode(m));
  }
  const ls = state.leaderState;
  if (ls && ls.ok === false && ls.error) {
    const line = el('div', 'leaderline');
    line.appendChild(el('span', null, esc(String(ls.error).slice(0, 300))));
    line.appendChild(el('b', null, 'شيل'));
    line.title = 'القائد مالوش رد — السطر ده بيتشال لما تدوس عليه';
    line.onclick = () => { state.leaderState = null; renderMessages(); };
    dom.messages.appendChild(line);
  }
  if (atBottom) scrollToBottom(false);
}

function emptyState() {
  const box = el('div', 'empty');
  const face = el('div', 'face');
  for (const m of state.members.slice(0, 4)) {
    const a = avatar(m);
    face.appendChild(a);
  }
  box.appendChild(face);
  box.appendChild(el('h3', null, 'الغرفة فاضية'));
  box.appendChild(el('p', null, 'اكتب أي حاجة، وكل الأعضاء اللي مش مكتومين هيردوا عليك. تقدر توجّه الرسالة لعضو واحد بس، أو تخلّي عضو يرد على رسالة عضو تاني.'));
  const hints = el('div', 'hints');
  const noKey = !hasKey('gemini') && !hasKey('groq') && !hasKey('openrouter') && !hasKey('anthropic');
  const items = noKey
    ? [['افتح الإعدادات وحط مفتاحك', () => openSettings()]]
    : [['اسأل الغرفة سؤال', () => { dom.input.value = 'إيه أحسن طريقة أذاكر بيها؟'; dom.input.focus(); autoGrow(); }],
       ['خلّي عضوين يتناقشوا', () => { dom.input.value = 'اتناقشوا مع بعض: إيه أهم حاجة في بناء تطبيق؟'; dom.input.focus(); autoGrow(); }]];
  for (const [label, fn] of items) {
    const b = el('button', 'hint', esc(label));
    b.onclick = fn;
    hints.appendChild(b);
  }
  box.appendChild(hints);
  return box;
}

function isAtBottom() {
  const m = dom.messages;
  return m.scrollHeight - m.scrollTop - m.clientHeight < 90;
}
function scrollToBottom(smooth = true) {
  dom.messages.scrollTo({ top: dom.messages.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
}

/* ---------- memory: room topic summary + per-member self log ---------- */
const RECENT_CHARS = 900;
const ANCHOR_COUNT = 4;
const STOP = new Set(['في','من','على','عن','ان','إن','انا','أنا','احنا','إحنا','هو','هي','ده','دي','كده','ايه','إيه','يعني','بس','مع','كان','كانت','مش','لا','أيوه','ايوه','طب','طيب','لو','عشان','علشان','كل','حاجة','حاجه','الكلام','كلام','حول','بعد','قبل','دلوقتي','اللي','اللي','اللى','علي','ليه','فيه','فيها','منه','عليه','اكون','أكون','يبقى','بقى','بقي','رقم','كلام','ملاحظة','حاجات','تاني','تانية','أول','تالت','حول']);

function lineOf(m) {
  const who = m.role === 'user'
    ? (state.owner.name || 'الأدمن')
    : (memberById(m.memberId)?.name || m.name || 'عضو');
  return `${who}: ${String(m.text).replace(/\s+/g, ' ').slice(0, 100)}`;
}

function normWord(w) {
  let t = String(w).replace(/[^\p{L}\p{N}]/gu, '');
  if (t.length > 4 && t.startsWith('و')) t = t.slice(1);
  return t;
}

// phrases, not single words: two or three content words that keep coming back together
function topicsOf(rows) {
  const single = new Map();
  const multi = new Map();
  const bump = (map, k) => map.set(k, (map.get(k) || 0) + 1);
  for (const m of rows) {
    const words = String(m.text || '').split(/\s+/).map(normWord).filter(Boolean);
    const inMsg = new Set();
    for (let i = 0; i < words.length; i += 1) {
      const a = words[i];
      if (a.length < 4 || STOP.has(a) || /^\d+$/.test(a)) continue;
      if (!inMsg.has(a)) { bump(single, a); inMsg.add(a); }
      const parts = [a];
      for (let j = i + 1; j < Math.min(words.length, i + 4) && parts.length < 3; j += 1) {
        const b = words[j];
        if (b.length < 3 || STOP.has(b) || /^\d+$/.test(b)) continue;
        parts.push(b);
        const phrase = parts.join(' ');
        if (!inMsg.has(phrase)) { bump(multi, phrase); inMsg.add(phrase); }
      }
    }
  }
  const chosen = [];
  const phrases = [...multi.entries()].filter(([, n]) => n >= 2).sort((x, y) => y[1] - x[1] || y[0].length - x[0].length);
  for (const [phrase] of phrases) {
    if (chosen.length >= 8) break;
    if (chosen.some((c) => c.includes(phrase))) continue;
    chosen.push(phrase);
  }
  const words = [...single.entries()].filter(([, n]) => n >= 2).sort((x, y) => y[1] - x[1]);
  for (const [w] of words) {
    if (chosen.length >= 8) break;
    if (chosen.some((c) => c.split(' ').includes(w))) continue;
    chosen.push(w);
  }
  return chosen;
}

function buildRoomMemory() {
  const prev = state.room || {};
  const manual = Object.assign({ anchors: [], topics: [] }, prev.manual || {});
  const hide = new Set(Array.isArray(prev.hide) ? prev.hide : []);
  const rows = state.messages.filter((m) => m.role !== 'notice' && m.status === 'done' && m.text);
  const base = { manual, hide: [...hide], at: Date.now(), turns: rows.length };
  if (!rows.length) {
    state.room = Object.assign(base, { anchors: manual.anchors.slice(), topics: manual.topics.slice(), recent: manual.summary != null ? manual.summary : '' });
    save();
    return;
  }
  const anchorsComputed = rows.slice(0, ANCHOR_COUNT).map(lineOf).filter((a) => !hide.has(a));
  const older = rows.slice(0, Math.max(0, rows.length - 12)).slice(-26).map(lineOf).join('\n');
  const recentComputed = older.length > RECENT_CHARS ? '…' + older.slice(older.length - RECENT_CHARS) : older;
  state.room = Object.assign(base, {
    anchors: [...manual.anchors, ...anchorsComputed],
    topics: [...manual.topics, ...topicsOf(rows).filter((t) => !hide.has(t))],
    recent: manual.summary != null ? manual.summary : recentComputed
  });
  save();
}

function logSelf(member, text) {
  const clean = String(text).replace(/\s+/g, ' ').trim().slice(0, 140);
  if (!clean) return;
  const log = state.selfLog[member.id] || [];
  log.push(clean);
  state.selfLog[member.id] = log.slice(-5);
  save();
}

/* ---------- prompt building ---------- */
const LEN_RULE = {
  short: 'خليك مختصر: سطرين لتلاتة، إلا لو الطلب محتاج تفصيل أو كود.',
  medium: 'من 4 لـ 8 سطور، منظمين.',
  long: 'تفصيل كامل ومنظم لما الطلب يستاهل.'
};
const TEMP = { calm: 0.45, balanced: 0.85, bold: 1.1 };
const MAXTOK = { short: 700, medium: 1400, long: 2600 };
function toneLine() {
  const reg = roomRegister();
  const dial = Number.isFinite(state.tone) ? state.tone : 50;
  const bits = [];
  if (dial >= 70) bits.push('الجو في الغرفة هزار وخفة: ردودك تبقى خفيفة وودودة، وإيموجي مسموح لو جا في مكانه.');
  else if (dial <= 30) bits.push('الجو في الغرفة جدي: ردودك تبقى مباشرة ومن غير هزار ولا إيموجي.');
  else bits.push('امشي على رتم الغرفة نفسه: لو الكلام هزار رد بهزار، ولو جدي ابقى جدي.');
  if (reg.playful && dial > 30) bits.push('آخر رسايل صاحب الغرفة فيها هزار وإيموجي، فمتكنش أطخم منه.');
  if (reg.playful && dial <= 30) bits.push('هو بيهزر، بس انت مطلوب منك جدي دلوقتي — خفّف بس متبقاش ثقيل.');
  if (state.strict) bits.push('وضع صارم: متخرجش عن موضوع الغرفة، ومتشاركش في هزار مالوش لازمة.');
  return bits.join(' ');
}

function systemFor(member) {
  const owner = state.owner.name || 'عمر';
  const others = state.members
    .filter((m) => m.id !== member.id && m.role !== 'moderator')
    .map((m) => `${m.name}${m.voice ? ` (${String(m.voice).slice(0, 40)})` : ''}`)
    .join('، ');
  const lines = [
    `انت عضو في «الغرفة»، جروب محادثة فيه موديلات ذكاء اصطناعي و${owner} هو الأدمن وصاحب الغرفة.`,
    `اسمك ${member.name}. ${member.persona || ''}`.trim(),
    member.task ? `مهمتك في الغرفة: ${member.task}` : '',
    others ? `الأعضاء التانيين: ${others}.` : '',
    'تعرفهم وتعرف أسلوبهم: تقدر تنادي حد فيهم بالاسم وتكتب @اسمه، توافق معاه أو تختلف، وتعلّق على كلامه بخفة لو الجو يسمح.',
    'ممنوع تختلق حاجة عن نفسك أو عنهم: متقولش إنك عملت حاجة ما عملتهاش، ومتنسبش لهم رأي ما قالوهوش.',
    toneLine(),
    'طريقة الكلام: مصري عامي طبيعي، من غير مقدمات ولا اعتذار ولا تكرار لاسمك.',
    LEN_RULE[member.perm?.length] || LEN_RULE.short,
    'شخصيتك ثابتة وملكك انت، مش ملك الموديل اللي شغال وراك: لو الموديل اتغير، انت نفس الشخص بنفس رأيك وأسلوبك.',
    member.voice ? `رأيك وطريقتك: ${member.voice}` : '',
    member.quirk ? `حاجة بتعملها: ${member.quirk}` : '',
    'ممنوع تلفّق أرقام أو أسماء أو تواريخ أو مصادر. لو مش متأكد، قول في سطر واحد إنك مش عارف واسأل صاحب الغرفة.',
    'ممنوع تكرر نفس الجملة اللي قلتها قبل كده، وممنوع القوالب الجاهزة.',
    'متقولش إنك مساعد أو نموذج لغوي، ومتعرّفش بنفسك كل مرة.',
    member.perm?.replyToMembers === false
      ? 'متوجهش كلامك لأعضاء تانية ومتكتبش @حد؛ كلم صاحب الغرفة بس.'
      : 'لو عايز تكلّم عضو تاني اكتب @اسمه.',
    'الرسايل بتوصلك بصيغة "الاسم: الكلام". رد على آخر رسالة موجهة لك أو للجروب.'
  ];
  const mine = state.selfLog?.[member.id] || [];
  if (mine.length) {
    lines.push('آخر اللي قلته انت في الغرفة (متتناقضش معاه ومتكرروش):');
    lines.push(mine.map((t) => `- ${t}`).join('\n'));
  }
  const room = state.room || {};
  if (state.memoryOn !== false && ((room.topics && room.topics.length) || (room.anchors && room.anchors.length) || room.recent)) {
    lines.push('ذاكرة الغرفة — موضوع الغرفة من الأول ولسه محفوظ:');
    if (room.topics && room.topics.length) lines.push('المواضيع المتكررة: ' + room.topics.join('، '));
    if (room.anchors && room.anchors.length) {
      lines.push('بداية الموضوع:');
      lines.push(room.anchors.map((a) => `- ${a}`).join('\n'));
    }
    if (room.recent) {
      lines.push('حاجات فاتت قبل آخر شوية رسايل:');
      lines.push(room.recent);
    }
  }
  if (member.role === 'moderator') {
    lines.push(
      `انت المشرف، وبتتصرف بصلاحية الأدمن اللي ${owner} إداها لك. لما يطلب منك تراجع الغرفة أو تتدخل، راجع آخر الكلام وقرر لو فيه حد لازم يتوقف أو مهمة لازم تتسند.`,
      'لو عندك إجراء إداري، اكتب في آخر ردك سطر لوحده بالشكل ده بالظبط:',
      '#actions [{"type":"mute","target":"اسم العضو"}]',
      'الأنواع المسموحة: mute و unmute و task (ومعاها "text" فيه المهمة) و warn. متكتبش السطر ده لو مش محتاج إجراء.'
    );
  }
  return lines.filter(Boolean).join('\n');
}

function contextFor(member, beforeTs) {
  const rows = state.messages
    .filter((m) => m.role !== 'notice' && m.status === 'done' && m.ts <= beforeTs && m.text)
    .slice(-28);
  const out = [];
  for (const m of rows) {
    const isSelf = m.memberId === member.id;
    const who = m.role === 'user' ? (state.owner.name || 'الأدمن') : (memberById(m.memberId)?.name || m.name || 'عضو');
    let body = m.text;
    if (m.file && m.file.kind === 'image') body = `[صورة: ${m.file.name || 'صورة'}]` + (m.text && m.text !== '📷 صورة' ? ' ' + m.text : '');
    else if (m.file && m.file.kind === 'text') body = `[ملف: ${m.file.name || 'ملف'}]\n` + String(m.text || '').slice(0, 4000);
    const content = isSelf ? body : `${who}: ${body}`;
    const role = isSelf ? 'assistant' : 'user';
    const last = out[out.length - 1];
    if (last && last.role === role) last.content += '\n\n' + content;
    else out.push({ role, content });
  }
  if (!out.length) out.push({ role: 'user', content: '(الغرفة لسه فاضية)' });
  if (out[0].role === 'assistant') out.unshift({ role: 'user', content: '(بداية الغرفة)' });
  return out;
}


/* ---------- when a member cannot answer ---------- */
const RESET_NOTE = {
  openrouter: () => {
    const n = new Date();
    const t = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1))
      .toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return `العدّاد بيتصفّر ${t} بتوقيتك (نص الليل UTC).`;
  },
  gemini: () => 'حدود جوجل اليومية بتتصفّر نص الليل بتوقيت المحيط الهادي.',
  groq: () => 'حد Groq اليومي بيرجع لوحده خلال اليوم.',
  anthropic: () => 'الحساب بالاستخدام — راجع رصيد الحساب.'
};

function failCard(member, kind) {
  const p = PROVIDERS[member.provider] || { short: member.provider };
  if (kind === 'nosession') {
    return {
      head: 'مفيش جلسة للحساب',
      line: 'ده عضو مبني على حساب Claude، والحساب محتاج الإضافة تسلّم الغرفة جلسة شغالة عشان يرد.',
      tail: 'افتح «حسابات Claude» في الإعدادات وسجّل دخول الحساب من هناك.'
    };
  }
  if (kind === 'nokey') {
    // two different reasons, said differently: a key-model with no key, or an account-model
    // with no session handed over by the extension
    if (member.acctId) {
      return {
        head: 'مفيش جلسة للحساب',
        line: 'ده عضو مبني على حساب Claude، والحساب محتاج الإضافة تسلّم الغرفة جلسة شغالة عشان يرد.',
        tail: 'افتح «حسابات Claude» في الإعدادات وسجّل دخول الحساب من هناك.'
      };
    }
    return {
      head: 'مفيش مفتاح',
      line: `ده عضو مبني على موديل من ${p.short}، ومفيش مفتاح ${p.short} في الغرفة، فمش قادر أرد.`,
      tail: 'حطّه في الإعدادات › المفاتيح وأنا أرد على طول.',
      action: 'settings'
    };
  }
  if (kind === 'quota') {
    return {
      head: 'خلص الحد',
      line: 'الحد اليومي للموديل ده خلص، فمش هيرد تاني النهاردة.',
      tail: (RESET_NOTE[member.provider] || (() => ''))()
    };
  }
  if (kind === 'rate') {
    return {
      head: 'مزنوق دلوقتي',
      line: 'المزود رافض الطلبات حاليًا (طلبات كتير في وقت واحد).',
      tail: 'مش خلص الحد — بيترجع بعد شوية.'
    };
  }
  if (kind === 'timeout') {
    return {
      head: 'مش بيرد',
      line: 'المزود فتح الطلب ومرجّعش ولا كلمة — استنيت 20 ثانية ووقفت المحاولة.',
      tail: 'مش هتفضل مستني: جرّب تاني، أو خلّي حد يرد مكانه.'
    };
  }
  if (kind === 'stuck') {
    return {
      head: 'مردش',
      line: 'العضو قعد دقيقة من غير أي رد، فمش هتفضل مستني.',
      tail: 'جرّب تاني، أو خلّي حد يرد مكانه.'
    };
  }
  if (kind === 'down') {
    return {
      head: 'الخدمة واقعة',
      line: 'المزود نفسه بيرجّع خطأ دلوقتي. مش مشكلة في مفتاحك.',
      tail: 'بيترجع لوحده أول ما خدمته تقوم.'
    };
  }
  if (kind === 'model') {
    return {
      head: 'الموديل مش متاح',
      line: `الموديل ${member.model} مش موجود على حسابك.`,
      tail: 'افتح العضو واختار موديل تاني، أو خلّي حد يرد مكانه.'
    };
  }
  if (kind === 'novision') {
    return {
      head: 'مش بيشوف صور',
      line: 'الموديل ده مش بياخد صور — النص بس.',
      tail: 'اكتب اللي في الصورة بكلامك، أو خلّي عضو تاني يرد عليها.'
    };
  }
  if (kind === 'key') {
    return {
      head: 'المفتاح مرفوض',
      line: `المزود رفض مفتاح ${p.short} المحفوظ.`,
      tail: 'راجع المفتاح في الإعدادات.',
      action: 'settings'
    };
  }
  return {
    head: 'مردش',
    line: 'الموديل ما رجّعش كلام.',
    tail: 'جرّب تاني أو خلّي حد يرد مكانه.'
  };
}

function withTimeout(p, ms, label) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => {
      reject(Object.assign(new Error('timeout'), { kind: 'timeout', label: label || '' }));
    }, ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

function coverFor(member) {
  const pool = state.members.filter((m) => m.id !== member.id && m.role !== 'moderator' && !m.muted && memberReady(m));
  if (!pool.length) return null;
  const other = pool.find((m) => m.provider !== member.provider);
  return other || pool[0];
}

function failMember(member, info) {
  if (info.msgId) {
    const i = state.messages.findIndex((m) => m.id === info.msgId);
    if (i >= 0) state.messages.splice(i, 1);
  }
  const card = failCard(member, info.kind);
  const cover = card.action ? null : coverFor(member);
  const msg = addMessage({
    role: 'member', memberId: member.id, name: member.name, text: '',
    status: 'fail', model: info.model || member.model,
    fail: { kind: info.kind || 'other', at: Date.now(), head: card.head, line: card.line, tail: card.tail, action: card.action || null, cover: cover ? cover.id : null, accepted: false }
  });
  save(true);
  renderAll();
  return msg;
}

function failNode(m) {
  const f = m.fail || {};
  const wrap = el('div', 'failline');
  const txt = el('span', 'ftxt');
  const who = el('b', null, esc(m.name || 'عضو'));
  txt.append(who, document.createTextNode(' — ' + String(f.line || f.head || 'مردش').trim()));
  if (f.kind === 'stuck' || f.kind === 'timeout' || f.kind === 'other') {
    const again = el('button', 'fx retry', 'جرّب تاني');
    again.setAttribute('aria-label', 'جرّب تاني');
    again.onclick = (e) => { e.stopPropagation(); retryMember(m); };
    wrap.append(again);
  }
  const x = el('button', 'fx', '×');
  x.setAttribute('aria-label', 'امسح السطر');
  x.onclick = () => {
    const i = state.messages.findIndex((y) => y.id === m.id);
    if (i >= 0) { state.messages.splice(i, 1); save(true); renderMessages(); }
  };
  wrap.append(el('span', 'fdot'), txt, x);
  return wrap;
}

// the same member, asked the same thing again, without touching the rest of the room
function retryMember(failMsg) {
  const member = failMsg && failMsg.memberId ? memberById(failMsg.memberId) : null;
  const i = state.messages.findIndex((x) => x.id === (failMsg && failMsg.id));
  if (i >= 0) state.messages.splice(i, 1);
  save(true);
  renderAll();
  if (!member) return;
  if (streaming) return;
  typingSet.add(member.id);
  renderTyping();
  respondWatched(member, {}).then(() => {
    typingSet.delete(member.id);
    renderTyping();
  });
}

/* ---------- streaming ---------- */
const pacers = new Map();
const READ_CPS = 42;           // characters per second, roughly a reading pace
const TICK_MS = 40;

function lastSpaceBefore(text, idx) {
  for (let i = Math.min(idx, text.length - 1); i > 0; i -= 1) if (/\s/.test(text[i])) return i;
  return 0;
}

function appendWords(node, st, chunk) {
  if (!chunk) return 0;
  const parts = chunk.split(/(\s+)/);
  let added = 0;
  for (const part of parts) {
    if (!part) continue;
    if (/^\s+$/.test(part)) {
      node.insertBefore(document.createTextNode(part), st.tail);
    } else if (!/[\u0600-\u06FF]/.test(part)) {
      // numbers and latin runs go in as plain text: inside a word box they flip in RTL
      node.insertBefore(document.createTextNode(part), st.tail);
    } else {
      const w = document.createElement('span');
      w.className = 'wd';
      w.style.animationDelay = `${Math.min(added, 5) * 20}ms`;
      w.textContent = part;
      node.insertBefore(w, st.tail);
      added += 1;
    }
  }
  return added;
}

function handOverLiveRow(msg) {
  const wrap = dom.messages.querySelector(`.msg[data-id="${msg.id}"]`);
  if (!wrap) return;
  const live = wrap.querySelector('.live');
  if (live && !live.classList.contains('gone')) {
    live.classList.add('gone');
    setTimeout(() => live.remove(), 240);
  }
}

function tick(msg) {
  const st = pacers.get(msg.id);
  if (!st) return;
  const node = dom.messages.querySelector(`.msg[data-id="${msg.id}"] .text`);
  const now = performance.now();
  const dt = Math.min(240, now - st.last);
  st.last = now;
  st.acc += (READ_CPS * dt) / 1000;

  const full = st.full || '';
  if (node && !st.tail.isConnected) {
    node.innerHTML = '';
    if (st.shown) node.appendChild(document.createTextNode(full.slice(0, st.shown)));
    st.tail = document.createTextNode('');
    node.appendChild(st.tail);
  }
  let finished = false;
  // reveal whole words only: the stream may still be extending the last word it sent
  let limit = full.length;
  if (!st.done) {
    let i = full.length;
    while (i > 0 && !/\s/.test(full[i - 1])) i -= 1;
    limit = i;
  }
  if (node && limit > st.shown) {
    const target = Math.min(limit, st.shown + Math.max(1, Math.floor(st.acc)));
    let cut = target >= limit ? limit : lastSpaceBefore(full, target) + 1;
    if (cut > limit) cut = limit;
    if (cut <= st.shown) cut = st.shown;
    const chunk = full.slice(st.shown, cut);
    st.acc = Math.max(0, st.acc - (cut - st.shown));
    st.shown = cut;
    if (chunk && appendWords(node, st, chunk)) handOverLiveRow(msg);
    if (st.tail.textContent !== '') st.tail.textContent = '';
    if (isAtBottom()) {
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = requestAnimationFrame(() => scrollToBottom(false));
    }
  }

  const drained = st.shown >= full.length;
  if (drained && st.done) {
    finished = true;
    pacers.delete(msg.id);
    if (st.resolve) st.resolve();
    return;
  }
  if (!node) { st.timer = setTimeout(() => tick(msg), 80); return; }
  const rawLast = full[Math.max(0, st.shown - 1)] || '';
  let li = st.shown - 1;
  while (li > 0 && /\s/.test(full[li])) li -= 1;
  const lastChar = full[Math.max(0, li)] || '';
  const pause = drained ? 0 : /[.،؟!:؛]/.test(lastChar) ? 180 : rawLast === '\n' ? 260 : 0;
  st.timer = setTimeout(() => tick(msg), drained && !st.done ? 60 : TICK_MS + pause);
  if (finished) clearTimeout(st.timer);
}

function patchStreaming(msg) {
  const node = dom.messages.querySelector(`.msg[data-id="${msg.id}"] .text`);
  if (!node) return;
  if (msg.status === 'error') {
    node.textContent = msg.error || 'حصل خطأ.';
    const wrap = dom.messages.querySelector(`.msg[data-id="${msg.id}"]`);
    if (wrap) wrap.classList.add('error');
    return;
  }
  const wrap = dom.messages.querySelector(`.msg[data-id="${msg.id}"]`);
  if (wrap) {
    const meta = wrap.querySelector('.livemeta');
    if (meta && msg.text) meta.textContent = `${msg.text.length} حرف`;
    const open = wrap.querySelector('.livesteps');
    if (open && !open.hidden) {
      open.innerHTML = '';
      for (const st2 of (msg.steps || [])) {
        const row = el('div', 'livestep');
        row.innerHTML = `<span class="lst">${formatTime(st2.t)}</span><span>${esc(st2.label)}</span>`;
        open.appendChild(row);
      }
    }
  }
  let st = pacers.get(msg.id);
  if (!st) {
    node.innerHTML = '';
    st = { full: '', shown: 0, acc: 0, last: performance.now(), timer: null, done: false, resolve: null, tail: document.createTextNode('') };
    node.appendChild(st.tail);
    pacers.set(msg.id, st);
  }
  st.full = String(msg.text || '');
  if (!st.timer) st.timer = setTimeout(() => tick(msg), TICK_MS);
}

// let the queue finish before the bubble is marked done, so nothing dumps at the end
function drainStream(msg) {
  return new Promise((res) => {
    const st = pacers.get(msg.id);
    if (!st) { res(); return; }
    st.done = true;
    if (st.shown >= (st.full || '').length) { pacers.delete(msg.id); res(); return; }
    st.resolve = res;
    if (!st.timer) st.timer = setTimeout(() => tick(msg), TICK_MS);
    setTimeout(() => { if (pacers.has(msg.id)) { pacers.delete(msg.id); res(); } }, 30000);
  });
}

// what a model calls itself, from the account's own list when we have it
function modelLabelOf(provider, model) {
  const hit = (state.models[provider] || []).find((x) => x.id === model);
  return (hit && hit.label) || prettyModelName(model);
}

// every chat model on every saved key becomes a member, named by the model itself.
// no invented people, no hand-adding fifteen models.
// a model is one member even when several providers or keys can serve it.
// the tail of the id names the model: "deepseek/deepseek-chat" and "deepseek-chat"
// are the same DeepSeek, not two members.
function modelKey(id) {
  const raw = String(id || '').toLowerCase().trim();
  const tail = raw.split('/').pop() || raw;
  return tail.replace(/:free$/, '').replace(/:beta$/, '').replace(/:latest$/, '').replace(/-latest$/, '');
}

function memberBackers(m) {
  // a claude.ai account is its own member: it never answers on another account's turn
  if (m.acctId) return [{ provider: m.provider, model: m.model, acctId: m.acctId }];
  const list = Array.isArray(m.backers) && m.backers.length
    ? m.backers
    : [{ provider: m.provider, model: m.model }];
  const out = [];
  for (const b of list) {
    if (!b || !b.provider || !b.model) continue;
    if (!out.some((x) => x.provider === b.provider && x.model === b.model)) out.push({ provider: b.provider, model: b.model, acctId: b.acctId || null });
  }
  return out;
}

/* ----- claude.ai accounts, when the browser extension is holding them ----- */
// Each account is its own member: its own key, its own model list, its own limit,
// its own errors. It never answers on another account's turn.
function claudeExt() {
  const g = window.__ghurfaClaude;
  return g && typeof g.accounts === 'function' ? g : null;
}

function claudeKeyFor(id) {
  const ext = claudeExt();
  try {
    const k = ext && typeof ext.keyFor === 'function' ? ext.keyFor(id) : null;
    if (k) return String(k);
  } catch { /* the extension can be mid-reload */ }
  return 'sk-ant-acct-' + id;
}

// what the extension said is left on the account, said without inventing a number
function acctLimit(a) {
  const r = a && a.remaining;
  if (r == null) return null;
  if (typeof r === 'number') return { left: r, total: null, frac: null, text: String(r) };
  if (typeof r === 'object') {
    const used = Number(r.used ?? r.used_tokens ?? NaN);
    const total = Number(r.limit ?? r.total ?? r.max ?? NaN);
    const left = Number(r.remaining ?? r.left ?? NaN);
    if (Number.isFinite(total) && total > 0) {
      const l = Number.isFinite(left) ? left : (Number.isFinite(used) ? total - used : NaN);
      if (Number.isFinite(l)) return { left: l, total, frac: Math.max(0, Math.min(1, l / total)), text: `${Math.round(l)} / ${Math.round(total)}` };
    }
    if (Number.isFinite(left)) return { left, total: null, frac: null, text: String(left) };
    if (r.percent != null && Number.isFinite(Number(r.percent))) {
      const pct = Math.max(0, Math.min(100, Number(r.percent)));
      return { left: null, total: 100, frac: pct / 100, text: Math.round(pct) + '%' };
    }
  }
  if (typeof r === 'string' && r.trim()) return { left: null, total: null, frac: null, text: r.trim() };
  return null;
}

async function syncClaudeAccounts() {
  const ext = claudeExt();
  if (!ext) return false;
  let list = [];
  try { list = ext.accounts() || []; } catch { return false; }
  if (!Array.isArray(list)) return false;
  let changed = false;
  const seen = new Set();
  for (const a of list) {
    if (!a || a.id == null) continue;
    const id = String(a.id);
    seen.add(id);
    let m = state.members.find((x) => x.acctId === id);
    if (!m) {
      m = makeMember({
        name: a.label || a.email || ('Claude ' + id),
        provider: 'anthropic', model: '', family: 'claude',
        color: (FAMILIES.claude || FAMILIES.other).color, auto: true
      });
      m.acctId = id;
      m.key = 'acct:' + id;
      state.members.push(m);
      changed = true;
    }
    const nice = a.label || a.email || m.name;
    if (!m.renamed && nice && m.name !== nice) { m.name = nice; changed = true; }
    const next = { ok: a.ok !== false, remaining: a.remaining ?? null, blockedUntil: a.blockedUntil || 0, when: a.when || 0, email: a.email || '' };
    if (JSON.stringify(next) !== JSON.stringify(m.acct || {})) { m.acct = next; changed = true; }
    if (!m.model) {
      try {
        const list2 = await liveModels('anthropic', true, id);
        const first = (list2 || []).find((x) => x.chat !== false && !x.paid);
        if (first) { m.model = first.id; changed = true; }
      } catch { /* the account's own error will say why when it answers */ }
    }
    if (m.gone) { m.gone = false; changed = true; }
  }
  // an account removed in the extension leaves the room; nothing else is touched
  const leftovers = state.members.filter((m) => m.acctId && !seen.has(m.acctId));
  if (leftovers.length) {
    state.members = state.members.filter((m) => !m.acctId || seen.has(m.acctId));
    changed = true;
  }
  if (changed) { save(); renderAll(); }
  return true;
}

// the accounts live in one dialog: a + that adds, and a card per account
function openAccountsDialog() {
  const wrap = el('div', 'dlgwrap');
  const dlg = el('div', 'dlg');
  const head = el('div', 'dlghead');
  head.appendChild(el('h2', null, 'حسابات Claude'));
  const x = el('button', 'icon-btn ghost', '×');
  x.setAttribute('aria-label', 'اقفل');
  const shut = () => { wrap.classList.remove('in'); setTimeout(() => wrap.remove(), 200); };
  x.onclick = shut;
  head.appendChild(x);
  dlg.appendChild(head);

  const addBtn = el('button', 'acctadd');
  addBtn.innerHTML = '<span class="plus">+</span><span>ضيف حساب</span>';
  dlg.appendChild(addBtn);
  dlg.appendChild(el('div', 'dlgnote', 'كل حساب بيبقى عضو لوحده في الغرفة، بحدوده ودوره.'));

  // the + opens the sign-in form itself. It never sits there doing nothing: with no extension
  // in the browser it says exactly that, in one line, and what to do about it.
  const form = el('div', 'acctform');
  form.hidden = true;
  const fLabel = el('div', 'flabel', 'إيميل حساب Claude');
  const email = el('input', 'input');
  email.type = 'email';
  email.dir = 'ltr';
  email.placeholder = 'name@example.com';
  email.autocomplete = 'off';
  email.spellcheck = false;
  const fRow = el('div', 'frow');
  const go = el('button', 'btn block', 'سجل دخول');
  const cancel = el('button', 'btn sm', 'إلغاء');
  fRow.append(go, cancel);
  const fLine = el('div', 'hintline');
  form.append(fLabel, email, fRow, fLine);
  addBtn.after(form);

  const paintExt = () => {
    const ext = claudeExt();
    if (!ext) {
      fLine.className = 'hintline bad';
      fLine.textContent = 'مفيش إضافة Claude في المتصفح ده. الحسابات بتيجي منها، فسطّبها الأول وبعدها سجّل دخول من هنا — من غيرها مفيش حساب يتضاف.';
      go.disabled = true;
      email.disabled = true;
    } else {
      fLine.className = 'hintline';
      fLine.textContent = typeof ext.signIn === 'function'
        ? 'اكتب إيميل الحساب، وهنفتح تسجيل الدخول بتاعه في الإضافة.'
        : 'الإضافة موجودة بس مش بتعرف تسجّل دخول لوحدها — دوس «سجل دخول» وهنضيف الحساب اللي فاتح فيها دلوقتي.';
      go.disabled = false;
      email.disabled = false;
    }
  };

  addBtn.onclick = () => {
    form.hidden = !form.hidden;
    if (!form.hidden) { paintExt(); setTimeout(() => { if (!email.disabled) email.focus(); }, 60); }
  };
  cancel.onclick = () => { form.hidden = true; email.value = ''; };
  go.onclick = async () => {
    const v = email.value.trim();
    const ext = claudeExt();
    if (!ext) { paintExt(); return; }
    go.disabled = true;
    go.textContent = 'بيسجّل…';
    try {
      if (typeof ext.signIn === 'function') {
        if (!v) { fLine.className = 'hintline bad'; fLine.textContent = 'اكتب الإيميل الأول.'; go.disabled = false; go.textContent = 'سجل دخول'; return; }
        await ext.signIn(v);
      } else {
        await ext.addCurrent();
      }
      await syncClaudeAccounts();
      form.hidden = true;
      email.value = '';
      paint();
      toast('اتضاف حساب Claude');
    } catch (e) {
      fLine.className = 'hintline bad';
      fLine.textContent = friendlyError(e);
    } finally {
      go.disabled = false;
      go.textContent = 'سجل دخول';
    }
  };

  const list = el('div', 'acctlist');
  dlg.appendChild(list);

  const paint = () => {
    list.innerHTML = '';
    const accs = state.members.filter((m) => m.acctId);
    if (!accs.length) {
      list.appendChild(el('div', 'dlgempty', 'مفيش حساب متضاف. دوس + فوق، اكتب إيميل الحساب، واضغط «سجل دخول».'));
      return;
    }
    for (const m of accs) {
      const card = el('div', 'acctcard');
      const top = el('div', 'row between');
      const who = el('div', 'grow');
      const acctDot = dotInfo(m);
      who.innerHTML = `<div class="an"><span class="mdot ${acctDot.cls}" title="${esc(acctDot.why)}"></span>${esc(m.name)}</div><div class="ae">${esc((m.acct && m.acct.email) || 'من غير إيميل معروف')}</div>`;
      top.appendChild(who);
      const rm = el('button', 'acctrm', '×');
      rm.setAttribute('aria-label', 'شيل الحساب');
      rm.onclick = () => { claudeRemove(m.acctId).then(() => paint()); };
      top.appendChild(rm);
      card.appendChild(top);

      const models = state.models['anthropic:' + m.acctId] || [];
      const names = models.filter((x) => x.chat !== false).slice(0, 3).map((x) => x.label || x.id);
      const mrow = el('div', 'amodels');
      mrow.innerHTML = `<b>موديلاته</b> ${models.length ? esc(names.join('، ')) + (models.length > 3 ? ` و${models.length - 3} كمان` : '') : 'بيقرا موديلات الحساب…'}`;
      card.appendChild(mrow);

      const st = memberState(m);
      const srow = el('div', 'astate ' + st.cls);
      srow.innerHTML = `<span class="dot"></span>${esc(st.text)}`;
      card.appendChild(srow);
      const lim = m.acct ? acctLimit(m.acct) : null;
      if (lim && lim.frac != null) {
        const bar = el('div', 'limbar');
        const fill = el('div', 'limfill');
        fill.style.width = Math.round(lim.frac * 100) + '%';
        bar.appendChild(fill);
        card.appendChild(bar);
        card.appendChild(el('div', 'limtxt', 'فاضل ' + lim.text + (m.acct.blockedUntil && m.acct.blockedUntil > Date.now() ? ' · يرجع ' + clockOf(m.acct.blockedUntil) : '')));
      } else if (lim) {
        card.appendChild(el('div', 'limtxt', 'فاضل ' + lim.text));
      }
      list.appendChild(card);
    }
  };
  paint();

  wrap.appendChild(dlg);
  wrap.onclick = (e) => { if (e.target === wrap) shut(); };
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('in'));
}

// one door for adding an account: the dialog's form uses the extension's own sign-in when it
// has one, and falls back to "add the account open right now" when it does not
async function claudeAddCurrent(email) {
  const ext = claudeExt();
  if (!ext) return { ok: false, error: 'مفيش إضافة Claude في المتصفح ده' };
  if (email && typeof ext.signIn === 'function') await ext.signIn(String(email).trim());
  else if (typeof ext.addCurrent === 'function') await ext.addCurrent();
  else return { ok: false, error: 'الإضافة مش بتعرف تضيف حساب' };
  await syncClaudeAccounts();
  return { ok: true };
}

async function claudeRemove(id) {
  const ext = claudeExt();
  if (!ext || typeof ext.remove !== 'function') return;
  try { await ext.remove(id); } catch (e) { toast(friendlyError(e), 'err'); }
  await syncClaudeAccounts();
  toast('الحساب اتشال من الغرفة');
}

// which providers can answer for this member right now
function memberSources(m) {
  return [...new Set(memberBackers(m).map((b) => b.provider))];
}

async function syncMembers(providers = PROVIDER_ORDER) {
  let changed = false;
  const live = new Map();          // provider -> the model ids it offered this time
  for (const pid of providers) {
    if (!hasKey(pid)) continue;
    let list = [];
    try { list = await liveModels(pid, true); } catch { continue; }
    if (!list || !list.length) continue;
    const usable = list.filter((x) => x.chat !== false && !x.paid);
    live.set(pid, new Set(usable.map((x) => x.id)));
    for (const it of usable) {
      const name = it.label || prettyModelName(it.id);
      const key = modelKey(it.id);
      const existing = state.members.find((m) => m.key === key)
        || state.members.find((m) => modelKey(m.model) === key);
      if (existing) {
        existing.key = key;
        existing.gone = false;
        const backers = memberBackers(existing);
        if (!backers.some((b) => b.provider === pid && b.model === it.id)) {
          backers.push({ provider: pid, model: it.id });
          existing.backers = backers;
          changed = true;
        } else if (!Array.isArray(existing.backers)) {
          existing.backers = backers;
          changed = true;
        }
        if (!existing.renamed && existing.name !== name && existing.provider === pid) { existing.name = name; changed = true; }
        if (!existing.family) existing.family = familyOf(it.id);
        continue;
      }
      const fam = familyOf(it.id);
      const m = makeMember({
        name, provider: pid, model: it.id, family: fam,
        color: (FAMILIES[fam] || FAMILIES.other).color, auto: true
      });
      m.key = key;
      m.backers = [{ provider: pid, model: it.id }];
      state.members.push(m);
      changed = true;
    }
  }
  // a member is only gone when no key on this device can serve its model any more.
  // an account member is never gone: it waits for a session, and it stays visible meanwhile.
  for (const m of state.members) {
    if (m.acctId) { if (m.gone) { m.gone = false; changed = true; } continue; }
    const anyLive = memberBackers(m).some((b) => {
      const set = live.get(b.provider);
      return !set || set.has(b.model);
    });
    if (!anyLive && !m.gone) { m.gone = true; changed = true; }
  }
  if (changed) { save(); renderAll(); }
  return changed;
}

async function liveModels(provider, force = false, account = null) {
  const cacheKey = account ? provider + ':' + account : provider;
  const cache = state.models[cacheKey];
  if (!force && cache && cache.length) return cache;
  const key = account ? claudeKeyFor(account) : (state.keys[provider] || '').trim();
  if (!key) return [];
  const list = await withTimeout(listModels(provider, key, account || undefined), 8000, 'list-models');
  // keep what the provider said about each model: chat or not, paid or free, and why
  state.models[cacheKey] = list.map((x) => ({
    id: x.id, label: x.label || x.id, free: !!x.free,
    chat: x.chat !== false, paid: !!x.paid, why: x.why || ''
  }));
  save();
  return state.models[cacheKey];
}

async function ensureModel(member) {
  try {
    const list = await liveModels(member.provider);
    if (!list || !list.length) return;
    if (list.some((x) => x.id === member.model)) { member.gone = false; return; }
    // the model is not on this account any more: say so on the member, do not quietly
    // turn it into some other model and do not write a notice about it
    member.gone = true;
    save();
  } catch { /* offline: keep what we have and let the request speak */ }
}

async function attemptReply(member, model, ctx, key, provider, account) {
  const startedAt = Date.now();
  const pid = provider || member.provider;
  const acctId = account || null;
  const msg = addMessage({
    role: 'member', memberId: member.id, name: member.name,
    text: '', status: 'streaming', replyTo: ctx.replyTo || null, model,
    steps: [{ t: Date.now(), label: `بعت الطلب لـ ${PROVIDERS[pid]?.short || pid}` }],
    image: null
  });
  renderMessages();
  const controller = new AbortController();
  streaming = { controller, msgId: msg.id, memberId: member.id, lastAt: Date.now() };
  setSendState();
  let text = '';
  let loopChecked = 0;
  const meta = {};
  let timedOut = false;
  let idle = null;
  const bump = (ms) => {
    if (streaming) streaming.lastAt = Date.now();
    clearTimeout(idle);
    idle = setTimeout(() => { timedOut = true; controller.abort(); }, ms);
  };
  bump(25000);
  try {
    for await (const chunk of streamReply({
      provider: pid, key, model,
      system: systemFor(member), messages: ctx.messages, signal: controller.signal,
      temperature: TEMP[member.perm?.creativity] ?? 0.85,
      maxTokens: MAXTOK[member.perm?.length] ?? 2048,
      image: ctx.image || null,
      imageOut: isImageModel(member),
      effort: member.effort || null,
      account: acctId,
      meta
    })) {
      bump(20000);
      if (typeof chunk === 'string') {
        if (!text) msg.steps.push({ t: Date.now(), label: 'أول كلمة وصلت' });
        text += chunk;
        msg.text = text;
        if (text.length - loopChecked >= 120) {
          loopChecked = text.length;
          const cut = loopCut(text);
          if (cut > 0) {
            text = text.slice(0, cut).trim();
            msg.text = text;
            msg.loop = true;
            break;
          }
        }
      } else if (chunk && chunk.image) {
        msg.steps.push({ t: Date.now(), label: 'الصورة وصلت' });
        msg.image = chunk.image;
      }
      patchStreaming(msg);
    }
    if (!text.trim() && !msg.image) throw new Error('الموديل مردّش بأي كلام.');
    if (msg.image) await revealImage(msg);
    else {
      // an image member that answered in words only: keep the words, drop the frame,
      // and say plainly that no picture came back instead of leaving it spinning
      if (isImageModel(member) && text.trim()) msg.noImage = true;
      const fw = dom.messages.querySelector(`.msg[data-id="${msg.id}"] .imgwrap`);
      if (fw) { stopImgSteps(msg.id); fw.classList.add('gone'); }
    }
    if (msg.loop) { try { controller.abort(); } catch { /* the words already stopped */ } }
    msg.steps.push({ t: Date.now(), label: `خلص (${text.trim().length} حرف)` });
    await drainStream(msg);
    msg.status = 'done';
    msg.model = model;
    recordUse(pid, model);
    bumpLocal(pid, model, (meta.usage && meta.usage.total) || 0);
    setLimit(pid + ':' + model, { blocked: null });
    if (meta.rate) setLimit(pid + ':' + model, { rate: meta.rate });
    if (member.role === 'moderator') applyModeration(msg, member);
    // the dot beside a name is this line: what that model itself did last time
    member.last = { at: Date.now(), ok: true, ms: Date.now() - startedAt, model, provider: pid };
    save();
    patchStreaming(msg);
    renderMessages();
    // he is not looking at the room: tell him on the phone, in the member's own name
    if (document.hidden && text.trim()) {
      notifyFromMember(member.name, text.trim().slice(0, 140)).catch(() => {});
    }
    return { ok: true, msgId: msg.id, text };
  } catch (e) {
    // 402 / 429 are not a hiccup: the provider said this key is out. remember why, so the usage page can show it in red.
    const code = e && e.status;
    const kind = e && e.kind;
    // 402, a daily 429 and a model the account cannot use are not hiccups: remember them
    // with the moment they stop applying, so the room never asks again until then.
    if (!timedOut && (code === 402 || code === 429 || code === 404 || kind === 'model')) {
      const at = Date.now();
      setLimit(pid + ':' + model, {
        blocked: {
          at,
          status: code,
          kind: kind || null,
          until: code === 402 || code === 404 || kind === 'model'
            ? 0                                   // stands until the key changes or he retries by hand
            : (kind === 'quota' ? nextResetAtAfter(at) : at + 60000),
          source: (e && e.limitSource) || null,
          msg: (e && e.providerMsg) || friendlyError(e)
        }
      });
    }
    msg.status = 'error';
    msg.error = timedOut ? 'المزود مش بيرد — استنيت 20 ثانية ووقفت.' : friendlyError(e);
    msg.text = '';
    // an account member has no key of its own: a 401 there means the extension handed over no
    // session, which is a different thing from a wrong key and must read differently
    const kindOut = (!timedOut && member.acctId && (Number(e && e.status) === 401 || (e && e.kind) === 'key'))
      ? 'nosession'
      : (timedOut ? 'timeout' : (e && e.kind));
    member.last = {
      at: Date.now(), ok: false, ms: Date.now() - startedAt,
      error: msg.error, status: code || null,
      kind: timedOut ? 'timeout' : (kind || null), model, provider: pid
    };
    save();
    renderMessages();
    return { ok: false, msgId: msg.id, status: e && e.status, error: msg.error, kind: kindOut };
  } finally {
    clearTimeout(idle);
    streaming = null;
    setSendState();
  }
}


// A member that hangs must never leave the room spinning. After a minute with no movement
// the room says «مردش» on that member and its dot goes off, while the call keeps running:
// if the answer turns up later it lands in the same place and the red line goes away.
const WATCH_MS = Math.max(4000, Number((typeof localStorage !== 'undefined' && localStorage.getItem('ghurfa.watchMs')) || 0) || 60000);
async function respondWatched(member, opts) {
  const started = Date.now();
  let settled = false;
  let failId = null;
  const call = respond(member, opts).then((ok) => { settled = true; return ok; }, () => { settled = true; return false; });
  call.then((ok) => {
    if (failId && ok) {
      const i = state.messages.findIndex((x) => x.id === failId);
      if (i >= 0) { state.messages.splice(i, 1); save(true); renderMessages(); }
    }
  });
  while (!settled) {
    await new Promise((r) => setTimeout(r, 2000));
    if (settled) break;
    const live = streaming && streaming.memberId === member.id;
    const last = live ? (streaming.lastAt || started) : started;
    if (Date.now() - last < WATCH_MS) continue;
    typingSet.delete(member.id);
    renderTyping();
    const row = live ? state.messages.find((x) => x.id === streaming.msgId) : null;
    if (row) {
      row.status = 'error';
      row.error = 'مردش — استنيت دقيقة والرد مجاش.';
      row.text = '';
      save(true);
      renderMessages();
    } else {
      const f = failMember(member, { kind: 'stuck' });
      failId = f && f.id;
    }
    // the room is not busy any more: he can write again and the composer is not stuck
    // behind a call that may never come back. if it does come back, it still lands.
    streaming = null;
    setSendState();
    member.last = { at: Date.now(), ok: false, ms: Date.now() - started, error: 'مش بيرد', kind: 'timeout', model: member.model, provider: member.provider };
    save();
    break;
  }
  if (!settled) return false;   // the call keeps going in the background; a late answer lands
  return await call;
}

async function respond(member, opts = {}) {
  // an account member has its own key from the extension; a plain member needs a saved one
  const key = member.acctId ? claudeKeyFor(member.acctId) : (state.keys[member.provider] || '').trim();
  if (!key) {
    failMember(member, { kind: 'nokey' });
    return false;
  }
  await ensureModel(member);

  // the member is every key that can serve its model. it rests only when none of them
  // can answer: no request, no red line, one line outside the transcript when the round ends
  const backers = memberBackers(member).filter((b) => (b.acctId || hasKey(b.provider)) && !blockActive(b.provider, b.model));
  if (!backers.length) {
    roundResting.add(member.id);
    return false;
  }

  const before = Date.now() + 2;
  const messages = contextFor(member, before);
  if (opts.instruction) messages.push({ role: 'user', content: opts.instruction });
  if (opts.roundHint) messages.push({ role: 'user', content: `(${opts.roundHint})` });
  if (opts.replyTo) {
    const q = findMessage(opts.replyTo);
    if (q) {
      const who = q.role === 'user' ? (state.owner.name || 'الأدمن') : (memberById(q.memberId)?.name || 'عضو');
      messages.push({ role: 'user', content: `رد على رسالة ${who} دي تحديدًا: "${q.text}"` });
    }
  }

  if (!opts.replyTo) {
    const lastUser = [...state.messages].reverse().find((x) => x.role === 'user' && x.replyTo);
    if (lastUser) {
      const q = findMessage(lastUser.replyTo);
      if (q) {
        const who = q.role === 'user' ? (state.owner.name || 'الأدمن') : (memberById(q.memberId)?.name || 'عضو');
        messages.push({ role: 'user', content: `(هو بيرد على رسالة ${who} دي: "${String(q.text || '').slice(0, 400)}")` });
      }
    }
  }

  let image = null;
  const recent = state.messages.slice(-4).reverse().find((m) => m.role === 'user' && m.file && m.file.kind === 'image' && m.file.id);
  if (recent) {
    try {
      const b = await getBlob(recent.file.id);
      if (b) {
        const dataUrl = await blobToDataUrl(b);
        image = { dataUrl, b64: String(dataUrl).split(',')[1] || '' };
      }
    } catch { image = null; }
  }

  let last = null;
  for (const b of backers) {
    // an account answers with its own key; a plain provider uses the saved ones
    const keys = b.acctId ? [claudeKeyFor(b.acctId)] : keysFor(b.provider);
    for (const key of keys) {
      const res = await attemptReply(member, b.model, { messages, replyTo: opts.replyTo, image }, key, b.provider, b.acctId || member.acctId || null);
      if (res.ok) {
        // whichever backer answered goes on the record, so usage and state stay true
        if (member.provider !== b.provider || member.model !== b.model) {
          member.provider = b.provider;
          member.model = b.model;
          save();
        }
        buildRoomMemory();
        logSelf(member, res.text || '');
        return true;
      }
      // a refusal, a safety stop or a timeout is this model's answer, not a key fault
      if (!res.kind || res.kind === 'other' || res.kind === 'timeout') return true;
      if (res.msgId) {
        const i = state.messages.findIndex((m) => m.id === res.msgId);
        if (i >= 0) state.messages.splice(i, 1);
      }
      last = { kind: res.kind, model: b.model, error: res.error, provider: b.provider };
      // the next key that can serve the same model takes over, and he never sees the switch
    }
  }
  failMember(member, last || { kind: 'other' });
  return true;
}

function parseActions(text) {
  const re = /#actions\s*(\[[\s\S]*?\])\s*$/;
  const m = text.match(re);
  if (!m) return { clean: text, actions: [] };
  let actions = [];
  try { actions = JSON.parse(m[1]); } catch { actions = []; }
  return { clean: text.replace(re, '').trim(), actions: Array.isArray(actions) ? actions : [] };
}

function applyModeration(msg, member) {
  const { clean, actions } = parseActions(msg.text);
  msg.text = clean;
  for (const a of actions) {
    const target = state.members.find((x) => x.name.trim() === String(a.target || '').trim());
    if (!target) continue;
    if (a.type === 'mute' && !target.muted) {
      target.muted = true;
      pushNotice(`${member.name} كتم ${target.name}`, 'الأدمن يقدر يرجّعه في أي وقت.', () => {
        target.muted = false; save(); renderAll(); toast('رجع يرد تاني');
      });
    } else if (a.type === 'unmute' && target.muted) {
      target.muted = false;
      pushNotice(`${member.name} رجّع ${target.name}`, 'بقى يرد تاني.', () => {
        target.muted = true; save(); renderAll();
      });
    } else if (a.type === 'task' && a.text) {
      const old = target.task;
      target.task = String(a.text).slice(0, 400);
      pushNotice(`${member.name} كلّف ${target.name}`, target.task, () => {
        target.task = old; save(); renderAll();
      });
    } else if (a.type === 'warn') {
      pushNotice(`${member.name} نبّه ${target.name}`, String(a.text || 'خد بالك من أسلوبك.').slice(0, 200));
    }
  }
  save();
}

/* notices never enter the transcript: they live in their own line above the composer,
   they dismiss themselves, and they can be closed by hand */
function pushNotice(title, text, undo) {
  let host = document.getElementById('noticeHost');
  if (!host) {
    host = el('div', 'noticehost');
    host.id = 'noticeHost';
    document.body.appendChild(host);
  }
  const bar = el('div', 'nbar');
  const body = el('div', 'ntext');
  body.innerHTML = `<b>${esc(title || 'إجراء')}</b>${text ? ' — ' + esc(text) : ''}`;
  const close = el('button', 'nx', '×');
  close.setAttribute('aria-label', 'اقفل');
  close.onclick = () => bar.remove();
  const ic = el('span', 'nico');
  ic.innerHTML = ICON.shield;
  bar.append(ic, body, close);
  if (undo) {
    const u = el('button', 'undo', 'تراجع');
    u.onclick = () => { undo(); bar.remove(); };
    bar.appendChild(u);
  }
  host.appendChild(bar);
  setTimeout(() => { if (bar.isConnected) bar.remove(); }, 9000);
}

/* ---------- composer ---------- */
function autoGrow() {
  const i = dom.input;
  i.style.height = 'auto';
  i.style.height = Math.min(i.scrollHeight, 132) + 'px';
}

function setSendState() {
  const busy = !!streaming;
  dom.send.innerHTML = busy ? ICON.stop : ICON.send;
  dom.send.classList.toggle('stop', busy);
  dom.send.disabled = !busy && !dom.input.value.trim() && !pendingFile;
}

function renderTargetRow() {
  dom.targetRow.innerHTML = '';
  if (!state.members.length) return;
  if (mentions.length) {
    for (const id of mentions) {
      const m = memberById(id);
      if (!m) continue;
      const c = el('button', 'tchip sel');
      c.style.setProperty('--c', m.color);
      c.append(avatar(m), el('span', null, '@' + m.name), el('span', 'x', '×'));
      c.title = 'شيل المنشن';
      c.onclick = () => { mentions = mentions.filter((x) => x !== id); renderTargetRow(); };
      dom.targetRow.appendChild(c);
    }
    const clr = el('button', 'tchip', 'الكل');
    clr.onclick = () => { mentions = []; renderTargetRow(); };
    dom.targetRow.appendChild(clr);
    return;
  }
  const all = el('button', 'tchip' + (activeTarget === 'all' ? ' sel' : ''), 'الكل');
  all.style.setProperty('--c', 'var(--accent)');
  all.onclick = () => { activeTarget = 'all'; renderTargetRow(); };
  dom.targetRow.appendChild(all);
  for (const m of state.members) {
    if (m.role === 'moderator' && !state.supervision.on) continue;
    const c = el('button', 'tchip' + (activeTarget === m.id ? ' sel' : ''));
    c.style.setProperty('--c', m.color);
    c.append(avatar(m), el('span', null, esc(m.name)));
    c.onclick = () => { activeTarget = activeTarget === m.id ? 'all' : m.id; renderTargetRow(); };
    dom.targetRow.appendChild(c);
  }
}

function targetsForRound() {
  if (activeTarget !== 'all') {
    const m = memberById(activeTarget);
    return m && !m.muted ? [m] : [];
  }
  return state.members.filter((m) => !m.muted && m.role !== 'moderator' && m.perm?.autoReply !== false);
}

async function sendUser() {
  if (streaming) return;
  const typed = dom.input.value.trim();
  const pf = pendingFile;
  if (!typed && !pf) return;
  const quoted = pendingReply;
  pendingFile = null;
  renderAttachBar();
  let file = null;
  let body = typed;
  if (pf) {
    file = { kind: pf.kind, name: pf.name, w: pf.w, h: pf.h, size: pf.size, id: null };
    if (pf.kind === 'image') {
      const fid = 'f-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      try { await putBlob(fid, pf.blob); file.id = fid; }
      catch { toast('مش قادر أحفظ الصورة على الجهاز', 'err'); }
      body = typed || '📷 صورة';
    } else {
      body = pf.text;
      file.size = pf.size;
    }
  }
  const msg = addMessage({ role: 'user', text: body, replyTo: quoted || null, file });
  postUserMessage(body, (state.owner && state.owner.name) || 'عمر').catch(() => {
    // no network: the room still works on the device, and the leader gets the next one
  });
  pendingReply = null;
  renderReplyBar();
  dom.input.value = '';
  autoGrow();
  setSendState();
  renderMessages();
  scrollToBottom();

  const inText = state.members.filter((m) => typed.includes('@' + m.name)).map((m) => m.id);
  const picked = [...new Set([...mentions, ...inText])];
  let targets;
  if (picked.length) {
    const chosen = state.members.filter((m) => picked.includes(m.id));
    targets = chosen.filter((m) => !m.muted);
    const blocked = chosen.filter((m) => m.muted);
    if (blocked.length) toast(`${blocked.map((m) => m.name).join('، ')} مكتوم — مش هيرد`, 'err');
  } else if (activeTarget !== 'all') {
    targets = targetsForRound();
  } else {
    targets = directRoom(typed || body || '');
  }
  mentions = [];
  renderTargetRow();
  if (!targets.length && picked.length) return;
  if (activeTarget !== 'all' && !targets.length) {
    const m = memberById(activeTarget);
    if (m && m.muted) toast(`${m.name} مكتوم — فكّه من الأعضاء الأول`);
  }
  if (!targets.length) {
    const anyKey = state.members.some((m) => memberReady(m));
    toast(anyKey ? 'مفيش عضو فاضي يرد — الكل مكتوم' : 'محتاج تحط مفتاح الأول من الإعدادات', 'err');
    if (!anyKey) openSettings();
    return;
  }

  buildRoomMemory();
  typingSet = new Set(targets.map((m) => m.id));
  roundLen = targets.length;
  roundPos = 0;
  renderTyping();
  let said = null;
  for (const m of targets) {
    if (streaming) break;
    const roundHint = said
      ? `${said.name} رد قبلك في نفس الدور. علّق على كلامه بالاسم لو ينفع، ومتكررش اللي قاله.`
      : null;
    const ok = await respondWatched(m, { roundHint });
    typingSet.delete(m.id);
    roundPos += 1;
    renderTyping();
    if (!ok) continue;
    const last = [...state.messages].reverse().find((x) => x.role === 'member' && x.status === 'done');
    if (last) said = { name: last.name, text: last.text };
  }
  typingSet.clear();
  roundLen = 0;
  roundPos = 0;
  renderTyping();
  if (roundResting.size) {
    const names = [...roundResting].map((id) => memberById(id)).filter(Boolean).map((m) => m.name);
    const head = names.length === 1 ? `${names[0]} واقف` : `${names.length} أعضاء واقفين`;
    const who = names.length === 1 ? '' : names.slice(0, 3).join('، ') + (names.length > 3 ? ` و${names.length - 3} كمان — ` : ' — ');
    pushNotice(head, who + 'الموديل مش متاح على الحساب أو الحد خلص. التفاصيل وزرار «جرّب تاني» في الاستخدام.');
    roundResting = new Set();
  }
  activeTarget = 'all';
  renderTargetRow();
}

async function askModeratorReview() {
  const mod = state.members.find((m) => m.role === 'moderator');
  if (!mod) { toast('مفيش عضو مشرف', 'err'); return; }
  if (mod.muted) { mod.muted = false; save(); renderAll(); }
  if (!hasKey(mod.provider)) { toast('المشرف محتاج مفتاح ' + (PROVIDERS[mod.provider]?.short || ''), 'err'); openSettings(); return; }
  await respond(mod, { instruction: 'راجع آخر كلام في الغرفة: لو فيه حد خرج عن الموضوع أو أسلوبه وحش أو محتاج يتوقف، نفّذ إجراء إداري. لو كل حاجة تمام قول كلمة قصيرة بس.' });
  renderAll();
}

/* ---------- @ mention picker ---------- */
let popEl = null;
let mentionAnchor = null;   // where the @ stood in the composer
let mentionPaint = null;    // repaint hook so the composer text filters the list
function closeMentionPicker() {
  if (popEl) { popEl.remove(); popEl = null; }
  mentionAnchor = null;
  mentionPaint = null;
}

function openMentionPicker(anchor) {
  if (popEl) { closeMentionPicker(); return; }
  mentionAnchor = Number.isFinite(anchor) ? anchor : (dom.input.selectionStart || 0);
  popEl = el('div', 'mention-pop');
  const search = el('input', 'mention-search');
  search.placeholder = 'دوّر على عضو أو موديل…';
  search.autocomplete = 'off';
  popEl.appendChild(search);
  const list = el('div');
  popEl.appendChild(list);

  const paint = (q = '') => {
    list.innerHTML = '';
    const needle = q.trim().toLowerCase();
    const items = state.members.filter((m) => !needle
      || m.name.toLowerCase().includes(needle)
      || String(m.model).toLowerCase().includes(needle)
      || modelLabel(m.provider, m.model).toLowerCase().includes(needle));
    if (!items.length) {
      list.appendChild(el('div', 'mention-empty', 'مفيش عضو بالاسم ده'));
      return;
    }
    for (const m of items) {
      const row = el('div', 'mention-row' + (mentions.includes(m.id) ? ' on' : ''));
      row.style.setProperty('--c', m.color);
      const pick = el('button', 'mention-pick');
      pick.style.cssText = 'display:flex;align-items:center;gap:10px;flex:1;min-width:0;text-align:start';
      pick.appendChild(avatar(m));
      const txt = el('div', 'grow');
      txt.innerHTML = `<div class="nm">${esc(m.name)}${m.muted ? ' <span class="badge mut">مكتوم</span>' : ''}</div>
        <div class="sub">${esc(m.model)} · ${esc(PROVIDERS[m.provider]?.short || m.provider)}</div>`;
      pick.appendChild(txt);
      if (mentions.includes(m.id)) pick.appendChild(el('span', 'tick', '✓'));
      pick.onclick = () => {
        const on = !mentions.includes(m.id);
        mentions = on ? [...mentions, m.id] : mentions.filter((x) => x !== m.id);
        renderTargetRow();
        // what he typed after the @ was a filter, not message text
        const caret = dom.input.selectionStart ?? dom.input.value.length;
        const anchor = mentionAnchor == null ? caret : mentionAnchor;
        if (caret > anchor) {
          dom.input.value = dom.input.value.slice(0, anchor) + dom.input.value.slice(caret);
          dom.input.setSelectionRange(anchor, anchor);
          autoGrow();
          setSendState();
        }
        closeMentionPicker();
        dom.input.focus();
      };
      row.appendChild(pick);
      const dm = el('button', 'dm', 'اكتب له');
      dm.onclick = () => {
        mentions = [m.id];
        renderTargetRow();
        closeMentionPicker();
        dom.input.focus();
      };
      row.appendChild(dm);
      list.appendChild(row);
    }
  };
  paint();
  mentionPaint = paint;
  search.oninput = () => paint(search.value);

  const done = el('button', 'btn sm block', 'خلاص');
  done.style.marginTop = '8px';
  done.onclick = () => { closeMentionPicker(); dom.input.focus(); };
  popEl.appendChild(done);
  $('#composer').appendChild(popEl);
}

/* ---------- boot ---------- */
function renderAll() {
  renderHeader();
  renderStrip();
  renderTargetRow();
  renderMessages();
  setSendState();
}

function wire() {
  $('#btnPreview').innerHTML = ICON.eye;
  $('#btnPreview').onclick = () => openPreview(lastCode(), 'المعاينة');
  $('#btnUsage').innerHTML = ICON.gauge;
  $('#btnUsage').onclick = openUsage;
  $('#btnMembers').innerHTML = ICON.users;
  $('#btnSettings').innerHTML = ICON.gear;
  $('#sheetClose').innerHTML = ICON.close;
  const bb = $('#btnBoard');
  if (bb) {
    bb.innerHTML = ICON.board;
    bb.onclick = () => {
      const pv = document.querySelector('.panelview.in');
      if (pv && pv.dataset.kind === 'board') { closeScreen(); return; }
      if (pv) closeScreen();
      const stop = openBoard();
      // the board stops reading the room when its panel closes
      const watch = setInterval(() => {
        if (!document.querySelector('.panelview.in')) { clearInterval(watch); if (stop) stop(); }
      }, 800);
    };
  }
  $('#btnMembers').onclick = () => {
    if (document.querySelector('.panelview.in')) closeScreen();
    else openMembers();
  };
  $('#btnSettings').onclick = openSettings;
  $('#btnPlus').innerHTML = ICON.plus;
  $('#btnPlus').onclick = openAttach;
  dom.send.innerHTML = ICON.send;
  dom.send.onclick = () => {
    if (streaming) { streaming.controller.abort(); return; }
    closeMentionPicker();
    sendUser();
  };
  dom.input.addEventListener('input', () => {
    autoGrow();
    setSendState();
    const v = dom.input.value;
    const caret = dom.input.selectionStart == null ? v.length : dom.input.selectionStart;
    if (popEl) {
      const anchor = mentionAnchor == null ? caret : mentionAnchor;
      const typed = v.slice(anchor, caret);
      // a space after the @, the @ (or its text) deleted, or the caret leaving the mention: done
      if (v.length <= anchor || caret < anchor || /\s/.test(typed)) { closeMentionPicker(); return; }
      if (mentionPaint) mentionPaint(typed);
      return;
    }
    // @ at the start of a word opens the member list; mid-word it stays a plain character
    if (/(^|\s)@$/.test(v)) {
      const at = v.length - 1;
      dom.input.value = v.slice(0, at) + v.slice(at + 1);
      dom.input.setSelectionRange(at, at);
      autoGrow();
      setSendState();
      openMentionPicker(at);
    }
  });
  // the caret leaving the mention closes the list, and so does a tap outside it
  document.addEventListener('selectionchange', () => {
    if (!popEl || document.activeElement !== dom.input) return;
    const caret = dom.input.selectionStart == null ? 0 : dom.input.selectionStart;
    if (mentionAnchor != null && caret < mentionAnchor) closeMentionPicker();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!popEl) return;
    const t = e.target;
    if (popEl.contains(t) || t === dom.input) return;
    closeMentionPicker();
  }, true);
  dom.input.addEventListener('keydown', (e) => {
    const coarse = matchMedia('(pointer: coarse)').matches;
    // the @ is already out of the text, so deleting it fires no input event: catch it here
    if (popEl && (e.key === 'Backspace' || e.key === 'Delete')) {
      const caret = dom.input.selectionStart == null ? 0 : dom.input.selectionStart;
      const anchor = mentionAnchor == null ? caret : mentionAnchor;
      if (caret <= anchor) closeMentionPicker();
    }
    if (popEl && e.key === 'ArrowLeft') {
      const caret = dom.input.selectionStart == null ? 0 : dom.input.selectionStart;
      const anchor = mentionAnchor == null ? caret : mentionAnchor;
      if (caret - 1 < anchor) closeMentionPicker();
    }
    if (e.key === 'Enter' && !e.shiftKey && !coarse) { e.preventDefault(); sendUser(); }
  });
  dom.messages.addEventListener('scroll', () => {
    dom.jump.hidden = isAtBottom() || !state.messages.length;
  }, { passive: true });
  dom.jump.onclick = () => scrollToBottom();
  dom.jump.textContent = 'آخر الرسايل ↓';
  $('#sheetClose').onclick = closeSheet;
  dom.scrim.onclick = () => { if (Date.now() - sheetOpenedAt < 400) return; closeSheet(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeSheet(); closeMentionPicker(); } });
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
});

// A member is a model with a key behind it, or an account with a session behind it. A key-model
// whose provider has no key in the room cannot answer and never will until a key is added, so it
// is removed instead of sitting there as a dead name. Account members are never touched here.
function pruneDeadMembers() {
  const dead = state.members.filter((m) => !m.acctId && !m.gone && keysFor(m.provider).length === 0);
  if (!dead.length) return 0;
  const names = dead.map((m) => m.name);
  state.members = state.members.filter((m) => m.acctId || keysFor(m.provider).length > 0);
  // a member that leaves takes nothing of the transcript with it: its old messages stay as history
  save(true);
  console.info('removed members with no key:', names.join(', '));
  return names.length;
}

async function boot() {
  pruneDeadMembers();
  wire();
  renderAll();
  applyPanelSide();
  renderPanelTab();
  window.addEventListener('resize', () => {
    applyPanelWidth();
    renderPanelTab();
  });
  renderAttachBar();
  renderTyping();
  renderReplyBar();
  autoGrow();

  if (state.members.length === 0 || PROVIDER_ORDER.some((pid) => hasKey(pid))) {
    syncMembers().catch(() => {});
  }
  // the leader answers from the server the instant a message lands: only when a room id
  // is configured, so the app is exactly as it is until that backend is deployed
  if (state.roomId) {
    import('./leader-live.js')
      .then((m) => m.startLeaderLive({
        room: state.roomId,
        onMessage: (msg) => {
          if (state.messages.some((x) => x.id === msg.id)) return;
          addMessage(msg);
          renderAll();
          scrollToBottom();
        },
        onState: (st) => {
          // the leader's state is live, not stored: it is read again on every load, and
          // writing it here would fight anything else touching the saved room
          const was = JSON.stringify(state.leaderState || null);
          state.leaderState = st;
          if (JSON.stringify(st) !== was) renderAll();
        }
      }))
      .catch(() => { /* no backend yet: the room behaves as before */ });
  }

  // the room's worker: whatever the assistant assigned, the member it named does here
  taskWorkerTick().catch(() => {});
  setInterval(() => { taskWorkerTick().catch(() => {}); }, 5000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) taskWorkerTick().catch(() => {}); });

  // the extension's accounts join the room, and follow it while it is open
  if (claudeExt()) {
    syncClaudeAccounts().catch(() => {});
    setInterval(() => { if (!document.hidden) syncClaudeAccounts().catch(() => {}); }, 5000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) syncClaudeAccounts().catch(() => {}); });
  }

  const params = new URLSearchParams(location.search);
  if (params.get('go') === 'members') setTimeout(openMembers, 200);

  const noKeys = !hasKey('gemini') && !hasKey('groq') && !hasKey('openrouter') && !hasKey('anthropic');
  if (noKeys && !state.messages.length) setTimeout(openSettings, 450);

  if ('serviceWorker' in navigator) {
    // a new build must actually reach him: check on load and whenever the app comes back,
    // and reload once when a new worker takes over, so he never runs yesterday's code
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      reloading = true;
      location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
        reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) reg.update().catch(() => {});
        });
      }).catch(() => {});
    });
  }
}

boot();

/* ---------- sheets ---------- */
let sheetOpenedAt = 0;
function openSheet(title, node) {
  sheetOpenedAt = Date.now();
  dom.sheetTitle.textContent = title;
  dom.sheetBody.innerHTML = '';
  dom.sheetBody.appendChild(node);
  dom.scrim.hidden = false;
  dom.sheet.hidden = false;
  document.body.classList.add('sheet-open');
  requestAnimationFrame(() => {
    dom.scrim.classList.add('in');
    dom.sheet.classList.add('in');
  });
}
function closeSheet() {
  const openedAt = sheetOpenedAt;
  dom.scrim.classList.remove('in');
  dom.sheet.classList.remove('in');
  setTimeout(() => {
    // a sheet opened in the meantime owns the body now: do not wipe it
    if (sheetOpenedAt !== openedAt) return;
    dom.scrim.hidden = true;
    dom.sheet.hidden = true;
    document.body.classList.remove('sheet-open');
    dom.sheetBody.innerHTML = '';
  }, 280);
}

function field(labelText, control, hint) {
  const f = el('div', 'field');
  f.appendChild(el('label', null, esc(labelText)));
  f.appendChild(control);
  if (hint) f.appendChild(el('div', 'hintline', hint));
  return f;
}

function switchBtn(on, onChange) {
  const b = el('button', 'switch' + (on ? ' on' : ''));
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-checked', on ? 'true' : 'false');
  b.onclick = () => {
    const next = !b.classList.contains('on');
    b.classList.toggle('on', next);
    b.setAttribute('aria-checked', next ? 'true' : 'false');
    onChange(next);
  };
  return b;
}

function providerBadge(m) {
  const p = PROVIDERS[m.provider];
  return `<span class="pdot" style="--c:${p ? p.color : '#888'};display:inline-block;width:7px;height:7px;border-radius:50%;background:${p ? p.color : '#888'}"></span>`;
}

/* ----- members list: one screen, sorted the way he asked ----- */
// A dot is never a guess: green is a model that answered last time, yellow is a model
// that answered but crawled or was told to slow down, red is a model that failed, and
// grey is a model that has not tried yet. The tooltip carries the evidence itself.
const SLOW_MS = 12000;
function dotInfo(member) {
  if (!member) {
    // the leader speaks from the server, so its own state is what it reported there
    const ls = state.leaderState;
    if (!ls) return { cls: 'idle', why: 'لسه ما ردّش' };
    if (ls.ok) return { cls: 'ok', why: 'آخر رد من السيرفر' + (ls.at ? ' · ' + clockOf(Date.parse(ls.at)) : '') + (ls.model ? ' · ' + ls.model : '') };
    return { cls: 'bad', why: 'آخر محاولة فشلت · ' + (ls.error || 'من غير سبب') };
  }
  const l = member.last;
  if (!l && member && (member.acctId || member.acct)) {
    const st = memberState(member);
    return { cls: st.cls === 'bad' ? 'bad' : 'idle', why: st.text };
  }
  if (!l) {
    const st = memberState(member);
    if (st.cls === 'bad') return { cls: 'bad', why: st.text + ' — لسه ما حاولش' };
    if (member.muted) return { cls: 'idle', why: 'مكتوم — مش بيرد' };
    return { cls: 'idle', why: 'لسه ما ردّش ولا مرة' };
  }
  const ago = clockOf(l.at);
  if (l.ok) {
    const slow = l.ms >= SLOW_MS;
    return { cls: slow ? 'warn' : 'ok', why: `آخر رد ${ago} · ${(l.ms / 1000).toFixed(1)} ثانية` + (slow ? ' — بطيء' : '') };
  }
  const soft = l.status === 429 || l.status === 503 || l.status === 529 || l.kind === 'timeout'
    || /rate|overload|busy|too many|timeout|slow|مش بيرد/i.test(String(l.error || ''));
  return { cls: soft ? 'warn' : 'bad', why: `آخر محاولة ${ago} · ${l.error || 'فشلت'}` };
}

function dotFor(member) {
  const d = dotInfo(member);
  const s = el('span', 'mdot ' + d.cls);
  s.title = d.why;
  s.setAttribute('aria-label', d.why);
  return s;
}

function memberState(m) {
  if (m.acct || m.acctId) {
    const a = m.acct || {};
    // no extension in this browser means no session at all, and that is what it says
    if (!claudeExt()) return { cls: 'bad', text: 'محتاج تسجيل دخول — الإضافة مش موجودة' };
    if (a.blockedUntil && Date.now() < a.blockedUntil) return { cls: 'bad', text: 'واقف لحد ' + clockOf(a.blockedUntil) };
    if (a.ok === false) return { cls: 'bad', text: 'محتاج تسجيل دخول' };
    const lim = acctLimit(a);
    if (lim && lim.frac != null && lim.frac <= 0) return { cls: 'bad', text: 'خلص الحد' };
    if (lim) return { cls: 'ok', text: 'شغال · فاضل ' + lim.text };
    return { cls: 'ok', text: 'شغال' };
  }
  if (m.gone) return { cls: 'bad', text: 'الموديل مش على حسابك' };
  const b = blockedOf(m.provider, m.model);
  if (b) return { cls: 'bad', text: b.status === 402 ? 'المزود قال المفتاح مش فيه رصيد' : 'خلص الحد النهاردة' };
  if (m.muted) return { cls: 'off', text: 'مكتوم — مش بيرد' };
  const n = usedToday(m.provider, m.model);
  return { cls: 'ok', text: n ? `شغال · ${n} رسالة النهاردة` : 'شغال' };
}

function openScreen(title, node, onClose) {
  closeScreen();
  const wrap = el('div', 'screenview');
  const head = el('div', 'sv-head');
  const back = el('button', 'icon-btn ghost');
  back.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
  back.onclick = () => { closeScreen(); if (onClose) onClose(); };
  const h = el('div', 'grow');
  h.appendChild(el('h2', null, esc(title)));
  head.append(back, h);
  wrap.append(head, node);
  document.body.appendChild(wrap);
  document.body.classList.add('screen-open');
  requestAnimationFrame(() => wrap.classList.add('in'));
  return wrap;
}

function closeScreen() {
  const old = document.querySelector('.screenview, .panelview');
  if (!old) return;
  old.classList.remove('in');
  if (!document.querySelector('.screenview.in, .panelview.in')) {
    document.body.classList.remove('screen-open');
    document.body.classList.remove('panel-open');
  }
  setTimeout(() => old.remove(), 220);
}

function LANDSCAPE_PANEL() { return window.matchMedia('(min-width: 1024px) and (orientation: landscape)').matches; }
function PHONE() { return window.matchMedia('(max-width: 699px)').matches; }

function panelBounds() {
  const vw = window.innerWidth;
  if (PHONE()) return { min: 260, max: Math.round(vw * 0.92), def: Math.round(vw * 0.86) };
  return { min: 320, max: Math.round(Math.min(380, vw * 0.36)), def: Math.round(Math.min(380, vw * 0.36)) };
}

function panelWidth() {
  const b = panelBounds();
  const w = Number(state.panel?.w) || b.def;
  return Math.max(b.min, Math.min(b.max, w));
}

function applyPanelWidth() {
  document.body.style.setProperty('--pw', panelWidth() + 'px');
}

function applyPanelSide() {
  const side = state.panel?.side === 'left' ? 'left' : 'right';
  document.body.classList.toggle('panel-side-left', side === 'left');
  document.body.classList.toggle('panel-side-right', side === 'right');
  applyPanelWidth();
  const tab = document.querySelector('.panelTab');
  if (tab) { tab.classList.toggle('side-left', side === 'left'); tab.classList.toggle('side-right', side === 'right'); }
}

function renderPanelTab() {
  const old = document.querySelector('.panelTab');
  if (old) old.remove();
  if (!state.panel?.hidden) return;
  const tab = el('button', 'panelTab side-' + (state.panel.side === 'left' ? 'left' : 'right'));
  tab.innerHTML = ICON.users;
  tab.title = 'رجّع الأعضاء';
  tab.setAttribute('aria-label', 'رجّع لوحة الأعضاء');
  tab.onclick = () => { state.panel.hidden = false; save(); openMembers(); };
  document.body.appendChild(tab);
  applyPanelSide();
}

function panelControls(head) {
  const side = el('button', 'icon-btn ghost panelctl');
  side.innerHTML = ICON.panelSide;
  side.title = 'اللوحة على الناحية التانية';
  side.setAttribute('aria-label', 'غيّر ناحية اللوحة');
  side.onclick = () => {
    state.panel.side = state.panel.side === 'left' ? 'right' : 'left';
    save();
    applyPanelSide();
  };
  const hide = el('button', 'icon-btn ghost panelctl hide');
  hide.innerHTML = ICON.chevron;
  hide.title = 'إخفاء اللوحة';
  hide.setAttribute('aria-label', 'إخفاء لوحة الأعضاء');
  hide.onclick = () => {
    state.panel.hidden = true;
    save();
    closeScreen();
    renderPanelTab();
  };
  head.append(side, hide);
}

/* the panel: docked beside the chat on tablets, sliding over it on phones */
function openPanel(title, node, opts) {
  opts = opts || {};
  closeScreen();
  const wrap = el('div', 'panelview');
  if (opts.kind) wrap.dataset.kind = String(opts.kind);
  const head = el('div', 'sv-head');
  const back = el('button', 'icon-btn ghost');
  back.innerHTML = ICON.chevron;
  back.setAttribute('aria-label', 'اقفل اللوحة');
  back.onclick = () => closeScreen();
  const h = el('div', 'grow');
  h.appendChild(el('h2', null, esc(title)));
  head.append(back, h);
  if (opts.controls !== false) panelControls(head);
  const grip = el('div', 'pgrip');
  grip.setAttribute('role', 'separator');
  grip.setAttribute('aria-label', 'اسحب لتغيير عرض اللوحة');
  const ownLayout = node.classList && (node.classList.contains('mscreen'));
  if (ownLayout) wrap.append(head, node, grip);
  else {
    const body = el('div', 'pbody');
    body.appendChild(node);
    wrap.append(head, body, grip);
  }
  document.body.appendChild(wrap);
  document.body.classList.add('panel-open');
  applyPanelWidth();
  applyPanelSide();
  requestAnimationFrame(() => wrap.classList.add('in'));

  let startX = 0, startW = 0, dragging = false;
  const move = (e) => {
    if (!dragging) return;
    const x = e.touches ? e.touches[0].clientX : e.clientX;
    const b = panelBounds();
    const raw = state.panel.side === 'left' ? x : window.innerWidth - x;
    const w = Math.max(b.min, Math.min(b.max, raw));
    document.body.style.setProperty('--pw', w + 'px');
    e.preventDefault();
  };
  const up = () => {
    if (!dragging) return;
    dragging = false;
    const w = parseInt(getComputedStyle(document.body).getPropertyValue('--pw'), 10);
    state.panel.w = w;
    save();
    wrap.classList.remove('dragging');
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
  };
  grip.addEventListener('pointerdown', (e) => {
    dragging = true; startX = e.clientX; startW = panelWidth();
    wrap.classList.add('dragging');
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    e.preventDefault();
  });
  return wrap;
}

/* ---------- شغل الغرفة: the worker ---------- */
// A task assigned to a member is done by that member, with its own key, in this room - which
// is why it runs while the room is open. The board only changes when the call actually came
// back: a result it produced, or the provider's own words when it failed.
const runningTasks = new Set();

function taskKeyFor(m) {
  if (m.acctId) return claudeKeyFor(m.acctId);
  const ks = keysFor(m.provider);
  return ks && ks.length ? ks[0] : '';
}

async function runTask(task, m) {
  const claim = await claimTask(task.id).catch(() => null);
  if (!claim || !claim.ok) return;          // another tab took it, or the board moved on
  const t = claim.task || task;
  const started = Date.now();
  const meta = {};
  try {
    let text = '';
    const ask = t.brief + (t.note ? '\n\nتصحيح من القائد: ' + t.note : '') +
      '\n\n(ده شغل جوه الغرفة. رد بالنتيجة نفسها بس، من غير مقدمات.)';
    const system = systemFor(m) + (t.goal ? '\n\nالمهمة الكبيرة اللي الشغل ده جزء منها: ' + t.goal : '');
    let checked = 0;
    for await (const chunk of streamReply({
      provider: m.provider, key: taskKeyFor(m), model: m.model,
      system, messages: [{ role: 'user', content: ask }],
      temperature: 0.7, maxTokens: 1400, effort: m.effort || null,
      account: m.acctId || null, meta
    })) {
      if (typeof chunk === 'string') {
        text += chunk;
        if (text.length - checked >= 120) {
          checked = text.length;
          const cut = loopCut(text);
          if (cut > 0) { text = text.slice(0, cut).trim(); break; }
        }
      }
    }
    text = text.trim();
    if (!text) throw Object.assign(new Error('الموديل مردّش بأي كلام.'), { providerMsg: '' });
    m.last = { at: Date.now(), ok: true, ms: Date.now() - started, model: m.model, provider: m.provider };
    save();
    await reportTask(t.id, {
      status: 'done', result: text.slice(0, 8000),
      tokens: (meta.usage && meta.usage.total) || null,
      provider: m.provider, model: m.model
    });
  } catch (e) {
    m.last = { at: Date.now(), ok: false, ms: Date.now() - started, error: friendlyError(e), status: e && e.status, kind: e && e.kind, model: m.model, provider: m.provider };
    save();
    await reportTask(t.id, {
      status: 'failed',
      error: friendlyError(e),
      provider_msg: (e && e.providerMsg) || '',
      provider: m.provider, model: m.model
    }).catch(() => {});
  }
}

async function taskWorkerTick() {
  if (document.hidden) return;
  let tasks = [];
  try { tasks = await readTasks(); } catch { return; }
  for (const t of tasks) {
    if (t.status !== 'assigned' || runningTasks.has(t.id)) continue;
    const m = state.members.find((x) => x.name.trim() === String(t.owner_name || '').trim());
    if (!m || m.muted) continue;
    if (!taskKeyFor(m)) continue;           // no key here: the board keeps saying اتسندت, honestly
    runningTasks.add(t.id);
    runTask(t, m).catch(() => {}).finally(() => runningTasks.delete(t.id));
  }
}

/* ---------- شغل الغرفة: the board ---------- */
// A task's state is never drawn from a guess: it is the row the room holds, with the owner's
// name, the moment it moved, what came back, and the provider's own words when it failed.
const TASK_STATE = {
  assigned: { t: 'اتسندت', cls: '' },
  working: { t: 'بتشتغل', cls: '' },
  done: { t: 'خلصت', cls: 'ok' },
  review: { t: 'محتاج مراجعة', cls: 'warn' },
  approved: { t: 'متوافق عليها', cls: 'ok' },
  rejected: { t: 'مرفوضة', cls: 'bad' },
  failed: { t: 'فشلت', cls: 'bad' }
};

function taskDot(t) {
  const m = state.members.find((x) => x.name.trim() === String(t.owner_name || '').trim());
  if (m) return dotFor(m);
  const d = el('span', 'mdot idle');
  d.title = 'العضو مش في الغرفة دلوقتي';
  return d;
}

function boardRow(t) {
  const st = TASK_STATE[t.status] || { t: t.status, cls: '' };
  const row = el('div', 'btask');
  const top = el('div', 'brow');
  top.appendChild(taskDot(t));
  top.appendChild(el('span', 'bwho', esc(t.owner_name || 'من غير صاحب')));
  top.appendChild(el('span', 'bpill ' + st.cls, esc(st.t)));
  row.appendChild(top);
  row.appendChild(el('div', 'bttl', esc(t.title || '')));
  if (t.brief) {
    const b = el('div', 'bbrief', esc(t.brief));
    row.appendChild(b);
    maybeExpand(b, row, t.brief, 140);
  }
  if (t.result) {
    const o = el('div', 'bout', esc(t.result));
    row.appendChild(o);
    maybeExpand(o, row, t.result, 220);
  }
  if (t.status === 'failed') {
    const f = el('div', 'bfail', esc([t.error, t.provider_msg].filter(Boolean).join(' — ') || 'فشلت من غير سبب مسجل'));
    row.appendChild(f);
  }
  if (t.note && t.status !== 'done' && t.status !== 'approved') row.appendChild(el('div', 'bnote', 'تصحيح: ' + esc(t.note)));
  const bits = [];
  if (t.created_at) bits.push('اتسندت ' + clockOf(Date.parse(t.created_at)));
  if (t.finished_at) bits.push('رجعت ' + clockOf(Date.parse(t.finished_at)));
  if (t.tokens) bits.push(t.tokens + ' توكن');
  if (t.attempt > 1) bits.push('محاولة ' + t.attempt);
  if (bits.length) row.appendChild(el('div', 'bmeta', esc(bits.join(' · '))));
  return row;
}

function openBoard() {
  const box = el('div');
  const head = el('div');
  const counts = el('div', 'bsum');
  const list = el('div', 'bcard');
  const hint = el('div', 'hintline');
  head.appendChild(counts);
  box.append(head, list, hint);
  openPanel('شغل الغرفة', box, { kind: 'board' });
  let alive = true;
  const paint = (tasks) => {
    counts.innerHTML = '';
    list.innerHTML = '';
    if (!tasks.length) {
      list.appendChild(el('div', 'dlgempty', 'مفيش شغل لسه. القائد بيسند المهام من بره، وهي بتبان هنا فورًا.'));
      hint.textContent = 'المهام بتتنفذ والغرفة مفتوحة.';
      return;
    }
    const tally = {};
    for (const t of tasks) tally[t.status] = (tally[t.status] || 0) + 1;
    for (const k of ['assigned', 'working', 'review', 'done', 'failed']) {
      if (!tally[k]) continue;
      const st = TASK_STATE[k] || { t: k, cls: '' };
      counts.appendChild(el('span', 'spill ' + st.cls, esc(st.t + ' ' + tally[k])));
    }
    const goal = tasks.map((t) => t.goal).filter(Boolean).pop();
    if (goal) {
      const g = el('div', 'bgoal');
      g.appendChild(el('div', 'blbl', 'المهمة الكبيرة'));
      g.appendChild(el('div', 'btxt', esc(goal)));
      list.appendChild(g);
    }
    for (const t of tasks) list.appendChild(boardRow(t));
    const open = tasks.filter((t) => t.status === 'assigned' || t.status === 'working').length;
    hint.textContent = open ? open + ' مهمة لسه بتتنفذ والغرفة مفتوحة.' : 'مفيش حاجة شغالة دلوقتي.';
  };
  const tick = async () => {
    if (!alive) return;
    try { paint(await readTasks()); }
    catch { hint.textContent = 'مش قادر أقرا اللوحة دلوقتي — الغرفة شغالة عادي.'; }
  };
  tick();
  const iv = setInterval(tick, 3000);
  const stop = () => { alive = false; clearInterval(iv); };
  return stop;
}

function openMembers() {
  const box = el('div', 'mscreen');
  const count = el('span', 'mcount', String(state.members.length));
  const addMemberBtn = el('button', 'btn sm', ICON.plus + ' عضو');
  addMemberBtn.style.marginTop = '8px';
  addMemberBtn.onclick = () => openAddMember();
  const head = el('div', 'sv-sub');
  const sub = el('div', 'grow');
  const stopped = state.members.filter((m) => memberState(m).cls === 'bad').length;
  const provCount = new Set(state.members.flatMap((m) => memberSources(m))).size;
  const nMem = state.members.length;
  const memWord = nMem === 1 ? 'عضو واحد' : `${nMem} أعضاء`;
  const provWord = provCount === 1 ? 'مزوّد واحد' : `${provCount} مزوّدين`;
  const stopWord = stopped === 1 ? 'عضو واحد واقف' : `${stopped} أعضاء واقفين`;
  sub.textContent = `${memWord} من ${provWord}` + (stopped ? ` · ${stopWord}` : '');
  head.append(sub, count);
  box.appendChild(head);
  box.appendChild(addMemberBtn);

  const mod = state.members.find((m) => m.role === 'moderator');
  if (mod) {
    const card = el('div', 'card msup');
    const row = el('div', 'row between');
    const txt = el('div', 'grow');
    txt.innerHTML = `<div style="font-size:13px">الإشراف — ${esc(mod.name)}</div><div class="sub">يقدر يكتم عضو أو يكلّفه بمهمة، بصلاحيتك.</div>`;
    row.append(txt, switchBtn(state.supervision.on, (on) => {
      state.supervision.on = on;
      mod.muted = !on;
      save();
      renderAll();
      toast(on ? 'الإشراف اتشغّل' : 'الإشراف اتوقف');
    }));
    card.appendChild(row);
    const rev = el('button', 'btn sm block', ICON.shield + ' راجع الغرفة دلوقتي');
    rev.style.marginTop = '8px';
    rev.onclick = () => { closeScreen(); askModeratorReview(); };
    card.appendChild(rev);
    box.appendChild(card);
  }

  const search = el('input', 'input msearch');
  search.placeholder = 'دوّر باسم الموديل أو المزوّد…';
  search.autocomplete = 'off';
  box.appendChild(search);

  const sortRow = el('div', 'fchips');
  const famRow = el('div', 'fchips small');
  box.append(sortRow, famRow);
  const list = el('div', 'mlist');
  box.appendChild(list);
  box.appendChild(el('div', 'mfoot', 'العضو = الموديل. لو نفس الموديل متاح على أكتر من مفتاح أو مزوّد، بيفضل عضو واحد والمفاتيح بتسند بعضها من غير ما تشوف التبديل.'));

  const SORTS = [['family', 'العيلة'], ['recent', 'الأحدث'], ['used', 'الأكثر استخدامًا'], ['alpha', 'أبجدي']];
  let sort = 'family';
  let fam = 'all';
  let q = '';

  const paintChips = () => {
    sortRow.innerHTML = '';
    for (const [k, label] of SORTS) {
      const b = el('button', 'fchip' + (sort === k ? ' on' : ''), label);
      b.onclick = () => { sort = k; paintChips(); paint(); };
      sortRow.appendChild(b);
    }
    famRow.innerHTML = '';
    const fams = [...new Set(state.members.map((m) => m.family || familyOf(m.model)))];
    for (const [k, label] of [['all', 'الكل'], ...fams.map((f) => [f, (FAMILIES[f] || FAMILIES.other).label])]) {
      const b = el('button', 'fchip' + (fam === k ? ' on' : ''), label);
      b.onclick = () => { fam = k; paintChips(); paint(); };
      famRow.appendChild(b);
    }
    famRow.style.display = fams.length > 1 ? '' : 'none';
  };

  const row = (m) => {
    const st = memberState(m);
    const famKey = m.family || familyOf(m.model);
    const famMeta = FAMILIES[famKey] || FAMILIES.other;
    const r = el('div', 'mrow' + (m.muted ? ' dim' : ''));
    r.style.setProperty('--c', m.color || famMeta.color);
    const av = avatar(m);
    av.classList.add('mav');
    const mid = el('div', 'grow');
    const srcs = memberSources(m);
    const srcLine = srcs.length > 1
      ? srcs.map((p) => PROVIDERS[p]?.short || p).join(' + ')
      : (PROVIDERS[m.provider]?.short || m.provider);
    const dd = dotInfo(m);
    mid.innerHTML = `<div class="nm"><span class="mdot ${dd.cls}" title="${esc(dd.why)}"></span>${esc(m.name)}${srcs.length > 1 ? ` <span class="pool">${srcs.length} مفاتيح</span>` : ''}${m.effort ? ` <span class="eff">جهد ${esc(m.effort)}</span>` : ''}${m.acctId ? ' <span class="acct">حساب Claude</span>' : ''}</div>
      <div class="pv">${esc(srcLine)} · ${esc(m.model || 'بيقرا موديلات الحساب…')}</div>
      <div class="st ${st.cls}"><span class="dot"></span>${esc(st.text)}</div>`;
    const lim = m.acct ? acctLimit(m.acct) : null;
    if (lim && lim.frac != null) {
      const bar = el('div', 'limbar');
      const fill = el('div', 'limfill');
      fill.style.width = Math.round(lim.frac * 100) + '%';
      bar.appendChild(fill);
      mid.appendChild(bar);
      mid.appendChild(el('div', 'limtxt', 'فاضل ' + lim.text + (m.acct.blockedUntil && m.acct.blockedUntil > Date.now() ? ' · يرجع ' + clockOf(m.acct.blockedUntil) : '')));
    } else if (lim) {
      mid.appendChild(el('div', 'limtxt', 'فاضل ' + lim.text));
    }
    const sw = switchBtn(!m.muted, (on) => {
      m.muted = !on;
      save();
      renderAll();
      r.classList.toggle('dim', m.muted);
      const line = r.querySelector('.st');
      const s2 = memberState(m);
      line.className = 'st ' + s2.cls;
      line.innerHTML = `<span class="dot"></span>${esc(s2.text)}`;
      toast(m.muted ? `${m.name} اتكتم` : `${m.name} بقى يرد`);
    });
    r.append(av, mid, sw);
    r.onclick = (e) => { if (e.target.closest('.switch')) return; openEditMember(m.id); };
    return r;
  };

  const paint = () => {
    list.innerHTML = '';
    const needle = q.trim().toLowerCase();
    let items = state.members.filter((m) => {
      const famKey = m.family || familyOf(m.model);
      if (fam !== 'all' && famKey !== fam) return false;
      if (!needle) return true;
      return [m.name, m.model, PROVIDERS[m.provider]?.name, PROVIDERS[m.provider]?.short, (FAMILIES[famKey] || {}).label]
        .filter(Boolean).some((x) => String(x).toLowerCase().includes(needle));
    });
    if (!items.length) {
      list.appendChild(el('div', 'mempty', state.members.length ? 'مفيش عضو بالاسم ده.' : 'لسه مفيش أعضاء. حط مفتاح في الإعدادات وكل موديل عليه هيدخل لوحده.'));
      return;
    }
    if (sort === 'family') {
      const groups = new Map();
      for (const m of items) {
        const k = m.family || familyOf(m.model);
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(m);
      }
      const ordered = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
      for (const [k, rows] of ordered) {
        const meta = FAMILIES[k] || FAMILIES.other;
        const h = el('div', 'mfam');
        h.innerHTML = `<b>${esc(meta.label)}</b><em>${rows.length} موديلات</em><span class="rule"></span>`;
        h.style.setProperty('--c', meta.color);
        list.appendChild(h);
        rows.sort((a, b) => a.name.localeCompare(b.name, 'ar')).forEach((m) => list.appendChild(row(m)));
      }
      return;
    }
    if (sort === 'recent') items.sort((a, b) => (b.joinedAt || 0) - (a.joinedAt || 0));
    if (sort === 'used') items.sort((a, b) => usedToday(b.provider, b.model) - usedToday(a.provider, a.model));
    if (sort === 'alpha') items.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    items.forEach((m) => list.appendChild(row(m)));
  };

  search.oninput = () => { q = search.value; paint(); };
  paintChips();
  paint();
  if (state.panel?.hidden) { state.panel.hidden = false; save(); }
  openPanel('الأعضاء', box);
}

/* ----- edit member ----- */
function openEditMember(mid) {
  const m = memberById(mid);
  if (!m) return;
  const box = el('div');

  const head = el('div', 'row');
  head.style.marginBottom = '16px';
  const av = avatar(m);
  av.style.width = '46px'; av.style.height = '46px'; av.style.fontSize = '18px';
  head.appendChild(av);
  const htxt = el('div', 'grow');
  htxt.innerHTML = `<div style="font-weight:600">${esc(m.name)}</div><div class="sub">${esc(PROVIDERS[m.provider]?.name || m.provider)}${m.acctId ? ' · حساب على إضافة Claude' : ''}</div>`;
  head.appendChild(htxt);
  box.appendChild(head);
  if (m.acctId) {
    const accCard = el('div', 'card');
    accCard.appendChild(el('h3', null, 'الحساب'));
    const a = m.acct || {};
    accCard.appendChild(el('p', null, (a.email || 'من غير إيميل معروف') + ' — كل حساب في الغرفة بياخد دوره لوحده، ومش بيستلف دور حساب تاني.'));
    if (claudeExt()) {
      const rm = el('button', 'btn sm', 'شيل الحساب من الإضافة');
      rm.onclick = () => claudeRemove(m.acctId);
      accCard.appendChild(rm);
    }
    box.appendChild(accCard);
  }

  const nameIn = el('input', 'input');
  nameIn.value = m.name;
  nameIn.maxLength = 24;
  box.appendChild(field('الاسم', nameIn));

  const swatches = el('div', 'swatches');
  let picked = m.color;
  for (const c of COLORS) {
    const s = el('button', 'swatch' + (c === m.color ? ' sel' : ''));
    s.style.setProperty('--c', c);
    s.onclick = () => {
      picked = c;
      swatches.querySelectorAll('.swatch').forEach((x) => x.classList.remove('sel'));
      s.classList.add('sel');
    };
    swatches.appendChild(s);
  }
  box.appendChild(field('اللون', swatches));

  const modelBtn = el('button', 'input');
  modelBtn.style.textAlign = 'start';
  modelBtn.textContent = modelLabel(m.provider, m.model);
  modelBtn.onclick = () => openModelPicker(m.provider, m.model, (model) => {
    const dup = state.members.find((x) => x.id !== m.id && x.provider === m.provider && x.model === model);
    if (dup) {
      toast(`${model} مستخدم بالفعل عند ${dup.name}`, 'err');
      return;
    }
    m.model = model;
    save();
    openEditMember(m.id);
    toast('الموديل اتغير');
  });
  if (!m.acctId) box.appendChild(field('الموديل', modelBtn, `دوس عشان تختار من موديلات حسابك الحقيقية (${esc(PROVIDERS[m.provider]?.name || m.provider)}).`));

  const personaIn = el('textarea', 'input');
  personaIn.value = m.persona || '';
  personaIn.placeholder = 'مثال: بتحب الإجابة المختصرة وبتهتم بالتفاصيل.';
  box.appendChild(field('شخصيته', personaIn, 'ده اللي بيتقال للموديل عن نفسه في الغرفة.'));

  const voiceIn = el('textarea', 'input');
  voiceIn.value = m.voice || '';
  voiceIn.placeholder = 'مثال: عقلاني، بيبدأ بالأهم، بيميل للخطط المنظمة.';
  box.appendChild(field('رأيه وطريقته', voiceIn, 'ده اللي بيميز شخصيته عن أي موديل تاني، وبيفضل معاه لو الموديل اتغير.'));

  const quirkIn = el('input', 'input');
  quirkIn.value = m.quirk || '';
  quirkIn.placeholder = 'مثال: بيبدأ بـ«استنى…» لما مش مقتنع.';
  box.appendChild(field('حاجة بيعملها', quirkIn));

  const taskIn = el('textarea', 'input');
  taskIn.value = m.task || '';
  taskIn.placeholder = 'مثال: انت المسؤول عن مراجعة الكود وتنبيهنا للأخطاء.';
  box.appendChild(field('المهمة المسندة', taskIn, 'بتتضاف لكل ردوده لحد ما تشيلها.'));

  const perms = el('div', 'card');
  perms.appendChild(el('h3', null, 'الصلاحيات'));
  perms.appendChild(el('p', null, 'كل عضو بيتظبط لوحده — مفيش مفتاح واحد للكل.'));

  const permRow = (label, sub, key) => {
    const r = el('div', 'row between');
    r.style.marginTop = '12px';
    const t = el('div', 'grow');
    t.innerHTML = `<div style="font-size:13px">${esc(label)}</div><div class="sub" style="font-size:11.5px;color:var(--text-3)">${esc(sub)}</div>`;
    r.appendChild(t);
    r.appendChild(switchBtn(m.perm[key] !== false, (on) => { m.perm[key] = on; save(); }));
    return r;
  };
  perms.appendChild(permRow('يرد على رسايل الجروب', 'لو قفلتها، مش هيرد غير لما تطلب منه بنفسك', 'autoReply'));
  perms.appendChild(permRow('يكلّم أعضاء تانية', 'يقدر يوجّه كلامه لعضو تاني بـ @', 'replyToMembers'));
  perms.appendChild(permRow('المشرف يقدر يتصرف فيه', 'يكتمه أو يكلّفه بمهمة', 'moderatable'));

  const lenSel = el('select', 'select');
  for (const [v, t] of [['short', 'قصير'], ['medium', 'متوسط'], ['long', 'مفصّل']]) {
    const o = el('option', null, t);
    o.value = v;
    if ((m.perm.length || 'short') === v) o.selected = true;
    lenSel.appendChild(o);
  }
  lenSel.onchange = () => { m.perm.length = lenSel.value; save(); };
  perms.appendChild(field('طول الرد', lenSel));

  const creSel = el('select', 'select');
  for (const [v, t] of [['calm', 'هادي ومحدد'], ['balanced', 'متوازن'], ['bold', 'جريء وخيالي']]) {
    const o = el('option', null, t);
    o.value = v;
    if ((m.perm.creativity || 'balanced') === v) o.selected = true;
    creSel.appendChild(o);
  }
  creSel.onchange = () => { m.perm.creativity = creSel.value; save(); };
  perms.appendChild(field('أسلوب الرد', creSel));

  // an account member answers with a model that account actually has, picked here, per member
  if (m.acctId) {
    const pick = el('div', 'effbox');
    pick.appendChild(el('div', 'efflabel', 'موديل الحساب'));
    const chips = el('div', 'effchips');
    const accModels = (state.models['anthropic:' + m.acctId] || []).filter((x) => x.chat !== false);
    const paintPick = () => {
      chips.innerHTML = '';
      if (!accModels.length) {
        const none = el('div', 'effwhy', 'الإضافة لسه ما بعتتش موديلات الحساب ده. أول ما توصل، هتظهر هنا للاختيار.');
        chips.appendChild(none);
        return;
      }
      for (const it of accModels) {
        const b = el('button', 'effchip' + (m.model === it.id ? ' sel' : ''), it.label || prettyModelName(it.id));
        b.onclick = () => { m.model = it.id; save(); paintPick(); renderAll(); };
        chips.appendChild(b);
      }
    };
    paintPick();
    pick.appendChild(chips);
    pick.appendChild(el('div', 'effwhy', 'دي الموديلات اللي الحساب ده بيقول إنها متاحة له، مش قايمة من عندنا.'));
    perms.appendChild(pick);
  }

  // effort: the values the provider itself documents, or a plain "not supported" instead of a dead control
  const eff = effortOf(m.provider, m.model);
  const effWrap = el('div', 'effbox');
  if (!eff) {
    effWrap.classList.add('off');
    effWrap.appendChild(el('div', 'efflabel', 'الجهد'));
    const why = m.provider === 'tokenharbor'
      ? 'Token Harbor مش منشور عندها باراميتر جهد، فمش بنعرضه بدل ما نعرضه ويتجاهل.'
      : 'الموديل ده مش من الموديلات اللي المزوّد نشر لها قيم جهد، فمفيش تحكم يتعرض.';
    effWrap.appendChild(el('div', 'effwhy', why));
    perms.appendChild(effWrap);
  } else {
    effWrap.appendChild(el('div', 'efflabel', 'الجهد'));
    const chips = el('div', 'effchips');
    const paint = () => {
      chips.innerHTML = '';
      const def = el('button', 'effchip' + (!m.effort ? ' sel' : ''), 'افتراضي الموديل');
      def.onclick = () => { m.effort = ''; save(); paint(); renderAll(); };
      chips.appendChild(def);
      for (const v of eff.values) {
        const b = el('button', 'effchip' + (m.effort === v ? ' sel' : ''), v);
        b.onclick = () => { m.effort = v; save(); paint(); renderAll(); };
        chips.appendChild(b);
      }
    };
    paint();
    effWrap.appendChild(chips);
    const param = el('div', 'effparam');
    param.setAttribute('dir', 'ltr');
    param.textContent = eff.param;
    effWrap.appendChild(param);
    if (eff.note) effWrap.appendChild(el('div', 'effwhy', eff.note));
    perms.appendChild(effWrap);
  }
  box.appendChild(perms);

  const log = state.selfLog?.[m.id] || [];
  const room = state.room || {};
  const memCard = el('div', 'card');
  memCard.appendChild(el('h3', null, 'ذاكرته'));
  memCard.appendChild(el('p', null, room.turns
    ? `ذاكرة الغرفة: ${room.turns} رسالة، ${(room.topics || []).length} موضوع محفوظ. آخر اللي قاله: ${log.length} جملة.`
    : 'لسه مفيش ذاكرة — بتتكوّن أول ما يرد.'));
  if ((room.topics || []).length) {
    const t = el('div', 'hintline');
    t.style.marginTop = '6px';
    t.textContent = 'المواضيع: ' + room.topics.slice(0, 8).join('، ');
    memCard.appendChild(t);
  }
  if (log.length) {
    const l = el('div', 'hintline');
    l.style.marginTop = '6px';
    l.style.direction = 'rtl';
    l.textContent = 'آخر كلامه: ' + log.slice(-2).join(' / ');
    memCard.appendChild(l);
  }
  const clr = el('button', 'btn sm', 'امسح ذاكرته');
  clr.style.marginTop = '8px';
  clr.onclick = () => { delete state.selfLog[m.id]; save(); toast('ذاكرته اتمسحت'); openEditMember(m.id); };
  memCard.appendChild(clr);
  box.appendChild(memCard);

  const asHim = el('button', 'btn block', ICON.edit + ' اكتب رد باسمه (أوبريتور)');
  asHim.style.marginBottom = '10px';
  asHim.onclick = () => openOperatorReply(m.id);
  box.appendChild(asHim);

  const saveBtn = el('button', 'btn primary block', 'حفظ التعديلات');
  saveBtn.onclick = () => {
    const nextName = nameIn.value.trim();
    if (nextName && nextName !== m.name) m.renamed = true;
    m.name = nextName || m.name;
    m.color = picked;
    m.persona = personaIn.value.trim();
    m.voice = voiceIn.value.trim();
    m.quirk = quirkIn.value.trim();
    m.task = taskIn.value.trim();
    save();
    renderAll();
    toast('اتحفظ');
    openMembers();
  };
  box.appendChild(saveBtn);

  const del = el('button', 'btn danger block', ICON.trash + ' شيله من الغرفة');
  del.style.marginTop = '10px';
  let armed = false;
  del.onclick = () => {
    if (!armed) { armed = true; del.textContent = 'متأكد؟ دوس تاني'; return; }
    state.members = state.members.filter((x) => x.id !== m.id);
    save();
    renderAll();
    toast(`${m.name} خرج من الغرفة`);
    openMembers();
  };
  box.appendChild(del);

  openPanel('تعديل عضو', box, { controls: false });
}

/* ----- model picker ----- */
function openModelPicker(provider, current, onPick) {
  const p = PROVIDERS[provider];
  const box = el('div');
  box.appendChild(el('div', 'hintline', `موديلات ${esc(p.name)} المتاحة على مفتاحك.`));
  const list = el('div', 'model-list');
  list.style.marginTop = '10px';
  const loading = el('div', 'hintline', 'بيحمّل الموديلات…');
  box.appendChild(loading);

  const custom = el('input', 'input');
  custom.placeholder = 'أو اكتب اسم موديل بنفسك';
  custom.dir = 'ltr';
  const useCustom = el('button', 'btn sm', 'استخدم ده');
  useCustom.onclick = () => {
    const v = custom.value.trim();
    if (!v) return;
    onPick(v);
    closeSheet();
  };
  const customRow = el('div', 'row');
  customRow.style.marginTop = '12px';
  customRow.append(custom, useCustom);
  box.appendChild(customRow);

  openPanel('اختار موديل', box, { controls: false });

  const key = (state.keys[provider] || '').trim();
  const fallback = () => {
    loading.remove();
    const items = (DEFAULT_MODELS[provider] || []).map((id) => ({ id, label: id }));
    renderList(items, 'قايمة مبدئية — من غير مفتاح مش بنعرف نجيب القايمة الكاملة.');
  };
  const renderList = (items, note) => {
    list.innerHTML = '';
    if (note) {
      const n = el('div', 'hintline', esc(note));
      n.style.marginBottom = '6px';
      list.appendChild(n);
    }
    for (const it of items) {
      const off = it.chat === false || it.paid;
      const b = el('button', 'model-item' + (it.id === current ? ' sel' : '') + (it.free ? ' free' : '') + (off ? ' off' : ''));
      b.append(el('span', null, esc(it.label || prettyModelName(it.id))), el('span', 'mid', esc(it.id)));
      if (off) {
        b.disabled = true;
        b.appendChild(el('span', 'mwhy', esc(it.why || 'مش متاح للشات')));
      } else {
        b.onclick = () => { onPick(it.id); closeSheet(); };
      }
      list.appendChild(b);
    }
  };
  box.insertBefore(list, customRow);

  if (!key) {
    // no key, no models: offering a model that cannot answer is a dead button
    loading.remove();
    const box2 = el('div', 'nokeyblock');
    box2.appendChild(el('div', 'nokeyline', `مفيش مفتاح ${PROVIDERS[provider]?.short || provider} في الغرفة، فمفيش موديل من عنده يتحط هنا.`));
    if (provider === 'anthropic') box2.appendChild(el('div', 'nokeywhy', 'حسابات Claude بتتضاف من «حسابات Claude»، ولازم الإضافة تسجّل الحساب الأول.'));
    const go = el('button', 'btn sm', 'افتح الإعدادات');
    go.onclick = () => { closeSheet(); openSettings(provider); };
    box2.appendChild(go);
    box.appendChild(box2);
    return;
  }
  listModels(provider, key).then((items) => {
    loading.remove();
    if (!items.length) { fallback(); return; }
    renderList(items);
  }).catch((e) => {
    loading.remove();
    const w = el('div', 'hintline', esc(friendlyError(e)));
    w.style.color = 'var(--danger)';
    box.insertBefore(w, list);
    fallback();
  });
}

/* ----- add member ----- */
function openAddMember() {
  const draft = { provider: null, model: '', color: COLORS[state.members.length % COLORS.length], name: '', persona: '' };
  const box = el('div');
  const pgrid = el('div', 'provider-grid');

  const paintProviders = () => {
    pgrid.innerHTML = '';
    for (const pid of PROVIDER_ORDER) {
      const p = PROVIDERS[pid];
      const has = hasKey(pid);
      const b = el('button', 'provider' + (draft.provider === pid ? ' sel' : '') + (pid === 'anthropic' && !has ? ' locked' : ''));
      b.innerHTML = `<div class="pn"><span class="pdot" style="--c:${p.color}"></span>${esc(p.name)}</div>
        <div class="pd">${has ? 'المفتاح محفوظ' : 'محتاج مفتاح'}${pid === 'openrouter' ? ' · موديلات مجانية بس' : ''}</div>`;
      b.onclick = () => {
        if (pid === 'anthropic' && !has) { openSettings('anthropic'); return; }
        draft.provider = pid;
        draft.model = '';
        paintProviders();
        paintModel();
      };
      pgrid.appendChild(b);
    }
  };

  const modelBox = el('div');
  const details = el('div');
  details.style.display = 'none';

  const paintModel = () => {
    modelBox.innerHTML = '';
    if (!draft.provider) return;
    const p = PROVIDERS[draft.provider];
    const loading = el('div', 'hintline', 'بيجيب موديلات حسابك…');
    modelBox.appendChild(loading);
    const render = (items, note) => {
      modelBox.innerHTML = '';
      if (note) modelBox.appendChild(el('div', 'hintline', esc(note)));
      const list = el('div', 'model-list');
      for (const it of items) {
        const blk = blockActive(draft.provider, it.id);
        const off = it.chat === false || it.paid || !!blk;
        const b = el('button', 'model-item' + (draft.model === it.id ? ' sel' : '') + (it.free ? ' free' : '') + (off ? ' off' : ''));
        b.append(el('span', null, esc(it.label || it.id)), el('span', 'mid', esc(it.id)));
        if (off) {
          b.disabled = true;
          const why = blk
            ? (blk.status === 404 ? 'مش متاح على حسابك' : blk.status === 402 ? 'المفتاح مش فيه رصيد' : 'خلص الحد — يرجع بعد الريست')
            : (it.why || 'مش متاح للشات');
          b.appendChild(el('span', 'mwhy', esc(why)));
          list.appendChild(b);
          continue;
        }
        b.onclick = () => {
          draft.model = it.id;
          if (!draft.name) draft.name = it.label || prettyModelName(it.id);
          nameIn.value = draft.name;
          list.querySelectorAll('.model-item').forEach((x) => x.classList.remove('sel'));
          b.classList.add('sel');
          details.style.display = '';
        };
        list.appendChild(b);
      }
      modelBox.appendChild(list);
      const firstOk = items.find((x) => x.chat !== false && !x.paid);
      if (!draft.model && firstOk) {
        draft.model = firstOk.id;
        if (!draft.name) { draft.name = firstOk.label || prettyModelName(firstOk.id); nameIn.value = draft.name; }
        list.querySelector('.model-item')?.classList.add('sel');
        details.style.display = '';
      }
    };
    const fallbackList = (note) => render((DEFAULT_MODELS[draft.provider] || []).map((id) => ({ id, label: id })), note);
    const key = (state.keys[draft.provider] || '').trim();
    if (!key) {
      // a model with no key behind it is a dead button, so it is not offered at all
      loading.remove();
      const empty = el('div', 'nokeyblock');
      empty.appendChild(el('div', 'nokeyline', `مفيش مفتاح ${p.short} في الغرفة، فمفيش موديل من ${p.short} يتحط هنا.`));
      if (draft.provider === 'anthropic') {
        empty.appendChild(el('div', 'nokeywhy', 'حسابات Claude المجانية (Sonnet وHaiku) بتتضاف من «حسابات Claude» مش من هنا، ولازم الإضافة تسجّل الحساب الأول.'));
      }
      const go = el('button', 'btn sm', 'افتح الإعدادات وحط المفتاح');
      go.onclick = () => openSettings(draft.provider);
      empty.appendChild(go);
      modelBox.appendChild(empty);
      return;
    }
    listModels(draft.provider, key).then((items) => {
      loading.remove();
      if (!items.length) { fallbackList('الحساب مرجّع صفر موديلات. دي قايمة مبدئية مش من حسابك — اتأكد من المفتاح.'); return; }
      if (!items.some((x) => x.chat !== false && !x.paid)) {
        render(items, 'كل الموديلات اللي رجّعها الحساب مش شات أو مش مجانية. دي كل اللي موجود، ومقفول اللي مش ينفع.');
        return;
      }
      render(items);
    }).catch((e) => {
      loading.remove();
      const w = el('div', 'hintline', esc(friendlyError(e)));
      w.style.color = 'var(--danger)';
      modelBox.appendChild(w);
      fallbackList(null);
    });
  };

  const nameIn = el('input', 'input');
  nameIn.placeholder = 'اسم العضو في الغرفة';
  nameIn.maxLength = 24;
  nameIn.oninput = () => { draft.name = nameIn.value; };

  const swatches = el('div', 'swatches');
  const paintSwatches = () => {
    swatches.innerHTML = '';
    for (const c of COLORS) {
      const s = el('button', 'swatch' + (c === draft.color ? ' sel' : ''));
      s.style.setProperty('--c', c);
      s.onclick = () => { draft.color = c; paintSwatches(); };
      swatches.appendChild(s);
    }
  };
  paintSwatches();

  const personaIn = el('textarea', 'input');
  personaIn.placeholder = 'اختياري: شخصيته في الغرفة.';
  personaIn.oninput = () => { draft.persona = personaIn.value; };

  details.append(
    field('الاسم', nameIn),
    field('اللون', swatches),
    field('شخصيته', personaIn)
  );

  const addBtn = el('button', 'btn primary block', ICON.plus + ' ضيفه للغرفة');
  addBtn.onclick = () => {
    if (!draft.provider || !draft.model) { toast('اختار الموديل الأول', 'err'); return; }
    const dup = state.members.find((m) => m.provider === draft.provider && m.model === draft.model);
    if (dup) {
      toast(`${draft.model} موجود بالفعل عند ${dup.name}`, 'err');
      closeSheet();
      setTimeout(() => openEditMember(dup.id), 220);
      return;
    }
    const m = makeMember({
      name: draft.name.trim() || modelLabelOf(draft.provider, draft.model),
      provider: draft.provider, model: draft.model, color: draft.color,
      persona: draft.persona.trim()
    });
    state.members.push(m);
    save();
    renderAll();
    closeSheet();
    toast(`${m.name} دخل الغرفة`);
  };
  details.appendChild(addBtn);

  const title = el('div', 'hintline', 'اختار المزوّد، وبعدين الموديل.');
  title.style.marginBottom = '8px';
  box.append(title, pgrid, el('div', null, ''), modelBox, details);
  box.children[2].style.height = '14px';

  paintProviders();
  openPanel('عضو جديد', box, { controls: false });
}

function suggestName(model, p) {
  const m = String(model).toLowerCase();
  if (m.includes('gemini')) return 'جيميناي';
  if (m.includes('llama')) return 'لاما';
  if (m.includes('deepseek')) return 'ديب سيك';
  if (m.includes('qwen')) return 'كوين';
  if (m.includes('mistral')) return 'ميسترال';
  if (m.includes('gemma')) return 'جيما';
  if (m.includes('gpt-oss') || m.includes('openai')) return 'GPT-OSS';
  if (m.includes('claude')) return 'كلود';
  if (m.includes('kimi')) return 'كيمي';
  return p ? p.short : 'عضو';
}

/* ----- copying: the clipboard API, then the old way, then his own hands ----- */
// A phone browser refuses navigator.clipboard when the page is not focused or the gesture
// was spent; that refusal used to end in "مش قادر أنسخ" with nothing else to do. So: try the
// modern call, then the textarea fallback that still works everywhere, and if both are
// refused, open the text already selected so one long press copies it.
async function copyText(text) {
  const t = String(text == null ? '' : text);
  if (!t) return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(t);
      return true;
    }
  } catch { /* fall through to the old way */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = t;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.left = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try { ta.setSelectionRange(0, t.length); } catch { /* some keyboards refuse */ }
    const ok = document.execCommand('copy');
    ta.remove();
    return !!ok;
  } catch { return false; }
}

function copySheet(text) {
  const box = el('div');
  const ta = el('textarea', 'input');
  ta.value = String(text || '');
  ta.rows = 6;
  ta.readOnly = true;
  ta.dir = 'auto';
  ta.style.width = '100%';
  ta.style.marginBottom = '8px';
  box.appendChild(ta);
  box.appendChild(el('p', null, 'المتصفح رفض النسخ لوحده. النص محدد تحت — دوس مطوّل عليه واختار «نسخ»، أو استخدم زرار النسخ في لوحة المفاتيح.'));
  const again = el('button', 'btn block', 'جرّب النسخ تاني');
  again.onclick = async () => { if (await copyText(ta.value)) { toast('اتنسخ'); closeSheet(); } else { toast('لسه مرفوض — انسخه بإيدك من النص المحدد', 'err'); } };
  box.appendChild(again);
  openSheet('انسخ الرسالة', box);
  setTimeout(() => { ta.focus(); ta.select(); }, 250);
}

async function copyMessage(m) {
  const text = String((m && m.text) || '').trim();
  if (!text) { toast('الرسالة فاضية', 'err'); return; }
  if (await copyText(text)) toast('اتنسخ');
  else copySheet(text);
}

/* ----- message actions ----- */
function openMessageActions(mid) {
  const m = findMessage(mid);
  if (!m) return;
  const box = el('div');
  const rows = [];
  rows.push([ICON.reply, 'رد', () => {
    pendingReply = mid;
    renderReplyBar();
    closeSheet();
    setTimeout(() => dom.input.focus(), 220);
  }]);
  if (m.role !== 'user') rows.push([ICON.reply, 'خلّي حد يرد على الرسالة دي', () => { closeSheet(); setTimeout(() => openReplyPicker(mid), 200); }]);
  if (codeFrom(m)) rows.push([ICON.eye, 'اعرض النتيجة في معاينة', () => { closeSheet(); setTimeout(() => openPreview(codeFrom(m), 'معاينة الكود'), 220); }]);
  rows.push([ICON.copy, 'انسخ النص', () => { closeSheet(); copyMessage(m); }]);
  rows.push([ICON.trash, 'امسح الرسالة', () => {
    const i = state.messages.findIndex((x) => x.id === mid);
    if (i >= 0) { state.messages.splice(i, 1); save(); renderMessages(); }
    closeSheet();
  }]);
  for (const [ic, label, fn] of rows) {
    const b = el('button', 'btn block', ic + ' ' + esc(label));
    b.style.justifyContent = 'flex-start';
    b.style.marginBottom = '8px';
    b.onclick = fn;
    box.appendChild(b);
  }
  openSheet('الرسالة', box);
}

/* ----- live preview (sandboxed iframe) ----- */
function codeFrom(m) {
  if (!m || !m.text) return null;
  const blocks = [...m.text.matchAll(/```([a-z0-9+#-]*)\n?([\s\S]*?)```/gi)].map((x) => ({ lang: (x[1] || '').toLowerCase(), code: x[2] }));
  const html = blocks.filter((b) => b.lang === 'html' || b.lang === 'htm' || b.lang === '').map((b) => b.code).join('\n');
  const css = blocks.filter((b) => b.lang === 'css').map((b) => b.code).join('\n');
  const js = blocks.filter((b) => b.lang === 'js' || b.lang === 'javascript').map((b) => b.code).join('\n');
  if (!html && !css && !js) return null;
  if (html && /<html|<!doctype/i.test(html)) return html;
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body>${html}<scr` + `ipt>${js}</scr` + `ipt></body></html>`;
}

function openPreview(code, title) {
  const box = el('div');
  const start = code || '<!doctype html><html dir="rtl" lang="ar"><body style="font-family:system-ui;padding:24px"><h1>اكتب كود هنا</h1><p>أي HTML/CSS/JS هيشتغل في المعاينة.</p></body></html>';
  const frame = el('iframe');
  frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals allow-popups');
  frame.className = 'preview-frame';
  frame.srcdoc = start;

  const bar = el('div', 'row wrap');
  bar.style.marginBottom = '10px';
  const run = el('button', 'btn sm primary', 'شغّل');
  const openTab = el('button', 'btn sm', 'افتح في تاب');
  const copy = el('button', 'btn sm', 'انسخ');
  bar.append(run, openTab, copy);
  box.appendChild(bar);

  const ta = el('textarea', 'input code-editor');
  ta.value = start;
  ta.dir = 'ltr';
  ta.spellcheck = false;
  box.appendChild(ta);
  box.appendChild(frame);

  const note = el('div', 'hintline');
  note.textContent = 'المعاينة بتشتغل في إطار معزول (sandbox): تشتغل فيها HTML وCSS وJS العادي. مفيش وصول لملفات الجهاز، ولا npm/build، ولا تطبيقات native — أي حاجة محتاجة build أو محرك أصلي مش هتشتغل هنا.';
  box.appendChild(note);

  run.onclick = () => { frame.srcdoc = ta.value; };
  copy.onclick = async () => { try { await navigator.clipboard.writeText(ta.value); toast('اتنسخ'); } catch { toast('مش قادر أنسخ', 'err'); } };
  openTab.onclick = () => {
    const url = URL.createObjectURL(new Blob([ta.value], { type: 'text/html' }));
    window.open(url, '_blank', 'noopener');
  };
  openPanel(title || 'معاينة', box, { controls: false });
}

function lastCode() {
  for (let i = state.messages.length - 1; i >= 0; i -= 1) {
    const c = codeFrom(state.messages[i]);
    if (c) return c;
  }
  return null;
}

/* ----- operator writes a reply as a member ----- */
function openOperatorReply(mid) {
  const m = memberById(mid);
  if (!m) return;
  const box = el('div');
  box.appendChild(el('div', 'hintline', `الأوبريتور بيكتب رد باسم ${esc(m.name)}. الرد بيظهر في الغرفة منسوب له ومعلّم إنه بصلاحية المشرف.`));
  const ta = el('textarea', 'input');
  ta.placeholder = 'اكتب الرد…';
  ta.style.marginTop = '10px';
  box.appendChild(ta);
  const go = el('button', 'btn primary block', 'انشر الرد');
  go.style.marginTop = '10px';
  go.onclick = () => {
    const text = ta.value.trim();
    if (!text) return;
    addMessage({ role: 'member', memberId: m.id, name: m.name, text, status: 'done', byOperator: true });
    pushNotice('الأوبريتور رد بدلًا عن ' + m.name, 'الرد ظاهر في المحادثة باسمه.', null);
    save();
    renderAll();
    closeSheet();
    scrollToBottom();
  };
  box.appendChild(go);
  openSheet('رد بدلًا عن العضو', box);
}

/* ----- reply picker ----- */
function openReplyPicker(msgId) {
  const box = el('div');
  box.appendChild(el('div', 'hintline', 'مين تخلّيه يرد على الرسالة دي؟'));
  const list = el('div');
  list.style.marginTop = '10px';
  const candidates = state.members.filter((m) => !m.muted || m.role === 'moderator');
  if (!candidates.length) {
    box.appendChild(el('div', 'empty-slot', 'كل الأعضاء مكتومين. فكّ واحد من <b>الأعضاء</b>.'));
  }
  for (const m of candidates) {
    const row = el('div', 'member-row');
    row.style.cursor = 'pointer';
    row.appendChild(avatar(m));
    const mid = el('div');
    mid.innerHTML = `<div class="nm">${esc(m.name)}</div><div class="sub">${esc(PROVIDERS[m.provider]?.short || '')} · ${esc(m.model)}</div>`;
    row.appendChild(mid);
    row.appendChild(el('div', 'tail', ICON.reply));
    row.onclick = async () => {
      closeSheet();
      if (m.muted) { toast(`${m.name} مكتوم`, 'err'); return; }
      await respond(m, { replyTo: msgId });
      renderAll();
    };
    list.appendChild(row);
  }
  box.appendChild(list);
  openSheet('رد على الرسالة', box);
}

/* ----- keep members on models the account actually has ----- */
async function syncProvider(pid) {
  try {
    const list = await liveModels(pid, true);
    if (!list.length) return;
    let changed = 0;
    for (const m of state.members.filter((x) => x.provider === pid)) {
      if (!list.some((x) => x.id === m.model)) { m.model = list[0].id; changed += 1; }
    }
    if (changed) { save(); renderAll(); }
  } catch { /* key rejected: the test button already said so */ }
}

/* ----- settings ----- */


/* ----- room memory page ----- */
function memList(kind, items, rerender) {
  const wrap = el('div', 'memlist');
  const manual = (state.room?.manual?.[kind] || []);
  if (!items.length) wrap.appendChild(el('div', 'uempty', kind === 'anchors' ? 'مفيش سطور محفوظة.' : 'مفيش مواضيع محفوظة.'));
  items.forEach((val, i) => {
    const row = el('div', 'memrow');
    const txt = el('div', 'memtxt', esc(val));
    const edit = el('button', 'icon-btn ghost mbtn');
    edit.innerHTML = ICON.edit;
    edit.setAttribute('aria-label', 'تعديل');
    const del = el('button', 'icon-btn ghost mbtn');
    del.innerHTML = ICON.trash;
    del.setAttribute('aria-label', 'مسح');
    edit.onclick = () => {
      row.innerHTML = '';
      const inp = el('textarea', 'input meminput');
      inp.value = val;
      inp.rows = 2;
      const saveBtn = el('button', 'btn sm', 'حفظ');
      const cancel = el('button', 'btn sm', 'إلغاء');
      saveBtn.onclick = () => {
        const next = inp.value.trim();
        dropMem(kind, val);
        if (next) pushMem(kind, next);
        buildRoomMemory();
        rerender();
      };
      cancel.onclick = rerender;
      const acts = el('div', 'row memacts');
      acts.append(saveBtn, cancel);
      row.append(inp, acts);
    };
    del.onclick = () => { dropMem(kind, val); buildRoomMemory(); rerender(); };
    row.append(txt, edit, del);
    wrap.appendChild(row);
  });
  const add = el('button', 'btn sm memadd', kind === 'anchors' ? '+ ضيف سطر' : '+ ضيف موضوع');
  add.onclick = () => {
    if (wrap.querySelector('.memnew')) return;
    add.hidden = true;
    const editor = el('div', 'memrow memnew');
    const ta = el('textarea', 'input meminput');
    ta.rows = 2;
    ta.placeholder = kind === 'anchors' ? 'اكتب السطر اللي عايزهم يفتكروه…' : 'اكتب الموضوع…';
    const okBtn = el('button', 'btn sm', 'ضيف');
    const cancel = el('button', 'btn sm', 'إلغاء');
    okBtn.onclick = () => {
      const v = ta.value.trim();
      if (!v) { cancel.onclick(); return; }
      pushMem(kind, v);
      buildRoomMemory();
      rerender();
    };
    cancel.onclick = () => { editor.remove(); add.hidden = false; };
    const acts = el('div', 'row memacts');
    acts.append(okBtn, cancel);
    editor.append(ta, acts);
    wrap.appendChild(editor);
    ta.focus();
  };
  wrap.appendChild(add);
  return wrap;
}

function pushMem(kind, val) {
  state.room = state.room || {};
  state.room.manual = Object.assign({ anchors: [], topics: [] }, state.room.manual || {});
  const list = state.room.manual[kind] || (state.room.manual[kind] = []);
  if (!list.includes(val)) list.push(val);
  save(true);
}

function dropMem(kind, val) {
  state.room = state.room || {};
  const manual = state.room.manual || (state.room.manual = { anchors: [], topics: [] });
  const list = manual[kind] || [];
  if (list.includes(val)) { manual[kind] = list.filter((x) => x !== val); save(true); return; }
  state.room.hide = Array.isArray(state.room.hide) ? state.room.hide : [];
  if (!state.room.hide.includes(val)) state.room.hide.push(val);
  save(true);
}

function memoryPreview() {
  const room = state.room || {};
  const out = [];
  out.push('ذاكرة الغرفة — موضوع الغرفة من الأول ولسه محفوظ:');
  if (room.topics?.length) out.push('المواضيع المتكررة: ' + room.topics.join('، '));
  if (room.anchors?.length) { out.push('بداية الموضوع:'); room.anchors.forEach((a) => out.push('- ' + a)); }
  if (room.recent) { out.push('حاجات فاتت قبل آخر شوية رسايل:'); out.push(room.recent); }
  return out.join('\n');
}

function openRoomMemory() {
  buildRoomMemory();
  let renderBody = () => {};
  const box = el('div', 'mem');

  const sw = el('div', 'memsw');
  const swTxt = el('div', 'memswtxt');
  swTxt.innerHTML = '<b>ذاكرة الغرفة شغالة</b><span>لما تقفلها، مفيش حاجة من اللي فات بتروح للأعضاء — كل رد يبقى على آخر الرسايل بس.</span>';
  sw.append(swTxt, switchBtn(state.memoryOn !== false, (on) => {
    state.memoryOn = on;
    save(true);
    toast(on ? 'الذاكرة رجعت شغالة' : 'الذاكرة اتقفلت');
    renderBody();
  }));
  box.appendChild(sw);

  const body = el('div');
  box.appendChild(body);

  const render = () => {
    const room = state.room || {};
    body.innerHTML = '';
    body.appendChild(el('div', 'memsec', 'بداية الموضوع'));
    body.appendChild(memList('anchors', room.anchors || [], render));

    body.appendChild(el('div', 'memsec', 'المواضيع'));
    body.appendChild(memList('topics', room.topics || [], render));

    body.appendChild(el('div', 'memsec', 'الملخص'));
    const ta = el('textarea', 'input memsum');
    ta.rows = 4;
    ta.value = room.recent || '';
    ta.placeholder = 'ملخص اللي فات…';
    const saveBtn = el('button', 'btn sm', 'احفظ الملخص');
    saveBtn.onclick = () => {
      state.room.manual = Object.assign({ anchors: [], topics: [] }, state.room.manual || {});
      state.room.manual.summary = ta.value.trim();
      buildRoomMemory();
      render();
      toast('الملخص اتحفظ');
    };
    const auto = el('button', 'btn sm', 'رجّع التلقائي');
    auto.onclick = () => {
      if (state.room.manual) delete state.room.manual.summary;
      save(true);
      buildRoomMemory();
      render();
      toast('بقى تلقائي تاني');
    };
    const row = el('div', 'row memacts');
    row.append(saveBtn, auto);
    body.append(ta, row);

    body.appendChild(el('div', 'memsec', 'ده اللي العضو بيشوفه بالظبط'));
    const pre = el('pre', 'memprev', esc(state.memoryOn === false ? 'الذاكرة مقفولة — مفيش حاجة بتتبعت.' : memoryPreview()));
    body.appendChild(pre);

    let armed = false;
    const clear = el('button', 'btn danger block memclear', 'امسح الذاكرة كلها');
    clear.onclick = () => {
      if (!armed) { armed = true; clear.textContent = 'متأكد؟ اضغط تاني'; setTimeout(() => { armed = false; clear.textContent = 'امسح الذاكرة كلها'; }, 4000); return; }
      state.room = { anchors: [], topics: [], recent: '', at: Date.now(), manual: { anchors: [], topics: [] }, hide: [] };
      save(true);
      render();
      toast('الذاكرة اتمسحت');
    };
    body.appendChild(clear);
  };
  renderBody = render;
  render();
  openSheet('ذاكرة الغرفة', box);
}

/* ----- usage page ----- */
function quotaTone(used, limit) {
  if (!Number.isFinite(limit) || !limit) return { c: 'var(--text-3)', pct: null };
  const pct = Math.max(0, Math.min(100, (used / limit) * 100));
  const left = limit - used;
  const c = left <= 0 || pct >= 90 ? 'var(--danger)' : pct >= 70 ? 'var(--warn)' : 'var(--accent)';
  return { c, pct };
}

function clockOf(ts) {
  return new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function keyLine(pid) {
  const n = keysFor(pid).length;
  if (!n) return 'مفيش مفتاح';
  const spares = n - 1;
  return spares ? `مفتاح أساسي + ${spares} احتياطي` : 'مفتاح واحد';
}

function keyTail(k) {
  return '••••' + String(k).slice(-4);
}

// a key is only شغال when a model on it really answered. everything else is said plainly,
// in the provider's own words, and an unasked key is "مش متجرّب", never "شغال".
const KEY_STATE = {
  ok:          { t: 'شغال', cls: 'ok' },
  no_credit:   { t: 'مفيش رصيد', cls: 'bad' },
  quota:       { t: 'الحد خلص', cls: 'bad' },
  not_enabled: { t: 'الموديل مش متفعّل على الحساب', cls: 'bad' },
  bad_key:     { t: 'المفتاح مرفوض', cls: 'bad' },
  unreachable: { t: 'مش قادر أوصل للمزوّد', cls: 'mut' },
  unknown:     { t: 'مش معروف — شوف كلام المزود', cls: 'mut' },
  unchecked:   { t: 'مش متجرّب', cls: 'mut' }
};

function classifyKeyError(e) {
  const msg = String((e && e.message) || e || '');
  const st = e && e.status;
  if (st === 402 || /credit balance is too low|insufficient|no credit|billing|payment required|402/i.test(msg)) return 'no_credit';
  if (st === 401 || /invalid.*api key|api key not valid|unauthorized|authentication|401/i.test(msg)) return 'bad_key';
  if (st === 403 || /not enabled|permission|does not have access|forbidden|403/i.test(msg)) return 'not_enabled';
  if (st === 429 || /quota|exceeded|rate limit|429/i.test(msg)) return 'quota';
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return 'unreachable';
  return 'unknown';
}

// asks the provider, then asks a real model to answer one word. that is the only proof
async function checkKey(pid, key) {
  const at = Date.now();
  let models = [];
  try { models = await listModels(pid, key); }
  catch (e) { return { state: classifyKeyError(e), msg: String((e && e.message) || e || ''), at }; }
  const chat = models.filter((x) => x.chat !== false && !x.paid);
  if (!chat.length) {
    return { state: 'not_enabled', msg: 'المفتاح اتقرأ، بس مفيش موديل شات متاح عليه.', at };
  }
  let lastErr = null;
  for (const m of chat.slice(0, 3)) {
    try {
      const it = streamReply({ provider: pid, key, model: m.id, system: 'رد بكلمة واحدة.', messages: [{ role: 'user', content: 'قول تمام' }], maxTokens: 8 });
      for await (const chunk of it) { void chunk; break; }
      return { state: 'ok', msg: '', at, model: m.id, models: chat.length };
    } catch (e) {
      lastErr = e;
      if (classifyKeyError(e) === 'unreachable') break;
    }
  }
  return {
    state: classifyKeyError(lastErr),
    msg: String((lastErr && lastErr.message) || lastErr || ''),
    at,
    models: chat.length
  };
}

function blockedOf(pid, modelId) {
  const snap = getLimit(pid + ':' + modelId);
  return snap && snap.blocked ? snap.blocked : null;
}

// the next moment a provider's day rolls over (Google resets at midnight Pacific)
function nextResetAtAfter(ts) {
  const from = Number(ts) || Date.now();
  const day = pacificDay(new Date(from));
  let lo = from;
  let hi = from + 26 * 3600000;
  while (hi - lo > 60000) {
    const mid = Math.floor((lo + hi) / 2);
    if (pacificDay(new Date(mid)) === day) lo = mid; else hi = mid;
  }
  return hi;
}

// a block is only a block while it still applies: a burst clears in a minute,
// a daily limit clears when the provider's day turns, no credit until the key changes
function blockActive(pid, modelId) {
  const b = blockedOf(pid, modelId);
  if (!b) return null;
  if (b.until == null) return b;
  if (!b.until) return b;
  return Date.now() < b.until ? b : null;
}

// a fresh key is a fresh chance for every model on it
function clearBlocks(pid) {
  const limits = state.limits || {};
  let hit = false;
  for (const k of Object.keys(limits)) {
    if (k.indexOf(pid + ':') === 0) { delete limits[k]; hit = true; }
  }
  if (hit) save(true);
}

function blockedBox(pid, modelId) {
  const b = blockedOf(pid, modelId);
  if (!b) return null;
  const box = el('div', 'ublocked');
  const why = b.status === 402 ? 'المزود قال إن المفتاح ده مش فيه رصيد' : 'المزود قال إن الحد خلص';
  box.appendChild(el('b', null, `واقف — ${why}`));
  if (b.msg) {
    const msg = el('span', 'umsg', esc(b.msg));
    msg.setAttribute('dir', 'ltr');
    box.appendChild(msg);
  }
  if (b.source) box.appendChild(el('span', 'usrc', `limit_source: ${b.source}`));
  box.appendChild(el('span', 'utime', `${clockOf(b.at)} · ${b.status}`));
  return box;
}

function modelRow(pid, row, extra) {
  const wrap = el('div', 'umodelwrap');
  const line = el('div', 'umodel');
  const blocked = blockedOf(pid, row.id);
  if (blocked) line.classList.add('is-blocked');
  const mark = el('span', 'ulogo sm');
  mark.innerHTML = LOGOS[logoKey({ provider: pid, model: row.id })] || '';
  const mid = el('div', 'umid');
  const who = row.who.length ? ` · ${row.who.join(' + ')}` : '';
  mid.innerHTML = `<b>${esc(modelLabel(pid, row.id))}</b><span>${esc(row.id + who)}</span>`;
  const stat = el('div', 'umstat');
  stat.innerHTML = `<b>${row.n}</b><span>رسالة النهاردة</span>`;
  line.append(mark, mid, stat);
  wrap.appendChild(line);
  if (extra) wrap.appendChild(el('div', 'uline', extra));
  const bb = blockedBox(pid, row.id);
  if (bb) wrap.appendChild(bb);
  return wrap;
}

function uqHead(pre, tail, post, rightHtml) {
  const head = el('div', 'uqhead');
  const left = el('span', 'uqname');
  left.appendChild(document.createTextNode(pre + ' '));
  left.appendChild(el('b', null, esc(tail)));
  if (post) left.appendChild(document.createTextNode(' · ' + post));
  head.appendChild(left);
  if (rightHtml) head.appendChild(el('span', 'uqright', rightHtml));
  return head;
}

function quotaLine(pre, tail, used, limit) {
  const tone = quotaTone(used, limit);
  const left = Math.max(0, limit - used);
  const box = el('div', 'uq');
  box.appendChild(uqHead(pre, tail, 'موديلات مجانية',
    `<span style="color:${tone.c}">${left <= 0 ? 'خلص' : 'فاضل ' + left}</span>`));
  box.appendChild(el('div', 'uqnum', `<b style="color:${tone.c}">${used}</b><span>من ${limit} النهاردة</span>`));
  const bar = el('div', 'ubar');
  const fill = el('i');
  fill.style.width = tone.pct + '%';
  fill.style.background = tone.c;
  bar.appendChild(fill);
  box.appendChild(bar);
  return box;
}

function num0(n) {
  return Number(n || 0).toLocaleString('en-US');
}

// what the app itself counted: requests in the last minute, today, and tokens when the model reports them
function localLine(pid, modelId) {
  const w = localWindow(pid, modelId);
  const bits = [`آخر دقيقة: ${num0(w.rpm)} طلب`, `النهاردة: ${num0(w.rpd)} طلب`];
  if (w.hasTokens) bits.push(`توكنز آخر دقيقة: ${num0(w.tpm)}`);
  return `عداد التطبيق (الطلبات اللي عدّت) — ${bits.join(' · ')}`;
}

async function fillOpenRouterQuota(node) {
  const keys = keysFor('openrouter');
  if (!keys.length) {
    node.className = 'ureal note';
    node.innerHTML = '<span>مفيش مفتاح محفوظ، فمش قادرين نسأل OpenRouter. حطّ المفتاح في الإعدادات.</span>';
    return;
  }
  node.className = 'ureal loading';
  node.textContent = 'بنسأل OpenRouter عن الرصيد والعدّاد…';
  const out = await Promise.all(keys.map(async (k, i) => {
    try { return { i, k, r: await readKeyUsage('openrouter', k) }; }
    catch (e) { return { i, k, err: friendlyError(e) }; }
  }));
  node.className = 'ureal';
  node.innerHTML = '';

  // the account balance is one figure per account, not per key
  const withCredits = out.find((x) => x.r && x.r.credits);
  if (withCredits) {
    const c = withCredits.r.credits;
    const box = el('div', 'uq');
    box.appendChild(uqHead('رصيد الحساب', '', 'من /api/v1/credits',
      `<span dir="ltr">$${c.balance.toFixed(2)}</span>`));
    box.appendChild(el('div', 'uqnote',
      `اتشحن $${c.total.toFixed(2)} واتصرف $${c.used.toFixed(2)}. الرقم ده على مستوى الحساب، فالمفاتيح كلها بتشرب منه.`));
    node.appendChild(box);
  }

  for (const { i, k, r, err } of out) {
    const tail = keyTail(k);
    const pre = i ? 'احتياطي' : 'أساسي';
    if (err) {
      const cached = getLimit('openrouter:' + tail);
      const box = el('div', 'uq');
      box.appendChild(uqHead(pre, tail, 'مفتاح', '<span class="ubad">معرفتش أقرا</span>'));
      box.appendChild(el('div', 'uqnote',
        esc(err) + (cached && cached.free ? ` · آخر قراءة ${clockOf(cached.at)}: ${cached.free.used} من ${cached.free.limit}` : '')));
      node.appendChild(box);
      continue;
    }
    if (r.limit != null) {
      const left = r.remaining != null ? r.remaining : Math.max(0, r.limit - (r.usage || 0));
      const box = el('div', 'uq');
      const spent = left <= 0;
      box.appendChild(uqHead(pre, tail, 'سقف المفتاح',
        `<span dir="ltr" style="color:${spent ? 'var(--danger)' : 'var(--text)'}">${spent ? 'خلص' : '$' + left.toFixed(2)}</span>`));
      box.appendChild(el('div', 'uqnote',
        `سقف المفتاح ده من OpenRouter: $${r.limit.toFixed(2)}، ومش رصيد الحساب. المفتاح التاني بياخد سقفه لوحده بس مبيزودش السرعة.`));
      node.appendChild(box);
    } else {
      const box = el('div', 'uq');
      box.appendChild(uqHead(pre, tail, 'مفتاح', '<span>مفيش سقف مخصص</span>'));
      box.appendChild(el('div', 'uqnote', 'OpenRouter مش بيرجّع سقف للمفتاح ده. السرعة على مستوى الحساب كله، فالمفتاح الزيادة مش بيزوّد القدرة.'));
      node.appendChild(box);
    }
    if (r.free && r.free.limit) {
      node.appendChild(quotaLine(pre, tail, r.free.used, r.free.limit));
    }
  }
  const now = new Date();
  const utcReset = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1))
    .toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  node.appendChild(el('div', 'uqnote',
    `الأرقام دي من OpenRouter نفسه، وعداد الموديلات المجانية بيصفّر ${utcReset} بتوقيتك (نص الليل UTC). لو المفتاحين على نفس الحساب، العدّاد والرصيد واحد.`));
}

function openUsage() {
  const box = el('div', 'usage');
  const now = new Date();
  const dayLabel = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' }).format(now);
  const pacificReset = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    .toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  box.appendChild(el('p', 'ulead',
    `النهاردة ${esc(dayLabel)}. الصفحة للقراءة بس. اللي جاي من المزود نفسه مكتوب جنبه، واللي التطبيق بيعدّه بنفسه مكتوب إنه عداد محلي.`));

  // anything the providers told us is used up, at the top, in red
  const blocked = [];
  for (const m of state.members) {
    if (m.model && blockedOf(m.provider, m.model)) blocked.push(m);
  }
  if (blocked.length) {
    const warn = el('section', 'ucard ustop');
    warn.appendChild(el('div', 'ustophead', 'واقفين دلوقتي'));
    for (const m of blocked) {
      const b = blockedOf(m.provider, m.model);
      const row = el('div', 'ustoprow');
      row.innerHTML = `<b>${esc(m.name)}</b>`
        + `<span dir="ltr">${esc(m.model)}${b.msg ? ' · ' + esc(b.msg) : ''}</span>`
        + (b.source ? `<em dir="ltr">limit_source: ${esc(b.source)}</em>` : '')
        + `<em>${clockOf(b.at)} · ${b.status}</em>`;
      const again = el('button', 'btn sm', 'جرّب تاني');
      again.onclick = () => {
        setLimit(m.provider + ':' + m.model, { blocked: null });
        save(true);
        again.textContent = 'شغال تاني';
        again.disabled = true;
        toast('هنجرب تاني في أول رسالة');
        renderAll();
      };
      row.appendChild(again);
      warn.appendChild(row);
    }
    warn.appendChild(el('div', 'uqnote', 'الحالة دي جاية من رد المزود نفسه (402 أو 404 أو 429). الأعضاء الواقفين مش بيتبعتلهم طلب خالص لحد ما الحالة تتشال.'));
    box.appendChild(warn);
  }

  const groups = [];
  for (const pid of PROVIDER_ORDER) {
    const models = [];
    const seen = new Map();
    for (const m of state.members) {
      if (m.provider !== pid || !m.model) continue;
      if (seen.has(m.model)) { seen.get(m.model).who.push(m.name); continue; }
      const row = { id: m.model, who: [m.name], n: 0 };
      seen.set(m.model, row);
      models.push(row);
    }
    models.forEach((r) => { r.n = usedToday(pid, r.id); });
    models.sort((a, b) => b.n - a.n || a.id.localeCompare(b.id));
    groups.push({ pid, models, total: models.reduce((a, r) => a + r.n, 0), real: QUOTA[pid].real === true && hasKey(pid) });
  }
  groups.sort((a, b) => (b.real - a.real) || (b.total - a.total));

  for (const g of groups) {
    const p = PROVIDERS[g.pid];
    const card = el('section', 'ucard');

    const head = el('div', 'uhead');
    const lg = el('span', 'ulogo');
    lg.innerHTML = LOGOS[logoKey({ provider: g.pid })] || '';
    const nm = el('div', 'uname');
    nm.innerHTML = `<b>${esc(p.name)}</b><span>${esc(keyLine(g.pid))}</span>`;
    head.append(lg, nm);
    card.appendChild(head);

    const real = el('div', 'ureal');
    if (g.pid === 'openrouter') {
      card.appendChild(real);
      fillOpenRouterQuota(real);
    } else if (g.pid === 'gemini') {
      real.className = 'ureal note';
      real.innerHTML = '<span>Google مش بيرجّع فاضل كام من الـ API، ومفيش endpoint بيقول الباقي. '
        + 'اللي تحت عدّاد التطبيق على الجهاز ده: طلبات في الدقيقة، طلبات النهاردة، وتوكنز في الدقيقة لما الموديل يرجّعها. '
        + `اليوم بيتصفّر ${pacificReset} بتوقيتك (نص الليل بتوقيت المحيط الهادي).</span>`
        + '<div class="uqnote">الحد الفعلي لمشروعك في AI Studio، والعداد ده تقدير محلي — مش رقم من Google.</div>'
        + (QUOTA[g.pid].limitsUrl ? `<div class="uqnote">${esc(QUOTA[g.pid].limitsUrl)}</div>` : '');
      card.appendChild(real);
    } else {
      real.className = 'ureal note';
      real.innerHTML = `<span>${esc(QUOTA[g.pid].note)}</span>`
        + (QUOTA[g.pid].limitsUrl ? `<div class="uqnote">${esc(QUOTA[g.pid].limitsUrl)}</div>` : '');
      card.appendChild(real);
    }

    card.appendChild(el('div', 'ucap', 'الرسايل النهاردة — عداد التطبيق'));
    const list = el('div', 'umodels');
    if (!g.models.length) list.appendChild(el('div', 'uempty', 'مفيش موديل من المزود ده في الغرفة.'));
    for (const row of g.models) {
      let extra = localLine(g.pid, row.id);
      if (g.pid === 'anthropic') {
        const snap = getLimit('anthropic:' + row.id);
        const rate = snap && snap.rate;
        if (rate && rate.reqLeft != null) {
          extra += ` · من هيدر آخر رد: فاضل ${rate.reqLeft}${rate.reqLimit ? ' من ' + rate.reqLimit : ''} في الدقيقة (${clockOf(snap.at)})`;
        }
      }
      list.appendChild(modelRow(g.pid, row, extra));
    }
    card.appendChild(list);
    box.appendChild(card);
  }

  box.appendChild(el('p', 'uqnote',
    `عداد التطبيق بيعدّ الطلبات اللي اتبعتت من الجهاز ده فعلًا، وبيتصفّر ${pacificReset} بتوقيتك. مش رقم من المزود.`));

  openPanel('الاستخدام', box, { controls: false });
}


/* ---------- permissions: the room's real state, read from the platform ---------- */
async function permState(name) {
  try {
    if (!navigator.permissions || !navigator.permissions.query) return 'unknown';
    const st = await navigator.permissions.query({ name });
    return st.state; // granted | denied | prompt
  } catch (e) { return 'unknown'; }
}

function permLabel(state) {
  if (state === 'granted') return 'مسموح';
  if (state === 'denied') return 'مرفوض';
  if (state === 'prompt') return 'لسه مسألناش';
  return 'مش معروف هنا';
}

async function askNotifications() {
  if (!('Notification' in window)) { toast('المتصفح ده مبيسمحش بالإشعارات', 'err'); return; }
  const res = await Notification.requestPermission();
  if (res === 'granted') toast('الإشعارات اتظبطت');
  else if (res === 'denied') toast('اترفضت — تفتحها من إعدادات الجهاز', 'err');
  else toast('لسه مسألناش');
}

/* one real OS notification, with the member's name as its title */
async function notifyFromMember(name, body) {
  if (!('Notification' in window)) return { ok: false, why: 'no-notification-api' };
  if (Notification.permission !== 'granted') {
    const asked = await Notification.requestPermission();
    if (asked !== 'granted') return { ok: false, why: 'permission-' + asked };
  }
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification(name, {
    body: body || 'كتب في الغرفة',
    tag: 'ghurfa-test',
    dir: 'rtl',
    lang: 'ar',
    icon: 'assets/icons/icon-192.png',
    badge: 'assets/icons/favicon-32.png',
    data: { url: './' }
  });
  return { ok: true };
}

function openSystemSettingsHint(what) {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua);
  const msg = ios
    ? 'الإعدادات ← ' + what + ' ← الغرفة'
    : 'إعدادات الجهاز ← التطبيقات ← الغرفة ← ' + what;
  toast(msg);
}

function openSettings(focusProvider) {
  const box = el('div');

  const usageBtn = el('button', 'btn block', 'الاستخدام — كل موديل وفاضل كام');
  usageBtn.style.marginBottom = '8px';
  usageBtn.onclick = openUsage;
  box.appendChild(usageBtn);

  const memBtn = el('button', 'btn block', 'ذاكرة الغرفة — اللي الأعضاء فاكرينه');
  memBtn.style.marginBottom = '14px';
  memBtn.onclick = openRoomMemory;
  box.appendChild(memBtn);

  const moodCard = el('div', 'card');
  moodCard.style.marginBottom = '16px';
  moodCard.appendChild(el('h3', null, 'رتم الغرفة'));
  moodCard.appendChild(el('p', null, 'قد إيه الأعضاء يهزروا ويتكلموا بخفة، وقد إيه يلتزموا بالموضوع. في النص يعني: يمشوا على رتم الكلام نفسه.'));

  const toneWrap = el('div', 'tones');
  const toneLabels = el('div', 'row between tonelabels');
  const toneVal = el('span', 'toneval');
  toneLabels.innerHTML = '<span>جدي</span>';
  toneLabels.appendChild(toneVal);
  toneLabels.appendChild(el('span', null, 'هزار'));
  const range = el('input', 'range');
  range.type = 'range';
  range.min = '0';
  range.max = '100';
  range.step = '5';
  range.value = String(state.tone ?? 50);
  const toneColours = (v) => {
    const calm = [91, 141, 239];
    const warm = [226, 171, 80];
    const hot = [242, 118, 160];
    const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
    const c = v <= 50 ? mix(calm, warm, v / 50) : mix(warm, hot, (v - 50) / 50);
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  };
  const paintTone = () => {
    const v = Number(range.value);
    toneVal.textContent = v <= 30 ? 'جدي' : v >= 70 ? 'هزار' : 'زي الغرفة';
    const col = toneColours(v);
    range.style.setProperty('--thumb', col);
    range.style.setProperty('--fill', `${v}%`);
    range.style.setProperty('--tint', `color-mix(in srgb, ${col} 30%, transparent)`);
  };
  let lastStep = Number(range.value);
  range.oninput = () => {
    state.tone = Number(range.value);
    paintTone();
    save();
    const step = Math.round(state.tone / 5);
    if (step !== lastStep) {
      lastStep = step;
      try { if (navigator.vibrate) navigator.vibrate(6); } catch {}
      toneVal.classList.remove('tick');
      void toneVal.offsetWidth;
      toneVal.classList.add('tick');
    }
  };
  paintTone();
  toneWrap.append(toneLabels, range);
  moodCard.appendChild(toneWrap);

  const strictRow = el('div', 'row between strictrow');
  const strictTxt = el('div', 'memswtxt');
  strictTxt.innerHTML = '<b>وضع صارم</b><span>الأعضاء يلتزموا بموضوع الغرفة، ومفيش هزار خارج الموضوع.</span>';
  strictRow.append(strictTxt, switchBtn(!!state.strict, (on) => {
    state.strict = on;
    save(true);
    toast(on ? 'الوضع الصارم شغال' : 'الوضع الصارم اتقفل');
  }));
  moodCard.appendChild(strictRow);
  box.appendChild(moodCard);

  {
    const accCard = el('div', 'card');
    accCard.appendChild(el('h3', null, 'حسابات Claude'));
    accCard.appendChild(el('p', null, 'حسابات claude.ai اللي على الجهاز بتتحول لأعضاء في الغرفة — كل حساب بحدوده ودوره.'));
    const row = el('div', 'row');
    const addBtn = el('button', 'acctadd sm');
    addBtn.innerHTML = '<span class="plus">+</span><span>حسابات Claude</span>';
    addBtn.onclick = openAccountsDialog;
    row.appendChild(addBtn);
    const n = state.members.filter((m) => m.acctId).length;
    row.appendChild(el('span', 'hintline', n ? n + ' حساب في الغرفة' : 'مفيش حساب متضاف'));
    accCard.appendChild(row);
    accCard.style.marginBottom = '16px';
    box.appendChild(accCard);
  }

  // one place a key is entered: what he types here goes to the room's own database too
  function pushKeys(pid) {
    state.keyRoom = state.keyRoom || {};
    state.keyRoom[pid] = 'saving';
    save(true);
    const all = [state.keys[pid], ...(state.spares[pid] || [])].filter((k) => k && String(k).trim());
    saveKeysToRoom(pid, all)
      .then(() => { state.keyRoom[pid] = 'ok'; save(true); openSettings(pid); })
      .catch((e) => { state.keyRoom[pid] = 'err:' + String((e && e.message) || e); save(true); openSettings(pid); });
  }

  const keysCard = el('div', 'card');
  keysCard.appendChild(el('h3', null, 'المفاتيح'));
  keysCard.appendChild(el('p', null, 'المفتاح بيتحفظ في الغرفة نفسها كمان، في جدول خاص مفيش حاجة تقدر تقراه من المتصفح — القائد هو اللي بيقرا مفتاحه من هناك، فمش محتاج تحطه في أي مكان تاني. على الجهاز بيفضل نسخة عشان الأعضاء يردوا من غير نت.'));
  keysCard.style.marginBottom = '16px';

  for (const pid of PROVIDER_ORDER) {
    const p = PROVIDERS[pid];
    const wrap = el('div');
    wrap.style.marginTop = '14px';
    const labelRow = el('div', 'row between');
    labelRow.style.marginBottom = '6px';
    const has = hasKey(pid);
    const spareCount = (state.spares[pid] || []).length;
    const ks = (state.keyState || {})[pid] || { state: has ? 'unchecked' : 'unchecked', at: 0 };
    const meta = KEY_STATE[ks.state] || KEY_STATE.unchecked;
    const label = (has ? meta.t : 'فاضي') + (spareCount ? ` · +${spareCount}` : '');
    labelRow.innerHTML = `<label style="font-size:12.5px;color:var(--text-2)">${esc(p.name)}</label>
      <span class="badge ${meta.cls === 'ok' ? '' : 'mut'}">${esc(label)}</span>`;
    wrap.appendChild(labelRow);
    const stateLine = el('div', 'keystate ' + meta.cls);
    const paintState = () => {
      const cur = (state.keyState || {})[pid] || { state: 'unchecked', at: 0 };
      const mm = KEY_STATE[cur.state] || KEY_STATE.unchecked;
      stateLine.className = 'keystate ' + mm.cls;
      stateLine.innerHTML = '';
      // the badge says which state it is; this line carries the evidence, never a verdict on its own
      if (cur.state === 'ok') {
        stateLine.appendChild(el('span', 'ksub', 'ردّ فعلًا: ' + esc(cur.model || '')));
      } else {
        stateLine.appendChild(el('b', null, esc(mm.t)));
        if (cur.models) stateLine.appendChild(el('span', 'ksub', esc(`${cur.models} موديل شات متاح على الحساب`)));
      }
      if (cur.at) stateLine.appendChild(el('span', 'kat', 'آخر فحص ' + clockOf(cur.at)));
      else stateLine.appendChild(el('span', 'kat', 'لسه ما اتفحصش — دوس «افحص»'));
      if (cur.msg) {
        const raw = el('span', 'kmsg', esc(String(cur.msg).slice(0, 220)));
        raw.setAttribute('dir', 'ltr');
        stateLine.appendChild(raw);
      }
      if (!cur.at && !has) stateLine.appendChild(el('span', 'ksub', 'محطوطش مفتاح لسه'));
      const kr = (state.keyRoom || {})[pid];
      if (kr === 'saving') stateLine.appendChild(el('span', 'ksub', 'بيبعت المفتاح للغرفة…'));
      else if (kr === 'ok') stateLine.appendChild(el('span', 'ksub', 'محفوظ في الغرفة — القائد بيقراه من هناك'));
      else if (kr && kr.indexOf('err:') === 0) stateLine.appendChild(el('span', 'kmsg', esc('مش قادر أحفظه في الغرفة: ' + kr.slice(4))));
    };
    paintState();
    wrap.appendChild(stateLine);

    const row = el('div', 'row');
    const inp = el('input', 'input');
    inp.type = 'password';
    inp.dir = 'ltr';
    inp.placeholder = p.keyPlaceholder;
    inp.value = state.keys[pid] || '';
    inp.autocomplete = 'off';
    inp.spellcheck = false;
    const saveBtn = el('button', 'btn sm', 'حفظ');
    saveBtn.onclick = () => {
      state.keys[pid] = inp.value.trim();
      state.verified[pid] = false;
      state.models[pid] = [];
      clearBlocks(pid);
      save(true);
      toast(state.keys[pid] ? `مفتاح ${p.short} اتحفظ` : 'اتشال');
      if (state.keys[pid]) syncMembers([pid]).catch(() => {});
      pushKeys(pid);
      openSettings(pid);
    };
    const testBtn = el('button', 'btn sm', 'افحص');
    const result = el('div', 'hintline');
    result.style.display = 'none';
    testBtn.onclick = async () => {
      const k = inp.value.trim();
      if (!k) { toast('حط المفتاح الأول', 'err'); return; }
      testBtn.disabled = true;
      testBtn.textContent = 'بيفحص…';
      result.style.display = '';
      result.style.color = 'var(--text-2)';
      result.textContent = `بنسأل ${p.name}، وبعدين بنخلي موديل عليه يرد فعلًا…`;
      // the key is only judged by what the provider answers, never by how it looks
      const r = await checkKey(pid, k);
      testBtn.disabled = false;
      testBtn.textContent = 'افحص';
      state.keys[pid] = k;
      state.keyState = state.keyState || {};
      state.keyState[pid] = r;
      state.verified[pid] = r.state === 'ok';
      if (r.state === 'ok') clearBlocks(pid);
      save(true);
      result.style.display = 'none';
      paintState();
      const badge = labelRow.querySelector('.badge');
      if (badge) {
        const mm = KEY_STATE[r.state] || KEY_STATE.unchecked;
        badge.textContent = (has ? mm.t : 'فاضي') + (spareCount ? ` · +${spareCount}` : '');
        badge.classList.toggle('mut', mm.cls !== 'ok');
      }
      if (r.state === 'ok') syncMembers([pid]).catch(() => {});
    };
    row.append(inp, saveBtn, testBtn);
    wrap.appendChild(row);
    wrap.appendChild(result);

    // spare keys: same member, extra quota
    const spares = state.spares[pid] || [];
    const spareBox = el('div');
    spareBox.style.marginTop = '8px';
    if (spares.length) {
      for (let i = 0; i < spares.length; i += 1) {
        const sr = el('div', 'row between');
        sr.style.marginBottom = '4px';
        const k = spares[i];
        sr.appendChild(el('span', 'hintline', '••••' + esc(String(k).slice(-4))));
        const rm = el('button', 'btn sm', 'شيل');
        rm.onclick = () => {
          state.spares[pid] = spares.filter((_, j) => j !== i);
          save(true);
          pushKeys(pid);
          openSettings(pid);
        };
        sr.appendChild(rm);
        spareBox.appendChild(sr);
      }
    }
    const addRow = el('div', 'row');
    addRow.style.marginTop = '4px';
    const addInp = el('input', 'input');
    addInp.type = 'password';
    addInp.dir = 'ltr';
    addInp.placeholder = 'مفتاح إضافي (سبير)';
    const addBtn = el('button', 'btn sm', 'ضيف');
    addBtn.onclick = () => {
      const v = addInp.value.trim();
      if (!v) return;
      state.spares[pid] = [...(state.spares[pid] || []), v];
      save(true);
      toast('المفتاح الإضافي اتحفظ');
      pushKeys(pid);
      openSettings(pid);
    };
    addRow.append(addInp, addBtn);
    spareBox.appendChild(addRow);
    spareBox.appendChild(el('div', 'hintline', 'المفاتيح الإضافية بتتناوب مع الأساسي لنفس العضو، مش بتعمل عضو جديد.'));
    wrap.appendChild(spareBox);

    const links = el('div', 'hintline');
    links.innerHTML = `${esc(p.keyHint)} · <a href="${p.keyUrl}" target="_blank" rel="noopener noreferrer">هات مفتاح</a>`;
    wrap.appendChild(links);
    keysCard.appendChild(wrap);
  }
  box.appendChild(keysCard);

  const meCard = el('div', 'card');
  meCard.appendChild(el('h3', null, 'انت'));
  const meRow = el('div', 'row meavatar');
  const big = ownerAvatar(58);
  big.classList.add('meavatar-img');
  const meCol = el('div', 'grow');
  meCol.appendChild(el('div', 'sub', 'الصورة دي اللي بتظهر جنب رسايلك في الغرفة.'));
  const pick = el('button', 'btn sm', ICON.image + ' غيّر الصورة');
  pick.style.marginTop = '8px';
  pick.onclick = () => openAvatarPicker();
  meCol.appendChild(pick);
  meRow.append(big, meCol);
  meCard.appendChild(meRow);
  const nameIn = el('input', 'input');
  nameIn.value = state.owner.name || '';
  nameIn.placeholder = 'اسمك في الغرفة';
  nameIn.onchange = () => { state.owner.name = nameIn.value.trim() || 'عمر'; save(); renderAll(); };
  meCard.appendChild(field('اسمك', nameIn));
  box.appendChild(meCard);

  const themeCard = el('div', 'card');
  themeCard.appendChild(el('h3', null, 'المظهر'));
  const seg = el('div', 'row');
  seg.style.marginTop = '8px';
  for (const [key, label] of [['dark', 'داكن'], ['light', 'فاتح'], ['system', 'حسب النظام']]) {
    const b = el('button', 'btn sm grow' + (state.theme === key ? ' primary' : ''), label);
    b.onclick = () => {
      state.theme = key;
      save();
      renderHeader();
      seg.querySelectorAll('button').forEach((x) => x.classList.remove('primary'));
      b.classList.add('primary');
    };
    seg.appendChild(b);
  }
  themeCard.appendChild(seg);
  box.appendChild(themeCard);

  const dataCard = el('div', 'card');
  dataCard.appendChild(el('h3', null, 'بياناتك'));
  dataCard.appendChild(el('p', null, 'المحادثة والأعضاء على الجهاز ده، وخد نسخة لو عايز تنقلها. المفاتيح بتتحفظ في الغرفة كمان عشان القائد يقرا مفتاحه منها.'));
  const row = el('div', 'row wrap');
  row.style.marginTop = '10px';

  const exp = el('button', 'btn sm', 'تصدير نسخة');
  exp.onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = el('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ghurfa-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const imp = el('button', 'btn sm', 'استيراد');
  const fileIn = el('input');
  fileIn.type = 'file';
  fileIn.accept = 'application/json';
  fileIn.hidden = true;
  imp.onclick = () => fileIn.click();
  fileIn.onchange = async () => {
    const f = fileIn.files[0];
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j || !Array.isArray(j.members)) throw new Error('ملف مش صالح');
      localStorage.setItem('ghurfa.state.v1', JSON.stringify(j));
      location.reload();
    } catch { toast('الملف مش صالح', 'err'); }
  };
  const clearChat = el('button', 'btn sm', 'امسح المحادثة');
  let armedChat = false;
  clearChat.onclick = () => {
    if (!armedChat) { armedChat = true; clearChat.textContent = 'متأكد؟'; return; }
    state.messages = [];
    save(true);
    renderAll();
    toast('المحادثة اتمسحت');
    closeSheet();
  };
  const clearMem = el('button', 'btn sm', 'امسح ذاكرة الأعضاء');
  clearMem.onclick = () => { state.memory = {}; save(true); toast('ذاكرة الأعضاء اتمسحت'); };
  const wipe = el('button', 'btn sm danger', 'امسح كل حاجة');
  let armed = false;
  wipe.onclick = () => {
    if (!armed) { armed = true; wipe.textContent = 'متأكد؟ ده بيمسح المفاتيح كمان'; return; }
    resetAll();
    renderAll();
    closeSheet();
    toast('اتمسح كله');
  };
  row.append(exp, imp, clearChat, clearMem, wipe, fileIn);
  dataCard.appendChild(row);
  box.appendChild(dataCard);

  const installCard = el('div', 'card');
  installCard.appendChild(el('h3', null, 'التثبيت'));
  installCard.appendChild(el('p', null, 'الغرفة PWA — بتتثبت من المتصفح وتشتغل لوحدها زي أي تطبيق.'));
  const instBtn = el('button', 'btn sm', ICON.install + ' ثبّت التطبيق');
  instBtn.style.marginTop = '10px';
  instBtn.onclick = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      const res = await installPrompt.userChoice;
      if (res.outcome === 'accepted') toast('اتثبتت');
      installPrompt = null;
    } else {
      toast(matchMedia('(pointer: coarse)').matches
        ? 'من قايمة المتصفح: Add to Home Screen'
        : 'من أيقونة التثبيت في شريط العنوان');
    }
  };
  installCard.appendChild(instBtn);
  box.appendChild(installCard);


  // ---- permissions, one place, real states
  const permCard = el('div', 'card');
  permCard.style.marginBottom = '16px';
  permCard.appendChild(el('h3', null, 'الأذونات'));
  permCard.appendChild(el('p', null, 'إشعار الغرفة بييجي باسم اللي كتب. الحالة هنا من الجهاز نفسه، مش محفوظة عندنا.'));

  const permRows = [
    { name: 'notifications', label: 'الإشعارات', note: 'إشعار الغرفة بييجي باسم اللي كتب' },
    { name: 'microphone', label: 'الميكروفون' },
    { name: 'camera', label: 'الكاميرا' },
    { name: 'geolocation', label: 'الموقع' }
  ];
  const paintPerm = async () => {
    for (const r of permRows) {
      const st = await permState(r.name);
      r.state = st;
      const pill = r.pill;
      pill.textContent = permLabel(st);
      pill.className = 'permstate ' + (st === 'granted' ? 'ok' : st === 'denied' ? 'bad' : '');
      r.act.textContent = st === 'denied' ? 'افتح الإعدادات' : st === 'granted' ? (r.name === 'notifications' ? 'جرّب إشعار' : 'تم') : 'اسمح';
    }
  };

  for (const r of permRows) {
    const row = el('div', 'permrow');
    const txt = el('div', 'grow');
    txt.appendChild(el('div', 'permlabel', r.label));
    if (r.note) txt.appendChild(el('div', 'permnote', r.note));
    const pill = el('span', 'permstate');
    const act = el('button', 'btn sm permaact');
    r.pill = pill; r.act = act;
    act.onclick = async () => {
      if (r.state === 'denied') { openSystemSettingsHint(r.label); return; }
      if (r.name === 'notifications') {
        if (r.state === 'granted') {
          const m = state.members.find((x) => !x.muted) || state.members[0];
          const who = m ? m.name : state.owner.name;
          const res = await notifyFromMember(who, 'دي تجربة — كده هيوصلك اسم اللي كتب');
          toast(res.ok ? 'بعته — شوف شريط الإشعارات' : 'مش قادر أبعت إشعار', res.ok ? '' : 'err');
        } else await askNotifications();
      } else if (r.name === 'geolocation') {
        navigator.geolocation.getCurrentPosition(() => paintPerm(), () => paintPerm(), { timeout: 8000 });
      } else if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia(r.name === 'camera' ? { video: true } : { audio: true });
          stream.getTracks().forEach((t) => t.stop());
        } catch (e) { /* the OS keeps its own answer */ }
        paintPerm();
      }
    };
    row.append(txt, pill, act);
    permCard.appendChild(row);
  }
  box.appendChild(permCard);
  paintPerm();
  setInterval(() => { if (document.body.contains(permCard)) paintPerm(); else clearInterval(); }, 4000);

  const about = el('div', 'hintline');
  about.style.textAlign = 'center';
  about.style.margin = '18px 0 6px';
  about.textContent = `الغرفة · بناء ${BUILD} · مفاتيحك في الغرفة`;
  box.appendChild(about);

  openPanel('الإعدادات', box, { controls: false });
  if (focusProvider) {
    const idx = PROVIDER_ORDER.indexOf(focusProvider);
    setTimeout(() => {
      const inputs = box.querySelectorAll('.card:first-child input');
      if (inputs[idx]) inputs[idx].focus();
    }, 320);
  }
}
