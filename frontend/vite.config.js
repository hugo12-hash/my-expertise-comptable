import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// En développement, les appels /api sont redirigés vers le backend FastAPI
// (qui tourne sur le port 8000). En production, tout est servi depuis la
// même origine, donc le proxy n'a aucun effet.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "http://localhost:8000",
    },
  },
  build: {
    outDir: "dist",
  },
});
