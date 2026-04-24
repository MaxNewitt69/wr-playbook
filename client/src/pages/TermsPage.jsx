import React, { useEffect, useState } from 'react';
import './TermsPage.css';

function TermCard({ termObj, onDelete }) {
  return (
    <div className="term-card">
      <div className="term-header">
        <h3>{termObj.term}</h3>
        <button onClick={() => onDelete(termObj.id)} className="delete-btn" title="Delete Term">🗑️</button>
      </div>
      <div className="term-body">
        <p>{termObj.description}</p>
      </div>
      <div className="term-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '0.8rem', padding: '0.2rem 0.5rem', backgroundColor: 'var(--border-color)', borderRadius: '4px' }}>
          {termObj.source || 'AI Extracted'}
        </span>
        <small>Extracted: {new Date(termObj.dateAdded).toLocaleDateString()}</small>
      </div>
    </div>
  );
}

export default function TermsPage() {
  const [terms, setTerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('alphabetical');
  const [filterBy, setFilterBy] = useState('all');

  const fetchTerms = async () => {
    try {
      setLoading(true);
      const res = await fetch('http://localhost:3001/api/terms');
      if (!res.ok) throw new Error('Failed to load terms');
      const data = await res.json();
      setTerms(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTerms();
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this term?')) return;
    try {
      const res = await fetch(`http://localhost:3001/api/terms/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete term');
      setTerms(terms.filter((t) => t.id !== id));
    } catch (err) {
      alert(err.message);
    }
  };

  const filteredTerms = terms.filter(t => {
    const matchesSearch = t.term.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          t.description.toLowerCase().includes(searchTerm.toLowerCase());
    
    // Check if the route belongs to a specific receiver (A, B, X, Y, Z)
    let matchesFilter = true;
    if (filterBy !== 'all') {
      if (filterBy.startsWith('route-')) {
        const targetPos = filterBy.split('-')[1].toUpperCase(); // "A", "B", "X", etc.
        matchesFilter = t.source === 'Route' && t.term.toUpperCase().includes(`(${targetPos})`);
      } else {
        matchesFilter = t.source === filterBy;
      }
    }
    
    return matchesSearch && matchesFilter;
  });

  let renderContent;

  if (filteredTerms.length === 0) {
    renderContent = <p className="no-results">No terms match your search or filter.</p>;
  } else if (sortBy === 'recent') {
    const sorted = [...filteredTerms].sort((a, b) => new Date(b.dateAdded) - new Date(a.dateAdded));
    renderContent = (
      <div className="terms-grid">
        {sorted.map(termObj => <TermCard key={termObj.id} termObj={termObj} onDelete={handleDelete} />)}
      </div>
    );
  } else if (sortBy === 'source') {
    const grouped = filteredTerms.reduce((acc, t) => {
      const src = t.source || 'AI Extracted';
      if (!acc[src]) acc[src] = [];
      acc[src].push(t);
      return acc;
    }, {});
    const sources = Object.keys(grouped).sort();
    renderContent = sources.map(src => (
      <div key={src} className="term-group">
        <h2 className="letter-header">{src}</h2>
        <div className="terms-grid">
          {grouped[src].map(termObj => <TermCard key={termObj.id} termObj={termObj} onDelete={handleDelete} />)}
        </div>
      </div>
    ));
  } else {
    // Alphabetical
    const grouped = filteredTerms.reduce((acc, t) => {
      const letter = t.term.charAt(0).toUpperCase();
      if (!acc[letter]) acc[letter] = [];
      acc[letter].push(t);
      return acc;
    }, {});
    const letters = Object.keys(grouped).sort();
    renderContent = letters.map(letter => (
      <div key={letter} className="term-group">
        <h2 className="letter-header">{letter}</h2>
        <div className="terms-grid">
          {grouped[letter].map(termObj => <TermCard key={termObj.id} termObj={termObj} onDelete={handleDelete} />)}
        </div>
      </div>
    ));
  }

  return (
    <div className="terms-page">
      <header className="page-header">
        <h1>Football Dictionary</h1>
        <p>A comprehensive dictionary of your plays, routes, and uploaded terminology.</p>
      </header>

      <div className="terms-controls">
        <input 
          type="text" 
          placeholder="Search for a term or description..." 
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="search-input"
        />
        <select 
          value={filterBy} 
          onChange={(e) => setFilterBy(e.target.value)} 
          className="search-input sort-select"
          style={{ flex: '0 0 160px' }}
        >
          <option value="all">Filter: All Types</option>
          <option value="Play">Plays Only</option>
          <option value="Route">All Routes</option>
          <option value="route-a">Route: A Receiver</option>
          <option value="route-b">Route: B Receiver</option>
          <option value="route-x">Route: X Receiver</option>
          <option value="route-y">Route: Y Receiver</option>
          <option value="route-z">Route: Z Receiver</option>
          <option value="AI Extracted">AI Terms Only</option>
        </select>
        <select 
          value={sortBy} 
          onChange={(e) => setSortBy(e.target.value)} 
          className="search-input sort-select"
          style={{ flex: '0 0 180px' }}
        >
          <option value="alphabetical">Sort: Alphabetical</option>
          <option value="source">Sort: By Source Type</option>
          <option value="recent">Sort: Newest First</option>
        </select>
        <button onClick={fetchTerms} className="refresh-btn">
          🔄 Refresh
        </button>
      </div>

      {loading && <p className="loading-state">Loading terms...</p>}
      {error && <p className="error-state">{error}</p>}

      {!loading && !error && terms.length === 0 && (
        <div className="empty-state">
          <p>No terms found yet.</p>
          <p className="empty-sub">Upload playbook pages to automatically populate this dictionary.</p>
        </div>
      )}

      {!loading && !error && terms.length > 0 && (
        <div className="terms-grouped-container">
          {renderContent}
        </div>
      )}
    </div>
  );
}
