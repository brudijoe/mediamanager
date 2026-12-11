import { describe, expect, it } from "vitest";
import {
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
