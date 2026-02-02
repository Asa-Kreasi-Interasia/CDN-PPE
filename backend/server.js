const express = require("express");
const cors = require("cors");
const axios = require("axios");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;
const NGINX_PORT = process.env.NGINX_PORT || 8080;

// Middleware
app.use(cors());
app.use(express.json());

// Data dummy untuk CCTV (ganti dengan database jika diperlukan)
const cctvList = [
  {
    id: 1,
    name: "CCTV Pintu Masuk",
    location: "Lantai 1",
    hlsUrl: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", // URL HLS dari backend eksternal
  },
  {
    id: 2,
    name: "CCTV Parkiran",
    location: "Area Parkir",
    hlsUrl: "",
  },
  {
    id: 3,
    name: "CCTV Lobby",
    location: "Lantai 1",
    hlsUrl: "",
  },
];

// Route untuk mendapatkan daftar semua CCTV
app.get("/api/cctv", (req, res) => {
  res.json({
    success: true,
    data: cctvList,
  });
});

// Route untuk mendapatkan detail CCTV berdasarkan ID
app.get("/api/cctv/:id", (req, res) => {
  const cctvId = parseInt(req.params.id);
  const cctv = cctvList.find((c) => c.id === cctvId);

  if (!cctv) {
    return res.status(404).json({
      success: false,
      message: "CCTV tidak ditemukan",
    });
  }

  res.json({
    success: true,
    data: cctv,
  });
});

// Route untuk mendapatkan URL HLS yang akan di-serve melalui Nginx CDN
app.get("/api/stream/:id", async (req, res) => {
  try {
    const cctvId = parseInt(req.params.id);
    const cctv = cctvList.find((c) => c.id === cctvId);

    if (!cctv) {
      return res.status(404).json({
        success: false,
        message: "CCTV tidak ditemukan",
      });
    }

    // Return URL yang mengarah ke Nginx CDN
    const cdnUrl = `http://localhost:${NGINX_PORT}/hls/${cctvId}/playlist.m3u8`;

    res.json({
      success: true,
      data: {
        id: cctvId,
        hlsUrl: cdnUrl,
      },
    });
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server",
    });
  }
});

// Helper function untuk mendapatkan URL asli dari backend eksternal
async function getOriginalStreamUrl(cctvId) {
  const cctv = cctvList.find((c) => c.id === cctvId);
  if (!cctv) return null;

  const externalBackendUrl = process.env.EXTERNAL_BACKEND_URL;

  if (externalBackendUrl) {
    try {
      const response = await axios.get(
        `${externalBackendUrl}/stream/${cctvId}`,
      );
      return response.data.hlsUrl || response.data.url || cctv.hlsUrl;
    } catch (error) {
      console.error("Error fetching from external backend:", error.message);
      return cctv.hlsUrl;
    }
  }

  return cctv.hlsUrl;
}

// Route untuk proxy HLS playlist (akan di-cache oleh Nginx)
app.get("/proxy/:id/playlist.m3u8", async (req, res) => {
  try {
    const cctvId = parseInt(req.params.id);

    // Ambil URL asli dari backend eksternal
    const originalUrl = await getOriginalStreamUrl(cctvId);

    if (!originalUrl) {
      return res.status(404).send("Stream URL not found");
    }

    console.log(`🔄 Proxying playlist for CCTV ${cctvId} from: ${originalUrl}`);

    // Ambil playlist dari server asli
    const response = await axios.get(originalUrl, {
      responseType: "text",
      timeout: 10000,
      headers: {
        "User-Agent": "Mozilla/5.0",
      },
    });

    let playlist = response.data;

    // Parse base URL untuk resolve relative URLs
    const baseUrl = originalUrl.substring(0, originalUrl.lastIndexOf("/"));

    // Rewrite URLs dalam playlist agar mengarah ke endpoint proxy kita
    playlist = playlist
      .split("\n")
      .map((line) => {
        // Skip comment lines dan empty lines
        if (line.startsWith("#") || line.trim() === "") {
          return line;
        }

        // Jika line adalah URL
        if (line.trim().length > 0) {
          let segmentUrl = line.trim();

          // Jika relative URL, buat jadi absolute
          if (!segmentUrl.startsWith("http")) {
            segmentUrl = `${baseUrl}/${segmentUrl}`;
          }

          // Encode URL dan return proxy URL
          const encodedUrl = encodeURIComponent(segmentUrl);

          // Cek apakah ini nested playlist (.m3u8) atau segment (.ts)
          if (segmentUrl.includes(".m3u8")) {
            // Nested playlist - proxy ke endpoint playlist lagi
            return `/proxy/${cctvId}/playlist?url=${encodedUrl}`;
          } else {
            // Video segment (.ts) - proxy ke endpoint segment
            return `/proxy/${cctvId}/segment?url=${encodedUrl}`;
          }
        }

        return line;
      })
      .join("\n");

    res.setHeader("Content-Type", "application/vnd.apple.mpegurl");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.send(playlist);
  } catch (error) {
    console.error("❌ Error proxying playlist:", error.message);
    res.status(500).send("Error fetching stream");
  }
});

// Route untuk proxy nested HLS playlist (untuk multi-bitrate streams)
app.get("/proxy/:id/playlist", async (req, res) => {
  try {
    const { url } = req.query;
    const cctvId = parseInt(req.params.id);

    if (!url) {
      return res.status(400).send("URL parameter required");
    }

    const decodedUrl = decodeURIComponent(url);

    console.log(
      `🔄 Proxying nested playlist for CCTV ${cctvId}: ${decodedUrl.substring(0, 80)}...`,
    );

    // Ambil nested playlist dari server asli
    const response = await axios.get(decodedUrl, {
      responseType: "text",
      timeout: 10000,
      headers: {
        "User-Agent": "Mozilla/5.0",
      },
    });

    let playlist = response.data;

    // Parse base URL untuk resolve relative URLs
    const baseUrl = decodedUrl.substring(0, decodedUrl.lastIndexOf("/"));

    // Rewrite URLs dalam nested playlist
    playlist = playlist
      .split("\n")
      .map((line) => {
        // Skip comment lines dan empty lines
        if (line.startsWith("#") || line.trim() === "") {
          return line;
        }

        // Jika line adalah URL
        if (line.trim().length > 0) {
          let segmentUrl = line.trim();

          // Jika relative URL, buat jadi absolute
          if (!segmentUrl.startsWith("http")) {
            segmentUrl = `${baseUrl}/${segmentUrl}`;
          }

          // Encode URL dan return proxy URL untuk segment
          const encodedUrl = encodeURIComponent(segmentUrl);
          return `/proxy/${cctvId}/segment?url=${encodedUrl}`;
        }

        return line;
      })
      .join("\n");

    res.setHeader("Content-Type", "application/vnd.apple.mpegurl");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.send(playlist);
  } catch (error) {
    console.error("❌ Error proxying nested playlist:", error.message);
    res.status(500).send("Error fetching nested playlist");
  }
});

// Route untuk proxy HLS segment (.ts files) - akan di-cache oleh Nginx
app.get("/proxy/:id/segment", async (req, res) => {
  try {
    const { url } = req.query;
    const cctvId = parseInt(req.params.id);

    if (!url) {
      return res.status(400).send("URL parameter required");
    }

    const decodedUrl = decodeURIComponent(url);

    console.log(`🔄 Proxying segment for CCTV ${cctvId}`);

    // Ambil segment dari server asli
    const response = await axios.get(decodedUrl, {
      responseType: "arraybuffer",
      timeout: 15000,
      headers: {
        "User-Agent": "Mozilla/5.0",
      },
    });

    res.setHeader("Content-Type", "video/mp2t");
    res.setHeader("Cache-Control", "public, max-age=86400"); // Cache 24 jam untuk segment
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.send(Buffer.from(response.data));
  } catch (error) {
    console.error("❌ Error proxying segment:", error.message);
    res.status(500).send("Error fetching segment");
  }
});

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`🚀 Server berjalan di http://localhost:${PORT}`);
  console.log(`📹 API CCTV: http://localhost:${PORT}/api/cctv`);
  console.log(
    `🌐 Nginx CDN seharusnya berjalan di http://localhost:${NGINX_PORT}`,
  );
});
