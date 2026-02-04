// Konfigurasi
// CDN_URL: Akses ke Nginx CDN (port 8080) - High Bandwidth, Cached
// API_BASE_URL: Akses ke Backend API (port 5000) - Control & Metadata only
const CDN_URL = "http://localhost:8080"; // Nginx CDN untuk streaming
const API_BASE_URL = "http://localhost:5000/api"; // Backend API untuk metadata

// State
let currentCCTV = null;
let hlsPlayer = null;

// DOM Elements
const cctvListEl = document.getElementById("cctvList");
const videoPlayerEl = document.getElementById("videoPlayer");
const videoPlaceholderEl = document.querySelector(".video-placeholder");
const videoInfoEl = document.getElementById("videoInfo");
const cctvNameEl = document.getElementById("cctvName");
const cctvLocationEl = document.getElementById("cctvLocation");
const streamStatusEl = document.getElementById("streamStatus");
const streamStatusTextEl = document.getElementById("streamStatusText");

// Inisialisasi aplikasi
async function init() {
  await loadCCTVList();
}

// Memuat daftar CCTV
async function loadCCTVList() {
  try {
    const response = await fetch(`${API_BASE_URL}/cctv`);
    const result = await response.json();

    if (result.success && result.data) {
      displayCCTVList(result.data);
    } else {
      showError("Gagal memuat daftar CCTV");
    }
  } catch (error) {
    console.error("Error loading CCTV list:", error);
    showError(
      "Tidak dapat terhubung ke server. Pastikan backend berjalan di http://localhost:5000",
    );
  }
}

// Menampilkan daftar CCTV
function displayCCTVList(cctvData) {
  if (cctvData.length === 0) {
    cctvListEl.innerHTML = '<p class="loading">Tidak ada CCTV tersedia</p>';
    return;
  }

  cctvListEl.innerHTML = cctvData
    .map(
      (cctv) => `
        <div class="cctv-item" data-id="${cctv.id}" onclick="selectCCTV(${cctv.id})">
            <h3>${cctv.name}</h3>
            <p>📍 ${cctv.location}</p>
        </div>
    `,
    )
    .join("");
}

// Memilih CCTV untuk ditampilkan
async function selectCCTV(cctvId) {
  try {
    // Update UI
    document.querySelectorAll(".cctv-item").forEach((item) => {
      item.classList.remove("active");
    });
    document.querySelector(`[data-id="${cctvId}"]`).classList.add("active");

    // Ambil detail CCTV
    const cctvResponse = await fetch(`${API_BASE_URL}/cctv/${cctvId}`);
    const cctvResult = await cctvResponse.json();

    if (!cctvResult.success) {
      showError("CCTV tidak ditemukan");
      return;
    }

    currentCCTV = cctvResult.data;

    // Buat URL stream langsung ke CDN (bukan lewat backend)
    // Format: http://localhost:8080/live/{streamId}/index.m3u8
    const cdnStreamUrl = `${CDN_URL}/live/${cctvId}/index.m3u8`;

    console.log(`🎯 Streaming from CDN: ${cdnStreamUrl}`);

    playStream(cdnStreamUrl);
    updateVideoInfo(currentCCTV, "online");
  } catch (error) {
    console.error("Error selecting CCTV:", error);
    showError("Gagal memuat stream CCTV");
    updateVideoInfo(currentCCTV, "offline");
  }
}

// Memutar stream HLS
function playStream(hlsUrl) {
  if (!hlsUrl) {
    showError("URL stream kosong");
    return;
  }

  // Stop stream sebelumnya jika ada
  if (hlsPlayer) {
    hlsPlayer.destroy();
    hlsPlayer = null;
  }

  // Sembunyikan placeholder, tampilkan video player
  videoPlaceholderEl.style.display = "none";
  videoPlayerEl.style.display = "block";

  if (Hls.isSupported()) {
    hlsPlayer = new Hls({
      enableWorker: true,
      lowLatencyMode: true,
    });

    hlsPlayer.loadSource(hlsUrl);
    hlsPlayer.attachMedia(videoPlayerEl);

    hlsPlayer.on(Hls.Events.MANIFEST_PARSED, () => {
      videoPlayerEl.play().catch((err) => {
        console.error("Error playing video:", err);
      });
    });

    hlsPlayer.on(Hls.Events.ERROR, (event, data) => {
      console.error("HLS Error:", data);
      if (data.fatal) {
        switch (data.type) {
          case Hls.ErrorTypes.NETWORK_ERROR:
            showError("Network error - mencoba reconnect...");
            hlsPlayer.startLoad();
            break;
          case Hls.ErrorTypes.MEDIA_ERROR:
            showError("Media error - mencoba recovery...");
            hlsPlayer.recoverMediaError();
            break;
          default:
            showError("Error fatal - tidak dapat memutar stream");
            hlsPlayer.destroy();
            break;
        }
      }
    });
  } else if (videoPlayerEl.canPlayType("application/vnd.apple.mpegurl")) {
    // Fallback untuk Safari
    videoPlayerEl.src = hlsUrl;
    videoPlayerEl.addEventListener("loadedmetadata", () => {
      videoPlayerEl.play();
    });
  } else {
    showError("Browser tidak mendukung HLS streaming");
  }
}

// Update informasi video
function updateVideoInfo(cctv, status) {
  videoInfoEl.style.display = "block";
  cctvNameEl.textContent = cctv.name;
  cctvLocationEl.textContent = `📍 ${cctv.location}`;

  if (status === "online") {
    streamStatusEl.className = "status-indicator online";
    streamStatusTextEl.textContent = "Online - Live Streaming";
  } else {
    streamStatusEl.className = "status-indicator offline";
    streamStatusTextEl.textContent = "Offline";
  }
}

// Menampilkan error
function showError(message) {
  console.error(message);
  alert(message);
}

// Jalankan saat halaman dimuat
document.addEventListener("DOMContentLoaded", init);
