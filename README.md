# 产研工作台 (Prod Workbench)

> 面向中小规模产研团队的 **AI 驱动一体化协作工作台**，覆盖「需求管理 → 任务拆解 → 文档协作 → AI 自动研发」的完整链路。

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite)](https://vitejs.dev/)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express)](https://expressjs.com/)
[![Claude](https://img.shields.io/badge/Claude-Sonnet-cc785c?logo=anthropic)](https://www.anthropic.com/)

---

## 📖 项目简介

**产研工作台**是一个集成了传统项目管理与 AI 自动研发能力的全栈应用。它不仅提供常规的需求池、任务看板、文档协作功能，更核心的是内置了一套 **Multi-Agent 编排引擎** —— 用户只需输入一句话产品想法，AI 即可自动完成需求澄清、PRD 撰写、技术方案设计、前后端代码生成与测试评审的完整研发流程。

### demo

<img src="./1.png" title="产研工作台 1" alt="Fullstack Workbench" width="90%">
<img src="./2.png" title="产研工作台 2" alt="Fullstack Workbench" width="90%">
<img src="./3.png" title="产研工作台 3" alt="Fullstack Workbench" width="90%">
<img src="./4.png" title="产研工作台 4" alt="Fullstack Workbench" width="90%">
<img src="./5.png" title="产研工作台 5" alt="Fullstack Workbench" width="90%">
<img src="./6.png" title="产研工作台 6" alt="Fullstack Workbench" width="90%">

### 核心亮点

- 🤖 **AI 全自动化研发**：基于 Claude 多智能体协作，从需求到代码一键生成
- 📋 **结构化需求管理**：支持优先级、状态流转、标签筛选的需求池
- 📊 **可视化任务看板**：拖拽式任务状态管理，支持关联需求
- 📝 **飞书文档集成**：深度集成 Lark/飞书文档，支持导入、同步、在线预览
- 🔄 **人机协同确认**：关键节点（需求澄清、方案确认）请求人类审批，确保质量可控
- ⚡ **实时流式交互**：SSE 推送工作流状态与 AI 消息，体验流畅

---

## 🏗️ 系统架构

```text
┌─────────────────────────────────────────────────────────────────────┐
│                         前端层 (React + Vite)                        │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐               │
│  │ AI 开发   │ │ 需求池    │ │ 任务看板  │ │ 文档协作  │               │
│  │ (Chat)   │ │(Features)│ │ (Board)  │ │  (Docs)  │               │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘               │
│       └─────────────┴─────────────┴─────────────┘                    │
│                          React Router v6                             │
└───────────────────────────────┬─────────────────────────────────────┘
                                │ RESTful API / SSE
┌───────────────────────────────▼─────────────────────────────────────┐
│                      后端层 (Node + Express)                         │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │
│  │ 需求 API  │ │ 任务 API  │ │ 文档 API  │ │ 会话 API  │ │ 工作流 API│  │
│  │/features │ │  /tasks  │ │  /docs   │ │  /chat   │ │ /workflow│  │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘  │
│       └─────────────┴─────────────┴─────────────┴─────────────────┘  │
│                          内存存储 (Store)                            │
│                    ┌─────────────────────────────┐                   │
│                    │   飞书 Lark CLI 文档解析服务   │                   │
│                    └─────────────────────────────┘                   │
└───────────────────────────────┬─────────────────────────────────────┘
                                │ JSON-RPC (stdin/stdout)
┌───────────────────────────────▼─────────────────────────────────────┐
│                     AI 编排层 (Python + Claude SDK)                  │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌──────────────┐  │
│  │ 需求澄清  │ │ PRD生成  │ │ 技术设计  │ │ 代码生成  │ │ 测试/评审    │  │
│  │ Clarify │ │   PM    │ │Architect│ │Dev FE/BE│ │  QA/Review   │  │
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘ └──────────────┘  │
│                                                                     │
│              8 个专家智能体 · 分阶段流水线 · 人机确认卡点               │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 🛠️ 技术栈

### 前端

| 技术 | 版本 | 用途 |
|---|---|---|
| [React](https://react.dev/) | 18.3 | UI 框架 |
| [TypeScript](https://www.typescriptlang.org/) | 5.4 | 类型安全 |
| [Vite](https://vitejs.dev/) | 5.2 | 构建工具 / 开发服务器 |
| [React Router](https://reactrouter.com/) | 6.23 | 客户端路由 |

### 后端

| 技术 | 版本 | 用途 |
|---|---|---|
| [Node.js](https://nodejs.org/) | 20 LTS | 运行时 |
| [Express](https://expressjs.com/) | 4.19 | Web 框架 |
| [TypeScript](https://www.typescriptlang.org/) | 5.4 | 类型安全 |
| [tsx](https://github.com/privatenumber/tsx) | 4.11 | TS 执行与热重载 |
| [Multer](https://github.com/expressjs/multer) | 1.4 | 文件上传 |
| [Mammoth](https://github.com/mwilliamson/mammoth.js) | 1.12 | Word 文档解析 |
| [pdf-parse](https://gitlab.com/autokent/pdf-parse) | 2.4 | PDF 文档解析 |

### AI 编排器

| 技术 | 用途 |
|---|---|
| Python 3.11+ | 运行时 |
| [Anthropic Claude SDK](https://github.com/anthropics/anthropic-sdk-python) | 大模型调用 |
| python-dotenv | 环境变量管理 |

### 外部依赖

- **飞书 Lark CLI**：文档搜索、导入、同步（需单独安装并登录）

---

## 📁 项目结构

```
.
├── frontend/                    # 前端应用 (React + Vite)
│   ├── src/
│   │   ├── api/
│   │   │   └── client.ts        # 统一 API 客户端 (fetch 封装)
│   │   ├── components/
│   │   │   ├── Nav.tsx          # 顶部导航栏
│   │   │   ├── ChatContainer.tsx   # AI 聊天会话容器
│   │   │   ├── MessageList.tsx     # 消息列表
│   │   │   ├── MessageInput.tsx    # 消息输入框
│   │   │   ├── WorkflowStages.tsx  # 工作流阶段可视化
│   │   │   ├── ArtifactPanel.tsx   # 产物文件列表
│   │   │   ├── ArtifactPreviewPanel.tsx  # 产物预览
│   │   │   ├── ConfirmationCard.tsx      # 人机确认卡片
│   │   │   └── LarkDocViewer.tsx         # 飞书文档查看器
│   │   ├── pages/
│   │   │   ├── ChatPage.tsx         # AI 开发主页面
│   │   │   ├── FeaturesPage.tsx     # 需求池页面
│   │   │   ├── BoardPage.tsx        # 任务看板页面
│   │   │   ├── DocsPage.tsx         # 文档协作页面
│   │   │   └── ArtifactViewerPage.tsx   # 产物独立查看页
│   │   ├── types.ts             # 全局 TypeScript 类型定义
│   │   ├── App.tsx              # 根组件 & 路由配置
│   │   ├── main.tsx             # 应用入口
│   │   └── index.css            # 全局样式
│   ├── package.json
│   ├── vite.config.ts           # Vite 配置 (含 API 代理)
│   ├── tsconfig.json
│   └── .env.example
│
├── backend/                     # 后端 API (Node + Express)
│   ├── src/
│   │   ├── index.ts             # 服务入口 & 路由挂载
│   │   ├── data/
│   │   │   └── store.ts         # 内存数据存储 & 业务模型
│   │   ├── routes/
│   │   │   ├── features.ts      # 需求 CRUD 路由
│   │   │   ├── tasks.ts         # 任务 CRUD 路由
│   │   │   ├── docs.ts          # 文档管理 & 飞书集成路由
│   │   │   ├── chat.ts          # 会话 & SSE 消息流路由
│   │   │   ├── workflow.ts      # 工作流控制路由
│   │   │   ├── artifacts.ts     # 产物文件读取路由
│   │   │   ├── upload.ts        # 文件上传 & 解析路由
│   │   │   └── lark-parse.ts    # 飞书文档解析路由
│   │   └── services/
│   │       ├── lark.ts          # 飞书 CLI 调用封装
│   │       └── orchestrator.ts  # Python 编排器进程管理
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
│
├── orchestrator/                # AI Multi-Agent 编排器 (Python)
│   ├── orchestrator.py          # 核心编排引擎 (JSON-RPC 模式)
│   └── .env.example
│
├── workspace/                   # 工作区产物输出
│   ├── sessions/                # 按会话组织的 AI 生成产物
│   ├── prd.md                   # 产品需求文档模板
│   ├── tech-spec.md             # 技术方案模板
│   ├── test-plan.md             # 测试计划模板
│   └── review.md                # 评审报告模板
│
├── output/                      # 产物导出目录
├── tmp/                         # 临时文件
└── README.md
```

---

## 🚀 快速开始

### 环境要求

- **Node.js** >= 20.x
- **Python** >= 3.11
- **pnpm / npm** >= 10
- **飞书 Lark CLI**（可选，用于文档集成）

### 1. 克隆仓库

```bash
git clone <repository-url>
cd one_stop_workbench
```

### 2. 安装前端依赖

```bash
cd frontend
npm install
```

### 3. 安装后端依赖

```bash
cd ../backend
npm install
```

### 4. 安装 Python 编排器依赖

```bash
cd ../orchestrator
pip install anthropic python-dotenv
```

### 5. 配置环境变量

#### 前端 (`frontend/.env`)

```bash
cp frontend/.env.example frontend/.env
```

```env
VITE_API_BASE=http://localhost:3001
```

#### 后端 (`backend/.env`)

```bash
cp backend/.env.example backend/.env
```

```env
PORT=3001
# 可选：飞书 CLI 路径，用于文档导入/同步
LARK_CLI_PATH=/usr/local/bin/lark-cli
```

#### 编排器 (`orchestrator/.env`)

```bash
cp orchestrator/.env.example orchestrator/.env
```

```env
ANTHROPIC_API_KEY=sk-ant-xxx          # 必填：Anthropic API Key
ANTHROPIC_BASE_URL=                   # 可选：自定义 API 代理地址
ANTHROPIC_MODEL=claude-sonnet-4-20250514   # 可选：模型选择
```

### 6. 启动服务

需要同时启动三个服务：

#### 终端 1：启动后端 API

```bash
cd backend
npm run dev
```

服务将运行在 `http://localhost:3001`

#### 终端 2：启动前端

```bash
cd frontend
npm run dev
```

开发服务器将运行在 `http://localhost:5173`，并自动代理 `/api` 请求到后端

#### 终端 3：启动 AI 编排器（按需）

```bash
cd orchestrator
python orchestrator.py --mode=jsonrpc
```

编排器通过标准输入输出与后端通信，无需暴露网络端口。

### 7. 访问应用

打开浏览器访问 `http://localhost:5173`，即可使用产研工作台。

---

## 🎮 功能指南

### AI 自动研发流程

1. **进入「AI 开发」页面**，输入一句话产品想法（如："做一个团队知识库管理系统"）
2. **需求澄清**：AI 助手会提出关键问题，帮助完善需求
3. **PRD 生成**：自动输出结构化产品需求文档
4. **技术方案**：输出完整的技术架构设计、数据模型、API 草案
5. **开发前确认**：AI 分析风险点，等待人类确认后继续
6. **代码生成**：自动生成后端 Express API 和前端 React 代码
7. **测试评审**：生成测试计划并执行技术评审

### 手动项目管理

- **需求池**：创建、编辑、筛选产品需求，支持优先级和状态管理
- **任务看板**：拖拽式任务状态流转，支持关联需求
- **文档协作**：集成飞书文档，支持导入、同步、在线编辑

---

## 🔌 API 接口

### 需求管理 (`/api/features`)

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/features` | 获取需求列表 |
| POST | `/api/features` | 创建需求 |
| PUT | `/api/features/:id` | 更新需求 |
| DELETE | `/api/features/:id` | 删除需求 |

### 任务管理 (`/api/tasks`)

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/tasks` | 获取任务列表 |
| POST | `/api/tasks` | 创建任务 |
| PUT | `/api/tasks/:id` | 更新任务 |
| PATCH | `/api/tasks/:id/status` | 更新任务状态 |
| DELETE | `/api/tasks/:id` | 删除任务 |

### 文档协作 (`/api/docs`)

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/docs` | 获取文档列表 |
| POST | `/api/docs` | 创建文档 |
| DELETE | `/api/docs/:id` | 删除文档 |
| GET | `/api/docs/:id/content` | 获取文档内容 |
| PUT | `/api/docs/:id/content` | 更新文档内容 |
| GET | `/api/docs/:id/meta` | 获取文档元数据 |
| POST | `/api/docs/:id/sync` | 同步飞书文档 |
| GET | `/api/docs/lark/search` | 搜索飞书文档 |
| POST | `/api/docs/lark/import` | 导入飞书文档 |

### AI 会话 (`/api/chat`)

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/chat/sessions` | 获取会话列表 |
| POST | `/api/chat/sessions` | 创建新会话 |
| GET | `/api/chat/sessions/:id` | 获取会话详情 |
| GET | `/api/chat/sessions/:id/messages` | 获取消息历史 |
| POST | `/api/chat/sessions/:id/messages` | 发送消息 |
| GET | `/api/chat/sessions/:id/events` | **SSE** 实时事件流 |

### 工作流控制 (`/api/workflow`)

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/workflow/:id/confirm` | 确认通过并继续 |
| POST | `/api/workflow/:id/retry` | 重试当前阶段 |
| POST | `/api/workflow/:id/advance` | 跳转到指定阶段 |

### 产物查看 (`/api/artifacts`)

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/artifacts?sessionId=xxx` | 列出会话产物 |
| GET | `/api/artifacts/:sid/:name` | 读取产物内容 |
| GET | `/api/artifacts/:sid/:name/meta` | 读取产物元数据 |

---

## 🤖 Multi-Agent 工作流详解

编排器内置 **8 个专业智能体**，按以下 7 个阶段流水线执行：

| 阶段 | 智能体 | 职责 | 人类确认 |
|---|---|---|---|
| 1. 需求澄清 | `clarify` | 通过对话帮助用户完善需求，提炼目标用户、痛点、功能点 | ✅ 每轮或 4 轮后确认 |
| 2. PRD | `pm` | 输出结构化产品需求文档（Markdown，含 frontmatter） | ❌ 自动 |
| 3. 技术设计 | `architect` | 设计技术栈、模块划分、数据模型、API 草案 | ❌ 自动 |
| 4. 开发前确认 | `risk_analyst` | 分析风险点，输出 JSON 格式风险清单 | ✅ 必须确认 |
| 5. 后端开发 | `dev_backend` | 生成 Node + Express + TypeScript 后端代码 | ❌ 自动 |
| 6. 前端开发 | `dev_frontend` | 生成 React + TypeScript + Vite 前端代码 | ❌ 自动 |
| 7. 测试/评审 | `qa` + `reviewer` | 生成测试计划 + 一致性评审报告 | ❌ 自动 |

### 人机协同机制

- **关键卡点确认**：需求澄清完成和技术方案完成后，AI 会主动暂停并请求人类确认
- **补充说明**：确认阶段可以输入补充说明，AI 会基于反馈重新生成方案
- **阶段跳转**：支持 `advance` 命令跳转到任意阶段（如跳过澄清直接生成代码）
- **重试机制**：任何阶段支持重试，重新生成该阶段产物

### 产物输出

所有 AI 生成产物按会话存储在 `workspace/sessions/<sessionId>/` 目录下：

```
workspace/sessions/<sessionId>/
├── prd.md              # 产品需求文档
├── tech-spec.md        # 技术方案
├── test-plan.md        # 测试计划
├── review.md           # 评审报告
├── backend/
│   ├── generated.md    # 后端生成记录
│   ├── package.json
│   ├── tsconfig.json
│   └── src/...
└── frontend/
    ├── generated.md    # 前端生成记录
    ├── package.json
    ├── vite.config.ts
    └── src/...
```

---

## 🔧 开发指南

### 前端开发

```bash
cd frontend

# 启动开发服务器
npm run dev

# 生产构建
npm run build

# 预览生产构建
npm run preview
```

前端使用 Vite 代理将 `/api` 请求转发到 `http://localhost:3001`，开发时无需处理跨域。

### 后端开发

```bash
cd backend

# 启动开发服务器（tsx watch 热重载）
npm run dev

# 构建
npm run build

# 生产启动
npm start
```

### 数据模型

当前版本使用**内存存储**（`backend/src/data/store.ts`），包含以下核心实体：

- **Feature（需求）**：`id, title, description, priority, status`
- **Task（任务）**：`id, featureId, title, description, status, assignee`
- **Doc（文档）**：`id, title, docType, larkToken, larkUrl`
- **Session（会话）**：`id, title, idea, createdAt, updatedAt`
- **ChatMessage（消息）**：`id, sessionId, role, stage, content`
- **WorkflowRun（工作流）**：`sessionId, currentStage, stageStatus, artifacts`

> 设计预留了 PostgreSQL + Prisma 的迁移路径，详见 `workspace/tech-spec.md`。

---

## 📝 飞书/Lark 文档集成

如需使用飞书文档功能，请确保：

1. 安装 [Lark CLI](https://open.larksuite.com/document/tools/cli) 并登录：

```bash
npm install -g @larksuite-open/lark-cli
lark-cli login
```

2. 在 `backend/.env` 中配置 CLI 路径：

```env
LARK_CLI_PATH=$(which lark-cli)
```

3. 支持的文档类型：`doc` | `docx` | `slides` | `sheets` | `wiki` | `bitable`

---

## 🗺️ 路线图

- [ ] 用户认证与权限管理（JWT + RBAC）
- [ ] PostgreSQL + Prisma 持久化存储
- [ ] Redis 缓存与会话管理
- [ ] WebSocket 实时协同编辑
- [ ] 看板拖拽排序与 WIP 限制
- [ ] 文档历史版本与 Diff 对比
- [ ] 全局搜索（全文检索）
- [ ] 邮件/Webhook 通知
- [ ] 项目报表与仪表盘
- [ ] OpenAPI / Webhook 扩展
- [ ] Docker Compose 一键部署
- [ ] Kubernetes 生产部署

---

## 🤝 贡献指南

欢迎提交 Issue 和 Pull Request！

1. Fork 本仓库
2. 创建特性分支：`git checkout -b feat/amazing-feature`
3. 提交变更：`git commit -m 'feat: add amazing feature'`
4. 推送分支：`git push origin feat/amazing-feature`
5. 创建 Pull Request

---

## 📄 许可

MIT License © 2024

---

> 🚀 **让 AI 成为你最靠谱的产研搭档！**
