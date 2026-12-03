'use strict';
/**
 * Renders a complete, standalone, responsive landing page for a project.
 * No external assets, no CDN — the output is a single self-contained HTML file.
 */

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const ACC = {
  violet: { a: '#7c5cff', b: '#b49cff', glow: '124,92,255' },
  cyan: { a: '#0e9fb4', b: '#22d3ee', glow: '34,211,238' },
  orange: { a: '#f97316', b: '#fbbf24', glow: '249,115,22' },
  green: { a: '#0f9f6e', b: '#34d399', glow: '16,185,129' },
  pink: { a: '#e0399b', b: '#f472b6', glow: '236,72,153' },
};

const MODES = {
  dark: {
    bg: '#08080c', bg2: '#0d0d14', fg: '#f6f6f9', muted: '#9a9aab', panel: 'rgba(255,255,255,.045)',
    line: 'rgba(255,255,255,.09)', nav: 'rgba(8,8,12,.72)', radius: '18px', serif: '0', shadow: '0 30px 80px -40px rgba(0,0,0,.9)',
  },
  light: {
    bg: '#ffffff', bg2: '#f6f7fa', fg: '#0d0f14', muted: '#5f6473', panel: '#f4f5f8',
    line: 'rgba(13,15,20,.09)', nav: 'rgba(255,255,255,.8)', radius: '20px', serif: '0', shadow: '0 26px 60px -34px rgba(15,20,40,.35)',
  },
  paper: {
    bg: '#f7f2e8', bg2: '#f1e9db', fg: '#1d1a15', muted: '#6b6255', panel: '#fffdf8',
    line: 'rgba(29,26,21,.14)', nav: 'rgba(247,242,232,.82)', radius: '6px', serif: '1', shadow: '0 20px 40px -30px rgba(60,45,25,.5)',
  },
  bold: {
    bg: '#0a0a0a', bg2: '#121212', fg: '#ffffff', muted: '#a1a1a1', panel: '#151515',
    line: 'rgba(255,255,255,.16)', nav: 'rgba(10,10,10,.8)', radius: '2px', serif: '0', shadow: 'none',
  },
};

/* ---------- domain-specific hero visual (pure HTML/CSS mock) ---------- */

function visualDashboard() {
  return `
  <div class="mock mock-dash">
    <div class="mock-bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span><em>workspace / overview</em></div>
    <div class="mock-body">
      <div class="mock-side"><i class="on"></i><i></i><i></i><i></i><i></i></div>
      <div class="mock-main">
        <div class="mock-kpis">
          <div class="kpi"><b>1,284</b><span>本周完成</span><u class="up">+18%</u></div>
          <div class="kpi"><b>96.4%</b><span>按时交付</span><u class="up">+2.1%</u></div>
          <div class="kpi"><b>3.2h</b><span>平均流转</span><u class="down">-22%</u></div>
        </div>
        <div class="mock-chart">
          <div class="mrow"><span></span><p><i style="--h:38%"></i><i style="--h:60%"></i><i style="--h:46%"></i><i style="--h:78%"></i><i style="--h:64%"></i><i style="--h:92%"></i><i style="--h:72%"></i><i style="--h:100%"></i></p></div>
        </div>
        <div class="mock-rows"><span></span><span></span><span></span></div>
      </div>
    </div>
  </div>`;
}

function visualChat() {
  return `
  <div class="mock mock-chat">
    <div class="mock-bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span><em>agent / session</em></div>
    <div class="mock-body chat">
      <div class="bub them">帮我把上周的订单异常整理一下，按仓库分组。</div>
      <div class="bub me"><div class="think"><i></i><i></i><i></i></div></div>
      <div class="bub me">已处理 4 个仓库、312 条记录，发现 2 类异常：<br><b>· 库存锁定未释放（27 单）</b><br><b>· 物流超时未回传（9 单）</b><br><span class="src">来源：orders_2026w48 · wms/api</span></div>
      <div class="bub them">直接给运营发一份摘要。</div>
      <div class="bub me small">已生成摘要并发送到 #运营-日会</div>
    </div>
    <div class="mock-input"><span>继续追问，或 @ 一个工具…</span><b>↵</b></div>
  </div>`;
}

function visualCards() {
  const items = [
    ['#d9c7b4', '晨雾杯', '¥168'],
    ['#c2cbd4', '灰调托盘', '¥89'],
    ['#cfc1b6', '手作陶碗', '¥129'],
  ];
  return `
  <div class="mock mock-cards">
    <div class="mock-bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span><em>shop / new in</em></div>
    <div class="cards">${items.map(([c, n, p]) => `
      <div class="card"><div class="thumb" style="--c:${c}"></div><div class="cinfo"><b>${n}</b><span>${p}</span></div><button class="cbtn">加入购物袋</button></div>`).join('')}
    </div>
  </div>`;
}

function visualLesson() {
  return `
  <div class="mock mock-lesson">
    <div class="mock-bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span><em>course / week 03</em></div>
    <div class="lesson">
      <div class="screen"><div class="play"></div><div class="prog"><i></i></div><span class="tc">12:04 / 28:31</span></div>
      <div class="chapters">
        <div class="ch on"><b>01</b><span>拆解真实需求</span><em>已完成</em></div>
        <div class="ch"><b>02</b><span>画出信息结构</span><em>进行中</em></div>
        <div class="ch"><b>03</b><span>作业：交一版方案</span><em>待开始</em></div>
      </div>
    </div>
  </div>`;
}

function visualChart() {
  return `
  <div class="mock mock-chartbig">
    <div class="mock-bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span><em>progress / week 07</em></div>
    <div class="cb">
      <div class="cbtop"><div><b>训练负荷</b><span>最近 7 天</span></div><u class="up">状态良好</u></div>
      <svg viewBox="0 0 320 120" preserveAspectRatio="none" class="line">
        <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--ac)" stop-opacity=".45"/><stop offset="100%" stop-color="var(--ac)" stop-opacity="0"/>
        </linearGradient></defs>
        <path d="M0,88 L45,74 L90,80 L135,52 L180,58 L225,34 L270,40 L320,18" fill="none" stroke="var(--ac)" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M0,88 L45,74 L90,80 L135,52 L180,58 L225,34 L270,40 L320,18 L320,120 L0,120 Z" fill="url(#g1)"/>
      </svg>
      <div class="rings">
        <div class="ring"><b>84%</b><span>完成度</span></div>
        <div class="ring"><b>20m</b><span>日均</span></div>
        <div class="ring"><b>4.9</b><span>评分</span></div>
      </div>
    </div>
  </div>`;
}

function visualGallery() {
  return `
  <div class="mock mock-gallery">
    <div class="mock-bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span><em>work / selected</em></div>
    <div class="gal">
      <div class="t t1"><span>01 — 品牌形象</span></div>
      <div class="t t2"><span>02 — 空间影像</span></div>
      <div class="t t3"><span>03 — 短片</span></div>
      <div class="t t4"><span>04 — 产品</span></div>
    </div>
  </div>`;
}

function visualMenu() {
  return `
  <div class="mock mock-menu">
    <div class="mock-bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span><em>today / menu</em></div>
    <div class="menu">
      <div class="mitem"><div><b>手冲 · 耶加雪菲</b><span>柑橘 / 白花 / 尾韵干净</span></div><em>¥38</em></div>
      <div class="mitem"><div><b>冷萃燕麦拿铁</b><span>18 小时慢萃</span></div><em>¥42</em></div>
      <div class="mitem"><div><b>当日酸种面包</b><span>限量 20 份，售完即止</span></div><em>¥26</em></div>
      <div class="mitem"><div><b>窗边双人位</b><span>可预约 · 90 分钟</span></div><em>预约</em></div>
    </div>
  </div>`;
}

function visualFor(kind) {
  switch (kind) {
    case 'chat': return visualChat();
    case 'cards': return visualCards();
    case 'lesson': return visualLesson();
    case 'chart': return visualChart();
    case 'gallery': return visualGallery();
    case 'menu': return visualMenu();
    default: return visualDashboard();
  }
}

/* ---------- renderer ---------- */

function render(site, view) {
  const mode = MODES[site.style] || MODES.dark;
  const accentKey = (view && view.accent) || site.accent || 'violet';
  const ac = ACC[accentKey] || ACC.violet;
  const layout = (view && view.layout) || site.layout || 'split';
  const headline = (view && view.headline) || site.headline;
  const sub = (view && view.sub) || site.sub;
  const visual = visualFor(site.visual);
  const serif = mode.serif === '1';

  const navLinks = site.nav.map((n) => `<a href="#features">${esc(n)}</a>`).join('');

  const hero = `
  <section class="hero layout-${layout}">
    <div class="hero-copy">
      <span class="kicker"><i></i>${esc(site.domainLabel)} · ${esc(site.cta.primary)}</span>
      <h1>${esc(headline)}</h1>
      <p class="lede">${esc(sub)}</p>
      <div class="actions">
        <a class="btn primary" href="#pricing">${esc(site.cta.primary)}</a>
        <a class="btn ghost" href="#features">${esc(site.cta.secondary)}</a>
      </div>
      <div class="trust">
        ${site.stats.map((s) => `<div><b>${esc(s.v)}</b><span>${esc(s.k)}</span></div>`).join('')}
      </div>
    </div>
    <div class="hero-visual">${visual}</div>
  </section>`;

  const features = `
  <section class="sec" id="features">
    <header class="sec-head">
      <span class="tag">能力</span>
      <h2>不堆功能，只解决真问题</h2>
      <p>${esc(site.brand)} 只保留真正会被用到的东西，剩下的交给默认值。</p>
    </header>
    <div class="fgrid">
      ${site.features.map((f, i) => `
        <article class="fcard">
          <span class="fnum">${String(i + 1).padStart(2, '0')}</span>
          <h3>${esc(f.t)}</h3>
          <p>${esc(f.d)}</p>
        </article>`).join('')}
    </div>
  </section>`;

  const steps = `
  <section class="sec bands">
    <header class="sec-head">
      <span class="tag">怎么开始</span>
      <h2>三步，从今天开始用</h2>
    </header>
    <div class="sgrid">
      <div class="step"><b>01</b><h4>说清楚你要什么</h4><p>用一句话描述场景，我们用一轮对话把它拆成可执行的需求。</p></div>
      <div class="step"><b>02</b><h4>当天跑通一次</h4><p>导入现有数据，走完一条真实流程，而不是看演示视频。</p></div>
      <div class="step"><b>03</b><h4>交给团队用</h4><p>按角色分配权限，一周后看第一份真实数据报告。</p></div>
    </div>
  </section>`;

  const quotes = `
  <section class="sec">
    <div class="qgrid">
      ${site.quotes.map((q) => `
        <figure class="quote">
          <blockquote>“${esc(q.q)}”</blockquote>
          <figcaption><span class="av">${esc(q.n.slice(0, 1))}</span><div><b>${esc(q.n)}</b><span>${esc(q.r)}</span></div></figcaption>
        </figure>`).join('')}
    </div>
  </section>`;

  const pricing = `
  <section class="sec" id="pricing">
    <header class="sec-head">
      <span class="tag">价格</span>
      <h2>按你需要的规模付费</h2>
      <p>随时可以升级或退出，没有隐藏费用。</p>
    </header>
    <div class="pgrid">
      ${site.pricing.map((p) => `
        <article class="plan ${p.hi ? 'hi' : ''}">
          ${p.hi ? '<span class="pill">最多人选择</span>' : ''}
          <h3>${esc(p.name)}</h3>
          <div class="price"><b>${esc(p.price)}</b><span>${esc(p.unit)}</span></div>
          <p class="pnote">${esc(p.note)}</p>
          <ul>${p.feats.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
          <a class="btn ${p.hi ? 'primary' : 'ghost'} full" href="#">${p.hi ? esc(site.cta.primary) : '了解更多'}</a>
        </article>`).join('')}
    </div>
  </section>`;

  const faq = `
  <section class="sec" id="faq">
    <header class="sec-head">
      <span class="tag">常见问题</span>
      <h2>你可能想先弄清楚</h2>
    </header>
    <div class="faqlist">
      ${site.faq.map((f, i) => `
        <details ${i === 0 ? 'open' : ''}><summary>${esc(f.q)}<i></i></summary><p>${esc(f.a)}</p></details>`).join('')}
    </div>
  </section>`;

  const cta = `
  <section class="sec finalcta">
    <div class="ctabox">
      <h2>${esc(site.headline)}</h2>
      <p>${esc(site.cta.primary)} — 不需要信用卡，五分钟就能看到结果。</p>
      <div class="actions center">
        <a class="btn primary" href="#">${esc(site.cta.primary)}</a>
        <a class="btn ghost" href="#pricing">看看价格</a>
      </div>
    </div>
  </section>`;

  const footer = `
  <footer class="foot">
    <div class="fmain">
      <div class="fbrand"><b>${esc(site.brand)}</b><p>${esc(site.sub).slice(0, 46)}…</p></div>
      <div class="fcol"><b>产品</b>${site.nav.map((n) => `<a href="#features">${esc(n)}</a>`).join('')}</div>
      <div class="fcol"><b>公司</b><a href="#">关于我们</a><a href="#">联系方式</a><a href="#">隐私政策</a></div>
      <div class="fcol"><b>关注</b><a href="#">公众号</a><a href="#">小红书</a><a href="#">Discord</a></div>
    </div>
    <div class="fbot"><span>© ${new Date().getFullYear()} ${esc(site.brand)}. 保留所有权利。</span><span class="made">Built with <b>Covalent</b></span></div>
  </footer>`;

  const css = `
:root{
  --bg:${mode.bg}; --bg2:${mode.bg2}; --fg:${mode.fg}; --muted:${mode.muted};
  --panel:${mode.panel}; --line:${mode.line}; --nav:${mode.nav};
  --ac:${ac.a}; --ac2:${ac.b}; --glow:${ac.glow};
  --r:${mode.radius}; --shadow:${mode.shadow};
  --serif:${serif ? "Georgia,'Songti SC','Source Han Serif SC',serif" : "inherit"};
  --sans:-apple-system,BlinkMacSystemFont,'Segoe UI','HarmonyOS Sans SC','PingFang SC','Microsoft YaHei',sans-serif;
}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth}
body{background:var(--bg);color:var(--fg);font-family:var(--sans);line-height:1.65;-webkit-font-smoothing:antialiased;overflow-x:hidden}
body::before{content:'';position:fixed;inset:0;pointer-events:none;z-index:0;
  background:radial-gradient(60% 45% at 78% -8%, rgba(var(--glow),.20), transparent 70%),
             radial-gradient(45% 40% at 8% 8%, rgba(var(--glow),.10), transparent 70%);}
.wrap{max-width:1180px;margin:0 auto;padding:0 24px;position:relative;z-index:1}
a{color:inherit;text-decoration:none}
img,svg{max-width:100%}

header.nav{position:sticky;top:0;z-index:50;backdrop-filter:blur(18px);background:var(--nav);border-bottom:1px solid var(--line)}
.navin{max-width:1180px;margin:0 auto;padding:14px 24px;display:flex;align-items:center;gap:28px}
.logo{display:flex;align-items:center;gap:10px;font-weight:800;letter-spacing:-.02em;font-size:17px}
.logo i{width:26px;height:26px;border-radius:8px;background:linear-gradient(135deg,var(--ac),var(--ac2));display:grid;place-items:center;color:#fff;font-style:normal;font-size:13px;font-weight:900}
.navlinks{display:flex;gap:24px;font-size:14px;color:var(--muted);margin-left:auto}
.navlinks a:hover{color:var(--fg)}
.navcta{display:flex;gap:10px;align-items:center}
.menubtn{display:none;background:none;border:1px solid var(--line);color:var(--fg);border-radius:8px;padding:6px 10px}

.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 20px;border-radius:calc(var(--r) * .6);font-size:14px;font-weight:650;border:1px solid transparent;transition:.18s ease;white-space:nowrap}
.btn.primary{background:linear-gradient(135deg,var(--ac),var(--ac2));color:#fff;box-shadow:0 10px 30px -12px rgba(var(--glow),.8)}
.btn.primary:hover{transform:translateY(-1px);box-shadow:0 16px 36px -12px rgba(var(--glow),.9)}
.btn.ghost{border-color:var(--line);color:var(--fg);background:var(--panel)}
.btn.ghost:hover{border-color:var(--ac)}
.btn.full{width:100%}
.navcta .btn{padding:8px 16px;font-size:13px}

.hero{display:grid;gap:56px;align-items:center;padding:76px 0 64px;position:relative}
.hero.layout-split{grid-template-columns:1.02fr .98fr}
.hero.layout-center{grid-template-columns:1fr;text-align:center;max-width:860px;margin:0 auto;padding-top:88px}
.hero.layout-center .hero-copy{order:1}
.hero.layout-center .hero-visual{order:2;margin-top:8px}
.hero.layout-center .lede,.hero.layout-center .actions,.hero.layout-center .trust{justify-content:center}
.hero.layout-center .trust{justify-content:center}
.hero.layout-editorial{grid-template-columns:1fr;padding-top:70px}
.hero.layout-editorial h1{font-size:clamp(38px,6.2vw,76px);max-width:14ch}
.hero.layout-editorial .hero-visual{margin-top:12px}
.kicker{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);border:1px solid var(--line);background:var(--panel);padding:6px 12px;border-radius:999px;margin-bottom:22px}
.kicker i{width:6px;height:6px;border-radius:50%;background:var(--ac);box-shadow:0 0 0 4px rgba(var(--glow),.18)}
h1{font-family:var(--serif);font-size:clamp(34px,4.6vw,58px);line-height:1.1;letter-spacing:-.035em;font-weight:800}
.lede{font-size:clamp(15px,1.35vw,18px);color:var(--muted);max-width:52ch;margin-top:20px}
.layout-center .lede{margin-left:auto;margin-right:auto}
.actions{display:flex;gap:12px;margin-top:32px;flex-wrap:wrap}
.actions.center{justify-content:center}
.trust{display:flex;gap:32px;margin-top:44px;flex-wrap:wrap}
.trust div{display:flex;flex-direction:column}
.trust b{font-size:22px;letter-spacing:-.02em}
.trust span{font-size:12.5px;color:var(--muted)}

.hero-visual{position:relative}
.hero-visual::after{content:'';position:absolute;inset:auto 10% -18% 10%;height:120px;background:rgba(var(--glow),.22);filter:blur(50px);z-index:-1}

.mock{border:1px solid var(--line);border-radius:var(--r);background:var(--bg2);box-shadow:var(--shadow);overflow:hidden}
.mock-bar{display:flex;align-items:center;gap:6px;padding:10px 14px;border-bottom:1px solid var(--line);background:var(--panel)}
.mock-bar .dot{width:8px;height:8px;border-radius:50%;background:var(--line)}
.mock-bar em{font-style:normal;font-size:11.5px;color:var(--muted);margin-left:8px;letter-spacing:.04em}
.mock-body{padding:16px;display:flex;gap:14px}
.mock-side{width:44px;display:flex;flex-direction:column;gap:8px;padding-top:4px}
.mock-side i{height:8px;border-radius:3px;background:var(--line)}
.mock-side i.on{background:var(--ac);width:80%}
.mock-main{flex:1;min-width:0}
.mock-kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.kpi{background:var(--panel);border:1px solid var(--line);border-radius:calc(var(--r)*.5);padding:9px 10px;display:flex;flex-direction:column;gap:1px}
.kpi b{font-size:16px;letter-spacing:-.02em}
.kpi span{font-size:10.5px;color:var(--muted)}
.kpi u{text-decoration:none;font-size:10px;color:var(--ac)}
.mock-chart{margin-top:10px;background:var(--panel);border:1px solid var(--line);border-radius:calc(var(--r)*.5);padding:12px}
.mrow p{display:flex;align-items:flex-end;gap:8px;height:86px;margin:0}
.mrow i{flex:1;height:var(--h);border-radius:4px 4px 2px 2px;background:linear-gradient(180deg,var(--ac),rgba(var(--glow),.18))}
.mock-rows{display:flex;flex-direction:column;gap:7px;margin-top:10px}
.mock-rows span{height:9px;border-radius:4px;background:var(--line)}
.mock-rows span:nth-child(1){width:92%}.mock-rows span:nth-child(2){width:74%}.mock-rows span:nth-child(3){width:83%}

.mock-chat .chat{flex-direction:column;gap:10px;padding:16px}
.bub{max-width:82%;padding:9px 12px;border-radius:12px;font-size:12.5px;line-height:1.6}
.bub.them{background:var(--panel);border:1px solid var(--line);border-bottom-left-radius:4px}
.bub.me{align-self:flex-end;background:linear-gradient(135deg,var(--ac),var(--ac2));color:#fff;border-bottom-right-radius:4px}
.bub.me.small{font-size:11.5px;opacity:.9}
.think{display:flex;gap:4px;padding:2px 0}
.think i{width:5px;height:5px;border-radius:50%;background:#fff;opacity:.75;animation:bl 1.1s infinite}
.think i:nth-child(2){animation-delay:.15s}.think i:nth-child(3){animation-delay:.3s}
@keyframes bl{0%,100%{opacity:.3;transform:translateY(0)}50%{opacity:1;transform:translateY(-2px)}}
.bub b{font-weight:650}
.src{display:block;margin-top:5px;font-size:10px;opacity:.7}
.mock-input{border-top:1px solid var(--line);padding:10px 14px;display:flex;justify-content:space-between;font-size:11.5px;color:var(--muted)}
.mock-input b{color:var(--ac)}

.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:16px}
.card{border:1px solid var(--line);border-radius:calc(var(--r)*.55);overflow:hidden;background:var(--panel)}
.thumb{height:74px;background:linear-gradient(150deg,var(--c),color-mix(in srgb,var(--c) 55%,#000))}
.cinfo{padding:8px 9px;display:flex;justify-content:space-between;font-size:11.5px}
.cinfo span{color:var(--muted)}
.cbtn{margin:0 9px 9px;width:calc(100% - 18px);border:1px solid var(--line);background:transparent;color:var(--fg);font-size:10.5px;padding:5px;border-radius:6px;cursor:pointer}
.cbtn:hover{border-color:var(--ac);color:var(--ac)}

.lesson{display:grid;grid-template-columns:1.25fr 1fr;gap:12px;padding:16px}
.screen{position:relative;background:linear-gradient(135deg,rgba(var(--glow),.35),rgba(var(--glow),.08));border-radius:calc(var(--r)*.5);min-height:120px;display:grid;place-items:center}
.play{width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.9);position:relative}
.play::after{content:'';position:absolute;left:13px;top:10px;border-left:11px solid var(--bg);border-top:7px solid transparent;border-bottom:7px solid transparent}
.prog{position:absolute;left:12px;right:12px;bottom:14px;height:3px;background:rgba(255,255,255,.35);border-radius:2px}
.prog i{display:block;width:42%;height:100%;background:#fff;border-radius:2px}
.tc{position:absolute;right:12px;bottom:22px;font-size:10px;color:#fff;opacity:.85}
.chapters{display:flex;flex-direction:column;gap:7px}
.ch{display:grid;grid-template-columns:22px 1fr;gap:6px;padding:8px;border:1px solid var(--line);border-radius:8px;font-size:11px;background:var(--panel)}
.ch em{grid-column:2;font-style:normal;font-size:9.5px;color:var(--muted)}
.ch.on{border-color:var(--ac)}
.ch.on b{color:var(--ac)}

.mock-chartbig .cb{padding:16px}
.cbtop{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px}
.cbtop b{font-size:17px;display:block}
.cbtop span{font-size:10.5px;color:var(--muted)}
.cbtop u{text-decoration:none;font-size:10.5px;color:var(--ac);border:1px solid var(--line);padding:2px 8px;border-radius:999px}
.line{width:100%;height:110px;display:block}
.rings{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}
.ring{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:8px;text-align:center}
.ring b{display:block;font-size:15px;color:var(--ac)}
.ring span{font-size:10px;color:var(--muted)}

.gal{display:grid;grid-template-columns:1.3fr 1fr;grid-template-rows:74px 74px;gap:8px;padding:16px}
.gal .t{border-radius:calc(var(--r)*.4);position:relative;overflow:hidden;display:flex;align-items:flex-end;padding:8px;font-size:10px;color:#fff}
.gal .t span{position:relative;z-index:1}
.t1{grid-row:span 2;background:linear-gradient(160deg,#3a3a44,#12121a)}
.t2{background:linear-gradient(160deg,#5b6b7a,#1a2028)}
.t3{background:linear-gradient(160deg,#7a6a5b,#241d16)}
.t4{background:linear-gradient(160deg,#4a5b4d,#151d16)}
.mock-gallery .gal{grid-template-rows:74px 74px}

.menu{padding:8px 16px 14px}
.mitem{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-bottom:1px dashed var(--line);font-size:12px}
.mitem:last-child{border-bottom:none}
.mitem b{display:block;font-weight:640;font-size:12.5px}
.mitem span{font-size:10.5px;color:var(--muted)}
.mitem em{font-style:normal;color:var(--ac);font-size:12px;font-weight:650}

.sec{padding:76px 0;position:relative;z-index:1}
.sec-head{max-width:620px;margin-bottom:40px}
.sec-head.center{margin-left:auto;margin-right:auto;text-align:center}
.tag{display:inline-block;font-size:11.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--ac);margin-bottom:12px;font-weight:700}
h2{font-family:var(--serif);font-size:clamp(26px,3.2vw,38px);line-height:1.18;letter-spacing:-.03em}
.sec-head p{color:var(--muted);margin-top:12px;font-size:15px}

.fgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:var(--line);border:1px solid var(--line);border-radius:var(--r);overflow:hidden}
.fcard{background:var(--bg);padding:26px 24px;transition:.2s}
.fcard:hover{background:var(--bg2)}
.fnum{font-size:11px;color:var(--ac);letter-spacing:.1em;font-weight:700}
.fcard h3{font-size:16.5px;margin:12px 0 8px;letter-spacing:-.015em}
.fcard p{font-size:13.5px;color:var(--muted);line-height:1.7}

.bands{background:var(--bg2);border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.sgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:26px}
.step b{display:block;font-size:12px;color:var(--ac);letter-spacing:.1em;margin-bottom:10px}
.step h4{font-size:17px;margin-bottom:8px}
.step p{font-size:13.5px;color:var(--muted)}

.qgrid{display:grid;grid-template-columns:repeat(2,1fr);gap:20px}
.quote{border:1px solid var(--line);border-radius:var(--r);padding:26px;background:var(--panel)}
.quote blockquote{font-family:var(--serif);font-size:17px;line-height:1.6;letter-spacing:-.01em}
.quote figcaption{display:flex;align-items:center;gap:10px;margin-top:20px}
.av{width:32px;height:32px;border-radius:50%;background:linear-gradient(135deg,var(--ac),var(--ac2));display:grid;place-items:center;color:#fff;font-size:13px;font-weight:700}
.quote figcaption b{display:block;font-size:13px}
.quote figcaption span{font-size:11.5px;color:var(--muted)}

.pgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;align-items:start}
.plan{border:1px solid var(--line);border-radius:var(--r);padding:26px;background:var(--bg2);position:relative;display:flex;flex-direction:column;gap:14px}
.plan.hi{border-color:var(--ac);box-shadow:0 24px 60px -34px rgba(var(--glow),.75);background:linear-gradient(180deg,rgba(var(--glow),.07),transparent 40%)}
.pill{position:absolute;top:-11px;left:26px;background:var(--ac);color:#fff;font-size:10.5px;padding:3px 10px;border-radius:999px;letter-spacing:.04em}
.plan h3{font-size:14px;color:var(--muted);font-weight:600;letter-spacing:.04em}
.price{display:flex;align-items:baseline;gap:6px}
.price b{font-size:32px;letter-spacing:-.03em;font-family:var(--serif)}
.price span{font-size:12.5px;color:var(--muted)}
.pnote{font-size:12.5px;color:var(--muted);border-bottom:1px solid var(--line);padding-bottom:14px}
.plan ul{list-style:none;display:flex;flex-direction:column;gap:9px;font-size:13px}
.plan li{padding-left:20px;position:relative;color:var(--fg)}
.plan li::before{content:'';position:absolute;left:2px;top:7px;width:9px;height:9px;border-radius:3px;background:rgba(var(--glow),.25);border:1px solid var(--ac)}

.faqlist{display:flex;flex-direction:column;gap:10px;max-width:820px}
details{border:1px solid var(--line);border-radius:calc(var(--r)*.7);background:var(--bg2);padding:0 20px}
summary{cursor:pointer;list-style:none;padding:18px 0;font-size:15px;font-weight:600;display:flex;justify-content:space-between;align-items:center;gap:16px}
summary::-webkit-details-marker{display:none}
summary i{width:14px;height:14px;position:relative;flex:none}
summary i::before,summary i::after{content:'';position:absolute;background:var(--muted);border-radius:2px}
summary i::before{left:0;top:6px;width:14px;height:1.6px}
summary i::after{left:6px;top:0;width:1.6px;height:14px;transition:.2s}
details[open] summary i::after{transform:rotate(90deg);opacity:0}
details p{padding:0 0 18px;color:var(--muted);font-size:13.5px;max-width:66ch}

.finalcta{padding-bottom:96px}
.ctabox{border:1px solid var(--line);border-radius:calc(var(--r)*1.2);padding:64px 32px;text-align:center;background:
  radial-gradient(70% 120% at 50% -20%, rgba(var(--glow),.22), transparent 70%), var(--bg2)}
.ctabox p{color:var(--muted);margin-top:14px}

.foot{border-top:1px solid var(--line);padding:52px 0 28px;position:relative;z-index:1}
.fmain{max-width:1180px;margin:0 auto;padding:0 24px;display:grid;grid-template-columns:1.6fr 1fr 1fr 1fr;gap:32px}
.fbrand b{font-size:17px;letter-spacing:-.02em}
.fbrand p{color:var(--muted);font-size:12.5px;margin-top:8px;max-width:30ch}
.fcol{display:flex;flex-direction:column;gap:8px;font-size:13px;color:var(--muted)}
.fcol b{color:var(--fg);font-size:12px;letter-spacing:.06em;text-transform:uppercase;margin-bottom:2px}
.fcol a:hover{color:var(--fg)}
.fbot{max-width:1180px;margin:36px auto 0;padding:20px 24px 0;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:12px;font-size:12px;color:var(--muted);flex-wrap:wrap}
.made b{color:var(--fg)}

@media (max-width:960px){
  .hero.layout-split{grid-template-columns:1fr;gap:36px;padding-top:48px}
  .fgrid,.sgrid,.pgrid,.qgrid{grid-template-columns:1fr}
  .fmain{grid-template-columns:1fr 1fr}
  .navlinks{display:none}
  .navlinks.open{display:flex;position:absolute;top:60px;left:0;right:0;flex-direction:column;gap:0;background:var(--bg);border-bottom:1px solid var(--line);padding:8px 24px 16px;margin:0}
  .navlinks.open a{padding:10px 0;border-bottom:1px solid var(--line)}
  .menubtn{display:block}
  .navcta{margin-left:auto}
  .sec{padding:56px 0}
  .lesson{grid-template-columns:1fr}
  .ctabox{padding:44px 20px}
}
@media (max-width:600px){
  .cards{grid-template-columns:1fr}
  .mock-kpis{grid-template-columns:1fr 1fr}
  .trust{gap:20px}
  .hero{padding:40px 0 44px}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`;

  const js = `
(function(){
  var m=document.querySelector('.menubtn'),n=document.querySelector('.navlinks');
  if(m)m.addEventListener('click',function(){n.classList.toggle('open')});
  var els=document.querySelectorAll('.fcard,.plan,.quote,.step');
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){
      es.forEach(function(e){ if(e.isIntersecting){ e.target.style.opacity=1; e.target.style.transform='none'; io.unobserve(e.target);} });
    },{threshold:.12});
    els.forEach(function(el,i){ el.style.opacity=0; el.style.transform='translateY(14px)'; el.style.transition='opacity .5s ease '+(i%3*60)+'ms,transform .5s ease '+(i%3*60)+'ms'; io.observe(el); });
  }
})();
`;

  const html = `<!DOCTYPE html>
<html lang="zh-CN" data-mode="${site.style}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(site.brand)} — ${esc(headline)}</title>
<meta name="description" content="${esc(sub)}">
<meta property="og:title" content="${esc(site.brand)} — ${esc(headline)}">
<meta property="og:description" content="${esc(sub)}">
<meta property="og:type" content="website">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="${ac.a}"/><text x="32" y="44" font-family="system-ui,-apple-system,sans-serif" font-size="36" font-weight="700" text-anchor="middle" fill="#ffffff">${esc(site.brand.charAt(0))}</text></svg>`)}">
<link rel="stylesheet" href="./assets/styles.css">
</head>
<body>
<header class="nav"><div class="navin">
  <a class="logo" href="#"><i>${esc(site.brand.charAt(0))}</i>${esc(site.brand)}</a>
  <nav class="navlinks">${navLinks}</nav>
  <div class="navcta">
    <a class="btn ghost" href="#pricing">登录</a>
    <a class="btn primary" href="#pricing">${esc(site.cta.primary)}</a>
    <button class="menubtn" aria-label="菜单">☰</button>
  </div>
</div></header>
<main class="wrap">
${hero}
${statsBar(site)}
${features}
${steps}
${quotes}
${pricing}
${faq}
${cta}
</main>
${footer}
<script src="./assets/main.js" defer></script>
</body>
</html>`;

  return { html: html.trim() + '\n', css: css.trim() + '\n', js: js.trim() + '\n' };
}

function statsBar(site) {
  return `<div class="wrap" style="padding-bottom:8px"><div style="display:flex;gap:40px;flex-wrap:wrap;border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:22px 0;justify-content:space-between;font-size:12.5px;color:var(--muted);letter-spacing:.04em">
    <span>信任我们的人</span>${site.stats.map((s) => `<span><b style="color:var(--fg);font-size:15px;margin-right:6px">${esc(s.v)}</b>${esc(s.k)}</span>`).join('')}
  </div></div>`;
}

module.exports = { parts: render, esc };
