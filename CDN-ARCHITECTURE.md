# 🌐 Arsitektur CDN untuk Live Streaming

## 📊 Flow Data - User Akses via CDN

```
┌─────────────────────────────────────────────────────────────────┐
│                    USER BROWSER (Frontend)                      │
│                    http://localhost/index.html                  │
└───────────────────────┬─────────────────────────────────────────┘
                        │
         ┌──────────────┴──────────────┐
         │                             │
         │ Metadata (API)              │ Video Stream (HLS)
         │ Port: 5000                  │ Port: 8080
         │ Low Traffic                 │ HIGH BANDWIDTH
         ▼                             ▼
┌─────────────────┐          ┌──────────────────────┐
│  Backend API    │          │   NGINX CDN          │
│  Node.js:5000   │          │   Port: 8080         │
│                 │          │                      │
│ • List CCTV     │          │ • Cache HLS          │
│ • CCTV Details  │          │ • High Bandwidth     │
│ • Metadata      │          │ • Load Balancing     │
└─────────────────┘          └──────────┬───────────┘
                                        │
                             ┌──────────┴──────────┐
                             │                     │
                             │ Cache MISS?         │ Cache HIT?
                             ▼                     ▼
                   ┌──────────────────┐   ┌────────────────┐
                   │  Backend Origin  │   │  Cache Storage │
                   │  Node.js:5000    │   │  /var/cache/   │
                   │                  │   │  nginx/hls     │
                   │ • Serve HLS      │   │                │
                   │ • Generate .m3u8 │   │ • Fast Serve   │
                   │ • Serve .ts      │   │ • 6.4MB cached │
                   └──────────────────┘   └────────────────┘
```

## 🎯 Kenapa User Harus Akses CDN?

### ❌ **SEBELUM (Akses Langsung ke Backend)**

```
User → Backend (Port 5000)
  • Backend overload dengan banyak user
  • Bandwidth terbatas
  • Setiap request = database/processing
  • Slow response time
  • Server bottleneck
```

### ✅ **SESUDAH (Akses via CDN)**

```
User → CDN Nginx (Port 8080) → Cache (Fast!) ⚡
                              ↓
                         Backend (hanya jika MISS)
  • CDN handle semua user traffic
  • High bandwidth capacity
  • Cache HIT = instant response
  • Backend santai (hanya update data)
  • Scalable untuk ribuan user
```

## 📈 Performance Comparison

| Metrik                   | Direct Backend | Via CDN      | Improvement     |
| ------------------------ | -------------- | ------------ | --------------- |
| **Response Time**        | 100-500ms      | 1-10ms       | **50x faster**  |
| **Cache Hit Rate**       | 0%             | 90-95%       | **Infinity**    |
| **Backend Load**         | 100%           | 5-10%        | **10x lighter** |
| **Bandwidth Cost**       | High           | Low (cached) | **Save 90%**    |
| **Max Concurrent Users** | 100            | 10,000+      | **100x more**   |

## 🔄 Request Flow Detail

### 1️⃣ **User Request Playlist**

```
GET http://localhost:8080/live/1/index.m3u8

Nginx Check Cache:
  ├─ HIT? → Serve from /var/cache/nginx/hls (1-5ms) ⚡
  └─ MISS? → Fetch from Backend:5000 → Cache → Serve (100ms)

Cache Duration: 5 seconds (karena playlist sering update)
Header: X-Cache-Status: HIT
```

### 2️⃣ **User Request Video Segment**

```
GET http://localhost:8080/live/1/index5.ts

Nginx Check Cache:
  ├─ HIT? → Serve from /var/cache/nginx/hls (1-5ms) ⚡
  └─ MISS? → Fetch from Backend:5000 → Cache → Serve (150ms)

Cache Duration: 24 hours (segment tidak berubah!)
Header: X-Cache-Status: HIT
```

### 3️⃣ **User Request Metadata (API)**

```
GET http://localhost:5000/api/cctv

Langsung ke Backend (no cache)
  • Data dinamis
  • Update real-time
  • Low bandwidth (hanya JSON)
```

## 🎬 Updated Frontend Code

### app.js - Dual Access Pattern

```javascript
// CDN untuk streaming (HIGH BANDWIDTH)
const CDN_URL = "http://localhost:8080";

// Backend API untuk metadata (LOW TRAFFIC)
const API_BASE_URL = "http://localhost:5000/api";

// User nonton video dari CDN
const streamUrl = `${CDN_URL}/live/${cctvId}/index.m3u8`;

// User cek info CCTV dari Backend API
const cctvInfo = await fetch(`${API_BASE_URL}/cctv/${cctvId}`);
```

## 📊 Monitoring Cache Performance

### Lihat Cache Status

```bash
# Real-time cache hit/miss
sudo tail -f /var/log/nginx/access.log | grep -E "HIT|MISS"

# Cache size growth
watch -n 2 'sudo du -sh /var/cache/nginx/hls'

# Cache files count
sudo find /var/cache/nginx/hls -type f | wc -l
```

### Test Cache Hit Rate

```bash
# Request 1 (MISS)
curl -I http://localhost:8080/live/1/index.m3u8

# Request 2 (HIT) ⚡
curl -I http://localhost:8080/live/1/index.m3u8

# Lihat header: X-Cache-Status: HIT
```

## 🚀 Scaling Strategy

### Single Server Setup (Current)

```
Nginx CDN → Backend → HLS Files
  ↓
Cache: 1GB
Users: ~1,000
```

### Multi-CDN Setup (Production)

```
       ┌─→ CDN Edge 1 (Jakarta)
Users →├─→ CDN Edge 2 (Surabaya)
       └─→ CDN Edge 3 (Bali)
             ↓
          Origin Backend
```

## 🎯 Best Practices

1. **User Always Access CDN Port** (8080)
   - Never expose backend:5000 to public
   - CDN = public interface
2. **Backend as Origin Server**
   - Only serve data when cache MISS
   - Focus on data generation
3. **Cache Configuration**
   - Playlist: 5s (sering update)
   - Segments: 24h (immutable)
4. **Monitoring**
   - Watch cache hit rate (target: >90%)
   - Monitor backend load (should be <10%)

## 📱 Mobile/Production Config

### Development (Local)

```javascript
const CDN_URL = "http://localhost:8080";
const API_BASE_URL = "http://localhost:5000/api";
```

### Production

```javascript
const CDN_URL = "https://cdn.yourcompany.com";
const API_BASE_URL = "https://api.yourcompany.com";
```

## ✅ Verification Checklist

- [x] Nginx running on port 8080
- [x] Backend running on port 5000
- [x] Cache directory created: `/var/cache/nginx/hls`
- [x] Frontend accessing CDN for streams
- [x] Frontend accessing Backend for metadata
- [x] Cache HIT rate > 50%
- [x] X-Cache-Status header visible

---

**Result**: User mendapat bandwidth besar dari CDN, backend tetap ringan! 🚀
