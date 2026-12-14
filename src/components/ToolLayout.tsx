import React from "react";

interface ToolLayoutProps {
  title: string;
  onBack: () => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export const ToolLayout: React.FC<ToolLayoutProps> = ({
  title,
  onBack,
  actions,
  children
}) => {
  return (
    <section className="view view-tool" aria-label={title}>
      <header className="tool-topbar">
        <button type="button" className="btn btn-back" onClick={onBack}>
          <span aria-hidden="true">←</span>
          <span>工具頁</span>
        </button>
        <h2 className="tool-topbar-title">{title}</h2>
        <div className="tool-topbar-actions">{actions}</div>
      </header>
      <main className="tool-mount">{children}</main>
    </section>
  );
};
