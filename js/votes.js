export async function handleGetTally(request, env, headers) {
  const url = new URL(request.url);
  const report_id = url.searchParams.get('report_id');
  
  if (!report_id) {
    return new Response(JSON.stringify({ error: "Missing report_id" }), { status: 400, headers });
  }

  const tally = await env.DB.prepare(
    "SELECT COUNT(id) as count FROM votes WHERE report_id = ?"
  ).bind(report_id).first();

  return new Response(JSON.stringify({ report_id, votes: tally.count || 0 }), { headers });
}
