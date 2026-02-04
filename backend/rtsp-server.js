const express = require("express");
const cors = require("cors");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const NodeMediaServer = require("node-media-server");
require("dotenv").config();

const app = express();
const PORT = process.env.RTSP_PORT || 5001;
const RTMP_PORT = process.env.RTMP_PORT || 1935;
const HTTP_MEDIA_PORT = process.env.HTTP_MEDIA_PORT || 8000;

// Middleware
app.use(cors());
app.use(express.json());

// Directory untuk menyimpan HLS segments
const HLS_DIR = path.join(__dirname, "hls");

// Buat directory jika belum ada
if (!fs.existsSync(HLS_DIR)) {
  fs.mkdirSync(HLS_DIR, { recursive: true });
}

// Object untuk menyimpan FFmpeg processes
const activeStreams = {};

// Fungsi untuk membersihkan old HLS files
function cleanupHLSFiles(streamId) {
  const streamDir = path.join(HLS_DIR, streamId.toString());
  if (fs.existsSync(streamDir)) {
    const files = fs.readdirSync(streamDir);
    files.forEach((file) => {
      fs.unlinkSync(path.join(streamDir, file));
    });
    fs.rmdirSync(streamDir);
  }
}

// Fungsi untuk start RTSP to HLS conversion
function startRTSPStream(streamId, rtspUrl) {
  // Buat directory untuk stream ini
  const streamDir = path.join(HLS_DIR, streamId.toString());
  if (!fs.existsSync(streamDir)) {
    fs.mkdirSync(streamDir, { recursive: true });
  }

  const hlsPath = path.join(streamDir, "playlist.m3u8");

  // FFmpeg command untuk convert RTSP ke HLS
  const ffmpegArgs = [
    "-rtsp_transport",
    "tcp", // Use TCP untuk RTSP (lebih stabil)
    "-i",
    rtspUrl, // Input RTSP URL
    "-c:v",
    "libx264", // Video codec
    "-preset",
    "veryfast", // Encoding preset (fast untuk low latency)
    "-tune",
    "zerolatency", // Zero latency tuning
    "-c:a",
    "aac", // Audio codec
    "-b:a",
    "128k", // Audio bitrate
    "-f",
    "hls", // Output format HLS
    "-hls_time",
    "2", // Segment duration (seconds)
    "-hls_list_size",
    "10", // Keep last 10 segments in playlist
    "-hls_flags",
    "delete_segments", // Delete old segments automatically
    "-start_number",
    "0", // Start numbering from 0
    "-hls_segment_filename",
    path.join(streamDir, "segment_%03d.ts"), // Segment filename pattern
    hlsPath, // Output playlist
  ];

  console.log(`Starting FFmpeg for stream ${streamId}...`);
  console.log(`Command: ffmpeg ${ffmpegArgs.join(" ")}`);

  const ffmpeg = spawn("ffmpeg", ffmpegArgs);

  // Handle stdout
  ffmpeg.stdout.on("data", (data) => {
    console.log(`FFmpeg stdout (${streamId}): ${data}`);
  });

  // Handle stderr (FFmpeg outputs info to stderr)
  ffmpeg.stderr.on("data", (data) => {
    console.log(
      `FFmpeg info (${streamId}): ${data.toString().substring(0, 200)}`,
    );
  });

  // Handle process exit
  ffmpeg.on("close", (code) => {
    console.log(
      `FFmpeg process for stream ${streamId} exited with code ${code}`,
    );
    delete activeStreams[streamId];
  });

  // Handle errors
  ffmpeg.on("error", (err) => {
    console.error(`FFmpeg error for stream ${streamId}:`, err);
    delete activeStreams[streamId];
  });

  activeStreams[streamId] = {
    process: ffmpeg,
    rtspUrl: rtspUrl,
    startedAt: new Date(),
    hlsPath: hlsPath,
  };

  return activeStreams[streamId];
}

// Fungsi untuk stop stream
function stopRTSPStream(streamId) {
  if (activeStreams[streamId]) {
    console.log(`Stopping stream ${streamId}...`);
    activeStreams[streamId].process.kill("SIGTERM");
    delete activeStreams[streamId];
    // Cleanup HLS files setelah beberapa saat
    setTimeout(() => cleanupHLSFiles(streamId), 5000);
    return true;
  }
  return false;
}

// API Routes

// Start new RTSP stream
app.post("/api/stream/start", (req, res) => {
  const { streamId, rtspUrl } = req.body;

  if (!streamId || !rtspUrl) {
    return res.status(400).json({
      success: false,
      error: "streamId and rtspUrl are required",
    });
  }

  // Check if stream already exists
  if (activeStreams[streamId]) {
    return res.status(400).json({
      success: false,
      error: "Stream already active",
    });
  }

  try {
    const stream = startRTSPStream(streamId, rtspUrl);
    res.json({
      success: true,
      message: "Stream started successfully",
      data: {
        streamId: streamId,
        rtspUrl: rtspUrl,
        hlsUrl: `http://localhost:${PORT}/hls/${streamId}/playlist.m3u8`,
        nginxUrl: `http://localhost:8080/hls/${streamId}/playlist.m3u8`,
        startedAt: stream.startedAt,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Stop RTSP stream
app.post("/api/stream/stop", (req, res) => {
  const { streamId } = req.body;

  if (!streamId) {
    return res.status(400).json({
      success: false,
      error: "streamId is required",
    });
  }

  const stopped = stopRTSPStream(streamId);

  if (stopped) {
    res.json({
      success: true,
      message: "Stream stopped successfully",
    });
  } else {
    res.status(404).json({
      success: false,
      error: "Stream not found",
    });
  }
});

// Get list of active streams
app.get("/api/stream/list", (req, res) => {
  const streamList = Object.entries(activeStreams).map(([id, stream]) => ({
    streamId: id,
    rtspUrl: stream.rtspUrl,
    hlsUrl: `http://localhost:${PORT}/hls/${id}/playlist.m3u8`,
    nginxUrl: `http://localhost:8080/hls/${id}/playlist.m3u8`,
    startedAt: stream.startedAt,
    uptime: Math.floor((new Date() - stream.startedAt) / 1000), // seconds
  }));

  res.json({
    success: true,
    count: streamList.length,
    data: streamList,
  });
});

// Get stream status
app.get("/api/stream/:streamId", (req, res) => {
  const streamId = req.params.streamId;

  if (!activeStreams[streamId]) {
    return res.status(404).json({
      success: false,
      error: "Stream not found",
    });
  }

  const stream = activeStreams[streamId];
  res.json({
    success: true,
    data: {
      streamId: streamId,
      rtspUrl: stream.rtspUrl,
      hlsUrl: `http://localhost:${PORT}/hls/${streamId}/playlist.m3u8`,
      nginxUrl: `http://localhost:8080/hls/${streamId}/playlist.m3u8`,
      startedAt: stream.startedAt,
      uptime: Math.floor((new Date() - stream.startedAt) / 1000),
    },
  });
});

// Serve HLS files directly (optional - bisa lewat nginx)
app.use("/hls", express.static(HLS_DIR));

// Health check
app.get("/health", (req, res) => {
  res.json({
    success: true,
    message: "RTSP to HLS server is running",
    activeStreams: Object.keys(activeStreams).length,
  });
});

// Cleanup on server shutdown
process.on("SIGINT", () => {
  console.log("\nShutting down gracefully...");
  Object.keys(activeStreams).forEach((streamId) => {
    stopRTSPStream(streamId);
  });
  process.exit(0);
});

process.on("SIGTERM", () => {
  console.log("\nShutting down gracefully...");
  Object.keys(activeStreams).forEach((streamId) => {
    stopRTSPStream(streamId);
  });
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`RTSP to HLS Server running on http://localhost:${PORT}`);
  console.log(`HLS files will be stored in: ${HLS_DIR}`);
  console.log(`API Endpoints:`);
  console.log(`  - POST /api/stream/start - Start RTSP stream`);
  console.log(`  - POST /api/stream/stop - Stop RTSP stream`);
  console.log(`  - GET /api/stream/list - List active streams`);
  console.log(`  - GET /api/stream/:streamId - Get stream status`);
  console.log(`  - GET /health - Health check`);
});

// ============================================
// RTMP SERVER untuk OBS Streaming
// ============================================

const rtmpConfig = {
  logType: 3, // 0-4: NONE, ERROR, NORMAL, DEBUG, FFDEBUG
  rtmp: {
    port: RTMP_PORT,
    chunk_size: 60000,
    gop_cache: true,
    ping: 30,
    ping_timeout: 60,
  },
  http: {
    port: HTTP_MEDIA_PORT,
    allow_origin: "*",
    mediaroot: HLS_DIR,
  },
  trans: {
    ffmpeg: "ffmpeg",
    tasks: [
      {
        app: "live",
        hls: true,
        hlsFlags: "[hls_time=2:hls_list_size=10:hls_flags=delete_segments]",
        hlsKeep: true,
        dash: false,
      },
    ],
  },
  // Transcode settings untuk auto-convert RTMP ke HLS
  fission: {
    ffmpeg: "ffmpeg",
    tasks: [
      {
        rule: "live/*",
        model: [
          {
            ab: "128k",
            vb: "1500k",
            vs: "1280x720",
            vf: "30",
          },
        ],
        hls: true,
        hlsFlags: "[hls_time=2:hls_list_size=10:hls_flags=delete_segments]",
      },
    ],
  },
};

const nms = new NodeMediaServer(rtmpConfig);

nms.on("preConnect", (id, args) => {
  console.log("[NodeMediaServer] Client connecting:", id);
});

nms.on("postConnect", (id, args) => {
  console.log("[NodeMediaServer] Client connected:", id);
});

nms.on("doneConnect", (id, args) => {
  console.log("[NodeMediaServer] Client disconnected:", id);
});

nms.on("prePublish", (id, StreamPath, args) => {
  console.log("[NodeMediaServer] Stream publishing:", StreamPath);
  // StreamPath format: /live/{streamKey}
  const streamKey = StreamPath.split("/")[2];
  console.log(`Stream key: ${streamKey}`);
});

nms.on("postPublish", (id, StreamPath, args) => {
  console.log("[NodeMediaServer] Stream published:", StreamPath);
  const streamKey = StreamPath.split("/")[2];

  // Buat directory untuk stream ini
  const streamDir = path.join(HLS_DIR, "live", streamKey);
  if (!fs.existsSync(streamDir)) {
    fs.mkdirSync(streamDir, { recursive: true });
    console.log(`Created directory: ${streamDir}`);
  }

  // Manual spawn FFmpeg untuk convert RTMP ke HLS
  const rtmpUrl = `rtmp://localhost:${RTMP_PORT}${StreamPath}`;
  const hlsPath = path.join(streamDir, "index.m3u8");

  const ffmpegArgs = [
    "-i",
    rtmpUrl,
    "-c:v",
    "copy",
    "-c:a",
    "copy",
    "-f",
    "hls",
    "-hls_time",
    "2",
    "-hls_list_size",
    "10",
    "-hls_flags",
    "delete_segments",
    hlsPath,
  ];

  console.log(`Starting FFmpeg for ${streamKey}...`);
  console.log(`Command: ffmpeg ${ffmpegArgs.join(" ")}`);

  const ffmpeg = spawn("ffmpeg", ffmpegArgs);

  ffmpeg.stderr.on("data", (data) => {
    // FFmpeg outputs to stderr
    const output = data.toString();
    if (output.includes("frame=")) {
      console.log(`[FFmpeg ${streamKey}] ${output.substring(0, 100)}`);
    }
  });

  ffmpeg.on("close", (code) => {
    console.log(`FFmpeg for ${streamKey} exited with code ${code}`);
  });

  ffmpeg.on("error", (err) => {
    console.error(`FFmpeg error for ${streamKey}:`, err);
  });

  // Simpan info stream
  if (!activeStreams[streamKey]) {
    activeStreams[streamKey] = {
      type: "rtmp",
      streamPath: StreamPath,
      startedAt: new Date(),
      hlsPath: hlsPath,
      ffmpegProcess: ffmpeg,
    };
  }
});

nms.on("donePublish", (id, StreamPath, args) => {
  console.log("[NodeMediaServer] Stream stopped:", StreamPath);
  const streamKey = StreamPath.split("/")[2];

  // Stop FFmpeg process
  if (activeStreams[streamKey] && activeStreams[streamKey].ffmpegProcess) {
    console.log(`Stopping FFmpeg for ${streamKey}...`);
    activeStreams[streamKey].ffmpegProcess.kill("SIGTERM");
  }

  // Cleanup
  if (activeStreams[streamKey] && activeStreams[streamKey].type === "rtmp") {
    delete activeStreams[streamKey];
  }
});

// Start RTMP server
nms.run();

// ===============================
// HTTP ORIGIN SERVER
// ===============================
// Serve raw .ts files untuk Nginx CDN caching

// Serve .ts segment files dari /origin/live/{streamId}/{filename}.ts
app.get("/origin/live/:streamId/:filename", (req, res) => {
  const { streamId, filename } = req.params;

  // Security: only allow .ts and .m3u8 files
  if (!filename.endsWith(".ts") && !filename.endsWith(".m3u8")) {
    return res.status(403).send("Forbidden");
  }

  const filePath = path.join(HLS_DIR, "live", streamId, filename);

  console.log(
    `📦 [Origin] Serving HLS file for stream ${streamId}: ${filename}`,
  );

  // Check if file exists
  if (!fs.existsSync(filePath)) {
    console.log(`❌ [Origin] File not found: ${filePath}`);
    return res.status(404).send("File not found");
  }

  // Determine content type
  const contentType = filename.endsWith(".m3u8")
    ? "application/vnd.apple.mpegurl"
    : "video/mp2t";

  // IMPORTANT: Set Cache-Control yang bisa di-override nginx
  const cacheControl = filename.endsWith(".m3u8")
    ? "no-cache, no-store, must-revalidate"
    : "public, max-age=86400"; // 24 hours for .ts

  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", cacheControl);
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Accept-Ranges", "bytes");

  fs.createReadStream(filePath).pipe(res);
});

console.log("\n╔════════════════════════════════════════════════════════════╗");
console.log("║  RTMP Server untuk OBS Streaming                          ║");
console.log("╠════════════════════════════════════════════════════════════╣");
console.log(
  `║  RTMP URL: rtmp://localhost:${RTMP_PORT}/live                    ║`,
);
console.log("║  Stream Key: masukkan stream ID (contoh: obs1)            ║");
console.log("║                                                            ║");
console.log("║  Contoh OBS Settings:                                      ║");
console.log(
  `║    Server: rtmp://localhost:${RTMP_PORT}/live                    ║`,
);
console.log("║    Stream Key: obs1                                        ║");
console.log("║                                                            ║");
console.log("║  HLS Origin Server:                                        ║");
console.log(`║    http://localhost:${PORT}/origin/live/{streamId}/{file}  ║`);
console.log("║                                                            ║");
console.log("║  CDN URLs (via Nginx):                                     ║");
console.log(`║    http://localhost:8080/live/obs1/index.m3u8             ║`);
console.log("╚════════════════════════════════════════════════════════════╝\n");
