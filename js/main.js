import { handleCounter } from './counter.js';
import { handleCastVote } from './vote.js';
import { handleCheckVote } from './vote_me.js';
import { handleGetTally } from './votes.js';

const CORS_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store'
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 統一處理跨域 OPTIONS 預檢請求
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // ─── 路由精確對應前端網址 ───
    if (url.pathname === '/api/counter' && request.method === 'GET') {
      return handleCounter(request, env, CORS_HEADERS);
    }

    // 對應原本前端的 POST /api/vote
    if (url.pathname === '/api/vote' && request.method === 'POST') {
      return handleCastVote(request, env, CORS_HEADERS);
    }

    // 對應原本前端的 GET /api/vote_me
    if (url.pathname === '/api/vote_me' && request.method === 'GET') {
      return handleCheckVote(request, env, CORS_HEADERS);
    }

    // 對應原本前端的 GET /api/votes
    if (url.pathname === '/api/votes' && request.method === 'GET') {
      return handleGetTally(request, env, CORS_HEADERS);
    }

    // 如果找不到路由，則提示 405
    if (url.pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({ error: 'Method not allowed or route missing' }), { status: 405, headers: CORS_HEADERS });
    }

    // 所有非 API 請求，交給靜態資產（撈網頁、CSS、圖片等）
    return env.ASSETS.fetch(request);
  }
};
