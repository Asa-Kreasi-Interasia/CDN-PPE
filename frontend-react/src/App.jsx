import { useState } from "react";
import CCTVList from "./components/CCTVList";
import VideoPlayer from "./components/VideoPlayer";
import "./App.css";

function App() {
  const [selectedCCTV, setSelectedCCTV] = useState(null);

  const handleSelectCCTV = (cctv) => {
    console.log("Selected CCTV:", cctv);
    setSelectedCCTV(cctv);
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>📹 CDN Live Streaming</h1>
        <p>High Bandwidth CCTV Monitoring dengan Nginx CDN Cache</p>
      </header>

      <main className="app-main">
        <aside className="sidebar">
          <CCTVList
            onSelectCCTV={handleSelectCCTV}
            selectedId={selectedCCTV?.id}
          />
        </aside>

        <section className="video-section">
          <VideoPlayer cctv={selectedCCTV} />
        </section>
      </main>

      <footer className="app-footer">
        <p>
          🎯 CDN Cache Status: <span className="cache-indicator">Active</span>|
          ⚡ Nginx Port: 8080 | 🔧 Backend API: 5000
        </p>
      </footer>
    </div>
  );
}

export default App;
