import React, { useEffect, useRef, useState } from "react";

interface TimerPanelProps {
  onFillToTable: (seconds: number) => void;
}

export const TimerPanel: React.FC<TimerPanelProps> = ({ onFillToTable }) => {
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startPerfRef = useRef<number>(0);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isRunning) {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      return;
    }

    const tick = () => {
      setElapsedMs(performance.now() - startPerfRef.current);
      rafIdRef.current = requestAnimationFrame(tick);
    };

    rafIdRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [isRunning]);

  const handleStart = () => {
    if (isRunning) return;
    startPerfRef.current = performance.now() - elapsedMs;
    setIsRunning(true);
  };

  const handleStop = () => {
    if (!isRunning) return;
    setElapsedMs(performance.now() - startPerfRef.current);
    setIsRunning(false);
  };

  const handleReset = () => {
    if (isRunning) return;
    setElapsedMs(0);
  };

  const handleFill = () => {
    if (isRunning || elapsedMs === 0) return;
    onFillToTable(elapsedMs / 1000);
  };

  const statusText = isRunning
    ? "計時中…"
    : elapsedMs > 0
      ? "已暫停"
      : "準備就緒";

  return (
    <section className="panel-card" aria-label="計時工具">
      <div className="panel-header">
        <h3 className="panel-title">⏱️ 計時工具</h3>
      </div>

      <div className="timer-body">
        <div
          className={`timer-display-card${isRunning ? " is-running" : ""}`}
        >
          <div className="timer-status-badge">{statusText}</div>
          <div className="timer-digits tabular-nums">
            {(elapsedMs / 1000).toFixed(1)}
          </div>
          <div className="timer-unit-hint">秒 (s)</div>
        </div>

        <div className="timer-controls">
          <button
            type="button"
            className="btn btn-success btn-timer-start"
            disabled={isRunning}
            onClick={handleStart}
          >
            ▶ 開始 Start
          </button>
          <button
            type="button"
            className="btn btn-danger btn-timer-stop"
            disabled={!isRunning}
            onClick={handleStop}
          >
            ■ 停止 Stop
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-timer-reset"
            disabled={isRunning || elapsedMs === 0}
            onClick={handleReset}
          >
            ↺ 重設 Reset
          </button>
        </div>

        <div className="timer-fill-box">
          <button
            type="button"
            className="btn btn-primary btn-fill-table"
            disabled={isRunning || elapsedMs === 0}
            onClick={handleFill}
          >
            ← 將時間填入表格
          </button>
          <p className="timer-fill-hint">
            停止計時後，可一鍵把秒數記進下一個測試
          </p>
        </div>
      </div>
    </section>
  );
};
