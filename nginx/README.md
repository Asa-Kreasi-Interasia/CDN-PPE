# Nginx CDN Setup untuk CCTV Streaming

Dokumentasi lengkap setup Nginx sebagai CDN untuk caching HLS stream.

## 📥 Install Nginx (Windows)

### Cara 1: Download Manual

1. Download Nginx untuk Windows dari: http://nginx.org/en/download.html
2. Extract ke `C:\nginx`
3. Copy file `nginx.conf` ke `C:\nginx\conf\nginx.conf`

### Cara 2: Menggunakan Chocolatey

```powershell
choco install nginx
```

## ⚙️ Konfigurasi

### 1. Setup Folder Cache

Buat folder cache untuk Nginx:

```powershell
mkdir C:\nginx\cache\hls
```

### 2. Copy Konfigurasi

Copy file `nginx.conf` dari folder ini ke:

```
C:\nginx\conf\nginx.conf
```

Atau sesuaikan path di `nginx.conf` jika install di lokasi berbeda:

```nginx
proxy_cache_path C:/nginx/cache/hls
                 levels=1:2
                 keys_zone=hls_cache:10m
                 max_size=1g
                 inactive=24h
                 use_temp_path=off;
```

### 3. Edit File (Opsional)

Sesuaikan port jika diperlukan:

- Nginx port: `8080` (default)
- Backend Node.js: `localhost:5000`

## 🚀 Menjalankan Nginx

### Start Nginx

```powershell
cd C:\nginx
start nginx
```

### Stop Nginx

```powershell
cd C:\nginx
nginx -s stop
```

### Reload Configuration (tanpa downtime)

```powershell
cd C:\nginx
nginx -s reload
```

### Restart Nginx

```powershell
cd C:\nginx
nginx -s stop
start nginx
```

### Test Konfigurasi

```powershell
cd C:\nginx
nginx -t
```

## 🔍 Monitoring & Testing

### 1. Cek Nginx Berjalan

```powershell
# Health check
curl http://localhost:8080/nginx-health

# Cek proses
tasklist | findstr nginx
```

### 2. Test Cache Status

Setiap response Nginx memiliki header `X-Cache-Status`:

- `MISS` - Request pertama, belum ada di cache
- `HIT` - Request di-serve dari cache
- `EXPIRED` - Cache expired, re-fetch dari backend
- `BYPASS` - Cache di-bypass

Test dengan curl:

```powershell
curl -I http://localhost:8080/hls/1/playlist.m3u8
```

### 3. Monitor Logs

**Access Log:**

```
C:\nginx\logs\access.log
```

**Error Log:**

```
C:\nginx\logs\error.log
```

Lihat log real-time (PowerShell):

```powershell
Get-Content C:\nginx\logs\access.log -Wait -Tail 50
```

## 📊 Cache Strategy

### Playlist (.m3u8)

- **Cache Duration:** 5 detik
- **Alasan:** Playlist berubah setiap beberapa detik (live stream)
- **Impact:** Tetap responsif terhadap perubahan stream

### Segments (.ts)

- **Cache Duration:** 24 jam
- **Alasan:** Segment tidak berubah setelah dibuat
- **Impact:** Hemat bandwidth signifikan

### Contoh Perhitungan:

```
Tanpa Nginx CDN:
- 10 user nonton CCTV yang sama
- Setiap segment 2MB
- Backend eksternal: 10 x 2MB = 20MB per segment

Dengan Nginx CDN:
- 10 user nonton CCTV yang sama
- Segment di-cache
- Backend eksternal: 1 x 2MB = 2MB per segment (90% saving!)
```

## 🔧 Troubleshooting

### Nginx tidak bisa start

**Error: Port 8080 sudah digunakan**

```powershell
# Cek port yang digunakan
netstat -ano | findstr :8080

# Ganti port di nginx.conf
listen 8081;  # Ganti dari 8080 ke 8081
```

**Error: Permission denied**

```powershell
# Jalankan PowerShell sebagai Administrator
```

### Cache tidak bekerja

**Clear cache manual:**

```powershell
Remove-Item -Recurse -Force C:\nginx\cache\hls\*
nginx -s reload
```

**Cek cache status:**

```powershell
curl -I http://localhost:8080/hls/1/playlist.m3u8
# Lihat header: X-Cache-Status
```

### Backend tidak bisa diakses

**Cek backend Node.js running:**

```powershell
curl http://localhost:5000/health
```

**Cek upstream di nginx.conf:**

```nginx
upstream backend_nodejs {
    server localhost:5000;  # Pastikan port sama dengan backend
}
```

## 📈 Performance Tips

### 1. Increase Cache Size (untuk production)

```nginx
proxy_cache_path C:/nginx/cache/hls
                 max_size=10g    # 1g → 10g
```

### 2. Worker Processes

```nginx
worker_processes 4;  # Sesuaikan dengan jumlah CPU core
```

### 3. Worker Connections

```nginx
events {
    worker_connections 2048;  # 1024 → 2048
}
```

## 🌐 Arsitektur

```
┌─────────┐      ┌──────────────┐      ┌─────────────┐      ┌──────────────────┐
│ Client  │ ───> │ Nginx CDN    │ ───> │ Backend     │ ───> │ Backend Eksternal│
│ Browser │      │ (Port 8080)  │      │ Node.js     │      │ (HLS Provider)   │
└─────────┘      │              │      │ (Port 5000) │      └──────────────────┘
                 │ ┌──────────┐ │      └─────────────┘
                 │ │  CACHE   │ │
                 │ │ Playlist │ │      ▲
                 │ │ Segments │ │      │
                 │ └──────────┘ │      │ Hanya request jika:
                 └──────────────┘      │ - Cache MISS
                                       │ - Cache EXPIRED
```

## 🔐 Security (Untuk Production)

### 1. Batasi Access berdasarkan IP

```nginx
location /admin {
    allow 192.168.1.0/24;
    deny all;
}
```

### 2. Rate Limiting

```nginx
limit_req_zone $binary_remote_addr zone=streaming:10m rate=10r/s;

location /hls/ {
    limit_req zone=streaming burst=20;
}
```

### 3. HTTPS (SSL)

```nginx
server {
    listen 443 ssl;
    ssl_certificate     cert.pem;
    ssl_certificate_key cert.key;
}
```

## 📚 Referensi

- Nginx Documentation: https://nginx.org/en/docs/
- HLS Caching Best Practices: https://docs.nginx.com/nginx/admin-guide/content-cache/
- Nginx for Windows: http://nginx.org/en/docs/windows.html
