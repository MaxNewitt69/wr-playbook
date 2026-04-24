import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import './UploadPage.css';

export default function UploadPage() {
  const [dragOver, setDragOver] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const fileRef = useRef();

  const handleFile = (f) => {
    if (!f) return;
    setFile(f);
    setResult(null);
    setError(null);
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target.result);
    reader.readAsDataURL(f);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f && f.type.startsWith('image/')) handleFile(f);
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError(null);
    setResult(null);

    const formData = new FormData();
    formData.append('image', file);

    try {
      const res = await axios.post('/api/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setResult(res.data);
      setFile(null);
      setPreview(null);
    } catch (err) {
      setError(err.response?.data?.error || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const clearFile = () => {
    setFile(null);
    setPreview(null);
    setError(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="upload-page">
      <div className="upload-header">
        <h1 className="page-title">Upload Plays</h1>
        <p className="page-sub">Take a photo of your notebook pages and Claude will extract all plays automatically</p>
      </div>

      <div className="upload-layout">
        <div className="upload-main">
          {!preview ? (
            <div
              className={`drop-zone${dragOver ? ' dragover' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileRef.current?.click()}
            >
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => handleFile(e.target.files[0])}
              />
              <div className="drop-zone-icon">📸</div>
              <div className="drop-zone-title">Drop notebook photo here</div>
              <div className="drop-zone-sub">or click to browse files</div>
              <div className="drop-zone-hint">JPEG, PNG, WEBP, HEIC — max 20MB</div>
            </div>
          ) : (
            <div className="preview-container">
              <img src={preview} alt="Preview" className="preview-img" />
              <div className="preview-actions">
                <button className="btn btn-ghost btn-sm" onClick={clearFile}>
                  ✕ Remove
                </button>
                <button
                  className="btn btn-primary"
                  onClick={handleUpload}
                  disabled={uploading}
                >
                  {uploading ? (
                    <><div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> Extracting plays...</>
                  ) : '🔍 Extract Plays'}
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="upload-error">
              <span className="error-icon">⚠</span>
              <div>
                <strong>Extraction failed</strong>
                <p>{error}</p>
              </div>
            </div>
          )}

          {result && (
            <div className="upload-success">
              <div className="success-header">
                <span className="success-icon">✅</span>
                <div>
                  <strong>{result.message}</strong>
                  <p>Plays added to your library</p>
                </div>
              </div>
              <div className="success-plays">
                {result.plays.map(p => (
                  <Link key={p.id} to={`/library/${p.id}`} className="success-play-link">
                    <span className="success-play-name">{p.playName}</span>
                    <span className="success-play-view">View →</span>
                  </Link>
                ))}
              </div>
              <div className="success-actions">
                <button className="btn btn-secondary" onClick={() => { setResult(null); setError(null); }}>
                  Upload Another
                </button>
                <Link to="/library" className="btn btn-primary">
                  Go to Library
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="upload-tips">
          <h3 className="tips-title">Tips for Best Results</h3>
          <ul className="tips-list">
            <li>
              <span className="tip-icon">💡</span>
              <div><strong>Good lighting</strong> — take photos in bright light to make routes and labels clear</div>
            </li>
            <li>
              <span className="tip-icon">📐</span>
              <div><strong>Flat & straight</strong> — lay notebook flat and shoot straight down</div>
            </li>
            <li>
              <span className="tip-icon">🔤</span>
              <div><strong>Label everything</strong> — position labels (Z, X, Y), route names, and coverage notes all get extracted</div>
            </li>
            <li>
              <span className="tip-icon">📖</span>
              <div><strong>Multiple plays OK</strong> — a full notebook page with 2–4 plays works great</div>
            </li>
            <li>
              <span className="tip-icon">✏️</span>
              <div><strong>Handwritten notes</strong> — coaching points, adjustments, and QB reads are captured too</div>
            </li>
          </ul>

          <div className="data-notice">
            <div className="data-notice-icon">🔒</div>
            <div>
              <strong>Data Source Policy</strong>
              <p>This app ONLY uses information from photos you upload. No plays are added from external databases or APIs unless you explicitly request it.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
