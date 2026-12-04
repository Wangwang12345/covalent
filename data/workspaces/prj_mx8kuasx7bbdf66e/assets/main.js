/* ===== 金色番茄钟 主逻辑 ===== */
const DURATION = 25 * 60;           // 25 分钟（秒）
const RING_LEN = 2 * Math.PI * 92;  // 进度环周长

const STORAGE_KEY = "gold-pomodoro-today";

// DOM 引用
const timeDisplay = document.getElementById("timeDisplay");
const ringFg = document.getElementById("ringFg");
const btnStart = document.getElementById("btnStart");
const btnReset = document.getElementById("btnReset");
const todayCountEl = document.getElementById("todayCount");

// 状态
let remaining = DURATION;
let timerId = null;

/* ---------- 今日统计（localStorage 持久化） ---------- */
function loadToday() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (data && data.date === new Date().toDateString()) return data.count;
  } catch (e) { /* 忽略损坏数据 */ }
  return 0;
}

function saveToday(count) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    date: new Date().toDateString(),
    count,
  }));
}

function renderCount() {
  todayCountEl.textContent = loadToday();
}

/* ---------- 倒计时渲染 ---------- */
function format(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return m + ":" + s;
}

function render() {
  timeDisplay.textContent = format(remaining);
  const progress = 1 - remaining / DURATION;
  ringFg.style.strokeDasharray = RING_LEN;
  ringFg.style.strokeDashoffset = RING_LEN * (1 - progress);
}

/* ---------- 计时控制 ---------- */
function tick() {
  remaining--;
  if (remaining <= 0) {
    remaining = 0;
    stop();
    completePomodoro();
  }
  render();
}

function start() {
  if (timerId) return;
  if (remaining === 0) remaining = DURATION;
  timerId = setInterval(tick, 1000);
  btnStart.textContent = "暂停";
  timeDisplay.classList.remove("done");
}

function pause() {
  stop();
  btnStart.textContent = "继续";
}

function stop() {
  clearInterval(timerId);
  timerId = null;
}

function reset() {
  stop();
  remaining = DURATION;
  btnStart.textContent = "开始";
  timeDisplay.classList.remove("done");
  render();
}

function completePomodoro() {
  saveToday(loadToday() + 1);
  renderCount();
  btnStart.textContent = "开始";
  timeDisplay.classList.add("done");
}

/* ---------- 事件绑定 ---------- */
btnStart.addEventListener("click", () => (timerId ? pause() : start()));
btnReset.addEventListener("click", reset);

/* 初始化 */
render();
renderCount();
