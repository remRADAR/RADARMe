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
      // the Playwright suite all run on Node. Production builds target
      // Cloudflare Workers via cloudflare-module, which emits a worker plus a
      // generated wrangler config that merges the root wrangler.json (D1
      // binding, compatibility flags). The deploy job in
      // .github/workflows/build-deploy.yml wires it up.
      // The preset is env-overridable so one repo can serve two targets:
      //   - Cloudflare Workers (production radarcharts.net): the default
      //     cloudflare-module on `vite build`.
      //   - Render Node web service (radarme.onrender.com): set
      //     NITRO_PRESET=node-server, which emits dist/server/index.mjs
      //     for `npm start`.
      // Without this, a cloudflare-module build has no dist/server/index.mjs
      // and Render's `node dist/server/index.mjs` exits immediately.
      preset:
        process.env.NITRO_PRESET || (command === "build" ? "cloudflare-module" : "node-server"),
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
