import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import './PlayLibrary.css';

export default function PlayLibrary() {
  const [plays, setPlays] = useState([]);
  const [filters, setFilters] = useState({ formations: [], coverages: [], routes: [] });
  const [search, setSearch] = useState('');
  const [activeFormation, setActiveFormation] = useState('');
  const [activeCoverage, setActiveCoverage] = useState('');
  const [activeRoute, setActiveRoute] = useState('');
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    axios.get('/api/plays/filters').then(r => setFilters(r.data)).catch(console.error);
  }, []);

  const fetchPlays = useCallback(() => {
    setLoading(true);
    const params = {};
    if (search) params.search = search;
    if (activeFormation) params.formation = activeFormation;
    if (activeCoverage) params.coverage = activeCoverage;
    if (activeRoute) params.route = activeRoute;
    axios.get('/api/plays', { params })
      .then(r => { setPlays(r.data.plays || []); setTotal(r.data.total || 0); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [search, activeFormation, activeCoverage, activeRoute]);

  useEffect(() => {
    const timer = setTimeout(fetchPlays, 200);
    return () => clearTimeout(timer);
  }, [fetchPlays]);

  const clearFilters = () => {
    setSearch('');
    setActiveFormation('');
    setActiveCoverage('');
    setActiveRoute('');
  };

  const hasFilters = search || activeFormation || activeCoverage || activeRoute;

  return (
    <div className="library-layout">
      <aside className="library-sidebar">
        <div className="sidebar-section">
          <div className="sidebar-header">
            <span className="sidebar-title">Filters</span>
            {hasFilters && <button className="btn btn-ghost btn-sm" onClick={clearFilters}>Clear</button>}
          </div>

          <div className="filter-group">
            <div className="filter-label">Formation</div>
            <div className="filter-chips">
              {filters.formations.map(f => (
                <button
                  key={f}
                  className={`filter-chip${activeFormation === f ? ' active' : ''}`}
                  onClick={() => setActiveFormation(activeFormation === f ? '' : f)}
                >{f}</button>
              ))}
              {filters.formations.length === 0 && <span className="filter-empty">Upload plays first</span>}
            </div>
          </div>

          <div className="filter-group">
            <div className="filter-label">Coverage</div>
            <div className="filter-chips">
              {filters.coverages.map(c => (
                <button
                  key={c}
                  className={`filter-chip${activeCoverage === c ? ' active' : ''}`}
                  onClick={() => setActiveCoverage(activeCoverage === c ? '' : c)}
                >{c}</button>
              ))}
              {filters.coverages.length === 0 && <span className="filter-empty">No coverage data yet</span>}
            </div>
          </div>

          <div className="filter-group">
            <div className="filter-label">Route Type</div>
            <div className="filter-chips">
              {filters.routes.map(r => (
                <button
                  key={r}
                  className={`filter-chip${activeRoute === r ? ' active' : ''}`}
                  onClick={() => setActiveRoute(activeRoute === r ? '' : r)}
                >{r}</button>
              ))}
              {filters.routes.length === 0 && <span className="filter-empty">No routes yet</span>}
            </div>
          </div>
        </div>
      </aside>

      <div className="library-main">
        <div className="library-header">
          <div className="library-title-row">
            <h1 className="page-title">Play Library</h1>
            <Link to="/upload" className="btn btn-primary">+ Upload</Link>
          </div>
          <div className="search-bar">
            <span className="search-icon">🔍</span>
            <input
              className="input search-input"
              type="text"
              placeholder="Search plays by name, formation, route..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button className="search-clear" onClick={() => setSearch('')}>✕</button>
            )}
          </div>
          {hasFilters && (
            <div className="active-filters">
              {activeFormation && <span className="active-filter">{activeFormation} <button onClick={() => setActiveFormation('')}>✕</button></span>}
              {activeCoverage && <span className="active-filter">{activeCoverage} <button onClick={() => setActiveCoverage('')}>✕</button></span>}
              {activeRoute && <span className="active-filter">{activeRoute} <button onClick={() => setActiveRoute('')}>✕</button></span>}
            </div>
          )}
        </div>

        {loading ? (
          <div className="library-loading"><div className="spinner" /></div>
        ) : plays.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">{hasFilters ? '🔍' : '📷'}</div>
            <h3>{hasFilters ? 'No plays match filters' : 'No plays in your library yet'}</h3>
            <p>{hasFilters ? 'Try clearing some filters or search terms.' : 'Upload notebook photos to build your play library.'}</p>
            {!hasFilters && <Link to="/upload" className="btn btn-primary" style={{ marginTop: 16 }}>Upload Plays</Link>}
          </div>
        ) : (
          <>
            <div className="plays-count">{total} play{total !== 1 ? 's' : ''}</div>
            <div className="plays-grid">
              {plays.map(play => <PlayCard key={play.id} play={play} />)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function PlayCard({ play }) {
  const routes = play.routeNames ? play.routeNames.split(',').filter(Boolean) : [];

  return (
    <Link to={`/library/${play.id}`} className="play-card">
      <div className="play-card-header">
        <h3 className="play-card-name">{play.playName}</h3>
        <span className="play-card-count">{play.routeCount || 0} routes</span>
      </div>
      <div className="play-card-tags">
        {play.formation && <span className="badge badge-blue">{play.formation}</span>}
        {play.coverageType && <span className="badge badge-green">{play.coverageType}</span>}
      </div>
      {routes.length > 0 && (
        <div className="play-card-routes">
          {routes.slice(0, 4).map((r, i) => <span key={i} className="tag">{r}</span>)}
          {routes.length > 4 && <span className="tag">+{routes.length - 4}</span>}
        </div>
      )}
      <div className="play-card-date">
        {new Date(play.dateAdded).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
      </div>
    </Link>
  );
}
