async function searchYouTube(query) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return {
      status: 503,
      body: { error: "not_configured", message: "Pencarian video belum dikonfigurasi di server." }
    };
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
    return {
      status: 502,
      body: { error: "upstream_unavailable", message: "YouTube tidak dapat dijangkau saat ini." }
    };
  }

  let data;
  try {
    data = await response.json();
  } catch {
    return {
      status: 502,
      body: { error: "invalid_upstream_response", message: "YouTube mengirim respons yang tidak dapat dibaca." }
    };
  }

  if (!response.ok) {
    const reason = data.error?.errors?.[0]?.reason;
    if (reason === "quotaExceeded" || reason === "dailyLimitExceeded") {
      return {
        status: 429,
        body: {
          error: "quota_exceeded",
          message: "Kuota pencarian YouTube hari ini sudah habis. Coba lagi nanti atau gunakan pencarian langsung di YouTube."
        }
      };
    }
    if (reason === "keyInvalid" || response.status === 400 || response.status === 403) {
      return {
        status: 502,
        body: { error: "upstream_configuration", message: "Konfigurasi YouTube Data API di server tidak valid." }
      };
    }
    return {
      status: 502,
      body: { error: "upstream_error", message: "Pencarian YouTube gagal. Coba lagi sebentar." }
    };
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

module.exports = { searchYouTube };
