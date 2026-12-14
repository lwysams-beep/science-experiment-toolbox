import React, { useCallback, useMemo, useRef, useState } from "react";
import { ConfirmModal } from "./components/ConfirmModal";
import { Toast } from "./components/Toast";
import { ToolLauncher } from "./components/ToolLauncher";
import { TOOL_REGISTRY } from "./tools/registry";
import type { ToolDefinition, ToolHelpers } from "./types/tool";

interface ConfirmState {
  open: boolean;
  title: string;
  message: string;
  resolve: ((value: boolean) => void) | null;
}

export const App: React.FC = () => {
  const [activeTool, setActiveTool] = useState<ToolDefinition | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState>({
    open: false,
    title: "",
    message: "",
    resolve: null
  });

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2400);
  }, []);

  const confirm = useCallback((title: string, message: string) => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({
        open: true,
        title,
        message,
        resolve
      });
    });
  }, []);

  const closeConfirm = (result: boolean) => {
    setConfirmState((prev) => {
      prev.resolve?.(result);
      return { open: false, title: "", message: "", resolve: null };
    });
  };

  const helpers = useMemo<ToolHelpers>(
    () => ({ showToast, confirm }),
    [showToast, confirm]
  );

  const ActiveComponent = activeTool?.component;

  return (
    <div className="app-shell">
      {ActiveComponent ? (
        <ActiveComponent
          helpers={helpers}
          onBack={() => setActiveTool(null)}
        />
      ) : (
        <ToolLauncher
          tools={TOOL_REGISTRY}
          onSelectTool={(tool) => setActiveTool(tool)}
        />
      )}

      <Toast message={toastMessage} />

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        onConfirm={() => closeConfirm(true)}
        onCancel={() => closeConfirm(false)}
      />
    </div>
  );
};

export default App;
