import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { CDN_URL } from "../config";
import "./VideoPlayer.css";

function VideoPlayer({ cctv }) {
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!cctv) {
      // Cleanup ketika tidak ada CCTV dipilih
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      return;
    }

    // Buat URL stream langsung ke CDN
    const streamUrl = `${CDN_URL}/live/${cctv.id}/index.m3u8`;
    console.log(`🎯 Streaming from CDN: ${streamUrl}`);

    setIsLoading(true);
    setError(null);

    const video = videoRef.current;

    if (Hls.isSupported()) {
      // Destroy previous HLS instance
      if (hlsRef.current) {
        hlsRef.current.destroy();
      }

      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 90,
      });

      hlsRef.current = hls;

      hls.loadSource(streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setIsLoading(false);
        video.play().catch((err) => {
          console.error("Error playing video:", err);
          setError("Tidak dapat memutar video. Klik play manual.");
        });
      });

      hls.on(Hls.Events.ERROR, (event, data) => {
        console.error("HLS Error:", data);

        if (data.fatal) {
          setIsLoading(false);

          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              setError("Network error - mencoba reconnect...");
              console.log("Trying to recover from network error");
              hls.startLoad();
              break;

            case Hls.ErrorTypes.MEDIA_ERROR:
              setError("Media error - mencoba recovery...");
              console.log("Trying to recover from media error");
              hls.recoverMediaError();
              break;

            default:
              setError("Error fatal - tidak dapat memutar stream");
              hls.destroy();
              break;
          }
        }
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      // Fallback untuk Safari
      video.src = streamUrl;
      video.addEventListener("loadedmetadata", () => {
        setIsLoading(false);
        video.play();
      });
    } else {
      setError("Browser tidak mendukung HLS streaming");
      setIsLoading(false);
    }

    // Cleanup
    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [cctv]);

  if (!cctv) {
    return (
      <div className="video-container">
        <div className="video-placeholder">
          <svg
            width="100"
            height="100"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M23 7l-7 5 7 5V7z" />
            <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
          </svg>
          <p>Pilih CCTV untuk memulai streaming</p>
        </div>
      </div>
    );
  }

  return (
    <div className="video-container">
      <div className="video-wrapper">
        {isLoading && (
          <div className="loading-overlay">
            <div className="spinner"></div>
            <p>Loading stream...</p>
          </div>
        )}

        <video
          ref={videoRef}
          controls
          className="video-player"
          autoPlay
          muted
        />

        {error && (
          <div className="error-overlay">
            <p>{error}</p>
          </div>
        )}
      </div>

      <div className="video-info">
        <div className="info-header">
          <h2>{cctv.name}</h2>
          <span className="status-badge online">
            <span className="status-dot"></span>
            Live
          </span>
        </div>
        <p className="location">📍 {cctv.location}</p>
        <p className="stream-info">
          🎯 CDN Stream:{" "}
          <code>
            {CDN_URL}/live/{cctv.id}/index.m3u8
          </code>
        </p>
      </div>
    </div>
  );
}

export default VideoPlayer;
