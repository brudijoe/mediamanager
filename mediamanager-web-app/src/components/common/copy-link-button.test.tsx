import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CopyLinkButton } from "./copy-link-button";

const url = "https://youtube.com/watch?v=first";

// Note: `userEvent.setup()` installs its own clipboard stub, so spy on the clipboard after it.
afterEach(() => {
    vi.restoreAllMocks();
});

describe("CopyLinkButton", () => {
    it("copies the url and shows a check mark", async () => {
        const user = userEvent.setup();
        const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
        render(<CopyLinkButton url={url} title="First video" />);

        await user.click(screen.getByRole("button", { name: "Copy link to First video" }));

        expect(writeText).toHaveBeenCalledWith(url);
        expect(await screen.findByRole("button", { name: "Link copied" })).toBeInTheDocument();
    });

    it("goes back to the copy icon after a moment", async () => {
        const user = userEvent.setup();
        vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
        render(<CopyLinkButton url={url} title="First video" />);

        await user.click(screen.getByRole("button", { name: "Copy link to First video" }));
        await screen.findByRole("button", { name: "Link copied" });

        expect(await screen.findByRole(
            "button",
            { name: "Copy link to First video" },
            { timeout: 3000 },
        )).toBeInTheDocument();
    });

    it("shows an error state when copying fails", async () => {
        const user = userEvent.setup();
        vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
        render(<CopyLinkButton url={url} />);

        await user.click(screen.getByRole("button", { name: "Copy link to video" }));

        expect(await screen.findByRole("button", { name: "Could not copy link" })).toBeInTheDocument();
    });

    it("falls back to the copy command when the clipboard API is missing", async () => {
        const user = userEvent.setup();
        const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
        // Plain http pages have no `navigator.clipboard`.
        Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
        const execCommand = vi.spyOn(document, "execCommand").mockReturnValue(true);

        try {
            render(<CopyLinkButton url={url} title="First video" />);

            await user.click(screen.getByRole("button", { name: "Copy link to First video" }));

            expect(execCommand).toHaveBeenCalledWith("copy");
            expect(await screen.findByRole("button", { name: "Link copied" })).toBeInTheDocument();
        } finally {
            if (originalClipboard) {
                Object.defineProperty(navigator, "clipboard", originalClipboard);
            } else {
                Reflect.deleteProperty(navigator, "clipboard");
            }
        }
    });
});
