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
 * The first digit that can still go up by one without passing `maxSeconds`,
 * e.g. 16:27 of 19:52 → index 1, because 26:27 would be too late but 17:27 fits.
 * Resuming usually means moving forward, so this is the digit worth focusing first.
 * Returns 0 when no digit can go up (e.g. the position is already at the end).
 */
export function firstIncreasableDigitIndex(digits: string, hourDigits: number, maxSeconds: number): number {
    for (let index = 0; index < digits.length; index++) {
        const digit = Number(digits[index]);
        if (digit === 9) continue;

        const increased = digits.slice(0, index) + String(digit + 1) + digits.slice(index + 1);
        // Null means minutes or seconds would reach 60, e.g. 5 → 6 in the tens of seconds.
        const seconds = timestampDigitsToSeconds(increased, hourDigits);
        if (seconds !== null && seconds <= maxSeconds) return index;
    }

    return 0;
}

/**
 * Puts a typed digit into the timestamp boxes, corrected so the time stays valid,
 * which spares the user an error message:
 * - Tens of minutes and seconds go up to 5 at most (6 → 5).
 * - With a `maxSeconds`, the digit is lowered until the time can still fit,
 *   e.g. a 2 typed over the "0" of 07:27 of 19:52 becomes a 1 (17:27).
 * - If the digits after it make the time too late (09:59 → 19:59 of 19:52),
 *   the whole time becomes `maxSeconds`.
 * `digits` has one entry per box; an empty string is an empty box.
 */
export function applyTypedDigit(
    digits: string[],
    index: number,
    typedDigit: string,
    hourDigits: number,
    maxSeconds: number | null,
): string[] {
    let digit = Number(typedDigit);
    const isTensOfMinutesOrSeconds = index === hourDigits || index === hourDigits + 2;
    if (isTensOfMinutesOrSeconds && digit > 5) digit = 5;

    if (maxSeconds !== null) {
        // Lower the digit until the time fits with zeros after it.
        while (digit > 0 && !fitsWithZerosAfter(digits, index, digit, hourDigits, maxSeconds)) {
            digit--;
        }
    }

    const nextDigits = [...digits];
    nextDigits[index] = String(digit);

    if (maxSeconds !== null) {
        const seconds = timestampDigitsToSeconds(nextDigits.join(""), hourDigits);
        if (seconds !== null && seconds > maxSeconds) {
            return secondsToTimestampDigits(maxSeconds, hourDigits).split("");
        }
    }

    return nextDigits;
}

function fitsWithZerosAfter(
    digits: string[],
    index: number,
    digit: number,
    hourDigits: number,
    maxSeconds: number,
): boolean {
    const before = digits.slice(0, index).map((existing) => existing || "0").join("");
    const zeros = "0".repeat(hourDigits + 4 - index - 1);
    const seconds = timestampDigitsToSeconds(before + digit + zeros, hourDigits);
    return seconds !== null && seconds <= maxSeconds;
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
