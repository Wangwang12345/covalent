/* ===== 极简番茄钟 =====
 * 状态：running / paused / idle
 * 数据：localStorage 记录今日完成数与日期
 */

const DURATION = 25 * 60; // 25 分钟，秒数
const KEY = 'pomodoro_today';

// ---------- 状态 ----------
let remaining = DURATION;
let timerId = null;

// ---------- DOM ----------
const timeEl = document.getElementById('time');
const statusEl = document.getElementById('status');
const startBtn = document.getElementById('startBtn');
const resetBtn = document.getElementById('resetBtn');
const doneEl = document.getElementById('done');
const clearBtn = document.getElementById('clearBtn');
document.getElementById('date').textContent = new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });

// ---------- 本地存储 ----------
function loadDone() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return 0;
  const data = JSON.parse(raw);
  // 日期变了则清零
  const today = new Date().toDateString();
  return data.date === today ? data.count : 0;
}
function saveDone(count) {
  localStorage.setItem(KEY, JSON.stringify({ date: new Date().toDateString(), count }));
}

function renderDone() { doneEl.textContent = loadDone(); }

// ---------- 计时 ----------
function format(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return m + ':' + s;
}

function render() {
  timeEl.textContent = format(remaining);
}

function tick() {
  remaining--;
  if (remaining <= 0) finish();
  render();
}

function finish() {
  stop();
  remaining = 0;
  render();
  saveDone(loadDone() + 1);
  renderDone();
  statusEl.textContent = '🎉 完成一个番茄，休息一下吧';
  startBtn.textContent = '再来一个';
  try { new AudioContext().close(); } catch (e) {}
}

function start() {
  if (timerId) return;
  timerId = setInterval(tick, 1000);
  timeEl.classList.add('running');
  startBtn.textContent = '暂停';
  if (remaining === DURATION) statusEl.textContent = '专注中，加油';
}

function pause() {
  stop();
  statusEl.textContent = '已暂停';
}

function stop() {
  clearInterval(timerId);
  timerId = null;
  timeEl.classList.remove('running');
  startBtn.textContent = timerId ? '暂停' : '继续';
}

// ---------- 事件 ----------
startBtn.addEventListener('click', () => {
  if (timerId) pause(); else start();
});

resetBtn.addEventListener('click', () => {
  stop();
  remaining = DURATION;
  render();
  statusEl.textContent = '专注中，等你开始';
  startBtn.textContent = '开始';
});

clearBtn.addEventListener('click', () => {
  if (confirm('确定清空今日记录？')) {
    saveDone(0);
    renderDone();
  }
});

// ---------- 初始化 ----------
render();
renderDone();
