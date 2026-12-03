'use strict';
/**
 * The agent run: an ordered script of real actions (say / cmd / write),
 * executed against the project directory as wall-clock time passes.
 * Nothing is faked: commands run against the filesystem and the output is theirs.
 */
const fs = require('fs');
const path = require('path');
const scaffold = require('./scaffold');
const sh = require('./exec');

const DUR = { say: 700, cmd: 620, write: 900, done: 800 };

function createRun(site) {
  const steps = scaffold.buildSteps(site).map((s, i, arr) => {
    const step = Object.assign({}, s, { dur: DUR[s.kind] || 700 });
    step.at = i === 0 ? 0 : arr.slice(0, i).reduce((a, x, j) => a + (DUR[arr[j].kind] || 700), 0);
    return step;
  });
  // recompute offsets cleanly (the reduce above is O(n^2) but n is 18)
  let acc = 0;
  for (const s of steps) { s.at = acc; acc += s.dur; }
  return {
    startedAt: Date.now(),
    total: acc,
    steps,
    execIdx: 0,
  };
}

function writeOne(wsDir, site, file) {
  const files = scaffold.buildFiles(site);
  const content = files[file];
  if (content == null) return { size: 0, preview: '' };
  const full = path.join(wsDir, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
  return {
    size: Buffer.byteLength(content, 'utf8'),
    preview: content.split('\n').slice(0, 10).join('\n'),
  };
}

function term(project, kind, text) {
  project.term.push({ t: Date.now(), kind, text: String(text == null ? '' : text).slice(0, 4000) });
  if (project.term.length > 400) project.term.splice(0, project.term.length - 400);
}

/** Execute every step whose scheduled time has arrived. Idempotent per step index. */
function advance(project, wsDir, now) {
  const run = project.run;
  const t = now || Date.now();
  let guard = 0;
  while (run.execIdx < run.steps.length && t >= run.startedAt + run.steps[run.execIdx].at && guard++ < 60) {
    const st = run.steps[run.execIdx];
    try {
      if (st.kind === 'cmd') {
        term(project, 'cmd', st.cmd);
        const res = sh.run(wsDir, st.cmd);
        st.out = res.out;
        st.code = res.code;
        if (res.out) term(project, 'out', res.out);
      } else if (st.kind === 'write') {
        const w = writeOne(wsDir, project.site, st.file);
        st.size = w.size;
        st.preview = w.preview;
        term(project, 'meta', 'write  ' + st.file + '  +' + (w.size / 1024).toFixed(1) + ' KB');
      } else if (st.kind === 'say') {
        term(project, 'say', st.text);
      } else if (st.kind === 'done') {
        term(project, 'done', st.text);
        project.finishedAt = Date.now();
      }
    } catch (e) {
      st.error = e && e.message ? e.message : 'step failed';
      term(project, 'err', st.error);
    }
    run.execIdx++;
  }
}

function view(project, now) {
  const run = project.run;
  const t = now || Date.now();
  const elapsed = t - run.startedAt;
  let idx = 0;
  const steps = run.steps.map((s, i) => {
    let status = 'queued';
    if (i < run.execIdx) status = 'done';
    else if (t >= run.startedAt + s.at) status = 'running';
    return {
      kind: s.kind,
      text: s.text || null,
      file: s.file || null,
      cmd: s.cmd || null,
      out: s.out || null,
      preview: s.preview || null,
      code: s.code,
      size: s.size || null,
      status,
    };
  });
  const done = run.execIdx >= run.steps.length;
  const next = run.steps[run.execIdx];
  return {
    steps,
    execIdx: run.execIdx,
    overall: Math.round((run.execIdx / run.steps.length) * 100) / 100,
    done,
    elapsedMs: Math.min(elapsed, run.total + 600),
    remainingMs: done ? 0 : Math.max(0, (next ? next.at : run.total) - elapsed),
    totalMs: run.total,
    agent: { name: '亚历克斯', initial: '亚', role: '工程师' },
  };
}

/* ---------- natural-language edit, applied to real files ---------- */

const ACC_WORDS = [
  ['violet', ['紫', 'purple', 'violet']],
  ['cyan', ['青', '蓝', 'cyan', 'blue']],
  ['orange', ['橙', '橘', '暖', 'orange', 'warm']],
  ['green', ['绿', 'green']],
  ['pink', ['粉', '玫红', 'pink']],
];

function parseTweak(text) {
  const t = String(text || '');
  const ops = [];
  for (const [key, words] of ACC_WORDS) {
    if (words.some((w) => t.toLowerCase().includes(w))) { ops.push({ op: 'accent', value: key }); break; }
  }
  if (/(深色|暗色|黑色|dark)/i.test(t)) ops.push({ op: 'style', value: 'dark' });
  else if (/(浅色|白色|亮色|light)/i.test(t)) ops.push({ op: 'style', value: 'light' });
  else if (/(纸张|复古|米色|paper)/i.test(t)) ops.push({ op: 'style', value: 'paper' });
  else if (/(潮流|大胆|高对比|bold)/i.test(t)) ops.push({ op: 'style', value: 'bold' });

  let m = t.match(/(?:标题|主标题|大标题|headline)[^\u4e00-\u9fa5a-zA-Z0-9]{0,6}(?:改成|换成|改为|写成)[“"「']?([^”"」'\n]{2,40})/);
  if (m) ops.push({ op: 'headline', value: m[1].trim() });
  m = t.match(/品牌(?:名|名称)?[^\u4e00-\u9fa5a-zA-Z0-9]{0,6}(?:改成|换成|改为)[“"「']?([^”」'\n]{2,20})/);
  if (m) ops.push({ op: 'brand', value: m[1].trim() });

  // 「标题再短一点 / 主标题精简一下」——真的会把 headline 截短
  if (/(标题|主标题|大标题)[^。\n]{0,6}(短|精简|缩短|简练)/.test(t)) ops.push({ op: 'headlineShort' });
  // 「标题长一点 / 更有气势」——扩展头部文案
  if (/(标题|主标题|大标题)[^。\n]{0,6}(长一点|加长|更长|气势)/.test(t)) ops.push({ op: 'headlineLong' });

  return ops;
}

/** Keeps the punchiest clause of a headline. */
function shortenHeadline(text) {
  const cur = String(text || '').replace(/[\s。]+$/, '');
  const parts = cur.split(/[，,、；;—]+/).map((s) => s.trim()).filter(Boolean);
  if (parts.length > 1) {
    for (const p of parts) if (p.length >= 5) return p;
    return parts[0];
  }
  if (cur.length > 14) return cur.slice(0, 12);
  return cur;
}

/** Extends the headline with a second, concrete clause. */
function lengthenHeadline(text) {
  const cur = String(text || '').replace(/[。\s]+$/, '');
  if (cur.length > 26) return cur;
  const tail = ['从第一眼就开始留住人', '每一步都不用用户猜', '点开就知道下一步做什么'];
  const pick = tail[cur.length % tail.length];
  return cur + '，' + pick;
}

module.exports = { createRun, advance, view, parseTweak, writeOne, term, shortenHeadline, lengthenHeadline };
