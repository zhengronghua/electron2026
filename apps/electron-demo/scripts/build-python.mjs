import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pythonDir = path.join(__dirname, "..", "python");
const distDir = path.join(pythonDir, "dist", "service");

function resolvePythonCommand() {
  const candidates =
    process.platform === "win32" ? ["py", "python", "python3"] : ["python3", "python"];

  for (const cmd of candidates) {
    const args = cmd === "py" && process.platform === "win32" ? ["-3", "--version"] : ["--version"];
    const check = spawnSync(cmd, args, {
      stdio: "pipe",
      shell: process.platform === "win32",
    });
    if (check.status === 0) return cmd;
  }
  return null;
}

const python = resolvePythonCommand();
if (!python) {
  console.error("Python not found. Install Python 3.10+ and ensure it is on PATH.");
  process.exit(1);
}

console.log(`Using Python: ${python}`);

const pipArgs =
  python === "py" && process.platform === "win32"
    ? ["-3", "-m", "pip", "install", "-r", "requirements-build.txt"]
    : ["-m", "pip", "install", "-r", "requirements-build.txt"];

const pipInstall = spawnSync(python, pipArgs, {
  cwd: pythonDir,
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (pipInstall.status !== 0) process.exit(pipInstall.status ?? 1);

if (fs.existsSync(distDir)) {
  fs.rmSync(distDir, { recursive: true, force: true });
}

const pyinstallerArgs =
  python === "py" && process.platform === "win32"
    ? ["-3", "-m", "PyInstaller", "--noconfirm", "--clean", "service.spec"]
    : ["-m", "PyInstaller", "--noconfirm", "--clean", "service.spec"];

const build = spawnSync(python, pyinstallerArgs, {
  cwd: pythonDir,
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (build.status !== 0) process.exit(build.status ?? 1);

console.log(`Python service built at: ${distDir}`);
