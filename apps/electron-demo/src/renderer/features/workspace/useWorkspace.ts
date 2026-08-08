import { useCallback, useEffect, useRef } from "react";
import { createEditorShell, type EditorShell } from "../../editor-shell";
import { LinkIndex, parseAnchor, findAnchorPosition } from "../../link-index";
import { createOutlinePanel, type OutlinePanel } from "../../outline-panel";
import { createSearchBar, type SearchBar } from "../../search-bar";
import { createVaultPanel, type VaultPanel } from "../../vault-panel";
import { createBacklinksPanel, type BacklinksPanel } from "../../backlinks-panel";
import { createState, type AppState } from "../../state";
import { useSettingsStore } from "../../stores/settings-store";
import { syncStoreFromState, useAppStore } from "../../stores/app-store";
import { perfEnd, perfStart } from "../../perf";

function dirname(p: string): string {
  const norm = p.replace(/\\/g, "/");
  const slash = norm.lastIndexOf("/");
  return slash >= 0 ? norm.slice(0, slash) : "";
}

export interface WorkspaceHostRefs {
  editorContainerRef: React.RefObject<HTMLDivElement | null>;
  vaultHostRef: React.RefObject<HTMLDivElement | null>;
  outlineHostRef: React.RefObject<HTMLDivElement | null>;
  backlinksHostRef: React.RefObject<HTMLDivElement | null>;
}

export function useWorkspace(hosts: WorkspaceHostRefs) {
  const settings = useSettingsStore((s) => s.settings);
  const togglePanel = useAppStore((s) => s.togglePanel);
  const panels = useAppStore((s) => s.panels);

  const stateRef = useRef<AppState>(createState());
  const linkIndexRef = useRef(new LinkIndex());
  const shellRef = useRef<EditorShell | null>(null);
  const vaultRef = useRef<VaultPanel | null>(null);
  const outlineRef = useRef<OutlinePanel | null>(null);
  const searchBarRef = useRef<SearchBar | null>(null);
  const backlinksRef = useRef<BacklinksPanel | null>(null);
  const seedTokenRef = useRef(0);

  const renderStatus = useCallback(() => {
    syncStoreFromState(stateRef.current);
  }, []);

  const confirmDiscardIfDirty = useCallback(async () => {
    if (!stateRef.current.dirty) return true;
    return window.confirm("You have unsaved changes. Discard them and switch files?");
  }, []);

  const handleVaultFileOpen = useCallback(
    async (filePath: string) => {
      const total = perfStart("open-file", { filePath });
      const state = stateRef.current;
      const shell = shellRef.current;
      const vault = vaultRef.current;
      const backlinks = backlinksRef.current;
      if (!shell || !vault || !backlinks) return;

      try {
        state.error = null;
        if (!(await confirmDiscardIfDirty())) return;

        const ipc = perfStart("open-file.ipc-read");
        const result = await window.nexusDemo.vault.read(filePath);
        perfEnd(ipc, { bytes: result.content.length });

        state.filePath = result.path;
        state.activeFile = result.path;

        const load = perfStart("open-file.loadDocument");
        shell.loadDocument(result.content);
        perfEnd(load);

        vault.setActiveFile(result.path);
        backlinks.refresh();
      } catch (err) {
        state.error = err instanceof Error ? err.message : String(err);
      }
      renderStatus();
      perfEnd(total);
    },
    [confirmDiscardIfDirty, renderStatus]
  );

  const seedLinkIndex = useCallback(async () => {
    const myToken = ++seedTokenRef.current;
    const total = perfStart("seed-link-index");
    try {
      const ipc = perfStart("seed-link-index.ipc-readAll");
      const files = await window.nexusDemo.vault.readAll();
      const totalBytes = files.reduce((n, f) => n + f.content.length, 0);
      perfEnd(ipc, { files: files.length, bytes: totalBytes });

      if (myToken !== seedTokenRef.current) {
        perfEnd(total, { superseded: true });
        return;
      }

      const rebuild = perfStart("seed-link-index.rebuildAsync");
      const committed = await linkIndexRef.current.rebuildAsync(files, {
        isCancelled: () => myToken !== seedTokenRef.current,
      });
      perfEnd(rebuild, { files: files.length, committed });
      if (!committed) {
        perfEnd(total, { superseded: true });
      }
    } catch (err) {
      console.warn("seedLinkIndex failed:", err);
    }
    perfEnd(total);
  }, []);

  const handleWikilinkNavigate = useCallback(
    async (target: string, opts: { unresolved: boolean }) => {
      const state = stateRef.current;
      const shell = shellRef.current;
      const vault = vaultRef.current;
      if (!shell || !vault) return;

      try {
        state.error = null;
        const { bare, anchor } = parseAnchor(target);
        if (!bare && !anchor) return;

        if (!bare && anchor && state.activeFile) {
          const pos = findAnchorPosition(state.content, anchor);
          if (pos !== null) shell.editor.setSelection(pos);
          return;
        }
        if (!bare) return;

        if (!opts.unresolved) {
          const resolved = linkIndexRef.current.resolve(bare, state.activeFile);
          if (resolved) {
            await handleVaultFileOpen(resolved);
            if (anchor) {
              const pos = findAnchorPosition(state.content, anchor);
              if (pos !== null) shell.editor.setSelection(pos);
            }
          }
          return;
        }

        if (!state.vaultPath) {
          state.error = "Open a vault before following wiki links.";
          renderStatus();
          return;
        }

        const hasSubpath = bare.includes("/") || bare.includes("\\");
        const parent = hasSubpath
          ? state.vaultPath
          : state.activeFile
            ? dirname(state.activeFile)
            : state.vaultPath;
        const name = bare.toLowerCase().endsWith(".md") ? bare : `${bare}.md`;
        const created = await window.nexusDemo.vault.createFile(parent, name);
        await vault.refresh();
        linkIndexRef.current.updateFile(created.path, "");
        await handleVaultFileOpen(created.path);
      } catch (err) {
        state.error = err instanceof Error ? err.message : String(err);
        renderStatus();
      }
    },
    [handleVaultFileOpen, renderStatus]
  );

  useEffect(() => {
    const container = hosts.editorContainerRef.current;
    const vaultHost = hosts.vaultHostRef.current;
    const outlineHost = hosts.outlineHostRef.current;
    const backlinksHost = hosts.backlinksHostRef.current;
    if (!container || !vaultHost || !outlineHost || !backlinksHost) return;

    const state = stateRef.current;
    state.linkIndex = linkIndexRef.current;
    const initialSettings = useSettingsStore.getState().settings;

    const shell = createEditorShell({
      container,
      state,
      settings: initialSettings,
      onStateChange: renderStatus,
      resolveWikilink: (name) => linkIndexRef.current.resolve(name, state.activeFile),
      suggestWikilinks: (q) => {
        const names = linkIndexRef.current.getAllNoteNames();
        if (!q) return names.slice(0, 50);
        const qLower = q.toLowerCase();
        return names.filter((n) => n.toLowerCase().includes(qLower)).slice(0, 50);
      },
      onWikilinkNavigate: (target, opts) => {
        void handleWikilinkNavigate(target, opts);
      },
    });
    shellRef.current = shell;

    const vault = createVaultPanel({
      onOpenFile: (filePath) => {
        void handleVaultFileOpen(filePath);
      },
      onError: (message) => {
        state.error = message;
        renderStatus();
      },
      onStatus: () => {
        renderStatus();
      },
    });
    vaultRef.current = vault;
    vaultHost.appendChild(vault.element);

    const originalOpenVault = vault.openVault.bind(vault);
    vault.openVault = async (nextPath: string) => {
      await originalOpenVault(nextPath);
      state.vaultPath = nextPath;
      renderStatus();
      void seedLinkIndex();
    };

    const outline = createOutlinePanel(shell.editor);
    outlineRef.current = outline;
    outlineHost.appendChild(outline.element);

    const searchBar = createSearchBar(shell.editor);
    searchBarRef.current = searchBar;

    const backlinks = createBacklinksPanel({
      index: linkIndexRef.current,
      onOpenFile: (filePath) => void handleVaultFileOpen(filePath),
      getActiveFile: () => state.activeFile,
    });
    backlinksRef.current = backlinks;
    backlinksHost.appendChild(backlinks.element);

    renderStatus();

    const onVaultChanged = () => {
      void seedLinkIndex();
    };
    const unsubscribeVault = window.nexusDemo.vault.onChanged(onVaultChanged);

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "f") {
        e.preventDefault();
        searchBar.open();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setTimeout(() => {
          void (async () => {
            try {
              const last = await window.nexusDemo.vault.getLast();
              if (last.lastVault) {
                state.vaultPath = last.lastVault;
                await vault.openVault(last.lastVault);
                renderStatus();
                void seedLinkIndex();
              }
            } catch (err) {
              console.warn("Could not restore last vault:", err);
            }
          })();
        }, 0);
      });
    });

    return () => {
      unsubscribeVault();
      document.removeEventListener("keydown", onKeyDown);
      shell.destroy();
      vault.destroy();
      vault.element.remove();
      outline.element.remove();
      backlinks.element.remove();
      shellRef.current = null;
      vaultRef.current = null;
      outlineRef.current = null;
      searchBarRef.current = null;
      backlinksRef.current = null;
    };
  }, [
    hosts.backlinksHostRef,
    hosts.editorContainerRef,
    hosts.outlineHostRef,
    hosts.vaultHostRef,
    handleVaultFileOpen,
    handleWikilinkNavigate,
    renderStatus,
    seedLinkIndex,
  ]);

  useEffect(() => {
    shellRef.current?.applySettings(settings);
  }, [settings]);

  useEffect(() => {
    if (panels.outline) {
      outlineRef.current?.update();
    }
  }, [panels.outline]);

  useEffect(() => {
    if (panels.backlinks) {
      backlinksRef.current?.refresh();
    }
  }, [panels.backlinks]);

  const handleOpen = useCallback(async () => {
    const state = stateRef.current;
    try {
      state.error = null;
      if (!(await confirmDiscardIfDirty())) return;
      const result = await window.nexusDemo.openFile();
      if (!result) return;
      state.filePath = result.path;
      state.activeFile = result.path;
      shellRef.current?.loadDocument(result.content);
      vaultRef.current?.setActiveFile(result.path);
      backlinksRef.current?.refresh();
    } catch (err) {
      state.error = err instanceof Error ? err.message : String(err);
    }
    renderStatus();
  }, [confirmDiscardIfDirty, renderStatus]);

  const handleSaveAs = useCallback(async () => {
    const state = stateRef.current;
    try {
      state.error = null;
      const result = await window.nexusDemo.saveFileAs(state.content);
      if (!result) return;
      state.filePath = result.path;
      state.activeFile = result.path;
      state.dirty = false;
      vaultRef.current?.setActiveFile(result.path);
    } catch (err) {
      state.error = err instanceof Error ? err.message : String(err);
    }
    renderStatus();
  }, [renderStatus]);

  const handleSave = useCallback(async () => {
    const state = stateRef.current;
    try {
      state.error = null;
      const targetPath = state.activeFile ?? state.filePath;
      if (targetPath) {
        if (state.vaultPath && targetPath.startsWith(state.vaultPath)) {
          await window.nexusDemo.vault.write(targetPath, state.content);
        } else {
          await window.nexusDemo.saveFile(targetPath, state.content);
        }
        state.dirty = false;
      } else {
        await handleSaveAs();
        return;
      }
    } catch (err) {
      state.error = err instanceof Error ? err.message : String(err);
    }
    renderStatus();
  }, [handleSaveAs, renderStatus]);

  const promptPickVault = useCallback(async () => {
    await vaultRef.current?.promptPickVault();
  }, []);

  const openSearch = useCallback(() => {
    searchBarRef.current?.open();
  }, []);

  return {
    handleOpen,
    handleSave,
    handleSaveAs,
    promptPickVault,
    openSearch,
    togglePanel,
  };
}
