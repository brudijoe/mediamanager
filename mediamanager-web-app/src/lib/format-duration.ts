import { formatDuration } from "date-fns";

/** Track length like YouTube Music shows it: 162 → "2:42", 3723 → "1:02:03". */
export function formatTrackDuration(seconds: number | null): string {
    if (seconds === null) {
        return "–";
    }

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = String(seconds % 60).padStart(2, "0");

    if (hours > 0) {
        return `${hours}:${String(minutes).padStart(2, "0")}:${remainingSeconds}`;
    }
    return `${minutes}:${remainingSeconds}`;
}

/** Total length of an album: 1026 → "17 minutes", 3900 → "1 hour 5 minutes". */
export function formatTotalDuration(seconds: number): string {
    const totalMinutes = Math.round(seconds / 60);
    // date-fns leaves out units that are zero ("2 hours", not "2 hours 0 minutes"),
    // so nothing would be left for an album shorter than half a minute.
    if (totalMinutes === 0) {
        return "0 minutes";
    }
    return formatDuration({ hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 });
}
