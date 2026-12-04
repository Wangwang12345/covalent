/* 极简番茄钟 - 主逻辑 */
(function () {
  'use strict';

  var DURATION = 25 * 60;          // 25 分钟（秒）
  var STORE_KEY = 'pomodoro_today'; // localStorage 键

  // DOM 引用
  var timerEl = document.getElementById('timer');
  var statusEl = document.getElementById('status');
  var countEl = document.getElementById('todayCount');
  var barEl = document.getElementById('progressBar');
  var btnStart = document.getElementById('btnStart');
  var btnReset = document.getElementById('btnReset');

  // 状态
  var remaining = DURATION;
  var timerId = null;
  var running = false;

  /* ---------- 本地存储：今日完成数 ---------- */
  function loadCount() {
    try {
      var data = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
      // 跨天自动归零
      if (data.date !== todayStr()) return 0;
      return data.count || 0;
    } catch (e) { return 0; }
  }

  function saveCount(count) {
    localStorage.setItem(STORE_KEY, JSON.stringify({ date: todayStr(), count: count }));
  }

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  var todayCount = loadCount();

  /* ---------- 渲染 ---------- */
  function render() {
    var m = Math.floor(remaining / 60);
    var s = remaining % 60;
    timerEl.textContent = pad(m) + ':' + pad(s);
    barEl.style.width = ((DURATION - remaining) / DURATION * 100) + '%';
    countEl.textContent = todayCount;
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function setStatus(text, cls) {
    statusEl.textContent = text;
    timerEl.className = 'timer' + (cls ? ' ' + cls : '');
  }

  /* ---------- 计时控制 ---------- */
  function tick() {
    remaining--;
    if (remaining <= 0) {
      remaining = 0;
      stop();
      todayCount++;
      saveCount(todayCount);
      setStatus('完成！休息一下吧 🍅', 'done');
      render();
      btnStart.textContent = '再来一个';
      return;
    }
    render();
  }

  function start() {
    if (running) return;
    running = true;
    timerId = setInterval(tick, 1000);
    btnStart.textContent = '暂停';
    setStatus('专注中…', 'running');
  }

  function pause() {
    running = false;
    clearInterval(timerId);
    timerId = null;
    btnStart.textContent = '继续';
    setStatus('已暂停', 'paused');
  }

  function stop() {
    running = false;
    clearInterval(timerId);
    timerId = null;
  }

  function reset() {
    stop();
    remaining = DURATION;
    btnStart.textContent = '开始';
    setStatus('准备就绪');
    render();
  }

  /* ---------- 事件绑定 ---------- */
  btnStart.addEventListener('click', function () {
    running ? pause() : start();
  });

  btnReset.addEventListener('click', reset);

  // 页面标题同步显示剩余时间
  setInterval(function () {
    document.title = running ? timerEl.textContent + ' - 番茄钟' : '极简番茄钟';
  }, 500);

  // 初始化
  render();
})();
