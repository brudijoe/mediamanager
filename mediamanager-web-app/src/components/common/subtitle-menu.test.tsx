import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SubtitleMenu } from "./subtitle-menu";

const url = "https://youtube.com/watch?v=first";

type MenuProps = Parameters<typeof SubtitleMenu>[0];

function renderMenu(changes: Partial<MenuProps> = {}) {
    const props: MenuProps = {
        url,
        englishSubtitles: false,
        subtitleCheckFailed: false,
        subtitlesNeeded: true,
        isRefreshing: false,
        refreshAvailableAt: 0,
        onRefresh: vi.fn(),
        ...changes,
    };
    render(<SubtitleMenu {...props} />);
    return props;
}

async function openMenu(user: ReturnType<typeof userEvent.setup>, status: string) {
    await user.click(screen.getByRole("button", { name: status }));
    return screen.findByRole("menu");
}

// Note: `userEvent.setup()` installs its own clipboard stub, so spy on the clipboard after it.
afterEach(() => {
    vi.restoreAllMocks();
});

describe("SubtitleMenu", () => {
    it.each([
        { englishSubtitles: true, subtitleCheckFailed: false, name: "English subtitles available", color: "bg-success" },
        { englishSubtitles: null, subtitleCheckFailed: true, name: "Subtitle check unavailable", color: "bg-warning" },
        { englishSubtitles: false, subtitleCheckFailed: false, name: "No English subtitles found", color: "bg-destructive" },
        { englishSubtitles: null, subtitleCheckFailed: false, name: "Subtitle status not checked yet", color: "bg-muted-foreground" },
        { englishSubtitles: false, subtitleCheckFailed: false, subtitlesNeeded: false, name: "No subtitles needed", color: "bg-muted-foreground" },
        { englishSubtitles: true, subtitleCheckFailed: false, subtitlesNeeded: false, name: "English subtitles available", color: "bg-success" },
    ])("colors the bar under the button like a traffic light: $name", ({ englishSubtitles, subtitleCheckFailed, subtitlesNeeded = true, name, color }) => {
        renderMenu({ englishSubtitles, subtitleCheckFailed, subtitlesNeeded });

        const button = screen.getByRole("button", { name });
        expect(within(button).getByTestId("subtitle-status-bar")).toHaveClass(color);
    });

    it("explains the subtitle status in the menu", async () => {
        const user = userEvent.setup();
        renderMenu();

        const menu = await openMenu(user, "No English subtitles found");

        expect(menu).toHaveTextContent("No English subtitles found");
    });

    it("copies the link and keeps the menu open to show that it worked", async () => {
        const user = userEvent.setup();
        const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
        renderMenu();

        const menu = await openMenu(user, "No English subtitles found");
        await user.click(within(menu).getByRole("menuitem", { name: "Copy link" }));

        expect(writeText).toHaveBeenCalledWith(url);
        expect(await within(menu).findByRole("menuitem", { name: "Link copied" })).toBeInTheDocument();
    });

    it("shows when copying the link failed", async () => {
        const user = userEvent.setup();
        vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
        renderMenu();

        const menu = await openMenu(user, "No English subtitles found");
        await user.click(within(menu).getByRole("menuitem", { name: "Copy link" }));

        expect(await within(menu).findByRole("menuitem", { name: "Could not copy link" })).toBeInTheDocument();
    });

    it("lets the user check a video that needs no subtitles anyway", async () => {
        const user = userEvent.setup();
        const props = renderMenu({ subtitlesNeeded: false });

        const menu = await openMenu(user, "No subtitles needed");
        await user.click(within(menu).getByRole("menuitem", { name: "Check subtitles anyway" }));

        expect(props.onRefresh).toHaveBeenCalledOnce();
    });

    it("lets the user check missing subtitles again", async () => {
        const user = userEvent.setup();
        const props = renderMenu();

        const menu = await openMenu(user, "No English subtitles found");
        await user.click(within(menu).getByRole("menuitem", { name: "Check subtitles again" }));

        expect(props.onRefresh).toHaveBeenCalledOnce();
    });

    it("offers no subtitle check when subtitles are already available", async () => {
        const user = userEvent.setup();
        renderMenu({ englishSubtitles: true });

        const menu = await openMenu(user, "English subtitles available");

        expect(within(menu).queryByRole("menuitem", { name: /Check/ })).not.toBeInTheDocument();
        expect(within(menu).getByRole("menuitem", { name: "Copy link" })).toBeInTheDocument();
    });

    it("disables the subtitle check and shows the remaining cooldown", async () => {
        const user = userEvent.setup();
        renderMenu({ refreshAvailableAt: Date.now() + 120_000 });

        const menu = await openMenu(user, "No English subtitles found");

        expect(within(menu).getByRole("menuitem", { name: "Check again in 02:00" }))
            .toHaveAttribute("aria-disabled", "true");
    });

    it("disables the subtitle check while it is running", async () => {
        const user = userEvent.setup();
        renderMenu({ isRefreshing: true });

        const menu = await openMenu(user, "No English subtitles found");

        expect(within(menu).getByRole("menuitem", { name: "Checking subtitles…" }))
            .toHaveAttribute("aria-disabled", "true");
    });
});
