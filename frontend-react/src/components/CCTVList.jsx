import { useState, useEffect } from "react";
import { API_BASE_URL } from "../config";
import "./CCTVList.css";

function CCTVList({ onSelectCCTV, selectedId }) {
  const [cctvList, setCctvList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadCCTVList();
  }, []);

  const loadCCTVList = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/cctv`);
      const result = await response.json();

      if (result.success && result.data) {
        setCctvList(result.data);
        setError(null);
      } else {
        setError("Gagal memuat daftar CCTV");
      }
    } catch (err) {
      console.error("Error loading CCTV list:", err);
      setError("Tidak dapat terhubung ke server");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="cctv-list-container">
        <h2>Daftar CCTV</h2>
        <p className="loading">Memuat daftar CCTV...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="cctv-list-container">
        <h2>Daftar CCTV</h2>
        <p className="error">{error}</p>
        <button onClick={loadCCTVList} className="retry-btn">
          Coba Lagi
        </button>
      </div>
    );
  }

  return (
    <div className="cctv-list-container">
      <h2>Daftar CCTV</h2>
      <div className="cctv-list">
        {cctvList.length === 0 ? (
          <p className="loading">Tidak ada CCTV tersedia</p>
        ) : (
          cctvList.map((cctv) => (
            <div
              key={cctv.id}
              className={`cctv-item ${selectedId === cctv.id ? "active" : ""}`}
              onClick={() => onSelectCCTV(cctv)}
            >
              <h3>{cctv.name}</h3>
              <p>📍 {cctv.location}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default CCTVList;
