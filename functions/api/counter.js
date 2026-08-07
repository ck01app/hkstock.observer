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
  const kv = env.COUNTER; // ⚠️ 請確保 Cloudflare Pages 的 Binding 變數名稱叫做 COUNTER
  if (!kv) return new Response(JSON.stringify({ error: 'COUNTER KV binding is not configured' }), { status: 500, headers: HEADERS });

  // 修正：使用香港/本地時區獲取 YYYY-MM-DD，避免跨日時間錯亂（領先 UTC 8小時）
  const today = new Date().toLocaleDateString('zh-HK', { timeZone: 'Asia/Hong_Kong', year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '-');
  
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const ua = (request.headers.get('user-agent') || '').slice(0, 60);
  const seenKey = 'seen:' + today + ':' + hash(ip + '|' + ua);

  let isNew = false;
  if (!(await kv.get(seenKey))) {
    isNew = true;
    await kv.put(seenKey, '1', { expirationTtl: 172800 }); // auto-expires in 2 days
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

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: HEADERS });
}