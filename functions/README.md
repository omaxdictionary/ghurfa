# The leader in the room

Two hosts, one brain. `functions/leader.js` is the brain (identity, context, provider calls,
one honest error instead of a retry loop). Everything else is a thin trigger around it.

## Firebase (instant, but needs Blaze)

`index.js` is a Firestore trigger on `rooms/{roomId}/messages/{msgId}`. Deploy:

```
firebase functions:secrets:set LEADER_KEY
firebase functions:secrets:set LEADER_MODEL      # e.g. gemini-2.5-flash
firebase functions:secrets:set LEADER_PROVIDER   # gemini | anthropic
firebase deploy --only functions,firestore:rules
```

Firebase docs: deploying functions requires the Blaze plan (a payment method on the
account). At room volume this stays inside the no-cost tier (2M invocations/month,
400k GB-s, 5 GB egress; Firestore 50k reads and 20k writes a day), but the card is
required to deploy at all.

## Supabase (instant, no card)

`../supabase/migrations/0002_leader.sql` adds the trigger, and
`../supabase/functions/leader/index.ts` is the function. Before deploying, copy the
brain next to it so the edge function ships with its own copy:

```
cp functions/leader.js supabase/functions/leader/leader.js
supabase functions deploy leader --no-verify-jwt
supabase secrets set LEADER_KEY=… LEADER_MODEL=… LEADER_PROVIDER=gemini LEADER_SECRET=…
```

Then point the trigger at the function URL (once per project):

```
alter database postgres set app.leader_url = 'https://<project>.supabase.co/functions/v1/leader';
alter database postgres set app.leader_secret = '<the same secret>';
```

## The client

`js/leader-live.js` listens with Firestore `onSnapshot` and hands new leader messages to
the room. It starts only when `state.roomId` is set, so the app is unchanged until one of
the two backends above is live.
