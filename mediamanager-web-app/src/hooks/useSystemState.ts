import { useHealth } from "@/hooks/useHealth"
import { getBackupAge, type BackupAge } from "@/lib/backup-age"

export type Health = ReturnType<typeof useHealth>

/**
 * One traffic light for the header's dot, the status card and the System page: the backend and
 * the database first, then the age of the last backup (ADR 0030), so an overdue backup shows on
 * every page instead of only on the System page.
 */
export type SystemState =
    | "checking"
    | "offline"
    | "degraded"
    | "backupOverdue"
    | "backupLongOverdue"
    | "operational"

/** True until the first health check has answered. */
export function isHealthChecking(health: Health) {
    return health.isPending || (health.isFetching && !health.data)
}

/**
 * The age of the last backup, measured at the time of the health check, so the dot and the
 * status card agree.
 */
export function getHealthBackupAge(health: Health): BackupAge {
    if (!health.data) {
        return "none"
    }
    return getBackupAge(health.data.lastBackupAt, new Date(health.data.timestamp))
}

export function getSystemState(health: Health): SystemState {
    if (isHealthChecking(health)) return "checking"
    if (health.isError) return "offline"
    if (!health.isOperational) return "degraded"
    // Only the Pi is backed up. A copy of its database in development carries an old report, which is not overdue here.
    if (health.isDevelopment) return "operational"
    // Before the first backup report nothing is overdue.
    const backupAge = getHealthBackupAge(health)
    if (backupAge === "longOverdue") return "backupLongOverdue"
    if (backupAge === "overdue") return "backupOverdue"
    return "operational"
}

export const systemStateTitles: Record<SystemState, string> = {
    checking: "Checking systems",
    offline: "Connection unavailable",
    degraded: "System partially unavailable",
    backupOverdue: "Backup overdue",
    backupLongOverdue: "Backup overdue",
    operational: "All systems operational",
}

/** "All systems operational", "Backup overdue", …: the info line of the Status card on the System page. */
export function useSystemStatusTitle(): string {
    return systemStateTitles[getSystemState(useHealth())]
}
