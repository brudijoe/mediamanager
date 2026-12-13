import type { ReactElement, ReactNode } from "react";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/** A QueryClient for one test. No retries: a failed request shows its error right away. */
export function createTestQueryClient() {
    return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

/**
 * Renders a component with its own QueryClient, so no data leaks between tests.
 * Use it together with the MSW `test` from `@/testing/msw/test`. Pass a
 * `queryClient` to fill its cache first, e.g. with data loaded a minute ago.
 */
export function renderWithQueryClient(ui: ReactElement, queryClient = createTestQueryClient()) {
    const user = userEvent.setup();
    // As a wrapper, the provider stays when the test calls rerender().
    const result = render(ui, {
        wrapper: ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        ),
    });

    return { ...result, user, queryClient };
}
