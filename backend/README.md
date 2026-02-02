# CCTV Streaming Backend

Backend untuk sistem live streaming CCTV menggunakan HTTP Live Streaming (HLS).

## Fitur

- API untuk mendapatkan daftar CCTV
- Integrasi dengan backend eksternal untuk mendapatkan URL HLS
- Proxy stream (opsional)
- CORS support untuk frontend

## Instalasi

```bash
npm install
```

## Konfigurasi

1. Copy file `.env.example` menjadi `.env`

```bash
copy .env.example .env
```

2. Edit file `.env` dan sesuaikan konfigurasi:

```
PORT=5000
EXTERNAL_BACKEND_URL=http://backend-eksternal.com/api
```

## Menjalankan Server

Development mode dengan auto-reload:

```bash
npm run dev
```

Production mode:

```bash
npm start
```

## API Endpoints

### 1. Mendapatkan Semua CCTV

```
GET /api/cctv
```

Response:

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "CCTV Pintu Masuk",
      "location": "Lantai 1",
      "hlsUrl": "http://..."
    }
  ]
}
```

### 2. Mendapatkan Detail CCTV

```
GET /api/cctv/:id
```

### 3. Mendapatkan Stream URL

```
GET /api/stream/:id
```

Response:

```json
{
  "success": true,
  "data": {
    "id": 1,
    "hlsUrl": "http://..."
  }
}
```

### 4. Proxy Stream (Opsional)

```
GET /api/proxy/stream?url=<HLS_URL>
```

### 5. Health Check

```
GET /health
```

## Catatan

- Sesuaikan `cctvList` di `server.js` dengan data CCTV Anda
- Update URL backend eksternal di file `.env`
- Untuk production, pertimbangkan menggunakan database untuk menyimpan data CCTV
