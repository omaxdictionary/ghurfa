// ===== attachments: stay on the device until a provider has to read them =====
const DB = 'ghurfa-files';
const STORE = 'files';

function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export async function putBlob(id, blob) {
  const db = await open();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(blob, id);
    tx.oncomplete = () => res(id);
    tx.onerror = () => rej(tx.error);
  });
}

export async function getBlob(id) {
  const db = await open();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readonly');
    const q = tx.objectStore(STORE).get(id);
    q.onsuccess = () => res(q.result || null);
    q.onerror = () => rej(q.error);
  });
}

export async function delBlob(id) {
  const db = await open();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => res(true);
    tx.onerror = () => rej(tx.error);
  });
}

export const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
export const MAX_TEXT_BYTES = 200 * 1024;
const IMAGE_EDGE = 1400;

export async function prepareImage(file) {
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(`الصورة أكبر من 12 ميجا (${(file.size / 1048576).toFixed(1)} ميجا). صغّرها وجرب تاني.`);
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('مش قادر أفتح الصورة دي.'));
      i.src = url;
    });
    const scale = Math.min(1, IMAGE_EDGE / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.round((img.naturalWidth || IMAGE_EDGE) * scale);
    const h = Math.round((img.naturalHeight || IMAGE_EDGE) * scale);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    const blob = await new Promise((res) => c.toBlob((b) => res(b), 'image/jpeg', 0.82));
    if (!blob) throw new Error('مش قادر أجهز الصورة.');
    return { blob, w, h, type: 'image/jpeg' };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function blobToDataUrl(blob) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result));
    fr.onerror = () => rej(fr.error);
    fr.readAsDataURL(blob);
  });
}

const TEXT_EXT = ['txt', 'md', 'csv', 'json', 'js', 'mjs', 'ts', 'tsx', 'jsx', 'html', 'css', 'py', 'yml', 'yaml', 'xml', 'sql', 'log', 'srt', 'env', 'sh'];

export function isTextFile(file) {
  if (String(file.type).startsWith('text/')) return true;
  if (/json|javascript|xml|csv|x-sh|yaml/.test(String(file.type))) return true;
  const ext = String(file.name).split('.').pop().toLowerCase();
  return TEXT_EXT.includes(ext);
}

export async function readText(file) {
  if (file.size > MAX_TEXT_BYTES) {
    throw new Error(`الملف أكبر من 200 كيلو (${Math.round(file.size / 1024)} كيلو). ابعته أصغر أو ابعت الجزء المهم.`);
  }
  return String(await file.text());
}
