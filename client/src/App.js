import React from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink, useLocation } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import PlayLibrary from './pages/PlayLibrary';
import PlayDetail from './pages/PlayDetail';
import QuizCenter from './pages/QuizCenter';
import UploadPage from './pages/UploadPage';
import TermsPage from './pages/TermsPage';
import './App.css';

function NavItem({ to, icon, label }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
    >
      <span className="nav-icon">{icon}</span>
      <span className="nav-label">{label}</span>
    </NavLink>
  );
}

function Layout({ children }) {
  return (
    <div className="app-layout">
      <nav className="app-nav">
        <div className="nav-logo">
          <span className="nav-logo-icon">🏈</span>
          <span className="nav-logo-text">WR Playbook</span>
        </div>
        <div className="nav-links">
          <NavItem to="/" icon="⚡" label="Dashboard" />
          <NavItem to="/library" icon="📋" label="Play Library" />
          <NavItem to="/quiz" icon="🧠" label="Quiz Center" />
          <NavItem to="/upload" icon="📷" label="Upload Plays" />
          <NavItem to="/terms" icon="📖" label="Terms" />
        </div>
      </nav>
      <main className="app-main">{children}</main>
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/library" element={<PlayLibrary />} />
          <Route path="/library/:id" element={<PlayDetail />} />
          <Route path="/quiz" element={<QuizCenter />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/terms" element={<TermsPage />} />
        </Routes>
      </Layout>
    </Router>
  );
}
