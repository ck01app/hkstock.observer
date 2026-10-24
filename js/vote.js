async function hashString(str) {
  const msgUint8 = new TextEncoder().encode(str);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function handleCastVote(request, env, headers) {
  try {
    const data = await request.json();
    const { report_id, week_id } = data;
    
    if (!report_id || !week_id) {
      return new Response(JSON.stringify({ success: false, error: "Missing parameters" }), { status: 400, headers });
    }

    const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
    const ua = request.headers.get('User-Agent') || 'unknown';
    const voter_hash = await hashString(`${ip}_${ua}`);

    // Check if user has already voted this week
    const existing = await env.DB.prepare(
      "SELECT id, report_id FROM votes WHERE voter_hash = ? AND week_id = ?"
    ).bind(voter_hash, week_id).first();

    if (existing) {
      // If voting for the same stock, reject
      if (existing.report_id === report_id) {
        return new Response(JSON.stringify({ success: false, error: "Already voted for this stock" }), { status: 409, headers });
      }
      // If voting for a different stock, delete the old vote (Allow change)
      await env.DB.prepare("DELETE FROM votes WHERE id = ?").bind(existing.id).run();
    }

    // Insert the new vote
    await env.DB.prepare(
      "INSERT INTO votes (report_id, voter_hash, vote_time, week_id) VALUES (?, ?, ?, ?)"
    ).bind(report_id, voter_hash, Date.now(), week_id).run();

    return new Response(JSON.stringify({ success: true }), { headers });
  } catch (e) {
    return new Response(JSON.stringify({ success: false, error: e.message }), { status: 500, headers });
  }
}