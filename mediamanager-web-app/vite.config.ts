import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { playwright } from "@vitest/browser-playwright"
import { msw } from "msw/vite"
import { defineConfig } from "vitest/config"

/**
 * Tests answer with MSW and never reach a backend. A request that still passes MSW (an image that
 * is loading when a test file ends) gets a 404 here (`false`): forwarded, it would reach the dev
 * backend or log a proxy error (CI has none); without a proxy, Vite would serve index.html, scan
 * main.tsx for new dependencies and reload the tests halfway.
 */
function answerTestsWith404() {
  if (process.env.VITEST) {
    return false
  }
  return undefined
}

// https://vite.dev/config/
export default defineConfig({
  // msw() serves the Mock Service Worker script for the tests. It stays out of
  // the production build, because no app code imports `virtual:msw`.
  plugins: [react(), tailwindcss(), msw()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  // shadcn's combobox imports the whole "@base-ui/react" package (the other
  // components import subpaths). Found only during a test run, Vite bundles it
  // again and loads a second React copy, so the first run on a fresh cache (CI)
  // fails with "Invalid hook call". Bundling it up front avoids that.
  optimizeDeps: {
    include: ["@base-ui/react"],
  },
  server: {
    proxy: {
      // Proxy all /api/* requests to the backend, stripping /api prefix
      "^/api/": {
        target: "http://localhost:3000",
        changeOrigin: true,
        // Live updates (GET /api/events) are a WebSocket.
        ws: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
        bypass: answerTestsWith404,
      },
      // Health check endpoint
      "/health": {
        target: "http://localhost:3000",
        changeOrigin: true,
        bypass: answerTestsWith404,
      },
    },
  },
  test: {
    browser: {
      enabled: true,
      provider: playwright(),
      headless: true,
      instances: [{ browser: "chromium" }],
    },
    // Only the app's tests: scripts/ holds Node tests (node --test), which cannot run in a browser.
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/testing/setup.ts"],
    clearMocks: true,
    // Only collected with `npm run test:coverage`.
    coverage: {
      provider: "v8",
      // Listing `include` also reports files that no test loads at all.
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/components/ui/**", // shadcn, not our code
        "src/api/generated/**",
        "src/testing/**",
        "src/extension/testing/**",
        "src/main.tsx",
        // The extension's entries only wire Chrome and YouTube together, like main.tsx.
        "src/extension/{background,content,options}.{ts,tsx}",
        "src/extension/overlay-app.tsx",
        "src/**/*.d.ts",
      ],
      // json-summary: the totals that coverage-history.yml saves to the history, per file, so
      // scripts/coverage/ can count the app and the extension apart.
      reporter: ["text-summary", "html", "json-summary"],
      // CI fails when the coverage falls below these numbers. They are the whole percent below the
      // coverage CI measured in week 51/2026 (same as the backend's in its package.json): no target
      // to write tests for, only a guard against losing tests. Raise them when the coverage has grown.
      thresholds: { lines: 95, branches: 88, functions: 96 },
    },
  },
})