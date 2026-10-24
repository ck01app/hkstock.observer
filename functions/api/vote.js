export async function onRequestPost(context) {
  const { request, env } = context;
  const data = await request.json();
  const { report_id, week_id } = data;

  if (!report_id || !week_id) {
    return new Response(JSON.stringify({ success: false, error: "Missing parameters" }), { status: 400 });
  }

  // Rate limit/Identity: Hash IP + User-Agent
  const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
  const ua = request.headers.get('User-Agent') || 'unknown';
  const voter_hash = await hashString(`${ip}_${ua}`);

  try {
    // Check if already voted for this report this week
    const check = await env.DB.prepare(
      "SELECT id FROM votes WHERE report_id = ? AND voter_hash = ? AND week_id = ?"
    ).bind(report_id, voter_hash, week_id).first();

    if (check) {
      return new Response(JSON.stringify({ success: false, error: "Already voted this week" }), { status: 409 });
    }

    // Insert vote
    await env.DB.prepare(
      "INSERT INTO votes (report_id, voter_hash, vote_time, week_id) VALUES (?, ?, ?, ?)"
    ).bind(report_id, voter_hash, Date.now(), week_id).run();

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (e) {
    return new Response(JSON.stringify({ success: false, error: e.message }), { status: 500 });
  }
}

async function hashString(str) {
  const msgUint8 = new TextEncoder().encode(str);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}