import { useEffect, useState } from "react";
import { RefreshCw, RefreshCwOff } from "lucide-react";

import { Button } from "@/components/ui/button";

type RefreshButtonProps = {
    isRefreshing: boolean;
    refreshRemainingMs: number;
    onRefresh: () => void;
};

function formatTime(seconds: number) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

export function RefreshButton({ isRefreshing, refreshRemainingMs, onRefresh }: RefreshButtonProps) {
    const [clock, setClock] = useState(() => {
        const now = Date.now();
        return {
            now,
            cooldownUntil: refreshRemainingMs > 0 ? now + refreshRemainingMs : 0,
        };
    });

    const { now, cooldownUntil } = clock;
    const remainingSeconds = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));
    const timeLabel = formatTime(remainingSeconds);

    useEffect(() => {
        if (cooldownUntil <= now) return;

        const intervalId = window.setInterval(() => {
            setClock((current) => ({ ...current, now: Date.now() }));
        }, 1000);
        return () => window.clearInterval(intervalId);
    }, [cooldownUntil, now]);

    const buttonLabel = remainingSeconds > 0
        ? `Refresh subtitles. Available in ${timeLabel}`
        : "Refresh subtitles";
    const buttonTitle = remainingSeconds > 0
        ? `Refresh subtitles and video metadata. Available in ${timeLabel}`
        : "Refresh subtitles and video metadata";
    let icon = <RefreshCw className="size-4" />;
    let visibleLabel = "Refresh subtitles";
    if (isRefreshing) {
        icon = <RefreshCw className="size-4 animate-spin" />;
        visibleLabel = "Refreshing subtitles…";
    } else if (remainingSeconds > 0) {
        icon = <RefreshCwOff className="size-4" />;
        visibleLabel = `Refresh subtitles ${timeLabel}`;
    }

    return (
        <Button
            variant="ghost"
            size="sm"
            className="justify-start"
            aria-label={buttonLabel}
            title={buttonTitle}
            disabled={isRefreshing || remainingSeconds > 0}
            onClick={onRefresh}
        >
            {icon}
            {visibleLabel}
        </Button>
    );
}