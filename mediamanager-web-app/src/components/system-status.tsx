
import {
    Activity,
    CheckCircle2,
    CircleAlert,
    Database,
    LoaderCircle,
    Server,
    ShieldCheck,
    WifiOff,
} from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { useHealth } from "@/hooks/useHealth"
import { cn } from "cn"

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
    if (isChecking) return <LoaderCircle className="size-5 animate-spin" />
    if (isOperational) return <ShieldCheck className="size-5" />
    return <CircleAlert className="size-5" />
}

function getApiStatus(health: ReturnType<typeof useHealth>, isChecking: boolean) {
    if (health.isError) {
        return (
            <>
                <WifiOff className="size-3.5 text-destructive" />
                Unavailable
            </>
        )
    }

    if (health.checks?.api === "ok") {
        return (
            <>
                <CheckCircle2 className="size-3.5 text-success" />
                Online
            </>
        )
    }

    if (isChecking) return "Checking..."

    return (
        <>
            <CircleAlert className="size-3.5 text-destructive" />
            Unknown
        </>
    )
}

function getDatabaseStatus(health: ReturnType<typeof useHealth>, isChecking: boolean) {
    if (health.checks?.database === "ok" && !health.isError) {
        return (
            <>
                <CheckCircle2 className="size-3.5 text-success" />
                Online
            </>
        )
    }

    if (health.checks?.database === "error") {
        return (
            <>
                <CircleAlert className="size-3.5 text-destructive" />
                Offline
            </>
        )
    }

    if (isChecking) return "Checking..."

    return (
        <>
            <WifiOff className="size-3.5 text-destructive" />
            Unknown
        </>
    )
}

function isHealthChecking(health: ReturnType<typeof useHealth>) {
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

/** Dot button that opens the status dialog (desktop header). */
export function SystemStatus() {
    const [open, setOpen] = useState(false)

    return (
        <>
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8 rounded-full"
                onClick={() => setOpen(true)}
                aria-label="Open system status"
                title="System status"
            >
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
                    <DialogTitle className="flex items-center gap-2">
                        <Activity className="size-5" />
                        System status
                    </DialogTitle>
                    <DialogDescription>
                        Live overview of your application and database connection.
                    </DialogDescription>
                </DialogHeader>

                <div
                    role="status"
                    aria-live="polite"
                    className="overflow-hidden rounded-xl border bg-card"
                >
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
                            <p className="pt-1 text-xs text-muted-foreground">
                                Click refresh to check the system status again.
                            </p>
                        </div>

                        <Button
                            variant="outline"
                            type="button"
                            onClick={() => void health.refetch()}
                            disabled={health.isFetching}
                            aria-label="Refresh system status"
                            title="Refresh status"
                        >
                            <Activity
                                className={cn("size-4", health.isFetching && "animate-pulse")}
                            />
                        </Button>
                    </div>


                    <div className="grid grid-cols-1 gap-px border-t bg-border sm:grid-cols-2">
                        <div className="flex items-center gap-2 bg-card px-4 py-3">
                            <Server
                                className="size-4 text-muted-foreground"
                                aria-hidden="true"
                            />
                            <div className="min-w-0">
                                <p className="text-xs text-muted-foreground">Backend API</p>
                                <p className="flex items-center gap-1.5 text-sm font-medium">
                                    {getApiStatus(health, isChecking)}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 bg-card px-4 py-3">
                            <Database
                                className="size-4 text-muted-foreground"
                                aria-hidden="true"
                            />
                            <div className="min-w-0">
                                <p className="text-xs text-muted-foreground">Database</p>
                                <p className="flex items-center gap-1.5 text-sm font-medium">
                                    {getDatabaseStatus(health, isChecking)}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}
