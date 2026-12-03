'use strict';
/**
 * File-backed JSON store with atomic writes.
 * Single process, no external services — keeps the deploy sandbox happy.
 */
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

let db = null;
let writing = false;
let dirty = false;

function seed() {
  return {
    v: 1,
    projects: [],
    workspaces: {},
    counters: { builds: 0, sites: 0, tweaks: 0 },
    createdAt: Date.now(),
  };
}

function load() {
  if (db) return db;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (e) { /* ignore */ }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw.replace(/^\uFEFF/, ''));
    db = Object.assign(seed(), parsed);
    if (!Array.isArray(db.projects)) db.projects = [];
    if (!db.workspaces) db.workspaces = {};
    if (!db.counters) db.counters = { builds: 0, sites: 0, tweaks: 0 };
  } catch (e) {
    db = seed();
  }
  return db;
}

function flush() {
  if (!db) return;
  if (writing) { dirty = true; return; }
  writing = true;
  dirty = false;
  const tmp = DB_FILE + '.tmp';
  const payload = JSON.stringify(db);
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(tmp, payload, 'utf8');
    fs.renameSync(tmp, DB_FILE);
  } catch (e) {
    // Retry once via direct write (some sandboxes dislike rename across mounts)
    try { fs.writeFileSync(DB_FILE, payload, 'utf8'); } catch (e2) { /* give up quietly */ }
  } finally {
    writing = false;
    if (dirty) flush();
  }
}

function get() { return load(); }
function save() { flush(); }

module.exports = { get, save, DB_FILE, DATA_DIR };
