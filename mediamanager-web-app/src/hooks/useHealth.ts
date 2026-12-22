import { useQuery, type Query } from "@tanstack/react-query"
import { queryKeys } from "@/hooks/query-keys"

export type HealthResponse = {
    status: "operational" | "degraded"
    checks: {
        api: "ok"
        database: "ok" | "error"
    }
    timestamp: string
    /** The commit the running backend image was built from; null in development. */
    commit: string | null
    /** When the newest backup reached the PC (ADR 0030); null before the first one. */
    lastBackupAt: string | null
}

async function fetchHealth(): Promise<HealthResponse> {
    const response = await fetch("/health", {
        headers: { Accept: "application/json" },
    })

    if (response.status === 503) {
        return (await response.json()) as HealthResponse
    }

    if (!response.ok) {
        throw new Error(`Health check failed: HTTP ${response.status}`)
    }

    return (await response.json()) as HealthResponse
}

// How often to ask again while something is offline.
export const HEALTH_POLL_INTERVAL_MS = 10_000

function isHealthy(data: HealthResponse | undefined): boolean {
    return (
        data?.status === "operational" &&
        data.checks.api === "ok" &&
        data.checks.database === "ok"
    )
}

// Poll only while the system is down, so the app notices when it is back.
// When everything is online there is no reason to keep asking.
export function getHealthPollInterval(query: Query<HealthResponse, Error>): number | false {
    if (query.state.status === "error") {
        return HEALTH_POLL_INTERVAL_MS
    }
    if (isHealthy(query.state.data)) {
        return false
    }
    return HEALTH_POLL_INTERVAL_MS
}

export function useHealth(enabled = true) {
    const query = useQuery({
        queryKey: queryKeys.health,
        queryFn: fetchHealth,
        enabled,
        staleTime: Infinity,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        refetchInterval: getHealthPollInterval,
        // The header shows the status itself; it sits outside the page error boundary.
        throwOnError: false,
    })

    const isOperational = !query.isError && isHealthy(query.data)

    return {
        data: query.data,
        isPending: query.isPending,
        isFetching: query.isFetching,
        isError: query.isError,
        isOperational,
        checks: query.data?.checks,
        commit: query.data?.commit,
        refetch: query.refetch,
    }
}
