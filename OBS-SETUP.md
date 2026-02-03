# 🎥 Setup OBS untuk Streaming ke Backend

## Cara Stream dari OBS ke Backend RTSP Server

Backend sekarang sudah support **RTMP Server** yang bisa terima stream dari OBS!

## 📋 Prerequisites

1. **OBS Studio** - Download: https://obsproject.com/
2. **Backend RTSP Server** running
3. **FFmpeg** installed (sudah ada kalau ikuti setup sebelumnya)

## 🚀 Quick Start

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Start RTSP Server (dengan RTMP support)

```bash
npm run dev:rtsp
```

Akan muncul output:

```
╔════════════════════════════════════════════════════════════╗
║  RTMP Server untuk OBS Streaming                          ║
╠════════════════════════════════════════════════════════════╣
║  RTMP URL: rtmp://localhost:1935/live                     ║
║  Stream Key: masukkan stream ID (contoh: obs1)            ║
╚════════════════════════════════════════════════════════════╝
```

### 3. Setup OBS

**A. Buka OBS Studio**

**B. Pergi ke Settings → Stream**

- **Service:** `Custom...`
- **Server:** `rtmp://localhost:1935/live`
- **Stream Key:** `obs1` (atau ID apa saja yang kamu mau)

![OBS Settings](https://i.imgur.com/example.png)

**C. Settings → Output**

- **Output Mode:** `Advanced`
- **Encoder:** `x264` atau `NVIDIA NVENC H.264` (kalau ada GPU)
- **Rate Control:** `CBR`
- **Bitrate:** `2500` Kbps (sesuaikan dengan internet)
- **Keyframe Interval:** `2` (penting untuk HLS!)
- **Preset:** `veryfast` atau `ultrafast`
- **Profile:** `main` atau `high`

**D. Settings → Video**

- **Base Resolution:** `1920x1080` (atau sesuai kebutuhan)
- **Output Resolution:** `1280x720` (recommended untuk streaming)
- **FPS:** `30` atau `60`

### 4. Start Streaming di OBS

1. Click **"Start Streaming"** di OBS
2. Wait 3-5 detik untuk FFmpeg process stream
3. HLS akan tersedia di: `http://localhost:8080/live/obs1/index.m3u8`

### 5. Play Stream

**Test dengan Browser:**
Buka `test-rtsp-streaming.html` dan load URL:

```
http://localhost:8080/live/obs1/index.m3u8
```

**Test dengan VLC:**

```
Media → Open Network Stream
URL: http://localhost:8080/live/obs1/index.m3u8
```

## 🎯 Multiple OBS Instances

Bisa stream dari multiple OBS dengan Stream Key berbeda:

**OBS 1:**

- Stream Key: `obs1`
- HLS URL: `http://localhost:8080/live/obs1/index.m3u8`

**OBS 2:**

- Stream Key: `obs2`
- HLS URL: `http://localhost:8080/live/obs2/index.m3u8`

**OBS 3:**

- Stream Key: `camera1`
- HLS URL: `http://localhost:8080/live/camera1/index.m3u8`

## 📊 Architecture

```
┌─────────────┐
│  OBS Studio │
│  (Screen/   │
│   Webcam)   │
└──────┬──────┘
       │ RTMP Stream
       │ rtmp://localhost:1935/live/obs1
       ▼
┌──────────────────┐
│  RTMP Server     │
│  (Port 1935)     │
│                  │
│  - Receive RTMP  │
│  - FFmpeg auto   │
│    convert to HLS│
└─────┬────────────┘
      │
      │ Save HLS files
      ▼
┌──────────────────┐
│ backend/hls/     │
│   live/          │
│     obs1/        │
│       index.m3u8 │
│       segment.ts │
└─────┬────────────┘
      │
      │ Serve via Nginx
      ▼
┌──────────────────┐
│  Nginx CDN       │
│  (Port 8080)     │
│                  │
│  /live/obs1/     │
│    index.m3u8    │
└─────┬────────────┘
      │
      │ HTTP/HLS
      ▼
┌──────────────────┐
│  Browser/Player  │
│  HLS.js          │
└──────────────────┘
```

## 🔧 Advanced OBS Settings

### Low Latency Streaming

**Settings → Output → Streaming:**

```
Rate Control: CBR
Bitrate: 2500 Kbps
Keyframe Interval: 1  (lebih rendah = lower latency)
CPU Usage Preset: ultrafast
Tune: zerolatency
Profile: baseline
```

### High Quality Streaming

**Settings → Output → Streaming:**

```
Rate Control: CBR
Bitrate: 6000 Kbps
Keyframe Interval: 2
CPU Usage Preset: fast
Profile: high
```

### Save to File + Stream (Recording)

**Settings → Output:**

- **Output Mode:** `Advanced`
- **Recording Path:** `C:/Videos/OBS`
- **Recording Format:** `mp4` atau `mkv`
- Enable **"Use stream encoder"** (untuk recording saat streaming)

## 🎨 OBS Scenes Examples

### Scene 1: Webcam + Screen Share

- **Source 1:** Video Capture Device (Webcam)
- **Source 2:** Display Capture (Screen)
- **Source 3:** Text (nama/title)

### Scene 2: Game Capture

- **Source 1:** Game Capture
- **Source 2:** Audio Input (Microphone)

### Scene 3: Multiple Cameras (CCTV Monitoring)

- **Source 1:** Browser Source → `http://localhost:8080/live/1/playlist.m3u8`
- **Source 2:** Browser Source → `http://localhost:8080/live/2/playlist.m3u8`
- **Source 3:** Browser Source → `http://localhost:8080/live/3/playlist.m3u8`

Layout: 2x2 grid untuk monitoring dashboard!

## 🔍 Monitoring & Debugging

### Check RTMP Stream Status

**Via API:**

```bash
curl http://localhost:5001/api/stream/list
```

**Check HLS Files:**

```bash
dir C:\Ayas\Internship\CCTV-Project\backend\hls\live\obs1
```

Should see:

- `index.m3u8`
- `index-0.ts`, `index-1.ts`, etc.

### OBS Stats

Di OBS, click **"Stats"** di bottom right untuk monitor:

- **Output FPS:** harus match target FPS
- **Dropped Frames:** should be 0% atau very low
- **CPU Usage:** watch untuk performance
- **Network:** bandwidth usage

### Check Logs

**Backend logs:**

```
[NodeMediaServer] Stream publishing: /live/obs1
[NodeMediaServer] Stream published: /live/obs1
```

**FFmpeg conversion logs:**

```
FFmpeg info: frame=  120 fps= 30 q=28.0 size=     512kB time=00:00:04.00
```

## ⚡ Performance Tips

### 1. Reduce Latency

- Lower keyframe interval (1-2 seconds)
- Use `ultrafast` preset
- Lower resolution (720p instead of 1080p)

### 2. Reduce CPU Usage

- Use hardware encoding (NVENC for Nvidia, QuickSync for Intel)
- Lower FPS (30 instead of 60)
- Lower bitrate

### 3. Better Quality

- Increase bitrate (6000 Kbps+)
- Use `fast` or `medium` preset
- Higher resolution (1080p)

## 🚨 Troubleshooting

### OBS: "Failed to connect to server"

**Check:**

1. Backend running? `npm run dev:rtsp`
2. Port 1935 available?
3. Firewall blocking?

**Test RTMP:**

```bash
telnet localhost 1935
```

### "Connecting..." tapi stuck

**Solution:**

1. Check Stream Key format (no special characters)
2. Restart OBS
3. Restart backend server

### HLS not generated

**Check:**

1. FFmpeg installed? `ffmpeg -version`
2. Check logs di backend console
3. Check folder exists: `backend/hls/live/obs1/`

### Video stuttering/buffering

**Solution:**

1. Reduce bitrate di OBS
2. Lower resolution
3. Check CPU usage (< 80%)
4. Check network bandwidth

## 🔗 Integration dengan Frontend

Update frontend untuk support OBS streams:

```javascript
const cctvList = [
  {
    id: "obs1",
    name: "OBS Studio - Webcam",
    hlsUrl: "http://localhost:8080/live/obs1/index.m3u8",
    type: "obs",
  },
  {
    id: "obs2",
    name: "OBS Studio - Screen Share",
    hlsUrl: "http://localhost:8080/live/obs2/index.m3u8",
    type: "obs",
  },
  // ... RTSP streams lainnya
];
```

## 📱 Mobile Streaming

Bisa juga stream dari **OBS Mobile** (Android/iOS):

**OBS Mobile Settings:**

- **URL:** `rtmp://YOUR_IP_ADDRESS:1935/live`
- **Stream Key:** `mobile1`

Replace `YOUR_IP_ADDRESS` dengan IP komputer (contoh: `192.168.1.100`)

**Check IP:**

```bash
ipconfig
# Cari "IPv4 Address"
```

## 🌐 Remote Streaming (Internet)

Untuk stream dari internet (bukan local network):

1. **Port Forwarding di Router:**
   - Forward port `1935` (RTMP)
   - Forward port `8080` (HLS/CDN)

2. **Get Public IP:**

   ```
   https://whatismyipaddress.com/
   ```

3. **OBS Settings:**
   ```
   Server: rtmp://YOUR_PUBLIC_IP:1935/live
   Stream Key: remote1
   ```

⚠️ **Security Warning:**

- Implement authentication
- Use strong stream keys
- Consider using RTMPS (RTMP over SSL)

## 🎓 Resources

- OBS Documentation: https://obsproject.com/wiki/
- OBS Forum: https://obsproject.com/forum/
- FFmpeg HLS: https://ffmpeg.org/ffmpeg-formats.html#hls-2
- Node Media Server: https://github.com/illuspas/Node-Media-Server

## ✅ Checklist Setup

- [ ] OBS Studio installed
- [ ] Backend dependencies installed (`npm install`)
- [ ] FFmpeg installed dan di PATH
- [ ] Backend running (`npm run dev:rtsp`)
- [ ] OBS Settings configured (Server + Stream Key)
- [ ] Test streaming berhasil
- [ ] HLS playback works di browser
- [ ] Nginx serving HLS correctly

Selamat streaming! 🎉
