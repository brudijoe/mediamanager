export function parseYouTubeTimestamp(value: string): number | null {
    const input = value.trim();
    if (!input) return null;

    let parts: number[];
    if (/^\d+$/.test(input)) {
        if (input.length <= 2) {
            parts = [Number(input), 0];
        } else if (input.length <= 4) {
            parts = [Number(input.slice(0, -2)), Number(input.slice(-2))];
        } else if (input.length <= 6) {
            parts = [
                Number(input.slice(0, -4)),
                Number(input.slice(-4, -2)),
                Number(input.slice(-2)),
            ];
        } else {
            return null;
        }
    } else {
        if (!/^\d+:\d{2}(?::\d{2})?$/.test(input)) return null;
        parts = input.split(":").map(Number);
    }

    if (parts.length === 2) {
        const [minutes, seconds] = parts;
        if (seconds > 59) return null;
        return minutes * 60 + seconds;
    }

    if (parts.length === 3) {
        const [hours, minutes, seconds] = parts;
        if (minutes > 59 || seconds > 59) return null;
        return hours * 3600 + minutes * 60 + seconds;
    }

    return null;
}

export function youtubeUrlAtTimestamp(url: string, seconds: number): string {
    const timestampedUrl = new URL(url);
    timestampedUrl.searchParams.set("t", String(seconds));
    return timestampedUrl.toString();
}

export function formatYouTubeTimestamp(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    if (hours > 0) {
        return `${hours}:${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
    }

    return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}
