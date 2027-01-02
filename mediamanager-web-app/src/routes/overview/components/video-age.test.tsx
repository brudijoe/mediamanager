import { render, screen } from "@testing-library/react";
import { addHours, subDays, subHours } from "date-fns";
import { describe, expect, test } from "vitest";
import { VideoAge } from "./video-age";

const now = new Date("2026-12-22T12:00:00.000Z");

describe("VideoAge", () => {
    test.for([
        { publishedAt: subHours(now, 3), text: "3 hours ago", className: "text-rating-10" },
        { publishedAt: subDays(now, 1), text: "1 day ago", className: "text-rating-10" },
        // Text and color change at the same moment: 47 hours are not yet 2 days.
        { publishedAt: subHours(now, 47), text: "1 day ago", className: "text-rating-10" },
        { publishedAt: subDays(now, 2), text: "2 days ago", className: "text-rating-9" },
        { publishedAt: subDays(now, 9), text: "9 days ago", className: "text-rating-2" },
        { publishedAt: subDays(now, 10), text: "10 days ago", className: "text-rating-1" },
        { publishedAt: subDays(now, 25), text: "25 days ago", className: "text-rating-1" },
    ])("shows $text in $className", ({ publishedAt, text, className }) => {
        render(<VideoAge publishedAt={publishedAt} now={now} />);
        expect(screen.getByText(text)).toHaveClass(className);
    });

    test("is green for a premiere that is still ahead", () => {
        render(<VideoAge publishedAt={addHours(now, 50)} now={now} />);
        expect(screen.getByText("in 2 days")).toHaveClass("text-rating-10");
    });
});
