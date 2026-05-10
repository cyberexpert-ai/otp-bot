const fs = require('fs');
const path = require('path');
const config = require('./config');

const DB_FILE = path.join(config.DATA_DIR, 'db.json');

// Ensure data dir exists
if (!fs.existsSync(config.DATA_DIR)) fs.mkdirSync(config.DATA_DIR, { recursive: true });
if (!fs.existsSync(config.NUMBERS_DIR)) fs.mkdirSync(config.NUMBERS_DIR, { recursive: true });

// Default DB structure
const DEFAULT_DB = {
  // userId -> { numberId, number, country, service, provider, assignedAt, status }
  userAssignments: {},
  // numberId -> { number, country, service, provider, orderId, userId, status, createdAt }
  numbers: {},
  // stats
  stats: { totalBought: 0, totalOtpReceived: 0, totalUsers: 0 },
  // provider settings
  settings: { activeProvider: '5sim' }
};

function loadDB() {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2));
    return { ...DEFAULT_DB };
  }
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch {
    return { ...DEFAULT_DB };
  }
}

function saveDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

// ─── User Assignment ────────────────────────────────────────────────────────

function getUserAssignment(userId) {
  const db = loadDB();
  return db.userAssignments[userId] || null;
}

function setUserAssignment(userId, data) {
  const db = loadDB();
  db.userAssignments[userId] = { ...data, assignedAt: Date.now() };
  saveDB(db);
}

function clearUserAssignment(userId) {
  const db = loadDB();
  delete db.userAssignments[userId];
  saveDB(db);
}

function getActiveAssignments() {
  const db = loadDB();
  return Object.entries(db.userAssignments)
    .filter(([, v]) => v.status === 'waiting')
    .map(([userId, data]) => ({ userId, ...data }));
}

// ─── Numbers ────────────────────────────────────────────────────────────────

function saveNumber(numberId, data) {
  const db = loadDB();
  if (!db.numbers) db.numbers = {};
  db.numbers[numberId] = { ...data, createdAt: Date.now() };
  db.stats.totalBought = (db.stats.totalBought || 0) + 1;
  saveDB(db);
}

function getNumber(numberId) {
  const db = loadDB();
  return db.numbers?.[numberId] || null;
}

function updateNumberStatus(numberId, status, extra = {}) {
  const db = loadDB();
  if (db.numbers?.[numberId]) {
    db.numbers[numberId] = { ...db.numbers[numberId], status, ...extra };
    saveDB(db);
  }
}

// ─── Country Files ──────────────────────────────────────────────────────────

function saveNumberToFile(country, number) {
  const filePath = path.join(config.NUMBERS_DIR, `${country}.txt`);
  const existing = fs.existsSync(filePath)
    ? fs.readFileSync(filePath, 'utf8').split('\n').filter(Boolean)
    : [];
  if (!existing.includes(number)) {
    existing.push(number);
    fs.writeFileSync(filePath, existing.join('\n') + '\n');
  }
}

function getCountryFile(country) {
  const filePath = path.join(config.NUMBERS_DIR, `${country}.txt`);
  if (!fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath, 'utf8');
}

function listCountryFiles() {
  if (!fs.existsSync(config.NUMBERS_DIR)) return [];
  return fs.readdirSync(config.NUMBERS_DIR)
    .filter(f => f.endsWith('.txt'))
    .map(f => f.replace('.txt', ''));
}

// ─── Stats ───────────────────────────────────────────────────────────────────

function incrementOtpCount() {
  const db = loadDB();
  db.stats.totalOtpReceived = (db.stats.totalOtpReceived || 0) + 1;
  saveDB(db);
}

function getStats() {
  const db = loadDB();
  const assignments = Object.values(db.userAssignments || {});
  return {
    ...db.stats,
    activeAssignments: assignments.filter(a => a.status === 'waiting').length,
    totalAssignments: assignments.length,
    savedCountries: listCountryFiles().length,
  };
}

// ─── Settings ────────────────────────────────────────────────────────────────

function getActiveProvider() {
  const db = loadDB();
  return db.settings?.activeProvider || '5sim';
}

function setActiveProvider(provider) {
  const db = loadDB();
  if (!db.settings) db.settings = {};
  db.settings.activeProvider = provider;
  saveDB(db);
}

module.exports = {
  getUserAssignment,
  setUserAssignment,
  clearUserAssignment,
  getActiveAssignments,
  saveNumber,
  getNumber,
  updateNumberStatus,
  saveNumberToFile,
  getCountryFile,
  listCountryFiles,
  incrementOtpCount,
  getStats,
  getActiveProvider,
  setActiveProvider,
};
