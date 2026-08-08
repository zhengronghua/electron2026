import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useSettingsStore } from "@/stores/settings-store";
import type { EditorSettings } from "@/settings";

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm text-slate-700">
      <span className="font-medium">{label}</span>
      {children}
    </label>
  );
}

export function SettingsPage() {
  const settings = useSettingsStore((s) => s.settings);
  const patchSettings = useSettingsStore((s) => s.patchSettings);

  function update<K extends keyof EditorSettings>(key: K, value: EditorSettings[K]) {
    patchSettings({ [key]: value });
  }

  return (
    <div className="flex h-full flex-col bg-slate-50">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Settings</h1>
          <p className="text-sm text-slate-500">Editor appearance and behavior</p>
        </div>
        <NavLink to="/" className="toolbar-link">
          Back to editor
        </NavLink>
      </header>

      <div className="mx-auto grid w-full max-w-2xl gap-4 p-6">
        <section className="card grid gap-4">
          <Field label="Color scheme">
            <select
              className="input"
              value={settings.colorScheme}
              onChange={(e) => update("colorScheme", e.target.value as EditorSettings["colorScheme"])}
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </Field>

          <Field label="Font size">
            <input
              className="input"
              type="number"
              min={10}
              max={32}
              value={settings.fontSize}
              onChange={(e) => update("fontSize", Number(e.target.value))}
            />
          </Field>

          <Field label="Tab size">
            <input
              className="input"
              type="number"
              min={2}
              max={8}
              value={settings.tabSize}
              onChange={(e) => update("tabSize", Number(e.target.value))}
            />
          </Field>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={settings.livePreview}
              onChange={(e) => update("livePreview", e.target.checked)}
            />
            Live preview
          </label>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={settings.lineNumbers}
              onChange={(e) => update("lineNumbers", e.target.checked)}
            />
            Line numbers
          </label>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={settings.indentGuides}
              onChange={(e) => update("indentGuides", e.target.checked)}
            />
            Indent guides
          </label>
        </section>
      </div>
    </div>
  );
}
