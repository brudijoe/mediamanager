import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * Renders a component with its own QueryClient, so no data leaks between tests.
 * Use it together with `fakeApi`.
 */
export function renderWithQueryClient(ui: ReactElement) {
    // No retries: a failed request shows its error right away instead of after a delay.
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const user = userEvent.setup();

    render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);

    return { user, queryClient };
}
