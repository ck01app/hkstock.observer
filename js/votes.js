export async function handleGetTally(request, env, headers) {
  const url = new URL(request.url);
  const report_id = url.searchParams.get('report_id');
  const week_id = url.searchParams.get('week_id'); // 新增：支持按周查询

  // 如果没有传 report_id，返回所有股票的实时票数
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

  // 原有的单个股票查询逻辑
  const tally = await env.DB.prepare(
    "SELECT COUNT(id) as count FROM votes WHERE report_id = ?"
  ).bind(report_id).first();
  
  return new Response(JSON.stringify({ report_id, votes: tally.count || 0 }), { headers });
}