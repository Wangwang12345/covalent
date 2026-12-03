/* Covalent landing page */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* 线上链接靠 ?sharecode=… 鉴权，站内跳转必须带上它，
     否则点一次、刷一次就变成 403「链接不完整」。 */
  function shareCode() {
    var q = '';
    try { q = new URLSearchParams(location.search).get('sharecode') || ''; } catch (e) { q = ''; }
    if (q) { try { sessionStorage.setItem('cv_sc', q); } catch (e) {} return q; }
    try { return sessionStorage.getItem('cv_sc') || ''; } catch (e) { return ''; }
  }
  function withSC(url) {
    var sc = shareCode();
    if (!sc || !url || url.indexOf('sharecode=') >= 0 || url.charAt(0) === '#') return url;
    return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'sharecode=' + encodeURIComponent(sc);
  }
  window.cvWithSC = withSC;
  function fixLinks(root) {
    $$('a[href^="/"]', root || document).forEach(function (a) {
      var h = a.getAttribute('href');
      if (h && h.indexOf('sharecode=') < 0) a.setAttribute('href', withSC(h));
    });
  }
  fixLinks();

  function toast(msg, kind) {
    var box = $('#toasts');
    var el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; }, 2600);
    setTimeout(function () { el.remove(); }, 3100);
  }

  $('#yr').textContent = new Date().getFullYear();

  /* ---- stats ---- */
  fetch(withSC('/api/stats')).then(function (r) { return r.json(); }).then(function (s) {
    $('#secs').textContent = s.seconds || 14;
    $('#navstat').textContent = s.builds + ' 次构建';
    $('#trustline').innerHTML =
      '<span><b>' + s.projects + '</b>个项目已生成</span>' +
      '<span><b>' + s.sites + '</b>个站点已上线</span>' +
      '<span><b>' + s.views + '</b>次真实访问</span>';
  }).catch(function () {});

  /* ---- showcase ---- */
  var ACC = {
    violet: '124,92,255', cyan: '34,211,238', orange: '249,115,22',
    green: '16,185,129', pink: '236,72,153'
  };
  fetch(withSC('/api/showcase')).then(function (r) { return r.json(); }).then(function (d) {
    if (!d.list || !d.list.length) return;
    $('#showgrid').innerHTML = d.list.map(function (x) {
      return '<a class="scard" href="/s/' + x.slug + '/" target="_blank" rel="noopener">' +
        '<div class="top">' +
        '<iframe src="/s/' + x.slug + '/" loading="lazy" tabindex="-1" aria-hidden="true"></iframe>' +
        '</div>' +
        '<div class="info"><b>' + esc(x.headline) + '</b>' +
        '<div class="meta"><span>' + esc(x.brand) + ' · ' + esc(x.domainLabel) + '</span><em>' + x.views + ' 次访问</em></div></div></a>';
    }).join('');
  }).catch(function () {});

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* ---- examples ---- */
  $$('#examples .chip').forEach(function (c) {
    c.addEventListener('click', function () {
      var ta = $('#idea');
      ta.value = c.getAttribute('data-t');
      ta.focus();
      document.getElementById('build').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });

  /* ---- composer submit ---- */
  var goBtn = $('#goBtn');
  $('#build').addEventListener('submit', function (e) {
    e.preventDefault();
    var idea = $('#idea').value.trim();
    if (idea.length < 4) { toast('再多写几个字，让团队知道要做什么', 'err'); $('#idea').focus(); return; }
    goBtn.disabled = true;
    goBtn.innerHTML = '正在召集团队…';
    fetch(withSC('/api/projects'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idea: idea,
        industry: $('#industry').value,
        style: $('#style').value,
        brand: $('#brand').value
      })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok) {
          toast(res.j.error || '构建失败', 'err');
          goBtn.disabled = false;
          goBtn.innerHTML = '开始构建 <span style="opacity:.7">→</span>';
          return;
        }
        location.href = withSC('/app?p=' + res.j.id);
      })
      .catch(function () {
        toast('网络出错了，重试一下', 'err');
        goBtn.disabled = false;
        goBtn.innerHTML = '开始构建 <span style="opacity:.7">→</span>';
      });
  });

  /* Ctrl/Cmd + Enter 提交 */
  $('#idea').addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      $('#build').dispatchEvent(new Event('submit'));
    }
  });

  /* ---- animated console: tool cards + real-looking terminal ---- */
  var SEQ = [
    { k: 'cmd', t: 'pwd && ls', out: '/workspace\n(空目录)' },
    { k: 'cmd', t: 'mkdir -p assets content', out: '' },
    { k: 'write', t: 'assets/styles.css', out: 'write  assets/styles.css  +15.9 KB' },
    { k: 'write', t: 'index.html', out: 'write  index.html  +9.0 KB' },
    { k: 'write', t: 'assets/main.js', out: 'write  assets/main.js  +0.7 KB' },
    { k: 'cmd', t: 'wc -c index.html assets/styles.css | tail -1', out: '26018 total' },
    { k: 'cmd', t: 'ls -R', out: 'assets:\nmain.js  styles.css\n\ncontent:\nsite.json\n\nindex.html' }
  ];

  var rail = $('#rail');
  var stream = $('#stream');

  rail.innerHTML = '<div style="display:flex;align-items:center;gap:8px;padding:2px 4px 10px">' +
    '<span style="width:24px;height:24px;border-radius:8px;display:grid;place-items:center;font-size:10px;font-weight:800;color:#fff;background:linear-gradient(140deg,#22d3ee,#0f766e)">亚</span>' +
    '<div><div style="font-size:12px;font-weight:650">亚历克斯</div>' +
    '<div style="font-size:10.5px;color:#6c6c7e">工程师 · node 22</div></div></div>' +
    SEQ.map(function (s, i) {
      return '<div class="cv-tool" data-i="' + i + '">' +
        '<span class="k">' + (s.k === 'cmd' ? '&gt;_' : '◧') + '</span>' +
        '<code>' + (s.k === 'cmd' ? esc(s.t) : s.t) + '</code></div>';
    }).join('');

  function addLine(cls, text) {
    var d = document.createElement('div');
    d.className = 'tl ' + cls;
    d.textContent = text;
    stream.appendChild(d);
    while (stream.children.length > 22) stream.removeChild(stream.firstChild);
    stream.scrollTop = stream.scrollHeight;
  }

  var i = 0;
  function resetConsole() {
    i = 0;
    stream.innerHTML = '';
    $$('.cv-tool', rail).forEach(function (c) { c.className = 'cv-tool'; });
    $('#cStatus').textContent = '写代码中';
  }
  function tick() {
    if (i >= SEQ.length) {
      $('#cStatus').textContent = '已发布';
      setTimeout(function () { resetConsole(); tick(); }, 3600);
      return;
    }
    var s = SEQ[i];
    var card = $('.cv-tool[data-i="' + i + '"]', rail);
    if (card) {
      card.classList.add('on');
      setTimeout(function () { card.classList.remove('on'); card.classList.add('done'); }, 620);
    }
    if (s.k === 'cmd') {
      addLine('cmd', s.t);
      if (s.out) setTimeout(function () { addLine('out', s.out); }, 260);
    } else {
      setTimeout(function () { addLine('meta', s.out); }, 240);
    }
    i++;
    setTimeout(tick, 900);
  }
  if (rail && stream) { setTimeout(tick, 500); }
})();
