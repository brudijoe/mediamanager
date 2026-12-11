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

/**
 * How many hour digits the timestamp input needs. Short videos get no hour digits,
 * so the input stays a simple MM:SS.
 */
export function timestampHourDigits(maxSeconds: number): number {
    const hours = Math.floor(maxSeconds / 3600);
    if (hours === 0) return 0;
    return String(hours).length;
}

/** Turns seconds into the plain digits of the timestamp input, e.g. 938 → "1538". */
export function secondsToTimestampDigits(seconds: number, hourDigits: number): string {
    const remainingSeconds = String(seconds % 60).padStart(2, "0");

    if (hourDigits === 0) {
        const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
        return `${minutes}${remainingSeconds}`;
    }

    const hours = String(Math.floor(seconds / 3600)).padStart(hourDigits, "0");
    const minutes = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
    return `${hours}${minutes}${remainingSeconds}`;
}

/**
 * Turns the digits of the timestamp input back into seconds.
 * Returns null while digits are missing or when minutes/seconds are 60 or more.
 */
export function timestampDigitsToSeconds(digits: string, hourDigits: number): number | null {
    if (!/^\d*$/.test(digits)) return null;
    if (digits.length !== hourDigits + 4) return null;

    const hours = hourDigits === 0 ? 0 : Number(digits.slice(0, hourDigits));
    const minutes = Number(digits.slice(hourDigits, hourDigits + 2));
    const seconds = Number(digits.slice(hourDigits + 2));
    if (minutes > 59 || seconds > 59) return null;

    return hours * 3600 + minutes * 60 + seconds;
}
