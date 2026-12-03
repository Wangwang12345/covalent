# Covalent — 一个会写代码的 AI 工程师

> 不是展示 AI 概念，而是真的让一个工程师 Agent 在工作目录里跑命令、写文件、交付可发布站点。

- **在线 Demo**：https://covalent-studio.app.workbuddy.host/?sharecode=LVWRXK7A3R
- **本地运行**：`npm start`，默认 `http://localhost:3000`
- **技术栈**：Node.js（零第三方依赖）+ 原生 HTML / CSS / JavaScript
- **形态**：单端口 HTTP 服务，数据保存在本地文件，不需要注册，也不依赖外部数据库

---

## 1. 验收条件对照

| Demo 要求 | 本项目实现 | 如何验收 |
| --- | --- | --- |
| **具备真实交互，而非纯静态展示** | 首页可提交建站任务；工作台会真实推进构建；可切换终端 / 预览 / 代码；可聊天改稿；可撤销、发布、复制链接 | 在首页输入一句需求并提交，观察工作台步骤和终端逐条出现 |
| **具备数据持久化** | `data/db.json` 保存项目、积分、会话、发布状态、访问计数；`data/workspaces/<projectId>/` 保存真实产物文件；JSON 采用 tmp + rename 原子写入 | 刷新页面、重新打开工作台，项目列表、构建进度、积分、发布状态仍在 |
| **覆盖初始化流程** | 首次进入自动建立匿名工作区（Cookie `cv_ws`），赠送 120 积分；首页与工作台都提供新建构建入口 | 无痕窗口直接打开 Demo，无需注册即可开始建站 |
| **覆盖核心主流程** | 输入需求 → 行业 / 风格 / 品牌 → 生成 18 步执行计划 → 真实执行命令 → 写入 6 个文件 → 自检 → 预览 → 改稿 → 发布 | 从首页「开始构建」一路操作到「发布」 |
| **至少一个延展 / 衍生能力** | ① 自然语言改代码并撤销；② 发布独立静态站点；③ 会话 2 展示真实 HTTP 访问日志；④ 多文件源码查看 | 完成后说「换成青色，标题再短一点」，再去「会话 2」查看发布后的访问记录 |

---

## 2. 快速开始

```bash
npm start
```

打开 `http://localhost:3000`。首次进入自动获得积分，无需账号。

如 3000 端口被占用：

```bash
PORT=3101 npm start
```

> 线上分享链接带有 `?sharecode=…`，它是访问网关的凭证。前端会自动把它带到页面内跳转、接口请求和静态资源地址上。本地运行不需要这个参数。

---

## 3. 核心使用流程

### 3.1 初始化

- 首次访问自动写入匿名工作区 Cookie：`cv_ws`
- 积分规则：每日恢复至 120，上限 240；建站消耗 40；改稿消耗 5
- 首页和工作台都内置 6 个已发布的种子项目，可直接查看真实产物

### 3.2 创建项目

输入一句自然语言需求，例如：

```text
给一家旧书店做个线上小站，能查库存、预约到店取书，还要有会员借阅记录
```

可选：行业、视觉风格、品牌名。不填行业时由内容引擎自动识别。

### 3.3 工程师执行

Agent 名为「亚历克斯」。每个项目会被编译成 18 步执行计划，步骤类型包括：

- `say`：说明当前判断
- `cmd`：执行命令
- `write`：写入文件
- `done`：完成与自检结论

典型执行序列：

```bash
pwd && ls
mkdir -p assets content
write assets/styles.css
write index.html
write content/site.json
write assets/main.js
write README.md
write package.json
wc -c index.html assets/styles.css assets/main.js | tail -1
grep -c "<section" index.html
ls -R
```

进度由「开始时间 + 步骤时间戳」推导，轮询接口只负责补执行到点的步骤。因此刷新、换标签页不会从头播放。

### 3.4 查看产物

工作台右栏提供三个视图：

- **终端**：真实命令与输出，包括 `exit 0`、文件大小、`grep` 自检结果
- **预览**：以 1280px 虚拟视口渲染真实项目目录，支持桌面 / 手机切换
- **代码**：文件树 + 带行号源码，覆盖全部 6 个文件

每个项目实际生成：

```text
data/workspaces/<projectId>/
├── index.html
├── assets/
│   ├── styles.css
│   └── main.js
├── content/
│   └── site.json
├── README.md
└── package.json
```

### 3.5 发布

完成后点击「发布」，站点地址为：

```text
/s/<slug>/
```

服务器直接服务项目工作目录中的静态文件。访问会写入：

- 项目 `views` 计数
- 「会话 2」的 HTTP 日志

---

## 4. 延展能力

### 4.1 自然语言改稿

已完成项目支持以下指令：

| 指令示例 | 实际行为 |
| --- | --- |
| `换成青色` | 修改 `assets/styles.css` 的 `--ac` / `--ac2` / `--glow`，并执行 `grep -n "--ac:"` 验证 |
| `改成浅色` / `改成复古纸张` | 重写样式与 `index.html` 的 `data-mode` |
| `标题再短一点` | 截短 headline，并重写 `index.html` 与 `content/site.json` |
| `标题改成「新的标题」` | 直接替换主标题 |
| `品牌名改成「新的品牌」` | 同步品牌名、slug、HTML、JSON、README |

多条意图可以合并处理，例如：

```text
换成青色，标题再短一点
```

改稿会真实修改磁盘文件，并在终端追加 `patch <file> +N -M`。

识别不到意图时返回明确错误，不会假装修改；没有产生实际变更时不扣积分。

### 4.2 快照与撤销

每次改稿前保存：

- 完整 `site` spec
- 所有产物文件正文

最多保留 6 步历史。撤销时恢复文件内容与 spec，并写入 `revert` 终端记录。

### 4.3 会话 2：HTTP 访问日志

终端区分为：

- **会话 1**：Agent 的工作过程
- **会话 2**：站点发布后的真实访问请求，包括路径与状态码

这是对「部署后」阶段的直接观测，而不是静态文案。

### 4.4 种子项目与展示页

`scripts/seed.js` 会生成 6 个已完成、已发布的种子项目，覆盖不同行业与风格。首页的展示区直接读取这些真实产物。

---

## 5. 持久化设计

### 5.1 数据层

```text
data/
├── db.json                 # 项目、工作区、积分、计数器
└── workspaces/
    └── <projectId>/        # 每个项目的真实文件树
```

`db.json` 核心结构：

```json
{
  "projects": [
    {
      "id": "pj_xxx",
      "slug": "brand",
      "site": {},
      "run": { "startedAt": 0, "steps": [], "execIdx": 18 },
      "term": [],
      "notes": [],
      "history": [],
      "published": 0,
      "views": 0
    }
  ],
  "workspaces": {},
  "counters": { "builds": 0, "sites": 0, "tweaks": 0 }
}
```

### 5.2 一致性

- JSON 写入采用 `db.json.tmp + rename`，避免半截文件
- 文件产物直接写入项目目录
- 构建执行使用 `execIdx` 保证步骤幂等，不会重复写同一文件
- 所有状态在服务端，浏览器只负责轮询与渲染

> 这是单进程文件型持久化，适合 Demo 与单机部署。多实例部署时需要将 store 替换为数据库或共享存储。

---

## 6. 目录结构

```text
covalent/
├── server.js               # HTTP 服务、路由、API、静态服务
├── package.json
├── lib/
│   ├── content.js          # 行业知识包、内容生成、中文关键词抽取
│   ├── site.js             # HTML / CSS / JS 模板
│   ├── scaffold.js         # 多文件项目脚手架与 18 步执行计划
│   ├── pipeline.js         # 状态推进、改稿解析、短标题处理
│   ├── exec.js             # 轻量 shell：真实文件系统操作
│   └── store.js            # JSON 文件型持久化
├── public/
│   ├── index.html          # 首页
│   ├── app.html            # 工作台
│   ├── css/                # 首页与工作台样式
│   └── js/                 # 首页与工作台交互
├── scripts/
│   └── seed.js             # 生成种子项目
└── data/                   # 运行时生成，勿手动编辑
```

---

## 7. API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/me` | 当前匿名工作区、积分 |
| GET | `/api/stats` | 构建数、发布数、访问数 |
| GET | `/api/showcase` | 已发布种子项目 |
| GET | `/api/projects` | 项目列表 |
| POST | `/api/projects` | 创建项目并启动构建 |
| GET | `/api/project/:id` | 项目详情与执行进度 |
| DELETE | `/api/project/:id` | 删除项目及其工作目录 |
| GET | `/api/project/:id/file?path=...` | 读取真实产物文件 |
| POST | `/api/project/:id/publish` | 发布站点 |
| POST | `/api/project/:id/tweak` | 自然语言改稿 |
| POST | `/api/project/:id/undo` | 撤销上一步 |
| GET | `/p/:id/` | 实时工作目录预览 |
| GET | `/s/:slug/` | 已发布站点 |

示例：

```bash
# 创建项目
curl -X POST http://localhost:3000/api/projects \
  -H 'Content-Type: application/json' \
  -d '{"idea":"给一家独立咖啡店做个官网，能预约座位"}'

# 读取文件
curl 'http://localhost:3000/api/project/<id>/file?path=assets/styles.css'

# 改稿
curl -X POST http://localhost:3000/api/project/<id>/tweak \
  -H 'Content-Type: application/json' \
  -d '{"text":"换成青色，标题再短一点"}'
```

---

## 8. 如何扩展

### 8.1 增加行业内容

在 `lib/content.js` 的行业知识包中添加关键词、标题、功能点、定价、FAQ 等，然后更新检测词表。新增行业不需要修改前端。

### 8.2 增加改稿意图

1. 在 `lib/pipeline.js` 的 `parseTweak()` 中新增 op
2. 在 `server.js` 的 `/tweak` 分支中应用 op
3. 标记需要重写的文件，系统会自动生成 diff、写盘、刷新预览

### 8.3 替换 Agent 引擎

当前执行引擎是确定性的内置规则引擎，不调用外部大模型。若接入真实 LLM：

- 保持 `lib/scaffold.js` 的步骤协议：`say` / `cmd` / `write` / `done`
- 将 `pipeline.advance()` 中的步骤生成替换为模型规划结果
- 保留现有真实文件写入、终端、预览、撤销和发布链路

### 8.4 替换持久化

将 `lib/store.js` 的 `get()` / `save()` 换成数据库实现即可；工作目录文件可继续使用文件系统，也可迁移到对象存储。

---

## 9. 已知边界

- Agent 使用**内置确定性规则引擎**，不会调用外部大模型，因此内容是模板驱动的，不是开放式生成。
- `lib/exec.js` 只实现 Agent 需要的命令子集，不是完整 shell，也不接受用户任意输入。
- 单进程 + 文件存储，不适合多实例并发部署。
- 积分是演示机制，不涉及真实支付。
- 线上分享链接依赖访问凭证；请使用带 `?sharecode=…` 的完整链接。

---

## 10. 验证方式

### 10.1 本地冒烟测试

```bash
# 启动服务
npm start

# 健康检查
curl http://localhost:3000/healthz

# 统计
curl http://localhost:3000/api/stats

# 项目列表
curl http://localhost:3000/api/projects
```

### 10.2 本次交付已完成的验收

- 干净浏览器会话完成：输入需求 → 创建项目 → 18 步执行 → 6 文件落盘
- 终端验证：`pwd` 返回 `/workspace`，`wc | tail -1` 正确输出汇总行
- 改稿验证：CSS 文件中 `--ac` 真实变化，headline 真实截短
- 撤销能力：每次改稿前保存文件与 spec 快照（最多 6 步），支持一键恢复
- 发布验证：`/s/<slug>/` 返回真实静态站点
- 会话 2：发布后访问产生 HTTP 日志
- 移动端：项目抽屉可打开、选择后自动收起
- 无 Cookie 场景：通过 URL 凭证加载资源并完成建站，无 403

---

## 11. 部署

该服务满足单端口部署要求：

- 监听 `process.env.PORT`
- 所有静态资源与 API 由同一个 Node 服务提供
- 无第三方运行时依赖
- 启动命令：`node server.js`

部署后请使用完整分享链接访问；应用可在 WorkBuddy 的「设置 — 数据管理 — 应用」中管理。
