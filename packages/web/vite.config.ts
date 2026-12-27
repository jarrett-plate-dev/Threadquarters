import { defineConfig } from "vite";

export default defineConfig({
  server: {
    port: 5180,
    strictPort: true,
    // The office server stays the only one that talks to agents, also while you work on the page.
    proxy: {
      "/office": { target: "ws://127.0.0.1:4180", ws: true, changeOrigin: true },
      "/pictures": { target: "http://127.0.0.1:4180", changeOrigin: true },
      "/people": { target: "http://127.0.0.1:4180", changeOrigin: true },
    },
  },
  build: { target: "esnext", chunkSizeWarningLimit: 1500 },
});
