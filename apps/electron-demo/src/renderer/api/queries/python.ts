import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  callCalc,
  checkHealth,
  fetchServiceInfo,
  getServiceEndpoint,
  subscribeServiceReady,
  type ServiceEndpoint,
} from "@/api/python-service";

export const pythonQueryKeys = {
  root: ["python-service"] as const,
  endpoint: () => [...pythonQueryKeys.root, "endpoint"] as const,
  health: (baseUrl: string) => [...pythonQueryKeys.root, "health", baseUrl] as const,
  info: (baseUrl: string) => [...pythonQueryKeys.root, "info", baseUrl] as const,
};

export function usePythonEndpoint() {
  const [endpoint, setEndpoint] = useState<ServiceEndpoint | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const serviceError = await window.nexusDemo.service.getError();
        if (serviceError) {
          throw new Error(serviceError);
        }
        const next = await getServiceEndpoint();
        if (!cancelled) {
          setEndpoint(next);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      }
    }

    const unsubscribe = subscribeServiceReady((next) => {
      setEndpoint(next);
      setError(null);
    });

    void load();
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  return { endpoint, error };
}

export function usePythonHealth(baseUrl: string | undefined) {
  return useQuery({
    queryKey: pythonQueryKeys.health(baseUrl ?? "pending"),
    queryFn: () => checkHealth(baseUrl!),
    enabled: Boolean(baseUrl),
    staleTime: 30_000,
  });
}

export function usePythonInfo(baseUrl: string | undefined) {
  return useQuery({
    queryKey: pythonQueryKeys.info(baseUrl ?? "pending"),
    queryFn: () => fetchServiceInfo(baseUrl!),
    enabled: Boolean(baseUrl),
    staleTime: 60_000,
  });
}

export function usePythonCalc(baseUrl: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { op: "add" | "multiply"; a: number; b: number }) => {
      if (!baseUrl) throw new Error("Python service is not connected");
      return callCalc(baseUrl, input.op, input.a, input.b);
    },
    onSuccess: () => {
      if (baseUrl) {
        void queryClient.invalidateQueries({ queryKey: pythonQueryKeys.info(baseUrl) });
      }
    },
  });
}
