import { app, BrowserWindow, ipcMain } from "electron";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  loadServiceConfig,
  toBaseUrl,
  type ServiceConfig,
  type ServiceEndpoint,
} from "./service-config";
import {
  isPortListening,
  parseServiceReadyPort,
  resolveStartupPort,
  waitForServiceListening,
} from "./port-utils";

const HEALTH_TIMEOUT_MS = 30_000;
const HEALTH_INTERVAL_MS = 200;

let pythonProcess: ChildProcess | null = null;

const serviceState: {
  config: ServiceConfig;
  endpoint: ServiceEndpoint | null;
  error: string | null;
  stdoutBuffer: string;
} = {
  config: {
    host: "127.0.0.1",
    port: 17890,
    portMode: "preferred",
    portRange: [17890, 17999],
  },
  endpoint: null,
  error: null,
  stdoutBuffer: "",
};

function getPythonServiceDir(): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "python-service");
  }

  const candidates = [
    path.join(process.cwd(), "python"),
    path.join(app.getAppPath(), "python"),
    path.join(__dirname, "..", "python"),
  ];

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "service.py"))) {
      return dir;
    }
  }

  return candidates[0];
}

function resolveDevPythonCommand(): { command: string; prefixArgs: string[] } {
  const candidates: Array<{ command: string; prefixArgs: string[] }> =
    process.platform === "win32"
      ? [
          { command: "py", prefixArgs: ["-3"] },
          { command: "python", prefixArgs: [] },
          { command: "python3", prefixArgs: [] },
        ]
      : [
          { command: "python3", prefixArgs: [] },
          { command: "python", prefixArgs: [] },
        ];

  for (const candidate of candidates) {
    const check = spawnSync(
      candidate.command,
      [...candidate.prefixArgs, "--version"],
      { shell: process.platform === "win32", stdio: "pipe", encoding: "utf8" }
    );
    if (check.status === 0) {
      return candidate;
    }
  }

  return { command: "python", prefixArgs: [] };
}

function getPythonLaunchConfig(): { command: string; args: string[]; cwd: string } {
  const serviceDir = getPythonServiceDir();

  if (app.isPackaged) {
    const exeName = process.platform === "win32" ? "service.exe" : "service";
    return {
      command: path.join(serviceDir, exeName),
      args: [],
      cwd: serviceDir,
    };
  }

  const scriptPath = path.join(serviceDir, "service.py");
  if (!fs.existsSync(scriptPath)) {
    throw new Error(`Python service script not found: ${scriptPath}`);
  }

  const { command, prefixArgs } = resolveDevPythonCommand();
  return {
    command,
    args: [...prefixArgs, scriptPath],
    cwd: serviceDir,
  };
}

function isPythonProcessAlive(): boolean {
  return pythonProcess !== null && pythonProcess.exitCode === null;
}

export function notifyServiceReady(): void {
  if (!serviceState.endpoint) return;
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send("service:ready", serviceState.endpoint);
  }
}

async function waitForServiceReady(requestedPort: number): Promise<ServiceEndpoint> {
  const { host } = serviceState.config;
  const started = Date.now();

  while (Date.now() - started < HEALTH_TIMEOUT_MS) {
    if (!isPythonProcessAlive()) {
      throw new Error("Python process exited before becoming ready");
    }

    const readyPort = parseServiceReadyPort(serviceState.stdoutBuffer);
    if (readyPort !== null) {
      await waitForServiceListening(
        host,
        readyPort,
        HEALTH_TIMEOUT_MS,
        HEALTH_INTERVAL_MS,
        isPythonProcessAlive
      );
      return {
        host,
        port: readyPort,
        baseUrl: toBaseUrl(host, readyPort),
      };
    }

    if (requestedPort > 0 && (await isPortListening(host, requestedPort))) {
      return {
        host,
        port: requestedPort,
        baseUrl: toBaseUrl(host, requestedPort),
      };
    }

    await new Promise((r) => setTimeout(r, HEALTH_INTERVAL_MS));
  }

  throw new Error("Timed out waiting for Python service readiness signal");
}

export async function startPythonService(): Promise<ServiceEndpoint | null> {
  serviceState.error = null;
  serviceState.stdoutBuffer = "";
  serviceState.config = loadServiceConfig();

  const { command, args, cwd } = getPythonLaunchConfig();
  const { host } = serviceState.config;

  if (app.isPackaged && !fs.existsSync(command)) {
    throw new Error(
      `Python executable not found: ${command}. Run pnpm build:python before packaging.`
    );
  }

  const requestedPort = await resolveStartupPort(serviceState.config);
  let stderrBuffer = "";

  pythonProcess = spawn(command, args, {
    cwd,
    shell: process.platform === "win32" && !app.isPackaged,
    env: {
      ...process.env,
      PYTHON_SERVICE_HOST: host,
      PYTHON_SERVICE_PORT: String(requestedPort),
      PYTHONUNBUFFERED: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });

  pythonProcess.stdout?.on("data", (data: Buffer) => {
    const text = data.toString();
    serviceState.stdoutBuffer += text;
    console.log("[python]", text.trim());
  });

  pythonProcess.stderr?.on("data", (data: Buffer) => {
    const text = data.toString();
    stderrBuffer += text;
    console.error("[python]", text.trim());
  });

  pythonProcess.on("error", (error) => {
    serviceState.error = `Failed to start Python: ${error.message}`;
    console.error("[python] spawn error:", error);
  });

  pythonProcess.on("exit", (code) => {
    console.log("[python] exited with code", code);
    if (code !== 0 && code !== null) {
      serviceState.error =
        stderrBuffer.trim() || `Python process exited unexpectedly with code ${code}`;
    }
    pythonProcess = null;
    serviceState.endpoint = null;
  });

  const endpoint = await waitForServiceReady(requestedPort);
  serviceState.endpoint = endpoint;
  console.log(
    `[python] service ready at ${endpoint.baseUrl} (mode=${serviceState.config.portMode}, requested=${requestedPort || "auto"})`
  );
  return endpoint;
}

export function stopPythonService(): void {
  if (!pythonProcess) return;
  pythonProcess.kill();
  pythonProcess = null;
  serviceState.endpoint = null;
}

export function getServiceError(): string | null {
  return serviceState.error;
}

export function registerServiceIpc(): void {
  ipcMain.handle("service:getBaseUrl", () => {
    if (serviceState.error || !serviceState.endpoint) {
      throw new Error(serviceState.error ?? "Python service is not running");
    }
    return serviceState.endpoint.baseUrl;
  });

  ipcMain.handle("service:getPort", () => {
    if (serviceState.error || !serviceState.endpoint) {
      throw new Error(serviceState.error ?? "Python service is not running");
    }
    return serviceState.endpoint.port;
  });

  ipcMain.handle("service:getEndpoint", () => {
    if (serviceState.error || !serviceState.endpoint) {
      throw new Error(serviceState.error ?? "Python service is not running");
    }
    return serviceState.endpoint;
  });

  ipcMain.handle("service:getConfig", () => serviceState.config);

  ipcMain.handle("service:getError", () => serviceState.error);
}
