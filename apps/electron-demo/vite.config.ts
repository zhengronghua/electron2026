import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import path from "node:path";

export default defineConfig({
  root: path.resolve(__dirname, "src/renderer"),
  base: "./",
  plugins: [react(), tailwindcss()],
  build: {
    outDir: path.resolve(__dirname, "dist"),
    emptyOutDir: true,
    chunkSizeWarningLimit: 1024,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("vite/preload-helper")) return "vendor";
          if (id.includes("node_modules")) {
            if (id.includes("mermaid")) return "mermaid";
            if (id.includes("@codemirror") || id.includes("codemirror")) return "codemirror";
            if (id.includes("highlight.js")) return "hljs";
            if (
              id.includes("mdast") ||
              id.includes("micromark") ||
              id.includes("unified") ||
              id.includes("remark")
            ) {
              return "markdown";
            }
            if (id.includes("katex")) return "katex";
            if (id.includes("react-router") || id.includes("react-dom") || id.includes("/react/")) {
              return "react";
            }
            if (id.includes("@tanstack/react-query")) return "query";
            return "vendor";
          }
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src/renderer"),
      "@floatboat/nexus-core": path.resolve(__dirname, "../../packages/core/src/index.ts"),
      "@floatboat/nexus-react": path.resolve(__dirname, "../../packages/react/src/index.ts"),
      "@floatboat/nexus-preset-gfm": path.resolve(
        __dirname,
        "../../packages/preset-gfm/src/index.ts"
      ),
      "@floatboat/nexus-plugin-history": path.resolve(
        __dirname,
        "../../packages/plugin-history/src/index.ts"
      ),
      "@floatboat/nexus-plugin-toolbar": path.resolve(
        __dirname,
        "../../packages/plugin-toolbar/src/index.ts"
      ),
      "@floatboat/nexus-plugin-search": path.resolve(
        __dirname,
        "../../packages/plugin-search/src/index.ts"
      ),
      "@floatboat/nexus-plugin-slash": path.resolve(
        __dirname,
        "../../packages/plugin-slash/src/index.ts"
      ),
      "@floatboat/nexus-plugin-wordcount": path.resolve(
        __dirname,
        "../../packages/plugin-wordcount/src/index.ts"
      ),
    },
  },
  server: {
    port: 5173,
  },
});
