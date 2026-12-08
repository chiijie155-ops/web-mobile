const { searchYouTube } = require("../youtube-search");

const requestCounts = new Map();
const RATE_LIMIT = 30;
const RATE_WINDOW_MS = 60_000;

function sendJson(response, status, data) {
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(JSON.stringify(data));
}

function isSameOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.host;
  } catch {
    return false;
  }
}

function isRateLimited(request) {
  const now = Date.now();
  const address = request.socket.remoteAddress || "unknown";
  const recentRequests = (requestCounts.get(address) || []).filter(
    (timestamp) => now - timestamp < RATE_WINDOW_MS
  );
  if (recentRequests.length >= RATE_LIMIT) {
    requestCounts.set(address, recentRequests);
    return true;
  }
  recentRequests.push(now);
  requestCounts.set(address, recentRequests);
  return false;
}

module.exports = async (request, response) => {
  if (request.method !== "GET") {
    sendJson(response, 405, { error: "method_not_allowed", message: "Metode tidak diizinkan." });
    return;
  }
  if (!isSameOrigin(request)) {
    sendJson(response, 403, { error: "origin_not_allowed", message: "Permintaan lintas situs ditolak." });
    return;
  }
  if (isRateLimited(request)) {
    sendJson(response, 429, { error: "rate_limited", message: "Terlalu banyak pencarian. Coba lagi sebentar." });
    return;
  }

  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  const query = url.searchParams.get("q")?.trim() || "";
  if (!query || query.length > 120) {
    sendJson(response, 400, { error: "invalid_query", message: "Kata kunci harus berisi 1 sampai 120 karakter." });
    return;
  }

  const result = await searchYouTube(query);
  sendJson(response, result.status, result.body);
};
