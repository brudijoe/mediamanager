import { useQuery, type Query } from "@tanstack/react-query"
import { rootApi, unwrap } from "@/api/client"
import type { components } from "@/api/generated/openapi"
import { queryKeys } from "@/hooks/query-keys"

export type HealthResponse = components["schemas"]["Health"]

async function fetchHealth(): Promise<HealthResponse> {
    const result = await rootApi.GET("/health")
    // 503 is still a report: the API answers, but the database is down.
    if (result.response.status === 503 && result.error) {
        return result.error
    }
    return unwrap(result, "Health check failed")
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
        // Only the Docker image on the Pi knows its commit. False while loading or offline.
        isDevelopment: query.data?.commit === null,
        refetch: query.refetch,
    }
}
