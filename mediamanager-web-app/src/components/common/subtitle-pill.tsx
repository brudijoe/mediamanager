import { Captions, CircleAlert, CircleCheck, CircleDashed, CircleMinus, CircleX, LoaderCircle, type LucideIcon } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { useCooldownSeconds } from "@/hooks/useCooldownSeconds";
import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";
import { cn } from "cn";

type SubtitlePillProps = {
    englishSubtitles: boolean | null;
    subtitleCheckFailed: boolean;
    /** False for videos that are not Korean: their status is neutral, a check stays possible. */
    subtitlesNeeded: boolean;
    isRefreshing: boolean;
    /** Point in time (ms) from which the backend allows the next refresh. */
    refreshAvailableAt: number;
    onRefresh: () => void;
    /** Part of an info line: without the frame, and it does not make the line higher. */
    inLine?: boolean;
    className?: string;
};

// -mx/-my: the click area reaches over the edges of the line, while the icons start where its text would.
const inLineClassName = "-mx-1.5 -my-1 px-1.5";

type SubtitleStatus = {
    label: string;
    icon: LucideIcon;
    className: string;
};

function getSubtitleStatus(
    englishSubtitles: boolean | null,
    subtitleCheckFailed: boolean,
    subtitlesNeeded: boolean,
): SubtitleStatus {
    if (englishSubtitles === true) {
        return { label: "English subtitles available", icon: CircleCheck, className: "text-success" };
    }
    // Missing subtitles are no problem here, so no red or amber.
    if (!subtitlesNeeded) {
        return { label: "No subtitles needed", icon: CircleMinus, className: "text-muted-foreground" };
    }
    if (englishSubtitles === false) {
        return { label: "No English subtitles found", icon: CircleX, className: "text-destructive" };
    }
    if (subtitleCheckFailed) {
        return { label: "Subtitle check unavailable", icon: CircleAlert, className: "text-warning" };
    }
    return { label: "Subtitle status not checked yet", icon: CircleDashed, className: "text-muted-foreground" };
}

/** Shows the subtitle status and, while subtitles are missing, lets the user check again. */
export function SubtitlePill({
    englishSubtitles,
    subtitleCheckFailed,
    subtitlesNeeded,
    isRefreshing,
    refreshAvailableAt,
    onRefresh,
    inLine = false,
    className,
}: SubtitlePillProps) {
    const remainingSeconds = useCooldownSeconds(refreshAvailableAt);
    const status = getSubtitleStatus(englishSubtitles, subtitleCheckFailed, subtitlesNeeded);
    const StatusIcon = status.icon;
    const variant = inLine ? "ghost" : "outline";

    // Subtitles are there, so there is nothing to refresh: show a plain, non-clickable pill.
    if (englishSubtitles === true) {
        return (
            <span
                role="img"
                aria-label={status.label}
                title={status.label}
                // Looks like the refresh button below, but is not clickable.
                className={cn(
                    buttonVariants({ variant, size: "sm" }),
                    "text-muted-foreground",
                    // Without a frame, a background under the mouse would promise a click.
                    inLine && cn(inLineClassName, "hover:bg-transparent hover:text-muted-foreground dark:hover:bg-transparent"),
                    className,
                )}
            >
                <Captions aria-hidden="true" />
                <StatusIcon aria-hidden="true" data-testid="subtitle-status-icon" className={status.className} />
            </span>
        );
    }

    // YouTube may send a translated title, so a Korean video can look foreign.
    let label = `${status.label}. Refresh subtitles`;
    let title = `${status.label}. Refresh subtitles and video metadata`;
    if (!subtitlesNeeded) {
        label = `${status.label}. Check subtitles anyway`;
        title = `${status.label}. Check subtitles anyway and refresh video metadata`;
    }
    // No `size-*` on the icons: the button size (or the thumbnail controls) decides it.
    let icon = <StatusIcon aria-hidden="true" data-testid="subtitle-status-icon" className={status.className} />;
    let countdown: string | null = null;

    if (isRefreshing) {
        label = "Checking subtitles";
        title = "Checking subtitles";
        icon = <LoaderCircle aria-hidden="true" className="animate-spin" />;
    } else if (remainingSeconds > 0) {
        countdown = formatYouTubeTimestamp(remainingSeconds);
        label = `${label}, available in ${countdown}`;
        title = `${title}, available in ${countdown}`;
    }

    return (
        <Button
            type="button"
            variant={variant}
            size="sm"
            className={cn("tabular-nums text-muted-foreground", inLine && inLineClassName, className)}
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
