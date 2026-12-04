/* ===== 金色番茄钟 主逻辑 ===== */
(function () {
  "use strict";

  const DURATION = 25 * 60; // 25 分钟（秒）
  const STORAGE_KEY = "gold-pomodoro";

  /* ---------- 状态 ---------- */
  let remaining = DURATION;
  let timerId = null;
  let running = false;

  /* ---------- 持久化数据 ----------
     结构: { "2024-01-01": 3, "2024-01-02": 5, total: 8 } */
  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : { total: 0 };
    } catch (e) {
      return { total: 0 };
    }
  }
  function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  let data = loadData();

  function todayKey() {
    const d = new Date();
    return d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }

  /* ---------- DOM ---------- */
  const display = document.getElementById("display");
  const statusEl = document.getElementById("status");
  const ring = document.querySelector(".timer-ring");
  const btnStart = document.getElementById("btnStart");
  const btnReset = document.getElementById("btnReset");
  const todayCount = document.getElementById("todayCount");
  const totalCount = document.getElementById("totalCount");
  const btnClearToday = document.getElementById("btnClearToday");

  /* ---------- 渲染 ---------- */
  function renderTime() {
    const m = Math.floor(remaining / 60);
    const s = remaining % 60;
    display.textContent = String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function renderStats() {
    const today = data[todayKey()] || 0;
    todayCount.textContent = today;
    totalCount.textContent = data.total || 0;
  }

  function renderState() {
    ring.classList.toggle("running", running);
    if (running) {
      statusEl.textContent = "专注中…";
      btnStart.textContent = "暂停";
    } else {
      statusEl.textContent = remaining === DURATION ? "准备开始" : "已暂停";
      btnStart.textContent = "开始";
    }
  }

  /* ---------- 计时逻辑 ---------- */
  function tick() {
    remaining--;
    if (remaining <= 0) {
      remaining = 0;
      finishPomodoro();
    }
    renderTime();
  }

  function start() {
    if (running) return;
    running = true;
    timerId = setInterval(tick, 1000);
    renderState();
  }

  function pause() {
    if (!running) return;
    running = false;
    clearInterval(timerId);
    timerId = null;
    renderState();
  }

  function reset() {
    pause();
    remaining = DURATION;
    display.classList.remove("done");
    renderTime();
    renderState();
  }

  /* 完成一个番茄钟：计数 + 提示 */
  function finishPomodoro() {
    pause();
    const key = todayKey();
    data[key] = (data[key] || 0) + 1;
    data.total = (data.total || 0) + 1;
    saveData();
    renderStats();

    display.classList.add("done");
    statusEl.textContent = "完成！休息一下吧";
    setTimeout(reset, 3000); // 3 秒后自动重置
  }

  /* ---------- 事件绑定 ---------- */
  btnStart.addEventListener("click", function () {
    running ? pause() : start();
  });

  btnReset.addEventListener("click", reset);

  btnClearToday.addEventListener("click", function () {
    if (!confirm("确定清空今日完成记录吗？")) return;
    data[todayKey()] = 0;
    data.total = Math.max(0, (data.total || 0) - ((data[todayKey()] || 0)));
    saveData();
    renderStats();
  });

  /* ---------- 初始化 ---------- */
  renderTime();
  renderStats();
  renderState();
})();
