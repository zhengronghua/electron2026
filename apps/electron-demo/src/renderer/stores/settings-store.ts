import { create } from "zustand";
import { loadSettings, saveSettings, type EditorSettings } from "../settings";

interface SettingsStore {
  settings: EditorSettings;
  setSettings(next: EditorSettings): void;
  patchSettings(partial: Partial<EditorSettings>): void;
}

export const useSettingsStore = create<SettingsStore>((set, get) => ({
  settings: loadSettings(),
  setSettings(next) {
    saveSettings(next);
    set({ settings: next });
  },
  patchSettings(partial) {
    const next = { ...get().settings, ...partial };
    saveSettings(next);
    set({ settings: next });
  },
}));
