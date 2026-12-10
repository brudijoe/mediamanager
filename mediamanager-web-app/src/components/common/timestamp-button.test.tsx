import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TimestampButton } from "./timestamp-button";

describe("TimestampButton", () => {
    it("shows the time and calls onClick", async () => {
        const user = userEvent.setup();
        const onClick = vi.fn();
        render(<TimestampButton time="05:52" label="Open Funny Face at 05:52 on YouTube" onClick={onClick} />);

        const button = screen.getByRole("button", { name: "Open Funny Face at 05:52 on YouTube" });
        expect(button).toHaveTextContent("05:52");

        await user.click(button);
        expect(onClick).toHaveBeenCalledOnce();
    });
});
