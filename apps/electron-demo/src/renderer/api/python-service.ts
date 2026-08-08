import { requestJson } from "./http-client";

export interface ServiceEndpoint {
  host: string;
  port: number;
  baseUrl: string;
}

export interface ServiceInfo {
  name: string;
  version: string;
  host: string;
  port: number;
}

export interface CalcResult {
  result: number;
  op: string;
  a: number;
  b: number;
}

export async function getServiceEndpoint(): Promise<ServiceEndpoint> {
  if (!window.nexusDemo?.service) {
    throw new Error("Electron preload bridge is not ready");
  }
  return window.nexusDemo.service.getEndpoint();
}

export function subscribeServiceReady(
  listener: (endpoint: ServiceEndpoint) => void
): () => void {
  return window.nexusDemo.service.onReady(listener);
}

export async function fetchServiceInfo(baseUrl: string): Promise<ServiceInfo> {
  return requestJson<ServiceInfo>(`${baseUrl}/api/info`);
}

export async function checkHealth(baseUrl: string): Promise<boolean> {
  try {
    const data = await requestJson<{ status: string }>(`${baseUrl}/health`);
    return data.status === "ok";
  } catch {
    return false;
  }
}

export async function callCalc(
  baseUrl: string,
  op: "add" | "multiply",
  a: number,
  b: number
): Promise<CalcResult> {
  return requestJson<CalcResult>(`${baseUrl}/api/calc`, {
    method: "POST",
    body: JSON.stringify({ op, a, b }),
  });
}
