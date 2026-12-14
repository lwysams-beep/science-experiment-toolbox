import React, { useEffect, useMemo, useRef, useState } from "react";
import { ToolLayout } from "../../components/ToolLayout";
import type { ToolComponentProps } from "../../types/tool";
import {
  ResultTablePanel,
  type DecimalPrecision,
  type TestRow
} from "./ResultTablePanel";
import { TimerPanel } from "./TimerPanel";

const STORAGE_KEY = "sci_toolbox_recorder_v1";

interface PersistedRecorderState {
  rows: string[];
  unit: string;
  decimals: DecimalPrecision;
}

function createRowId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `row_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function parseValidNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function formatNumber(num: number, decimals: DecimalPrecision): string {
  return String(Number(num.toFixed(decimals)));
}

function loadInitialState(): {
  rows: TestRow[];
  unit: string;
  decimals: DecimalPrecision;
} {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<PersistedRecorderState>;
      if (Array.isArray(parsed.rows) && parsed.rows.length > 0) {
        const values = parsed.rows.map((v) => (typeof v === "string" ? v : ""));
        if (values[values.length - 1].trim() !== "") {
          values.push("");
        }
        const decimals: DecimalPrecision =
          parsed.decimals === 0 || parsed.decimals === 1 || parsed.decimals === 2
            ? parsed.decimals
            : 1;
        return {
          rows: values.map((value) => ({ id: createRowId(), value })),
          unit: typeof parsed.unit === "string" ? parsed.unit : "秒",
          decimals
        };
      }
    }
  } catch {
    // 忽略瀏覽器儲存限制錯誤
  }

  return {
    rows: [{ id: createRowId(), value: "" }],
    unit: "秒",
    decimals: 1
  };
}

export const RecorderTool: React.FC<ToolComponentProps> = ({
  helpers,
  onBack
}) => {
  const initial = useMemo(() => loadInitialState(), []);

  const [rows, setRows] = useState<TestRow[]>(initial.rows);
  const [unit, setUnit] = useState<string>(initial.unit);
  const [decimals, setDecimals] = useState<DecimalPrecision>(initial.decimals);

  const tableScrollRef = useRef<HTMLDivElement>(null);

  // 自動儲存至 localStorage
  useEffect(() => {
    try {
      const payload: PersistedRecorderState = {
        rows: rows.map((r) => r.value),
        unit,
        decimals
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // 忽略儲存錯誤
    }
  }, [rows, unit, decimals]);

  // 計算測試次數與代表數值
  const { validCount, representativeValue } = useMemo(() => {
    const validNums = rows
      .map((r) => parseValidNumber(r.value))
      .filter((n): n is number => n !== null);

    if (validNums.length === 0) {
      return { validCount: 0, representativeValue: "—" };
    }

    const sum = validNums.reduce((acc, n) => acc + n, 0);
    const avg = sum / validNums.length;
    return {
      validCount: validNums.length,
      representativeValue: formatNumber(avg, decimals)
    };
  }, [rows, decimals]);

  const handleRowValueChange = (id: string, rawValue: string) => {
    const cleaned = rawValue.replace(/。/g, ".").replace(/[^0-9.\-]/g, "");

    setRows((prev) => {
      const updated = prev.map((row) =>
        row.id === id ? { ...row, value: cleaned } : row
      );
      const lastRow = updated[updated.length - 1];
      if (lastRow && parseValidNumber(lastRow.value) !== null) {
        return [...updated, { id: createRowId(), value: "" }];
      }
      return updated;
    });
  };

  const handleRowDelete = (id: string) => {
    setRows((prev) => {
      const filtered = prev.filter((row) => row.id !== id);
      if (
        filtered.length === 0 ||
        filtered[filtered.length - 1].value.trim() !== ""
      ) {
        return [...filtered, { id: createRowId(), value: "" }];
      }
      return filtered;
    });
  };

  const handleFillFromTimer = (seconds: number) => {
    const formattedSec = formatNumber(seconds, decimals);
    const emptyIdx = rows.findIndex((r) => r.value.trim() === "");
    const filledIndex = emptyIdx === -1 ? rows.length : emptyIdx;

    setRows((prev) => {
      const next = [...prev];
      const idx = next.findIndex((r) => r.value.trim() === "");

      if (idx === -1) {
        next.push({ id: createRowId(), value: formattedSec });
      } else {
        next[idx] = { ...next[idx], value: formattedSec };
      }

      if (next[next.length - 1].value.trim() !== "") {
        next.push({ id: createRowId(), value: "" });
      }
      return next;
    });

    requestAnimationFrame(() => {
      if (tableScrollRef.current) {
        tableScrollRef.current.scrollTop = tableScrollRef.current.scrollHeight;
      }
    });

    const unitLabel = unit ? ` ${unit}` : "";
    helpers.showToast(
      `已填入 測試 ${filledIndex + 1}：${formattedSec}${unitLabel}`
    );
  };

  const handleClearAll = async () => {
    const hasData = rows.some((r) => r.value.trim() !== "");
    if (!hasData) {
      helpers.showToast("表格已經是空的");
      return;
    }

    const ok = await helpers.confirm(
      "清除所有測試結果",
      "確定要清除目前表格中的所有測試數據嗎？"
    );
    if (!ok) return;

    setRows([{ id: createRowId(), value: "" }]);
    helpers.showToast("已清除所有測試結果");
  };

  return (
    <ToolLayout
      title="記錄工具"
      onBack={onBack}
      actions={
        <button
          type="button"
          className="btn btn-outline-danger"
          onClick={handleClearAll}
        >
          全部清除
        </button>
      }
    >
      <div className="recorder-layout">
        <ResultTablePanel
          rows={rows}
          unit={unit}
          decimals={decimals}
          validCount={validCount}
          representativeValue={representativeValue}
          tableScrollRef={tableScrollRef}
          onUnitChange={setUnit}
          onDecimalsChange={setDecimals}
          onRowValueChange={handleRowValueChange}
          onRowDelete={handleRowDelete}
        />
        <TimerPanel onFillToTable={handleFillFromTimer} />
      </div>
    </ToolLayout>
  );
};
