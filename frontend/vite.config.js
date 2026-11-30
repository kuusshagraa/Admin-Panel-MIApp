import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development the panel's backend (../backend, port 4100) serves /api.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    proxy: {
      "/api": { target: process.env.ADMIN_GATEWAY_URL || "http://localhost:4100", changeOrigin: false },
    },
  },
  build: { outDir: "dist", sourcemap: false },
});
