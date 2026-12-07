import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  // The parity test runs a second dev server next to yours; a separate cache stops the two fighting.
  cacheDir: process.env.VITE_CACHE_DIR ?? "node_modules/.vite",
  plugins: [tanstackStart(), viteReact(), tailwindcss()],
  resolve: {
    // Mirrors tsconfig.json's "~/*" -> "src/*" path. The production build's
    // Rolldown bundler reads tsconfig paths itself, but Vite's dev server
    // does not, so without this the "~/" alias 404s in dev (though not in
    // `vite build`) for any import reached through a route's server-fn or
    // component code-split.
    alias: { "~": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // "bun" is a runtime built-in (Bun.sql via src/shared/infrastructure/db.ts),
  // never bundled; Bun resolves it itself when the server chunk runs. Needed
  // in both the production build and dev's dependency pre-bundling scan.
  optimizeDeps: { exclude: ["bun"] },
  ssr: { external: ["bun"] },
  build: {
    rolldownOptions: {
      external: ["bun"],
    },
  },
});
