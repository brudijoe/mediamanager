import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReleaseDto } from "@/types/types";
import { ImportReleasesDialog } from "./import-releases-dialog";

type DiscographyResult = {
    data?: ReleaseDto[];
    isPending: boolean;
    isError: boolean;
    error?: Error;
};

const mocks = vi.hoisted(() => ({
    discography: { data: [], isPending: false, isError: false } as DiscographyResult,
    useDiscography: vi.fn(),
    createAlbum: vi.fn(),
}));

vi.mock("@/hooks/useAlbums", () => ({
    useDiscography: (artistId: number, enabled: boolean) => {
        mocks.useDiscography(artistId, enabled);
        return mocks.discography;
    },
    useCreateAlbum: () => ({ mutateAsync: mocks.createAlbum }),
}));

function release(overrides: Partial<ReleaseDto>): ReleaseDto {
    return {
        browseId: "MPREb_1",
        title: "ASSEMBLE25",
        type: "album",
        releaseYear: 2025,
        coverUrl: null,
        imported: false,
        ...overrides,
    };
}

async function openDialog() {
    const user = userEvent.setup();
    render(<ImportReleasesDialog artistId={4} artistName="tripleS" />);
    await user.click(screen.getByRole("button", { name: "Import releases" }));
    await screen.findByRole("dialog", { name: "Import releases" });
    return user;
}

beforeEach(() => {
    mocks.useDiscography.mockReset();
    mocks.createAlbum.mockReset();
    mocks.createAlbum.mockResolvedValue({});
    mocks.discography = {
        data: [
            release({ browseId: "MPREb_1", title: "ASSEMBLE25" }),
            release({ browseId: "MPREb_2", title: "<LOVE&POP> pt.1", imported: true }),
            release({ browseId: "MPREb_3", title: "Girls Never Die", type: "ep", releaseYear: 2024 }),
            release({ browseId: "MPREb_4", title: "Hit the Floor", type: "single", releaseYear: null }),
        ],
        isPending: false,
        isError: false,
    };
});

describe("ImportReleasesDialog", () => {
    it("only loads the releases once the dialog is open", async () => {
        render(<ImportReleasesDialog artistId={4} artistName="tripleS" />);
        expect(mocks.useDiscography).toHaveBeenLastCalledWith(4, false);

        await userEvent.click(screen.getByRole("button", { name: "Import releases" }));
        expect(mocks.useDiscography).toHaveBeenLastCalledWith(4, true);
    });

    it("lists albums apart from singles and EPs and disables imported ones", async () => {
        await openDialog();

        const albums = screen.getByRole("list", { name: "Albums" });
        expect(within(albums).getByText("ASSEMBLE25")).toBeInTheDocument();
        const singles = screen.getByRole("list", { name: "Singles & EPs" });
        expect(within(singles).getByText("Girls Never Die")).toBeInTheDocument();
        expect(within(singles).getByText("Hit the Floor")).toBeInTheDocument();

        expect(screen.getByRole("checkbox", { name: /<LOVE&POP> pt.1/ })).toHaveAttribute("aria-disabled", "true");
        expect(screen.getByText("Imported")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Import" })).toBeDisabled();
    });

    it("imports the selected releases for the artist and closes", async () => {
        const user = await openDialog();

        await user.click(screen.getByRole("checkbox", { name: /ASSEMBLE25/ }));
        await user.click(screen.getByRole("checkbox", { name: /Girls Never Die/ }));
        await user.click(screen.getByRole("button", { name: "Import (2)" }));

        // The releases are imported one after another, so wait until the dialog closes.
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(mocks.createAlbum).toHaveBeenNthCalledWith(1, { browseId: "MPREb_1", artistId: 4 });
        expect(mocks.createAlbum).toHaveBeenNthCalledWith(2, { browseId: "MPREb_3", artistId: 4 });
    });

    it("stays open with the failed releases selected", async () => {
        mocks.createAlbum.mockImplementation(async (input: { browseId: string }) => {
            if (input.browseId === "MPREb_3") {
                throw new Error("Could not load the album from YouTube Music.");
            }
            return {};
        });
        const user = await openDialog();

        await user.click(screen.getByRole("checkbox", { name: /ASSEMBLE25/ }));
        await user.click(screen.getByRole("checkbox", { name: /Girls Never Die/ }));
        await user.click(screen.getByRole("button", { name: "Import (2)" }));

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Girls Never Die: Could not load the album from YouTube Music.",
        );
        expect(screen.getByRole("checkbox", { name: /Girls Never Die/ })).toBeChecked();
        expect(screen.getByRole("checkbox", { name: /ASSEMBLE25/ })).not.toBeChecked();
        expect(screen.getByRole("button", { name: "Import (1)" })).toBeEnabled();
    });

    it("shows the backend hint when the artist has no channel", async () => {
        mocks.discography = {
            isPending: false,
            isError: true,
            error: new Error("Add a YouTube channel to this artist to load its releases."),
        };
        await openDialog();

        expect(screen.getByRole("alert")).toHaveTextContent("Add a YouTube channel to this artist to load its releases.");
    });

    it("shows a loading state", async () => {
        mocks.discography = { isPending: true, isError: false };
        await openDialog();

        expect(screen.getByRole("status", { name: "Loading releases" })).toBeInTheDocument();
    });
});
