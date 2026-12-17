import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { playwright } from "@vitest/browser-playwright"
import { msw } from "msw/vite"
import { defineConfig } from "vitest/config"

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
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
      // Health check endpoint
      "/health": {
        target: "http://localhost:3000",
        changeOrigin: true,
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
    setupFiles: ["./src/testing/setup.ts"],
    clearMocks: true,
    // Only collected with `npm run test:coverage`. No minimum on purpose:
    // the report shows gaps, a threshold would only invite tests for the number.
    coverage: {
      provider: "v8",
      // Listing `include` also reports files that no test loads at all.
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/components/ui/**", // shadcn, not our code
        "src/api/generated/**",
        "src/testing/**",
        "src/main.tsx",
        "src/**/*.d.ts",
      ],
      // json-summary: the totals that `npm run coverage` saves to the history.
      reporter: ["text-summary", "html", "json-summary"],
    },
  },
})