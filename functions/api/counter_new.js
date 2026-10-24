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

// 獲取香港時間 (UTC+8) 的 YYYY-MM-DD 格式
function getHKDate() {
  const d = new Date(Date.now() + 8 * 60 * 60 * 1000);
  return d.getUTCFullYear() + '-' + 
         String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + 
         String(d.getUTCDate()).padStart(2, '0');
}

async function handleCounter(request, env) {
  const kv = env.COUNTER;
  if (!kv) return new Response(JSON.stringify({ error: 'COUNTER KV binding is not configured' }), { status: 500, headers: HEADERS });

  // 改用純計算的香港日期，避免環境時區 API 卡死
  const today = getHKDate(); 
  
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const ua = (request.headers.get('user-agent') || '').slice(0, 60);
  const seenKey = 'seen:' + today + ':' + hash(ip + '|' + ua);

  let isNew = false;
  if (!(await kv.get(seenKey))) {
    isNew = true;
    await kv.put(seenKey, '1', { expirationTtl: 172800 });
  }

  let total = parseInt((await kv.get('total')) || '10000', 10);
  let day = parseInt((await kv.get('day:' + today)) || '0', 10);

  if (isNew) {
    total += 1;
    day += 1;
    await kv.put('total', String(total));
    await kv.put('day:' + today, String(day), { expirationTtl: 604800 });
  }

  return new Response(JSON.stringify({ total: total, today: day }), { headers: HEADERS });
}

// Pages Functions 標準導出
export async function onRequestGet(context) {
  const { request, env } = context;
  return handleCounter(request, env);
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: HEADERS });
}
