const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");

const ROOT = __dirname;
const ENV_FILE = path.join(ROOT, ".env.local");
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json; charset=utf-8"
};
const requestCounts = new Map();
const RATE_LIMIT = 30;
const RATE_WINDOW_MS = 60_000;

function loadLocalEnvironment() {
  return fs.readFile(ENV_FILE, "utf8")
    .then((contents) => {
      for (const line of contents.split(/\r?\n/)) {
        const match = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
        if (!match || match[1] in process.env) continue;
        const value = match[2].replace(/^(['"])(.*)\1$/, "$2");
        process.env[match[1]] = value;
      }
    })
    .catch((error) => {
      if (error.code !== "ENOENT") throw error;
    });
}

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

async function searchYouTube(query) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return { status: 503, body: { error: "not_configured", message: "Pencarian video belum dikonfigurasi di server." } };
  }

  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    maxResults: "12",
    order: "relevance",
    safeSearch: "strict",
    videoEmbeddable: "true",
    videoSyndicated: "true",
    q: query,
    key: apiKey
  });

  let response;
  try {
    response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`, {
      signal: AbortSignal.timeout(12_000)
    });
  } catch {
    return { status: 502, body: { error: "upstream_unavailable", message: "YouTube tidak dapat dijangkau saat ini." } };
  }

  let data;
  try {
    data = await response.json();
  } catch {
    return { status: 502, body: { error: "invalid_upstream_response", message: "YouTube mengirim respons yang tidak dapat dibaca." } };
  }

  if (!response.ok) {
    const reason = data.error?.errors?.[0]?.reason;
    if (reason === "quotaExceeded" || reason === "dailyLimitExceeded") {
      return { status: 429, body: { error: "quota_exceeded", message: "Kuota pencarian YouTube hari ini sudah habis. Coba lagi nanti atau gunakan pencarian langsung di YouTube." } };
    }
    if (reason === "keyInvalid" || response.status === 400 || response.status === 403) {
      return { status: 502, body: { error: "upstream_configuration", message: "Konfigurasi YouTube Data API di server tidak valid." } };
    }
    return { status: 502, body: { error: "upstream_error", message: "Pencarian YouTube gagal. Coba lagi sebentar." } };
  }

  const items = Array.isArray(data.items) ? data.items.map((item) => ({
    id: { videoId: item.id?.videoId || "" },
    snippet: {
      title: item.snippet?.title || "",
      channelTitle: item.snippet?.channelTitle || "YouTube",
      thumbnails: {
        high: item.snippet?.thumbnails?.high,
        medium: item.snippet?.thumbnails?.medium,
        default: item.snippet?.thumbnails?.default
      }
    }
  })).filter((item) => item.id.videoId && item.snippet.title) : [];

  return {
    status: 200,
    body: { items, pageInfo: { totalResults: data.pageInfo?.totalResults || 0 } }
  };
}

async function serveStaticFile(request, response, pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    sendJson(response, 400, { error: "invalid_path", message: "Alamat tidak valid." });
    return;
  }

  const relativePath = decodedPath === "/" ? "index.html" : decodedPath.replace(/^\/+/, "");
  if (relativePath.split(path.sep).some((segment) => segment.startsWith("."))) {
    sendJson(response, 404, { error: "not_found", message: "Halaman tidak ditemukan." });
    return;
  }
  const filePath = path.resolve(ROOT, relativePath);
  if (filePath !== ROOT && !filePath.startsWith(`${ROOT}${path.sep}`)) {
    sendJson(response, 403, { error: "forbidden", message: "Akses ditolak." });
    return;
  }

  try {
    const contents = await fs.readFile(filePath);
    response.writeHead(200, {
      "Cache-Control": "no-cache",
      "Content-Type": MIME_TYPES[path.extname(filePath)] || "application/octet-stream",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Content-Type-Options": "nosniff"
    });
    response.end(request.method === "HEAD" ? undefined : contents);
  } catch (error) {
    if (error.code !== "ENOENT" && error.code !== "EISDIR") {
      console.error("Gagal menyajikan file aplikasi.", error);
      sendJson(response, 500, { error: "file_error", message: "File aplikasi tidak dapat dibaca." });
      return;
    }
    sendJson(response, 404, { error: "not_found", message: "Halaman tidak ditemukan." });
  }
}

async function startServer() {
  await loadLocalEnvironment();
  const port = Number(process.env.PORT || 8000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT harus berupa angka antara 1 dan 65535.");
  }

  const server = http.createServer(async (request, response) => {
    let url;
    try {
      url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
    } catch {
      sendJson(response, 400, { error: "invalid_request", message: "Permintaan tidak valid." });
      return;
    }

    if (url.pathname === "/api/health") {
      if (request.method !== "GET") {
        sendJson(response, 405, { error: "method_not_allowed", message: "Metode tidak diizinkan." });
        return;
      }
      sendJson(response, 200, { configured: Boolean(process.env.YOUTUBE_API_KEY) });
      return;
    }

    if (url.pathname === "/api/search") {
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

      const query = url.searchParams.get("q")?.trim() || "";
      if (!query || query.length > 120) {
        sendJson(response, 400, { error: "invalid_query", message: "Kata kunci harus berisi 1 sampai 120 karakter." });
        return;
      }

      const result = await searchYouTube(query);
      sendJson(response, result.status, result.body);
      return;
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      sendJson(response, 405, { error: "method_not_allowed", message: "Metode tidak diizinkan." });
      return;
    }
    await serveStaticFile(request, response, url.pathname);
  });

  server.listen(port, "0.0.0.0", () => {
    console.log(`njie movie berjalan di http://localhost:${port}`);
  });
}

startServer().catch((error) => {
  console.error("Server njie movie gagal dijalankan.", error);
  process.exitCode = 1;
});
