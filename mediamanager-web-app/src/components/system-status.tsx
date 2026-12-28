import {
    CircleAlert,
    CircleCheck,
    CircleHelp,
    LoaderCircle,
    RefreshCw,
    ShieldCheck,
} from "lucide-react"
import { useState } from "react"

import { SystemCard, SystemFact, SystemFacts } from "@/components/common/system-card"
import { GITHUB_URL } from "@/components/layout/header-links"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useHealth } from "@/hooks/useHealth"
import { getHealthBackupAge, getSystemState, isHealthChecking, systemStateTitles, type Health, type SystemState } from "@/hooks/useSystemState"
import { backupAgeClassNames } from "@/lib/backup-age"
import { formatAge } from "@/lib/format-date"
import { cn } from "cn"

// A local health check answers in a few milliseconds. Without a minimum the
// spinner only flickers and the button looks like it does nothing.
const MIN_REFRESH_DURATION_MS = 1000

function wait(milliseconds: number) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

/** Runs the health check again, but shows the spinner for at least one second. */
function useManualRefresh(refetch: Health["refetch"]) {
    const [isRefreshing, setIsRefreshing] = useState(false)

    async function refresh() {
        setIsRefreshing(true)
        try {
            await Promise.all([refetch(), wait(MIN_REFRESH_DURATION_MS)])
        } finally {
            setIsRefreshing(false)
        }
    }

    return { isRefreshing, refresh }
}

// Traffic light: green = all online and backed up, amber = API reachable but a system is down or
// the backup is overdue, red = no connection or no backup for a week.
const indicatorColors: Record<SystemState, string> = {
    checking: "bg-muted-foreground",
    offline: "bg-destructive",
    degraded: "bg-warning",
    backupOverdue: "bg-warning",
    backupLongOverdue: "bg-destructive",
    operational: "bg-success",
}

// The circle has the icon's color at 15 %, like the icons of the section cards.
const summaryColors: Record<SystemState, string> = {
    checking: "bg-muted text-muted-foreground",
    offline: "bg-destructive/15 text-destructive",
    degraded: "bg-warning/15 text-warning",
    backupOverdue: "bg-warning/15 text-warning",
    backupLongOverdue: "bg-destructive/15 text-destructive",
    operational: "bg-success/15 text-success",
}

const statusDescriptions: Record<SystemState, string> = {
    checking: "Please wait while we verify the connection.",
    offline: "Unable to retrieve the system status. Check your backend connection.",
    degraded: "One or more systems are unavailable. Please try again.",
    backupOverdue: "The backend API and database are online, but the last backup is more than 2 days old. Check the backup task on the PC.",
    backupLongOverdue: "The backend API and database are online, but there was no backup for more than a week. Check the backup task on the PC.",
    operational: "The backend API and database are online.",
}

function SummaryIcon({ state }: { state: SystemState }) {
    if (state === "checking") return <LoaderCircle className="size-6 animate-spin" />
    if (state === "operational") return <ShieldCheck className="size-6" />
    return <CircleAlert className="size-6" />
}

// "unknown" = the backend could not be asked, so this system cannot be checked (amber, not red).
type ServiceState = "online" | "offline" | "checking" | "unknown"

function getApiState(health: Health, isChecking: boolean): ServiceState {
    if (health.isError) return "offline"
    if (health.checks?.api === "ok") return "online"
    if (isChecking) return "checking"
    return "unknown"
}

function getDatabaseState(health: Health, isChecking: boolean): ServiceState {
    // Without a backend connection the database cannot be checked at all.
    if (health.isError) return "unknown"
    if (health.checks?.database === "ok") return "online"
    if (health.checks?.database === "error") return "offline"
    if (isChecking) return "checking"
    return "unknown"
}

function ServiceBadge({ state }: { state: ServiceState }) {
    if (state === "online") {
        return (
            <Badge variant="secondary" className="bg-success/10 text-success">
                <CircleCheck aria-hidden="true" />
                Online
            </Badge>
        )
    }

    if (state === "offline") {
        return (
            <Badge variant="destructive">
                <CircleAlert aria-hidden="true" />
                Offline
            </Badge>
        )
    }

    if (state === "checking") {
        return (
            <Badge variant="secondary">
                <LoaderCircle aria-hidden="true" className="animate-spin" />
                Checking
            </Badge>
        )
    }

    return (
        <Badge variant="secondary" className="bg-warning/10 text-warning">
            <CircleHelp aria-hidden="true" />
            Unknown
        </Badge>
    )
}

/** The commit the backend image was built from, linked to GitHub, so it is clear whether the Pi runs the latest code. */
function CommitValue({ commit }: { commit: string | null | undefined }) {
    if (commit === undefined) {
        return <span className="text-muted-foreground">Unknown</span>
    }
    if (commit === null) {
        // Only images from docker-images.yml know their commit.
        return <span className="text-muted-foreground">Development</span>
    }
    return (
        <a
            href={`${GITHUB_URL}/commit/${commit}`}
            target="_blank"
            rel="noreferrer"
            className="font-mono underline-offset-4 hover:underline"
        >
            {commit.slice(0, 7)}
        </a>
    )
}

/**
 * When the last backup reached the PC, in the traffic light's color. Nothing to say while the
 * backend cannot be asked, or "None yet" before the PC reported its first one.
 */
function BackupValue({ health }: { health: Health }) {
    if (!health.data || health.isError) {
        return <span className="text-muted-foreground">Unknown</span>
    }
    if (health.isDevelopment) {
        return <span className="text-muted-foreground">Only in production</span>
    }
    const age = getHealthBackupAge(health)
    let text = "None yet"
    if (health.data.lastBackupAt) {
        text = formatAge(new Date(health.data.lastBackupAt), new Date(health.data.timestamp))
    }
    return <span className={backupAgeClassNames[age]}>{text}</span>
}

/** The traffic-light dot next to "System" in the header and the mobile menu. */
export function SystemStatusDot() {
    const state = getSystemState(useHealth())

    return (
        <span
            data-testid="system-status-dot"
            className={cn("flex size-3 shrink-0 rounded-full", indicatorColors[state])}
        />
    )
}

/** The status of the backend and the database, the last backup and which commit runs, on the System status page. */
export function SystemStatusCard() {
    const health = useHealth()
    const isChecking = isHealthChecking(health)
    const state = getSystemState(health)
    const manualRefresh = useManualRefresh(health.refetch)

    return (
        <div role="status" aria-live="polite">
            <SystemCard>
                <div className="flex items-start gap-3 p-2">
                    <div
                        className={cn(
                            "flex size-12 shrink-0 items-center justify-center rounded-full",
                            summaryColors[state],
                        )}
                    >
                        <SummaryIcon state={state} />
                    </div>

                    <div className="min-w-0 flex-1">
                        <h2 className="text-xl font-semibold break-words">{systemStateTitles[state]}</h2>
                        <p className="text-muted-foreground">{statusDescriptions[state]}</p>
                    </div>

                    <RefreshButton
                        isRefreshing={health.isFetching || manualRefresh.isRefreshing}
                        onRefresh={() => void manualRefresh.refresh()}
                    />
                </div>

                <SystemFacts>
                    <SystemFact label="Backend API">
                        <ServiceBadge state={getApiState(health, isChecking)} />
                    </SystemFact>
                    <SystemFact label="Database">
                        <ServiceBadge state={getDatabaseState(health, isChecking)} />
                    </SystemFact>
                    <SystemFact label="Last backup">
                        <BackupValue health={health} />
                    </SystemFact>
                    <SystemFact label="Version">
                        <CommitValue commit={health.commit} />
                    </SystemFact>
                </SystemFacts>
            </SystemCard>
        </div>
    )
}

// Same look as the subtitle check: the icon turns into a spinner while the request runs.
function RefreshButton({
    isRefreshing,
    onRefresh,
}: {
    isRefreshing: boolean
    onRefresh: () => void
}) {
    return (
        <Button
            variant="outline"
            size="icon-sm"
            type="button"
            className="text-muted-foreground"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Refresh system status"
            title="Refresh status"
        >
            {isRefreshing
                ? <LoaderCircle aria-hidden="true" className="animate-spin" />
                : <RefreshCw aria-hidden="true" />}
        </Button>
    )
}
