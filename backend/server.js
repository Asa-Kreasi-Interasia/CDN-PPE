const express = require("express");
const cors = require("cors");
const axios = require("axios");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;
const NGINX_PORT = process.env.NGINX_PORT || 8080;
const RTSP_SERVER_URL = process.env.RTSP_SERVER_URL || "http://localhost:5001";

// Middleware
app.use(cors());
app.use(express.json());

// Data CCTV dengan RTSP URLs dan stream configuration
// Bisa diganti dengan database jika diperlukan
const cctvList = [
  {
    id: 1,
    name: "CCTV Pintu Masuk",
    location: "Lantai 1",
    streamId: "1", // ID untuk RTSP server
    rtspUrl: "rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mp4", // RTSP URL dari kamera
    type: "rtsp", // rtsp, rtmp, atau external
    enabled: true,
  },
  {
    id: 2,
    name: "CCTV Parkiran",
    location: "Area Parkir",
    streamId: "2",
    rtspUrl: "", // Isi dengan RTSP URL kamera real: rtsp://admin:password@192.168.1.100:554/stream1
    type: "rtsp",
    enabled: false,
  },
  {
    id: 3,
    name: "CCTV Lobby",
    location: "Lantai 1",
    streamId: "3",
    rtspUrl: "",
    type: "rtsp",
    enabled: false,
  },
  {
    id: 4,
    name: "OBS Studio Stream",
    location: "Live Streaming",
    streamId: "1", // ← Match dengan Stream Key di OBS
    rtspUrl: "", // OBS stream via RTMP, tidak perlu RTSP URL
    type: "rtmp",
    enabled: true,
  },
];

// Helper function untuk get active streams dari RTSP server
async function getActiveStreamsFromRTSPServer() {
  try {
    const response = await axios.get(`${RTSP_SERVER_URL}/api/stream/list`, {
      timeout: 5000,
    });

    if (response.data.success) {
      return response.data.data || [];
    }
    return [];
  } catch (error) {
    console.error(
      "Error fetching active streams from RTSP server:",
      error.message,
    );
    return [];
  }
}

// Helper function untuk get stream status dari RTSP server
async function getStreamStatus(streamId) {
  try {
    const response = await axios.get(
      `${RTSP_SERVER_URL}/api/stream/${streamId}`,
      {
        timeout: 5000,
      },
    );

    if (response.data.success) {
      return response.data.data;
    }
    return null;
  } catch (error) {
    // Stream tidak aktif atau error
    return null;
  }
}

// Helper function untuk start RTSP stream
async function startRTSPStream(streamId, rtspUrl) {
  try {
    const response = await axios.post(
      `${RTSP_SERVER_URL}/api/stream/start`,
      {
        streamId,
        rtspUrl,
      },
      {
        timeout: 10000,
      },
    );

    return response.data;
  } catch (error) {
    console.error(`Error starting stream ${streamId}:`, error.message);
    throw error;
  }
}

// Helper function untuk stop RTSP stream
async function stopRTSPStream(streamId) {
  try {
    const response = await axios.post(
      `${RTSP_SERVER_URL}/api/stream/stop`,
      {
        streamId,
      },
      {
        timeout: 5000,
      },
    );

    return response.data;
  } catch (error) {
    console.error(`Error stopping stream ${streamId}:`, error.message);
    throw error;
  }
}

// Route untuk mendapatkan daftar semua CCTV dengan real HLS URLs
app.get("/api/cctv", async (req, res) => {
  try {
    // Get active streams dari RTSP server
    const activeStreams = await getActiveStreamsFromRTSPServer();

    // Map active streams by streamId untuk lookup cepat
    const activeStreamsMap = {};
    activeStreams.forEach((stream) => {
      activeStreamsMap[stream.streamId] = stream;
    });

    // Enrich cctvList dengan real HLS URLs
    const enrichedCCTVList = cctvList.map((cctv) => {
      const activeStream = activeStreamsMap[cctv.streamId];

      let hlsUrl = "";
      let isActive = false;
      let uptime = 0;

      if (activeStream) {
        // Stream aktif, gunakan nginxUrl dari RTSP server
        hlsUrl = activeStream.nginxUrl || activeStream.hlsUrl || "";
        isActive = true;
        uptime = activeStream.uptime || 0;
      } else if (cctv.type === "rtmp") {
        // RTMP stream (OBS) - cek jika ada di HLS folder
        hlsUrl = `http://localhost:${NGINX_PORT}/live/${cctv.streamId}/index.m3u8`;
        isActive = activeStream ? true : false;
      } else if (cctv.type === "rtsp" && cctv.streamId) {
        // RTSP stream - potential URL jika di-start
        hlsUrl = `http://localhost:${NGINX_PORT}/live/${cctv.streamId}/playlist.m3u8`;
        isActive = false;
      }

      return {
        ...cctv,
        hlsUrl,
        isActive,
        uptime,
        canStart:
          !isActive && cctv.enabled && cctv.rtspUrl && cctv.type === "rtsp",
        canStop: isActive,
      };
    });

    res.json({
      success: true,
      data: enrichedCCTVList,
      activeCount: activeStreams.length,
    });
  } catch (error) {
    console.error("Error in /api/cctv:", error.message);
    // Fallback ke cctvList biasa jika error
    res.json({
      success: true,
      data: cctvList,
      error: "Failed to fetch active streams",
    });
  }
});

// Route untuk mendapatkan detail CCTV berdasarkan ID dengan real HLS URL
app.get("/api/cctv/:id", async (req, res) => {
  try {
    const cctvId = parseInt(req.params.id);
    const cctv = cctvList.find((c) => c.id === cctvId);

    if (!cctv) {
      return res.status(404).json({
        success: false,
        message: "CCTV tidak ditemukan",
      });
    }

    // Check stream status dari RTSP server
    const streamStatus = await getStreamStatus(cctv.streamId);

    let hlsUrl = "";
    let isActive = false;
    let uptime = 0;

    if (streamStatus) {
      hlsUrl = streamStatus.nginxUrl || streamStatus.hlsUrl || "";
      isActive = true;
      uptime = streamStatus.uptime || 0;
    } else if (cctv.type === "rtmp") {
      hlsUrl = `http://localhost:${NGINX_PORT}/live/${cctv.streamId}/index.m3u8`;
    } else if (cctv.type === "rtsp" && cctv.streamId) {
      hlsUrl = `http://localhost:${NGINX_PORT}/live/${cctv.streamId}/playlist.m3u8`;
    }

    res.json({
      success: true,
      data: {
        ...cctv,
        hlsUrl,
        isActive,
        uptime,
        canStart:
          !isActive && cctv.enabled && cctv.rtspUrl && cctv.type === "rtsp",
        canStop: isActive,
      },
    });
  } catch (error) {
    console.error("Error in /api/cctv/:id:", error.message);
    res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server",
    });
  }
});

// Route untuk start RTSP stream
app.post("/api/cctv/:id/start", async (req, res) => {
  try {
    const cctvId = parseInt(req.params.id);
    const cctv = cctvList.find((c) => c.id === cctvId);

    if (!cctv) {
      return res.status(404).json({
        success: false,
        message: "CCTV tidak ditemukan",
      });
    }

    if (!cctv.rtspUrl) {
      return res.status(400).json({
        success: false,
        message: "RTSP URL tidak tersedia untuk CCTV ini",
      });
    }

    if (cctv.type !== "rtsp") {
      return res.status(400).json({
        success: false,
        message: "Hanya RTSP streams yang bisa di-start via API ini",
      });
    }

    // Check jika sudah aktif
    const currentStatus = await getStreamStatus(cctv.streamId);
    if (currentStatus) {
      return res.json({
        success: true,
        message: "Stream sudah aktif",
        data: {
          ...cctv,
          hlsUrl: currentStatus.nginxUrl,
          isActive: true,
        },
      });
    }

    // Start stream di RTSP server
    const result = await startRTSPStream(cctv.streamId, cctv.rtspUrl);

    res.json({
      success: true,
      message: "Stream berhasil dimulai",
      data: {
        ...cctv,
        hlsUrl:
          result.data?.nginxUrl ||
          `http://localhost:${NGINX_PORT}/live/${cctv.streamId}/playlist.m3u8`,
        isActive: true,
      },
    });
  } catch (error) {
    console.error("Error starting stream:", error.message);
    res.status(500).json({
      success: false,
      message: "Gagal memulai stream: " + error.message,
    });
  }
});

// Route untuk stop RTSP stream
app.post("/api/cctv/:id/stop", async (req, res) => {
  try {
    const cctvId = parseInt(req.params.id);
    const cctv = cctvList.find((c) => c.id === cctvId);

    if (!cctv) {
      return res.status(404).json({
        success: false,
        message: "CCTV tidak ditemukan",
      });
    }

    // Stop stream di RTSP server
    await stopRTSPStream(cctv.streamId);

    res.json({
      success: true,
      message: "Stream berhasil dihentikan",
      data: {
        ...cctv,
        hlsUrl: "",
        isActive: false,
      },
    });
  } catch (error) {
    console.error("Error stopping stream:", error.message);
    res.status(500).json({
      success: false,
      message: "Gagal menghentikan stream: " + error.message,
    });
  }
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

    // Check stream status dari RTSP server
    const streamStatus = await getStreamStatus(cctv.streamId);

    let hlsUrl = "";
    let isActive = false;

    if (streamStatus) {
      // Stream aktif, return real URL
      hlsUrl = streamStatus.nginxUrl || streamStatus.hlsUrl;
      isActive = true;
    } else if (cctv.type === "rtmp") {
      // RTMP stream (OBS)
      hlsUrl = `http://localhost:${NGINX_PORT}/live/${cctv.streamId}/index.m3u8`;
    } else if (cctv.type === "rtsp") {
      // RTSP stream - potential URL
      hlsUrl = `http://localhost:${NGINX_PORT}/live/${cctv.streamId}/playlist.m3u8`;
    } else {
      // Fallback ke format lama (untuk backward compatibility)
      hlsUrl = `http://localhost:${NGINX_PORT}/hls/${cctvId}/playlist.m3u8`;
    }

    res.json({
      success: true,
      data: {
        id: cctvId,
        streamId: cctv.streamId,
        hlsUrl: hlsUrl,
        isActive: isActive,
        type: cctv.type,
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

// ===============================
// CDN LAYER - GENERATE PLAYLISTS
// ===============================
// Generate .m3u8 playlist dengan URLs pointing ke Nginx CDN
// Client fetch dari sini, playlist akan contain Nginx URLs

app.get("/cdn/live/:streamId/playlist.m3u8", async (req, res) => {
  const { streamId } = req.params;
  const originFilePath = path.join(
    __dirname,
    "hls",
    "live",
    streamId,
    "index.m3u8",
  );

  console.log(`🎬 [CDN] Generating playlist for stream ${streamId}`);

  // Check if origin file exists
  if (!fs.existsSync(originFilePath)) {
    console.log(`❌ [CDN] Origin playlist not found: ${originFilePath}`);
    return res.status(404).send("Stream not found");
  }

  try {
    // Read origin playlist
    const originPlaylist = fs.readFileSync(originFilePath, "utf8");

    // Replace .ts URLs dengan Nginx CDN URLs
    const cdnPlaylist = originPlaylist
      .split("\n")
      .map((line) => {
        // Replace segment filenames dengan full Nginx CDN URLs
        if (line.endsWith(".ts")) {
          return `http://localhost:${NGINX_PORT}/live/${streamId}/${line}`;
        }
        return line;
      })
      .join("\n");

    console.log(
      `✅ [CDN] Generated playlist with Nginx URLs for stream ${streamId}`,
    );

    res.setHeader("Content-Type", "application/vnd.apple.mpegurl");
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.send(cdnPlaylist);
  } catch (error) {
    console.error(`❌ [CDN] Error generating playlist:`, error);
    res.status(500).send("Error generating playlist");
  }
});

// ===============================
// HLS FILE SERVING FOR CDN PROXY
// ===============================
// Endpoint untuk serve HLS files dari local disk via HTTP
// Nginx akan proxy dan cache response ini

const path = require("path");
const fs = require("fs");

// Serve index.m3u8 dari /live/{streamId}/index.m3u8
app.get("/origin/live/:streamId/index.m3u8", (req, res) => {
  const { streamId } = req.params;
  const filePath = path.join(__dirname, "hls", "live", streamId, "index.m3u8");

  console.log(`📡 Serving HLS playlist for stream ${streamId}: ${filePath}`);

  // Check if file exists
  if (!fs.existsSync(filePath)) {
    console.log(`❌ HLS file not found: ${filePath}`);
    return res.status(404).send("Stream not found");
  }

  // Serve file dengan headers yang tepat
  res.setHeader("Content-Type", "application/vnd.apple.mpegurl");
  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  res.setHeader("Access-Control-Allow-Origin", "*");

  fs.createReadStream(filePath).pipe(res);
});

// Serve .ts segment files dari /live/{streamId}/{filename}.ts
app.get("/origin/live/:streamId/:filename", (req, res) => {
  const { streamId, filename } = req.params;

  // Security: only allow .ts and .m3u8 files
  if (!filename.endsWith(".ts") && !filename.endsWith(".m3u8")) {
    return res.status(403).send("Forbidden");
  }

  const filePath = path.join(__dirname, "hls", "live", streamId, filename);

  console.log(`📦 Serving HLS segment for stream ${streamId}: ${filename}`);

  // Check if file exists
  if (!fs.existsSync(filePath)) {
    console.log(`❌ Segment not found: ${filePath}`);
    return res.status(404).send("Segment not found");
  }

  // Determine content type
  const contentType = filename.endsWith(".m3u8")
    ? "application/vnd.apple.mpegurl"
    : "video/mp2t";

  const cacheControl = filename.endsWith(".m3u8")
    ? "no-cache, no-store, must-revalidate"
    : "public, max-age=86400"; // 24 hours for .ts

  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", cacheControl);
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Accept-Ranges", "bytes");

  fs.createReadStream(filePath).pipe(res);
});

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`🚀 Server berjalan di http://localhost:${PORT}`);
  console.log(`📹 API CCTV: http://localhost:${PORT}/api/cctv`);
  console.log(
    `🎯 HLS Origin: http://localhost:${PORT}/origin/live/{streamId}/index.m3u8`,
  );
  console.log(
    `🌐 Nginx CDN seharusnya berjalan di http://localhost:${NGINX_PORT}`,
  );
});
