import {
    CircleAlert,
    CircleCheck,
    CircleHelp,
    Database,
    GitCommitHorizontal,
    LoaderCircle,
    RefreshCw,
    Server,
    ShieldCheck,
    type LucideIcon,
} from "lucide-react"
import { useState, type ReactNode } from "react"

import { GITHUB_URL } from "@/components/layout/header-links"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useHealth } from "@/hooks/useHealth"
import { getStatusTitle, isHealthChecking, type Health } from "@/hooks/useSystemStatusTitle"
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

// Traffic light: green = all online, amber = API reachable but a system is down, red = no connection.
function getIndicatorColor(isChecking: boolean, isOperational: boolean, isError: boolean) {
    if (isChecking) return "bg-muted-foreground"
    if (isOperational) return "bg-success"
    if (isError) return "bg-destructive"
    return "bg-warning"
}

function getStatusDescription(
    isChecking: boolean,
    isOperational: boolean,
    isError: boolean,
) {
    if (isChecking) return "Please wait while we verify the connection."
    if (isOperational) return "The backend API and database are online."
    if (isError) return "Unable to retrieve the system status. Check your backend connection."
    return "One or more systems are unavailable. Please try again."
}

function getSummaryColor(isChecking: boolean, isOperational: boolean, isError: boolean) {
    if (isChecking) return "text-muted-foreground"
    if (isOperational) return "text-success"
    if (isError) return "text-destructive"
    return "text-warning"
}

function getSummaryIcon(isChecking: boolean, isOperational: boolean) {
    if (isChecking) return <LoaderCircle className="size-6 animate-spin" />
    if (isOperational) return <ShieldCheck className="size-6" />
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

function StatusRow({
    icon: Icon,
    name,
    children,
}: {
    icon: LucideIcon
    name: string
    children: ReactNode
}) {
    return (
        <li className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                {name}
            </span>
            {children}
        </li>
    )
}

/** The commit the backend image was built from, linked to GitHub, so it is clear whether the Pi runs the latest code. */
function CommitValue({ commit }: { commit: string | null | undefined }) {
    if (commit === undefined) {
        return <span className="text-sm text-muted-foreground">Unknown</span>
    }
    if (commit === null) {
        // Only images from docker-images.yml know their commit.
        return <span className="text-sm text-muted-foreground">Development</span>
    }
    return (
        <a
            href={`${GITHUB_URL}/commit/${commit}`}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-sm underline-offset-4 hover:underline"
        >
            {commit.slice(0, 7)}
        </a>
    )
}

/** The traffic-light dot next to "System" in the header and the mobile menu. */
export function SystemStatusDot() {
    const health = useHealth()
    const indicatorColor = getIndicatorColor(
        isHealthChecking(health),
        health.isOperational,
        health.isError,
    )

    return (
        <span
            data-testid="system-status-dot"
            className={cn("flex size-3 shrink-0 rounded-full", indicatorColor)}
        />
    )
}

/** The status of the backend and the database, and which commit runs, on the System status page. */
export function SystemStatusCard() {
    const health = useHealth()
    const isChecking = isHealthChecking(health)
    const isOperational = health.isOperational
    const manualRefresh = useManualRefresh(health.refetch)

    const statusTitle = getStatusTitle(isChecking, isOperational, health.isError)
    const statusDescription = getStatusDescription(
        isChecking,
        isOperational,
        health.isError,
    )

    return (
        <Card role="status" aria-live="polite" className="gap-0 py-0">
            <div className="flex items-start gap-3 p-4">
                <div
                    className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted",
                        getSummaryColor(isChecking, isOperational, health.isError),
                    )}
                >
                    {getSummaryIcon(isChecking, isOperational)}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm font-semibold">{statusTitle}</p>
                    <p className="text-sm text-muted-foreground">
                        {statusDescription}
                    </p>
                </div>

                <RefreshButton
                    isRefreshing={health.isFetching || manualRefresh.isRefreshing}
                    onRefresh={() => void manualRefresh.refresh()}
                />
            </div>

            <ul className="divide-y border-t">
                <StatusRow icon={Server} name="Backend API">
                    <ServiceBadge state={getApiState(health, isChecking)} />
                </StatusRow>
                <StatusRow icon={Database} name="Database">
                    <ServiceBadge state={getDatabaseState(health, isChecking)} />
                </StatusRow>
                <StatusRow icon={GitCommitHorizontal} name="Version">
                    <CommitValue commit={health.commit} />
                </StatusRow>
            </ul>
        </Card>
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
