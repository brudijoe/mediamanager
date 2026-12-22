import { useHealth } from "@/hooks/useHealth"

export type Health = ReturnType<typeof useHealth>

/** True until the first health check has answered. */
export function isHealthChecking(health: Health) {
    return health.isPending || (health.isFetching && !health.data)
}

export function getStatusTitle(isChecking: boolean, isOperational: boolean, isError: boolean) {
    if (isChecking) return "Checking systems"
    if (isOperational) return "All systems operational"
    if (isError) return "Connection unavailable"
    return "System partially unavailable"
}

/** "All systems operational", …: the info line of the Status card on the System page. */
export function useSystemStatusTitle(): string {
    const health = useHealth()
    return getStatusTitle(isHealthChecking(health), health.isOperational, health.isError)
}
