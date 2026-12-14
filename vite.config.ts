import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // 使用相對路徑，方便部署到 GitHub Pages 或任何子路徑
  base: "./"
});
