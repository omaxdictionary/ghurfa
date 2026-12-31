// The leader's replies arrive the instant they are written: Firestore pushes them,
// nothing polls. Loaded only when a room id is configured, so the app is untouched
// until the function behind it exists.

const SDK = 'https://www.gstatic.com/firebasejs/11.0.2';

async function config() {
  // Hosting serves the project's own web config on this reserved path
  const res = await fetch('/__/firebase/init.json', { cache: 'no-store' });
  if (!res.ok) throw new Error('مفيش إعدادات فايربيز على الاستضافة');
  return res.json();
}

export async function startLeaderLive({ room, onMessage, onState }) {
  if (!room) return null;
  const [{ initializeApp }, fs] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-firestore.js`)
  ]);
  const app = initializeApp(await config());
  const db = fs.getFirestore(app);
  let first = true;
  const unsub = fs.onSnapshot(
    fs.query(fs.collection(db, 'rooms', room, 'messages'), fs.orderBy('at', 'asc'), fs.limit(200)),
    (snap) => {
      if (first) { first = false; return; }   // the history is the room's own, not new arrivals
      snap.docChanges().forEach((ch) => {
        if (ch.type !== 'added') return;
        const d = ch.doc.data() || {};
        if (d.author !== 'instinct') return;
        onMessage({
          id: ch.doc.id,
          role: 'member',
          name: d.name || 'Instinct',
          text: d.text || '',
          model: d.model || '',
          status: 'done',
          ts: d.at && d.at.toMillis ? d.at.toMillis() : Date.now(),
          latencyMs: d.latencyMs || null
        });
      });
    },
    (err) => { if (onState) onState({ ok: false, error: String(err && err.message || err) }); }
  );
  // the member's own state, as the function reports it
  const unsubState = fs.onSnapshot(fs.doc(db, 'rooms', room, 'members', 'instinct'), (doc) => {
    if (onState) onState(doc.exists() ? Object.assign({ ok: true }, doc.data()) : { ok: false, error: 'مفيش عضو Instinct لسه' });
  }, () => {});
  return () => { unsub(); unsubState(); };
}
