import { NavLink } from "react-router-dom";
import { useAppStore } from "@/stores/app-store";

interface AppToolbarProps {
  onOpen: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onPickVault: () => void;
  onSearch: () => void;
}

export function AppToolbar({
  onOpen,
  onSave,
  onSaveAs,
  onPickVault,
  onSearch,
}: AppToolbarProps) {
  const togglePanel = useAppStore((s) => s.togglePanel);

  return (
    <header className="toolbar flex shrink-0 items-center gap-2 border-b border-slate-200 bg-slate-100 px-3 py-2">
      <div className="flex items-center gap-2">
        <button type="button" className="toolbar-btn" onClick={() => void onPickVault()}>
          Vault
        </button>
        <button type="button" className="toolbar-btn" onClick={() => void onOpen()}>
          Open
        </button>
        <button type="button" className="toolbar-btn" onClick={() => void onSave()}>
          Save
        </button>
        <button type="button" className="toolbar-btn" onClick={() => void onSaveAs()}>
          Save As
        </button>
      </div>

      <div className="flex-1" />

      <div className="flex items-center gap-1">
        <button
          type="button"
          className="toolbar-icon-btn"
          title="Toggle vault panel"
          onClick={() => togglePanel("vault")}
        >
          📑
        </button>
        <button
          type="button"
          className="toolbar-icon-btn"
          title="Toggle outline"
          onClick={() => togglePanel("outline")}
        >
          ☰
        </button>
        <button
          type="button"
          className="toolbar-icon-btn"
          title="Toggle backlinks"
          onClick={() => togglePanel("backlinks")}
        >
          🔗
        </button>
        <button type="button" className="toolbar-icon-btn" title="Search (Ctrl+F)" onClick={onSearch}>
          🔍
        </button>
        <NavLink to="/settings" className="toolbar-icon-btn" title="Settings">
          ⚙
        </NavLink>
        <NavLink to="/python" className="toolbar-link" title="Python service">
          Python
        </NavLink>
      </div>
    </header>
  );
}
