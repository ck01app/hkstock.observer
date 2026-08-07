/* Runs at https://hkstock.observer/api/counter
   Requires a KV namespace binding named COUNTER (see setup steps below).
   Counts unique visitors per day using IP + user-agent hash (no cookies). */

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Cache-Control': 'no-store'
};

function hash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export async function onRequestGet({ request, env }) {
  const kv = env.COUNTER;
  if (!kv) return new Response(JSON.stringify({ error: 'COUNTER KV binding is not configured' }), { status: 500, headers: HEADERS });

  const today = new Date().toISOString().slice(0, 10);
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const ua = (request.headers.get('user-agent') || '').slice(0, 60);
  const seenKey = 'seen:' + today + ':' + hash(ip + '|' + ua);

  let isNew = false;
  if (!(await kv.get(seenKey))) {
    isNew = true;
    await kv.put(seenKey, '1', { expirationTtl: 172800 }); // auto-expires in 2 days
  }

  let total = parseInt((await kv.get('total')) || '10000', 10); // seed value; set higher if you like
  let day = parseInt((await kv.get('day:' + today)) || '0', 10);

  if (isNew) {
    total += 1;
    day += 1;
    await kv.put('total', String(total));
    await kv.put('day:' + today, String(day), { expirationTtl: 604800 });
  }

  return new Response(JSON.stringify({ total: total, today: day }), { headers: HEADERS });
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: HEADERS });
}