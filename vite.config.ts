import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command }) => ({
  base: "/",
  plugins: [
    tailwindcss(),
    tanstackStart({ server: { entry: "server" } }),
    nitro({
      // Dev stays on the node-server preset: local dev, the contract tests and
      // the Playwright suite all run on Node with the better-sqlite3 store.
      // Production builds target Cloudflare Workers via cloudflare-module,
      // which emits a worker plus a generated wrangler config that merges the
      // root wrangler.json (D1 binding, compatibility flags). The deploy job
      // in .github/workflows/build-deploy.yml wires it up.
      preset: command === "build" ? "cloudflare-module" : "node-server",
      // Generate dist/server/wrangler.json + .wrangler/deploy/config.json at
      // build time (merging the root wrangler.json), with native Node.js
      // compatibility for the worker (node:crypto scrypt, process.env).
      cloudflare: { deployConfig: true, nodeCompat: true },
      output: { dir: "dist", serverDir: "dist/server", publicDir: "dist/client" },
    }),
    react(),
  ],
  resolve: {
    tsconfigPaths: true,
    alias: {
      "@": `${process.cwd()}/src`,
      // The Mochi figure is a Framer component; RADARMe is not a Framer site,
      // so it resolves to a local shim providing the four exports it needs.
      framer: `${process.cwd()}/src/vendor/framer/index.ts`,
    },
    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@tanstack/react-query",
      "@tanstack/query-core",
    ],
  },
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-dom/client",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
    ],
    ignoreOutdatedRequests: true,
  },
  server: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: true,
  },
}));
