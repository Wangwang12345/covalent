# Orbitly

Orbitly 用越少，越说明它做对了——团队该被自动化吃掉的部分，我们全吃掉。

## 结构

```
.
├── index.html            页面结构（无框架，语义化标签）
├── assets
│   ├── styles.css        设计令牌 + 全部样式（约 16 KB）
│   └── main.js           移动端菜单与滚动入场
├── content
│   └── site.json         文案与配置，改这里不用碰 HTML
└── README.md
```

## 本地运行

```bash
npx serve .        # 或者任意静态服务器
```

## 约定

- 颜色全部走 `--accent` 与 `--glow` 两个令牌，换色只改一处。
- 断点：960px（平板）、600px（手机）。
- 不引入任何第三方依赖，首屏无阻塞脚本。
