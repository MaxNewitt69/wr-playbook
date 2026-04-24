import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import axios from 'axios';
import './QuizCenter.css';

const MODES = {
  individual: { label: 'Individual Routes', icon: '🎯', color: 'blue', desc: 'Test specific route assignments, depths, and responsibilities' },
  mixed: { label: 'Mixed Plays', icon: '🔀', color: 'purple', desc: 'Compare plays, name formations, and make coverage decisions' },
  speed: { label: 'Speed Drill', icon: '⚡', color: 'yellow', desc: '30 seconds per question — rapid-fire route recognition' }
};

const DIFFICULTIES = {
  beginner: 'Beginner (route names only)',
  intermediate: 'Intermediate (routes + depths)',
  advanced: 'Advanced (full responsibilities)'
};

export default function QuizCenter() {
  const [searchParams] = useSearchParams();
  const [view, setView] = useState('setup'); // setup | quiz | results | stats
  const [mode, setMode] = useState(searchParams.get('mode') || 'individual');
  const [difficulty, setDifficulty] = useState('intermediate');
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(0);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState(null); // null | { correct, explanation }
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState([]);
  const [timeLeft, setTimeLeft] = useState(30);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState(null);
  const timerRef = useRef(null);
  const answerRef = useRef(null);

  const playIds = searchParams.get('playIds');

  const fetchStats = useCallback(() => {
    axios.get('/api/quiz/stats').then(r => setStats(r.data)).catch(console.error);
  }, []);

  useEffect(() => {
    if (view === 'stats') fetchStats();
  }, [view, fetchStats]);

  const startQuiz = async () => {
    setLoading(true);
    try {
      const params = { mode, difficulty, count: 10 };
      if (playIds) params.playIds = playIds;
      const res = await axios.get('/api/quiz/generate', { params });
      if (!res.data.questions || res.data.questions.length === 0) {
        alert(res.data.message || 'No questions available. Upload plays first.');
        return;
      }
      setQuestions(res.data.questions);
      setCurrent(0);
      setScore(0);
      setMissed([]);
      setAnswer('');
      setFeedback(null);
      setTimeLeft(30);
      setView('quiz');
    } catch (err) {
      alert('Failed to generate quiz. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Speed drill timer
  useEffect(() => {
    if (view !== 'quiz' || mode !== 'speed' || feedback !== null) return;
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          submitAnswer('', true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [view, mode, current, feedback]);

  const submitAnswer = (userAns, timedOut = false) => {
    if (feedback !== null) return;
    clearInterval(timerRef.current);
    const q = questions[current];
    const ua = (timedOut ? '' : userAns || answer).trim().toLowerCase();
    const correct = q.answer.trim().toLowerCase();

    const isCorrect = ua.length > 0 && (
      ua === correct ||
      correct.includes(ua) ||
      ua.includes(correct.split('/')[0]) ||
      levenshtein(ua, correct) <= 2
    );

    setFeedback({ correct: isCorrect, timedOut, explanation: q.explanation, correctAnswer: q.answer });
    if (isCorrect) {
      setScore(s => s + 1);
    } else {
      setMissed(m => [...m, { playId: q.playId, playName: q.playName, questionText: q.question, userAnswer: userAns || answer, correctAnswer: q.answer }]);
    }
  };

  const nextQuestion = () => {
    if (current + 1 >= questions.length) {
      finishQuiz();
    } else {
      setCurrent(c => c + 1);
      setAnswer('');
      setFeedback(null);
      setTimeLeft(30);
      setTimeout(() => answerRef.current?.focus(), 100);
    }
  };

  const finishQuiz = async () => {
    try {
      await axios.post('/api/quiz/results', {
        quizMode: mode,
        score: score + (feedback?.correct ? 0 : 0),
        totalQuestions: questions.length,
        plays: [...new Set(questions.map(q => q.playId).filter(Boolean))],
        missed
      });
    } catch {}
    setView('results');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      if (feedback === null) submitAnswer(answer);
      else nextQuestion();
    }
  };

  const q = questions[current];

  return (
    <div className="quiz-page">
      {view === 'setup' && (
        <div className="quiz-setup">
          <div className="quiz-setup-header">
            <h1 className="page-title">Quiz Center</h1>
            <button className="btn btn-ghost btn-sm" onClick={() => setView('stats')}>📊 Stats</button>
          </div>

          <div className="mode-grid">
            {Object.entries(MODES).map(([key, m]) => (
              <button
                key={key}
                className={`mode-card mode-${m.color}${mode === key ? ' selected' : ''}`}
                onClick={() => setMode(key)}
              >
                <div className="mode-icon">{m.icon}</div>
                <div className="mode-label">{m.label}</div>
                <div className="mode-desc">{m.desc}</div>
                {mode === key && <div className="mode-check">✓</div>}
              </button>
            ))}
          </div>

          <div className="setup-options card">
            <h3 className="setup-options-title">Difficulty</h3>
            <div className="difficulty-options">
              {Object.entries(DIFFICULTIES).map(([key, label]) => (
                <label key={key} className={`difficulty-option${difficulty === key ? ' selected' : ''}`}>
                  <input type="radio" name="difficulty" value={key} checked={difficulty === key} onChange={() => setDifficulty(key)} />
                  {label}
                </label>
              ))}
            </div>
          </div>

          {playIds && (
            <div className="setup-notice">
              Quizzing specific play(s) from your library
            </div>
          )}

          <button className="btn btn-primary btn-lg start-btn" onClick={startQuiz} disabled={loading}>
            {loading ? <><div className="spinner" style={{ width: 20, height: 20, borderWidth: 2 }} /> Generating...</> : `Start ${MODES[mode].label} →`}
          </button>
        </div>
      )}

      {view === 'quiz' && q && (
        <div className="quiz-active">
          <div className="quiz-progress-bar">
            <div className="quiz-progress-fill" style={{ width: `${(current / questions.length) * 100}%` }} />
          </div>

          <div className="quiz-top-bar">
            <div className="quiz-counter">{current + 1} / {questions.length}</div>
            <div className="quiz-score-live">Score: {score}</div>
            {mode === 'speed' && feedback === null && (
              <div className={`quiz-timer${timeLeft <= 10 ? ' urgent' : ''}`}>
                ⏱ {timeLeft}s
              </div>
            )}
          </div>

          <div className="quiz-question-card card">
            <div className="quiz-question-meta">
              {q.formation && <span className="badge badge-blue">{q.formation}</span>}
              {q.playName && <span className="badge badge-gray">{q.playName}</span>}
            </div>
            <p className="quiz-question-text">{q.question}</p>

            {q.type === 'full_play' && q.routes && (
              <div className="quiz-routes-hint">
                <div className="quiz-hint-label">Positions involved:</div>
                <div className="quiz-hint-positions">
                  {q.routes.map((r, i) => <span key={i} className="position-badge">{r.position}</span>)}
                </div>
              </div>
            )}

            {feedback === null ? (
              <div className="quiz-answer-area">
                <input
                  ref={answerRef}
                  className="input quiz-answer-input"
                  type="text"
                  placeholder="Type your answer..."
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  onKeyDown={handleKeyDown}
                  autoFocus
                />
                <button className="btn btn-primary" onClick={() => submitAnswer(answer)} disabled={!answer.trim()}>
                  Submit
                </button>
              </div>
            ) : (
              <div className={`quiz-feedback${feedback.correct ? ' correct' : ' incorrect'}`}>
                <div className="feedback-header">
                  <span className="feedback-icon">{feedback.correct ? '✅' : feedback.timedOut ? '⏰' : '❌'}</span>
                  <strong className="feedback-label">
                    {feedback.correct ? 'Correct!' : feedback.timedOut ? 'Time\'s up!' : 'Not quite'}
                  </strong>
                </div>
                {!feedback.correct && (
                  <div className="feedback-correct">
                    <span className="feedback-correct-label">Correct answer:</span>
                    <strong>{feedback.correctAnswer}</strong>
                  </div>
                )}
                {feedback.explanation && (
                  <p className="feedback-explanation">{feedback.explanation}</p>
                )}
                <button className="btn btn-primary" onClick={nextQuestion} autoFocus>
                  {current + 1 < questions.length ? 'Next Question →' : 'See Results →'}
                </button>
              </div>
            )}
          </div>

          <button className="btn btn-ghost btn-sm quiz-quit" onClick={() => { clearInterval(timerRef.current); setView('setup'); }}>
            Quit Quiz
          </button>
        </div>
      )}

      {view === 'results' && (
        <div className="quiz-results">
          <div className="results-score-card card">
            <div className="results-score-circle" data-pct={Math.round((score / questions.length) * 100)}>
              <div className="score-number">{score}<span>/{questions.length}</span></div>
              <div className="score-pct">{Math.round((score / questions.length) * 100)}%</div>
            </div>
            <div className="results-grade">{getGrade(score, questions.length)}</div>
          </div>

          {missed.length > 0 && (
            <div className="card missed-section">
              <h3 className="section-title">Missed Questions</h3>
              <div className="missed-questions">
                {missed.map((m, i) => (
                  <div key={i} className="missed-question-item">
                    <div className="missed-q-header">
                      <span className="badge badge-red">Missed</span>
                      {m.playName && <span className="badge badge-gray">{m.playName}</span>}
                    </div>
                    <p className="missed-q-text">{m.questionText}</p>
                    <div className="missed-q-answers">
                      <div className="missed-user-answer"><span className="answer-label">Your answer:</span> {m.userAnswer || '(no answer)'}</div>
                      <div className="missed-correct-answer"><span className="answer-label">Correct:</span> {m.correctAnswer}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="results-actions">
            <button className="btn btn-secondary" onClick={startQuiz}>Retry Quiz</button>
            <button className="btn btn-ghost" onClick={() => setView('setup')}>Change Mode</button>
            <Link to="/library" className="btn btn-ghost">Back to Library</Link>
          </div>
        </div>
      )}

      {view === 'stats' && stats && (
        <div className="quiz-stats">
          <div className="stats-header">
            <h1 className="page-title">Quiz Statistics</h1>
            <button className="btn btn-ghost btn-sm" onClick={() => setView('setup')}>← Back</button>
          </div>

          <div className="stats-grid">
            <div className="card stat-card-big">
              <div className="stat-card-big-value">{stats.totalQuizzes}</div>
              <div className="stat-card-big-label">Total Quizzes</div>
            </div>
            {stats.results.map((r, i) => (
              <div key={i} className="card stat-card-big">
                <div className="stat-card-big-value">{Math.round(r.avgPct)}%</div>
                <div className="stat-card-big-label">{MODES[r.quizMode]?.label || r.quizMode} Avg</div>
              </div>
            ))}
          </div>

          {stats.missedPlays.length > 0 && (
            <div className="card">
              <h3 className="section-title">Most Missed Plays</h3>
              <div className="missed-plays-list">
                {stats.missedPlays.map((p, i) => (
                  <div key={i} className="missed-play-row">
                    <span className="missed-play-rank">#{i+1}</span>
                    <span className="missed-play-name">{p.playName || 'Unknown'}</span>
                    <span className="badge badge-red">{p.missCount}x</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {stats.recentResults.length > 0 && (
            <div className="card">
              <h3 className="section-title">Recent Quizzes</h3>
              <table className="stats-table">
                <thead>
                  <tr><th>Mode</th><th>Score</th><th>%</th><th>Date</th></tr>
                </thead>
                <tbody>
                  {stats.recentResults.map((r, i) => (
                    <tr key={i}>
                      <td>{MODES[r.quizMode]?.label || r.quizMode}</td>
                      <td>{r.score}/{r.totalQuestions}</td>
                      <td><span className={`badge ${getPctBadge(r.score, r.totalQuestions)}`}>{Math.round((r.score/r.totalQuestions)*100)}%</span></td>
                      <td className="stats-date">{new Date(r.dateCompleted).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function getGrade(score, total) {
  const pct = (score / total) * 100;
  if (pct >= 90) return '🏆 Excellent!';
  if (pct >= 75) return '💪 Good work!';
  if (pct >= 60) return '📚 Keep studying';
  return '🔄 Review those plays';
}

function getPctBadge(score, total) {
  const pct = (score / total) * 100;
  if (pct >= 80) return 'badge-green';
  if (pct >= 60) return 'badge-yellow';
  return 'badge-red';
}

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => i === 0 ? j : j === 0 ? i : 0));
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = a[i-1] === b[j-1] ? dp[i-1][j-1] : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]);
  return dp[m][n];
}
