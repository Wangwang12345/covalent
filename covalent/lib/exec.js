'use strict';
/**
 * A deliberately small shell that performs REAL filesystem work inside a project
 * directory and returns the output a real shell would print.
 * Only the commands the agent actually issues are implemented.
 */
const fs = require('fs');
const path = require('path');

function safe(root, p) {
  const full = path.resolve(root, p || '.');
  if (!full.startsWith(path.resolve(root))) throw new Error('path escapes workspace');
  return full;
}

function walk(dir, base, out) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  entries = entries.filter((e) => e.name !== '.history');
  entries.sort((a, b) => (a.isDirectory() === b.isDirectory() ? a.name.localeCompare(b.name) : a.isDirectory() ? -1 : 1));
  for (const e of entries) {
    const rel = base ? base + '/' + e.name : e.name;
    if (e.isDirectory()) {
      out.push({ path: rel, dir: true });
      walk(path.join(dir, e.name), rel, out);
    } else {
      let size = 0;
      try { size = fs.statSync(path.join(dir, e.name)).size; } catch (e2) { /* ignore */ }
      out.push({ path: rel, dir: false, size });
    }
  }
}

function tree(root) {
  const acc = [];
  walk(root, '', acc);
  return acc;
}

function fmtSize(n) {
  if (n < 1024) return n + '';
  return (n / 1024).toFixed(1) + 'K';
}

function execOne(root, line) {
  const raw = String(line || '').trim();
  const argv = raw.split(/\s+/).filter(Boolean);
  const cmd = argv[0];

  try {
    if (cmd === 'pwd') return { out: '/workspace', code: 0 };

    if (cmd === 'ls') {
      const flags = argv.filter((a) => a.startsWith('-')).join('');
      const dirs = argv.filter((a) => !a.startsWith('-')).slice(1);

      const readDir = (dir) => {
        let ents = [];
        try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return null; }
        ents = ents.filter((e) => e.name !== '.history');
        return ents.sort((a, b) => (a.isDirectory() === b.isDirectory() ? a.name.localeCompare(b.name) : a.isDirectory() ? -1 : 1));
      };

      if (flags.includes('R')) {
        const out = [];
        (function walkDir(dir, rel) {
          const ents = readDir(dir);
          if (!ents) return;
          out.push('', (rel || '.') + ':');
          for (const e of ents) out.push(e.name + (e.isDirectory() ? '/' : ''));
          for (const e of ents) if (e.isDirectory()) walkDir(path.join(dir, e.name), rel ? rel + '/' + e.name : e.name);
        })(root, '');
        return { out: out.join('\n').replace(/^\n/, ''), code: 0 };
      }

      const target = dirs[0] || '.';
      const full = safe(root, target);
      const ents = readDir(full);
      if (!ents) return { out: 'ls: ' + target + ': No such file or directory', code: 1 };
      const lines = ents.map((e) => (e.isDirectory() ? e.name + '/' : e.name));
      if (flags.includes('a')) lines.unshift('..', '.');
      return { out: lines.join('\n'), code: 0 };
    }

    if (cmd === 'mkdir') {
      const dirs = argv.filter((a) => !a.startsWith('-'));
      for (const d of dirs.slice(1)) fs.mkdirSync(safe(root, d), { recursive: true });
      return { out: '', code: 0 };
    }

    if (cmd === 'wc') {
      const flags = argv[1] || '';
      const files = argv.slice(2);
      const useChars = flags.includes('c');
      let total = 0;
      const lines = [];
      for (const f of files) {
        const full = safe(root, f);
        if (!fs.existsSync(full)) { lines.push('wc: ' + f + ': No such file or directory'); continue; }
        const buf = fs.readFileSync(full);
        const n = useChars ? buf.length : buf.toString('utf8').split('\n').length - 1;
        total += n;
        lines.push(String(n).padStart(7) + ' ' + f);
      }
      if (files.length > 1) lines.push(String(total).padStart(7) + ' total');
      return { out: lines.join('\n'), code: 0 };
    }

    if (cmd === 'grep') {
      const args = argv.slice(1);
      let count = false;
      const rest = [];
      for (const a of args) { if (a === '-c' || a === '--count') count = true; else rest.push(a); }
      const pattern = (rest[0] || '').replace(/^["']|["']$/g, '');
      const files = rest.slice(1);
      let total = 0;
      const lines = [];
      for (const f of files) {
        const full = safe(root, f);
        if (!fs.existsSync(full)) { lines.push('grep: ' + f + ': No such file'); continue; }
        const txt = fs.readFileSync(full, 'utf8');
        const re = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
        const hits = txt.match(re) || [];
        total += hits.length;
        if (count) lines.push(f + ':' + hits.length);
      }
      if (count) return { out: files.length === 1 ? String(total) : lines.join('\n'), code: total ? 0 : 1 };
      return { out: String(total), code: total ? 0 : 1 };
    }

    if (cmd === 'cat') {
      const f = argv[1];
      const full = safe(root, f);
      if (!fs.existsSync(full)) return { out: 'cat: ' + f + ': No such file or directory', code: 1 };
      return { out: fs.readFileSync(full, 'utf8'), code: 0 };
    }

    return { out: 'sh: ' + cmd + ': command not found', code: 127 };
  } catch (e) {
    return { out: 'sh: ' + (e && e.message ? e.message : 'error'), code: 1 };
  }
}

function filterStage(stage, out) {
  const a = stage.split(/\s+/).filter(Boolean);
  const lines = out ? String(out).split('\n') : [];
  const num = () => {
    // accepts `tail -1`, `tail -n 1`, `tail -n1`, `head 5`
    const cand = a.slice(1).find((x) => /^-?\d+$/.test(x));
    if (cand) return Math.abs(parseInt(cand, 10));
    const nIdx = a.indexOf('-n');
    if (nIdx >= 0 && /^\d+$/.test(a[nIdx + 1] || '')) return parseInt(a[nIdx + 1], 10);
    const glued = a.find((x) => /^-n\d+$/.test(x));
    if (glued) return parseInt(glued.slice(2), 10);
    return 10;
  };
  if (a[0] === 'head') return lines.slice(0, num()).join('\n');
  if (a[0] === 'tail') return lines.slice(Math.max(0, lines.length - num())).join('\n');
  if (a[0] === 'wc' && (a[1] === '-l' || a[1] === '--lines')) return String(lines.length);
  if (a[0] === 'sort') return lines.slice().sort().join('\n');
  if (a[0] === 'uniq') return Array.from(new Set(lines)).join('\n');
  return out;
}

/** Supports `a | b | c` for the handful of filters above. */
function runPipe(root, line) {
  const stages = String(line || '').split('|').map((s) => s.trim()).filter(Boolean);
  let res = execOne(root, stages[0] || '');
  for (let i = 1; i < stages.length; i++) {
    res = { out: filterStage(stages[i], res.out), code: res.code };
  }
  return res;
}

/** Supports `a && b` and pipes, like a real shell would for these commands. */
function run(root, line) {
  const cmds = String(line || '').split('&&').map((s) => s.trim()).filter(Boolean);
  const outs = [];
  let code = 0;
  for (const c of cmds) {
    const r = runPipe(root, c);
    if (r.out !== '' && r.out != null) outs.push(r.out);
    code = r.code;
    if (code !== 0) break;
  }
  return { out: outs.join('\n'), code };
}

module.exports = { run, tree, fmtSize };
