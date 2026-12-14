import React from "react";
import type { ToolDefinition } from "../types/tool";

interface ToolLauncherProps {
  tools: ToolDefinition[];
  onSelectTool: (tool: ToolDefinition) => void;
}

export const ToolLauncher: React.FC<ToolLauncherProps> = ({
  tools,
  onSelectTool
}) => {
  return (
    <section className="view view-home" aria-label="科學實驗工具頁">
      <header className="home-header">
        <div className="home-brand">
          <div className="brand-badge" aria-hidden="true">
            🔬
          </div>
          <div>
            <h1 className="home-title">科學實驗工具箱</h1>
            <p className="home-subtitle">請點選你要使用的實驗工具</p>
          </div>
        </div>
      </header>

      <main className="home-main">
        <div className="tool-grid" role="list">
          {tools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              role="listitem"
              disabled={!tool.available}
              className={`tool-tile${tool.available ? "" : " is-soon"}`}
              onClick={() => tool.available && onSelectTool(tool)}
            >
              <div className="tool-tile-icon" aria-hidden="true">
                {tool.icon}
              </div>
              <h2 className="tool-tile-name">{tool.name}</h2>
              <p className="tool-tile-desc">{tool.description}</p>
              {!tool.available && (
                <span className="tool-badge-soon">即將推出</span>
              )}
            </button>
          ))}
        </div>
      </main>
    </section>
  );
};
