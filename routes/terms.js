const express = require('express');
const router = express.Router();
const db = require('../database/db');

// Get all terms
router.get('/', (req, res) => {
  try {
    // 1. Fetch AI extracted terms
    const aiTerms = db.queryAll(`SELECT id, term, description, dateAdded, 'AI Extracted' as source FROM terms`);
    
    // 2. Fetch all plays to use as terms
    const plays = db.queryAll(`SELECT id, playName as term, formation, coverageType, dateAdded, 'Play' as source FROM plays WHERE playName != ''`);
    
    // 3. Fetch unique routes to use as terms, including their position
    const routes = db.queryAll(`SELECT min(id) as id, routeName as term, position, responsibility as description, 'Route' as source FROM routes WHERE routeName != '' GROUP BY routeName, position COLLATE NOCASE`);
    
    const combined = [...aiTerms];
    const termSet = new Set(combined.map(t => t.term.toLowerCase().trim()));
    
    // Add plays if not already in dictionary
    for (const p of plays) {
      const cleanTerm = p.term.trim();
      if (!termSet.has(cleanTerm.toLowerCase())) {
        termSet.add(cleanTerm.toLowerCase());
        
        let descParts = [];
        if (p.formation) descParts.push(`Formation: ${p.formation}`);
        if (p.coverageType) descParts.push(`Coverage: ${p.coverageType}`);
        
        combined.push({
          id: 'play-' + p.id,
          term: cleanTerm,
          description: descParts.length > 0 ? `Play Name. ${descParts.join(' | ')}` : 'Play Name.',
          dateAdded: p.dateAdded,
          source: 'Play'
        });
      }
    }
    
    // Add routes if not already in dictionary
    for (const r of routes) {
      const posString = r.position ? ` (${r.position})` : '';
      const displayTerm = `${r.term.trim()}${posString}`;
      
      if (!termSet.has(displayTerm.toLowerCase())) {
        termSet.add(displayTerm.toLowerCase());
        combined.push({
          id: 'route-' + r.id,
          term: displayTerm,
          description: r.description ? `Route. Context: ${r.description}` : 'Route.',
          dateAdded: new Date().toISOString(),
          source: 'Route'
        });
      }
    }
    
    // Default sorting A-Z
    combined.sort((a, b) => a.term.localeCompare(b.term));
    
    res.json(combined);
  } catch (err) {
    console.error('Error fetching terms:', err);
    res.status(500).json({ error: 'Failed to fetch terms' });
  }
});

// Delete a term
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  try {
    // If it starts with 'play-' or 'route-', we cannot delete it from the terms table
    if (typeof id === 'string' && (id.startsWith('play-') || id.startsWith('route-'))) {
      return res.status(400).json({ error: 'Cannot delete auto-synced plays or routes from the dictionary. Delete them from the Play Library instead.' });
    }
    db.run(`DELETE FROM terms WHERE id = ?`, id);
    res.json({ success: true, message: 'Term deleted' });
  } catch (err) {
    console.error('Error deleting term:', err);
    res.status(500).json({ error: 'Failed to delete term' });
  }
});

module.exports = router;
