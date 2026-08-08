# Nexus Electron Demo

Obsidian-style Markdown vault editor built on `@floatboat/nexus-core`, with a **React 19** renderer and an optional **Python HTTP microservice** bundled for production.

[中文文档](./README.zh.md)

## Features

- Vault picker, file tree, open / save / rename / delete
- Wiki-links, backlinks panel, outline, in-editor search (`Ctrl+F`)
- Live preview with vault-relative images via `nexus-vault://`
- Sample vault under `sample-vault/`
- Local Python HTTP service (health check, demo calc API)
- Cross-platform installers via `electron-builder` (macOS / Windows / Linux)

## Tech Stack

| Concern | Choice | Notes |
|---|---|---|
| UI | **React 19** | Entry: `src/renderer/main.tsx` |
| Build | **Vite 6** + `@vitejs/plugin-react` | Dev server on port `5173` |
| Routing | **react-router-dom v7** + **HashRouter** | Safe with Electron `file://` loads |
| Client state | **Zustand** | Document UI state, panel toggles, settings |
| Server / API state | **TanStack Query v5** | Python service health, info, calc demo |
| HTTP client | `fetch` + `api/http-client.ts` | JSON helpers |
| Styling | **Tailwind CSS v4** + `styles/legacy.css` | Layout / forms + CodeMirror editor styles |
| Main process | Electron 35 + TypeScript (`tsup` → CJS) | Vault IPC, Python spawn/kill |
| Python (prod) | **PyInstaller 6+** | One-folder bundle → `resources/python-service/` |

## Project Layout

```
apps/electron-demo/
├── electron/
│   ├── main.ts              # BrowserWindow, vault IPC, nexus-vault:// protocol
│   ├── preload.ts           # contextBridge → window.nexusDemo
│   ├── python-service.ts    # spawn / health-check / service IPC
│   ├── service-config.ts    # config/service.json loader
│   └── port-utils.ts        # port negotiation
├── python/
│   ├── service.py           # ThreadingHTTPServer (stdlib only)
│   ├── service.spec         # PyInstaller spec
│   └── requirements-build.txt
├── config/
│   └── service.json         # host, port, portMode, portRange
├── scripts/
│   ├── dev-electron.mjs     # tsup + spawn Electron
│   └── build-python.mjs     # pip install + PyInstaller
├── src/renderer/
│   ├── main.tsx             # React entry
│   ├── App.tsx              # routes
│   ├── providers/           # QueryClient + HashRouter
│   ├── stores/              # Zustand (app + settings)
│   ├── api/                 # Python HTTP + React Query hooks
│   ├── pages/               # Editor / Settings / Python demo
│   ├── features/workspace/  # useWorkspace (vault + editor boot)
│   ├── components/          # Toolbar, StatusBar
│   └── styles/              # globals.css (Tailwind) + legacy.css
└── sample-vault/            # Demo markdown vault
```

## Quick Start

From the monorepo root:

```bash
pnpm install
pnpm dev:electron-demo
```

**Requirements:**

- Node.js 20+
- Python 3.10+ on `PATH` for dev (`py -3`, `python`, or `python3`)

Vite serves the renderer at `http://localhost:5173`; Electron loads it via `VITE_DEV_SERVER_URL`.

## Renderer Routes

HashRouter paths (works in dev and packaged builds):

| Route | Page |
|---|---|
| `#/` | Editor workspace |
| `#/settings` | Editor settings (persisted to `localStorage`) |
| `#/python` | Python service status + calculator demo |

## Python Service

### Architecture

```
Electron main  ──spawn──▶  Python HTTP service  ◀──fetch──  React renderer
       │                           │
       └── IPC: service:getEndpoint ──▶ baseUrl for fetch()
```

- **Main process** owns process lifecycle (start, port wait, kill on quit).
- **Renderer** gets `baseUrl` through preload (`window.nexusDemo.service`), then uses standard `fetch` for API calls.
- Readiness: Python prints `__SERVICE_READY__:{port}` on stdout; main process also probes the TCP port.

### Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Health check |
| `GET` | `/api/info` | Service metadata |
| `POST` | `/api/calc` | Demo `{ op: "add"\|"multiply", a, b }` |

### Configuration

Edit `config/service.json` or use environment variables:

| Variable | Description |
|---|---|
| `PYTHON_SERVICE_HOST` | Listen address (default `127.0.0.1`) |
| `PYTHON_SERVICE_PORT` | Port number, `0` / `auto` for OS-assigned |
| `PYTHON_SERVICE_PORT_MODE` | `fixed` \| `preferred` \| `auto` |

### Renderer usage

```typescript
import { usePythonEndpoint, usePythonCalc } from "@/api/queries/python";

const { endpoint } = usePythonEndpoint();
const calc = usePythonCalc(endpoint?.baseUrl);

calc.mutate({ op: "add", a: 1, b: 2 });
```

Or via preload:

```typescript
const { baseUrl } = await window.nexusDemo.service.getEndpoint();
const res = await fetch(`${baseUrl}/health`);
```

## Build & Package

From the monorepo root:

```bash
# Renderer + main process only
pnpm build:electron-demo

# PyInstaller bundle only
pnpm build:python:electron-demo

# Full pipeline: Python → Vite → electron-builder
pnpm dist:electron-demo
pnpm dist:electron-demo:win
```

Or inside `apps/electron-demo/`:

```bash
pnpm build:python    # → python/dist/service/
pnpm build:all       # build:python + vite + tsup
pnpm dist:win        # NSIS + portable (x64)
pnpm dist:mac
pnpm dist:linux
```

**Output:** `apps/electron-demo/release/`

**Packaged layout (conceptual):**

```
Nexus Editor.exe
resources/
  python-service/
    service.exe (+ _internal/)
  app.asar
config/service.json
```

## Preload Bridge (`window.nexusDemo`)

| API | Purpose |
|---|---|
| `openFile` / `saveFile` / `saveFileAs` | Single-file legacy IO |
| `vault.*` | Vault pick, list, read, write, create, rename, delete, watch |
| `service.*` | Python base URL, endpoint, config, error, `onReady` event |

Type definitions: `src/renderer/bridge.d.ts`

## Tests

From the monorepo root:

```bash
pnpm test apps/electron-demo/test
```

## Migration Notes

The renderer was migrated from vanilla DOM (`app.ts`) to React 19 incrementally:

- **React** owns layout, toolbar, status bar, routing, settings, and Python demo pages.
- **Imperative modules** (`editor-shell.ts`, `vault-panel.ts`, etc.) are mounted via `useWorkspace` until fully ported to React components.
- Editor plugin UI (toolbar, slash menu, wordcount) still uses the existing imperative `@floatboat/nexus-core` integration.

Next steps (optional): port side panels to pure React, adopt `@floatboat/nexus-react` `<Editor />` for the core surface.
