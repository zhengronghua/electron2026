import { useAppStore } from "@/stores/app-store";

export function StatusBar() {
  const filePath = useAppStore((s) => s.filePath);
  const activeFile = useAppStore((s) => s.activeFile);
  const dirty = useAppStore((s) => s.dirty);
  const vaultPath = useAppStore((s) => s.vaultPath);
  const error = useAppStore((s) => s.error);

  const pathLabel = activeFile ?? filePath ?? "Untitled";
  const dirtyMark = dirty ? " [modified]" : "";
  const vaultLabel = vaultPath ? ` | Vault: ${vaultPath.split(/[\\/]/).pop()}` : "";
  const errorText = error ? ` — Error: ${error}` : "";

  return (
    <footer className="status-line shrink-0 border-t border-slate-200 bg-slate-50 px-3 py-1 text-[13px] text-slate-500">
      {pathLabel}
      {dirtyMark}
      {vaultLabel}
      {errorText}
    </footer>
  );
}
