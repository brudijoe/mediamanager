// Loads the real styles, so the button's width can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { Send } from "lucide-react";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";
import { PendingLabel } from "./pending-label";

function SendButton({ pending, label }: { pending: boolean; label: string }) {
    return (
        <Button type="button" disabled={pending}>
            <Send data-icon="inline-start" />
            <PendingLabel pending={pending} label={label} pendingLabel="Sending…" />
        </Button>
    );
}

describe("PendingLabel", () => {
    it("keeps the button's width while it runs", () => {
        const { rerender } = render(<SendButton pending={false} label="Send 2 scenes" />);
        const width = screen.getByRole("button", { name: "Send 2 scenes" }).getBoundingClientRect().width;

        rerender(<SendButton pending label="Send 2 scenes" />);

        expect(screen.getByRole("button", { name: "Sending…" }).getBoundingClientRect().width).toBe(width);
    });

    it("is as wide as the longer text, also when that is the one shown while it runs", () => {
        const { rerender } = render(<SendButton pending={false} label="Add" />);
        const width = screen.getByRole("button", { name: "Add" }).getBoundingClientRect().width;

        rerender(<SendButton pending label="Add" />);

        expect(screen.getByRole("button", { name: "Sending…" }).getBoundingClientRect().width).toBe(width);
    });

    it("shows a turning spinner only while it runs", () => {
        const { container, rerender } = render(<SendButton pending={false} label="Send 2 scenes" />);
        const spinnerStyle = () => getComputedStyle(container.querySelector(".lucide-loader-circle")!);
        expect(spinnerStyle().visibility).toBe("hidden");

        rerender(<SendButton pending label="Send 2 scenes" />);

        expect(spinnerStyle().visibility).toBe("visible");
        expect(spinnerStyle().animationName).toBe("spin");
    });
});
