import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { BrowserRouter } from "react-router"
import type { ArtistWithMembersDto } from "@/api/artists"
import { ArtistManager } from "./artist-manager"

const mocks = vi.hoisted(() => ({
    useArtists: vi.fn(),
    useCreateArtist: vi.fn(),
    useUpdateArtist: vi.fn(),
    useDeleteArtist: vi.fn(),
    useCreateMember: vi.fn(),
    useUpdateMember: vi.fn(),
    useDeleteMember: vi.fn(),
    useCreateYouTubeChannel: vi.fn(),
    useUpdateYouTubeChannel: vi.fn(),
    useDeleteYouTubeChannel: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    createMember: vi.fn(),
    updateMember: vi.fn(),
    deleteMember: vi.fn(),
    createYouTubeChannel: vi.fn(),
    updateYouTubeChannel: vi.fn(),
    deleteYouTubeChannel: vi.fn(),
    useLinks: vi.fn(),
    deleteLink: vi.fn(),
    refreshLink: vi.fn(),
    updateLink: vi.fn(),
    saveHighlight: vi.fn(),
    deleteHighlight: vi.fn(),
}))

vi.mock("@/hooks/useArtists", () => ({
    useArtists: mocks.useArtists,
    useCreateArtist: mocks.useCreateArtist,
    useUpdateArtist: mocks.useUpdateArtist,
    useDeleteArtist: mocks.useDeleteArtist,
    useCreateMember: mocks.useCreateMember,
    useUpdateMember: mocks.useUpdateMember,
    useDeleteMember: mocks.useDeleteMember,
    useCreateYouTubeChannel: mocks.useCreateYouTubeChannel,
    useUpdateYouTubeChannel: mocks.useUpdateYouTubeChannel,
    useDeleteYouTubeChannel: mocks.useDeleteYouTubeChannel,
}))

vi.mock("@/hooks/useLinks", () => ({
    useLinks: mocks.useLinks,
    useDeleteLink: () => ({ mutate: mocks.deleteLink, isPending: false }),
    useRefreshLinkMetadata: () => ({ mutate: mocks.refreshLink, isPending: false }),
    useUpdateLinkDetails: () => ({ mutate: mocks.updateLink, isPending: false }),
    useSaveVideoHighlight: () => ({ mutate: mocks.saveHighlight, isPending: false }),
    useDeleteVideoHighlight: () => ({ mutate: mocks.deleteHighlight, isPending: false }),
}))

function configureHooks(artists: ArtistWithMembersDto[] = [{
    id: 1,
    name: "tripleS",
    genre: "K-Pop",
    gender: "female",
    status: "active",
    members: [],
    youtubeChannels: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
}]) {
    mocks.useLinks.mockReturnValue({ data: [], isPending: false, isError: false })
    mocks.useArtists.mockReturnValue({ data: artists, isPending: false, isError: false })
    mocks.useCreateArtist.mockReturnValue({ mutate: mocks.create, isPending: false })
    mocks.useUpdateArtist.mockReturnValue({ mutate: mocks.update, isPending: false })
    mocks.useDeleteArtist.mockReturnValue({ mutate: mocks.remove, isPending: false })
    mocks.useCreateMember.mockReturnValue({ mutate: mocks.createMember, isPending: false })
    mocks.useUpdateMember.mockReturnValue({ mutate: mocks.updateMember, isPending: false })
    mocks.useDeleteMember.mockReturnValue({ mutate: mocks.deleteMember, isPending: false })
    mocks.useCreateYouTubeChannel.mockReturnValue({ mutate: mocks.createYouTubeChannel, isPending: false })
    mocks.useUpdateYouTubeChannel.mockReturnValue({ mutate: mocks.updateYouTubeChannel, isPending: false })
    mocks.useDeleteYouTubeChannel.mockReturnValue({ mutate: mocks.deleteYouTubeChannel, isPending: false })
}

// Helper to render ArtistManager in a router context for testing
function renderArtistManager() {
    return render(
        <BrowserRouter>
            <ArtistManager />
        </BrowserRouter>
    )
}

beforeEach(() => {
    configureHooks()
    mocks.create.mockReset()
    mocks.update.mockReset()
    mocks.remove.mockReset()
    mocks.createMember.mockReset()
    mocks.updateMember.mockReset()
    mocks.deleteMember.mockReset()
    mocks.createYouTubeChannel.mockReset()
    mocks.updateYouTubeChannel.mockReset()
    mocks.deleteYouTubeChannel.mockReset()
    mocks.deleteLink.mockReset()
    mocks.updateLink.mockReset()
    mocks.saveHighlight.mockReset()
    mocks.deleteHighlight.mockReset()
})

describe("ArtistManager", () => {
    it("shows artists and their genre", () => {
        renderArtistManager()

        expect(screen.getByRole("link", { name: "Open tripleS" })).toBeInTheDocument()
        expect(screen.getByText(/K-Pop/)).toBeInTheDocument()
    })

    it("displays link with correct href to artist detail page", () => {
        renderArtistManager()

        const link = screen.getByRole("link", { name: "Open tripleS" })
        expect(link).toHaveAttribute("href", "/artists/triples")
    })

    it("filters artists by name and genre", async () => {
        const user = userEvent.setup()
        configureHooks([
            {
                id: 1,
                name: "tripleS",
                genre: "K-Pop",
                gender: "female",
                status: "active",
                members: [],
                youtubeChannels: [],
                createdAt: "2026-01-01T00:00:00.000Z",
                updatedAt: "2026-01-01T00:00:00.000Z",
            },
            {
                id: 2,
                name: "BTS",
                genre: "K-Pop",
                gender: "male",
                status: "active",
                members: [],
                youtubeChannels: [],
                createdAt: "2026-01-01T00:00:00.000Z",
                updatedAt: "2026-01-01T00:00:00.000Z",
            },
        ])
        renderArtistManager()

        await user.type(screen.getByRole("searchbox", { name: "Search artists" }), "trip")

        expect(screen.getByRole("link", { name: "Open tripleS" })).toBeInTheDocument()
        expect(screen.queryByRole("link", { name: "Open BTS" })).not.toBeInTheDocument()

        await user.clear(screen.getByRole("searchbox", { name: "Search artists" }))
        await user.type(screen.getByRole("searchbox", { name: "Search artists" }), "k-pop")
        expect(screen.getByRole("link", { name: "Open tripleS" })).toBeInTheDocument()
        expect(screen.getByRole("link", { name: "Open BTS" })).toBeInTheDocument()
    })

    it("keeps the artist summary on one line and uses the singular video label", () => {
        const artist: ArtistWithMembersDto = {
            id: 2,
            name: "Rescene",
            genre: "K-Pop",
            gender: "female",
            status: "active",
            members: [],
            youtubeChannels: [],
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        }
        configureHooks([artist])
        mocks.useLinks.mockReturnValue({ data: [{
            id: 21,
            url: "https://youtube.com/watch?v=rescene",
            thumbnailUrl: null,
            refreshRemainingMs: 0,
            title: "Video",
            description: null,
            channelName: "Rescene",
            channelId: null,
            publishedAt: null,
            englishSubtitles: null,
            subtitleCheckedAt: null,
            subtitleCheckFailed: false,
            positionSeconds: null,
            durationSeconds: null,
            rating: 8,
            status: "watched" as const,
            artistId: artist.id,
            artistName: artist.name,
            artistGenre: artist.genre,
            isCollaboration: false,
            keywords: [],
            members: [],
            highlights: [],
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        }], isPending: false, isError: false })
        renderArtistManager()

        const summary = screen.getByText("K-Pop · 1 video")
        expect(summary).toBeInTheDocument()
        expect(summary.parentElement).toHaveClass("flex", "items-baseline")
        expect(screen.queryByText("K-Pop · 1 videos")).not.toBeInTheDocument()
    })

    it("creates an artist with an optional genre", async () => {
        const user = userEvent.setup()
        configureHooks([])
        renderArtistManager()

        await user.click(screen.getByRole("button", { name: "Add artist" }))
        await user.type(screen.getByLabelText("Artist name"), "BTS")
        await user.type(screen.getByLabelText("Music genre (optional)"), "K-Pop")
        await user.click(screen.getByRole("button", { name: "Save" }))

        expect(mocks.create).toHaveBeenCalledWith(
            { name: "BTS", genre: "K-Pop" },
            expect.objectContaining({ onSuccess: expect.any(Function) }),
        )
    })

    it("displays UI elements for adding artists and searching", () => {
        renderArtistManager()

        expect(screen.getByRole("button", { name: "Add artist" })).toBeInTheDocument()
        expect(screen.getByRole("searchbox", { name: "Search artists" })).toBeInTheDocument()
    })
})
