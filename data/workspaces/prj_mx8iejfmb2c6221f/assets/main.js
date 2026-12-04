/* 极简番茄钟 · 金色主题
 * 功能：25分钟倒计时、开始/暂停/重置、今日完成数记录（localStorage）
 */
(function () {
  "use strict";

  const DURATION = 25 * 60; // 25分钟（秒）
  const STORAGE_KEY = "pomodoro-today";

  const timeDisplay = document.getElementById("timeDisplay");
  const startBtn = document.getElementById("startBtn");
  const resetBtn = document.getElementById("resetBtn");
  const todayCount = document.getElementById("todayCount");
  const toast = document.getElementById("toast");

  let remaining = DURATION;
  let timerId = null;
  let running = false;

  /* ---------- 渲染 ---------- */
  function render() {
    const m = Math.floor(remaining / 60);
    const s = remaining % 60;
    timeDisplay.textContent =
      String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function renderCount() {
    todayCount.textContent = getTodayCount();
  }

  /* ---------- 今日完成数（localStorage，按日期区分） ---------- */
  function getTodayKey() {
    const d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }

  function getTodayCount() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return data[getTodayKey()] || 0;
    } catch (e) {
      return 0;
    }
  }

  function incrementTodayCount() {
    let data = {};
    try {
      data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch (e) { /* 忽略损坏数据 */ }
    const key = getTodayKey();
    data[key] = (data[key] || 0) + 1;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    renderCount();
  }

  /* ---------- 计时控制 ---------- */
  function tick() {
    remaining--;
    render();
    if (remaining <= 0) {
      stopTimer();
      incrementTodayCount();
      showToast();
      remaining = DURATION; // 自动复位，可直接开始下一个
      render();
    }
  }

  function startTimer() {
    if (running) return;
    running = true;
    timerId = setInterval(tick, 1000);
    timeDisplay.classList.add("running");
    startBtn.textContent = "暂停";
  }

  function pauseTimer() {
    stopTimer();
    startBtn.textContent = "继续";
  }

  function stopTimer() {
    running = false;
    clearInterval(timerId);
    timerId = null;
    timeDisplay.classList.remove("running");
  }

  function resetTimer() {
    stopTimer();
    remaining = DURATION;
    startBtn.textContent = "开始";
    render();
  }

  /* ---------- 提示 ---------- */
  let toastTimer = null;
  function showToast() {
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2500);
  }

  /* ---------- 事件绑定 ---------- */
  startBtn.addEventListener("click", () => {
    running ? pauseTimer() : startTimer();
  });

  resetBtn.addEventListener("click", resetTimer);

  // 页面标题同步剩余时间，切走标签页也能看到
  const defaultTitle = document.title;
  const observer = new MutationObserver(() => {});
  setInterval(() => {
    document.title = running
      ? timeDisplay.textContent + " · 番茄钟"
      : defaultTitle;
  }, 1000);

  /* ---------- 初始化 ---------- */
  render();
  renderCount();
})();
