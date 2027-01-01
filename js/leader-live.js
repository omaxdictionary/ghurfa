// The leader's replies arrive from the room's own database, and so does its state.
// No SDK and no build step: a small read every couple of seconds against the room's REST
// endpoint, which is the same data the leader writes. Anything already shown is skipped by
// id, so a reply can never land twice.
import { SUPABASE_URL, SUPABASE_KEY } from './supabase-room.js';

const headers = () => ({ apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY });

// a read that hangs must not hold the tick: eight seconds and it is a failed read, and the
// next tick tries again. nothing is logged on purpose; the room shows the leader's own state.
async function read(path) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const res = await fetch(SUPABASE_URL + '/rest/v1/' + path, { headers: headers(), cache: 'no-store', signal: ctl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

export function startLeaderLive({ room, onMessage, onState }) {
  if (!room) return null;
  const roomId = String(room);
  const seen = new Set();
  let since = new Date(Date.now() - 120000).toISOString();
  let lastState = '';
  let stopped = false;

  async function tick() {
    if (stopped || document.hidden) return;
    try {
      const rows = await read(
        'messages?room_id=eq.' + encodeURIComponent(roomId) +
        '&author_role=eq.leader&created_at=gt.' + encodeURIComponent(since) +
        '&select=id,body,created_at,member_id&order=created_at.asc&limit=20'
      );
      for (const r of Array.isArray(rows) ? rows : []) {
        if (seen.has(r.id)) continue;
        seen.add(r.id);
        if (r.created_at > since) since = r.created_at;
        onMessage({
          id: r.id,
          role: 'member',
          name: 'Instinct',
          text: r.body || '',
          model: '',
          status: 'done',
          ts: Date.parse(r.created_at) || Date.now(),
          latencyMs: null
        });
      }
      const st = await read('members?id=eq.leader&select=state,error,model,last_at');
      const row = (Array.isArray(st) && st[0]) || null;
      const sig = JSON.stringify(row);
      if (sig !== lastState) {
        lastState = sig;
        if (onState) {
          onState(row
            ? { ok: row.state !== 'error', error: row.error || '', model: row.model || '', at: row.last_at || '' }
            : { ok: false, error: 'مفيش عضو Instinct لسه', model: '', at: '' });
        }
      }
    } catch (e) {
      // offline or the project is unreachable: the room keeps working, we try again next tick
    }
  }

  tick();
  const iv = setInterval(tick, 2500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  return () => { stopped = true; clearInterval(iv); };
}
