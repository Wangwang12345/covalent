'use strict';
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
let db = null;

function empty() {
  return { v: 1, conversations: [], projects: {}, counters: { builds: 0, messages: 0 }, createdAt: Date.now() };
}

function get() {
  if (db) return db;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  try {
    db = Object.assign(empty(), JSON.parse(fs.readFileSync(DB_FILE, 'utf8').replace(/^\uFEFF/, '')));
  } catch (e) {
    db = empty();
  }
  if (!Array.isArray(db.conversations)) db.conversations = [];
  if (!db.projects || typeof db.projects !== 'object') db.projects = {};
  if (!db.counters || typeof db.counters !== 'object') db.counters = { builds: 0, messages: 0 };
  return db;
}

function save() {
  if (!db) return;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db), 'utf8');
  fs.renameSync(tmp, DB_FILE);
}

module.exports = { get, save, DATA_DIR, DB_FILE };
