# CCTV Live Streaming Project with Nginx CDN

Sistem live streaming CCTV menggunakan HTTP Live Streaming (HLS) dengan **Nginx sebagai CDN** untuk caching, backend Node.js/Express sebagai proxy, dan frontend vanilla JavaScript.

## 🏗️ Arsitektur

```
┌──────────────┐
│   Client     │
│  (Browser)   │
└──────┬───────┘
       │
       ▼
┌──────────────────────┐
│   Nginx CDN          │  ◄─── 🔥 CACHING LAYER
│   Port: 8080         │       • Cache playlist (5s)
│   • HLS Caching      │       • Cache segments (24h)
│   • Load Balancing   │       • 90% bandwidth saving
└──────┬───────────────┘
       │
       ▼
┌──────────────────────┐
│  Backend Node.js     │  ◄─── PROXY LAYER
│  Port: 5000          │       • URL rewriting
│  • Express API       │       • Fetch from external
│  • HLS Proxy         │       • CORS handling
└──────┬───────────────┘
       │
       ▼
┌──────────────────────┐
│ Backend Eksternal    │  ◄─── HLS PROVIDER
│ • HLS Stream Source  │       • Original stream
└──────────────────────┘
```

## 📁 Struktur Folder

```
CCTV-Project/
├── backend/              # Backend API Server (Node.js/Express)
│   ├── server.js        # Main server - Proxy HLS stream
│   ├── package.json     # Dependencies
│   ├── .env.example     # Environment variables template
│   ├── .gitignore
│   └── README.md
│
├── nginx/               # Nginx CDN Configuration
│   ├── nginx.conf      # Nginx config dengan HLS caching
│   ├── .gitignore
│   └── README.md       # Nginx setup guide
│
├── frontend/            # Frontend Web App
│   ├── index.html       # Main HTML file
│   ├── css/
│   │   └── style.css    # Styling
│   ├── js/
│   │   └── app.js       # Application logic + HLS.js
│   └── README.md
│
├── README.md            # Project overview (file ini)
└── SETUP.md            # 📖 Panduan setup lengkap
```

## 🚀 Quick Start

### Backend Setup

1. Masuk ke folder backend:

```bash
cd backend
```

2. Install dependencies:

```bash
npm install
```

3. Buat file `.env`:

```bash
copy .env.example .env
```

4. Edit `.env` dan sesuaikan konfigurasi:

```
PORT=5000
EXTERNAL_BACKEND_URL=http://backend-eksternal.com/api
```

5. Jalankan server:

```bash
npm run dev
```

Backend akan berjalan di `http://localhost:5000`

### Frontend Setup

1. Buka folder frontend dan jalankan file `index.html` menggunakan:
   - Live Server di VS Code, atau
   - HTTP server sederhana:

   ```bash
   cd frontend
   python -m http.server 8000
   ```

2. Akses di browser: `http://localhost:8000`

## 📋 Fitur

### Backend

- ✅ RESTful API untuk manajemen CCTV
- ✅ Integrasi dengan backend eksternal untuk mendapatkan URL HLS
- ✅ Proxy stream (opsional)
- ✅ CORS support
- ✅ Error handling

### Frontend

- ✅ Daftar CCTV yang tersedia
- ✅ HLS video player dengan HLS.js
- ✅ Responsive design
- ✅ Status indicator (online/offline)
- ✅ Modern UI dengan gradient

## 🔧 Konfigurasi

### Menambah CCTV Baru

Edit file `backend/server.js` pada array `cctvList`:

```javascript
const cctvList = [
  {
    id: 1,
    name: "CCTV Pintu Masuk",
    location: "Lantai 1",
    hlsUrl: "http://example.com/stream/camera1/playlist.m3u8",
  },
  // Tambahkan CCTV baru di sini
];
```

### Menghubungkan dengan Backend Eksternal

1. Set `EXTERNAL_BACKEND_URL` di file `.env`
2. Backend akan mengambil URL HLS dari endpoint eksternal
3. Jika gagal, akan fallback ke `hlsUrl` yang ada di `cctvList`

## 📡 API Endpoints

| Method | Endpoint                 | Deskripsi                  |
| ------ | ------------------------ | -------------------------- |
| GET    | `/api/cctv`              | Mendapatkan semua CCTV     |
| GET    | `/api/cctv/:id`          | Mendapatkan detail CCTV    |
| GET    | `/api/stream/:id`        | Mendapatkan URL HLS stream |
| GET    | `/api/proxy/stream?url=` | Proxy HLS stream           |
| GET    | `/health`                | Health check               |

## 🧪 Testing & Monitoring

### Test Cache Status

```powershell
# Request pertama
curl -I http://localhost:8080/hls/1/playlist.m3u8
# X-Cache-Status: MISS

# Request kedua (dalam 5s)
curl -I http://localhost:8080/hls/1/playlist.m3u8
# X-Cache-Status: HIT ✅ Cache bekerja!
```

### Monitor Logs

```powershell
# Nginx access log
Get-Content C:\nginx\logs\access.log -Wait -Tail 50

# Backend logs
# Lihat di terminal tempat npm run dev
```

### Performance Metrics

**Tanpa Nginx CDN:**

```
10 users → 10x request ke backend eksternal
Bandwidth: 10 × 200MB = 2GB
```

**Dengan Nginx CDN:**

```
10 users → ~1x request ke backend eksternal (cache hit 90%)
Bandwidth: 200MB (90% saving! 🎉)
Latency: <10ms (from cache)
```

## 🌐 Browser Support

- ✅ Chrome/Edge (HLS.js)
- ✅ Firefox (HLS.js)
- ✅ Safari (Native HLS)
- ✅ Opera (HLS.js)

## 📝 Catatan

- Pastikan backend berjalan sebelum membuka frontend
- URL HLS harus dalam format `.m3u8`
- Untuk production, gunakan database untuk menyimpan data CCTV
- Pertimbangkan autentikasi untuk keamanan

## 🛠️ Technology Stack

**Backend:**

- Node.js
- Express.js
- Axios
- CORS

**Frontend:**

- HTML5
- CSS3
- Vanilla JavaScript
- HLS.js

## 📄 License

ISC
