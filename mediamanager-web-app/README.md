# Mediamanager web app

The React and Vite frontend is started from the repository root with
`npm run dev`, or directly in this folder with `npm run dev`. The Vite server
proxies `/links` and `/health` to the backend on port `3000`.

Build the production frontend with `npm run build`. Run its tests with
`npm run test:run`; Vitest uses headless Chromium.

`npm run test:coverage` runs the tests once with coverage and writes an HTML
report to `coverage/index.html`. There is no minimum percentage on purpose:
use the report to find untested code, not to reach a number.
