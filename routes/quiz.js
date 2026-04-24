const express = require('express');
const router = express.Router();
const db = require('../database/db');

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function getPlaysForQuiz(playIds) {
  const placeholders = playIds.map(() => '?').join(',');
  const plays = db.prepare(`SELECT * FROM plays WHERE id IN (${placeholders})`).all(...playIds);
  return plays.map(p => ({
    ...p,
    routes: db.prepare(`SELECT * FROM routes WHERE playId = ? ORDER BY sortOrder, id`).all(p.id)
  })).filter(p => p.routes.length > 0);
}

function buildRouteQuestions(play, difficulty) {
  const questions = [];
  for (const route of play.routes) {
    if (route.routeName) {
      questions.push({
        type: 'route_name',
        playId: play.id,
        playName: play.playName,
        formation: play.formation,
        question: `In "${play.playName}", what route does the ${route.position} run?`,
        answer: route.routeName,
        explanation: route.responsibility || `The ${route.position} runs a ${route.routeName}${route.depth ? ` at ${route.depth}` : ''}.`
      });
    }
    if (difficulty !== 'beginner' && route.depth) {
      questions.push({
        type: 'route_depth',
        playId: play.id,
        playName: play.playName,
        formation: play.formation,
        question: `In "${play.playName}", at what depth does the ${route.position} break their route?`,
        answer: route.depth,
        explanation: `The ${route.position} runs a ${route.routeName} at ${route.depth}.`
      });
    }
    if (difficulty === 'advanced' && route.responsibility && route.responsibility.length > 20) {
      questions.push({
        type: 'responsibility',
        playId: play.id,
        playName: play.playName,
        formation: play.formation,
        question: `What is the primary responsibility of the ${route.position} in "${play.playName}"?`,
        answer: route.responsibility,
        explanation: route.responsibility
      });
    }
  }
  return questions;
}

// GET /api/quiz/generate
router.get('/generate', (req, res) => {
  const { mode = 'individual', playIds, count = 10, difficulty = 'intermediate' } = req.query;

  try {
    let ids;
    if (playIds) {
      ids = playIds.split(',').map(Number).filter(Boolean);
    } else {
      const all = db.prepare(`SELECT id FROM plays`).all();
      ids = all.map(p => p.id);
    }

    if (ids.length === 0) return res.json({ questions: [], message: 'No plays available. Upload notebook photos first.' });

    const plays = getPlaysForQuiz(ids);
    if (plays.length === 0) return res.json({ questions: [], message: 'Selected plays have no route data.' });

    let questions = [];

    if (mode === 'individual' || mode === 'speed') {
      for (const play of plays) {
        questions.push(...buildRouteQuestions(play, difficulty));
      }
    } else if (mode === 'mixed') {
      for (const play of plays) {
        questions.push({
          type: 'full_play',
          playId: play.id,
          playName: play.playName,
          formation: play.formation,
          question: `Formation: "${play.formation || 'Unknown'}"\n\nName this play AND list what each position runs (format: "Play Name — Z: Route, X: Route...").`,
          answer: play.playName,
          routes: play.routes.map(r => ({ position: r.position, routeName: r.routeName, depth: r.depth })),
          explanation: `This is "${play.playName}". Routes: ${play.routes.map(r => `${r.position}: ${r.routeName}${r.depth ? ` (${r.depth})` : ''}`).join(', ')}`
        });

        if (play.coverageType) {
          questions.push({
            type: 'coverage_choice',
            playId: play.id,
            playName: play.playName,
            formation: play.formation,
            question: `What coverage type is "${play.playName}" designed to attack?`,
            answer: play.coverageType,
            explanation: `"${play.playName}" is designed against ${play.coverageType}.`
          });
        }
      }

      if (plays.length >= 2) {
        const [a, b] = shuffle(plays);
        const aRoute = a.routes[0];
        const bRoute = b.routes.find(r => r.position === aRoute?.position) || b.routes[0];
        if (aRoute && bRoute) {
          questions.push({
            type: 'comparison',
            playId: a.id,
            playName: a.playName,
            formation: a.formation,
            question: `Compare: In "${a.playName}" the ${aRoute.position} runs a ${aRoute.routeName}.\n\nIn "${b.playName}", what does the ${bRoute.position} run?`,
            answer: bRoute.routeName,
            explanation: `In "${b.playName}", the ${bRoute.position} runs a ${bRoute.routeName}${bRoute.depth ? ` at ${bRoute.depth}` : ''}.`
          });
        }
      }
    }

    questions = shuffle(questions).slice(0, parseInt(count));
    res.json({ questions, total: questions.length });
  } catch (err) {
    console.error('Quiz generate error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/quiz/results
router.post('/results', (req, res) => {
  try {
    const { quizMode, score, totalQuestions, plays, missed } = req.body;

    const result = db.prepare(`
      INSERT INTO quiz_results (quizMode, score, totalQuestions, plays)
      VALUES (?, ?, ?, ?)
    `).run(quizMode, score, totalQuestions, JSON.stringify(plays || []));

    if (Array.isArray(missed) && missed.length > 0) {
      const insertMissed = db.prepare(`
        INSERT INTO quiz_missed (resultId, playId, playName, questionText, userAnswer, correctAnswer)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      for (const m of missed) {
        insertMissed.run(result.lastInsertRowid, m.playId || null, m.playName || '', m.questionText || '', m.userAnswer || '', m.correctAnswer || '');
      }
    }

    res.json({ success: true, resultId: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/quiz/stats
router.get('/stats', (req, res) => {
  try {
    const results = db.prepare(`
      SELECT quizMode, AVG(CAST(score AS REAL) / totalQuestions * 100) AS avgPct,
        COUNT(*) AS attempts, SUM(score) AS totalCorrect, SUM(totalQuestions) AS totalQ
      FROM quiz_results
      GROUP BY quizMode
    `).all();

    const recentResults = db.prepare(`
      SELECT * FROM quiz_results ORDER BY dateCompleted DESC LIMIT 10
    `).all();

    const missedPlays = db.prepare(`
      SELECT playName, COUNT(*) AS missCount
      FROM quiz_missed
      GROUP BY playName
      ORDER BY missCount DESC
      LIMIT 10
    `).all();

    const totalQuizzes = db.prepare(`SELECT COUNT(*) AS count FROM quiz_results`).get();

    res.json({ results, recentResults, missedPlays, totalQuizzes: totalQuizzes.count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
