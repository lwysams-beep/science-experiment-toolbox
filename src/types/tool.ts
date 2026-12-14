import type { ComponentType } from "react";

export interface ToolHelpers {
  showToast: (message: string) => void;
  confirm: (title: string, message: string) => Promise<boolean>;
}

export interface ToolComponentProps {
  helpers: ToolHelpers;
  onBack: () => void;
}

export interface ToolDefinition {
  id: string;
  name: string;
  icon: string;
  description: string;
  available: boolean;
  component?: ComponentType<ToolComponentProps>;
}
