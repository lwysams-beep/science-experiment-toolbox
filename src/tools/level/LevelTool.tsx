import React, { useCallback, useEffect, useRef, useState } from "react";
import { ToolLayout } from "../../components/ToolLayout";
import type { ToolComponentProps } from "../../types/tool";

type SensorStatus = "idle" | "active" | "denied" | "unsupported";

interface DeviceMotionEventWithPermission {
  requestPermission?: () => Promise<"granted" | "denied">;
}

/**
 * 計算螢幕水平邊相對於真實水平面的順時針傾角（度，範圍 -90 ~ +90）。
 *
 * 在 iPad 橫向模式下（長邊水平、短邊垂直）：
 * 無論新舊款 iPad（screen.orientation.angle 為 0 或 90/270）或左右橫向翻轉，
 * 物理加速度 ax 皆沿短邊、ay 皆沿長邊，且 tan(傾角) = ay / ax。
 * 左右翻轉或 iOS/Android 符號差異會使 ax、ay 同時變號，比值 ay / ax 保持不變。
 */
function computeTiltFromGravity(
  ax: number,
  ay: number
): { signedDeg: number; isFlat: boolean } {
  const planarMag = Math.hypot(ax, ay);
  // 裝置幾乎平放桌面（螢幕朝天或朝地）時，平面重力分量極小
  if (planarMag < 1.8) {
    return { signedDeg: 0, isFlat: true };
  }

  const isLandscape =
    typeof window === "undefined" || window.innerWidth >= window.innerHeight;

  let rad: number;
  if (isLandscape) {
    // 橫向：短邊 ax 為垂直軸、長邊 ay 為水平軸
    rad = ax === 0 ? (ay >= 0 ? Math.PI / 2 : -Math.PI / 2) : Math.atan(ay / ax);
  } else {
    // 直向：長邊 ay 為垂直軸、短邊 ax 為水平軸
    rad = ay === 0 ? (ax >= 0 ? -Math.PI / 2 : Math.PI / 2) : Math.atan(-ax / ay);
  }

  const signedDeg = rad * (180 / Math.PI);
  return { signedDeg, isFlat: false };
}

/** 將傾角轉為斜度整數大小（0° ~ 90°，不區分左右方向） */
function toRoundedSlope(signedDeg: number): number {
  const absDeg = Math.min(90, Math.max(0, Math.abs(signedDeg)));
  return Math.round(absDeg);
}

const UPDATE_INTERVAL_MS = 250;

export const LevelTool: React.FC<ToolComponentProps> = ({
  helpers,
  onBack
}) => {
  const [sensorStatus, setSensorStatus] = useState<SensorStatus>("idle");
  const [signedDeg, setSignedDeg] = useState<number>(0);
  const [isFlat, setIsFlat] = useState<boolean>(false);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [zeroOffset, setZeroOffset] = useState<number>(0);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);

  const isLockedRef = useRef(false);
  const hasSensorDataRef = useRef(false);
  // 在每個 0.25 秒區間內累積取樣並取平均，大幅降低抖動
  const sampleAccRef = useRef({ sumAx: 0, sumAy: 0, count: 0 });

  useEffect(() => {
    isLockedRef.current = isLocked;
  }, [isLocked]);

  const handleMotion = useCallback((event: DeviceMotionEvent) => {
    const acc = event.accelerationIncludingGravity;
    if (!acc || acc.x === null || acc.y === null) return;

    hasSensorDataRef.current = true;
    if (isLockedRef.current) return;

    sampleAccRef.current.sumAx += acc.x;
    sampleAccRef.current.sumAy += acc.y;
    sampleAccRef.current.count += 1;
  }, []);

  // 綁定感應器並每 0.25 秒更新一次畫面與讀數
  useEffect(() => {
    if (sensorStatus !== "active") return;

    sampleAccRef.current = { sumAx: 0, sumAy: 0, count: 0 };
    window.addEventListener("devicemotion", handleMotion);

    const intervalId = window.setInterval(() => {
      if (isLockedRef.current) return;
      const { sumAx, sumAy, count } = sampleAccRef.current;
      if (count === 0) return;

      const avgAx = sumAx / count;
      const avgAy = sumAy / count;
      sampleAccRef.current = { sumAx: 0, sumAy: 0, count: 0 };

      const { signedDeg: deg, isFlat: flat } = computeTiltFromGravity(
        avgAx,
        avgAy
      );
      setIsFlat(flat);
      if (!flat) {
        setSignedDeg(deg);
      }
    }, UPDATE_INTERVAL_MS);

    const fallbackTimer = window.setTimeout(() => {
      if (!hasSensorDataRef.current) {
        setSensorStatus("unsupported");
      }
    }, 1500);

    return () => {
      window.removeEventListener("devicemotion", handleMotion);
      window.clearInterval(intervalId);
      window.clearTimeout(fallbackTimer);
    };
  }, [sensorStatus, handleMotion]);

  const handleStartSensor = async () => {
    setIsSimulating(false);
    setIsLocked(false);
    hasSensorDataRef.current = false;
    sampleAccRef.current = { sumAx: 0, sumAy: 0, count: 0 };

    if (typeof window === "undefined" || !("DeviceMotionEvent" in window)) {
      setSensorStatus("unsupported");
      return;
    }

    const dmEvent = DeviceMotionEvent as unknown as DeviceMotionEventWithPermission;
    if (typeof dmEvent.requestPermission === "function") {
      try {
        const permission = await dmEvent.requestPermission();
        if (permission === "granted") {
          setSensorStatus("active");
        } else {
          setSensorStatus("denied");
          helpers.showToast("未取得動作與方向權限，請在 Safari 設定允許");
        }
      } catch {
        setSensorStatus("denied");
        helpers.showToast("無法啟用感應器（請確認使用 HTTPS 網址開啟）");
      }
    } else {
      setSensorStatus("active");
    }
  };

  const handleCalibrateZero = () => {
    setZeroOffset(signedDeg);
    helpers.showToast("已將目前角度設為 0°");
  };

  const handleResetZero = () => {
    setZeroOffset(0);
    helpers.showToast("已恢復真實水平");
  };

  const handleToggleLock = () => {
    setIsLocked((prev) => {
      const next = !prev;
      helpers.showToast(next ? "已鎖定讀數，可拿起 iPad 查看" : "已恢復即時量度");
      return next;
    });
  };

  const isMeasuring = sensorStatus === "active" || isSimulating;
  const relativeSignedDeg = signedDeg - zeroOffset;
  const roundedSlope = toRoundedSlope(relativeSignedDeg);
  const isLevel = isMeasuring && !isFlat && roundedSlope === 0;

  // 反向旋轉相同角度，讓水平線與數字在左右傾斜時都維持真實水平
  const visualCounterRotateDeg = Math.max(-90, Math.min(90, -relativeSignedDeg));

  const statusBadgeText = !isMeasuring
    ? "尚未開始"
    : isLocked
      ? "🔒 已鎖定讀數"
      : isFlat
        ? "請將 iPad 豎起（長邊靠斜面）"
        : isLevel
          ? "✓ 已達水平"
          : isSimulating
            ? "模擬預覽中"
            : "即時量度中";

  return (
    <ToolLayout
      title="水平儀"
      onBack={onBack}
      actions={
        zeroOffset !== 0 ? (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleResetZero}
          >
            恢復真實水平
          </button>
        ) : null
      }
    >
      <div className="level-layout">
        {/* 左欄：高對比水平儀主視覺（傾斜時讀數與水平線維持水平） */}
        <section
          className={`panel-card level-stage-card${isLevel ? " is-level" : ""}`}
          aria-label="水平儀量度畫面"
        >
          <div className="level-stage">
            {/* 固定在畫面左右的 iPad 長邊基準刻度 */}
            <div className="level-edge-marker left" aria-hidden="true" />
            <div className="level-edge-marker right" aria-hidden="true" />

            {/* 維持真實水平的旋轉群組：水平線 + 讀數 */}
            <div
              className="level-horizon-group"
              style={{
                transform: `rotate(${visualCounterRotateDeg}deg)`
              }}
            >
              <div className="level-horizon-line" aria-hidden="true" />

              <div className="level-readout-pill" aria-live="polite">
                <div className="level-status-pill">{statusBadgeText}</div>
                <div className="level-angle-value tabular-nums">
                  {isMeasuring && !isFlat ? `${roundedSlope}°` : "—°"}
                </div>
                <div className="level-angle-caption">
                  傾斜角度（以 iPad 長邊量度）
                </div>
              </div>
            </div>

            {/* 未啟動或無感應器時的引導遮罩 */}
            {!isMeasuring && (
              <div className="level-overlay">
                <div className="level-overlay-card">
                  {sensorStatus === "unsupported" ? (
                    <>
                      <h3 className="level-overlay-title">
                        目前裝置未偵測到傾斜感應器
                      </h3>
                      <p className="level-overlay-desc">
                        請在 iPad（HTTPS 網址）上使用實機量度；若在電腦上測試，可開啟下方「桌面模擬預覽」。
                      </p>
                      <button
                        type="button"
                        className="btn btn-primary btn-lg"
                        onClick={() => {
                          setIsSimulating(true);
                          setIsFlat(false);
                          setSignedDeg(24);
                        }}
                      >
                        開啟桌面模擬預覽
                      </button>
                    </>
                  ) : (
                    <>
                      <h3 className="level-overlay-title">準備量度傾斜角度</h3>
                      <p className="level-overlay-desc">
                        按下按鈕授權使用感應器，再將 iPad 長邊貼著斜面或桌面即可量度。
                      </p>
                      <button
                        type="button"
                        className="btn btn-success btn-lg"
                        onClick={handleStartSensor}
                      >
                        ▶ 開始量度
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 右欄：大按鈕控制面板 */}
        <section className="panel-card" aria-label="水平儀控制面板">
          <div className="panel-header">
            <h3 className="panel-title">📐 量度控制</h3>
          </div>

          <div className="level-controls-body">
            <div className="level-control-group">
              <button
                type="button"
                className={`btn btn-lg ${isLocked ? "btn-success" : "btn-primary"}`}
                disabled={!isMeasuring || isFlat}
                onClick={handleToggleLock}
              >
                {isLocked ? "▶ 繼續量度" : "🔒 鎖定讀數"}
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-lg"
                disabled={!isMeasuring || isFlat || isLocked}
                onClick={handleCalibrateZero}
              >
                ◎ 設為 0°（歸零校準）
              </button>
            </div>

            {isSimulating && (
              <div className="level-sim-box">
                <label className="select-label" htmlFor="level-sim-slider">
                  桌面模擬傾角：{Math.round(signedDeg)}°
                </label>
                <input
                  id="level-sim-slider"
                  type="range"
                  min={-90}
                  max={90}
                  step={1}
                  value={signedDeg}
                  disabled={isLocked}
                  onChange={(e) => setSignedDeg(Number(e.target.value))}
                  className="level-sim-slider"
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setIsSimulating(false);
                    setSignedDeg(0);
                    setZeroOffset(0);
                    setSensorStatus("idle");
                  }}
                >
                  結束模擬
                </button>
              </div>
            )}

            <div className="level-tips-box">
              <div className="level-tips-title">使用小貼士</div>
              <ul className="level-tips-list">
                <li>將 iPad 豎起，用<strong>長邊</strong>貼緊斜面。</li>
                <li>向左或向右傾斜時，水平線與數字都會自動保持水平。</li>
                <li>讀數以<strong>整數</strong>顯示，每 0.25 秒穩定更新一次。</li>
              </ul>
            </div>
          </div>
        </section>
      </div>
    </ToolLayout>
  );
};
