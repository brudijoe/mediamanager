import { CircleAlert, RotateCw } from "lucide-react";
import { ApiError, isDatabaseUnavailable } from "@/api/api-error";
import { Button } from "@/components/ui/button";
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "@/components/ui/empty";

type QueryErrorProps = {
    /** What failed, e.g. "This page could not be loaded." */
    title: string;
    error: unknown;
    onRetry: () => void;
};

function getErrorHint(error: unknown): string {
    if (isDatabaseUnavailable(error)) {
        return "The database is offline. The page reloads on its own once it is back.";
    }
    if (error instanceof ApiError && error.status >= 500) {
        return "Something went wrong on the server. Try again in a moment.";
    }
    return "Check your connection and try again.";
}

/**
 * Shows "loading failed" with a retry button. Used by PageErrorBoundary,
 * so pages do not need their own error handling.
 * Looks like EmptyState, so an error does not shift the layout.
 */
export function QueryError({ title, error, onRetry }: QueryErrorProps) {
    return (
        <Empty className="border" role="alert">
            <EmptyHeader>
                <EmptyMedia variant="icon" className="text-destructive">
                    <CircleAlert aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{title}</EmptyTitle>
                <EmptyDescription>{getErrorHint(error)}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onRetry}
                >
                    <RotateCw aria-hidden="true" />
                    Try again
                </Button>
            </EmptyContent>
        </Empty>
    );
}
