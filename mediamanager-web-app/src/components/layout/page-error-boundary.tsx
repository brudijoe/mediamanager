import type { ReactNode } from "react";
import { QueryErrorResetBoundary } from "@tanstack/react-query";
import { ErrorBoundary } from "react-error-boundary";
import { useLocation } from "react-router";
import { QueryError } from "@/components/common/query-error";
import { useHealth } from "@/hooks/useHealth";

/**
 * Catches every page that fails to load, so pages do not need their own
 * error handling. Queries throw here when they have no data to show
 * (see shouldThrowQueryError in lib/query-client.ts).
 */
export function PageErrorBoundary({ children }: { children: ReactNode }) {
    const { pathname } = useLocation();
    const { isOperational } = useHealth();

    return (
        // Lets "Try again" really run the failed queries again instead of
        // throwing the cached error right away.
        <QueryErrorResetBoundary>
            {({ reset }) => (
                <ErrorBoundary
                    onReset={reset}
                    // Try again on its own when the user opens another page or
                    // when the backend and database are back online.
                    resetKeys={[pathname, isOperational]}
                    fallbackRender={({ error, resetErrorBoundary }) => (
                        <QueryError
                            title="This page could not be loaded."
                            error={error}
                            onRetry={resetErrorBoundary}
                        />
                    )}
                >
                    {children}
                </ErrorBoundary>
            )}
        </QueryErrorResetBoundary>
    );
}
