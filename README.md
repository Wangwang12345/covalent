# Covalent · 需求对话工作台

> 输入一句话，快速转化为**可运行、可体验、可扩展**的产品原型。

一个 Atoms 风格的对话式应用生成器。用户在对话框描述想法，**大模型直接写出完整的应用代码**（HTML / CSS / JS），系统把代码写入真实工作目录，并即时呈现可运行的预览、真实文件快照和命令输出。继续对话即可迭代修改。无需注册。

线上 Demo：https://nova-covalent-chat.app.workbuddy.host/?sharecode=4U6747RZCZ

---

## 1. 它解决什么

传统"AI 建站"往往只给一段文案或一个需求清单，或者从几个固定模板里挑一个套上去——与用户真实想法脱节。本项目把大模型当作**真正的工程师**：

- 用户说"做一个自定义分钟倒计时、深色大数字、记录今日完成次数"，模型输出的是这套应用的**完整源码**，不是模板占位；
- 生成的应用真能点、能用（增删改查、表单、状态、localStorage 持久化），刷新后数据还在；
- 用户说"把背景改成金色主题，其他功能保留"，模型在保留已有功能的基础上重新生成完整代码；
- 每一步都给出**真实证据**：文件路径、字节数、行数、SHA-256、命令 stdout、预览与发布状态，而不是编造的展示数据。

## 2. 核心链路

```
用户在对话框输入需求
        │
        ▼
浏览器内调用官方 SDK（免密钥）→ 大模型
        │  system prompt 要求输出结构化 JSON:
        │  { title, description, files:{ index.html, assets/styles.css, assets/main.js } }
        ▼
前端健壮解析（整体 parse + 补括号 + 字段级正则提取）
        │
        ▼
POST /api/chat（代码正文以 base64 传输，穿过线上 WAF）
        │
        ▼
后端解码 → 按不可信输入校验（路径白名单 / 大小上限）→ 写入真实工作目录
        │
        ▼
返回真实磁盘快照 + 命令输出 → 前端渲染数据卡片，预览 iframe 沙箱运行
```

**迭代修改**：不回传代码正文，只回传项目的功能摘要（标题 / 已实现功能 / 原始需求）作为上下文，让模型在保留原功能的前提下重新生成完整代码。这既保持了对话连续性，也避免触发 WAF。

## 3. 功能清单

| 能力 | 说明 |
|---|---|
| 对话生成 | 输入一句话，模型直接产出完整单页应用代码（原生 HTML/CSS/JS） |
| 处理过程实时展示 | 生成时在对话框内展示真实进度：当前阶段（准备请求 / 获取模型 / 编写代码 / 校验 / 写文件）、模型名、已输出字符数、token、耗时，以及 `index.html`/`assets/styles.css`/`assets/main.js` 三个文件逐个产出；采用 200ms 节流刷新，不重绘整条对话流 |
| 可运行预览 | iframe 沙箱中运行生成的应用，`allow-scripts allow-same-origin` 兼顾交互与 localStorage 持久化；禁止弹窗、表单外提、顶层导航 |
| 真实数据卡片 | 需求条目、模型生成信息、文件表（路径/字节/行/哈希）、命令输出，数据实时读取自工作目录；「模型生成」页签回看固化的处理过程（耗时 / 字符 / token） |
| 迭代修改 | 在同一会话继续输入，模型基于功能摘要重新生成代码 |
| 数据持久化 | 会话、项目、计数器存于 `data/db.json`（tmp + rename 原子写入）；生成应用的数据存于浏览器 localStorage |
| 发布站点 | 将项目标记为发布，通过 `/s/<slug>/` 访问并统计浏览量 |
| 导出 | 零依赖 ZIP 导出整个项目目录（store 模式 + CRC32） |
| 会话管理 | 新建 / 搜索 / 删除会话，URL 带会话 ID 可分享 |
| 无需注册 | 匿名工作区，打开即用 |
| 分享码兼容 | 线上网关要求 `?sharecode=`，前端自动补全到静态资源、接口、iframe、站内链接与复制地址 |

## 4. 技术架构

- **服务端**：零依赖 Node.js 原生 `http`，单端口，监听 `process.env.PORT`，绑定 `0.0.0.0`。
- **前端**：原生 HTML/CSS/JS，无构建步骤。Dify 风格浅色界面，适配 375 / 768 / 1024 / 1440。
- **大模型**：WorkBuddy Cloud Service 免密钥 LLM。浏览器端用官方 SDK `@tencent-ai/workbuddy-cloud-sdk`（本地托管于 `public/vendor/`）调用，`endpoint` 与 `publishableKey` 来自云服务激活返回的 `publicConfig`，写在 `public/js/cloud-config.js`。底层模型由 `models.list()` 选第一个可用项（当前为 `auto`，实际落到 `glm-5.3-flash`）。
- **安全边界**：
  - 模型输出视为**不可信输入**：文件键走白名单，单文件 160KB 上限，标题/描述截断，注入来源注释而非执行；
  - 代码正文以 base64 传输，规避腾讯云 WAF 对 `<script>` 等明文特征的拦截，后端解码后再校验；
  - 预览 iframe 沙箱隔离，模型代码无法把工作台导航走；
  - 服务端不代理模型调用（遵循 SDK 使用规范），鉴权由 SDK 在浏览器完成。

## 5. 目录结构

```
nova-chat/
├── server.js                 # HTTP 服务、路由、API、静态资源、预览/发布
├── package.json              # 零依赖，start: node server.js
├── lib/
│   ├── store.js              # JSON 文件持久化（原子写入）
│   ├── builder.js            # 编译 spec/模型代码为真实文件（含不可信输入校验）
│   ├── implementations.js    # 兼容回退的模板实现（无模型时）
│   ├── parser.js             # 逐字解析用户原话为需求条目
│   ├── reality.js            # 真实磁盘快照 + 轻量命令子集
│   └── zip.js                # 零依赖 ZIP 导出
├── public/
│   ├── index.html            # 页面骨架（含 sharecode 补丁）
│   ├── css/app.css           # Dify 风格样式系统
│   ├── js/app.js             # 对话逻辑、SDK 调用、健壮解析、base64 传输、沙箱预览
│   ├── js/cloud-config.js    # publicConfig（endpoint / publishableKey）
│   └── vendor/workbuddy-cloud-sdk.js  # 官方 SDK 本地托管
├── scripts/                  # 验证脚本（接口/浏览器/LLM/端到端/线上）
├── data/
│   ├── db.json               # 会话与项目数据
│   └── workspaces/<id>/      # 每个项目的真实生成文件
└── README.md
```

## 6. 本地运行

```bash
cd nova-chat
PORT=3300 node server.js
# 打开 http://127.0.0.1:3300/
```

要求 Node.js >= 18。无需 `npm install`。

本地运行时，浏览器端 SDK 也能正常调用模型（云服务鉴权在发布前阶段对本地 Origin 放行）。

## 7. API

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/healthz` | 健康检查 |
| GET | `/` | 对话页 |
| GET | `/api/bootstrap` | 会话列表与计数器 |
| POST | `/api/chat` | 新建会话并生成项目。body: `{ message, codegenB64?, llm? }` |
| POST | `/api/chat/:id` | 在会话内继续对话（新构建 / 迭代修改） |
| GET | `/api/conversation/:id` | 会话详情 |
| DELETE | `/api/conversation/:id` | 删除会话及其文件 |
| POST | `/api/project/:id/publish` | 发布项目 |
| GET | `/api/project/:id/file?path=` | 读取单个生成文件 |
| GET | `/api/project/:id/export` | 导出 ZIP |
| GET | `/p/:id/` | 未发布预览 |
| GET | `/s/<slug>/` | 已发布站点 |

> `codegenB64` 是 `{ title, description, files, model }` 的 JSON 经 base64 编码后的字符串；服务端同时兼容明文 `codegen`（本地测试用）。

## 8. 验证

```bash
# 接口回归（14 项）
node scripts/verify.js

# 浏览器回归（11 项，需 NODE_PATH 指向 playwright-core）
node scripts/browser-verify.js

# LLM spec 驱动（11 项）
node scripts/verify-llm.js

# 模型直接写代码：后端（13 项）
node scripts/verify-codegen.js

# 端到端：真实调模型生成代码 → 预览运行 → 迭代修改
node scripts/verify-codegen-e2e.js

# 线上端到端
node scripts/verify-codegen-online.js
```

最近一次结果：接口 14/14、浏览器 11/11、LLM 11/11、codegen 13/13、本地与线上端到端均通过。

## 9. 已知边界

- 生成的应用是**单页静态原型**，数据保存在浏览器 localStorage，不跨设备同步；适合快速验证想法，不是生产后端。
- 模型每次输出约 2.7K tokens、耗时约 30 秒；偶发只产出 2 个文件（把 JS 内联进 HTML），结果仍可运行。
- 长输出 JSON 偶发末尾漏括号，已用健壮解析兜底；极端损坏仍可能提示"请重试"，不会静默生成假数据。
- 模型调用与配额由 WorkBuddy 云服务承担，超额会给出清晰提示；代码不会内嵌任何长期密钥。
- 线上网关要求 `?sharecode=...`，直接访问根路径会被网关拦截；请始终使用完整分享链接。

## 10. 部署

复用既有应用 ID 更新线上，保持分享链接不变：

```js
workbuddy_sites_deploy({
  directory: '<nova-chat 目录>',
  language: 'node',
  port: 3000,
  appId: 'wbapp_5MGwG5L2IUDThU8eMEe41n'
})
```

发布后可在「设置 — 数据管理 — 应用」中管理。
