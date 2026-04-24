import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import './PlayDetail.css';

export default function PlayDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [play, setPlay] = useState(null);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);
  const [noteEditing, setNoteEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const saveTimer = useRef(null);
  const noteRef = useRef(null);

  useEffect(() => {
    setLoading(true);
    axios.get(`/api/plays/${id}`).then(r => {
      setPlay(r.data);
      setNoteText(r.data.note?.noteText || '');
    }).catch(() => navigate('/library')).finally(() => setLoading(false));
  }, [id, navigate]);

  const handleNoteChange = (e) => {
    setNoteText(e.target.value);
    setNoteSaved(false);
    setNoteEditing(true);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveNote(e.target.value), 2000);
  };

  const saveNote = async (text) => {
    await axios.put(`/api/plays/${id}/notes`, { noteText: text });
    setNoteSaved(true);
    setNoteEditing(false);
  };

  const handleNoteBlur = () => {
    clearTimeout(saveTimer.current);
    saveNote(noteText);
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${play.playName}"? This cannot be undone.`)) return;
    setDeleting(true);
    await axios.delete(`/api/plays/${id}`);
    navigate('/library');
  };

  if (loading) return <div className="page-loading"><div className="spinner" /></div>;
  if (!play) return null;

  const extractedData = play.extractedData ? (() => {
    try { return JSON.parse(play.extractedData); } catch { return null; }
  })() : null;

  return (
    <div className="play-detail-page">
      <div className="play-detail-nav">
        <Link to="/library" className="btn btn-ghost btn-sm">← Library</Link>
        <div className="play-detail-actions">
          <Link to={`/quiz?mode=individual&playIds=${id}`} className="btn btn-primary btn-sm">
            🧠 Quiz This Play
          </Link>
          <button className="btn btn-danger btn-sm" onClick={handleDelete} disabled={deleting}>
            {deleting ? '...' : 'Delete'}
          </button>
        </div>
      </div>

      <div className="play-detail-layout">
        <div className="play-detail-main">
          <div className="play-header-card card">
            <div className="play-header-top">
              <h1 className="play-name">{play.playName}</h1>
            </div>
            <div className="play-meta">
              {play.formation && (
                <div className="play-meta-item">
                  <span className="play-meta-label">Formation</span>
                  <span className="badge badge-blue">{play.formation}</span>
                </div>
              )}
              {play.coverageType && (
                <div className="play-meta-item">
                  <span className="play-meta-label">Coverage</span>
                  <span className="badge badge-green">{play.coverageType}</span>
                </div>
              )}
              <div className="play-meta-item">
                <span className="play-meta-label">Added</span>
                <span className="play-meta-value">{new Date(play.dateAdded).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</span>
              </div>
            </div>
          </div>

          {play.routes && play.routes.length > 0 && (
            <div className="card routes-card">
              <h2 className="section-title">Route Assignments</h2>
              <div className="routes-table-wrap">
                <table className="routes-table">
                  <thead>
                    <tr>
                      <th>Position</th>
                      <th>Route</th>
                      <th>Depth</th>
                      <th>Responsibility</th>
                    </tr>
                  </thead>
                  <tbody>
                    {play.routes.map((route, i) => (
                      <tr key={i}>
                        <td><span className="position-badge">{route.position || '—'}</span></td>
                        <td><strong className="route-name">{route.routeName || '—'}</strong></td>
                        <td><span className="route-depth">{route.depth || '—'}</span></td>
                        <td className="route-responsibility">{route.responsibility || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {extractedData?.generalNotes && (
            <div className="card">
              <h2 className="section-title">Coaching Points & QB Reads</h2>
              <p className="coaching-notes">{extractedData.generalNotes}</p>
            </div>
          )}

          <div className="card notes-card">
            <div className="notes-header">
              <h2 className="section-title">My Notes</h2>
              <span className={`save-indicator${noteSaved ? ' saved' : ''}${noteEditing ? ' editing' : ''}`}>
                {noteEditing ? 'Typing...' : noteSaved ? '✓ Saved' : ''}
              </span>
            </div>
            <textarea
              ref={noteRef}
              className="input notes-textarea"
              placeholder="Add coaching adjustments, personal observations, press coverage warnings, practice tips..."
              value={noteText}
              onChange={handleNoteChange}
              onBlur={handleNoteBlur}
              rows={6}
            />
            {play.note?.dateEdited && noteText && (
              <div className="notes-edited">
                Last edited: {new Date(play.note.dateEdited).toLocaleString()}
              </div>
            )}
          </div>
        </div>

        <div className="play-detail-sidebar">
          {play.imageUrl && (
            <div className="card image-card">
              <h3 className="section-title-sm">Original Diagram</h3>
              <img
                src={play.imageUrl}
                alt={`${play.playName} diagram`}
                className="play-image"
                onError={(e) => { e.target.style.display = 'none'; }}
              />
            </div>
          )}

          {play.related && play.related.length > 0 && (
            <div className="card">
              <h3 className="section-title-sm">Related Plays</h3>
              <div className="related-list">
                {play.related.map(r => (
                  <Link key={r.id} to={`/library/${r.id}`} className="related-item">
                    <span className="related-name">{r.playName}</span>
                    {r.formation && <span className="tag">{r.formation}</span>}
                  </Link>
                ))}
              </div>
            </div>
          )}

          <Link to={`/quiz?mode=individual&playIds=${id}`} className="card quiz-cta">
            <div className="quiz-cta-icon">🧠</div>
            <div className="quiz-cta-title">Quiz This Play</div>
            <div className="quiz-cta-sub">Test your knowledge of every route assignment</div>
          </Link>
        </div>
      </div>
    </div>
  );
}
