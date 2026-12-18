import { useEffect, useState } from "react";
import { Captions, CircleAlert, CircleCheck, CircleDashed, CircleMinus, CircleX, LoaderCircle, RefreshCw, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CopyStateIcon } from "@/components/common/copy-link-button";
import { useCopyToClipboard, type CopyState } from "@/hooks/useCopyToClipboard";
import { cn } from "cn";

type SubtitleMenuProps = {
    url: string;
    englishSubtitles: boolean | null;
    subtitleCheckFailed: boolean;
    /** False for videos that are not Korean: their status is neutral, a check stays possible. */
    subtitlesNeeded: boolean;
    isRefreshing: boolean;
    /** Point in time (ms) from which the backend allows the next refresh. */
    refreshAvailableAt: number;
    onRefresh: () => void;
    className?: string;
};

type SubtitleStatus = {
    label: string;
    icon: LucideIcon;
    textClassName: string;
    barClassName: string;
};

function getSubtitleStatus(
    englishSubtitles: boolean | null,
    subtitleCheckFailed: boolean,
    subtitlesNeeded: boolean,
): SubtitleStatus {
    if (englishSubtitles === true) {
        return {
            label: "English subtitles available",
            icon: CircleCheck,
            textClassName: "text-success",
            barClassName: "bg-success",
        };
    }
    // Missing subtitles are no problem here, so no red or amber.
    if (!subtitlesNeeded) {
        return {
            label: "No subtitles needed",
            icon: CircleMinus,
            textClassName: "text-muted-foreground",
            barClassName: "bg-muted-foreground",
        };
    }
    if (englishSubtitles === false) {
        return {
            label: "No English subtitles found",
            icon: CircleX,
            textClassName: "text-destructive",
            barClassName: "bg-destructive",
        };
    }
    if (subtitleCheckFailed) {
        return {
            label: "Subtitle check unavailable",
            icon: CircleAlert,
            textClassName: "text-warning",
            barClassName: "bg-warning",
        };
    }
    return {
        label: "Subtitle status not checked yet",
        icon: CircleDashed,
        textClassName: "text-muted-foreground",
        barClassName: "bg-muted-foreground",
    };
}

function formatTime(seconds: number) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

// Counts down the server-side refresh cooldown. The parent remounts the menu (via `key`)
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

function getRefreshLabel(isRefreshing: boolean, remainingSeconds: number, subtitlesNeeded: boolean) {
    if (isRefreshing) return "Checking subtitles…";
    if (remainingSeconds > 0) return `Check again in ${formatTime(remainingSeconds)}`;
    // YouTube may send a translated title, so a Korean video can look foreign.
    if (!subtitlesNeeded) return "Check subtitles anyway";
    return "Check subtitles again";
}

function getCopyLabel(state: CopyState) {
    if (state === "copied") return "Link copied";
    if (state === "failed") return "Could not copy link";
    return "Copy link";
}

/**
 * One small button for the subtitle status and the link, so the controls on a video card fit
 * into one row on phones. The colored bar under the captions icon shows the status at a glance,
 * like the red bar under YouTube's active CC button; the menu explains it and holds the actions.
 */
export function SubtitleMenu({
    url,
    englishSubtitles,
    subtitleCheckFailed,
    subtitlesNeeded,
    isRefreshing,
    refreshAvailableAt,
    onRefresh,
    className,
}: SubtitleMenuProps) {
    const remainingSeconds = useCooldownSeconds(refreshAvailableAt);
    const { state: copyState, copy } = useCopyToClipboard();
    const status = getSubtitleStatus(englishSubtitles, subtitleCheckFailed, subtitlesNeeded);
    const StatusIcon = status.icon;
    // Available subtitles cannot get any better, so there is nothing to check again.
    const canCheckAgain = englishSubtitles !== true;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        className={cn("relative text-muted-foreground", className)}
                        aria-label={status.label}
                        title={status.label}
                    >
                        {isRefreshing
                            ? <LoaderCircle aria-hidden="true" className="animate-spin" />
                            : <Captions aria-hidden="true" />}
                        <span
                            aria-hidden="true"
                            data-testid="subtitle-status-bar"
                            className={cn("absolute inset-x-1/4 bottom-1 h-0.5 rounded-full", status.barClassName)}
                        />
                    </Button>
                }
            />
            <DropdownMenuContent align="end" className="w-auto">
                <DropdownMenuGroup>
                    <DropdownMenuLabel className="flex items-center gap-1.5">
                        <StatusIcon aria-hidden="true" className={cn("size-4", status.textClassName)} />
                        {status.label}
                    </DropdownMenuLabel>
                    {canCheckAgain && (
                        <DropdownMenuItem
                            disabled={isRefreshing || remainingSeconds > 0}
                            className="tabular-nums"
                            onClick={onRefresh}
                        >
                            <RefreshCw aria-hidden="true" />
                            {getRefreshLabel(isRefreshing, remainingSeconds, subtitlesNeeded)}
                        </DropdownMenuItem>
                    )}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                {/* Stays open, so the user sees whether copying worked. */}
                <DropdownMenuItem closeOnClick={false} onClick={() => copy(url)}>
                    <CopyStateIcon state={copyState} />
                    {getCopyLabel(copyState)}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
