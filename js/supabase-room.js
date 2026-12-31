// The room's own server, and the only place a key is ever entered.
// A key typed in the room's settings goes to the room's key route and lands in a private
// table the browser cannot read. Everything else in the app keeps working off the copy on
// the device, so nothing that works today changes when the network is down.
export const SUPABASE_URL = 'https://zfhghvxoaixsgkrkiucw.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_wfuOPObaf2__kFAQIku1nw_RVBQ2pY2';
export const ROOM_ID = 'main';

const headers = () => ({
  apikey: SUPABASE_KEY,
  Authorization: 'Bearer ' + SUPABASE_KEY,
  'Content-Type': 'application/json'
});

// send the whole set for one provider: the main key first, then the spares.
// the route replaces what it holds for that provider, so clearing the field clears it there too.
export async function saveKeysToRoom(provider, keys) {
  const res = await fetch(SUPABASE_URL + '/functions/v1/keys', {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ room: ROOM_ID, provider, keys: (keys || []).filter(Boolean) })
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok || out.ok === false) throw new Error(out.error || 'HTTP ' + res.status);
  return out;
}

// what he writes in the room reaches the room's own database, which is what wakes the leader
export async function postUserMessage(body, name) {
  const text = String(body || '').trim().slice(0, 4000);
  if (!text) return null;
  const res = await fetch(SUPABASE_URL + '/rest/v1/messages', {
    method: 'POST',
    headers: Object.assign(headers(), { Prefer: 'return=minimal' }),
    body: JSON.stringify({ room_id: ROOM_ID, member_id: null, author_name: name || 'عمر', author_role: 'user', body: text })
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return true;
}

// the board: every task with its owner, its status and what it produced
export async function readTasks() {
  const res = await fetch(SUPABASE_URL + '/rest/v1/tasks?select=*&order=created_at.asc&limit=100', {
    headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY },
    cache: 'no-store'
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

// the worker's two moves: take a task exactly once, then report what actually came back
async function taskRoute(body) {
  const res = await fetch(SUPABASE_URL + '/functions/v1/task', {
    method: 'POST', headers: headers(), body: JSON.stringify(body)
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok || out.ok === false) throw new Error(out.error || 'HTTP ' + res.status);
  return out;
}
export const claimTask = (id) => taskRoute({ op: 'claim', id });
export const reportTask = (id, fields) => taskRoute(Object.assign({ op: 'report', id }, fields));
