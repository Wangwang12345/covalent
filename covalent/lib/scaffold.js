'use strict';
/**
 * Turns a content spec into a real multi-file project on disk,
 * plus the step-by-step script the engineer agent follows while doing it.
 */
const fs = require('fs');
const path = require('path');
const siteRenderer = require('./site');

function buildFiles(site) {
  const p = siteRenderer.parts(site, {});
  const meta = {
    name: site.brand,
    domain: site.domain,
    domainLabel: site.domainLabel,
    topic: site.topic,
    style: site.style,
    accent: site.accent,
    headline: site.headline,
    sub: site.sub,
    sectionOrder: ['nav', 'hero', 'stats', 'features', 'steps', 'quotes', 'pricing', 'faq', 'cta', 'footer'],
    generatedBy: 'covalent/1.0',
    generatedAt: null,
  };

  const readme = `# ${site.brand}

${site.sub}

## 结构

\`\`\`
.
├── index.html            页面结构（无框架，语义化标签）
├── assets
│   ├── styles.css        设计令牌 + 全部样式（约 ${Math.round(p.css.length / 1024)} KB）
│   └── main.js           移动端菜单与滚动入场
├── content
│   └── site.json         文案与配置，改这里不用碰 HTML
└── README.md
\`\`\`

## 本地运行

\`\`\`bash
npx serve .        # 或者任意静态服务器
\`\`\`

## 约定

- 颜色全部走 \`--accent\` 与 \`--glow\` 两个令牌，换色只改一处。
- 断点：960px（平板）、600px（手机）。
- 不引入任何第三方依赖，首屏无阻塞脚本。
`;

  const pkg = {
    name: site.slug,
    version: '1.0.0',
    private: true,
    description: site.sub,
    scripts: { dev: 'npx serve .', build: 'echo "static site — nothing to build"' },
    keywords: site.keywords.slice(0, 5),
  };

  return {
    'index.html': p.html,
    'assets/styles.css': p.css,
    'assets/main.js': p.js,
    'content/site.json': JSON.stringify(meta, null, 2) + '\n',
    'README.md': readme,
    'package.json': JSON.stringify(pkg, null, 2) + '\n',
  };
}

/** Normalised list of what the agent does, in order. */
function buildSteps(site) {
  return [
    { kind: 'say', text: '先看一下当前目录里有什么，再决定是复用还是从空开始。' },
    { kind: 'cmd', cmd: 'pwd && ls' },
    { kind: 'say', text: '工作区是空的。我把目录骨架建出来：assets 放静态资源，content 放文案。' },
    { kind: 'cmd', cmd: 'mkdir -p assets content' },
    { kind: 'say', text: `先写样式：把 ${site.brand} 的设计令牌、排版层级和断点定下来，颜色只留一个入口。` },
    { kind: 'write', file: 'assets/styles.css', note: '设计令牌 + 全站样式' },
    { kind: 'say', text: '接着写页面结构。语义化标签，导航、首屏、能力、定价、问答、页脚六段，文案先占位。' },
    { kind: 'write', file: 'index.html', note: '页面骨架与全部区块' },
    { kind: 'write', file: 'content/site.json', note: '文案与配置抽离' },
    { kind: 'say', text: '补一层交互：移动端菜单、滚动入场。只用原生 API，不引框架。' },
    { kind: 'write', file: 'assets/main.js', note: '菜单与入场动画' },
    { kind: 'write', file: 'README.md', note: '给接手的人看的说明' },
    { kind: 'write', file: 'package.json', note: '运行脚本' },
    { kind: 'say', text: '写完了，验一下：先看体量，再数一下区块，别漏段。' },
    { kind: 'cmd', cmd: 'wc -c index.html assets/styles.css assets/main.js | tail -1' },
    { kind: 'cmd', cmd: 'grep -c "<section" index.html' },
    { kind: 'cmd', cmd: 'ls -R' },
    { kind: 'done', text: '目录干净，样式和结构都齐了。右侧预览就是刚刚写出来的这一版。' },
  ];
}

function writeFiles(root, files) {
  for (const rel of Object.keys(files)) {
    const full = path.join(root, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, files[rel], 'utf8');
  }
}

module.exports = { buildFiles, buildSteps, writeFiles };
