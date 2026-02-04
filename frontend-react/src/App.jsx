import { useState, useEffect } from "react";
import HLSPlayer from "./components/HLSPlayer";

const NGINX_CDN_URL = "http://localhost:8080";
const BACKEND_API_URL = "http://localhost:5000";

function App() {
  const [cctvList, setCctvList] = useState([]);
  const [selectedStream, setSelectedStream] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cacheStats, setCacheStats] = useState({});

  useEffect(() => {
    fetchCCTVList();
    const interval = setInterval(fetchCCTVList, 5000); // Refresh setiap 5 detik
    return () => clearInterval(interval);
  }, []);

  const fetchCCTVList = async () => {
    try {
      const response = await fetch(`${BACKEND_API_URL}/api/cctv`);
      const data = await response.json();
      if (data.success) {
        setCctvList(data.data);
        setLoading(false);
      }
    } catch (error) {
      console.error("Error fetching CCTV list:", error);
      setLoading(false);
    }
  };

  const startStream = async (cctvId) => {
    try {
      const response = await fetch(
        `${BACKEND_API_URL}/api/cctv/${cctvId}/start`,
        {
          method: "POST",
        },
      );
      const data = await response.json();
      if (data.success) {
        fetchCCTVList();
      }
    } catch (error) {
      console.error("Error starting stream:", error);
    }
  };

  const stopStream = async (cctvId) => {
    try {
      const response = await fetch(
        `${BACKEND_API_URL}/api/cctv/${cctvId}/stop`,
        {
          method: "POST",
        },
      );
      const data = await response.json();
      if (data.success) {
        fetchCCTVList();
        if (selectedStream?.id === cctvId) {
          setSelectedStream(null);
        }
      }
    } catch (error) {
      console.error("Error stopping stream:", error);
    }
  };

  const handleSelectStream = (cctv) => {
    if (cctv.isActive) {
      // Fetch .m3u8 dari Backend CDN (port 5000)
      // Backend CDN akan generate playlist dengan Nginx URLs
      const cdnPlaylistUrl = `${BACKEND_API_URL}/cdn/live/${cctv.streamId}/playlist.m3u8`;
      setSelectedStream({
        ...cctv,
        hlsUrl: cdnPlaylistUrl,
      });
    }
  };

  const formatUptime = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return `${hours}h ${minutes}m ${secs}s`;
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <header className="bg-gray-800 shadow-lg border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <svg
                className="w-8 h-8 text-blue-500"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" />
              </svg>
              <div>
                <h1 className="text-2xl font-bold">CCTV Live Streaming</h1>
                <p className="text-sm text-gray-400">CDN Cached via Nginx</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="text-right">
                <p className="text-sm text-gray-400">Active Streams</p>
                <p className="text-xl font-semibold text-green-400">
                  {cctvList.filter((c) => c.isActive).length}
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* CCTV List Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-gray-800 rounded-lg shadow-xl p-6">
              <h2 className="text-lg font-semibold mb-4 flex items-center">
                <svg
                  className="w-5 h-5 mr-2 text-blue-500"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z" />
                </svg>
                Available Cameras
              </h2>

              {loading ? (
                <div className="flex justify-center items-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                </div>
              ) : (
                <div className="space-y-3">
                  {cctvList.map((cctv) => (
                    <div
                      key={cctv.id}
                      className={`p-4 rounded-lg cursor-pointer transition-all ${
                        selectedStream?.id === cctv.id
                          ? "bg-blue-600 ring-2 ring-blue-400"
                          : "bg-gray-700 hover:bg-gray-600"
                      }`}
                      onClick={() => handleSelectStream(cctv)}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-semibold">{cctv.name}</h3>
                        <span
                          className={`px-2 py-1 text-xs rounded-full ${
                            cctv.isActive
                              ? "bg-green-500 text-white"
                              : "bg-gray-600 text-gray-300"
                          }`}
                        >
                          {cctv.isActive ? "LIVE" : "OFFLINE"}
                        </span>
                      </div>
                      <p className="text-sm text-gray-400 mb-2">
                        {cctv.location}
                      </p>

                      {cctv.isActive && cctv.uptime > 0 && (
                        <p className="text-xs text-green-400 mb-2">
                          ⏱ Uptime: {formatUptime(cctv.uptime)}
                        </p>
                      )}

                      <div className="flex space-x-2">
                        {cctv.canStart && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              startStream(cctv.id);
                            }}
                            className="flex-1 px-3 py-1 bg-green-600 hover:bg-green-700 rounded text-sm font-medium transition"
                          >
                            Start
                          </button>
                        )}
                        {cctv.canStop && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              stopStream(cctv.id);
                            }}
                            className="flex-1 px-3 py-1 bg-red-600 hover:bg-red-700 rounded text-sm font-medium transition"
                          >
                            Stop
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Video Player */}
          <div className="lg:col-span-2">
            <div className="bg-gray-800 rounded-lg shadow-xl p-6">
              <h2 className="text-lg font-semibold mb-4 flex items-center">
                <svg
                  className="w-5 h-5 mr-2 text-blue-500"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" />
                </svg>
                Live Preview
              </h2>

              {selectedStream ? (
                <div>
                  <div className="mb-4">
                    <h3 className="text-xl font-bold">{selectedStream.name}</h3>
                    <p className="text-gray-400">{selectedStream.location}</p>
                    <p className="text-sm text-blue-400 mt-1">
                      Stream via CDN: {selectedStream.hlsUrl}
                    </p>
                  </div>

                  <HLSPlayer
                    src={selectedStream.hlsUrl}
                    onCacheStats={setCacheStats}
                  />

                  {/* Cache Stats */}
                  {cacheStats.headers && (
                    <div className="mt-4 p-4 bg-gray-700 rounded-lg">
                      <h4 className="font-semibold mb-2 text-sm text-gray-300">
                        CDN Cache Status
                      </h4>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="flex items-center">
                          <span className="text-gray-400">Cache Status:</span>
                          <span
                            className={`ml-2 px-2 py-0.5 rounded ${
                              cacheStats.headers["x-cache-status"] === "HIT"
                                ? "bg-green-600"
                                : "bg-yellow-600"
                            }`}
                          >
                            {cacheStats.headers["x-cache-status"] || "N/A"}
                          </span>
                        </div>
                        <div className="flex items-center">
                          <span className="text-gray-400">Proxy Cache:</span>
                          <span className="ml-2 text-white">
                            {cacheStats.headers["x-proxy-cache"] || "N/A"}
                          </span>
                        </div>
                      </div>
                      {cacheStats.headers["x-cache-status"] === "HIT" && (
                        <p className="text-xs text-green-400 mt-2">
                          ✓ Served from Nginx cache (bandwidth saved!)
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-gray-500">
                  <svg
                    className="w-16 h-16 mb-4"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" />
                  </svg>
                  <p className="text-lg">Select a camera to view live stream</p>
                  <p className="text-sm mt-2">
                    Click on an active camera from the list
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
