# Nexus Electron 演示应用

基于 `@floatboat/nexus-core` 的 Obsidian 风格 Markdown Vault 编辑器，渲染层使用 **React 19**，并集成可打包的 **Python HTTP 微服务**。

[English](./README.md)

## 功能

- Vault 选择、文件树、打开 / 保存 / 重命名 / 删除
- Wiki 链接、反链面板、大纲、编辑器内搜索（`Ctrl+F`）
- 实时预览，Vault 内相对路径图片通过 `nexus-vault://` 加载
- 示例 Vault：`sample-vault/`
- 本地 Python HTTP 服务（健康检查、计算器 demo API）
- 通过 `electron-builder` 生成跨平台安装包（macOS / Windows / Linux）

## 技术栈

| 领域 | 选型 | 说明 |
|---|---|---|
| UI | **React 19** | 入口：`src/renderer/main.tsx` |
| 构建 | **Vite 6** + `@vitejs/plugin-react` | 开发服务器端口 `5173` |
| 路由 | **react-router-dom v7** + **HashRouter** | 兼容 Electron `file://` 加载 |
| 客户端状态 | **Zustand** | 文档 UI 状态、面板开关、设置 |
| 服务端 / 接口状态 | **TanStack Query v5** | Python 服务健康检查、信息、计算器 demo |
| HTTP 客户端 | `fetch` + `api/http-client.ts` | JSON 请求封装 |
| 样式 | **Tailwind CSS v4** + `styles/legacy.css` | 布局 / 表单 + CodeMirror 编辑器样式 |
| 主进程 | Electron 35 + TypeScript（`tsup` → CJS） | Vault IPC、Python 启停 |
| Python（生产） | **PyInstaller 6+** | 单文件夹打包 → `resources/python-service/` |

## 目录结构

```
apps/electron-demo/
├── electron/
│   ├── main.ts              # BrowserWindow、Vault IPC、nexus-vault:// 协议
│   ├── preload.ts           # contextBridge → window.nexusDemo
│   ├── python-service.ts    # Python 子进程启停与服务 IPC
│   ├── service-config.ts    # 加载 config/service.json
│   └── port-utils.ts        # 端口协商
├── python/
│   ├── service.py           # ThreadingHTTPServer（仅标准库）
│   ├── service.spec         # PyInstaller 配置
│   └── requirements-build.txt
├── config/
│   └── service.json         # host、port、portMode、portRange
├── scripts/
│   ├── dev-electron.mjs     # tsup 编译 + 启动 Electron
│   └── build-python.mjs     # pip install + PyInstaller
├── src/renderer/
│   ├── main.tsx             # React 入口
│   ├── App.tsx              # 路由表
│   ├── providers/           # QueryClient + HashRouter
│   ├── stores/              # Zustand（应用状态 + 设置）
│   ├── api/                 # Python HTTP + React Query hooks
│   ├── pages/               # 编辑器 / 设置 / Python 演示
│   ├── features/workspace/  # useWorkspace（Vault + 编辑器启动逻辑）
│   ├── components/          # 工具栏、状态栏
│   └── styles/              # globals.css（Tailwind）+ legacy.css
└── sample-vault/            # 演示用 Markdown Vault
```

## 快速开始

在 monorepo 根目录：

```bash
pnpm install
pnpm dev:electron-demo
```

**环境要求：**

- Node.js 20+
- 开发模式需要 **Python 3.10+** 在 `PATH` 中（`py -3`、`python` 或 `python3`）

Vite 在 `http://localhost:5173` 提供渲染层；Electron 通过 `VITE_DEV_SERVER_URL` 加载。

## 渲染层路由

使用 HashRouter（开发与打包后均可用）：

| 路由 | 页面 |
|---|---|
| `#/` | 编辑器工作区 |
| `#/settings` | 编辑器设置（持久化到 `localStorage`） |
| `#/python` | Python 服务状态 + 计算器 API 演示 |

## Python 服务

### 架构

```
Electron 主进程  ──spawn──▶  Python HTTP 服务  ◀──fetch──  React 渲染层
       │                           │
       └── IPC: service:getEndpoint ──▶ 获取 baseUrl 后 fetch 调用
```

- **主进程**负责进程生命周期（启动、等待就绪、退出时 kill）。
- **渲染层**通过 preload（`window.nexusDemo.service`）获取 `baseUrl`，再用标准 `fetch` 调用 API。
- 就绪信号：Python 向 stdout 输出 `__SERVICE_READY__:{port}`；主进程同时探测 TCP 端口。

### API 端点

| 方法 | 路径 | 说明 |
|---|---|---|
| `GET` | `/health` | 健康检查 |
| `GET` | `/api/info` | 服务元信息 |
| `POST` | `/api/calc` | 演示接口 `{ op: "add"\|"multiply", a, b }` |

### 配置

编辑 `config/service.json`，或使用环境变量：

| 变量 | 说明 |
|---|---|
| `PYTHON_SERVICE_HOST` | 监听地址（默认 `127.0.0.1`） |
| `PYTHON_SERVICE_PORT` | 端口号，`0` / `auto` 表示由 OS 分配 |
| `PYTHON_SERVICE_PORT_MODE` | `fixed` \| `preferred` \| `auto` |

### 渲染层调用示例

```typescript
import { usePythonEndpoint, usePythonCalc } from "@/api/queries/python";

const { endpoint } = usePythonEndpoint();
const calc = usePythonCalc(endpoint?.baseUrl);

calc.mutate({ op: "add", a: 1, b: 2 });
```

或通过 preload：

```typescript
const { baseUrl } = await window.nexusDemo.service.getEndpoint();
const res = await fetch(`${baseUrl}/health`);
```

## 构建与打包

在 monorepo 根目录：

```bash
# 仅构建渲染层 + 主进程
pnpm build:electron-demo

# 仅构建 Python 服务（PyInstaller）
pnpm build:python:electron-demo

# 完整流程：Python → Vite → electron-builder
pnpm dist:electron-demo
pnpm dist:electron-demo:win
```

或在 `apps/electron-demo/` 内：

```bash
pnpm build:python    # → python/dist/service/
pnpm build:all       # build:python + vite + tsup
pnpm dist:win        # NSIS + portable（x64）
pnpm dist:mac
pnpm dist:linux
```

**输出目录：** `apps/electron-demo/release/`

**打包后布局（示意）：**

```
Nexus Editor.exe
resources/
  python-service/
    service.exe（及 _internal/）
  app.asar
config/service.json
```

## Preload 桥接（`window.nexusDemo`）

| API | 用途 |
|---|---|
| `openFile` / `saveFile` / `saveFileAs` | 单文件 legacy IO |
| `vault.*` | Vault 选择、列表、读写、创建、重命名、删除、监听变更 |
| `service.*` | Python baseUrl、endpoint、配置、错误、`onReady` 事件 |

类型定义：`src/renderer/bridge.d.ts`

## 测试

在 monorepo 根目录：

```bash
pnpm test apps/electron-demo/test
```

## 迁移说明

渲染层从原生 DOM（`app.ts`）渐进迁移到 React 19：

- **React 负责**：布局、工具栏、状态栏、路由、设置页、Python 演示页。
- **Imperative 模块**（`editor-shell.ts`、`vault-panel.ts` 等）暂由 `useWorkspace` 挂载到 DOM，后续可逐步改写为 React 组件。
- 编辑器插件 UI（工具栏、斜杠菜单、字数统计）仍使用现有 `@floatboat/nexus-core` imperative 集成。

可选后续：将侧边面板完全 React 化，核心编辑区改用 `@floatboat/nexus-react` 的 `<Editor />`。
