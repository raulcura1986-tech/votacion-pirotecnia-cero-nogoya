const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');
const config = require('./config');
const { hashPassword } = require('./utils/security');

const POLL = {
  title: 'Votación sobre pirotecnia cero en Nogoyá',
  question: '¿Estás de acuerdo con implementar “Pirotecnia Cero” en la ciudad de Nogoyá?',
  description: 'Esto significa no permitir pirotecnia de ningún tipo, ni con sonido ni con luces.',
  options: ['Sí', 'No', 'No me interesa']
};

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function now() {
  return new Date().toISOString();
}

function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY,
      title TEXT NOT NULL,
      question TEXT NOT NULL,
      description TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      vote_round TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS options (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      text TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      option_id INTEGER NOT NULL,
      ip_hash TEXT NOT NULL,
      user_agent_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (option_id) REFERENCES options(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS admin_credentials (
      id INTEGER PRIMARY KEY,
      username TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_votes_option_id ON votes(option_id);
    CREATE INDEX IF NOT EXISTS idx_votes_created_at ON votes(created_at);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_votes_one_device ON votes(ip_hash, user_agent_hash);
  `);

  const settingColumns = db.prepare('PRAGMA table_info(settings)').all().map((column) => column.name);
  if (!settingColumns.includes('vote_round')) {
    db.exec('ALTER TABLE settings ADD COLUMN vote_round TEXT');
    db.prepare('UPDATE settings SET vote_round = ? WHERE vote_round IS NULL').run(now());
  }

  const seed = db.transaction(() => {
    const timestamp = now();
    db.prepare(`
      INSERT OR IGNORE INTO settings (id, title, question, description, is_active, vote_round, created_at, updated_at)
      VALUES (1, @title, @question, @description, 1, @voteRound, @createdAt, @updatedAt)
    `).run({
      title: POLL.title,
      question: POLL.question,
      description: POLL.description,
      voteRound: timestamp,
      createdAt: timestamp,
      updatedAt: timestamp
    });

    const optionCount = db.prepare('SELECT COUNT(*) AS count FROM options').get().count;
    if (optionCount === 0) {
      const insertOption = db.prepare('INSERT INTO options (text) VALUES (?)');
      for (const option of POLL.options) {
        insertOption.run(option);
      }
    }

    db.prepare(`
      INSERT OR IGNORE INTO admin_credentials (id, username, password_hash, created_at, updated_at)
      VALUES (1, @username, @passwordHash, @createdAt, @updatedAt)
    `).run({
      username: config.adminUser,
      passwordHash: hashPassword(config.adminPassword),
      createdAt: timestamp,
      updatedAt: timestamp
    });

    db.prepare(`
      UPDATE admin_credentials
      SET username = ?, updated_at = ?
      WHERE id = 1 AND username != ?
    `).run(config.adminUser, timestamp, config.adminUser);
  });

  seed();
}

initializeDatabase();

function ensureSettings() {
  const existing = db.prepare('SELECT * FROM settings WHERE id = 1').get();
  if (existing) return existing;

  const timestamp = now();
  db.prepare(`
    INSERT INTO settings (id, title, question, description, is_active, vote_round, created_at, updated_at)
    VALUES (1, @title, @question, @description, 1, @voteRound, @createdAt, @updatedAt)
  `).run({
    title: POLL.title,
    question: POLL.question,
    description: POLL.description,
    voteRound: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp
  });

  return db.prepare('SELECT * FROM settings WHERE id = 1').get();
}

function getSettings() {
  const settings = ensureSettings();
  if (!settings.vote_round) {
    const timestamp = now();
    db.prepare('UPDATE settings SET vote_round = ?, updated_at = ? WHERE id = 1').run(timestamp, timestamp);
    return ensureSettings();
  }
  return settings;
}

function getOptions() {
  return db.prepare('SELECT id, text FROM options ORDER BY id ASC').all();
}

function getOptionById(optionId) {
  return db.prepare('SELECT id, text FROM options WHERE id = ?').get(optionId);
}

function hasVote(ipHash, userAgentHash) {
  return Boolean(
    db.prepare(`
      SELECT id
      FROM votes
      WHERE ip_hash = ? AND user_agent_hash = ?
      LIMIT 1
    `).get(ipHash, userAgentHash)
  );
}

function createVote(optionId, ipHash, userAgentHash) {
  return db.prepare(`
    INSERT INTO votes (option_id, ip_hash, user_agent_hash, created_at)
    VALUES (?, ?, ?, ?)
  `).run(optionId, ipHash, userAgentHash, now());
}

function getResults() {
  const rows = db.prepare(`
    SELECT
      o.id,
      o.text,
      COUNT(v.id) AS count
    FROM options o
    LEFT JOIN votes v ON v.option_id = o.id
    GROUP BY o.id, o.text
    ORDER BY o.id ASC
  `).all();

  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const withPercentages = rows.map((row) => ({
    id: row.id,
    text: row.text,
    count: row.count,
    percentage: total === 0 ? 0 : Number(((row.count / total) * 100).toFixed(1))
  }));

  return {
    total,
    rows: withPercentages
  };
}

function setVotingActive(isActive) {
  db.prepare(`
    UPDATE settings
    SET is_active = ?, updated_at = ?
    WHERE id = 1
  `).run(isActive ? 1 : 0, now());
}

function resetVotes() {
  const reset = db.transaction(() => {
    const timestamp = now();
    db.prepare('DELETE FROM votes').run();
    db.prepare('UPDATE settings SET vote_round = ?, updated_at = ? WHERE id = 1').run(timestamp, timestamp);
  });

  reset();
}

function getAdminCredential() {
  const existing = db.prepare('SELECT * FROM admin_credentials WHERE id = 1').get();
  if (existing) return existing;

  const timestamp = now();
  db.prepare(`
    INSERT INTO admin_credentials (id, username, password_hash, created_at, updated_at)
    VALUES (1, @username, @passwordHash, @createdAt, @updatedAt)
  `).run({
    username: config.adminUser,
    passwordHash: hashPassword(config.adminPassword),
    createdAt: timestamp,
    updatedAt: timestamp
  });

  return db.prepare('SELECT * FROM admin_credentials WHERE id = 1').get();
}

function updateAdminPassword(password) {
  db.prepare(`
    UPDATE admin_credentials
    SET password_hash = ?, updated_at = ?
    WHERE id = 1
  `).run(hashPassword(password), now());
}

module.exports = {
  getAdminCredential,
  getSettings,
  getOptions,
  getOptionById,
  hasVote,
  createVote,
  getResults,
  setVotingActive,
  resetVotes,
  updateAdminPassword
};
