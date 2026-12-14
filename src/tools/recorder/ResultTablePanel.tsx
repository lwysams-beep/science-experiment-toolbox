import React, { useRef } from "react";

export type DecimalPrecision = 0 | 1 | 2;

export interface TestRow {
  id: string;
  value: string;
}

export interface UnitOption {
  value: string;
  label: string;
}

export const UNITS: UnitOption[] = [
  { value: "秒", label: "秒 (s)" },
  { value: "厘米", label: "厘米 (cm)" },
  { value: "克", label: "克 (g)" },
  { value: "毫升", label: "毫升 (mL)" },
  { value: "次", label: "次" },
  { value: "", label: "無單位" }
];

interface ResultTablePanelProps {
  rows: TestRow[];
  unit: string;
  decimals: DecimalPrecision;
  validCount: number;
  representativeValue: string;
  tableScrollRef: React.RefObject<HTMLDivElement>;
  onUnitChange: (unit: string) => void;
  onDecimalsChange: (decimals: DecimalPrecision) => void;
  onRowValueChange: (id: string, rawValue: string) => void;
  onRowDelete: (id: string) => void;
}

export const ResultTablePanel: React.FC<ResultTablePanelProps> = ({
  rows,
  unit,
  decimals,
  validCount,
  representativeValue,
  tableScrollRef,
  onUnitChange,
  onDecimalsChange,
  onRowValueChange,
  onRowDelete
}) => {
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number
  ) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const nextRow = rows[index + 1];
      if (nextRow) {
        inputRefs.current[nextRow.id]?.focus();
      }
    }
  };

  return (
    <section className="panel-card" aria-label="測試結果記錄表">
      <div className="panel-header">
        <h3 className="panel-title">測試結果</h3>
        <div className="panel-controls">
          <label className="select-label" htmlFor="rec-unit">
            單位
          </label>
          <select
            id="rec-unit"
            className="select-input"
            value={unit}
            onChange={(e) => onUnitChange(e.target.value)}
          >
            {UNITS.map((u) => (
              <option key={u.label} value={u.value}>
                {u.label}
              </option>
            ))}
          </select>

          <label className="select-label" htmlFor="rec-decimals">
            小數位
          </label>
          <select
            id="rec-decimals"
            className="select-input"
            value={decimals}
            onChange={(e) =>
              onDecimalsChange(Number(e.target.value) as DecimalPrecision)
            }
          >
            <option value={0}>整數</option>
            <option value={1}>1 位小數</option>
            <option value={2}>2 位小數</option>
          </select>
        </div>
      </div>

      <div ref={tableScrollRef} className="table-scroll">
        <table className="result-table">
          <thead>
            <tr>
              <th>測試項目</th>
              <th>測試數值</th>
              <th className="col-action">刪除</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const isTrailingEmpty =
                index === rows.length - 1 && row.value.trim() === "";

              return (
                <tr
                  key={row.id}
                  className={`result-row${isTrailingEmpty ? " is-empty-row" : ""}`}
                >
                  <td>
                    <span className="test-label">測試 {index + 1}</span>
                  </td>
                  <td>
                    <div className="value-input-wrap">
                      <input
                        ref={(el) => {
                          inputRefs.current[row.id] = el;
                        }}
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        className="value-input"
                        placeholder="輸入數值"
                        aria-label={`測試 ${index + 1} 數值`}
                        value={row.value}
                        onChange={(e) =>
                          onRowValueChange(row.id, e.target.value)
                        }
                        onKeyDown={(e) => handleKeyDown(e, index)}
                      />
                      {unit && <span className="unit-suffix">{unit}</span>}
                    </div>
                  </td>
                  <td>
                    {!isTrailingEmpty && (
                      <button
                        type="button"
                        className="btn-row-delete"
                        title={`刪除測試 ${index + 1}`}
                        aria-label={`刪除測試 ${index + 1}`}
                        onClick={() => onRowDelete(row.id)}
                      >
                        ✕
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="summary-bar" aria-live="polite">
        <div className="summary-box">
          <span className="summary-label">測試次數</span>
          <div className="summary-value tabular-nums">
            <span>{validCount}</span>
            <span className="summary-unit">次</span>
          </div>
        </div>
        <div className="summary-box is-highlight">
          <span className="summary-label">代表數值</span>
          <div className="summary-value tabular-nums">
            <span>{representativeValue}</span>
            {validCount > 0 && unit && (
              <span className="summary-unit">{unit}</span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
