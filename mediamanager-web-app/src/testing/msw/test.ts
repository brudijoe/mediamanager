import { delay, http } from "msw";
import { setupWorker } from "msw/browser";
import { test as baseTest } from "vitest";

/**
 * Use this `test` instead of Vitest's in tests that talk to the backend.
 * It intercepts the app's requests in the browser, so the real hooks and API
 * functions run against a fake backend. Each test adds the responses it needs
 * with `worker.use(...)`. The worker script is served by the `msw()` plugin in
 * vite.config.ts.
 */
export const test = baseTest
    // Started once per test file: MSW refuses a second start().
    // Never stopped: every test file gets its own page anyway, and stop() hangs
    // while a request still waits, e.g. on `delay("infinite")` in a loading test.
    // Vitest requires the `{}` pattern for a fixture that needs no other fixture.
    // oxlint-disable-next-line no-empty-pattern
    .extend("worker", { scope: "file", auto: true }, async ({}) => {
        const worker = setupWorker();
        await worker.start({
            quiet: true,
            // A request without a handler is a mistake in the test; fail instead
            // of sending it to a backend that does not exist.
            onUnhandledFrame: "error",
        });
        return worker;
    })
    // Every test starts without the responses an earlier test added, so a missing handler
    // still fails it.
    .extend("resetHandlers", { auto: true }, async ({ worker }, { onCleanup }) => {
        worker.resetHandlers();
        onCleanup(() => {
            worker.resetHandlers();
            // A request of a page that was still loading can arrive after the test ended (e.g. the
            // videos an artist card counts). It belongs to nobody any more, so it waits forever
            // instead of failing as unhandled. The next test removes this again.
            worker.use(
                http.all("/api/*", () => delay("infinite")),
                http.all("/health", () => delay("infinite")),
            );
        });
    });
