# CDN Caching Scenario - Nginx sebagai Proxy Cache

## 🎯 Skenario 2: Multi-Tier CDN Architecture

Setup ini menggunakan **nginx sebagai CDN proxy** yang cache dari backend origin server untuk **mengurangi bandwidth** dari server utama.

## 📊 Arsitektur

```
┌─────────────┐      RTMP      ┌──────────────────┐      HTTP       ┌─────────────────┐
│ OBS Studio  │  ──────────>   │  Backend (5000)  │  ───────────>   │  Nginx (8080)   │
│             │                 │  - Node.js       │                 │  - Proxy Cache  │
└─────────────┘                 │  - FFmpeg        │                 │  - CDN Layer    │
                                │  - HLS Files     │                 └─────────────────┘
                                └──────────────────┘                          │
                                                                               │
                                                                               v
                                                                     ┌─────────────────┐
                                                                     │   End Users     │
                                                                     │   (Browsers)    │
                                                                     └─────────────────┘
```

## 🔄 Flow Data

1. **OBS streams** → RTMP (port 1935) → Backend
2. **FFmpeg** → Transcodes RTMP to HLS → Save to disk (`backend/hls/live/{streamId}/`)
3. **Backend** → Serve HLS via HTTP (`/origin/live/{streamId}/index.m3u8`)
4. **Nginx** → Proxy dari backend → **Cache response** → Serve ke users
5. **Users** → Request ke nginx (8080) → Get from cache (HIT) atau backend (MISS)

## 💾 Cache Strategy

### Playlist (.m3u8)

- **Cache Duration**: 5 detik
- **Reason**: Playlist sering update (ada segment baru setiap beberapa detik)
- **Cache Key**: `$scheme$request_method$host$request_uri`

### Segments (.ts)

- **Cache Duration**: 24 jam
- **Reason**: Segment immutable (tidak berubah setelah dibuat)
- **Cache Key**: `$scheme$request_method$host$request_uri`

## 📁 File Locations

### Backend Origin Server

```
backend/
├── hls/
│   └── live/
│       └── 1/                    # Stream ID dari OBS
│           ├── index.m3u8        # Master playlist
│           ├── index0.ts         # Segment 0
│           ├── index1.ts         # Segment 1
│           └── index2.ts         # ...
```

### Nginx Cache

```
C:/nginx/cache/hls/
├── 1/
│   └── 2/
│       ├── abc123...             # Cached playlist
│       ├── def456...             # Cached segment 1
│       └── ghi789...             # Cached segment 2
```

## 🌐 URLs

### Backend Origin (Port 5000)

- **Playlist**: `http://localhost:5000/origin/live/1/index.m3u8`
- **Segment**: `http://localhost:5000/origin/live/1/index0.ts`

### Nginx CDN (Port 8080) - **User Access Point**

- **Playlist**: `http://localhost:8080/live/1/index.m3u8`
- **Segment**: `http://localhost:8080/live/1/index0.ts`

## 📈 Bandwidth Optimization

### Pertama kali (Cache MISS)

```
User Request → Nginx → Backend (Fetch from disk) → Nginx (Cache) → User
```

**Backend Bandwidth**: PENUH (serve file lengkap)

### Request berikutnya dalam cache period (Cache HIT)

```
User Request → Nginx Cache → User
```

**Backend Bandwidth**: 0 bytes (tidak ada request ke backend!)

### Contoh Kalkulasi

- **Segment size**: 500 KB
- **10 concurrent users** request segment yang sama
- **Tanpa cache**: 500 KB × 10 = 5 MB bandwidth dari backend
- **Dengan cache**: 500 KB × 1 (pertama kali) = 500 KB bandwidth dari backend
- **Saving**: 4.5 MB (90% reduction!)

## 🔍 Monitoring Cache Status

### Headers yang ditambahkan Nginx

```
X-Cache-Status: HIT          # File dari cache
X-Cache-Status: MISS         # File dari backend (lalu di-cache)
X-Cache-Status: BYPASS       # Cache di-bypass
X-Proxy-Cache: HLS-Playlist  # Tipe cache
```

### Check di Browser DevTools

```
Network Tab → Click request → Response Headers
X-Cache-Status: HIT  ← Good! Served from cache
```

## ⚙️ Configuration Files

### Backend: `server.js`

```javascript
// Serve HLS files via HTTP for CDN proxy
app.get("/origin/live/:streamId/index.m3u8", (req, res) => {
  // Serve from disk: backend/hls/live/{streamId}/index.m3u8
});

app.get("/origin/live/:streamId/:filename", (req, res) => {
  // Serve .ts files from disk
});
```

### Nginx: `nginx.conf`

```nginx
# Cache configuration
proxy_cache_path C:/nginx/cache/hls
                 levels=1:2
                 keys_zone=hls_cache:10m
                 max_size=1g
                 inactive=24h;

# Proxy to backend with caching
location ~ ^/live/([^/]+)/index\.m3u8$ {
    proxy_pass http://localhost:5000/origin/live/$1/index.m3u8;
    proxy_cache hls_cache;
    proxy_cache_valid 200 5s;  # Cache 5 seconds
}

location ~ ^/live/([^/]+)/(.+\.ts)$ {
    proxy_pass http://localhost:5000/origin/live/$1/$2;
    proxy_cache hls_cache;
    proxy_cache_valid 200 24h;  # Cache 24 hours
}
```

## 🚀 Testing

### 1. Start Backend

```bash
cd backend
npm run dev:all
```

### 2. Start Nginx

```bash
cd C:\nginx
nginx
```

### 3. Start OBS Streaming

- **Server**: `rtmp://localhost:1935/live`
- **Stream Key**: `1`

### 4. Test Direct Backend Access

```bash
curl -I http://localhost:5000/origin/live/1/index.m3u8
# Should return 200 OK with Content-Type: application/vnd.apple.mpegurl
```

### 5. Test Nginx Proxy (First Request - MISS)

```bash
curl -I http://localhost:8080/live/1/index.m3u8
# Should have: X-Cache-Status: MISS
```

### 6. Test Nginx Proxy (Second Request - HIT)

```bash
curl -I http://localhost:8080/live/1/index.m3u8
# Should have: X-Cache-Status: HIT  ← Served from cache!
```

### 7. Open in Browser

```
http://localhost:8080/live/1/index.m3u8
```

## 📊 Performance Metrics

### Without Cache (Scenario 1)

- **Backend serves**: Every request
- **Disk I/O**: High (every user request reads from disk)
- **Backend load**: High
- **Scalability**: Limited by backend performance

### With Cache (Scenario 2)

- **Backend serves**: First request only
- **Disk I/O**: Low (nginx serves from memory/disk cache)
- **Backend load**: Low (most requests hit cache)
- **Scalability**: High (nginx can handle thousands of concurrent users)

## 🛠️ Cache Management

### View Cache Stats

```bash
# Check cache directory size
du -sh C:\nginx\cache\hls
```

### Clear Cache

```bash
# Stop nginx
nginx -s stop

# Delete cache
rm -rf C:\nginx\cache\hls\*

# Start nginx
nginx
```

### Cache Configuration Parameters

```nginx
proxy_cache_path C:/nginx/cache/hls
    levels=1:2              # Directory structure (2-level)
    keys_zone=hls_cache:10m # 10MB for cache keys
    max_size=1g             # Max 1GB cache
    inactive=24h            # Remove if not accessed for 24h
    use_temp_path=off;      # Write directly to cache
```

## 🎯 Kesimpulan

**Skenario 2 (CDN Proxy)** lebih optimal untuk:

- ✅ **Multi-user**: Banyak user nonton stream yang sama
- ✅ **Bandwidth saving**: Cache mengurangi request ke backend
- ✅ **Scalability**: Nginx handle beban, backend fokus ke encoding
- ✅ **Production ready**: Mirip dengan CDN seperti CloudFlare/Akamai

**Cara kerja**:

1. User pertama: nginx fetch dari backend → cache → serve
2. User kedua dst: nginx serve langsung dari cache (backend tidak di-hit!)
3. Playlist di-refresh setiap 5 detik untuk dapat segment terbaru
4. Segment di-cache 24 jam karena tidak berubah

**Bandwidth reduction**: 80-95% tergantung jumlah concurrent users! 🚀
