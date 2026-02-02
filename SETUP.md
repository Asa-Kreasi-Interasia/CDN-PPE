# 🚀 Setup Guide - CCTV Streaming dengan Nginx CDN

Panduan lengkap setup sistem CCTV streaming menggunakan Nginx sebagai CDN.

## 📋 Prerequisites

- Node.js v14+
- Nginx (untuk Windows)
- Browser modern (Chrome, Firefox, Safari)

## 🏗️ Arsitektur Sistem

```
Client (Browser)
    ↓
Nginx CDN (Port 8080) - Caching Layer
    ↓
Backend Node.js (Port 5000) - Proxy Layer
    ↓
Backend Eksternal - HLS Stream Provider
```

**Keuntungan:**

- ✅ Nginx melakukan caching agresif untuk playlist & segments
- ✅ Hemat bandwidth backend eksternal hingga 90%
- ✅ Multiple client hanya hit backend 1x (karena cache)
- ✅ Scalable & production-ready

## 📥 Instalasi

### 1. Install Nginx

**Windows:**

```powershell
# Download dari nginx.org
# Extract ke C:\nginx

# Atau gunakan Chocolatey:
choco install nginx
```

**Verifikasi instalasi:**

```powershell
cd C:\nginx
nginx -v
```

### 2. Setup Backend

```powershell
cd backend
npm install
copy .env.example .env
```

Edit `.env`:

```env
PORT=5000
NGINX_PORT=8080
EXTERNAL_BACKEND_URL=http://backend-eksternal.com/api
```

Edit `server.js` - Update `cctvList` dengan URL HLS yang valid:

```javascript
const cctvList = [
  {
    id: 1,
    name: "CCTV Pintu Masuk",
    location: "Lantai 1",
    hlsUrl: "https://example.com/stream/camera1.m3u8", // URL HLS asli
  },
  // ... tambahkan CCTV lainnya
];
```

### 3. Setup Nginx

**Buat folder cache:**

```powershell
mkdir C:\nginx\cache\hls
```

**Copy konfigurasi:**

```powershell
# Copy nginx.conf ke folder Nginx
copy nginx\nginx.conf C:\nginx\conf\nginx.conf
```

**Test konfigurasi:**

```powershell
cd C:\nginx
nginx -t
```

### 4. Setup Frontend

Tidak ada instalasi khusus. Frontend adalah static HTML/CSS/JS.

## ▶️ Menjalankan Aplikasi

### Langkah 1: Start Backend

```powershell
cd backend
npm run dev
```

Output:

```
🚀 Server berjalan di http://localhost:5000
📹 API CCTV: http://localhost:5000/api/cctv
🌐 Nginx CDN seharusnya berjalan di http://localhost:8080
```

### Langkah 2: Start Nginx

```powershell
cd C:\nginx
start nginx
```

Verifikasi Nginx:

```powershell
curl http://localhost:8080/nginx-health
```

### Langkah 3: Buka Frontend

**Opsi 1: Live Server (VS Code)**

- Buka `frontend/index.html`
- Klik kanan → Open with Live Server

**Opsi 2: HTTP Server**

```powershell
cd frontend
python -m http.server 3000
```

Akses: http://localhost:3000

## 🧪 Testing

### 1. Test Backend API

```powershell
# List semua CCTV
curl http://localhost:5000/api/cctv

# Detail CCTV
curl http://localhost:5000/api/cctv/1

# Stream URL
curl http://localhost:5000/api/stream/1
```

### 2. Test Nginx CDN

```powershell
# Test playlist (harus dapat response dari cache setelah request pertama)
curl -I http://localhost:8080/hls/1/playlist.m3u8

# Cek header X-Cache-Status:
# - MISS: Pertama kali, belum di-cache
# - HIT: Sudah di-cache, tidak hit backend
```

### 3. Test Cache Working

Request pertama:

```powershell
curl -I http://localhost:8080/hls/1/playlist.m3u8
# X-Cache-Status: MISS
```

Request kedua (dalam 5 detik):

```powershell
curl -I http://localhost:8080/hls/1/playlist.m3u8
# X-Cache-Status: HIT  ✅ Cache bekerja!
```

### 4. Test Frontend

1. Buka browser: http://localhost:3000
2. Klik salah satu CCTV dari daftar
3. Video stream harus autoplay
4. Buka DevTools → Network → filter `.m3u8` atau `.ts`
5. Lihat request mengarah ke Nginx (port 8080)

## 📊 Monitoring

### Monitor Nginx Logs

**Access Log:**

```powershell
Get-Content C:\nginx\logs\access.log -Wait -Tail 50
```

**Error Log:**

```powershell
Get-Content C:\nginx\logs\error.log -Wait -Tail 50
```

### Monitor Cache Size

```powershell
# Lihat ukuran folder cache
Get-ChildItem C:\nginx\cache\hls -Recurse | Measure-Object -Property Length -Sum

# Atau
du -sh C:/nginx/cache/hls  # Jika punya du (Git Bash)
```

### Monitor Backend

```powershell
# Health check
curl http://localhost:5000/health
```

## 🔧 Common Issues

### Issue 1: Nginx gagal start - Port already in use

```powershell
# Cek port 8080
netstat -ano | findstr :8080

# Solusi: Ganti port di nginx.conf
listen 8081;  # Ganti dari 8080
```

Jangan lupa update `.env`:

```env
NGINX_PORT=8081
```

### Issue 2: Stream tidak muncul - CORS Error

Cek di browser console. Jika ada CORS error:

**Backend** - Pastikan CORS enabled:

```javascript
app.use(cors());
```

**Nginx** - Pastikan CORS headers ada:

```nginx
add_header Access-Control-Allow-Origin * always;
```

### Issue 3: Cache tidak bekerja

Clear cache & reload:

```powershell
Remove-Item -Recurse -Force C:\nginx\cache\hls\*
nginx -s reload
```

### Issue 4: Video error - Invalid HLS URL

1. Pastikan `hlsUrl` di `cctvList` valid
2. Test URL manual:
   ```powershell
   curl https://url-hls-anda.com/playlist.m3u8
   ```
3. Pastikan format `.m3u8`

## 🛑 Stop Aplikasi

### Stop Backend

```powershell
# Ctrl+C di terminal backend
```

### Stop Nginx

```powershell
cd C:\nginx
nginx -s stop
```

### Stop Frontend (jika pakai http-server)

```powershell
# Ctrl+C di terminal frontend
```

## 📈 Performance Benchmarks

**Scenario: 10 concurrent users menonton CCTV yang sama**

**Tanpa Nginx CDN:**

- Request ke backend eksternal: 10 user × 100 segments = 1000 requests
- Bandwidth: 10 user × 200MB = 2GB
- Latency: Tergantung bandwidth backend eksternal

**Dengan Nginx CDN:**

- Request ke backend eksternal: ~10-20 requests (cache hit ~95%)
- Bandwidth: ~200MB (90% saving!)
- Latency: <10ms (served from cache)

## 🔐 Production Checklist

Sebelum deploy ke production:

- [ ] Ganti `EXTERNAL_BACKEND_URL` dengan URL production
- [ ] Setup HTTPS/SSL di Nginx
- [ ] Implement authentication/authorization
- [ ] Setup rate limiting
- [ ] Monitor & alerting (Prometheus, Grafana)
- [ ] Backup & disaster recovery
- [ ] CDN geographic distribution (CloudFlare, AWS CloudFront)
- [ ] Load balancer untuk backend
- [ ] Database untuk `cctvList` (PostgreSQL, MongoDB)

## 📚 Dokumentasi Lengkap

- [Backend README](backend/README.md) - API documentation
- [Nginx README](nginx/README.md) - Nginx configuration guide
- [Frontend README](frontend/README.md) - Frontend guide

## 🆘 Support

Jika ada masalah:

1. Cek logs (Nginx & Backend)
2. Verifikasi setiap service berjalan
3. Test setiap layer secara terpisah (Backend → Nginx → Frontend)
