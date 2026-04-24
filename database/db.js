const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'playbook.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`PRAGMA journal_mode = WAL`);
db.exec(`PRAGMA foreign_keys = ON`);

db.exec(`
  CREATE TABLE IF NOT EXISTS plays (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    playName TEXT NOT NULL,
    formation TEXT DEFAULT '',
    coverageType TEXT DEFAULT '',
    imageUrl TEXT DEFAULT '',
    extractedData TEXT DEFAULT '',
    dateAdded DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS routes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    playId INTEGER NOT NULL,
    position TEXT DEFAULT '',
    routeName TEXT DEFAULT '',
    depth TEXT DEFAULT '',
    responsibility TEXT DEFAULT '',
    sortOrder INTEGER DEFAULT 0,
    FOREIGN KEY (playId) REFERENCES plays(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    playId INTEGER NOT NULL UNIQUE,
    noteText TEXT DEFAULT '',
    dateEdited DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (playId) REFERENCES plays(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS quiz_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quizMode TEXT NOT NULL,
    score INTEGER NOT NULL,
    totalQuestions INTEGER NOT NULL,
    plays TEXT DEFAULT '',
    dateCompleted DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS quiz_missed (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    resultId INTEGER NOT NULL,
    playId INTEGER,
    playName TEXT DEFAULT '',
    questionText TEXT DEFAULT '',
    userAnswer TEXT DEFAULT '',
    correctAnswer TEXT DEFAULT '',
    FOREIGN KEY (resultId) REFERENCES quiz_results(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS terms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    term TEXT NOT NULL UNIQUE,
    description TEXT DEFAULT '',
    dateAdded DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Helper: run a query that returns all rows
db.queryAll = (sql, ...params) => {
  const stmt = db.prepare(sql);
  return stmt.all(...params);
};

// Helper: run a query that returns one row
db.queryOne = (sql, ...params) => {
  const stmt = db.prepare(sql);
  return stmt.get(...params);
};

// Helper: run a statement (INSERT/UPDATE/DELETE)
db.run = (sql, ...params) => {
  const stmt = db.prepare(sql);
  return stmt.run(...params);
};

module.exports = db;
