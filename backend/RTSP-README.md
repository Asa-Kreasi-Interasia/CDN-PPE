# RTSP to HLS Streaming Server

Backend service untuk menerima RTSP stream dari CCTV dan mengkonversinya ke HLS format untuk streaming melalui CDN (nginx).

## Prerequisites

1. **FFmpeg** - Harus terinstall di system
   - Download: https://ffmpeg.org/download.html
   - Windows: Download dan extract, lalu tambahkan ke PATH
   - Verify installation: `ffmpeg -version`

2. **Node.js** - v14 atau lebih tinggi

## Installation

```bash
cd backend
npm install
```

## Configuration

Copy `.env.example` ke `.env` dan sesuaikan:

```env
PORT=5000
RTSP_PORT=5001
NGINX_PORT=8080
```

## Running the Server

### Development Mode

```bash
npm run dev:rtsp
```

### Production Mode

```bash
npm run start:rtsp
```

## API Endpoints

### 1. Start RTSP Stream

Convert RTSP stream ke HLS

**Endpoint:** `POST /api/stream/start`

**Request Body:**

```json
{
  "streamId": "1",
  "rtspUrl": "rtsp://username:password@192.168.1.100:554/stream1"
}
```

**Response:**

```json
{
  "success": true,
  "message": "Stream started successfully",
  "data": {
    "streamId": "1",
    "rtspUrl": "rtsp://...",
    "hlsUrl": "http://localhost:5001/hls/1/playlist.m3u8",
    "nginxUrl": "http://localhost:8080/hls/1/playlist.m3u8",
    "startedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

**cURL Example:**

```bash
curl -X POST http://localhost:5001/api/stream/start \
  -H "Content-Type: application/json" \
  -d "{\"streamId\": \"1\", \"rtspUrl\": \"rtsp://your-rtsp-url\"}"
```

### 2. Stop RTSP Stream

Stop streaming dan cleanup files

**Endpoint:** `POST /api/stream/stop`

**Request Body:**

```json
{
  "streamId": "1"
}
```

**Response:**

```json
{
  "success": true,
  "message": "Stream stopped successfully"
}
```

### 3. List Active Streams

Get daftar semua stream yang aktif

**Endpoint:** `GET /api/stream/list`

**Response:**

```json
{
  "success": true,
  "count": 2,
  "data": [
    {
      "streamId": "1",
      "rtspUrl": "rtsp://...",
      "hlsUrl": "http://localhost:5001/hls/1/playlist.m3u8",
      "nginxUrl": "http://localhost:8080/hls/1/playlist.m3u8",
      "startedAt": "2024-01-01T00:00:00.000Z",
      "uptime": 120
    }
  ]
}
```

### 4. Get Stream Status

Get status stream tertentu

**Endpoint:** `GET /api/stream/:streamId`

**Response:**

```json
{
  "success": true,
  "data": {
    "streamId": "1",
    "rtspUrl": "rtsp://...",
    "hlsUrl": "http://localhost:5001/hls/1/playlist.m3u8",
    "nginxUrl": "http://localhost:8080/hls/1/playlist.m3u8",
    "startedAt": "2024-01-01T00:00:00.000Z",
    "uptime": 120
  }
}
```

### 5. Health Check

Check server status

**Endpoint:** `GET /health`

**Response:**

```json
{
  "success": true,
  "message": "RTSP to HLS server is running",
  "activeStreams": 2
}
```

## Testing dengan RTSP Stream

### Option 1: Public Test RTSP Stream

```bash
# Big Buck Bunny
rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mp4
```

### Option 2: Simulasi RTSP dengan FFmpeg

Jika punya video file, bisa simulate RTSP server:

```bash
ffmpeg -re -i your-video.mp4 -rtsp_transport tcp -f rtsp rtsp://localhost:8554/live
```

## Usage Example

1. **Start the RTSP server:**

```bash
npm run dev:rtsp
```

2. **Start streaming:**

```bash
curl -X POST http://localhost:5001/api/stream/start \
  -H "Content-Type: application/json" \
  -d "{\"streamId\": \"1\", \"rtspUrl\": \"rtsp://your-camera-ip:554/stream1\"}"
```

3. **Access HLS stream:**
   - Direct: `http://localhost:5001/hls/1/playlist.m3u8`
   - Via Nginx CDN: `http://localhost:8080/hls/1/playlist.m3u8`

4. **Stop streaming:**

```bash
curl -X POST http://localhost:5001/api/stream/stop \
  -H "Content-Type: application/json" \
  -d "{\"streamId\": \"1\"}"
```

## Directory Structure

```
backend/
  ├── server.js           # Original API server
  ├── rtsp-server.js      # RTSP to HLS converter
  ├── package.json
  ├── .env
  └── hls/                # HLS output directory
      └── 1/              # Stream ID folder
          ├── playlist.m3u8
          ├── segment_000.ts
          ├── segment_001.ts
          └── ...
```

## Integration dengan Nginx

HLS files akan otomatis di-serve melalui nginx CDN di `http://localhost:8080/hls/{streamId}/playlist.m3u8`

Pastikan nginx configuration sudah include:

```nginx
location ~ ^/hls/(\d+)/ {
    alias C:/Ayas/Internship/CCTV-Project/backend/hls/$1/;
    add_header Cache-Control "no-cache";
    add_header Access-Control-Allow-Origin "*";
}
```

## Troubleshooting

### FFmpeg not found

- Install FFmpeg dan tambahkan ke system PATH
- Restart terminal setelah install

### RTSP connection failed

- Check RTSP URL format: `rtsp://username:password@ip:port/path`
- Check firewall settings
- Try dengan `-rtsp_transport tcp` option

### HLS playback issues

- Check browser console untuk errors
- Verify HLS files di folder `backend/hls/{streamId}/`
- Test dengan VLC: File → Open Network Stream → masukkan HLS URL

### High CPU usage

- Reduce video quality dengan adjust FFmpeg parameters
- Use hardware encoding jika available (e.g., `-c:v h264_nvenc` untuk Nvidia GPU)

## Performance Tips

1. **Hardware Encoding:** Gunakan GPU jika available
2. **Preset:** Adjust `-preset` (ultrafast, superfast, veryfast, faster, fast, medium, slow, slower, veryslow)
3. **Resolution:** Downscale jika perlu: `-vf scale=1280:720`
4. **Bitrate:** Limit bitrate: `-b:v 2M`

## Security Notes

⚠️ **Untuk production:**

- Implement authentication untuk API endpoints
- Validate RTSP URLs
- Rate limiting untuk prevent abuse
- Secure nginx dengan proper CORS dan access controls
- Use HTTPS untuk serving HLS
