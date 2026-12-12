import {
    CircleAlert,
    CircleCheck,
    CircleHelp,
    Database,
    LoaderCircle,
    RefreshCw,
    Server,
    ShieldCheck,
    type LucideIcon,
} from "lucide-react"
import { useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { useHealth } from "@/hooks/useHealth"
import { cn } from "cn"

type Health = ReturnType<typeof useHealth>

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

function getStatusTitle(isChecking: boolean, isOperational: boolean, isError: boolean) {
    if (isChecking) return "Checking systems"
    if (isOperational) return "All systems operational"
    if (isError) return "Connection unavailable"
    return "System partially unavailable"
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

function ServiceRow({
    icon: Icon,
    name,
    state,
}: {
    icon: LucideIcon
    name: string
    state: ServiceState
}) {
    return (
        <li className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                {name}
            </span>
            <ServiceBadge state={state} />
        </li>
    )
}

function isHealthChecking(health: Health) {
    return health.isPending || (health.isFetching && !health.data)
}

/** The traffic-light dot. Also used inside the mobile header menu. */
export function SystemStatusDot() {
    const health = useHealth()
    const isOperational = health.isOperational
    const indicatorColor = getIndicatorColor(
        isHealthChecking(health),
        isOperational,
        health.isError,
    )

    return (
        <span className="relative flex size-3">
            <span
                data-testid="system-status-dot"
                className={cn("relative inline-flex size-3 rounded-full", indicatorColor)}
            />
            {isOperational && (
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-40" />
            )}
        </span>
    )
}

/** "System status" button with the dot that opens the status dialog (desktop header). */
export function SystemStatus() {
    const [open, setOpen] = useState(false)

    return (
        <>
            <Button
                type="button"
                variant="ghost"
                className="text-muted-foreground"
                onClick={() => setOpen(true)}
            >
                System status
                <SystemStatusDot />
            </Button>
            <SystemStatusDialog open={open} onOpenChange={setOpen} />
        </>
    )
}

// Controlled, so the dialog can be opened from different triggers (button or menu item).
export function SystemStatusDialog({
    open,
    onOpenChange,
}: {
    open: boolean
    onOpenChange: (open: boolean) => void
}) {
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
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>System status</DialogTitle>
                </DialogHeader>

                <div role="status" aria-live="polite" className="rounded-xl border">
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
                        <ServiceRow
                            icon={Server}
                            name="Backend API"
                            state={getApiState(health, isChecking)}
                        />
                        <ServiceRow
                            icon={Database}
                            name="Database"
                            state={getDatabaseState(health, isChecking)}
                        />
                    </ul>
                </div>
            </DialogContent>
        </Dialog>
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
