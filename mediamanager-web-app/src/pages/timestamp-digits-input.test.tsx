import { useState } from "react";
import { createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import { userEvent } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { TimestampDigitsInput } from "./timestamp-digits-input";

function Wrapper({ initialDigits, maxSeconds }: { initialDigits: string; maxSeconds?: number }) {
    const [digits, setDigits] = useState(initialDigits.split(""));
    // Five digits means the time has an hour digit, e.g. 1:02:05.
    const hourDigits = initialDigits.length - 4;
    return (
        <TimestampDigitsInput
            label="Resume time"
            digits={digits}
            hourDigits={hourDigits}
            maxSeconds={maxSeconds}
            invalid={false}
            onChange={setDigits}
        />
    );
}

function boxes() {
    return within(screen.getByRole("group", { name: "Resume time" })).getAllByRole("textbox");
}

function value() {
    return boxes().map((box) => (box as HTMLInputElement).value).join("");
}

// These tests use real browser clicks and key presses, because where the cursor
// ends up after a click is decided by the browser.
describe("TimestampDigitsInput", () => {
    it("names every box for screen readers", () => {
        render(<Wrapper initialDigits="10205" />);

        expect(boxes().map((box) => box.getAttribute("aria-label"))).toEqual([
            "Hours, digit 1",
            "Minutes, digit 1",
            "Minutes, digit 2",
            "Seconds, digit 1",
            "Seconds, digit 2",
        ]);
    });

    it("overwrites the time from left to right", async () => {
        render(<Wrapper initialDigits="1525" />);

        await userEvent.click(boxes()[0]);
        await userEvent.keyboard("1627");

        expect(value()).toBe("1627");
    });

    it("leaves the input after the last digit", async () => {
        render(<Wrapper initialDigits="1525" />);

        await userEvent.click(boxes()[3]);
        await userEvent.keyboard("8");

        expect(value()).toBe("1528");
        for (const box of boxes()) {
            expect(box).not.toHaveFocus();
        }
    });

    it("changes only the clicked digit and keeps the others", async () => {
        render(<Wrapper initialDigits="1525" />);

        await userEvent.click(boxes()[2]);
        await userEvent.keyboard("3");

        expect(value()).toBe("1535");
        expect(boxes()[3]).toHaveFocus();
    });

    it("ignores keys that are not digits", async () => {
        render(<Wrapper initialDigits="1525" />);

        await userEvent.click(boxes()[0]);
        await userEvent.keyboard("a:");

        expect(value()).toBe("1525");
    });

    it("moves between the digits with the arrow keys", async () => {
        render(<Wrapper initialDigits="1525" />);

        await userEvent.click(boxes()[0]);
        // Typing 3 moves on to the last box, so two steps back lead to the second box.
        await userEvent.keyboard("{ArrowRight}{ArrowRight}3{ArrowLeft}{ArrowLeft}4");

        expect(value()).toBe("1435");
    });

    it("lowers a typed digit that would make the time invalid", async () => {
        render(<Wrapper initialDigits="1525" />);

        await userEvent.click(boxes()[2]);
        await userEvent.keyboard("7");

        expect(value()).toBe("1555");
    });

    it("lowers a typed digit that would pass the latest allowed time", async () => {
        // 07:27 of 19:52: a 2 in front would mean 27:27, so it becomes a 1.
        render(<Wrapper initialDigits="0727" maxSeconds={19 * 60 + 52} />);

        await userEvent.click(boxes()[0]);
        await userEvent.keyboard("2");

        expect(value()).toBe("1727");
    });

    it("clears digits backwards with Backspace", async () => {
        render(<Wrapper initialDigits="1525" />);

        await userEvent.click(boxes()[3]);
        await userEvent.keyboard("{Backspace}{Backspace}");

        expect(value()).toBe("15");
        expect(boxes()[2]).toHaveFocus();
    });

    it("fills the boxes from a pasted time", async () => {
        render(<Wrapper initialDigits="0000" />);

        await userEvent.click(boxes()[0]);
        // The test browser has no clipboard permission, and Chrome ignores clipboard data
        // passed to a new paste event, so attach it to the event by hand.
        const pasteEvent = createEvent.paste(boxes()[0]);
        Object.defineProperty(pasteEvent, "clipboardData", { value: { getData: () => "15:38" } });
        fireEvent(boxes()[0], pasteEvent);

        expect(value()).toBe("1538");
    });

    it("corrects a pasted time like typed digits", async () => {
        render(<Wrapper initialDigits="0000" maxSeconds={19 * 60 + 52} />);

        await userEvent.click(boxes()[0]);
        const pasteEvent = createEvent.paste(boxes()[0]);
        Object.defineProperty(pasteEvent, "clipboardData", { value: { getData: () => "25:70" } });
        fireEvent(boxes()[0], pasteEvent);

        // 2 → 1 (20:00 would be too late), 5 fits, 7 → 5, then 0: 15:50.
        expect(value()).toBe("1550");
    });
});
