export async function handleGetTally(request, env, headers) {
  const url = new URL(request.url);
  const report_id = url.searchParams.get('report_id');
  const week_id = url.searchParams.get('week_id');
  
  // FIX: If no report_id, return ALL tallies for the given week_id
  if (!report_id) {
    let query = "SELECT report_id, COUNT(id) as count FROM votes";
    let params = [];
    
    if (week_id) {
      query += " WHERE week_id = ?";
      params.push(week_id);
    }
    query += " GROUP BY report_id ORDER BY count DESC";
    
    const result = await env.DB.prepare(query).bind(...params).all();
    const tallies = {};
    result.results.forEach(r => { tallies[r.report_id] = r.count; });
    
    return new Response(JSON.stringify({ tallies: tallies }), { headers });
  }
  
  // Original logic for single report_id
  const tally = await env.DB.prepare(
    "SELECT COUNT(id) as count FROM votes WHERE report_id = ?"
  ).bind(report_id).first();
  
  return new Response(JSON.stringify({ report_id, votes: tally.count || 0 }), { headers });
}