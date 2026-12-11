import { describe, expect, it } from "vitest";
import {
    applyTypedDigit,
    firstIncreasableDigitIndex,
    formatYouTubeTimestamp,
    parseYouTubeTimestamp,
    secondsToTimestampDigits,
    timestampDigitsToSeconds,
    timestampHourDigits,
    youtubeUrlAtTimestamp,
} from "./youtube-timestamp";

describe("parseYouTubeTimestamp", () => {
    it.each([
        ["38:03", 2283],
        ["3803", 2283],
        ["1:02:05", 3725],
        ["010205", 3725],
        ["38", 2280],
        ["0:00", 0],
    ])("parses %s", (value, expected) => {
        expect(parseYouTubeTimestamp(value)).toBe(expected);
    });

    it.each(["", "38:60", "1:60:05", "1:02:60", "1:2:05", "1234567"])(
        "rejects invalid timestamp %s",
        (value) => {
            expect(parseYouTubeTimestamp(value)).toBeNull();
        },
    );
});

it("sets the timestamp query parameter without dropping existing parameters", () => {
    expect(youtubeUrlAtTimestamp("https://youtube.com/watch?v=abc&t=4", 2283)).toBe(
        "https://youtube.com/watch?v=abc&t=2283",
    );
});

it.each([
    [2283, "38:03"],
    [3725, "1:02:05"],
    [0, "00:00"],
    [1593, "26:33"],
])("formats %i seconds as %s", (seconds, expected) => {
    expect(formatYouTubeTimestamp(seconds)).toBe(expected);
});

describe("timestampHourDigits", () => {
    it.each([
        [0, 0],
        [1236, 0],
        [3599, 0],
        [3725, 1],
        [36000, 2],
    ])("needs hour digits for %i seconds: %i", (seconds, expected) => {
        expect(timestampHourDigits(seconds)).toBe(expected);
    });
});

describe("secondsToTimestampDigits", () => {
    it.each([
        [938, 0, "1538"],
        [0, 0, "0000"],
        [3725, 1, "10205"],
        [60, 1, "00100"],
    ])("turns %i seconds with %i hour digits into %s", (seconds, hourDigits, expected) => {
        expect(secondsToTimestampDigits(seconds, hourDigits)).toBe(expected);
    });
});

describe("timestampDigitsToSeconds", () => {
    it.each([
        ["1538", 0, 938],
        ["0000", 0, 0],
        ["10205", 1, 3725],
    ])("turns %s with %i hour digits into seconds", (digits, hourDigits, expected) => {
        expect(timestampDigitsToSeconds(digits, hourDigits)).toBe(expected);
    });

    it.each([
        ["153", 0],
        ["1560", 0],
        ["16000", 1],
        ["1538", 1],
        ["15a8", 0],
    ])("rejects %s with %i hour digits", (digits, hourDigits) => {
        expect(timestampDigitsToSeconds(digits, hourDigits)).toBeNull();
    });
});

describe("firstIncreasableDigitIndex", () => {
    it.each([
        // 26:27 would pass 19:52, so the minutes' second digit comes first.
        ["1627", 0, 19 * 60 + 52, 1],
        ["0627", 0, 19 * 60 + 52, 0],
        // 9 cannot go up, and 20:30 is too late anyway, so the tens of seconds come next.
        ["1930", 0, 19 * 60 + 52, 2],
        // Tens of seconds would become 6, which is no valid time.
        ["1950", 0, 19 * 60 + 52, 3],
        // Already at the end: nothing can go up, so start at the first digit.
        ["1952", 0, 19 * 60 + 52, 0],
        // 2:01:00 and 1:11:00 would pass 1:02:05, 1:02:00 still fits.
        ["10100", 1, 3725, 2],
    ])("returns the first digit of %s that can go up", (digits, hourDigits, maxSeconds, expected) => {
        expect(firstIncreasableDigitIndex(digits, hourDigits, maxSeconds)).toBe(expected);
    });
});

describe("applyTypedDigit", () => {
    const max = 19 * 60 + 52;

    it.each([
        // [digits, index, typed, hourDigits, maxSeconds, expected]
        ["0727", 0, "2", 0, max, "1727"],
        ["0727", 0, "1", 0, max, "1727"],
        ["1727", 1, "9", 0, max, "1927"],
        // Tens of seconds go up to 5 only.
        ["1727", 2, "8", 0, null, "1757"],
        // The 1 fits (10:00), but 19:59 would be too late, so the time becomes the maximum.
        ["0959", 0, "1", 0, max, "1952"],
        ["10100", 0, "3", 1, 3725, "10100"],
        ["10100", 2, "9", 1, 3725, "10200"],
    ])("puts %s[%i] = %s", (digits, index, typed, hourDigits, maxSeconds, expected) => {
        expect(applyTypedDigit(digits.split(""), index, typed, hourDigits, maxSeconds).join("")).toBe(expected);
    });

    it("keeps empty boxes empty", () => {
        expect(applyTypedDigit(["", "", "", ""], 0, "3", 0, max)).toEqual(["1", "", "", ""]);
    });
});
