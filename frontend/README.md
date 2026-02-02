# CCTV Streaming Frontend

Frontend untuk sistem live streaming CCTV menggunakan HLS.js

## Fitur

- Tampilan daftar CCTV yang tersedia
- Video player dengan HLS.js untuk streaming live
- Responsive design
- Status indikator (online/offline)
- Modern UI dengan gradient design

## Cara Menggunakan

1. Pastikan backend sudah berjalan di `http://localhost:5000`

2. Buka file `index.html` di browser, atau gunakan live server:
   - Klik kanan pada `index.html` → Open with Live Server (jika menggunakan VS Code)
   - Atau jalankan HTTP server sederhana:

     ```bash
     # Menggunakan Python
     python -m http.server 8000

     # Atau menggunakan Node.js http-server
     npx http-server -p 8000
     ```

3. Akses aplikasi di browser: `http://localhost:8000`

## Struktur File

```
frontend/
├── index.html          # Halaman utama
├── css/
│   └── style.css      # Styling aplikasi
└── js/
    └── app.js         # Logic aplikasi dan HLS player
```

## Konfigurasi

Edit `API_BASE_URL` di file `js/app.js` jika backend berjalan di URL yang berbeda:

```javascript
const API_BASE_URL = "http://localhost:5000/api";
```

## Dependencies

- **HLS.js** - Library untuk memutar HLS stream di browser
  - Loaded via CDN: `https://cdn.jsdelivr.net/npm/hls.js@latest`

## Browser Support

- Chrome/Edge: ✅ (via HLS.js)
- Firefox: ✅ (via HLS.js)
- Safari: ✅ (Native HLS support)
- Opera: ✅ (via HLS.js)

## Catatan

- Pastikan CORS diaktifkan di backend
- Untuk production, build static files dan deploy ke web server
- Stream URL harus dalam format HLS (.m3u8)
