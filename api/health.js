function sendJson(response, status, data) {
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(JSON.stringify(data));
}

module.exports = (request, response) => {
  if (request.method !== "GET") {
    sendJson(response, 405, { error: "method_not_allowed", message: "Metode tidak diizinkan." });
    return;
  }
  sendJson(response, 200, { configured: Boolean(process.env.YOUTUBE_API_KEY) });
};
