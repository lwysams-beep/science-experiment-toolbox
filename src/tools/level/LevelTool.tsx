import React, { useCallback, useEffect, useRef, useState } from "react";
import { ToolLayout } from "../../components/ToolLayout";
import type { ToolComponentProps } from "../../types/tool";

type SensorStatus =
  | "idle"
  | "active"
  | "denied"
  | "unsupported";

type AnglePrecision = 0 | 1;

interface DeviceMotionEventWithPermission {
  requestPermission?: () => Promise<"granted" | "denied">;
}

function isIOSLikeDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const isIOSUA = /iPad|iPhone|iPod/.test(ua);
  const isIPadOSDesktopUA =
    navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return isIOSUA || isIPadOSDesktopUA;
}

function getScreenOrientationAngle(): number {
  if (typeof window === "undefined") return 0;
  if (
    window.screen &&
    window.screen.orientation &&
    typeof window.screen.orientation.angle === "number"
  ) {
    return ((window.screen.orientation.angle % 360) + 360) % 360;
  }
  const legacyOrientation = (window as unknown as { orientation?: number })
    .orientation;
  if (typeof legacyOrientation === "number") {
    return ((legacyOrientation % 360) + 360) % 360;
  }
  return 0;
}

/**
 * 將裝置物理座標的重力加速度轉換為「螢幕座標系的上方向向量 (ux, uy)」
 * 並計算螢幕長邊相對於真實水平面的順時針傾角（度，範圍 -180 ~ +180）。
 */
function computeScreenTilt(
  ax: number,
  ay: number,
  isIOS: boolean
): { signedDeg: number; isFlat: boolean } {
  // 轉成物理座標的「真實向上」向量 (px, py)
  // iOS 的 accelerationIncludingGravity 指向重力方向（向下），Android/W3C 指向反作用力方向（向上）
  const px = isIOS ? -ax : ax;
  const py = isIOS ? -ay : ay;

  const orient = getScreenOrientationAngle();
  let ux = px;
  let uy = py;

  if (orient === 90) {
    // 逆時針轉 90°（常見 iPad 橫向）
    ux = -py;
    uy = px;
  } else if (orient === 270) {
    // 順時針轉 90°（另一側 iPad 橫向）
    ux = py;
    uy = -px;
  } else if (orient === 180) {
    // 倒置直向
    ux = -px;
    uy = -py;
  }

  // 當裝置平放桌面（螢幕朝天）時，螢幕平面內的重力分量接近 0
  const planarMag = Math.hypot(ux, uy);
  if (planarMag < 1.5) {
    return { signedDeg: 0, isFlat: true };
  }

  // 裝置順時針傾斜 θ 時，真實向上向量偏向螢幕左側 (-ux)，atan2(-ux, uy) = +θ
  const signedDeg = Math.atan2(-ux, uy) * (180 / Math.PI);
  return { signedDeg, isFlat: false };
}

/** 將任意角度折算為斜度大小（0° ~ 90°，不區分左右方向） */
function toSlopeMagnitude(signedDeg: number): number {
  let absDeg = Math.abs(signedDeg);
  if (absDeg > 90) {
    absDeg = Math.abs(180 - absDeg);
  }
  return Math.min(90, Math.max(0, absDeg));
}

export const LevelTool: React.FC<ToolComponentProps> = ({
  helpers,
  onBack
}) => {
  const [sensorStatus, setSensorStatus] = useState<SensorStatus>("idle");
  const [signedDeg, setSignedDeg] = useState<number>(0);
  const [isFlat, setIsFlat] = useState<boolean>(false);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [zeroOffset, setZeroOffset] = useState<number>(0);
  const [precision, setPrecision] = useState<AnglePrecision>(1);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);

  const isLockedRef = useRef(false);
  const isIOSRef = useRef(isIOSLikeDevice());
  const smoothVecRef = useRef<{ ax: number; ay: number } | null>(null);
  const hasSensorDataRef = useRef(false);

  useEffect(() => {
    isLockedRef.current = isLocked;
  }, [isLocked]);

  const handleMotion = useCallback((event: DeviceMotionEvent) => {
    const acc = event.accelerationIncludingGravity;
    if (!acc || acc.x === null || acc.y === null) return;

    hasSensorDataRef.current = true;
    if (isLockedRef.current) return;

    // 低通濾波平滑化，減少數字抖動
    const alpha = 0.2;
    if (!smoothVecRef.current) {
      smoothVecRef.current = { ax: acc.x, ay: acc.y };
    } else {
      smoothVecRef.current.ax += alpha * (acc.x - smoothVecRef.current.ax);
      smoothVecRef.current.ay += alpha * (acc.y - smoothVecRef.current.ay);
    }

    const { signedDeg: deg, isFlat: flat } = computeScreenTilt(
      smoothVecRef.current.ax,
      smoothVecRef.current.ay,
      isIOSRef.current
    );

    setIsFlat(flat);
    if (!flat) {
      setSignedDeg(deg);
    }
  }, []);

  // 綁定 / 解除感應器事件
  useEffect(() => {
    if (sensorStatus !== "active") return;

    window.addEventListener("devicemotion", handleMotion);

    // 若 1.5 秒內完全沒收到感應器數值（例如在桌面電腦開啟），提示可改用預覽滑桿
    const fallbackTimer = window.setTimeout(() => {
      if (!hasSensorDataRef.current) {
        setSensorStatus("unsupported");
      }
    }, 1500);

    return () => {
      window.removeEventListener("devicemotion", handleMotion);
      window.clearTimeout(fallbackTimer);
    };
  }, [sensorStatus, handleMotion]);

  const handleStartSensor = async () => {
    setIsSimulating(false);
    setIsLocked(false);
    smoothVecRef.current = null;
    hasSensorDataRef.current = false;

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
  const slopeMagnitude = toSlopeMagnitude(relativeSignedDeg);
  const formattedAngle = slopeMagnitude.toFixed(precision);
  const isLevel = isMeasuring && !isFlat && slopeMagnitude <= 0.5;

  // 限制視覺旋轉在 -90° ~ +90° 之間，確保讀數與水平線始終維持正向水平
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
                  {isMeasuring && !isFlat ? `${formattedAngle}°` : "—°"}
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
                          setSignedDeg(23.5);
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

            <div className="level-setting-box">
              <label className="select-label" htmlFor="level-precision">
                顯示小數位
              </label>
              <select
                id="level-precision"
                className="select-input"
                value={precision}
                onChange={(e) =>
                  setPrecision(Number(e.target.value) as AnglePrecision)
                }
              >
                <option value={0}>整數（例：24°）</option>
                <option value={1}>1 位小數（例：23.5°）</option>
              </select>
            </div>

            {isSimulating && (
              <div className="level-sim-box">
                <label className="select-label" htmlFor="level-sim-slider">
                  桌面模擬傾角：{signedDeg.toFixed(1)}°
                </label>
                <input
                  id="level-sim-slider"
                  type="range"
                  min={-90}
                  max={90}
                  step={0.5}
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
                <li>傾斜時數字會自動保持水平，方便閱讀。</li>
                <li>按「<strong>鎖定讀數</strong>」後即可拿起 iPad 記錄數據。</li>
              </ul>
            </div>
          </div>
        </section>
      </div>
    </ToolLayout>
  );
};
