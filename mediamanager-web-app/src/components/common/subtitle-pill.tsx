import { useEffect, useState } from "react";
import { Captions, CircleAlert, CircleCheck, CircleDashed, CircleX, LoaderCircle, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "cn";

type SubtitlePillProps = {
    englishSubtitles: boolean | null;
    subtitleCheckFailed: boolean;
    isRefreshing: boolean;
    /** Point in time (ms) from which the backend allows the next refresh. */
    refreshAvailableAt: number;
    onRefresh: () => void;
    className?: string;
};

type SubtitleStatus = {
    label: string;
    icon: LucideIcon;
    className: string;
};

function getSubtitleStatus(englishSubtitles: boolean | null, subtitleCheckFailed: boolean): SubtitleStatus {
    if (englishSubtitles === true) {
        return { label: "English subtitles available", icon: CircleCheck, className: "text-success" };
    }
    if (englishSubtitles === false) {
        return { label: "No English subtitles found", icon: CircleX, className: "text-destructive" };
    }
    if (subtitleCheckFailed) {
        return { label: "Subtitle check unavailable", icon: CircleAlert, className: "text-warning" };
    }
    return { label: "Subtitle status not checked yet", icon: CircleDashed, className: "text-muted-foreground" };
}

function formatTime(seconds: number) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

// Counts down the server-side refresh cooldown. The parent remounts the pill (via `key`)
// when the backend sends a new value, so `now` always starts fresh.
function useCooldownSeconds(refreshAvailableAt: number) {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        if (refreshAvailableAt <= now) return;

        const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(intervalId);
    }, [refreshAvailableAt, now]);

    return Math.max(0, Math.ceil((refreshAvailableAt - now) / 1000));
}

/** Shows the subtitle status and, while subtitles are missing, lets the user check again. */
export function SubtitlePill({
    englishSubtitles,
    subtitleCheckFailed,
    isRefreshing,
    refreshAvailableAt,
    onRefresh,
    className,
}: SubtitlePillProps) {
    const remainingSeconds = useCooldownSeconds(refreshAvailableAt);
    const status = getSubtitleStatus(englishSubtitles, subtitleCheckFailed);
    const StatusIcon = status.icon;

    // Subtitles are there, so there is nothing to refresh: show a plain, non-clickable pill.
    if (englishSubtitles === true) {
        return (
            <span
                role="img"
                aria-label={status.label}
                title={status.label}
                className={cn(
                    // Looks like the `size="sm"` button below (28px high, 14px icons), but is not clickable.
                    "inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-muted-foreground [&_svg:not([class*='size-'])]:size-3.5",
                    className,
                )}
            >
                <Captions aria-hidden="true" />
                <StatusIcon aria-hidden="true" className={status.className} />
            </span>
        );
    }

    let label = `${status.label}. Refresh subtitles`;
    let title = `${status.label}. Refresh subtitles and video metadata`;
    // No `size-*` on the icons: the button size (or the thumbnail controls) decides it.
    let icon = <StatusIcon aria-hidden="true" className={status.className} />;
    let countdown: string | null = null;

    if (isRefreshing) {
        label = "Checking subtitles";
        title = "Checking subtitles";
        icon = <LoaderCircle aria-hidden="true" className="animate-spin" />;
    } else if (remainingSeconds > 0) {
        countdown = formatTime(remainingSeconds);
        label = `${label}, available in ${countdown}`;
        title = `${title}, available in ${countdown}`;
    }

    return (
        <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn("tabular-nums text-muted-foreground", className)}
            aria-label={label}
            title={title}
            disabled={isRefreshing || remainingSeconds > 0}
            onClick={onRefresh}
        >
            <Captions aria-hidden="true" />
            {icon}
            {countdown && <span>{countdown}</span>}
        </Button>
    );
}
