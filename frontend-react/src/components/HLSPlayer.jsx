import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";

function HLSPlayer({ src, onCacheStats }) {
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    currentLevel: 0,
    loadedSegments: 0,
    buffered: 0,
  });

  useEffect(() => {
    if (!src || !videoRef.current) return;

    setLoading(true);
    setError(null);

    // Fetch cache headers
    fetch(src, { method: "HEAD" })
      .then((response) => {
        const headers = {};
        response.headers.forEach((value, key) => {
          headers[key] = value;
        });
        onCacheStats?.({ headers });
      })
      .catch((err) => console.error("Error fetching cache stats:", err));

    if (Hls.isSupported()) {
      const hls = new Hls({
        debug: false,
        enableWorker: true,
        lowLatencyMode: false,
        backBufferLength: 90,
      });

      hlsRef.current = hls;

      hls.loadSource(src);
      hls.attachMedia(videoRef.current);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        console.log("✅ HLS manifest loaded");
        setLoading(false);
        videoRef.current.play().catch((err) => {
          console.error("Auto-play prevented:", err);
        });
      });

      hls.on(Hls.Events.ERROR, (event, data) => {
        console.error("❌ HLS Error:", data);
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              setError("Network error - trying to recover...");
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              setError("Media error - trying to recover...");
              hls.recoverMediaError();
              break;
            default:
              setError("Fatal error - cannot recover");
              hls.destroy();
              break;
          }
        }
      });

      hls.on(Hls.Events.FRAG_LOADED, (event, data) => {
        setStats((prev) => ({
          ...prev,
          loadedSegments: prev.loadedSegments + 1,
        }));
      });

      hls.on(Hls.Events.LEVEL_SWITCHED, (event, data) => {
        setStats((prev) => ({
          ...prev,
          currentLevel: data.level,
        }));
      });

      return () => {
        hls.destroy();
      };
    } else if (videoRef.current.canPlayType("application/vnd.apple.mpegurl")) {
      // Native HLS support (Safari)
      videoRef.current.src = src;
      videoRef.current.addEventListener("loadedmetadata", () => {
        setLoading(false);
        videoRef.current.play();
      });

      return () => {
        videoRef.current.src = "";
      };
    } else {
      setError("HLS is not supported in this browser");
      setLoading(false);
    }
  }, [src]);

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      const buffered = videoRef.current.buffered;
      if (buffered.length > 0) {
        const bufferedEnd = buffered.end(buffered.length - 1);
        const currentTime = videoRef.current.currentTime;
        setStats((prev) => ({
          ...prev,
          buffered: bufferedEnd - currentTime,
        }));
      }
    }
  };

  return (
    <div className="relative">
      <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-75">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
              <p className="text-white">Loading stream...</p>
            </div>
          </div>
        )}

        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-red-900 bg-opacity-75">
            <div className="text-center p-4">
              <svg
                className="w-12 h-12 text-white mx-auto mb-4"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                  clipRule="evenodd"
                />
              </svg>
              <p className="text-white font-semibold">{error}</p>
            </div>
          </div>
        )}

        <video
          ref={videoRef}
          className="w-full h-full"
          controls
          muted
          playsInline
          onTimeUpdate={handleTimeUpdate}
        />
      </div>

      {/* Player Stats */}
      <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
        <div className="bg-gray-700 p-2 rounded">
          <p className="text-gray-400">Segments Loaded</p>
          <p className="text-white font-semibold">{stats.loadedSegments}</p>
        </div>
        <div className="bg-gray-700 p-2 rounded">
          <p className="text-gray-400">Quality Level</p>
          <p className="text-white font-semibold">{stats.currentLevel}</p>
        </div>
        <div className="bg-gray-700 p-2 rounded">
          <p className="text-gray-400">Buffer</p>
          <p className="text-white font-semibold">
            {stats.buffered.toFixed(1)}s
          </p>
        </div>
      </div>
    </div>
  );
}

export default HLSPlayer;
