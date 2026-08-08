import { create } from "zustand";
import type { AppState } from "../state";

export interface PanelVisibility {
  vault: boolean;
  outline: boolean;
  backlinks: boolean;
}

export interface AppStore extends AppState {
  panels: PanelVisibility;
  syncFromState(state: AppState): void;
  setError(error: string | null): void;
  togglePanel(panel: keyof PanelVisibility): void;
  setPanelVisible(panel: keyof PanelVisibility, visible: boolean): void;
}

const defaultPanels: PanelVisibility = {
  vault: true,
  outline: false,
  backlinks: false,
};

export const useAppStore = create<AppStore>((set) => ({
  filePath: null,
  content: "",
  dirty: false,
  error: null,
  vaultPath: null,
  vaultTree: [],
  activeFile: null,
  linkIndex: null,
  panels: defaultPanels,
  syncFromState(state) {
    set({
      filePath: state.filePath,
      content: state.content,
      dirty: state.dirty,
      error: state.error,
      vaultPath: state.vaultPath,
      vaultTree: state.vaultTree,
      activeFile: state.activeFile,
      linkIndex: state.linkIndex,
    });
  },
  setError(error) {
    set({ error });
  },
  togglePanel(panel) {
    set((s) => ({
      panels: { ...s.panels, [panel]: !s.panels[panel] },
    }));
  },
  setPanelVisible(panel, visible) {
    set((s) => ({
      panels: { ...s.panels, [panel]: visible },
    }));
  },
}));

export function syncStoreFromState(state: AppState): void {
  useAppStore.getState().syncFromState(state);
}
