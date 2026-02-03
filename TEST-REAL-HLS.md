# Testing Real HLS URLs dari RTSP Server

## Setup untuk Testing Real URLs

Backend sekarang sudah terintegrasi dengan RTSP server untuk mendapatkan URL HLS yang real.

## 🚀 Quick Test

### 1. Start Both Servers

```bash
# Terminal 1 - RTSP Server
cd backend
npm run dev:rtsp

# Terminal 2 - API Server
cd backend
npm run dev
```

### 2. Test API Endpoints

#### Get All CCTV (dengan real HLS URLs)

```bash
curl http://localhost:5000/api/cctv
```

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "CCTV Pintu Masuk",
      "location": "Lantai 1",
      "streamId": "1",
      "rtspUrl": "rtsp://...",
      "type": "rtsp",
      "enabled": true,
      "hlsUrl": "http://localhost:8080/live/1/playlist.m3u8",
      "isActive": false,
      "uptime": 0,
      "canStart": true,
      "canStop": false
    }
  ],
  "activeCount": 0
}
```

#### Start RTSP Stream

```bash
curl -X POST http://localhost:5000/api/cctv/1/start
```

**Response:**

```json
{
  "success": true,
  "message": "Stream berhasil dimulai",
  "data": {
    "id": 1,
    "name": "CCTV Pintu Masuk",
    "hlsUrl": "http://localhost:8080/live/1/playlist.m3u8",
    "isActive": true
  }
}
```

#### Stop RTSP Stream

```bash
curl -X POST http://localhost:5000/api/cctv/1/stop
```

#### Get Specific CCTV with Status

```bash
curl http://localhost:5000/api/cctv/1
```

#### Get Stream URL

```bash
curl http://localhost:5000/api/stream/1
```

## 📋 Flow Testing

### Test 1: RTSP Stream dari Test URL

```bash
# 1. Start RTSP Server
npm run dev:rtsp

# 2. Start API Server (terminal baru)
npm run dev

# 3. Check CCTV list (terminal baru)
curl http://localhost:5000/api/cctv

# 4. Start stream untuk CCTV ID 1
curl -X POST http://localhost:5000/api/cctv/1/start

# 5. Wait 3-5 seconds, then check status
curl http://localhost:5000/api/cctv/1

# 6. Play di browser
# Buka: http://localhost:8080/live/1/playlist.m3u8

# 7. Stop stream
curl -X POST http://localhost:5000/api/cctv/1/stop
```

### Test 2: OBS RTMP Stream

```bash
# 1. Both servers running (RTSP server includes RTMP)

# 2. Setup OBS:
#    Server: rtmp://localhost:1935/live
#    Stream Key: obs1

# 3. Start streaming di OBS

# 4. Check CCTV list (should show OBS stream)
curl http://localhost:5000/api/cctv

# 5. Get OBS stream (ID 4)
curl http://localhost:5000/api/cctv/4

# 6. Play di browser
# Buka: http://localhost:8080/live/obs1/index.m3u8
```

### Test 3: Real CCTV Camera

Update `server.js` dengan RTSP URL kamera real:

```javascript
{
  id: 2,
  name: "CCTV Parkiran",
  location: "Area Parkir",
  streamId: "2",
  rtspUrl: "rtsp://admin:password@192.168.1.100:554/stream1", // ← GANTI INI
  type: "rtsp",
  enabled: true, // ← Set true
},
```

Lalu:

```bash
# Start stream
curl -X POST http://localhost:5000/api/cctv/2/start

# Check status
curl http://localhost:5000/api/cctv/2

# Play
# http://localhost:8080/live/2/playlist.m3u8
```

## 🎯 New API Endpoints

### POST /api/cctv/:id/start

Start RTSP stream untuk CCTV tertentu

**Request:**

```bash
curl -X POST http://localhost:5000/api/cctv/1/start
```

**Response:**

```json
{
  "success": true,
  "message": "Stream berhasil dimulai",
  "data": {
    "id": 1,
    "hlsUrl": "http://localhost:8080/live/1/playlist.m3u8",
    "isActive": true
  }
}
```

### POST /api/cctv/:id/stop

Stop RTSP stream

**Request:**

```bash
curl -X POST http://localhost:5000/api/cctv/1/stop
```

**Response:**

```json
{
  "success": true,
  "message": "Stream berhasil dihentikan",
  "data": {
    "id": 1,
    "hlsUrl": "",
    "isActive": false
  }
}
```

### GET /api/cctv

Get all CCTV dengan real HLS URLs dan status

**Response includes:**

- `hlsUrl` - Real HLS URL (empty jika tidak aktif)
- `isActive` - Boolean, true jika stream sedang aktif
- `uptime` - Uptime dalam detik
- `canStart` - Boolean, true jika bisa di-start
- `canStop` - Boolean, true jika bisa di-stop

### GET /api/cctv/:id

Get specific CCTV dengan real HLS URL dan status

### GET /api/stream/:id

Get stream URL (backward compatible)

## 📝 Configuration

Edit `backend/server.js` untuk tambah/update CCTV:

```javascript
const cctvList = [
  {
    id: 1,
    name: "CCTV Pintu Masuk",
    location: "Lantai 1",
    streamId: "1", // ID untuk RTSP server
    rtspUrl: "rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mp4",
    type: "rtsp", // rtsp, rtmp, atau external
    enabled: true,
  },
  // Add more CCTV...
];
```

**Type options:**

- `rtsp` - RTSP camera stream
- `rtmp` - RTMP stream (OBS)
- `external` - External HLS URL

## 🔄 Integration Flow

```
Frontend → API Server (5000) → RTSP Server (5001) → RTSP/RTMP Source
              ↓
         Real HLS URLs
              ↓
         Nginx CDN (8080)
              ↓
           Browser
```

## ✅ Verification

```bash
# 1. Check API server health
curl http://localhost:5000/health

# 2. Check RTSP server health
curl http://localhost:5001/health

# 3. Check active streams di RTSP server
curl http://localhost:5001/api/stream/list

# 4. Check CCTV list dengan real URLs
curl http://localhost:5000/api/cctv

# 5. Start a stream
curl -X POST http://localhost:5000/api/cctv/1/start

# 6. Verify stream aktif
curl http://localhost:5001/api/stream/list

# 7. Play HLS
# Open browser: http://localhost:8080/live/1/playlist.m3u8

# 8. Stop stream
curl -X POST http://localhost:5000/api/cctv/1/stop
```

Sekarang backend menggunakan **real HLS URLs** dari RTSP server, bukan dummy URLs! 🎉
