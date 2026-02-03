# 🚀 Cara Menjalankan RTSP to HLS Streaming

## Prerequisites

### 1. Install FFmpeg (WAJIB!)

FFmpeg diperlukan untuk convert RTSP ke HLS.

**Download FFmpeg:**

1. Download: https://www.gyan.dev/ffmpeg/builds/ (Windows)
2. Download versi `ffmpeg-release-essentials.zip`
3. Extract ke `C:\ffmpeg`
4. Tambahkan `C:\ffmpeg\bin` ke System PATH

**Verify Installation:**

```powershell
ffmpeg -version
```

Jika muncul versi FFmpeg, berarti sudah terinstall dengan benar.

### 2. Install Dependencies

```bash
cd backend
npm install
```

## Menjalankan Server

### Option 1: Run RTSP Server Saja

```bash
cd backend
npm run dev:rtsp
```

Server akan berjalan di `http://localhost:5001`

### Option 2: Run Semua Server (API + RTSP)

```bash
cd backend
npm run dev:all
```

Ini akan menjalankan:

- API Server: `http://localhost:5000`
- RTSP Server: `http://localhost:5001`

### Option 3: Production Mode

```bash
cd backend
npm run start:rtsp
```

## Testing

### 1. Buka Test Page

Buka file: `test-rtsp-streaming.html` di browser

Atau akses: `file:///C:/Ayas/Internship/CCTV-Project/test-rtsp-streaming.html`

### 2. Start Stream

**Di Test Page:**

- Stream ID: `1`
- RTSP URL: `rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mp4`
- Click "Start Stream"

**Via cURL/PowerShell:**

```powershell
curl -X POST http://localhost:5001/api/stream/start `
  -H "Content-Type: application/json" `
  -d '{\"streamId\": \"1\", \"rtspUrl\": \"rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mp4\"}'
```

### 3. Check Stream

Setelah ~3-5 detik, HLS stream akan tersedia di:

- Direct: `http://localhost:5001/hls/1/playlist.m3u8`
- Via Nginx: `http://localhost:8080/live/1/playlist.m3u8`

### 4. Stop Stream

```powershell
curl -X POST http://localhost:5001/api/stream/stop `
  -H "Content-Type: application/json" `
  -d '{\"streamId\": \"1\"}'
```

## Testing dengan RTSP CCTV Real

### Format RTSP URL untuk CCTV

```
rtsp://username:password@ip_address:port/path
```

**Contoh:**

```
rtsp://admin:admin123@192.168.1.100:554/stream1
```

**Common RTSP Ports:**

- Hikvision: `554` (path: `/Streaming/Channels/101`)
- Dahua: `554` (path: `/cam/realmonitor?channel=1&subtype=0`)
- Default RTSP: `554`

### Cara Test dengan CCTV Real

1. **Cari RTSP URL CCTV:**
   - Check dokumentasi CCTV
   - Gunakan tool seperti ONVIF Device Manager
   - Common format: `rtsp://admin:password@192.168.1.100:554/stream1`

2. **Start Stream:**

```powershell
curl -X POST http://localhost:5001/api/stream/start `
  -H "Content-Type: application/json" `
  -d '{\"streamId\": \"1\", \"rtspUrl\": \"rtsp://admin:password@192.168.1.100:554/stream1\"}'
```

3. **Play Stream:**
   - Buka `test-rtsp-streaming.html`
   - Atau akses: `http://localhost:8080/live/1/playlist.m3u8`

## API Endpoints

### 1. Start Stream

```http
POST http://localhost:5001/api/stream/start
Content-Type: application/json

{
  "streamId": "1",
  "rtspUrl": "rtsp://..."
}
```

### 2. Stop Stream

```http
POST http://localhost:5001/api/stream/stop
Content-Type: application/json

{
  "streamId": "1"
}
```

### 3. List Streams

```http
GET http://localhost:5001/api/stream/list
```

### 4. Get Stream Status

```http
GET http://localhost:5001/api/stream/1
```

### 5. Health Check

```http
GET http://localhost:5001/health
```

## Nginx Configuration

### Pastikan Nginx sudah Running

```powershell
cd C:\nginx
.\nginx.exe
```

**Check Nginx:**

```powershell
curl http://localhost:8080/nginx-health
```

### Reload Nginx (Jika Update Config)

```powershell
cd C:\nginx
.\nginx.exe -s reload
```

## Troubleshooting

### FFmpeg Not Found

```
Error: spawn ffmpeg ENOENT
```

**Solution:**

1. Install FFmpeg (lihat Prerequisites)
2. Tambahkan ke PATH
3. Restart terminal
4. Verify: `ffmpeg -version`

### RTSP Connection Failed

```
[rtsp @ ...] Connection refused
```

**Solution:**

1. Check RTSP URL format
2. Check IP/port CCTV
3. Check username/password
4. Check firewall
5. Try dengan VLC: Media → Open Network Stream

### HLS Files Not Generated

```
Error: ENOENT: no such file or directory
```

**Solution:**

1. Check folder `backend/hls/` exists
2. Check permissions
3. Check FFmpeg logs di console

### Video Not Playing

**Solution:**

1. Wait 3-5 seconds setelah start stream
2. Check browser console untuk errors
3. Check HLS URL di browser: `http://localhost:8080/live/1/playlist.m3u8`
4. Test dengan VLC player

### High CPU Usage

**Solution:**
Adjust FFmpeg preset di `rtsp-server.js`:

```javascript
"-preset", "ultrafast",  // Ganti dari "veryfast"
```

## Performance Optimization

### 1. Reduce Latency

Edit FFmpeg args di `rtsp-server.js`:

```javascript
"-hls_time", "1",        // Segment 1 detik
"-hls_list_size", "3",   // Keep 3 segments only
```

### 2. Reduce Quality (Lower Bandwidth)

```javascript
"-vf", "scale=1280:720", // Downscale to 720p
"-b:v", "2M",            // Bitrate 2Mbps
```

### 3. Hardware Encoding (Nvidia GPU)

```javascript
"-c:v", "h264_nvenc",    // Ganti dari "libx264"
"-preset", "p4",         // Nvidia preset
```

## Multiple Streams

Bisa run multiple streams dengan ID berbeda:

```powershell
# Start Stream 1 (CCTV Pintu Masuk)
curl -X POST http://localhost:5001/api/stream/start `
  -H "Content-Type: application/json" `
  -d '{\"streamId\": \"1\", \"rtspUrl\": \"rtsp://192.168.1.100:554/stream1\"}'

# Start Stream 2 (CCTV Parkiran)
curl -X POST http://localhost:5001/api/stream/start `
  -H "Content-Type: application/json" `
  -d '{\"streamId\": \"2\", \"rtspUrl\": \"rtsp://192.168.1.101:554/stream1\"}'
```

Access via:

- Stream 1: `http://localhost:8080/live/1/playlist.m3u8`
- Stream 2: `http://localhost:8080/live/2/playlist.m3u8`

## Monitoring

### Check Active Streams

```powershell
curl http://localhost:5001/api/stream/list
```

### Check Server Logs

Lihat console/terminal tempat server running untuk FFmpeg logs.

### Check HLS Files

```powershell
dir C:\Ayas\Internship\CCTV-Project\backend\hls\1
```

Should see:

- `playlist.m3u8`
- `segment_000.ts`
- `segment_001.ts`
- etc.

## Production Deployment

### 1. Use PM2 untuk Auto-Restart

```bash
npm install -g pm2
pm2 start backend/rtsp-server.js --name rtsp-server
pm2 save
pm2 startup
```

### 2. Enable HTTPS

Update nginx untuk SSL:

```nginx
listen 443 ssl;
ssl_certificate /path/to/cert.pem;
ssl_certificate_key /path/to/key.pem;
```

### 3. Add Authentication

Implement JWT/API key di RTSP server untuk security.

### 4. Cleanup Old Streams

FFmpeg sudah auto-delete old segments dengan flag:

```javascript
("-hls_flags", "delete_segments");
```

## Resources

- FFmpeg Documentation: https://ffmpeg.org/documentation.html
- HLS.js: https://github.com/video-dev/hls.js/
- RTSP Protocol: https://en.wikipedia.org/wiki/Real_Time_Streaming_Protocol
