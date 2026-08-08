import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  usePythonCalc,
  usePythonEndpoint,
  usePythonHealth,
  usePythonInfo,
} from "@/api/queries/python";

export function PythonDemoPage() {
  const { endpoint, error: endpointError } = usePythonEndpoint();
  const baseUrl = endpoint?.baseUrl;
  const health = usePythonHealth(baseUrl);
  const info = usePythonInfo(baseUrl);
  const calc = usePythonCalc(baseUrl);

  const [a, setA] = useState("10");
  const [b, setB] = useState("5");

  const error = endpointError ?? (calc.error instanceof Error ? calc.error.message : null);

  return (
    <div className="flex h-full flex-col bg-slate-50">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Python Service</h1>
          <p className="text-sm text-slate-500">TanStack Query + local HTTP API</p>
        </div>
        <NavLink to="/" className="toolbar-link">
          Back to editor
        </NavLink>
      </header>

      <div className="mx-auto grid w-full max-w-2xl gap-4 p-6">
        <section className="card grid gap-3">
          <h2 className="text-base font-semibold text-slate-900">Service status</h2>
          <dl className="grid gap-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Base URL</dt>
              <dd className="font-mono text-slate-800">{baseUrl ?? "Connecting..."}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Health</dt>
              <dd>{health.isLoading ? "Checking..." : health.data ? "OK" : "Unavailable"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Service</dt>
              <dd>
                {info.data ? `${info.data.name} v${info.data.version}` : info.isLoading ? "Loading..." : "—"}
              </dd>
            </div>
          </dl>
        </section>

        <section className="card grid gap-4">
          <h2 className="text-base font-semibold text-slate-900">Calculator demo</h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-sm">
              <span>A</span>
              <input className="input" type="number" value={a} onChange={(e) => setA(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span>B</span>
              <input className="input" type="number" value={b} onChange={(e) => setB(e.target.value)} />
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="toolbar-btn"
              disabled={calc.isPending || !baseUrl}
              onClick={() =>
                calc.mutate({ op: "add", a: Number(a), b: Number(b) })
              }
            >
              Add
            </button>
            <button
              type="button"
              className="toolbar-btn"
              disabled={calc.isPending || !baseUrl}
              onClick={() =>
                calc.mutate({ op: "multiply", a: Number(a), b: Number(b) })
              }
            >
              Multiply
            </button>
          </div>
          {calc.data && <p className="text-sm text-emerald-700">Result: {calc.data.result}</p>}
          {error && <p className="text-sm text-red-600">{error}</p>}
        </section>
      </div>
    </div>
  );
}
