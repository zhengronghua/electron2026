import net from "node:net";
import type { ServiceConfig } from "./service-config";

export const SERVICE_READY_PREFIX = "__SERVICE_READY__:";

export async function isPortInUse(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.once("error", () => resolve(true));
    server.listen({ host, port }, () => {
      server.close(() => resolve(false));
    });
  });
}

export async function isPortListening(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    socket.setTimeout(500);
    socket.on("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.on("error", () => resolve(false));
    socket.on("timeout", () => {
      socket.destroy();
      resolve(false);
    });
  });
}

export async function findAvailablePortInRange(
  host: string,
  range: [number, number]
): Promise<number | null> {
  const [min, max] = range;
  for (let port = min; port <= max; port += 1) {
    if (!(await isPortInUse(host, port))) {
      return port;
    }
  }
  return null;
}

export async function resolveStartupPort(config: ServiceConfig): Promise<number> {
  const { host, port, portMode, portRange } = config;

  if (portMode === "auto") {
    return 0;
  }

  if (portMode === "fixed") {
    if (await isPortInUse(host, port)) {
      throw new Error(`Port ${port} is already in use (fixed mode)`);
    }
    return port;
  }

  if (!(await isPortInUse(host, port))) {
    return port;
  }

  const fallback = await findAvailablePortInRange(host, portRange);
  if (fallback !== null) {
    console.warn(`[python] port ${port} is in use, falling back to ${fallback}`);
    return fallback;
  }

  console.warn(
    `[python] no free port in range ${portRange[0]}-${portRange[1]}, using OS-assigned port`
  );
  return 0;
}

export function parseServiceReadyPort(text: string): number | null {
  const lines = text.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const line = lines[i].trim();
    if (!line.startsWith(SERVICE_READY_PREFIX)) continue;
    const port = Number(line.slice(SERVICE_READY_PREFIX.length));
    if (Number.isInteger(port) && port > 0 && port <= 65535) {
      return port;
    }
  }
  return null;
}

export async function waitForServiceListening(
  host: string,
  port: number,
  timeoutMs: number,
  intervalMs: number,
  isProcessAlive: () => boolean
): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (!isProcessAlive()) {
      throw new Error("Python process exited before becoming ready");
    }
    if (await isPortListening(host, port)) {
      return;
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`Python service timed out on ${host}:${port}`);
}
