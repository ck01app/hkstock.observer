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

async function handleCounter(request, env) {
  const kv = env.COUNTER;
  if (!kv) return new Response(JSON.stringify({ error: 'COUNTER KV binding is not configured' }), { status: 500, headers: HEADERS });

  const today = new Date().toLocaleDateString('zh-HK', { timeZone: 'Asia/Hong_Kong', year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '-');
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
// 將原本的 export default { fetch } 替換為 Pages Functions 專用的導出方式
export async function onRequestGet(context) {
  // context 包含了 request 和 env
  const { request, env } = context;
  
  // Pages Functions 已經幫你處理好 /api/counter 的路由與 GET 方法過濾
  return handleCounter(request, env);
}

// 如果前端有跨域預檢請求 (CORS OPTIONS)，可以加上這個：
export async function onRequestOptions(context) {
  return new Response(null, { status: 204, headers: HEADERS });
}

/*export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: HEADERS });
    }

    if (url.pathname === '/api/counter') {
      if (request.method === 'GET') {
        return handleCounter(request, env);
      }
      return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: HEADERS });
    }

    // All other paths: serve static assets
    return env.ASSETS.fetch(request);
  }
};*/
