import { useRef } from "react";
import { AppToolbar } from "@/components/layout/AppToolbar";
import { StatusBar } from "@/components/layout/StatusBar";
import { useWorkspace } from "@/features/workspace/useWorkspace";
import { useAppStore } from "@/stores/app-store";
import { installLongTaskWatch } from "@/perf";

installLongTaskWatch(50);

export function EditorPage() {
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const vaultHostRef = useRef<HTMLDivElement>(null);
  const outlineHostRef = useRef<HTMLDivElement>(null);
  const backlinksHostRef = useRef<HTMLDivElement>(null);

  const panels = useAppStore((s) => s.panels);

  const { handleOpen, handleSave, handleSaveAs, promptPickVault, openSearch } = useWorkspace({
    editorContainerRef,
    vaultHostRef,
    outlineHostRef,
    backlinksHostRef,
  });

  return (
    <div className="flex h-full flex-col">
      <AppToolbar
        onOpen={() => void handleOpen()}
        onSave={() => void handleSave()}
        onSaveAs={() => void handleSaveAs()}
        onPickVault={() => void promptPickVault()}
        onSearch={openSearch}
      />

      <div className="main-area flex min-h-0 flex-1 overflow-hidden">
        <div
          ref={vaultHostRef}
          className={panels.vault ? "contents" : "hidden"}
          aria-hidden={!panels.vault}
        />

        <div className="editor-column flex min-h-0 flex-1 flex-col overflow-hidden">
          <div ref={editorContainerRef} className="editor-container flex min-h-0 flex-1 flex-col overflow-hidden" />
        </div>

        <div
          ref={outlineHostRef}
          className={panels.outline ? "contents" : "hidden"}
          aria-hidden={!panels.outline}
        />

        <div
          ref={backlinksHostRef}
          className={panels.backlinks ? "contents" : "hidden"}
          aria-hidden={!panels.backlinks}
        />
      </div>

      <StatusBar />
    </div>
  );
}
