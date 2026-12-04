'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function listFiles(dir, base) {
  const out = [];
  for (const name of fs.readdirSync(dir).sort()) {
    const rel = base ? base + '/' + name : name;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) out.push(...listFiles(full, rel));
    else out.push(rel);
  }
  return out;
}

function describe(dir, rel) {
  const full = path.join(dir, rel);
  const buf = fs.readFileSync(full);
  const text = buf.toString('utf8');
  return {
    path: rel,
    bytes: buf.length,
    lines: text.split('\n').length,
    sha256: crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12),
    preview: text.split('\n').slice(0, 8).join('\n'),
  };
}

function run(dir, cmd) {
  const c = String(cmd || '').trim();
  if (c === 'pwd') return { cmd, output: '/workspace\n', code: 0 };
  if (c === 'ls' || c === 'ls -R') return { cmd, output: listFiles(dir, '').join('\n') + '\n', code: 0 };
  if (c.startsWith('cat ')) {
    const file = c.slice(4).trim();
    const full = path.resolve(dir, file);
    if (!full.startsWith(path.resolve(dir)) || !fs.existsSync(full)) return { cmd, output: 'cat: ' + file + ': No such file\n', code: 1 };
    return { cmd, output: fs.readFileSync(full, 'utf8'), code: 0 };
  }
  if (c.startsWith('wc -c ')) {
    const names = c.slice(6).trim().split(/\s+/);
    let total = 0;
    const lines = names.map((n) => {
      const full = path.resolve(dir, n);
      const size = fs.existsSync(full) ? fs.statSync(full).size : 0;
      total += size;
      return String(size).padStart(8) + ' ' + n;
    });
    lines.push(String(total).padStart(8) + ' total');
    return { cmd, output: lines.join('\n') + '\n', code: 0 };
  }
  if (c.startsWith('grep -n ')) {
    const rest = c.slice(8).trim();
    const m = rest.match(/^(\S+)\s+(.+)$/);
    if (!m) return { cmd, output: '', code: 1 };
    const full = path.resolve(dir, m[1]);
    if (!fs.existsSync(full)) return { cmd, output: '', code: 1 };
    const needle = m[2].replace(/^["']|["']$/g, '');
    const hits = fs.readFileSync(full, 'utf8').split('\n').map((line, i) => [i + 1, line]).filter(([, line]) => line.includes(needle));
    return { cmd, output: hits.map(([n, line]) => n + ':' + line).join('\n') + (hits.length ? '\n' : ''), code: hits.length ? 0 : 1 };
  }
  return { cmd, output: 'unsupported command: ' + c + '\n', code: 127 };
}

function snapshot(project, dir) {
  const files = listFiles(dir, '').map((rel) => describe(dir, rel));
  const commands = [
    run(dir, 'pwd'),
    run(dir, 'ls -R'),
    run(dir, 'cat content/brief.json'),
    run(dir, 'wc -c index.html assets/styles.css assets/main.js'),
  ];
  const sig = files.map((f) => f.path + ':' + f.sha256).join('|');
  return {
    projectId: project.id,
    slug: project.slug,
    idea: project.idea,
    requirements: project.requirements,
    files,
    fileCount: files.length,
    totalBytes: files.reduce((a, f) => a + f.bytes, 0),
    digest: crypto.createHash('sha256').update(sig).digest('hex').slice(0, 10),
    commands,
    commandCount: commands.length,
    published: project.published || null,
    views: project.views || 0,
    measuredAt: Date.now(),
  };
}

module.exports = { snapshot, run, listFiles };
