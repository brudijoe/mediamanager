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

function plural(count: number, singular: string, pluralWord: string): string {
    if (count === 1) {
        return `1 ${singular}`;
    }
    return `${count} ${pluralWord}`;
}

/** Total length of an album: 1026 → "17 minutes", 3900 → "1 hour 5 minutes". */
export function formatTotalDuration(seconds: number): string {
    const totalMinutes = Math.round(seconds / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (hours === 0) {
        return plural(minutes, "minute", "minutes");
    }
    if (minutes === 0) {
        return plural(hours, "hour", "hours");
    }
    return `${plural(hours, "hour", "hours")} ${plural(minutes, "minute", "minutes")}`;
}

/** "7 songs · 17 minutes" */
export function formatAlbumSummary(trackCount: number, totalDurationSeconds: number): string {
    return `${plural(trackCount, "song", "songs")} · ${formatTotalDuration(totalDurationSeconds)}`;
}
