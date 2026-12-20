import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ControlButtons } from "./control-buttons";

function setup(state: { open: boolean; recording: boolean }) {
    const calls: string[] = [];
    render(
        <ControlButtons
            {...state}
            onStart={() => calls.push("start")}
            onEnd={() => calls.push("end")}
            onToggle={() => calls.push("toggle")}
        />,
    );
    return calls;
}

describe("ControlButtons", () => {
    it("starts a scene, but cannot end one before it started", async () => {
        const user = userEvent.setup();
        const calls = setup({ open: false, recording: false });

        await user.click(screen.getByRole("button", { name: "Start scene" }));

        expect(screen.getByRole("button", { name: "End scene" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "MM" })).toHaveAttribute("aria-pressed", "false");
        expect(screen.getByRole("button", { name: "MM" })).toHaveAttribute("title", "Mediamanager");
        expect(calls).toEqual(["start"]);
    });

    it("ends the open scene and opens or closes the overlay", async () => {
        const user = userEvent.setup();
        const calls = setup({ open: true, recording: true });

        await user.click(screen.getByRole("button", { name: "End scene" }));
        await user.click(screen.getByRole("button", { name: "MM" }));

        expect(screen.getByRole("button", { name: "MM" })).toHaveAttribute("aria-pressed", "true");
        expect(calls).toEqual(["end", "toggle"]);
    });
});
