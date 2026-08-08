"""
Local HTTP service started by the Electron main process.
The renderer can reach it via fetch after resolving the base URL through preload IPC.

Environment variables:
  PYTHON_SERVICE_HOST  Listen address (default 127.0.0.1)
  PYTHON_SERVICE_PORT  Listen port; 0 or auto for OS-assigned port
"""
from __future__ import annotations

import json
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

SERVICE_READY_PREFIX = "__SERVICE_READY__:"

HOST = os.environ.get("PYTHON_SERVICE_HOST", "127.0.0.1").strip() or "127.0.0.1"
_PORT_RAW = os.environ.get("PYTHON_SERVICE_PORT", "17890").strip().lower()
PORT = 0 if _PORT_RAW in ("", "auto", "0") else int(_PORT_RAW)


def add(a: float, b: float) -> float:
    return a + b


def multiply(a: float, b: float) -> float:
    return a * b


class ServiceHandler(BaseHTTPRequestHandler):
    server_version = "NexusPythonService/1.0"

    def log_message(self, format: str, *args) -> None:
        sys.stderr.write("[service] " + (format % args) + "\n")

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self) -> None:
        path = urlparse(self.path).path
        actual_port = self.server.server_address[1]

        if path == "/health":
            self._send_json(200, {"status": "ok", "host": HOST, "port": actual_port})
            return
        if path == "/api/info":
            self._send_json(
                200,
                {
                    "name": "nexus-python-service",
                    "version": "1.0.0",
                    "host": HOST,
                    "port": actual_port,
                },
            )
            return
        self._send_json(404, {"error": "not found"})

    def do_POST(self) -> None:
        path = urlparse(self.path).path
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length) if length else b"{}"

        try:
            data = json.loads(raw.decode("utf-8") or "{}")
        except json.JSONDecodeError:
            self._send_json(400, {"error": "invalid json"})
            return

        if path == "/api/calc":
            op = data.get("op")
            a = float(data.get("a", 0))
            b = float(data.get("b", 0))

            if op == "add":
                result = add(a, b)
            elif op == "multiply":
                result = multiply(a, b)
            else:
                self._send_json(400, {"error": f"unknown op: {op}"})
                return

            self._send_json(200, {"result": result, "op": op, "a": a, "b": b})
            return

        self._send_json(404, {"error": "not found"})


def emit_ready(port: int) -> None:
    print(f"{SERVICE_READY_PREFIX}{port}", flush=True)


def main() -> None:
    server = ThreadingHTTPServer((HOST, PORT), ServiceHandler)
    actual_port = server.server_address[1]
    sys.stderr.write(f"[service] listening on http://{HOST}:{actual_port}\n")
    emit_ready(actual_port)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
