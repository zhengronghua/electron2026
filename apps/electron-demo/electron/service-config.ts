import fs from "node:fs";
import path from "node:path";
import { app } from "electron";

export type PortMode = "fixed" | "preferred" | "auto";

export interface ServiceConfig {
  host: string;
  port: number;
  portMode: PortMode;
  portRange: [number, number];
}

export interface ServiceEndpoint {
  host: string;
  port: number;
  baseUrl: string;
}

const DEFAULT_CONFIG: ServiceConfig = {
  host: "127.0.0.1",
  port: 17890,
  portMode: "preferred",
  portRange: [17890, 17999],
};

function getConfigDir(): string {
  const candidates = [
    path.join(process.cwd(), "config"),
    path.join(app.getAppPath(), "config"),
    path.join(__dirname, "..", "config"),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "service.json"))) {
      return dir;
    }
  }
  return candidates[0];
}

function parsePortMode(value: unknown): PortMode {
  if (value === "fixed" || value === "preferred" || value === "auto") {
    return value;
  }
  return DEFAULT_CONFIG.portMode;
}

function parsePortRange(value: unknown, fallback: [number, number]): [number, number] {
  if (!Array.isArray(value) || value.length !== 2) {
    return fallback;
  }
  const [min, max] = value.map(Number);
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max > 65535 || min > max) {
    return fallback;
  }
  return [min, max];
}

export function loadServiceConfig(): ServiceConfig {
  const configPath = path.join(getConfigDir(), "service.json");
  let fileConfig: Partial<ServiceConfig> = {};

  if (fs.existsSync(configPath)) {
    try {
      fileConfig = JSON.parse(fs.readFileSync(configPath, "utf-8")) as Partial<ServiceConfig>;
    } catch (error) {
      console.warn("[config] failed to read service.json:", error);
    }
  }

  const portRange = parsePortRange(fileConfig.portRange, DEFAULT_CONFIG.portRange);

  const config: ServiceConfig = {
    host: typeof fileConfig.host === "string" ? fileConfig.host : DEFAULT_CONFIG.host,
    port: typeof fileConfig.port === "number" ? fileConfig.port : DEFAULT_CONFIG.port,
    portMode: parsePortMode(fileConfig.portMode),
    portRange,
  };

  const envPort = process.env.PYTHON_SERVICE_PORT?.trim();
  if (envPort) {
    if (envPort === "auto" || envPort === "0") {
      config.portMode = "auto";
    } else {
      const parsed = Number(envPort);
      if (Number.isInteger(parsed) && parsed > 0 && parsed <= 65535) {
        config.port = parsed;
        if (!process.env.PYTHON_SERVICE_PORT_MODE) {
          config.portMode = "fixed";
        }
      }
    }
  }

  const envMode = process.env.PYTHON_SERVICE_PORT_MODE?.trim();
  if (envMode === "fixed" || envMode === "preferred" || envMode === "auto") {
    config.portMode = envMode;
  }

  if (process.env.PYTHON_SERVICE_HOST?.trim()) {
    config.host = process.env.PYTHON_SERVICE_HOST.trim();
  }

  return config;
}

export function toBaseUrl(host: string, port: number): string {
  return `http://${host}:${port}`;
}
