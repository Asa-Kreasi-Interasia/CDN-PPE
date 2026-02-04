# 🚀 CDN Live Streaming - React Frontend# React + Vite

Frontend aplikasi live streaming CCTV menggunakan React + Vite dengan akses ke Nginx CDN.This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

## 🎯 FiturCurrently, two official plugins are available:

- ⚡ **React + Vite** - Fast refresh & modern development- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh

- 🎥 **HLS.js Player** - Adaptive bitrate streaming- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

- 🌐 **CDN Integration** - Akses langsung ke Nginx CDN (port 8080)

- 📡 **API Backend** - Metadata dari Node.js backend (port 5000)## React Compiler

- 💾 **Cache Aware** - Memanfaatkan CDN caching untuk performance

- 📱 **Responsive Design** - Mobile & desktop friendlyThe React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## 📋 Arsitektur## Expanding the ESLint configuration

```If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

React App (Port 5173)
│
├──→ Video Stream (.m3u8, .ts)
│ └─→ Nginx CDN :8080 (HIGH BANDWIDTH + CACHE)
│ └─→ Cache HIT = 1-10ms ⚡
│
└──→ Metadata API
└─→ Backend :5000 (list CCTV, info)

````

## 🛠️ Setup & Installation

### 1. Install Dependencies
```bash
cd frontend-react
npm install
````

### 2. Konfigurasi

Edit `src/config.js` jika perlu:

```javascript
export const CDN_URL = "http://localhost:8080"; // Nginx CDN
export const API_BASE_URL = "http://localhost:5000/api"; // Backend API
```

### 3. Development Mode

```bash
npm run dev
```

Buka browser: **http://localhost:5173**

### 4. Production Build

```bash
npm run build
npm run preview
```

## 📁 Struktur Project

```
frontend-react/
├── src/
│   ├── components/
│   │   ├── CCTVList.jsx         # List CCTV sidebar
│   │   ├── CCTVList.css
│   │   ├── VideoPlayer.jsx      # HLS video player
│   │   └── VideoPlayer.css
│   ├── config.js                # CDN & API configuration
│   ├── App.jsx                  # Main app component
│   ├── App.css
│   ├── main.jsx
│   └── index.css
├── package.json
└── vite.config.js
```

## 🎬 Komponen

### **CCTVList.jsx**

- Fetch list CCTV dari backend API
- Display daftar CCTV dengan location
- Handle selection & active state

### **VideoPlayer.jsx**

- HLS.js integration
- Auto-play live stream
- Error handling & recovery
- Display stream info & CDN URL

### **App.jsx**

- Main layout & state management
- Coordinate antara CCTVList & VideoPlayer
- Header & footer dengan CDN status

## 🧪 Testing

### 1. Pastikan Backend Running

```bash
cd ../backend
node server.js
```

### 2. Pastikan Nginx Running

```bash
sudo systemctl status nginx
```

### 3. Test Frontend

```bash
npm run dev
```

Buka http://localhost:5173

### 4. Verify Cache Headers

Buka Developer Tools → Network → Pilih request `.m3u8`:

```
X-Cache-Status: HIT
X-Proxy-Cache: HLS-Playlist
```

## 📊 Performance

| Metrik                  | Value     |
| ----------------------- | --------- |
| **Initial Load**        | < 1s      |
| **Stream Start**        | < 2s      |
| **Cache Hit Response**  | 1-10ms    |
| **Cache Miss Response** | 100-500ms |

---

**Developed with ⚡ React + Vite | Powered by 🌐 Nginx CDN**
