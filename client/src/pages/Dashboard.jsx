import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import './Dashboard.css';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [recentPlays, setRecentPlays] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      axios.get('/api/quiz/stats'),
      axios.get('/api/plays?limit=5')
    ]).then(([statsRes, playsRes]) => {
      setStats(statsRes.data);
      setRecentPlays(playsRes.data.plays || []);
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const totalPlays = recentPlays.length > 0 ? null : 0;

  if (loading) return (
    <div className="page-loading"><div className="spinner" /></div>
  );

  const quizStats = stats?.results || [];
  const totalQuizzes = stats?.totalQuizzes || 0;
  const missedPlays = stats?.missedPlays || [];

  const getAvgPct = (mode) => {
    const r = quizStats.find(s => s.quizMode === mode);
    return r ? Math.round(r.avgPct) : null;
  };

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <div>
          <h1 className="dashboard-title">Dashboard</h1>
          <p className="dashboard-sub">Your WR playbook study hub</p>
        </div>
        <Link to="/upload" className="btn btn-primary btn-lg">
          + Upload Plays
        </Link>
      </div>

      <div className="stat-grid">
        <StatCard
          icon="📋"
          label="Total Plays"
          value={stats?.recentResults?.[0] ? '—' : 'Upload to start'}
          link="/library"
          linkLabel="View Library"
          accent="blue"
        />
        <StatCard
          icon="🧠"
          label="Quizzes Taken"
          value={totalQuizzes}
          accent="purple"
        />
        <StatCard
          icon="✅"
          label="Individual Avg"
          value={getAvgPct('individual') !== null ? `${getAvgPct('individual')}%` : '—'}
          accent="green"
        />
        <StatCard
          icon="⚡"
          label="Speed Drill Avg"
          value={getAvgPct('speed') !== null ? `${getAvgPct('speed')}%` : '—'}
          accent="yellow"
        />
      </div>

      <div className="dashboard-grid">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Plays</h2>
            <Link to="/library" className="btn btn-ghost btn-sm">View All</Link>
          </div>
          {recentPlays.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📷</div>
              <h3>No plays yet</h3>
              <p>Upload notebook photos to get started building your playbook.</p>
              <Link to="/upload" className="btn btn-primary" style={{ marginTop: 16 }}>Upload First Play</Link>
            </div>
          ) : (
            <div className="play-list">
              {recentPlays.map(play => (
                <Link to={`/library/${play.id}`} key={play.id} className="play-list-item">
                  <div className="play-list-info">
                    <span className="play-list-name">{play.playName}</span>
                    <div className="play-list-meta">
                      {play.formation && <span className="tag">{play.formation}</span>}
                      {play.coverageType && <span className="tag">{play.coverageType}</span>}
                    </div>
                  </div>
                  <span className="play-list-routes">{play.routeCount} routes →</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Weak Areas</h2>
            <Link to="/quiz" className="btn btn-ghost btn-sm">Take Quiz</Link>
          </div>
          {missedPlays.length === 0 ? (
            <div className="empty-state" style={{ padding: '30px 20px' }}>
              <div className="empty-icon">🏆</div>
              <h3>No quiz data yet</h3>
              <p>Take quizzes to track your weak spots.</p>
            </div>
          ) : (
            <div className="missed-list">
              {missedPlays.map((p, i) => (
                <div key={i} className="missed-item">
                  <span className="missed-name">{p.playName || 'Unknown play'}</span>
                  <span className="badge badge-red">{p.missCount}x missed</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card quiz-modes-card">
        <h2 className="card-title" style={{ marginBottom: 16 }}>Quick Start</h2>
        <div className="quiz-mode-grid">
          <QuizModeCard
            title="Individual Routes"
            desc="Test your knowledge of specific route assignments in each play"
            icon="🎯"
            color="blue"
            mode="individual"
          />
          <QuizModeCard
            title="Mixed Plays"
            desc="Compare routes across plays, name formations, and scenario decisions"
            icon="🔀"
            color="purple"
            mode="mixed"
          />
          <QuizModeCard
            title="Speed Drill"
            desc="Rapid-fire 30-second questions to build route recognition reflex"
            icon="⚡"
            color="yellow"
            mode="speed"
          />
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, link, linkLabel, accent }) {
  const content = (
    <div className={`stat-card stat-card-${accent}`}>
      <div className="stat-icon">{icon}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
      {linkLabel && <div className="stat-link">{linkLabel} →</div>}
    </div>
  );
  return link ? <Link to={link} style={{ textDecoration: 'none' }}>{content}</Link> : content;
}

function QuizModeCard({ title, desc, icon, color, mode }) {
  return (
    <Link to={`/quiz?mode=${mode}`} className={`quiz-mode-card quiz-mode-${color}`}>
      <div className="quiz-mode-icon">{icon}</div>
      <div className="quiz-mode-title">{title}</div>
      <div className="quiz-mode-desc">{desc}</div>
    </Link>
  );
}
