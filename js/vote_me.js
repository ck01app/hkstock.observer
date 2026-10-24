export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const report_id = url.searchParams.get('report_id');
  const week_id = url.searchParams.get('week_id');
  
  if (!report_id || !week_id) return new Response(JSON.stringify({ voted: false }));

  const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
  const ua = request.headers.get('User-Agent') || 'unknown';
  const voter_hash = await hashString(`${ip}_${ua}`);

  const voted = await env.DB.prepare(
    "SELECT id FROM votes WHERE report_id = ? AND voter_hash = ? AND week_id = ?"
  ).bind(report_id, voter_hash, week_id).first();

  return new Response(JSON.stringify({ voted: !!voted }), {
    headers: { "Content-Type": "application/json" }
  });
}

async function hashString(str) {
  const msgUint8 = new TextEncoder().encode(str);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}