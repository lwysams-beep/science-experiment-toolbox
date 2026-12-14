import type { ToolDefinition } from "../types/tool";
import { LevelTool } from "./level/LevelTool";
import { RecorderTool } from "./recorder/RecorderTool";

/**
 * 科學實驗工具箱 — 工具註冊表
 * 日後每新增一個科學工具，只需在 src/tools/ 建立元件並在此陣列加入一筆設定即可。
 */
export const TOOL_REGISTRY: ToolDefinition[] = [
  {
    id: "recorder",
    name: "記錄工具",
    icon: "📋",
    description: "記錄實驗結果、計算代表數值與計時",
    available: true,
    component: RecorderTool
  },
  {
    id: "level",
    name: "水平儀",
    icon: "📐",
    description: "以 iPad 長邊量度傾斜角度（0°～90°）",
    available: true,
    component: LevelTool
  },
  {
    id: "decibel",
    name: "分貝儀",
    icon: "🔊",
    description: "即時監聽音量並記錄最高分貝",
    available: false
  },
  {
    id: "counter",
    name: "計數器",
    icon: "🔢",
    description: "計算心跳、單擺次數或水滴數",
    available: false
  },
  {
    id: "chart",
    name: "棒形圖表",
    icon: "📊",
    description: "比較不同組別的代表數值",
    available: false
  }
];
