// The leader in the room: a Firestore trigger, so a message wakes it the instant it is
// written — no browser, no polling relay.
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { defineSecret } from 'firebase-functions/params';
import { leaderReply } from './leader.js';

initializeApp();
const db = getFirestore();
const LEADER_KEY = defineSecret('LEADER_KEY');
const LEADER_MODEL = defineSecret('LEADER_MODEL');
const LEADER_PROVIDER = defineSecret('LEADER_PROVIDER');

export const leader = onDocumentCreated(
  { document: 'rooms/{roomId}/messages/{msgId}', secrets: [LEADER_KEY, LEADER_MODEL, LEADER_PROVIDER], region: 'europe-west1' },
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const m = snap.data() || {};
    if (m.author === 'instinct') return;              // never answer itself
    if (m.role && m.role !== 'user') return;          // a person starts a turn
    const { roomId } = event.params;
    const memberRef = db.doc(`rooms/${roomId}/members/instinct`);
    const recentSnap = await db.collection(`rooms/${roomId}/messages`).orderBy('at', 'desc').limit(14).get();
    const recent = recentSnap.docs.map((d) => d.data()).reverse();
    const reply = await leaderReply({
      provider: LEADER_PROVIDER.value() || 'gemini',
      key: LEADER_KEY.value(),
      model: LEADER_MODEL.value(),
      text: m.text || '',
      recent: recent.filter((x) => x.id !== snap.id),
      room: m.roomName || 'الغرفة'
    });
    if (reply.ok) {
      await db.collection(`rooms/${roomId}/messages`).add({
        author: 'instinct', role: 'member', name: 'Instinct',
        text: reply.text, model: reply.model, provider: reply.provider,
        status: 'done', latencyMs: reply.latencyMs, usage: reply.usage || null,
        at: FieldValue.serverTimestamp()
      });
      await memberRef.set({ name: 'Instinct', role: 'leader', model: reply.model, state: 'ok', error: null, lastAt: FieldValue.serverTimestamp() }, { merge: true });
    } else {
      // one honest state on the member, with the provider's own words — no message spam
      await memberRef.set({ name: 'Instinct', role: 'leader', model: reply.model, state: 'error', error: reply.error, lastAt: FieldValue.serverTimestamp() }, { merge: true });
    }
  }
);
