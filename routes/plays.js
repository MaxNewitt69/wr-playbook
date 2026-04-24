const express = require('express');
const router = express.Router();
const db = require('../database/db');

// GET /api/plays — list with filters
router.get('/', (req, res) => {
  const { search, formation, coverage, route, page = 1, limit = 50 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  let where = [];
  let params = [];

  if (search) {
    where.push(`(p.playName LIKE ? OR p.formation LIKE ? OR p.coverageType LIKE ?)`);
    const s = `%${search}%`;
    params.push(s, s, s);
  }
  if (formation) {
    where.push(`p.formation LIKE ?`);
    params.push(`%${formation}%`);
  }
  if (coverage) {
    where.push(`p.coverageType LIKE ?`);
    params.push(`%${coverage}%`);
  }

  let joinClause = '';
  if (route) {
    joinClause = ` JOIN routes r ON r.playId = p.id AND r.routeName LIKE ?`;
    params.unshift(`%${route}%`);
  }

  const whereClause = where.length ? ` WHERE ` + where.join(' AND ') : '';

  const sql = `
    SELECT DISTINCT p.id, p.playName, p.formation, p.coverageType, p.imageUrl, p.dateAdded,
      (SELECT COUNT(*) FROM routes r2 WHERE r2.playId = p.id) AS routeCount,
      (SELECT GROUP_CONCAT(r3.routeName, ',') FROM routes r3 WHERE r3.playId = p.id) AS routeNames
    FROM plays p${joinClause}${whereClause}
    ORDER BY p.dateAdded DESC LIMIT ? OFFSET ?
  `;

  const countSql = `SELECT COUNT(DISTINCT p.id) as total FROM plays p${joinClause}${whereClause}`;

  try {
    const allParams = [...params, parseInt(limit), offset];
    const plays = db.prepare(sql).all(...allParams);
    const { total } = db.prepare(countSql).get(...params);
    res.json({ plays, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    console.error('GET /plays error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/plays/filters — distinct filter values
router.get('/filters', (req, res) => {
  try {
    const formations = db.prepare(`SELECT DISTINCT formation FROM plays WHERE formation != '' ORDER BY formation`).all().map(r => r.formation);
    const coverages = db.prepare(`SELECT DISTINCT coverageType FROM plays WHERE coverageType != '' ORDER BY coverageType`).all().map(r => r.coverageType);
    const routes = db.prepare(`SELECT DISTINCT routeName FROM routes WHERE routeName != '' ORDER BY routeName`).all().map(r => r.routeName);
    res.json({ formations, coverages, routes });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/plays/:id
router.get('/:id', (req, res) => {
  try {
    const play = db.prepare(`SELECT * FROM plays WHERE id = ?`).get(req.params.id);
    if (!play) return res.status(404).json({ error: 'Play not found' });

    const routes = db.prepare(`SELECT * FROM routes WHERE playId = ? ORDER BY sortOrder, id`).all(req.params.id);
    const note = db.prepare(`SELECT * FROM notes WHERE playId = ?`).get(req.params.id);

    const related = db.prepare(`
      SELECT DISTINCT p.id, p.playName, p.formation
      FROM plays p
      JOIN routes r ON r.playId = p.id
      WHERE r.routeName IN (SELECT routeName FROM routes WHERE playId = ?)
        AND p.id != ?
      LIMIT 5
    `).all(req.params.id, req.params.id);

    res.json({ ...play, routes, note: note || { noteText: '' }, related });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/plays/:id
router.put('/:id', (req, res) => {
  try {
    const { playName, formation, coverageType } = req.body;
    db.prepare(`UPDATE plays SET playName = COALESCE(?, playName), formation = COALESCE(?, formation), coverageType = COALESCE(?, coverageType) WHERE id = ?`)
      .run(playName, formation, coverageType, req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/plays/:id/notes
router.put('/:id/notes', (req, res) => {
  try {
    const { noteText } = req.body;
    db.prepare(`
      INSERT INTO notes (playId, noteText, dateEdited) VALUES (?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(playId) DO UPDATE SET noteText = excluded.noteText, dateEdited = CURRENT_TIMESTAMP
    `).run(req.params.id, noteText || '');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/plays/:id
router.delete('/:id', (req, res) => {
  try {
    db.prepare(`DELETE FROM plays WHERE id = ?`).run(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
