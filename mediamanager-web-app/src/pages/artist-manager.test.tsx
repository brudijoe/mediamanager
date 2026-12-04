import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { ArtistWithMembersDto } from "@/api/artists"
import type { LinkDto } from "@/types/types"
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
        render(<ArtistManager />)

        expect(screen.getByRole("button", { name: "Open tripleS" })).toBeInTheDocument()
        expect(screen.queryByText("Videos by year")).not.toBeInTheDocument()
    })

    it("opens one artist to show its year-based video collection", async () => {
        const user = userEvent.setup()
        render(<ArtistManager />)

        await user.click(screen.getByRole("button", { name: "Open tripleS" }))

        expect(screen.getByRole("heading", { name: "tripleS" })).toBeInTheDocument()
        expect(screen.getByText("K-Pop")).toBeInTheDocument()
        expect(screen.getByText("Videos by year")).toBeInTheDocument()
        expect(screen.queryByRole("button", { name: "Open Rescene" })).not.toBeInTheDocument()
    })

    it("filters artists by name and genre", async () => {
        const user = userEvent.setup()
        configureHooks([
            {
                id: 1,
                name: "tripleS",
                genre: "K-Pop",
                members: [],
                youtubeChannels: [],
                createdAt: "2026-01-01T00:00:00.000Z",
                updatedAt: "2026-01-01T00:00:00.000Z",
            },
            {
                id: 2,
                name: "BTS",
                genre: "K-Pop",
                members: [],
                youtubeChannels: [],
                createdAt: "2026-01-01T00:00:00.000Z",
                updatedAt: "2026-01-01T00:00:00.000Z",
            },
        ])
        render(<ArtistManager />)

        await user.type(screen.getByRole("searchbox", { name: "Search artists" }), "trip")

        expect(screen.getByRole("button", { name: "Open tripleS" })).toBeInTheDocument()
        expect(screen.queryByRole("button", { name: "Open BTS" })).not.toBeInTheDocument()

        await user.clear(screen.getByRole("searchbox", { name: "Search artists" }))
        await user.type(screen.getByRole("searchbox", { name: "Search artists" }), "k-pop")
        expect(screen.getByRole("button", { name: "Open tripleS" })).toBeInTheDocument()
        expect(screen.getByRole("button", { name: "Open BTS" })).toBeInTheDocument()
    })

    it("keeps the artist summary on one line and uses the singular video label", () => {
        const artist: ArtistWithMembersDto = {
            id: 2,
            name: "Rescene",
            genre: "K-Pop",
            members: [],
            youtubeChannels: [],
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        }
        const video: LinkDto = {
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
            status: "watched",
            artistId: artist.id,
            artistName: artist.name,
            artistGenre: artist.genre,
            isCollaboration: false,
            keywords: [],
            members: [],
            highlights: [],
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        }
        configureHooks([artist])
        mocks.useLinks.mockReturnValue({ data: [video], isPending: false, isError: false })
        render(<ArtistManager />)

        const summary = screen.getByText("K-Pop · 1 video")
        expect(summary).toBeInTheDocument()
        expect(summary.parentElement).toHaveClass("flex", "items-baseline")
        expect(screen.queryByText("K-Pop · 1 videos")).not.toBeInTheDocument()
    })

    it("collapses member lists and lets each artist expand them", async () => {
        const user = userEvent.setup()
        configureHooks([{
            id: 1,
            name: "tripleS",
            genre: "K-Pop",
            members: [{
                id: 10,
                artistId: 1,
                name: "SooMin",
                status: "active",
                aliases: ["Soomin"],
                createdAt: "2026-01-01T00:00:00.000Z",
                updatedAt: "2026-01-01T00:00:00.000Z",
            }],
            youtubeChannels: [],
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        }])
        render(<ArtistManager />)

        await user.click(screen.getByRole("button", { name: "Open tripleS" }))
        const toggle = screen.getByRole("button", { name: "Members (1)" })
        expect(toggle).toHaveAttribute("aria-expanded", "false")
        expect(screen.getByText("SooMin")).not.toBeVisible()

        await user.click(toggle)
        expect(toggle).toHaveAttribute("aria-expanded", "true")
        expect(screen.getByText("SooMin")).toBeVisible()
        expect(screen.getByText("SooMin").closest("li")).toHaveClass(
            "grid",
            "grid-cols-[minmax(0,1fr)_auto]",
        )

        await user.click(toggle)
        expect(toggle).toHaveAttribute("aria-expanded", "false")
        expect(screen.getByText("SooMin")).not.toBeVisible()
    })

    it("creates an artist with an optional genre", async () => {
        const user = userEvent.setup()
        configureHooks([])
        render(<ArtistManager />)

        await user.click(screen.getByRole("button", { name: "Add artist" }))
        await user.type(screen.getByLabelText("Artist name"), "BTS")
        await user.type(screen.getByLabelText("Music genre (optional)"), "K-Pop")
        await user.click(screen.getByRole("button", { name: "Save" }))

        expect(mocks.create).toHaveBeenCalledWith(
            { name: "BTS", genre: "K-Pop" },
            expect.objectContaining({ onSuccess: expect.any(Function) }),
        )
    })

    it("adds a member with searchable alternate spellings", async () => {
        const user = userEvent.setup()
        render(<ArtistManager />)

        await user.click(screen.getByRole("button", { name: "Open tripleS" }))
        await user.click(screen.getByRole("button", { name: "Add member" }))
        await user.type(screen.getByLabelText("Display name"), "SooMin")
        await user.type(screen.getByLabelText("Search aliases (comma-separated)"), "Soomin, 수민")
        await user.click(screen.getByLabelText("Membership status"))
        await user.click(await screen.findByRole("option", { name: "Former member" }))
        await user.click(screen.getByRole("button", { name: "Save" }))

        expect(mocks.createMember).toHaveBeenCalledWith(
            { artistId: 1, name: "SooMin", status: "former", aliases: ["Soomin", "수민"] },
            expect.objectContaining({ onSuccess: expect.any(Function) }),
        )
    })

    it("adds, opens, edits, and deletes YouTube channels for an artist", async () => {
        const user = userEvent.setup()
        mocks.createYouTubeChannel.mockImplementation((_input, options) => options.onSuccess())
        mocks.updateYouTubeChannel.mockImplementation((_input, options) => options.onSuccess())
        mocks.deleteYouTubeChannel.mockImplementation((_id, options) => options.onSuccess())
        const channel = {
            id: 8,
            artistId: 1,
            name: "@RESCENE_official",
            url: "https://www.youtube.com/@RESCENE_official/videos",
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        }
        const secondChannel = {
            ...channel,
            id: 9,
            name: "Channel B",
            url: "https://www.youtube.com/@ChannelB/videos",
        }
        configureHooks([{
            id: 1,
            name: "Rescene",
            genre: "K-Pop",
            members: [],
            youtubeChannels: [channel, secondChannel],
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        }])
        render(<ArtistManager />)

        await user.click(screen.getByRole("button", { name: "Open Rescene" }))
        const channelsToggle = screen.getByRole("button", { name: "YouTube channels (2)" })
        expect(channelsToggle).toHaveAttribute("aria-expanded", "false")
        expect(screen.getByText("@RESCENE_official")).not.toBeVisible()
        await user.click(channelsToggle)
        expect(channelsToggle).toHaveAttribute("aria-expanded", "true")
        const channelList = screen.getByText("@RESCENE_official").closest("ul")
        expect(screen.getByText("@RESCENE_official")).toHaveClass("break-words")
        expect(channelList?.querySelectorAll('[data-slot="separator"]')).toHaveLength(0)
        expect(screen.getAllByRole("separator")).toHaveLength(2)
        expect(within(channelsToggle.parentElement!).queryByRole("separator")).not.toBeInTheDocument()
        await user.click(screen.getByRole("button", { name: "@RESCENE_official/videos" }))
        expect(screen.getByRole("heading", { name: "Open @RESCENE_official on YouTube?" })).toBeInTheDocument()
        expect(screen.getByRole("link", { name: "Continue to YouTube" })).toHaveAttribute("href", channel.url)
        await user.click(screen.getByRole("button", { name: "Cancel" }))

        const channelRow = screen.getByText("@RESCENE_official").closest("li")
        expect(channelRow).not.toBeNull()
        await user.click(within(channelRow!).getByRole("button", { name: "Edit" }))
        expect(screen.queryByLabelText("Channel name")).not.toBeInTheDocument()
        await user.click(screen.getByRole("button", { name: "Save" }))
        expect(mocks.updateYouTubeChannel).toHaveBeenCalledWith(
            { id: channel.id, url: channel.url },
            expect.objectContaining({ onSuccess: expect.any(Function) }),
        )

        await user.click(within(channelRow!).getByRole("button", { name: "Delete" }))
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }))
        expect(mocks.deleteYouTubeChannel).toHaveBeenCalledWith(
            channel.id,
            expect.objectContaining({ onSuccess: expect.any(Function) }),
        )

        await user.click(screen.getByRole("button", { name: "Add YouTube channel" }))
        expect(screen.queryByLabelText("Channel name")).not.toBeInTheDocument()
        await user.type(screen.getByLabelText("YouTube channel URL"), "https://www.youtube.com/@PandanimRS")
        await user.click(screen.getByRole("button", { name: "Save" }))
        expect(mocks.createYouTubeChannel).toHaveBeenCalledWith(
            { artistId: 1, url: "https://www.youtube.com/@PandanimRS" },
            expect.objectContaining({ onSuccess: expect.any(Function) }),
        )
    })

    it("shows year videos in a compact table with confirmed deletion", async () => {
        const user = userEvent.setup()
        const video: LinkDto = {
            id: 11,
            url: "https://youtube.com/watch?v=abc",
            thumbnailUrl: null,
            refreshRemainingMs: 0,
            title: "2026 comeback",
            description: "Doing each others make up",
            channelName: "tripleS",
            channelId: null,
            publishedAt: "2026-03-10",
            englishSubtitles: null,
            subtitleCheckedAt: null,
            subtitleCheckFailed: false,
            positionSeconds: null,
            durationSeconds: null,
            rating: 9,
            status: "watched",
            artistId: 1,
            artistName: "tripleS",
            artistGenre: "K-Pop",
            isCollaboration: false,
            keywords: ["funny"],
            members: [
                {
                    id: 21,
                    name: "SooMin",
                    status: "active",
                    aliases: ["Soomin"],
                    artistName: "tripleS",
                },
                {
                    id: 22,
                    name: "YeonJi",
                    status: "active",
                    aliases: ["Yeonji"],
                    artistName: "tripleS",
                },
            ],
            highlights: [
                {
                    id: 101,
                    linkId: 11,
                    description: "Funny thing happened",
                    positionSeconds: 325,
                    keywords: ["funny", "cute"],
                    members: [
                        {
                            id: 21,
                            name: "SooMin",
                            status: "active",
                            aliases: ["Soomin"],
                            artistName: "tripleS",
                        },
                        {
                            id: 22,
                            name: "YeonJi",
                            status: "active",
                            aliases: ["Yeonji"],
                            artistName: "tripleS",
                        },
                    ],
                    createdAt: "2026-03-10T00:00:00.000Z",
                    updatedAt: "2026-03-10T00:00:00.000Z",
                },
                {
                    id: 102,
                    linkId: 11,
                    description: "Funny Face",
                    positionSeconds: 532,
                    keywords: ["funny"],
                    members: [{
                        id: 22,
                        name: "YeonJi",
                        status: "active",
                        aliases: ["Yeonji"],
                        artistName: "tripleS",
                    }],
                    createdAt: "2026-03-10T00:00:00.000Z",
                    updatedAt: "2026-03-10T00:00:00.000Z",
                },
            ],
            createdAt: "2026-03-10T00:00:00.000Z",
            updatedAt: "2026-03-10T00:00:00.000Z",
        }
        mocks.useLinks.mockReturnValue({
            data: [video, { ...video, id: 12, title: "Not watched yet", status: "watching" }],
            isPending: false,
            isError: false,
        })
        render(<ArtistManager />)

        await user.click(screen.getByRole("button", { name: "Open tripleS" }))
        await user.click(screen.getByRole("button", { name: "2026 videos (1)" }))

        const yearPanel = screen.getByRole("button", { name: "2026 videos (1)" }).parentElement
        expect(yearPanel?.parentElement).toHaveClass("grid", "w-full", "min-w-0")
        expect(yearPanel?.parentElement).not.toHaveClass("sm:grid-cols-2")

        const table = screen.getByRole("table", { name: "tripleS videos from 2026" })
        expect(within(table).getByRole("columnheader", { name: "Description" })).toBeInTheDocument()
        expect(within(table).getByRole("columnheader", { name: "Members" })).toBeInTheDocument()
        expect(within(table).getByRole("columnheader", { name: "Keywords" })).toBeInTheDocument()
        expect(within(table).getByRole("columnheader", { name: "Members" })).toHaveClass("hidden", "sm:table-cell")
        expect(within(table).getByRole("columnheader", { name: "Keywords" })).toHaveClass("hidden", "sm:table-cell")
        expect(within(table).queryByRole("columnheader", { name: "Channel" })).not.toBeInTheDocument()
        expect(within(table).queryByRole("columnheader", { name: "Title" })).not.toBeInTheDocument()
        expect(within(table).getByText("Doing each others make up")).toBeInTheDocument()
        expect(within(table).getByText("SooMin, YeonJi")).toBeInTheDocument()
        expect(within(table).getByText("funny")).toBeInTheDocument()
        expect(within(table).getByText("9/10")).toBeInTheDocument()
        expect(within(table).getByRole("button", { name: "Show details for 2026 comeback" })).toHaveAttribute(
            "aria-expanded",
            "false",
        )
        await user.click(within(table).getByRole("button", { name: "Edit details for 2026 comeback" }))
        const detailsDialog = screen.getByRole("dialog", { name: "Edit video details" })
        expect(within(detailsDialog).queryByLabelText("Status")).not.toBeInTheDocument()
        expect(within(detailsDialog).queryByLabelText("Publication date")).not.toBeInTheDocument()
        expect(within(detailsDialog).getByLabelText("Description")).toHaveValue("Doing each others make up")
        expect(within(detailsDialog).getByRole("checkbox", { name: "funny" })).toBeChecked()
        await user.click(within(detailsDialog).getByRole("checkbox", { name: "flirting" }))
        await user.click(within(detailsDialog).getByRole("button", { name: "Save as watched" }))
        expect(mocks.updateLink).toHaveBeenCalledWith(
            {
                id: video.id,
                details: {
                    description: "Doing each others make up",
                    publishedAt: "2026-03-10",
                    rating: 9,
                    status: "watched",
                    artistId: 1,
                    isCollaboration: false,
                    memberIds: [21, 22],
                    keywords: ["funny", "flirting"],
                },
            },
            { onSuccess: expect.any(Function) },
        )
        await user.click(within(detailsDialog).getByRole("button", { name: "Cancel" }))
        await user.click(within(table).getByRole("button", { name: "Open 2026 comeback on YouTube" }))
        const openDialog = screen.getByRole("dialog")
        expect(within(openDialog).getByText("Open this link on YouTube?")).toBeInTheDocument()
        expect(within(openDialog).getByRole("link", { name: "Continue to YouTube" })).toHaveAttribute(
            "href", video.url,
        )
        await user.click(within(openDialog).getByRole("button", { name: "Cancel" }))

        await user.click(within(table).getByRole("button", { name: "Show details for 2026 comeback" }))
        expect(within(table).getByRole("button", { name: "Hide details for 2026 comeback" })).toHaveAttribute(
            "aria-expanded",
            "true",
        )
        expect(within(table).getByText("Channel")).toBeInTheDocument()
        expect(within(table).getByText("Title")).toBeInTheDocument()
        expect(within(table).getByText("Published")).toBeInTheDocument()
        expect(within(table).getByText("2026-03-10")).toBeInTheDocument()
        expect(within(table).getByText("Highlights (2/100)")).toBeInTheDocument()
        expect(within(table).getByText("Funny thing happened")).toBeInTheDocument()
        expect(within(table).getByText("Funny Face")).toBeInTheDocument()
        expect(within(table).getByText("05:25")).toBeInTheDocument()
        expect(within(table).getByText("08:52")).toBeInTheDocument()

        await user.click(within(table).getByRole("button", {
            name: "Open Funny thing happened at 05:25 on YouTube",
        }))
        const timestampDialog = screen.getByRole("dialog", { name: "Continue watching on YouTube?" })
        const highlightTimestamp = within(timestampDialog).getByLabelText("Timestamp")
        expect(highlightTimestamp).toHaveValue("05:25")
        await user.clear(highlightTimestamp)
        await user.type(highlightTimestamp, "05:30")
        await user.click(within(timestampDialog).getByRole("button", { name: "Save position" }))
        expect(mocks.saveHighlight).toHaveBeenCalledWith(
            {
                linkId: 11,
                highlightId: 101,
                highlight: {
                    description: "Funny thing happened",
                    positionSeconds: 330,
                    memberIds: [21, 22],
                    keywords: ["funny", "cute"],
                },
            },
            { onSuccess: expect.any(Function) },
        )
        await user.click(within(timestampDialog).getByRole("button", { name: "Cancel" }))

        await user.click(within(table).getByRole("button", { name: "Edit highlight Funny thing happened" }))
        const editHighlightDialog = screen.getByRole("dialog", { name: "Edit highlight" })
        const highlightViewport = editHighlightDialog.querySelector('[data-slot="scroll-area-viewport"]')
        const saveHighlightButton = within(editHighlightDialog).getByRole("button", { name: "Save highlight" })
        expect(highlightViewport).toBeInTheDocument()
        expect(highlightViewport).not.toContainElement(saveHighlightButton)
        expect(within(editHighlightDialog).getByRole("button", { name: "Cancel" })).toBeVisible()
        await user.click(within(editHighlightDialog).getByRole("button", { name: "Cancel" }))

        await user.click(within(table).getByRole("button", { name: "Delete 2026 comeback" }))
        const dialog = screen.getByRole("dialog")
        expect(within(dialog).getByText("Delete this video?")).toBeInTheDocument()
        await user.click(within(dialog).getByRole("button", { name: "Delete video" }))
        expect(mocks.deleteLink).toHaveBeenCalledWith(11, { onSuccess: expect.any(Function) })
    })

    it("sorts year videos by rating and filters by member", async () => {
        const user = userEvent.setup()
        const sooMin: LinkDto["members"][number] = {
            id: 21,
            name: "SooMin",
            status: "active",
            aliases: ["Soomin"],
            artistName: "tripleS",
        }
        const yeonJi: LinkDto["members"][number] = {
            id: 22,
            name: "YeonJi",
            status: "active",
            aliases: ["Yeonji"],
            artistName: "tripleS",
        }
        const video: LinkDto = {
            id: 11,
            url: "https://youtube.com/watch?v=regular",
            thumbnailUrl: null,
            refreshRemainingMs: 0,
            title: "Very good",
            description: null,
            channelName: "tripleS",
            channelId: null,
            publishedAt: "2026-03-10",
            englishSubtitles: null,
            subtitleCheckedAt: null,
            subtitleCheckFailed: false,
            positionSeconds: null,
            durationSeconds: null,
            rating: 8,
            status: "watched",
            artistId: 1,
            artistName: "tripleS",
            artistGenre: "K-Pop",
            isCollaboration: false,
            keywords: ["funny"],
            members: [sooMin],
            highlights: [],
            createdAt: "2026-03-10T00:00:00.000Z",
            updatedAt: "2026-03-10T00:00:00.000Z",
        }
        const videos = [
            video,
            {
                ...video,
                id: 12,
                url: "https://youtube.com/watch?v=good",
                title: "Good",
                rating: 7,
                keywords: ["sad"],
                members: [yeonJi],
            },
            {
                ...video,
                id: 13,
                url: "https://youtube.com/watch?v=masterpiece",
                title: "Masterpiece",
                rating: 10,
                keywords: ["funny", "cute"],
                members: [sooMin, yeonJi],
            },
        ]
        mocks.useLinks.mockReturnValue({ data: videos, isPending: false, isError: false })
        render(<ArtistManager />)

        await user.click(screen.getByRole("button", { name: "Open tripleS" }))
        await user.click(screen.getByRole("button", { name: "2026 videos (3)" }))

        const table = screen.getByRole("table", { name: "tripleS videos from 2026" })
        const getVideoOrder = () => within(table)
            .getAllByTestId(/^artist-video-row-/)
            .map((row) => row.getAttribute("data-testid"))

        expect(getVideoOrder()).toEqual([
            "artist-video-row-13",
            "artist-video-row-11",
            "artist-video-row-12",
        ])

        await user.click(within(table).getByRole("button", { name: "Sort by rating ascending" }))
        expect(getVideoOrder()).toEqual([
            "artist-video-row-12",
            "artist-video-row-11",
            "artist-video-row-13",
        ])

        await user.type(screen.getByRole("searchbox", { name: "Filter by member" }), "soomin")
        expect(getVideoOrder()).toEqual([
            "artist-video-row-11",
            "artist-video-row-13",
        ])

        await user.type(screen.getByRole("searchbox", { name: "Filter by keyword" }), "cute")
        expect(getVideoOrder()).toEqual(["artist-video-row-13"])
    })
})
