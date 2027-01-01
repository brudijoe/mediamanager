import { CircleAlert, CircleCheck, CircleDashed, CircleMinus, CircleX, type LucideIcon } from "lucide-react";

type SubtitleStatus = {
    label: string;
    icon: LucideIcon;
    textClassName: string;
    /** The same color for the bar below the captions icon (SubtitleMenu). */
    barClassName: string;
};

/** How the subtitles of a video are shown, the same in the menu on a thumbnail and in the pill. */
export function getSubtitleStatus(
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
